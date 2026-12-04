"""Descriptive image check for two visible periodic traces on the 1986 boom.
Usage: python boom-periodic-traces.py fig3.jpg m03-positive.png
The second input is the positive raster from the 'Kabelshchik' page-3 crop.
Report pixels on the specific rasters, never physical pitch.
"""
import argparse
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter1d
from scipy.signal import find_peaks
from PIL import Image

FRAMES={
 'fig3': {'source':'https://storage.arsenal-otechestva.ru/article/2375-chernobylskaya-krysha',
          'size':(800,581),'lines':(((273,116),(382,159)),((276,125),(385,170)))},
 'm03': {'source':'https://web.archive.org/web/20161002065013id_/http://sevcable.ru:80/mass-media/journal/download/10#page=3',
         'size':(1110,690),'lines':(((473,106),(650,104)),((473,119),(650,116)))},
}
STEP=.25

def profile(image,line,offset):
    a,b=np.array(line,dtype=float)
    unit=(b-a)/np.linalg.norm(b-a)
    normal=np.array([-unit[1],unit[0]])
    x=np.arange(0,int(np.linalg.norm(b-a)),STEP)
    coords=a+unit*x[:,None]+normal*offset
    series=map_coordinates(image,coords[:,::-1].T,order=1)
    s=gaussian_filter1d(series,1.2)-gaussian_filter1d(series,25)
    acf=np.correlate(s,s,'full')[len(s)-1:]
    acf/=acf[0] if acf[0]>0 else 1
    idx,_=find_peaks(acf)
    # Check local repeats in the same broad pixel range on any trace or control.
    first=next((i for i in idx if 2<=i*STEP<=7 and acf[i]>=.4),None)
    return {'offsetPx':offset,'firstPeakPx':None if first is None else first*STEP,
            'correlation':None if first is None else round(float(acf[first]),3),
            'curve':acf[::2][:41].round(3).tolist()}

def study(files):
    out={'scope':'Analysed central visible runs on two distinct exposures. Rows named by position in each image; no correspondence by side, physical pitch, function, full turn counts, endpoints or 3D geometry.',
         'curveSamplePx':.5,'frames':{}}
    for (key,spec), path in zip(FRAMES.items(),files):
        with Image.open(path) as im:
            if im.size!=spec['size']:raise ValueError(f'{key}: expected {spec["size"]}, received {im.size}')
            image=np.array(im.convert('L'),dtype=float)
        rows=[]
        for idx,line in enumerate(spec['lines']):
            samples=[profile(image,line,o) for o in (-1,0,1)]
            control=profile(image,line,-14 if idx==0 else 24)
            rows.append({'line':line,'samples':samples,'controlOutsideBothTraces':control})
        out['frames'][key]={'source':spec['source'],'size':spec['size'],'inputSha256':sha256(path.read_bytes()).hexdigest(),'rows':rows}
    return out

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('fig3',type=Path);p.add_argument('m03',type=Path)
    a=p.parse_args();print(json.dumps(study((a.fig3,a.m03)),indent=2))
