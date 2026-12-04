"""1986 Mobot: compare the near hood silhouette in two fixed archival cameras.
Uses manually marked visible points, not metric dimensions or hidden structure.
"""
from pathlib import Path
import json
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
REG=ROOT/'research/mobot/1986/v7/registration/registration.json'
MARKS={'fig6':[[413,639],[426,634],[439,633],[458,633],[477,640],[496,654],[511,669],[523,687],[531,706],[535,725]],
       'fig9':[[667,784],[676,768],[687,745],[702,728],[715,720],[729,718],[744,721],[762,731],[780,744],[796,758],[811,774],[821,789]]}
ANCHOR=-.586
GRID=np.arange(9,21)*.05
def reference():
    angle=np.linspace(np.pi,0,33)
    x=-.524+.456*np.cos(angle)
    y=.838+.281*np.sin(angle)
    k=(y-.800)/.319
    return np.c_[x-.062*k,y-.062*k]
def new_profile(factor):
    src=reference()
    src[:,0]=ANCHOR+(src[:,0]-ANCHOR)*np.where(src[:,0]>ANCHOR,factor,1)
    return src
def project(cam,z,xy):
    a,e,q=np.deg2rad([cam[k] for k in ('azimuth','elevation','roll')])
    m=cam['pxPerSceneUnit']*np.array([[np.cos(q),-np.sin(q)],[-np.sin(q),-np.cos(q)]])@np.array([
       [np.cos(a),0,-np.sin(a)],[-np.sin(a)*np.sin(e),np.cos(e),-np.cos(a)*np.sin(e)]])
    return np.c_[xy,np.full(len(xy),z)]@m.T+[cam['cx'],cam['cy']]
def rms(trace,target):
    a,b=trace[:-1],trace[1:]
    s=b-a; t=np.clip(np.einsum('msk,sk->ms',target[:,None,:]-a[None,:,:],s)/np.einsum('sk,sk->s',s,s),0,1)
    d=np.linalg.norm(a+t[:,:,None]*s-target[:,None,:],axis=2).min(axis=1)
    return float(np.sqrt(np.mean(d*d)))
def study():
    cams=json.loads(REG.read_text())['views']
    out={'scope':'2D contour residual in the two original crop rasters with unchanged archival cameras. One front-half longitudinal factor fit on fig6 only; fig9 held out. Not physical dimensions.',
         'anchorX':ANCHOR,'factorGrid':GRID.round(2).tolist(),'fit':'fig6','holdout':'fig9','views':{}}
    def line(fig,k):return project(cams[fig]['camera'],.3925 if fig=='fig6' else -.3925,new_profile(k))
    win=round(float(min(GRID,key=lambda k:rms(line('fig6',k),np.array(MARKS['fig6'])))),2);out['frontFactor']=win
    for f,marks in MARKS.items():
        p=np.array(marks);old,new=line(f,1),line(f,win)
        gains=[rms(old,p+[x,y])-rms(new,p+[x,y]) for x in (-8,0,8) for y in (-8,0,8)]
        out['views'][f]={'marked':marks,'projectedV13':old.round(2).tolist(),'projectedV14':new.round(2).tolist(),
                         'rmsPx':[round(rms(old,p),2),round(rms(new,p),2)],'gainPxWithCommonMarkShift8':[round(min(gains),2),round(max(gains),2)],
                         'source':'https://elib.biblioatom.ru/data/ovchinnikov_roboty-v-chernobyle_2019/jpg/'+('0074.jpg' if f=='fig6' else '0075.jpg')}
    return out
if __name__=='__main__':print(json.dumps(study(),indent=2))
