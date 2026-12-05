"""Re-read the 1986 disc heights and 1987 support widths from the archive.

Run with Python and Pillow from any directory. Windows are half-open in native
image pixels. The dark bezel and the merged far-side light in figure 6 are
excluded. The thresholds measure print contrast, not the physical diameter.
"""
from collections import deque
from hashlib import sha256
from io import BytesIO
from math import floor, hypot
from zipfile import ZipFile
from pathlib import Path
import json
from statistics import median

from PIL import Image

here = Path(__file__).resolve().parent
repo = here.parents[1]
marks = json.loads((here / "archive-equipment-marks.json").read_text())


def component_height(image, box, seed, threshold):
    x0, y0, x1, y1 = box
    queue = deque([tuple(seed)])
    visited = set()
    rows = []
    while queue:
        x, y = queue.popleft()
        if (x, y) in visited or not (x0 <= x < x1 and y0 <= y < y1):
            continue
        visited.add((x, y))
        if image.getpixel((x, y)) < threshold:
            continue
        rows.append(y)
        queue.extend(((x-1, y), (x+1, y), (x, y-1), (x, y+1)))
    return max(rows) - min(rows)


def brace_width(image, scan, threshold):
    """Width of the connected central band on a line normal to the brace."""
    x0, y0 = scan["origin"]
    nx, ny = scan["normal"]
    norm = hypot(nx, ny)

    def inside(t):
        x, y = x0 + t * nx / norm, y0 + t * ny / norm
        i, j = floor(x), floor(y)
        fx, fy = x-i, y-j
        value = sum(image.getpixel((i+dx, j+dy)) * wx * wy
                    for dx, wx in ((0, 1-fx), (1, fx))
                    for dy, wy in ((0, 1-fy), (1, fy)))
        return value >= threshold if scan["polarity"] == "bright" else value <= threshold

    if not inside(0):
        raise ValueError(f"Outside the brace at {scan['origin']}")
    extent = 0
    for direction in (-1, 1):
        for step in range(1, 151):
            if not inside(direction * step / 10):
                extent += (step - 0.5) / 10
                break
        else:
            raise ValueError("Unresolved edge within 15 px")
    return round(extent, 2)


def read_supports():
    parts = sorted((here.parent / "downloads").glob("mobot-photo-archive-20261114.zip.part*"))
    with ZipFile(BytesIO(b"".join(p.read_bytes() for p in parts))) as photos:
        for key, source in marks["docking"].items():
            if "braceScans" not in source:
                continue
            raw = photos.read(f"Mobot/02_KhV2/{key}.jpg")
            if sha256(raw).hexdigest() != source["sha256"]:
                raise ValueError(f"{key} differs from the measured scan")
            with Image.open(BytesIO(raw)) as original:
                image = original.resize(source["display"], Image.Resampling.LANCZOS).convert("L")
            for scan in source["braceScans"]:
                widths = [brace_width(image, scan, threshold) for threshold in scan["thresholds"]]
                if widths != scan["widthsPx"]:
                    raise ValueError(f"{key} {scan['side']} expected {scan['widthsPx']}, read {widths}")
                yield key, scan, widths


if __name__ == "__main__":
    for key, source in marks["front"].items():
        path = repo / source["file"]
        if sha256(path.read_bytes()).hexdigest() != source["sha256"]:
            raise ValueError(f"{path} differs from the measured scan")
        with Image.open(path) as original:
            image = original.convert("L")
        for face in source["faces"]:
            heights = [component_height(image, face["box"], face["seed"], t) for t in face["levels"]]
            expected = [entry["height_px"] for entry in face["measurements"]]
            if heights != expected or median(heights) != face["median_height_px"]:
                raise ValueError(f"{key} {face['face']} expected {expected}, read {heights}")
            print(f"{key} {face['face']}: {heights}, median {median(heights)} px")
    for key, scan, widths in read_supports():
        print(f"{key} {scan['side']}: {widths}, median {median(widths)} px")
