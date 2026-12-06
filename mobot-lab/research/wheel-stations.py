"""Transfer wheel stations between exposures using three near-side hubs.
The axial approximation ignores the small deviations from a single line.
Input and output coordinates refer to the published WebP rasters.
"""
import json
from pathlib import Path
import numpy as np

views = json.loads((Path(__file__).resolve().parents[1] / "data/chassis-camera-check.json").read_text())["views"]
for frame, data in views.items():
    keys = data["train"] + data["hold"]
    image = dict(zip(keys, data["trainXY"] + data["holdXY"]))
    model = dict(zip(keys, data["trainXYZ"] + data["holdXYZ"]))
    start, middle, end = (np.array(image[f"r{i}"]) for i in (1, 4, 7))
    span = end - start
    b = np.dot(middle-start, span) / np.dot(span, span)
    for variant, xs in [("v33", [model[f"r{i}"][0] for i in range(1,8)]), ("equal", list(range(7)))]:
        stations = (np.array(xs)-xs[0]) / (xs[-1]-xs[0])
        a = stations[3]
        h = b*(1-a)/(a*(1-b))
        errors = []
        for i in (2,3,5,6):
            t = stations[i-1]
            xy = start + span*h*t/(1+(h-1)*t)
            errors.append(np.linalg.norm(xy-image[f"r{i}"]))
        print(frame, variant, "RMS px", round(float(np.sqrt(np.mean(np.square(errors)))),2))
