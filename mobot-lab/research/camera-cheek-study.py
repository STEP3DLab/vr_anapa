"""Approximate perimeter of the near camera bracket from Batanov & Lositsky fig. 3.
One oblique photograph, sampled outline, not a development drawing or 3D calibration.
"""
import json
import numpy as np

REF=np.array([[411,65],[479,143]],dtype=float)
MODEL_REF=np.array([[-.117,-.020],[-.01,-.116]])
FULL=np.array([[431,48],[450,50],[447,75],[443,104],[445,115],[452,123],[485,132],
               [484,157],[424,146],[422,134],[423,106],[426,77]],dtype=float)
KEEP=[0,1,3,5,6,7,8,10]
HOLDOUT=[2,4,9,11]

def apply(p,src,dst):
    v=src[1]-src[0];u=dst[1]-dst[0]
    vn=np.array([-v[1],v[0]]);un=np.array([u[1],-u[0]])
    return dst[0]+(p-src[0])@np.vstack([v,vn]).T@np.vstack([u,un])/(v@v)

def nearest(p,polygon):
    a=polygon;b=np.roll(a,-1,axis=0);v=b-a
    t=np.clip(np.sum((p-a)*v,axis=1)/np.sum(v*v,axis=1),0,1)
    return float(np.min(np.linalg.norm(p-(a+t[:,None]*v),axis=1)))

def main():
    a,b=MODEL_REF
    v=b-a
    normal=np.array([-v[1],v[0]])/np.linalg.norm(v)*.023/2
    # Existing bar projected as a rectangle of its nominal width, not an optical render.
    base=apply(np.array([a+normal,a-normal,b-normal,b+normal]),MODEL_REF,REF)
    new=FULL[KEEP]
    rows=[[nearest(p,base),nearest(p,new)] for p in FULL[HOLDOUT]]
    out={'source':'https://storage.arsenal-otechestva.ru/article/2375-chernobylskaya-krysha',
         'image':'https://storage.arsenal-otechestva.ru/images/articles/2026/04/chern/image005.jpg',
         'scope':'Visible near cheek only. Points from one photograph. Reference image span fitted to unchanged approximate model anchors. No depth, holes, attachment, physical scale or far-side shape inferred.',
         'imageSize':[800,581],'referencePixels':REF.tolist(),'modelReference':MODEL_REF.tolist(),
         'marksPx':FULL.tolist(),'fitMarks':KEEP,'holdoutMarks':HOLDOUT,
         'polygonLocal':apply(new,REF,MODEL_REF).round(6).tolist(),
         'nominalBarPx':base.round(2).tolist(),'errorsPx':np.round(rows,2).tolist(),
         'meanErrorPx':np.mean(rows,axis=0).round(2).tolist()}
    print(json.dumps(out,indent=2))
if __name__=='__main__':main()
