"""Match P08 (292 × 232) to the figure extracted with pdfimages -f 3 -l 3 -png.

Usage: python plate-edges-reprint.py P08.png article-001.png
Only numeric observations are written. Both source images stay with the reader.
"""
import hashlib
import json
import sys
from itertools import product
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.optimize import minimize

a, b = (Image.open(name).convert('L') for name in sys.argv[1:])
assert a.size == (292, 232) and b.size == (1249, 927)
source = np.asarray(a, dtype=float)
scale = a.width / b.width
print_size = (a.width, round(b.height * scale))
target = np.asarray(b.resize(print_size, Image.Resampling.LANCZOS), dtype=float)
# Chassis only in the fit. Samples on the moving assemblies remain outside it.
anchors = {'rear wheel': [266, 167], 'lower rollers': [199, 198], 'platform edge': [151, 163],
           'turret foot': [159, 141], 'hood mark': [237, 137],
           'front platform corner': [117, 165], 'lower chassis rail': [140, 177]}
holdout = {'boom nose': [267, 29], 'suspended grab': [254, 117], 'bucket heel': [104, 169],
           'cutting lip': [44, 195]}

def affine(p, xy):
    a, b, c, d, dx, dy = p
    x, y = xy
    return np.array((a*x + b*y + dx, c*x + d*y + dy))

def correlation(p, centre, offset=(0, 0)):
    xx, yy = np.meshgrid(np.arange(-8, 9) + centre[0], np.arange(-8, 9) + centre[1])
    src = source[yy, xx].ravel()
    x, y = affine(p, (xx, yy))
    dst = map_coordinates(target, (y + offset[1], x + offset[0]), order=1, mode='nearest').ravel()
    src = src - src.mean()
    dst = dst - dst.mean()
    return float(src @ dst / max(1e-9, np.linalg.norm(src)*np.linalg.norm(dst)))

# The two reproductions have different horizontal and vertical enlargement.
# Determine one affine map from chassis patches, then freeze it for the four
# other parts. Local patch translations below measure the residual in pixels.
def patch_match(transform, centre, radius):
    offsets = product(range(-radius, radius + 1), repeat=2)
    return max((correlation(transform, centre, (dx, dy)), dx, dy) for dx, dy in offsets)

transform = np.array([1.02, 0., 0., 1., -6., -10.])
centres = np.array(list(anchors.values()))
design = np.column_stack((centres, np.ones(len(centres))))
for _ in range(5):
    matched = []
    for centre in centres:
        _, dx, dy = patch_match(transform, centre, 10)
        shift = minimize(lambda q: -correlation(transform, centre, q), (dx, dy),
                         method='Nelder-Mead', options={'xatol': 0.002, 'fatol': 0.000001}).x
        matched.append(affine(transform, centre) + shift)
    matrix = np.linalg.lstsq(design, matched, rcond=None)[0].T
    transform = np.r_[matrix[:, :2].ravel(), matrix[:, 2]]

checks = {}
for label, centre in holdout.items():
    corr, dx, dy = patch_match(transform, centre, 6)
    checks[label] = {'centreP08': centre, 'correlationAtPrediction': round(correlation(transform, centre), 3),
                     'bestShiftPx': [dx, dy], 'peakCorrelation': round(corr, 3)}

print(json.dumps({
    'source': 'Reznik and Moiseenko, Alma Mater 6 (2025), p. 70, fig. 2; SKTB PR technical account, fig. 8',
    'article': 'https://www.almavest.ru/articles/studencheskie-konstruktorskie-byuro-chast-2-perspektivy-razvitiya',
    'doi': 'https://doi.org/10.20339/am.06-25.068',
    'pdfSha256': '24514c029528965b9c0474b636082ab7f4a3a98a4a7f726f03f6964b38b18468',
    'P08': 'http://sktbpr.ru/sites/default/files/chernobyl/08.png',
    'sourceSizes': {'P08': a.size, 'figure2': b.size},
    'P08sha256': hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest(),
    'publicationLumaSha256': hashlib.sha256(b.tobytes()).hexdigest(), 'matchedRasterSize': print_size,
    'coordinateUnits': 'pixels at width 292; fitted affine transform maps P08 to the resampled publication',
    'chassisPatches': anchors, 'affine': transform.round(6).tolist(),
    'chassisMeanCorrelation': round(float(np.mean([correlation(transform, c) for c in anchors.values()])), 3),
    'holdout': checks, 'independentExposures': 1, 'newlyScored': 0,
    'scope': 'A higher-resolution reproduction of P08. The opposite boom directions distinguish this workshop photograph from T01. It supplies no additional field-gripper or lift-axis validation.'
}, indent=2))
