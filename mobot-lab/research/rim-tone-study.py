"""Run from repository root: python3 mobot-lab/research/rim-tone-study.py
Print a dry-run of the four-shade study. Requires Node, Pillow and NumPy.
Uses the archival photo crops, cameras and wheel marks of the v7 study.
"""
import itertools
import json
from pathlib import Path
import runpy
import subprocess
import tempfile

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
REF = ROOT / 'research/mobot/1986/v7'
S = runpy.run_path(str(REF / 'roadwheel-photo.py'))
CATALOG = json.loads((REF / 'registration/registration.json').read_text())
SHADES = ('505050', '424242', '343434', '262626')

def calculate(fig, shades, folder):
    photo = Image.open(ROOT / f'mobot-assets/archive/1986-{fig}.png')
    camera = CATALOG['views'][fig]['camera']
    read = S['wheel_readings']
    reference = [read(fig, camera, photo, offset=s)
                 for s in itertools.product((-2, 0, 2), repeat=2)]
    output = {}
    for shade in shades:
        out, points = folder / 'render.ppm', folder / 'marks.json'
        subprocess.run(['node', str(HERE/'rim-tone-render.mjs'),
                        str(REF/'registration/registration.json'), fig, shade, str(out), str(points)], check=True)
        hubs = np.array(json.loads(points.read_text())['hubs'])
        actual = read(fig, camera, Image.open(out), hubs)
        output[shade] = [float(np.abs(sample - actual).mean()) for sample in reference]
    return output

def main():
    with tempfile.TemporaryDirectory() as tmp:
        fig6 = calculate('fig6', ('base', *SHADES, 'v11'), Path(tmp))
        choice = min(SHADES, key=lambda shade: max(fig6[shade]))
        assert fig6['v11'] == fig6[choice]
        result = {'chosenDisk': choice, 'fig6': fig6,
                  'fig9': calculate('fig9', ('base', 'v11'), Path(tmp))}
        print(json.dumps(result, indent=2))

if __name__ == '__main__':
    main()
