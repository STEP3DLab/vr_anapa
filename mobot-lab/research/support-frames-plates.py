"""Draw the same model-space pose and image-space crop either side of each comparison."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
marks = json.loads((lab/'research/support-frames-marks.json').read_text())
font = ImageFont.truetype('DejaVuSans.ttf', 15)
views = [
    ('wheels','M02',(117,429,343,547)), ('wheels','F6',(294,859,615,1016)),
    ('wire','F6',(224,177,339,282)), ('wire','M02',(126,0,250,95)),
    ('wire','F9',(219,4,336,140)), ('carrier','S04',(375,420,808,653)),
    ('carrier','S06',(321,344,709,584)), ('trial','M02',(330,0,580,203)),
    ('trial','F6',(541,5,1042,364)), ('trial','F9',(449,258,818,640)),
]

def ticks(kind, frame):
    if kind == 'wheels':
        return [(p['x'],y,'bar') for p in marks['roadFaces'][frame]['edges'] for y in (p['top'],p['bottom'])]
    if kind == 'wire':
        w = marks['cable'][frame]
        return [(*w['crown'],'cross')] + [(x,w['rowY'],'vertical') for x in w['branchesX']]
    if kind == 'carrier':
        return ([(*p,'cross') for p in marks['loader'][frame]['points']] +
                [(*marks['loader'][frame]['trunnion'],'cross')] + [(*p,'vertical') for p in marks['feet'][frame]['ends']])
    return [(*marks['cradle'][frame][k],'cross') for k in ('cap','foot','mouth') if k in marks['cradle'][frame]]

for kind,frame,crop in views:
    if frame.startswith('S'):
        versions=('v36-snow','v37-snow') if frame=='S06' else ('v36-lab','v37-lab')
    else:
        versions=('v24-lab', 'v25a-exp' if kind=='trial' else 'v25a-lab')
    sheet=Image.new('RGB',(606,268),'#eff1e9')
    for i,version in enumerate(versions):
        full=Image.open(renders/f'{version}-{frame}.ppm').convert('RGB')
        if i and (kind,frame) in [('wheels','F6'),('carrier','S04')]:
            code='1986-v25a' if frame=='F6' else '1987-v37'
            poster=full.copy()
            poster.thumbnail((760,570),Image.Resampling.LANCZOS)
            poster.save(lab/'media/posters'/f'{code}.webp',quality=93)
        tile=full.crop(crop)
        scale=min(293/tile.width,226/tile.height)
        tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.LANCZOS)
        draw=ImageDraw.Draw(tile)
        for x,y,marker in ticks(kind,frame):
            x=(x-crop[0])*scale
            y=(y-crop[1])*scale
            if marker!='vertical':
                draw.line((x-4,y,x+4,y),fill='#b02217',width=2)
            if marker!='bar':
                draw.line((x,y-4,x,y+4),fill='#b02217',width=2)
        sheet.paste(tile,(303*i+(303-tile.width)//2,32+(226-tile.height)//2))
        ImageDraw.Draw(sheet).text((303*i+9,6),f'{frame}   {version}',font=font,fill='#263a33')
    sheet.save(lab/'media/compare'/f'support-{kind}-{frame.lower()}.webp',quality=95)
