"""Read only the PPMs rendered by motion-check.mjs. No source images needed."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
tmp = Path(sys.argv[1])
read = lambda name: json.loads((lab / "research" / (name+".json")).read_text())
study, fit, source, marks = [read(n) for n in ("motion-check","motion-fit","profile-marks","motion-marks")]
font = ImageFont.truetype("DejaVuSans.ttf",20)
small = ImageFont.truetype("DejaVuSans.ttf",16)
ink, red, blue = "#162f43","#b33214","#1065a5"
width = 552
height = 320
def sheet(year,frames,versions):
    page=Image.new("RGB",(1148,798),"#f5f3ed")
    pen=ImageDraw.Draw(page)
    for col,(edition,title) in enumerate(versions):
        x=12+col*572
        pen.text((x,8),title,font=font,fill=ink)
        for row,(frame,caption,region) in enumerate(frames):
            y=41+row*364
            left,top,right,bottom=region
            scale=min(width/(right-left),height/(bottom-top))
            w,h=round((right-left)*scale),round((bottom-top)*scale)
            dx,dy=(width-w)//2,(height-h)//2
            tile=Image.new("RGB",(width,height),"#eeede8")
            with Image.open(tmp/(edition+"-"+frame+".ppm")) as v:
                tile.paste(v.crop(region).resize((w,h),Image.Resampling.LANCZOS),(dx,dy))
            draw=ImageDraw.Draw(tile)
            def mark(point,seen):
                a,b=dx+(point[0]-left)*scale,dy+(point[1]-top)*scale
                if seen:
                    draw.line([(a-6,b),(a+6,b)],fill=red,width=2)
                    draw.line([(a,b-6),(a,b+6)],fill=red,width=2)
                else:
                    draw.ellipse((a-5,b-5,a+5,b+5),outline=blue,width=2)
            if year==1987:
                def back(p):
                    if frame=="S04": return p
                    r,t=fit["fit"]["raisedToReference"]
                    return [sum(a*b for a,b in zip(row,p))+off for row,off in zip(r,t)]
                q=study["loader"][edition][frame]["lip"]
                mark(back(q["xy"]),False)
                mark(back(marks["stations"+frame]["lip"]),True)
                detail="Кромка  "+str(round(q["errorPx"],1)).replace(".",",")+" пикс."
            else:
                t=study["crane"]["frames"][edition][frame]
                for key,target in [("pin","pin"),("traverse","top")]:
                    mark(t[key]["xy"],False)
                    mark(source["1986"][frame][target],True)
                detail="Палец  "+str(round(t["pin"]["errorPx"],1)).replace(".",",")+"   ·   траверса  "+str(round(t["traverse"]["errorPx"],1)).replace(".",",")+" пикс."
            page.paste(tile,(x,y));pen.text((x,y+height+5),caption+"  /  "+detail,font=small,fill=ink)
    pen.text((12,775),"Красный крест — ориентир на снимке. Синее кольцо — проекция детали.",font=small,fill=ink)
    page.save(lab/"media"/"compare"/("motion-"+str(year)+".webp"),quality=91)

sheet(1987,[("S04","СКТБ № 2",(230,315,989,744)),("P014","Стр. 14",(230,315,989,744))],
      [("v38","v38 · до"),("trial","Опыт · две оси")])
sheet(1986,[("F6","Рис. 6",(130,140,1050,673)),("F9","Рис. 9",(118,15,740,381))],
      [("v26a","v26a · до"),("trial","Опыт · стойка +1,3°")])
