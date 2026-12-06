"""Verify the private folder. Optionally check the 48 pairs with the project source ZIP."""
import argparse
import csv
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageOps

catalog = Path(__file__).resolve().parents[1]/'data/batanov-file-review.csv'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder', type=Path, help='album root, or a flat folder named C1-1.jpg, P014.jpg, etc.')
parser.add_argument('--published', type=Path, help='ZIP containing Mobot/register.csv and the public prints')
args = parser.parse_args()

def private_path(row):
    path = args.folder/row['Папка']/row['Имя файла']
    return path if path.is_file() else args.folder/(row['Указатель']+'.jpg')

with catalog.open(encoding='utf-8-sig', newline='') as file:
    rows = list(csv.DictReader(file))
for row in rows:
    path = private_path(row)
    if hashlib.sha256(path.read_bytes()).hexdigest() != row['SHA-256 оригинала']:
        raise ValueError(f'Original scan differs: {row["Указатель"]}')
    with Image.open(path) as img:
        if img.size != (int(row['Ширина, пикс.']), int(row['Высота, пикс.'])):
            raise ValueError(f'Scan dimensions differ: {row["Указатель"]}')
print(f'{len(rows)} source digests and dimensions verified')
if not args.published:
    raise SystemExit()

import cv2
import numpy as np
cv2.setNumThreads(1)
sift = cv2.SIFT_create(nfeatures=550)

def features(file):
    with Image.open(file) as im:
        im.draft('L', (800,800))
        grey = ImageOps.exif_transpose(im).convert('L')
        grey.thumbnail((720,720), Image.Resampling.LANCZOS)
        points, descriptors = sift.detectAndCompute(np.asarray(grey), None)
    return np.float32([p.pt for p in points]), descriptors

def reprint(a, b):
    left, d1 = a
    right, d2 = b
    pairs = cv2.BFMatcher(cv2.NORM_L2).knnMatch(d1, d2, k=2)
    good = [m for m,n in pairs if m.distance < .73*n.distance]
    if len(good) < 4:
        return 0, None
    src = np.float32([left[m.queryIdx] for m in good])
    dst = np.float32([right[m.trainIdx] for m in good])
    matrix, mask = cv2.findHomography(src, dst, cv2.RANSAC, 2.5)
    if matrix is None:
        return 0, None
    mask = mask.ravel().astype(bool)
    projected = cv2.perspectiveTransform(src[mask].reshape(-1,1,2), matrix).reshape(-1,2)
    return int(mask.sum()), round(float(np.median(np.linalg.norm(projected-dst[mask], axis=1))), 2)

with ZipFile(args.published) as archive:
    register = csv.DictReader(io.StringIO(archive.read('Mobot/register.csv').decode('utf-8-sig')))
    public = {r['id']:r for r in register}
    checked = 0
    for row in rows:
        key = row['Открытый отпечаток (реестр проекта)']
        if not key:
            continue
        ref = public[key]
        image = archive.read('Mobot/'+ref['file'])
        if hashlib.sha256(image).hexdigest() != ref['sha256']:
            raise ValueError(f'Unexpected public print: {key}')
        count, error = reprint(features(private_path(row)), features(io.BytesIO(image)))
        expected = (int(row['Совпавшие признаки с открытым отпечатком']),
                    float(row['Медианная невязка признаков, пикс. при стороне до 720']))
        if (count, error) != expected:
            raise ValueError(f'{row["Указатель"]} / {key}: read {(count, error)}, stored {expected}')
        checked += 1
    print(f'{checked} previously identified public prints reproduced with OpenCV {cv2.__version__}')
