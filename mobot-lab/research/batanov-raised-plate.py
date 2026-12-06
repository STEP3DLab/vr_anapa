"""Convert the two rendered PPMs from batanov-raised-check.mjs to the album camera."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
read = lambda name: json.loads((lab/'research'/name).read_text())
marks = read('batanov-raised-marks.json')
results = read('batanov-raised-results.json')['models']
font = ImageFont.truetype('DejaVuSans.ttf', 18)
small = ImageFont.truetype('DejaVuSans.ttf', 15)
red, teal, ink = '#b02d17', '#087063', '#193338'
a, b = (complex(*p) for p in marks['chassis']['S04'][:2])
c, d = (complex(*p) for p in marks['chassis']['P014'][:2])
inverse = (b-a)/(d-c)
sheet = Image.new('RGB', (1000, 389), '#f6f4ee')
pen = ImageDraw.Draw(sheet)
start = complex(603, 397)
zoom = 2.18
for i, (code, report) in enumerate(results.items()):
    photo = marks['housing']
    with Image.open(Path(sys.argv[1])/(code+'-P014.ppm')) as view:
        # From each output pixel to its sample in the 2x S04 rendering.
        k = view.width/1000
        step = inverse*k/zoom
        origin = (a+(start-c)*inverse)*k
        tile = view.transform((482, 285), Image.Transform.AFFINE,
                              (step.real, -step.imag, origin.real, step.imag, step.real, origin.imag),
                              resample=Image.Resampling.BICUBIC)
    draw = ImageDraw.Draw(tile)
    xy = lambda p: ((p[0]-start.real)*zoom, (p[1]-start.imag)*zoom)
    for ref, projected in [(photo['rear'], report['housing']['rearPx']),
                           (photo['end'], report['housing']['endPx'])]:
        u, v = xy(ref)
        draw.line((u-7,v,u+7,v), fill=red, width=3)
        draw.line((u,v-7,u,v+7), fill=red, width=3)
        x, y = xy(projected)
        draw.ellipse((x-6,y-6,x+6,y+6), outline=teal, width=3)
    x = 12+495*i
    sheet.paste(tile, (x, 42))
    pen.text((x, 10), code+'    '+('До' if i==0 else 'После'), font=font, fill=ink)
    value = str(report['housing']['lengthErrorPx']).replace('.', ',')
    pen.text((x, 335), 'Ошибка длины корпуса  '+value+' пикс.', font=small, fill=ink)
pen.text((12, 362), '✚  Отметка на снимке P014', font=small, fill=red)
pen.text((310, 362), '○  Проекция модели', font=small, fill=teal)
sheet.save(lab/'media/compare/batanov-raised.webp', quality=95)
