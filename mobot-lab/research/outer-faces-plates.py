"""Use original model renders only. Every pair shares its projection, pose and crop."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
source_dir = Path(sys.argv[1])
reference = json.loads((lab/'research/outer-faces-marks.json').read_text())
font = ImageFont.truetype('DejaVuSans.ttf', 15)
views = {
    'M02': (1986, 'v23a-lab', 'v24-lab', (83,344,178,442)),
    'F6': (1986, 'v23a-lab', 'v24-lab', (217,728,386,895)),
    'S04': (1987, 'v35-lab', 'v36-lab', (716,492,838,590)),
    'S06': (1987, 'v35-snow', 'v36-snow', (624,478,735,583)),
    'S06-winter': (1987, 'v35-snow', 'v36-snow', (145,478,554,609))
}
for frame, (year, old, new, crop) in views.items():
    sheet = Image.new('RGB', (606,268), '#eff1e9')
    for i, version in enumerate((old, new)):
        source = frame.split('-')[0]
        full = Image.open(source_dir / f'{version}-{source}.ppm').convert('RGB')
        if i and frame in ('F6','S04'):
            poster=full.copy(); poster.thumbnail((760,570),Image.Resampling.LANCZOS)
            poster.save(lab/'media/posters'/f'{year}-{version.split("-")[0]}.webp',quality=93)
        tile = full.crop(crop)
        if frame in ('F6','M02'):
            left,top,right,bottom=reference[str(year)][frame]['bounds']; x=(left+right)/2; y=(top+bottom)/2
            lines=[(left,y-4,left,y+4),(right,y-4,right,y+4),(x-4,top,x+4,top),(x-4,bottom,x+4,bottom)]
        elif frame in ('S04','S06'):
            ref=reference[str(year)][frame];x,y=ref['centre'];low=ref['arcBottomY'];lines=[(x-3,y,x+3,y),(x,y-3,x,y+3),(x-3,low,x+3,low)]
        else:
            lines=[]
        paint=ImageDraw.Draw(tile)
        for x,y,u,v in lines:
            paint.line((x-crop[0],y-crop[1],u-crop[0],v-crop[1]),fill='#b52c19',width=1)
        factor=min(293/tile.width,226/tile.height)
        tile=tile.resize((round(tile.width*factor),round(tile.height*factor)),Image.Resampling.LANCZOS)
        sheet.paste(tile,(303*i+(303-tile.width)//2,32+(226-tile.height)//2))
        ImageDraw.Draw(sheet).text((303*i+9,6),f'{source}   {version}',font=font,fill='#263a33')
    sheet.save(lab/'media/compare'/f'outer-faces-{frame.lower()}.webp',quality=95)
