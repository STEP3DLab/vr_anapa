"""Measure tread spacing, wheel caps and jaw recesses in the dated public photographs.

Run with the joined Mobot photo archive as the single argument. F6 uses the
original PNG in the repository. Output is independent of the model geometry.
"""
import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage, signal


def photo(archive, key):
    if key == 'F6':
        path = Path(__file__).resolve().parents[2] / 'mobot-assets/archive/1986-fig6.png'
        return np.asarray(Image.open(path).convert('L'), dtype=float)
    path = next(p for p in archive.namelist() if p.endswith('/' + key + '.jpg'))
    return np.asarray(Image.open(io.BytesIO(archive.read(path))).convert('L'), dtype=float)


def pitch(image, mark):
    (x0, y0), (x1, y1) = mark['line']
    x = np.arange(x0, x1 + 1)
    y = np.linspace(y0, y1, len(x))
    lo, hi = mark['periodRange']
    readings = []
    for offset in (-2, 0, 2):
        line = np.mean([ndimage.map_coordinates(image, [y + offset + dy, x], order=1)
                        for dy in (-1, 0, 1)], axis=0)
        trace = ndimage.gaussian_filter1d(line - ndimage.gaussian_filter1d(line, hi), .7)
        correlations = [np.corrcoef(trace[:-lag], trace[lag:])[0, 1] for lag in range(lo, hi + 1)]
        period = int(np.argmax(correlations)) + lo
        peaks, _ = signal.find_peaks(trace, distance=.78 * period, prominence=.65 * trace.std())
        widths = signal.peak_widths(trace, peaks, rel_height=.5)[0]
        readings.append({'offset': offset, 'periodPx': period, 'correlation': round(max(correlations), 3),
                         'brightWidthOverPeriod': round(float(np.median(widths) / period), 3)})
    return readings


def wheel_caps(image, mark):
    rows = []
    lo, hi = mark['rangeY']
    for x, radius in zip(mark['centresX'], mark['outerRadiiPx']):
        region = image[lo:hi, x - 60:x + 60]
        values = []
        for threshold in mark['thresholds']:
            labels, _ = ndimage.label(region > threshold)
            centre_label = labels[int(np.argmax(np.sum(labels > 0, axis=1))), 60]
            if not centre_label:
                centre_label = 1 + np.argmax(np.bincount(labels.ravel())[1:])
            y, x_pixels = np.where(labels == centre_label)
            values.append(round((x_pixels.max() - x_pixels.min() + 1) / (2 * radius), 3))
        rows.append(values)
    return rows


def jaw_edge(image, mark):
    (x0, y0), (x1, y1) = mark['line']
    radius = mark['searchRadius']
    image = ndimage.gaussian_filter(image, .7)
    ys = np.arange(y0, y1 + 1)
    edge = []
    for y, x in zip(ys, np.linspace(x0, x1, len(ys))):
        start = int(x) - radius
        strip = image[y, start:start + 2 * radius + 1]
        edge.append(start + np.argmin(np.gradient(strip)))
    residual = ndimage.gaussian_filter1d(edge - np.polyval(np.polyfit(ys, edge, 1), ys), 1)
    lo, hi = mark['periodRange']
    correlations = [np.corrcoef(residual[:-lag], residual[lag:])[0, 1] for lag in range(lo, hi + 1)]
    return {'periodPx': lo + int(np.argmax(correlations)), 'correlation': round(max(correlations), 3),
            'reliefP90MinusP10Px': round(float(np.percentile(residual, 90) - np.percentile(residual, 10)), 2)}


if __name__ == '__main__':
    marks = json.loads(Path(__file__).with_name('workshop-marks.json').read_text())
    with zipfile.ZipFile(sys.argv[1]) as archive:
        data = {'track': {key: pitch(photo(archive, key), mark) for key, mark in marks['track'].items()},
                'jawEdge': {key: jaw_edge(photo(archive, key), mark) for key, mark in marks['jawEdge'].items()},
                'wheelCapWidthOverWheelDiameter': wheel_caps(photo(archive, 'S04'), marks['wheelCap'])}
    print(json.dumps(data, indent=2))
