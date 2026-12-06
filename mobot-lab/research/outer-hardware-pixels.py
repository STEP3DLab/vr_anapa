"""Photometric readings from separately supplied originals. Output contains coordinates only."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates

parser=argparse.ArgumentParser()
for name in ["S04","P014","P016"]:
    parser.add_argument(name,type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parent
bands={"S04":[(241.6,575.3),(262.8,575.3),(283.3,576.5),(303.8,576.7)],
       "P014":[(231.1,581),(251.5,581.7),(271.6,582.6),(291.6,583.5)]}
output={}
for name,path in vars(args).items():
    image=np.array(Image.open(path).convert("L"),dtype=float)
    scale=image.shape[1]/1000
    def sample(x,y):
        return map_coordinates(image,[(y+.5)*scale-.5,(x+.5)*scale-.5],order=1)
    entry=output[name]={"sha256":hashlib.sha256(path.read_bytes()).hexdigest()}
    if name in bands:
        chords=[]
        for x,y in bands[name]:
            row=np.arange(x-6,x+6,.05)
            levels=sample(row,np.full_like(row,y))
            shoulder=(np.median(levels[:25])+np.median(levels[-25:]))/2
            bright=np.mean(np.sort(levels)[-15:])
            core=row[levels>(bright+shoulder)/2]
            chords.append([round(min(core),2),round(max(core),2),y])
        entry["halfContrastChordsPx"]=chords
        continue
    # Held-out stripped chassis, viewed obliquely from the rear. The bright
    # glint is narrower than the tip. Read the silhouette against the dark gap.
    centres=[(461,548.4),(475.3,544.6),(490,540.6),(503.8,536.9),(517,533.6),(530.5,530.3)]
    entry["thresholdsGray"]=[85,100,115]
    entry["tipChecks"]=[]
    u=np.arange(-5.5,5.51,.125)
    v=np.arange(-4,4,.075)
    for x,y in centres:
        xx,yy=np.meshgrid(x+u,y+v)
        values=sample(xx,yy-.25*u)
        depths=[]
        for threshold in entry["thresholdsGray"]:
            edge=np.array([v[np.flatnonzero(col>=threshold)[-1]] if np.any(col>=threshold) else np.nan for col in values.T])
            shoulders=(abs(u)>=3.5)&np.isfinite(edge)
            slope,base=np.polyfit(u[shoulders],edge[shoulders],1)
            excess=edge-slope*u-base
            depths.append(round(float(np.nanmax(excess[abs(u)<2])),2))
        entry["tipChecks"].append({"centrePx":[x,y],"localProjectionBelowShoeEdgePx":depths})
print(json.dumps(output,indent=2))
