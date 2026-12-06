"""Recover two finite planar axes from two exposures. Run with Python + numpy."""
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
marks = json.loads((ROOT / "motion-marks.json").read_text())
wheels = json.loads((ROOT / "batanov-raised-marks.json").read_text())["chassis"]
c0, x, y, z = np.array(marks["cameraS04"])
cam = np.stack((x-c0, y-c0)).T
depth = z-c0


def unproject(p, plane):
    return (p-c0-plane*depth) @ np.linalg.inv(cam).T


def project(p, plane):
    return p @ cam.T + c0 + plane*depth


def registration(src, dst, similarity=False):
    if similarity:
        u, v = np.diff(src, axis=0)[0], np.diff(dst, axis=0)[0]
        a, b = np.dot(u, v)/np.dot(u, u), (u[0]*v[1]-u[1]*v[0])/np.dot(u, u)
        r = np.array([[a,-b],[b,a]])
        return r, dst[0]-r@src[0]
    matrix = np.linalg.lstsq(np.column_stack((src, np.ones(len(src)))), dst, rcond=None)[0]
    return matrix[:2].T, matrix[2]


def apply(transform, p):
    return np.asarray(p) @ transform[0].T + transform[1]


def rigid(src, dst):
    a, b = src-src.mean(0), dst-dst.mean(0)
    c = np.vdot(a[:,0]+1j*a[:,1], b[:,0]+1j*b[:,1])
    c /= abs(c)
    r = np.array([[c.real,-c.imag],[c.imag,c.real]])
    return r, dst.mean(0)-r@src.mean(0)


def fit(mode, rng=None):
    def perturb(points, radius):
        points = np.array(points, dtype=float)
        return points if rng is None else points+rng.uniform(-radius, radius, points.shape)

    old, new = [perturb(wheels[k], 3) for k in ("S04", "P014")]
    kept = marks["wheelFitIndices"] if mode == "affine" else [0,1]
    camera = registration(new[kept], old[kept], mode == "similarity")
    transforms, check, planes = [], {}, []
    for part in ("carrier", "cheek"):
        p = perturb(marks[part]["marks"], 2)
        plane = marks["z"][part] + (rng.uniform(-.04,.04) if rng else 0)
        planes.append(plane)
        train = marks[part]["fit"]
        a, b = unproject(p[:,:2], plane), apply(camera, p[:,2:])
        tf = rigid(a[train], unproject(b[train], plane))
        transforms.append(tf)
        rest = [i for i in range(len(p)) if i not in train]
        check[part] = np.linalg.norm(project(apply(tf,a[rest]),plane)-b[rest],axis=1).tolist()
    (r,t), (s,d) = transforms
    rear, front = np.linalg.solve(np.eye(2)-r,t), np.linalg.solve(r-s,d-t)
    turn = lambda m: float(np.degrees(np.arctan2(m[1,0],m[0,0])))
    def listof(p): return np.asarray(p).tolist()
    return dict(rearXY=listof(rear), frontXY=listof(front), rearPx=listof(project(rear, planes[0])),
                frontPx=listof(project(front,planes[1])), liftDeg=turn(r), relativeDeg=turn(s)-turn(r),
                cheekDeg=turn(s), heldOutPx=check,
                wheelUnusedPx=np.linalg.norm(apply(camera,new)-old,axis=1)[[i for i in range(len(old)) if i not in kept]].tolist(),
                raisedToReference=[listof(camera[0]),listof(camera[1])])


def main():
    base, alternative = fit("affine"), fit("similarity")
    rng = np.random.default_rng(1987)
    samples = [fit("affine", rng) for _ in range(600)]
    bounds = {k:np.round(np.percentile([s[k] for s in samples],[5,95],axis=0),4).tolist()
              for k in ("rearPx","frontPx","liftDeg","relativeDeg")}
    out = dict(fit=base, twoWheelSensitivity=alternative, perturbation5to95=bounds,
               perturbation="600 deterministic trials, independent rectangular coordinate perturbations ±3 px wheel, ±2 px texture, ±0.04 model units plane. Sensitivity only.",
               referenceStationsXY={k:unproject(np.array(p),marks["z"]["cheek" if k=="lip" else "case"]).tolist()
                                    for k,p in marks["stationsS04"].items()})
    (ROOT / "motion-fit.json").write_text(json.dumps(out,indent=2)+"\n")


if __name__ == "__main__":
    main()
