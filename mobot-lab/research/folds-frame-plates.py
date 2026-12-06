"""Pair CPU renders from folds-frame-fit.mjs without changing either view."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

lab = Path(__file__).resolve().parents[1]
directory = Path(sys.argv[1])
font = ImageFont.truetype('DejaVuSans.ttf', 15)
frames = {
    'F6': ('v22', 'v23a', (73, 332, 318, 665)),
    'M02': ('v22', 'v23a', (54, 102, 207, 302)),
    'F9': ('v22', 'v23a', (175, 157, 383, 455)),
    'S04': ('v34', 'v35', (419, 356, 548, 476)),
    'S06': ('v34', 'v35', (332, 283, 466, 401))
}
for frame, (previous, current, crop) in frames.items():
    sheet = Image.new('RGB', (606, 268), '#eff1e9')
    for i, version in enumerate((previous, current)):
        full = Image.open(directory / f'{version}-lab-{frame}.ppm').convert('RGB')
        block = full.crop(crop)
        scale = min(293/block.width, 230/block.height)
        block = block.resize((round(block.width*scale), round(block.height*scale)), Image.Resampling.LANCZOS)
        sheet.paste(block, (i*303+(303-block.width)//2, 30+(230-block.height)//2))
        ImageDraw.Draw(sheet).text((i*303+9, 6), f'{frame}   {version}', font=font, fill='#263a33')
        if i and frame in ('F6', 'S04'):
            full.thumbnail((760, 570), Image.Resampling.LANCZOS)
            year = 1986 if frame == 'F6' else 1987
            full.save(lab / f'media/posters/{year}-{version}.webp', quality=93)
    sheet.save(lab / f'media/compare/folds-frame-{frame.lower()}.webp', quality=95)
