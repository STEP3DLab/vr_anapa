"""Paired model renders and observations in native photo coordinates. No photo pixels."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

lab = Path(__file__).resolve().parents[1]
renders = Path(sys.argv[1])
dest = lab / 'media/compare'
frames = {
    'F6': ('v19', 'v20', (966, 759, 1422, 1080)),
    'M02': ('v19', 'v20', (458, 321, 799, 559)),
    'S04': ('v32', 'v33', (706, 238, 945, 401)),
    'S06': ('v32', 'v33', (0, 165, 215, 342)),
}
for frame, (old, new, bounds) in frames.items():
    cols = []
    for version in (old, new):
        img = Image.open(renders / f'{version}-lab-{frame}.ppm').convert('RGB')
        crop = img.crop(bounds)
        factor = min(440 / crop.width, 322 / crop.height)
        crop = crop.resize((round(crop.width * factor), round(crop.height * factor)), Image.Resampling.LANCZOS)
        cols.append(crop)
        if version == new and frame in ('F6', 'S04'):
            img.thumbnail((760, 570), Image.Resampling.LANCZOS)
            year = 1986 if frame == 'F6' else 1987
            img.save(lab / f'media/posters/{year}-{version}.webp', quality=92, method=6)
    w, h = cols[0].size
    sheet = Image.new('RGB', (2 * w + 4, h), '#597078')
    sheet.paste(cols[0]); sheet.paste(cols[1], (w + 4, 0))
    sheet.save(dest / f'plate-edges-{frame.lower()}.webp', quality=94, method=6)

marks = json.loads((lab / 'research/plate-edges-marks.json').read_text())['jaw']
results = json.loads((lab / 'research/plate-edges-results.json').read_text())['models']
proof = Image.new('RGB', (580, 302), '#455a62')
for j, frame in enumerate(('S05', 'S06')):
    for i, version in enumerate(('v32', 'v33')):
        tile = Image.new('RGB', (288, 149), '#eeede7')
        draw = ImageDraw.Draw(tile)
        centre = marks[frame]['breakEnd']
        def screen(p):
            return (136 + 2.1 * (p[0] - centre[0]), 88 + 2.1 * (p[1] - centre[1]))
        actual = results[version + '-lab'][frame]['plane']['end']['xy']
        cx, cy = screen(centre)
        u, v = screen(actual)
        r = 2.1 * marks[frame]['readPx']
        draw.ellipse((cx-r, cy-r, cx+r, cy+r), outline='#928061')
        draw.line((u, v, cx, cy), fill='#627b82', width=1)
        draw.ellipse((u-4, v-4, u+4, v+4), fill='#23566b')
        draw.line((cx-6, cy, cx+6, cy), fill='#ac4c25', width=2)
        draw.line((cx, cy-6, cx, cy+6), fill='#ac4c25', width=2)
        draw.text((10, 8), frame + '   ' + version, fill='#233b46')
        proof.paste(tile, (292*i, 153*j))
proof.save(dest / 'plate-edges-controls.webp', lossless=True)
