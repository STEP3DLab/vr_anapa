"""Measure two front faces. Optional argument: private directory with C3-3.jpg and C3-4.jpg."""
import hashlib
import itertools
import json
import math
from pathlib import Path
import sys

data = json.loads(Path(__file__).with_name('batanov-front-marks.json').read_text())

def fraction(edges):
    a, b, c, d = edges
    return math.sqrt(1 - (d-a)*(c-b) / ((c-a)*(d-b)))

def limits(edges, delta):
    # Independent edge reading errors, even if the nominal centres move.
    values = [fraction([x+e for x,e in zip(edges, errors)])
              for errors in itertools.product((-delta, delta), repeat=4)]
    return min(values), max(values)

def pick(path, record):
    import numpy as np
    from PIL import Image
    from scipy.ndimage import gaussian_filter1d, map_coordinates
    if hashlib.sha256(path.read_bytes()).hexdigest() != record['sha256']:
        raise ValueError(f'Unexpected source scan {path.name}')
    with Image.open(path) as image:
        grey = np.asarray(image.convert('L'), dtype=float)
    scale = grey.shape[1] / 1000
    a, b = record['line']
    windows = record['xWindows']
    step = 0.15
    x = np.arange(windows[0][0]-4, windows[-1][1]+4, step)
    centre_line = a[1] + (x-a[0]) * (b[1]-a[1]) / (b[0]-a[0])
    for offset in (0, -1.5, 1.5):
        signal = map_coordinates(grey, [(centre_line+offset)*scale, x*scale], order=1)
        slope = np.gradient(gaussian_filter1d(signal, 1.2/step), step)
        edges = []
        for i, (start, end) in enumerate(windows):
            subset = np.flatnonzero((x >= start) & (x <= end))
            peak = subset[np.argmax(slope[subset] * (1 if i % 2 == 0 else -1))]
            edges.append(round(float(x[peak]), 2))
        yield offset, edges

for key, record in data['sources'].items():
    scans = pick(Path(sys.argv[1])/(key+'.jpg'), record) if len(sys.argv) > 1 else [(0, record['edgesX'])]
    for offset, edges in scans:
        if offset == 0 and record['edgesX'] != edges:
            raise ValueError(f'Failed to reproduce {key} edge readings')
        lo, hi = limits(edges, record['edgeTolerancePx'])
        print(f'{key}  line {offset:+.1f} px  edges {edges}  diameter/spacing {fraction(edges):.3f}  [{lo:.3f}, {hi:.3f}]')
