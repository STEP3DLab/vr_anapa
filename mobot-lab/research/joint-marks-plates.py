"""Build the four before/after plates and two posters from local 3D renders only."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
def read(name):
    return json.loads((lab / "research" / name).read_text())

source = read("joint-marks-input.json")
observed = read("motion-marks.json")["flange"]
model = read("joint-marks-results.json")
matrix, shift = read("motion-fit.json")["fit"]["raisedToReference"]
title = ImageFont.truetype("DejaVuSans.ttf", 18)
font = ImageFont.truetype("DejaVuSans.ttf", 15)
for frame, (left, top, w, h) in source["crops"].items():
    crane = frame in ("M02","F6")
    editions = ("v27a-lab","v28a-lab") if crane else ("v39-lab","v40-lab")
    board = Image.new("RGB", (848, 415), "#f4f1eb")
    draw = ImageDraw.Draw(board)
    for i, code in enumerate(editions):
        im = Image.open(renders / f"{code}-{frame}-detail.ppm")
        if frame == "P014":
            x0,y0,_,_ = source["p014RenderInS04Coordinates"]
            (a,b),(c,d) = matrix
            transform = (a,b,3*(a*left+b*top+shift[0]-x0),c,d,3*(c*left+d*top+shift[1]-y0))
            im = im.transform((w*3,h*3), Image.Transform.AFFINE, transform, Image.Resampling.BICUBIC)
        scale = min(400/w,321/h)
        im = im.resize((round(w*scale),round(h*scale)),Image.Resampling.LANCZOS)
        x0 = i*424+(424-im.width)//2
        y0 = 40+(322-im.height)//2
        board.paste(im,(x0,y0))
        draw.text((i*424+16,10),("До   " if i==0 else "После   ")+code.replace("-lab","")+"   ·   "+frame,
                  fill="#243c3b",font=title)
        def local(p):
            return (x0+(p[0]-left)*scale, y0+(p[1]-top)*scale)
        record = model[code][frame]
        points = [source["strap"][frame][k] for k in ("end","overlap")] if crane else observed[frame]
        predicted = ([record[k]["xy"] for k in ("end","overlap")] if record.get("present") else []) if crane else record["pointsPx"]
        for xy in predicted:
            x,y = local(xy)
            draw.ellipse((x-3.5,y-3.5,x+3.5,y+3.5),outline="#057e83",width=2)
        for xy in points:
            x,y = local(xy)
            draw.line((x-4,y,x+4,y),fill="#b24226",width=2)
            draw.line((x,y-4,x,y+4),fill="#b24226",width=2)
    draw.line((424,8,424,365),fill="#c8c7bf")
    draw.text((15,373),"Красный крест — точка на архивном кадре. Бирюзовый кружок — точка 3D-модели.",fill="#234240",font=font)
    draw.text((15,393),"Камера, масштаб и положение механизмов одинаковы в обеих колонках.",fill="#234240",font=font)
    board.save(lab / "media/compare" / f"joint-marks-{frame.lower()}.webp",quality=94)

for year,code,frame in [(1986,"v28a","F6"),(1987,"v40","S04")]:
    im=Image.open(renders/f"{code}-lab-{frame}.ppm")
    im.thumbnail((760,570),Image.Resampling.LANCZOS)
    im.save(lab/"media/posters"/f"{year}-{code}.webp",quality=93)
