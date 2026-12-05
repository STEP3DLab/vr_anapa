"""Fit the three weak-perspective views from rigid chassis landmarks only.

Run from any directory. The hood crown is on the near end sheet. The two
round devices are rigidly mounted on the deck. Their centres do not change
between these revisions. No mast, grapple, hood eye or bucket enters the fit.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

folder = Path(__file__).resolve().parent
marks = json.loads((folder / 'profile-marks.json').read_text())


def project(params, points):
    azimuth, elevation, roll = np.radians(params[:3])
    right = np.array([np.cos(azimuth), 0, -np.sin(azimuth)])
    up = np.array([-np.sin(azimuth)*np.sin(elevation), np.cos(elevation),
                   -np.cos(azimuth)*np.sin(elevation)])
    basis = np.stack([np.cos(roll)*right-np.sin(roll)*up,
                      -np.sin(roll)*right-np.cos(roll)*up])
    return np.asarray(points) @ basis.T * params[3] + params[4:]


def solve(frame):
    side = frame['side']
    fixed = {'rear': [-.89,.523,side*.692], 'front': [.86,.536,.592*side+(.092 if side>0 else -.086)],
             'crown': [-.586,1.057,side*.3925], 'discPlus': [.92,.928,.238],
             'discMinus': [.92,.928,-.238], 'turntableFoot': [.29,.83,0]}
    for i, px in enumerate([1004,1038,1071,1107,1142,1177,1219]):
        fixed['r'+str(i)] = [-.89+(px-975)*1.75/310,.246,side*.676]
    training = frame['fit']
    def residual(params, group):
        xyz = [fixed[k] for k in group]
        return project(params, xyz) - np.array(list(group.values()))
    fit = least_squares(lambda p:residual(p, training).ravel(), frame['initial'],
                        bounds=([-60 if side>0 else 95,0,-30,50,0,0],
                                [82 if side>0 else 179,45,30,700,1800,1800]))
    check = np.linalg.norm(residual(fit.x,frame['check']),axis=1)
    return {'params': fit.x.round(6).tolist(),
            'fitRmsPx':round(float(np.sqrt(np.mean(np.sum(residual(fit.x,training)**2,axis=1)))),2),
            'unusedChassisErrorsPx':dict(zip(frame['check'],check.round(2)))}


if __name__ == '__main__':
    print(json.dumps({k:solve(v) for k,v in marks['fixedChassis1986'].items()},indent=2))
