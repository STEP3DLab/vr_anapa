"""Create public plates from the unannotated PPM renders of archive-audit-fit.mjs."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
marks = json.loads((lab/'research/profile-marks.json').read_text())
refs = json.loads((lab/'research/archive-audit-pixels.json').read_text())
font = ImageFont.truetype('DejaVuSans.ttf', 18)
resample = Image.Resampling.LANCZOS
windows = {'M02':(120,90,222,230), 'F6':(185,315,375,525), 'F9':(150,175,350,400),
           'S04':(72,554,392,744), 'P014':(125,577,445,767)}
for frame, box in windows.items():
    crane = frame in ['F6','F9','M02']
    codes = ['v28a','v29a'] if crane else ['v40','v41']
    width, height = (350,round(350*(box[3]-box[1])/(box[2]-box[0]))) if crane else (460,273)
    panel = Image.new('RGB',(width*2+4,height+38),'#eeede8')
    for idx, code in enumerate(codes):
        im = Image.open(renders/f'{code}-lab-{frame}.ppm')
        if frame=='P014':
            ((a,b),(c,d)), (tx,ty) = refs['registrationP014']['referenceFromRaised']
            im = im.transform((2000,1576),Image.Transform.AFFINE,
                              (a,b,2*tx,c,d,2*ty),Image.Resampling.BICUBIC,fillcolor=(238,237,232))
        crop = im.crop(tuple(2*x for x in box)).resize((width,height),resample)
        pos = (idx*(width+4),38)
        panel.paste(crop,pos)
        draw = ImageDraw.Draw(panel)
        draw.text((pos[0]+12,8), ('До' if idx==0 else 'После')+'  ·  '+code, font=font,fill='#24313c')
        target = marks['1986'][frame]['top'] if crane else refs[frame]['rear']['centrePx']
        x=round(pos[0]+(target[0]-box[0])*width/(box[2]-box[0]))
        y=round(pos[1]+(target[1]-box[1])*height/(box[3]-box[1]))
        for dx,dy in [(1,0),(0,1)]:
            for sign in [-1,1]:
                line=[(x+sign*dx*r,y+sign*dy*r) for r in [4,10]]
                draw.line(line,fill='#fff8e2',width=4)
                draw.line(line,fill='#a94a00',width=2)
        if idx==1 and frame in ['F6','S04']:
            # Whole-machine fallback. Only the project's own render is used.
            poster=ImageOps.contain(im,(900,640),resample)
            poster.save(lab/'media/posters'/f'{1986 if crane else 1987}-{code}.webp',quality=89)
    panel.save(lab/'media/compare'/f'archive-audit-{frame.lower()}.webp',quality=93)
