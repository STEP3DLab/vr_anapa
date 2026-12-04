"""One-frame cover geometry check. Run from repo root with SciPy and NumPy.
Batanov and Lositsky, fig. 3, original 800x581 (image005.jpg).
An ellipse approximates the disc face. Results do not recover size or depth.
"""
import json
import numpy as np
from scipy.optimize import least_squares

EDGE=np.array([[132,365.9],[138.8,369.1],[142,371.9],[146.0,377.5],[148.4,384.3],[149.45,391.7],[148.45,398.7],[144.7,405.6],[139.3,410.6],[134.2,412.5],[122.6,411.2],[117.6,406.6],[113.8,401.9],[110.2,395.8],[109.5,389],[111.9,382.7],[116.8,374.4],[122.5,368.7]])
HEADS=np.array([[127.8,367.6],[144.7,378.3],[145,401.5],[128.7,413.5],[112.1,402.1],[111.5,379.1]])
ORIGINAL=.925

def ellipse_points(p, coords):
    c=p[:2];t=p[4]
    m=np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])
    return (coords-c)@m.T/p[2:4]

def fit(edge,heads):
    p=least_squares(lambda p: np.linalg.norm(ellipse_points(p,edge),axis=1)-1,
                    [130,390,20,23,0]).x
    return p,ellipse_points(p,heads)

def rms(r,target):return float(np.sqrt(np.mean((r-target)**2)))
def main():
    p,pts=fit(EDGE,HEADS)
    r=np.linalg.norm(pts,axis=1)
    trial=round(round(float(r.mean())/.005)*.005,3)
    rng=np.random.default_rng(1986);sens=[]
    for bound in (1,1.5,2):
        gains=[]
        for _ in range(320):
            _,values=fit(EDGE+rng.uniform(-bound,bound,EDGE.shape),HEADS+rng.uniform(-bound,bound,HEADS.shape))
            vv=np.linalg.norm(values,axis=1)
            gains.append(rms(vv,ORIGINAL)-rms(vv,trial))
        sens.append({'boundsPx':bound,'improved':sum(x>0 for x in gains),'samples':len(gains),
                     'gainMinMax':[round(min(gains),5),round(max(gains),5)]})
    print(json.dumps({'source':'https://storage.arsenal-otechestva.ru/article/2375-chernobylskaya-krysha',
      'image':'https://storage.arsenal-otechestva.ru/images/articles/2026/04/chern/image005.jpg','sourceSize':[800,581],
      'scope':'One photo; affine correction of cover ellipse. Tests marks, not independent photos, absolute measurements or hidden construction.',
      'edgeMarks':EDGE.tolist(),'reliefMarks':HEADS.tolist(),'ellipse':p.round(5).tolist(),
      'normalizedPoints':pts.round(5).tolist(),'normalizedRadius':r.round(5).tolist(),
      'baselineAndTrial':[ORIGINAL,trial],
      'rmsBeforeAfter':[round(rms(r,ORIGINAL),5),round(rms(r,trial),5)],
      'sensitivity':sens},indent=2))

if __name__=='__main__':main()
