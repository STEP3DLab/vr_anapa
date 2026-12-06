"""Build paired own renders. Call after photo-details-fit.mjs DIRECTORY."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
measure = json.loads((lab / 'research/photo-details-results.json').read_text())
frames = {
    'F6': ('v20', 'v22', (85, 520, 276, 676)),
    'M02': ('v20', 'v22', (58, 206, 174, 308)),
    'F9': ('v20', 'v22', (193, 310, 377, 461)),
    'S04': ('v33', 'v34', (785, 295, 884, 406)),
    'hood': ('v33','v34',(140,405,354,509)),
    'S06': ('v33', 'v34', (68, 242, 169, 335))
}
font = ImageFont.truetype('DejaVuSans.ttf', 15)
for frame, (old, new, crop) in frames.items():
    sheet = Image.new('RGB', (606, 266), '#f3f2ed')
    draw = ImageDraw.Draw(sheet)
    for k, version in enumerate((old, new)):
        model = Image.open(renders / f"{version}-lab-{'S04' if frame=='hood' else frame}.ppm").convert('RGB')
        scale = min(298/(crop[2]-crop[0]), 232/(crop[3]-crop[1]))
        tile = model.crop(crop).resize((round((crop[2]-crop[0])*scale), round((crop[3]-crop[1])*scale)), Image.Resampling.LANCZOS)
        left = k*304+(301-tile.width)//2
        top = 28+(232-tile.height)//2
        sheet.paste(tile, (left, top))
        draw.text((k*304+9, 5), ('СКТБ № 2' if frame=='hood' else frame)+'   '+version, font=font, fill='#1e3340')
        metrics = measure[version+'-lab']['S04' if frame=='hood' else frame]
        if frame=='hood':
            points=[]
        elif frame in ('S04','S06'):
            # The measured results use native pixels, the render width is 1000.
            native = (2786, 2106) if frame == 'S04' else (2782, 1993)
            p = metrics['chassis']['start']['xy']
            points = [(p[0]*model.width/native[0], p[1]*model.height/native[1])]
        else:
            points = [metrics['upperPx'], metrics['lowerPx']]
        for x,y in points:
            u,v = left+(x-crop[0])*scale, top+(y-crop[1])*scale
            draw.line((u-11,v-3,u-4,v),fill='#e88635',width=2)
            draw.line((u+4,v,u+11,v+3),fill='#e88635',width=2)
        if k and frame in ('F6','S04'):
            model.thumbnail((760,570),Image.Resampling.LANCZOS)
            year = 1986 if frame == 'F6' else 1987
            model.save(lab/f'media/posters/{year}-{new}.webp',quality=93)
    sheet.save(lab/f'media/compare/photo-details-{frame.lower()}.webp',quality=95)
