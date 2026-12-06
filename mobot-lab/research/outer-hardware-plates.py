"""Use only the 3D renders from outer-hardware-fit.mjs. No source photograph is copied."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab=Path(__file__).resolve().parents[1]
renders=Path(sys.argv[1])
read=lambda n:json.loads((lab/"research"/n).read_text())
marks=read("outer-hardware-marks.json")
matrix,shift=read("motion-fit.json")["fit"]["raisedToReference"]
font=ImageFont.truetype("DejaVuSans.ttf",18)
small=ImageFont.truetype("DejaVuSans.ttf",15)
crops={"M02":(413,190,156,162),"F6":(756,368,218,265),"S04":(150,538,245,66),"P014":(200,551,180,65)}
for frame,(left,top,width,height) in crops.items():
    crane=frame in ("M02","F6")
    codes=("v26a-lab","v27a-lab") if crane else ("v38-lab","v39-lab")
    sheet=Image.new("RGB",(848,372 if crane else 242),"#f4f1eb")
    draw=ImageDraw.Draw(sheet)
    for i,code in enumerate(codes):
        source="S04" if frame=="P014" else frame
        im=Image.open(renders/f"{code}-{source}-detail.ppm")
        if frame=="P014":
            # Empty-space pixels are allowed in the two outer margins. Only
            # the straight, near upper run is reproduced by this wheel-plane map.
            x0,y0,*_=crops["S04"]
            (a,b),(c,d)=matrix
            values=(a,b,4*(a*left+b*top+shift[0]-x0),c,d,4*(c*left+d*top+shift[1]-y0))
            im=im.transform((width*4,height*4),Image.Transform.AFFINE,values,Image.Resampling.BICUBIC,fillcolor="#eeede8")
        scale=min(399/width,(sheet.height-86)/height)
        im=im.resize((round(width*scale),round(height*scale)),Image.Resampling.LANCZOS)
        xoff=i*424+(424-im.width)//2;yoff=42+(sheet.height-83-im.height)//2
        sheet.paste(im,(xoff,yoff))
        draw.text((i*424+13,11),("До   " if i==0 else "После   ")+code.replace("-lab","")+"  ·  "+frame,font=font,fill="#173433")
        coords=([marks["casing"][frame][k] for k in ("top","cuff","stem")] if crane else
                [[(a+b)/2,y] for a,b,y in marks["ends"][frame]["bands"]])
        for x,y in coords:
            u=xoff+(x-left)*scale;v=yoff+(y-top)*scale
            draw.line((u-4,v,u+4,v),fill="#b34227",width=2)
            draw.line((u,v-4,u,v+4),fill="#b34227",width=2)
    draw.line((424,7,424,sheet.height-36),fill="#c9c7ba")
    draw.text((14,sheet.height-29),"Красные метки перенесены со снимка. Камера и масштаб одинаковы.",font=small,fill="#374943")
    sheet.save(lab/"media/compare"/f"hardware-{frame.lower()}.webp",quality=94)
for year,code,frame in [(1986,"v27a","F6"),(1987,"v39","S04")]:
    im=Image.open(renders/f"{code}-lab-{frame}.ppm")
    im.thumbnail((760,570),Image.Resampling.LANCZOS)
    im.save(lab/"media/posters"/f"{year}-{code}.webp",quality=93)

# Pixel measurements only. Keep the same image window in all three camera panels.
winter=read("outer-hardware-winter.json")
observed=read("motion-winter-marks.json")
chart=Image.new("RGB",(848,595),"#f4f1eb")
pen=ImageDraw.Draw(chart)
pen.text((18,10),"P031 · где проходит режущая кромка ковша",font=font,fill="#153d41")
for i,(key,title) in enumerate([("orthographic","Ортографическая"),("focal1500","f = 1500 px"),("focal2800","f = 2800 px")]):
    row=40+169*i
    pen.text((17,row+8),title,font=small,fill="#243c3b")
    # The geometry shown is the same two-axis candidate in both projections.
    # The two pose angles are independently fitted to nearTop / upperRear in each camera.
    # Uniform scale on both axes: use a local bounding rectangle for this row.
    def at(pt):
        return (246+(pt[0]-330)*.61,row+19+(pt[1]-630)*.61)
    # Actual near and far knife ends fit y = 600..850. A coarse grid uses the same scale horizontally and vertically.
    for x in (400,600,800,1000):
        px,_=at([x,630]);pen.line((px,row+2,px,row+158),fill="#deded2")
    for y in (650,750,850):
        _,py=at([400,y]);pen.line((239,py,730,py),fill="#deded2")
    for method,stroke in [("wheelOnly","#8c9294"),("fixedReferences","#17647a")]:
        fit=winter[key][method]["independentPose"]["trial"]["marks"]
        line_points=[at(fit[k]["projectedPx"]) for k in ("nearLip","farLip")]
        pen.line(line_points,width=3,fill=stroke)
        for x,y in line_points:pen.ellipse((x-3,y-3,x+3,y+3),fill=stroke)
    points=[at(observed[k]) for k in ("nearLip","farLip")]
    pen.line(points,width=3,fill="#b74227")
    for x,y in points:pen.line((x-4,y-4,x+4,y+4),width=2,fill="#b74227");pen.line((x-4,y+4,x+4,y-4),width=2,fill="#b74227")
    pen.line((16,row+166,832,row+166),fill="#c9c7ba")
for x,stroke,label in [(17,"#b74227","По фотографии"),(232,"#8c9294","По четырём колёсам"),(495,"#17647a","По колёсам, кожуху и траку")]:
    pen.line((x,566,x+26,566),width=4,fill=stroke)
    pen.text((x+32,556),label,font=small,fill="#273a36")
chart.save(lab/"media/compare/hardware-p031.webp",quality=95)
