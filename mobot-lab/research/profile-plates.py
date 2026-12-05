"""Compose registered before/after views from the lab's own CPU-rendered PPMs.

Usage: node research/profile-fit.mjs /tmp/mobot-renders (directory must exist)
       python research/profile-plates.py /tmp/mobot-renders
The crosses are the published manual landmark coordinates, not source images.
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

lab = Path(__file__).resolve().parents[1]
input_dir = Path(sys.argv[1])
marks = json.loads((lab / 'research/profile-marks.json').read_text())
cases = {
    'F6': (1986, (120, 180, 840, 720), ('top','eye'), ('v17','v18')),
    'F9': (1986, (40, 30, 620, 545), ('top',), ('v17','v18')),
    'M02': (1986, (75, 260, 350, 415), ('eye',), ('v17','v18')),
    'S04': (1987, (510, 330, 999, 658), ('root','knee','externalBearing'), ('v29','v30')),
    'S06': (1987, (475, 372, 958, 690), ('root','knee','externalBearing'), ('v29','v30')),
}
for frame, (year, crop, names, versions) in cases.items():
    tiles=[]
    for version in versions:
        im=Image.open(input_dir / f'{version}-lab-{frame}.ppm')
        paint=ImageDraw.Draw(im)
        for name in names:
            x,y=marks[str(year)][frame][name]
            for color,w in [('#fff8e9',5),('#af3117',2)]:
                paint.line((x-7,y,x+7,y),fill=color,width=w)
                paint.line((x,y-7,x,y+7),fill=color,width=w)
        tile=im.crop(crop)
        tiles.append(tile)
    w,h=tiles[0].size
    plate=Image.new('RGB',(2*w+4,h),'#364553')
    plate.paste(tiles[0],(0,0));plate.paste(tiles[1],(w+4,0))
    plate.save(lab/'media/compare'/f'profile-{frame.lower()}.webp',quality=91,method=6)
for name,crop in [('head',(30,7,132,152)),('configuration',(0,0,1000,716))]:
    frame='S06'
    panels=[]
    for version in ['v29','v30']:
        tile=Image.open(input_dir / f'{version}-lab-{frame}.ppm').crop(crop)
        if name=='head':
            paint=ImageDraw.Draw(tile)
            for y in [54,71,88,105]:
                paint.line((10,y-crop[1],25,y-crop[1]),fill='#ac3116',width=1)
            tile=tile.resize((204,290),Image.Resampling.NEAREST)
        else:
            tile.thumbnail((640,460),Image.Resampling.LANCZOS)
        panels.append(tile)
    w,h=panels[0].size
    plate=Image.new('RGB',(2*w+4,h),'#364553')
    plate.paste(panels[0],(0,0));plate.paste(panels[1],(w+4,0))
    plate.save(lab/'media/compare'/f'profile-{name}.webp',quality=93,method=6)
for year,frame,version in [(1986,'F6','v18'),(1987,'S04','v30')]:
    im=Image.open(input_dir / f'{version}-lab-{frame}.ppm')
    im.thumbnail((760,570),Image.Resampling.LANCZOS)
    im.save(lab/'media/posters'/f'{year}-{version}.webp',quality=90,method=6)

# Compare successive released pans in identical native camera rectangles.
for frame in ('S04','S06'):
    _,crop,names,_=cases[frame]
    panels=[]
    for version in ('v30','v31'):
        im=Image.open(input_dir / f'{version}-lab-{frame}.ppm')
        paint=ImageDraw.Draw(im)
        for name in ('root','knee','heel','tip'):
            mark=marks['1987'][frame][name]
            if mark is None:
                continue
            x,y=mark
            for ink,line_width in [('#fff8e9',5),('#af3117',2)]:
                paint.line((x-6,y,x+6,y),fill=ink,width=line_width)
                paint.line((x,y-6,x,y+6),fill=ink,width=line_width)
        panels.append(im.crop(crop))
    w,h=panels[0].size
    out=Image.new('RGB',(w*2+4,h),'#364553')
    out.paste(panels[0],(0,0));out.paste(panels[1],(w+4,0))
    out.save(lab/'media/compare'/f'cheek-{frame.lower()}.webp',quality=92,method=6)
im=Image.open(input_dir/'v31-lab-S04.ppm')
im.thumbnail((760,570),Image.Resampling.LANCZOS)
im.save(lab/'media/posters/1987-v31.webp',quality=90,method=6)
