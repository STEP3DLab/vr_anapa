"""Independent P031 camera sensitivity, using only fixed chassis and track references."""
import importlib.util
import json
import sys
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

root = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("winter", root / "motion-winter.py")
w = importlib.util.module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(w)
read = lambda name: json.loads((root / name).read_text())
data = read("outer-hardware-marks.json")["winter"]
emblem = read("outer-hardware-results.json")["v39-lab"]["hoodMarkWorld"]
line = data["trackLine"]

def rail(screen, zone, z):
    points = [[x, y+line["heightOffset"], z] for x,y in line["ends"]]
    a,b = screen(points)
    return a[1]+(zone["x"]-a[0])*(b[1]-a[1])/(b[0]-a[0])

def fixed_camera(focal, hood_shift=0, edge_shift=0):
    rotation = Rotation.from_matrix(w.orient).as_rotvec()
    if focal is None:
        start = [*rotation,np.log(w.s[0]),*w.image_centre]
        def project(world,q):
            return ((np.atleast_2d(world)-w.near_centre) @ Rotation.from_rotvec(q[:3]).as_matrix()[:2].T
                    *np.exp(q[3])+q[4:6])
    else:
        start = [*rotation,*((w.image_centre-w.centre)/w.s[0]),focal/w.s[0]]
        def project(world,q):
            transformed = (np.atleast_2d(world)-w.near_centre) @ Rotation.from_rotvec(q[:3]).as_matrix().T+q[3:6]
            return w.centre+focal*transformed[:,:2]/transformed[:,2:]
    def residual(q):
        screen=lambda world:project(world,q)
        hood,edge=data["hoodBase"],data["innerTrack"]
        return np.r_[(screen(w.world[w.fit])-w.xy[w.fit]).ravel()/10,
                     (screen(hood["world"])[0]-hood["pixel"]-[0,hood_shift])/hood["readPx"],
                     (rail(screen,edge,line["innerZ"])-edge["y"]-edge_shift)/edge["readPx"]]
    result=least_squares(residual,start)
    return lambda points:project(points,result.x)

def check(screen):
    residual=np.linalg.norm(screen(w.world[w.check])-w.xy[w.check],axis=1)
    rim=data["holdOuterTrack"]
    return {"unusedWheelIndices":w.check,"wheelErrorsPx":w.rounded(residual),
            "wheelRmsPx":round(float(np.sqrt(np.mean(residual**2))),2),
            "hoodBaseErrorPx":round(float(np.linalg.norm(screen(data["hoodBase"]["world"])-data["hoodBase"]["pixel"])),2),
            "innerEdgeSignedYPx":round(rail(screen,data["innerTrack"],line["innerZ"])-data["innerTrack"]["y"],2),
            "heldOuterEdgeSignedYPx":round(rail(screen,rim,line["outerZ"])-rim["y"],2),
            "heldEmblemErrorPx":round(float(np.linalg.norm(screen(emblem)-data["holdEmblem"]["pixel"])),2),
            "independentPose":{k:w.pose_check(screen,v["reference"]) for k,v in w.study["loader"].items()}}

def main():
    output={}
    for key,focal in [("orthographic",None),("focal1500",1500),("focal2800",2800)]:
        out={"wheelOnly":check(w.camera(focal)),"fixedReferences":check(fixed_camera(focal))}
        varied=[]
        for hood in [-7,7]:
            for edge in [-8,8]:
                p=w.pose_check(fixed_camera(focal,hood,edge),w.study["loader"]["trial"]["reference"])
                varied.append([p["marks"][k]["errorPx"] for k in ("nearLip","farLip")])
        out["edgeAndHoodReadingSensitivityPx"]={"nearFarMin":w.rounded(np.min(varied,axis=0)),"nearFarMax":w.rounded(np.max(varied,axis=0))}
        output[key]=out
    (root/"outer-hardware-winter.json").write_text(json.dumps(output,indent=2)+"\n")

if __name__=="__main__":
    main()
