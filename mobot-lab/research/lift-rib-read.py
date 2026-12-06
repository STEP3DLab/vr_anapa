"""Read boom pitch from the public originals. Pass the M02 and TASS M01 JPEG paths."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.signal import find_peaks

marks = json.loads(Path(__file__).with_name('lift-surfaces-marks.json').read_text())
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('hangar', type=Path)
parser.add_argument('clean_fig6', type=Path)
args = parser.parse_args()

for frame, path in [('M02', args.hangar), ('F6', args.clean_fig6)]:
    source = marks['sources'][frame]
    if hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
        raise ValueError(f'{frame} requires the full source print recorded in the marks file')
    with Image.open(path) as img:
        image = img.convert('RGB')
    if frame == 'F6':
        image = image.transform(tuple(source['size']), Image.Transform.AFFINE,
                                source['frameToCleanPrintAffine'], Image.Resampling.BICUBIC)
    pixels = np.asarray(image.convert('L'), dtype=float)
    ref = marks['ribs'][frame]
    start, end = np.array(ref['line'])
    direction = (end-start)/np.linalg.norm(end-start)
    normal = np.array([-direction[1], direction[0]])
    u = np.arange(*ref['sampleIntervalPx'], .2)
    for row in ref['rows']:
        line = start+direction*u[:,None]+normal*row['offset']
        levels = map_coordinates(pixels, [line[:,1],line[:,0]], order=1)
        residual = levels-gaussian_filter1d(levels, 3.7/.2)
        peaks,_ = find_peaks(residual,prominence=np.std(residual)*.6,distance=7)
        low, high = row['readableIntervalPx']
        picks = np.round(u[peaks][(u[peaks]>=low)&(u[peaks]<=high)], 1)
        if list(picks) != row['peaks']:
            raise ValueError(f'{frame}, row {row["offset"]}: {picks}')
        print(f'{frame} {row["offset"]:+} px: {len(picks)} marks, mean pitch {np.diff(picks).mean():.2f} px')
