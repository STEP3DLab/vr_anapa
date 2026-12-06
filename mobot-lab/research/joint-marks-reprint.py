"""Compare the 2012 figure (pdfimages -f 184 -l 184 -png) with public prints in the source ZIP."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile
import cv2
import numpy as np
from PIL import Image, ImageOps

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("figure",type=Path)
parser.add_argument("archive",type=Path)
args=parser.parse_args()
cv2.setNumThreads(1)
cv2.setRNGSeed(79)
sift=cv2.SIFT_create(nfeatures=800)
def features(file):
    with Image.open(file) as original:
        original.draft("L",(1000,1000))
        image=ImageOps.exif_transpose(original).convert("L")
        image.thumbnail((720,720))
        keys,desc=sift.detectAndCompute(np.asarray(image),None)
    return np.float32([p.pt for p in keys]),desc

a,da=features(args.figure)
found={}
with ZipFile(args.archive) as z:
    rows=csv.DictReader(io.StringIO(z.read("Mobot/register.csv").decode("utf-8-sig")))
    for row in rows:
        if row["id"] not in ("M03","J31"):
            continue
        data=z.read("Mobot/"+row["file"])
        assert hashlib.sha256(data).hexdigest()==row["sha256"]
        b,db=features(io.BytesIO(data))
        matches=[m for m,n in cv2.BFMatcher().knnMatch(da,db,k=2) if m.distance<.73*n.distance]
        p=np.float32([a[m.queryIdx] for m in matches])
        q=np.float32([b[m.trainIdx] for m in matches])
        transform,mask=cv2.findHomography(p,q,cv2.RANSAC,2.5)
        keep=mask.ravel().astype(bool)
        predicted=cv2.perspectiveTransform(p.reshape(-1,1,2),transform).reshape(-1,2)
        residual=np.linalg.norm(predicted-q,axis=1)[keep]
        hull=cv2.convexHull(p[keep])
        found[row["id"]]={"url":row["asset"],"sha256":row["sha256"],"inliers":int(keep.sum()),
                          "medianPx":round(float(np.median(residual)),3),
                          "fractionOfFigureSpanned":round(float(cv2.contourArea(hull)/(600*250)),3)}
assert set(found)=={"M03","J31"}
print(json.dumps({"source":"Ефимов С. В., Попов Н. И., Применение робототехники в локализации последствий ЧС. Воронеж, 21 декабря 2012 года, рис. 1, PDF с. 184.",
    "url":"https://basicedu.uodiyala.edu.iq/uploads/work%202018/science%20dept/%D8%A8%D8%AD%D9%88%D8%AB%20%D8%A7%D9%84%D8%AA%D8%AF%D8%B1%D9%8A%D8%B3%D9%8A%D9%86/%D8%A8%D8%AD%D9%88%D8%AB%20%D8%AF.%20%D9%88%D8%B5%D9%81%D9%8A/6.pdf#page=184",
    "figureSize":[600,250],"figureLumaSha256":hashlib.sha256(Image.open(args.figure).convert("L").tobytes()).hexdigest(),
    "units":"Pixels in each comparison print, long side at most 720. Projective match requiring texture across the image.",
    "matches":found,"additionalIndependentExposures":0,"attribution":"The caption discusses the first machine; the mast and front equipment in the shared exposure remain catalogued as configuration unresolved."},ensure_ascii=False,indent=2))
