"""Read measured coordinates from supplied originals. No photo pixels are written.
Pass M02, F6, F9 (registered PNG crops), S04 and P014 in that order.
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

marks = json.loads(Path(__file__).with_name('archive-audit-marks.json').read_text())
output = {}
for name, path in zip(marks['sourceSha256'], map(Path, sys.argv[1:]), strict=True):
    if hashlib.sha256(path.read_bytes()).hexdigest() != marks['sourceSha256'][name]:
        raise ValueError(f'Unexpected original for {name}')
    img = np.asarray(Image.open(path).convert('L'), dtype=float)
    if name in marks['sleeve']:
        ref = marks['sleeve'][name]
        x, half = ref['x'], ref['halfWidth']
        trace = img[:, x-half:x+half+1].mean(axis=1)
        upper, lower = [int(lo + np.argmin(trace[lo:hi+1])) for lo, hi in ref['windows']]
        output[name] = dict(x=x, upperY=upper, lowerY=lower, intervalPx=lower-upper)
        continue

    scale = img.shape[1] / 1000
    ref = marks['wheels'][name]
    def read_chord(x, y):
        # Read the connected light face across its centre at half local contrast.
        dx = np.arange(-20, 20.01, .1)
        values = map_coordinates(img, [(np.full_like(dx, y)+.5)*scale-.5,
                                       (x+dx+.5)*scale-.5], order=1)
        annulus = float(np.median(values[abs(dx) >= 16]))
        centre = float(np.median(values[abs(dx) <= 4]))
        edges = []
        mid = len(dx)//2
        for fraction in [.35, .5, .65]:
            threshold = annulus + fraction*(centre-annulus)
            left = np.flatnonzero(values[:mid] <= threshold)[-1]
            right = mid + np.flatnonzero(values[mid:] <= threshold)[0]
            edges.append([round(x+float(dx[left]), 2),round(x+float(dx[right]), 2)])
        return dict(centrePx=[x,y], edgesPx=edges,
                    widthPx=round(edges[1][1]-edges[1][0], 2),
                    centreMinusAnnulusGray=round(centre-annulus, 2))
    output[name] = {k:read_chord(*ref[k]) for k in ['rear','front']}
    output[name]['lower'] = [read_chord(*point) for point in ref['lower']]
# Register the independent exposure without using the tested rear centre.
# The four anchors describe axle stations which are unchanged in both releases.
anchors = json.loads(Path(__file__).with_name('batanov-raised-marks.json').read_text())['chassis']
source = np.column_stack((anchors['P014'], np.ones(len(anchors['P014']))))
target = np.asarray(anchors['S04'])
indices = marks['p014WheelRegistration']['fitIndices']
matrix = np.linalg.lstsq(source[indices], target[indices], rcond=None)[0]
residual = np.linalg.norm(source@matrix-target, axis=1)
output['registrationP014'] = dict(referenceFromRaised=[matrix[:2].T.tolist(), matrix[2].tolist()],
                                  fitIndices=indices, residualsPx=np.round(residual,3).tolist(),
                                  rearCentreHoldoutPx=round(float(residual[0]),3))
print(json.dumps(output, indent=2))
