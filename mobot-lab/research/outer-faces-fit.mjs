import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor, marks, render} from './profile-fit.mjs';
import {rearRightCover} from '../models/mobot-ch-hv-1986-v9-cover-lab-model.js';

const reference = JSON.parse(readFileSync(new URL('outer-faces-marks.json', import.meta.url)));
const registered = {F6:'1986-fig6', F9:'1986-fig9', S04:'1987-before-dispatch', S06:'1987-snow-side'};
const round = n => +n.toFixed(2);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
function measure(year, m, frame, project) {
  const target = reference[year][frame];
  if (frame === 'F9') return {oppositeFaceUnchanged:true};
  const cover = year === 1986;
  const pin = m.mechanisms.bucketTilt;
  const surface = cover ? rearRightCover(m) : m.mechanisms.bucketLift.children.find(o =>
    ['LatheGeometry','CylinderGeometry'].includes(o.geometry?.type) && o.position.x === pin.position.x && o.position.z < 0);
  const shape = surface.geometry.parameters;
  const end = shape.points ? shape.points[0].y : (cover ? 1 : -1)*shape.height/2;
  const r = shape.points ? shape.points[1].x : cover ? shape.radiusTop : shape.radiusBottom;
  const point = (x,z) => project(surface.localToWorld(new T.Vector3(x,end,z)));
  const centre = point(0,0);
  const ring = Array.from({length:360},(_,i)=>{const a=i*Math.PI/180;return point(r*Math.cos(a),r*Math.sin(a))});
  const xs = ring.map(p=>p[0]), ys = ring.map(p=>p[1]);
  if (cover) {
    const [x0,y0,x1,y1] = target.bounds;
    const width = Math.max(...xs)-Math.min(...xs), height = Math.max(...ys)-Math.min(...ys);
    const mark = project(surface.parent.getObjectByName('Ступица').getWorldPosition(new T.Vector3()));
    return {centrePx:centre.map(round),centreErrorPx:round(distance(centre,[(x0+x1)/2,(y0+y1)/2])),widthPx:round(width),heightPx:round(height),
      widthErrorPx:round(Math.abs(width-(x1-x0))),heightErrorPx:round(Math.abs(height-(y1-y0))),centralMarkErrorPx:round(distance(mark,target.centreMark))};
  }
  const bottom = Math.max(...ys), rise = bottom-centre[1];
  return {centrePx:centre.map(round),centreErrorPx:round(distance(centre,target.centre)),lowerRadiusPx:round(rise),
    radiusErrorPx:round(Math.abs(rise-(target.arcBottomY-target.centre[1]))),bottomYPx:round(bottom),absoluteBottomErrorPx:round(Math.abs(bottom-target.arcBottomY))};
}
export function outerFacesFit(directory) {
  const out={};
  for(const year of [1986,1987]) for(const revision of ['folds-frame','outer-faces']) {
    const row=out[modelDefinition(year,revision).code]={};
    for(const frame of Object.keys(reference[year])) {
      const field = frame==='S06' ? (revision==='outer-faces'?'faces-snow':'frame-snow') : revision;
      const d=modelDefinition(year,field),m=d.create(T);
      d.pose(m,frame==='M02'?{...m.defaults,yaw:41,boom:0,grab:4,loader:16,tip:23}:registrations[registered[frame]].pose);
      m.root.updateMatrixWorld(true);
      const cam=cameraFor(frame),[w,h]=marks.sources[frame].size;
      row[frame]={edition:d.code,...measure(year,m,frame,p=>{p.project(cam);return [(p.x+1)*w/2,(1-p.y)*h/2]})};
      if(directory)render(m.root,cam,w,h,`${directory}/${d.code}-${frame}.ppm`);
    }
  }
  return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(outerFacesFit(process.argv[2]),null,2));
