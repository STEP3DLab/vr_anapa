"""Run after node lift-surfaces-fit.mjs RENDER_DIR. Only model renders enter a plate."""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
marks = json.loads((lab/'research/lift-surfaces-marks.json').read_text())
font = ImageFont.truetype('DejaVuSans.ttf', 17)
views = [
    ('ribs', 'M02', (299, 84, 404, 183)), ('ribs', 'F6', (614, 316, 722, 388)),
    ('neck', 'F6', (208, 367, 361, 478)),
    ('housing', 'S04', (613, 496, 773, 590)), ('housing', 'S06', (532, 456, 696, 571))
]

def points(kind, frame):
    if kind == 'housing':
        ref = marks[kind][frame]
        return [(p, 'cross') for p in [ref['rear'], ref['end']]] + [
            ((x, ref['roofY']), 'bar') for x in ref['lidX']]
    if kind == 'neck':
        return [(p, 'cross') for p in (marks[kind][frame]['ring'], marks[kind][frame]['end'])]
    ref = marks[kind][frame]
    a, b = ref['line']
    length = math.dist(a, b)
    dx, dy = (b[0]-a[0])/length, (b[1]-a[1])/length
    return [((a[0]+u*dx-row['offset']*dy, a[1]+u*dy+row['offset']*dx),'dot')
            for row in ref['rows'] for u in row['peaks']]

for kind, frame, crop in views:
    versions = ('v25a-lab','v26a-lab') if not frame.startswith('S') else (
        ('v37-lab','v38-lab') if frame=='S04' else ('v37-snow','v38-snow'))
    sheet = Image.new('RGB', (848,318), '#efeee9')
    for i, version in enumerate(versions):
        full = Image.open(renders/f'{version}-{frame}.ppm').convert('RGB')
        if i and (kind,frame) in [('ribs','F6'),('housing','S04')]:
            code = '1986-v26a' if frame=='F6' else '1987-v38'
            poster = full.copy()
            poster.thumbnail((760,570),Image.Resampling.LANCZOS)
            poster.save(lab/'media/posters'/f'{code}.webp', quality=93)
        sampling = full.width / marks['sources'][frame]['size'][0]
        tile = full.crop(tuple(round(v*sampling) for v in crop))
        width, height = crop[2]-crop[0], crop[3]-crop[1]
        ratio = min(410/width,270/height)
        tile = tile.resize((round(width*ratio),round(height*ratio)),Image.Resampling.LANCZOS)
        pen = ImageDraw.Draw(tile)
        for (x,y),style in points(kind, frame):
            x,y = (x-crop[0])*ratio,(y-crop[1])*ratio
            if style=='dot':
                pen.ellipse((x-1.3,y-1.3,x+1.3,y+1.3),fill='#c8421b')
            else:
                pen.line((x-5,y,x+5,y),fill='#bc331b',width=2)
                if style=='cross':
                    pen.line((x,y-5,x,y+5),fill='#bc331b',width=2)
        sheet.paste(tile, (424*i+(424-tile.width)//2, 35+(273-tile.height)//2))
        ImageDraw.Draw(sheet).text((424*i+12,8), f'{frame}   {version}', font=font, fill='#243b3c')
    sheet.save(lab/'media/compare'/f'lift-{kind}-{frame.lower()}.webp', quality=96)
