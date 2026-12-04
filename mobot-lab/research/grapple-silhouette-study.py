import pathlib, numpy as np,json,subprocess
from scipy.spatial import ConvexHull
# Run from the repository: python mobot-lab/research/grapple-silhouette-study.py
# Requirements: Node, NumPy, SciPy. Historical measurements live in the repository.
here=pathlib.Path(__file__).resolve().parent
root=here.parents[1]/'research/mobot/1986/v7'
extractor=here/'grapple-silhouette-samples.mjs'
new=subprocess.check_output(['node',extractor])
assert new==subprocess.check_output(['node',extractor,'--v7']), 'Jaw meshes differ from v7'
samples=json.loads(new)
views=json.loads((root/'registration/registration.json').read_text())['views']
measure=json.loads((root/'experiments/jaw-photo.json').read_text())
out=[]
scale=np.arange(.60,1.401,.025)
for figure in samples:
 view=views[figure]; obs=measure[figure]['measurement']; c=view['camera']
 az,el,roll=np.radians([c['azimuth'],c['elevation'],c['roll']])
 P=c['pxPerSceneUnit']*np.array([[np.cos(roll),-np.sin(roll)],[-np.sin(roll),-np.cos(roll)]])@np.array([[np.cos(az),0,-np.sin(az)],[-np.sin(az)*np.sin(el),np.cos(el),-np.cos(az)*np.sin(el)]])
 angles=np.radians(np.arange(-180,180))
 C,S=np.cos(angles),np.sin(angles); Z=np.zeros_like(C); O=np.ones_like(C)
 R=np.stack((C,Z,S,Z,O,Z,-S,Z,C),axis=1).reshape(-1,3,3)
 target=np.diff(obs['rib'],axis=0)[0]
 width=obs['xBounds'][1]-obs['xBounds'][0]
 rows=[]
 for grab in range(33):
  j=samples[figure][grab]['jaws']
  raw=np.concatenate([item['points'] for item in j])
  hull=raw[ConvexHull(raw).vertices]
  rib=np.array(j[0]['ribVector']); across=rib.copy(); across[1]=0; across/=np.linalg.norm(across)
  length=np.array([across[2],0,-across[0]])
  rows.append((hull,rib,np.outer(length,length),np.outer(across,across)))
 table=np.full((len(scale),len(scale),4),np.nan)
 for i,k in enumerate(scale):
  for l,q in enumerate(scale):
   lows,highs,errs,cnt=[],[],[],0
   for hull,rib,L,Q in rows:
    changes=np.eye(3)+(k-1)*L+(q-1)*Q
    ps=P@R@changes; screen=ps@rib
    valid=np.minimum(np.linalg.norm(screen-target,axis=1),np.linalg.norm(screen+target,axis=1))<=2*obs['endpointRadius']
    if not valid.any():continue
    widths=np.ptp(ps[valid,0,:]@hull.T,axis=1)
    lows.append(widths.min());highs.append(widths.max());errs.append(np.min(np.abs(widths-width)))
    cnt+=np.count_nonzero(np.abs(widths-width)<=sum(obs['edgeRadius']))
   if lows:table[i,l]=min(lows),max(highs),min(errs),cnt
 base=table[16,16].tolist(); print(figure,base,np.count_nonzero(table[:,:,3]>0))
 out.append(table)
a,b=out
def matches(table,tol):
 return np.isfinite(table[:,:,2])&(table[:,:,2]<=tol)
m1,m2=matches(a,14),matches(b,36)
i,j=np.unravel_index(np.where(m1,np.nan_to_num(b[:,:,2],nan=np.inf),np.inf).argmin(),a.shape[:2])
p,q=np.unravel_index(np.where(m2,np.nan_to_num(a[:,:,2],nan=np.inf),np.inf).argmin(),a.shape[:2])
def record(i,j):
 return dict(foreAft=round(scale[i],3),across=round(scale[j],3),errorsPx=[round(a[i,j,2],2),round(b[i,j,2],2)])
def band(row):
 return [round(k,2) for k in row[:3]]+[int(row[3])]
def mask(m):return [''.join('1' if val else '0' for val in row) for row in m]
result=dict(model="1986 v14-lab (same jaw geometry as v7)",registration="archival chassis cameras fixed",scaleGrid=[round(k,3) for k in scale],
 yawSamples=360,openingSamples=33,twoViewTrials=int(len(scale)**2*360*33*2),
 frames={f:dict(observedWidthPx=measure[f]['measurement']['xBounds'][1]-measure[f]['measurement']['xBounds'][0],
   halfWidthBandPx=sum(measure[f]['measurement']['edgeRadius']),ribVectorTolerancePx=2*measure[f]['measurement']['endpointRadius'],
   baseline=[round(k,2) for k in t[16,16,:3]],compatibleScales=int(m.sum()),mask=mask(m))
  for f,t,m in (('fig6',a,m1),('fig9',b,m2))},
 shared=int((m1&m2).sum()),
 bestFig9WithinFig6Band=record(i,j), bestFig6WithinFig9Band=record(p,q),
 edgeSensitivity=[dict(extraPx=n,shared=int((matches(a,14+n)&matches(b,36+n)).sum())) for n in [0,4,8,12]])
(here/'grapple-silhouette-evidence.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(result['twoViewTrials'],result['shared'],result['bestFig9WithinFig6Band'],result['edgeSensitivity'])
