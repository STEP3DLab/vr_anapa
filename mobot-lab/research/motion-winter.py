"""Hold-out winter camera. No bucket vertex or moving feature enters a fit."""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

root = Path(__file__).resolve().parent
read = lambda file: json.loads((root / file).read_text())
marks, study = read("motion-winter-marks.json"), read("motion-check.json")
world = np.column_stack((study["wheelXY"], marks["wheelZ"]))
xy = np.array([p or [np.nan,np.nan] for p in marks["points"]])
fit = marks["fitIndices"]
check = [i for i,p in enumerate(marks["points"]) if p and i not in fit]
centre = np.array([500,500*marks["size"][1]/marks["size"][0]])
# Start at a weak-perspective camera on the observed near side. The far end of
# fixed track shoes points right and up. No working-tool features set the sign.
m = np.linalg.lstsq(np.column_stack((world[fit,:2],np.ones(len(fit)))),xy[fit],rcond=None)[0]
a = m[:2].T
u,s,_ = np.linalg.svd(a)
dz = u[:,1]*np.sqrt(max(0,s[0]**2-s[1]**2))
if dz[0] < 0:
    dz *= -1
row = np.column_stack((a,dz))/s[0]
orient = np.vstack((row,np.cross(*row)))
near_centre, image_centre = world[fit].mean(0), xy[fit].mean(0)
def rounded(p):
    return np.round(p,2).tolist()


def camera(focal):
    if focal is None:
        def proj(p,q):
            return (p-near_centre) @ Rotation.from_rotvec(q[:3]).as_matrix()[:2].T * np.exp(q[3]) + q[4:6]
        guess = [*Rotation.from_matrix(orient).as_rotvec(),np.log(s[0]),*image_centre]
    else:
        def proj(p,q):
            v = (p-near_centre) @ Rotation.from_rotvec(q[:3]).as_matrix().T + q[3:6]
            return centre+focal*v[:,:2]/v[:,2:]
        guess = [*Rotation.from_matrix(orient).as_rotvec(), *((image_centre-centre)/s[0]),focal/s[0]]
    q = least_squares(lambda p:(proj(world[fit],p)-xy[fit]).ravel(),guess).x
    return lambda w:proj(np.atleast_2d(w),q)


def pose_check(screen, ref):
    rear, front = np.array(ref["rear"]), np.array(ref["front"])
    def rotated(a, p):
        c, s = np.cos(a), np.sin(a)
        return np.array([[c,-s],[s,c]]) @ p

    def at(angles, key, far=False):
        a,b = angles
        p = np.array(ref[key])
        base = rear+rotated(a,front-rear)
        if key == "upperRear":
            xy = rear+rotated(a,p[:2]-rear)
        else:
            xy = base+rotated(a+b,p[:2]-front)
        return screen([*xy,-p[2] if far else p[2]])[0]

    def residual(q):
        return np.concatenate([(at(q,k)-marks[k])/marks[k+"ReadPx"] for k in ("nearTop","upperRear")])

    # Wide numerical bounds, not measured operational stops. Multiple starts
    # guard against the wrapped solution of a two-hinge planar arm.
    fits = [least_squares(residual,np.radians([a,b]),bounds=(-np.pi/2,np.pi/2))
            for a,b in [(0,0),(-40,40),(40,-40)]]
    best = min(fits,key=lambda x:x.cost)
    points = {}
    for key,part,far in [("nearTop","nearTop",False),("upperRear","upperRear",False),
                         ("farTop","nearTop",True),("nearLip","nearLip",False),("farLip","nearLip",True)]:
        p = at(best.x,part,far)
        points[key] = {"projectedPx":rounded(p),"errorPx":round(float(np.linalg.norm(p-marks[key])),2)}
    return {"liftAndRelativeDegrees":rounded(np.degrees(best.x)), "marks":points}


def main():
    result = {}
    for label,focal in [("orthographic",None),("focal1500",1500),("focal2800",2800)]:
        screen = camera(focal)
        held = np.linalg.norm(screen(world[check])-xy[check],axis=1)
        out = {"unusedWheelIndices":check,"unusedWheelErrorsPx":rounded(held),
               "wheelRmsPx":round(float(np.sqrt(np.mean(held**2))),2),
               "fitRmsPx":round(float(np.sqrt(np.mean(np.linalg.norm(screen(world[fit])-xy[fit],axis=1)**2))),2),"endpoints":{}}
        for version,coords in study["curves"].items():
            near = np.array(coords)
            far = near.copy()
            far[:,2] *= -1  # Shell width is inherited unchanged and bilaterally symmetric.
            endpoints = {}
            for name,vertices in [("near",near),("far",far)]:
                pixels = screen(vertices)
                errors = np.linalg.norm(pixels-marks[name+"Lip"],axis=1)
                index = int(np.argmin(errors))
                endpoints[name] = dict(startPx=rounded(pixels[0]),endPx=rounded(pixels[-1]),nearestIndex=index,
                                       nearestXY=rounded(pixels[index]),minErrorPx=round(float(errors[index]),2))
            out["endpoints"][version] = endpoints
            out.setdefault("independentPose",{})[version] = pose_check(screen,study["loader"][version]["reference"])
        result[label] = out
    (root/"motion-winter.json").write_text(json.dumps(result,indent=2)+"\n")


if __name__ == "__main__":
    main()
