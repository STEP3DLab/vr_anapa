import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor,marks,render} from './profile-fit.mjs';
import {homography} from './exterior-fit.mjs';
import {jawShape} from './plate-edges-fit.mjs';

const reference=JSON.parse(readFileSync(new URL('./photo-details-marks.json',import.meta.url)));
const round=v=>Number(v.toFixed(2));
const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const keys={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
function ribs(model,frame) {
  const c=cameraFor(frame),[w,h]=marks.sources[frame].size;
  const project=o=>{
    const p=o.getWorldPosition(new T.Vector3()).project(c);
    return [(p.x+1)*w/2,(1-p.y)*h/2];
  };
  // Select the front-facing outside sheet by its normal. F9 shows both
  // opened jaws; the landmarks below belong to the plate on image right.
  const sides=[-1,1].map(side=>{
    const skin=model.sections['Ковшевая челюсть '+side].getObjectByName('Оболочка и наружные рёбра челюсти');
    const facing=new T.Vector3(side,0,0).transformDirection(skin.matrixWorld).dot(c.getWorldDirection(new T.Vector3()));
    const pts=skin.children.filter(o=>o.name==='Наружное поперечное ребро').sort((a,b)=>b.position.y-a.position.y).map(project);
    return {side,pts,facing};
  });
  const {pts,side}=frame==='F9'?sides.sort((a,b)=>b.pts[0][0]-a.pts[0][0])[0]:sides.sort((a,b)=>a.facing-b.facing)[0];
  const photo=reference.ribs[frame],mid=midpoint(...pts),photomid=midpoint(photo.upper,photo.lower);
  const verticalSpan=pts[1][1]-pts[0][1],photoSpan=photo.lower[1]-photo.upper[1];
  return {side,upperPx:pts[0].map(round),lowerPx:pts[1].map(round),observedVerticalSpanPx:photoSpan,
    verticalSpanPx:round(verticalSpan),spanErrorPx:round(Math.abs(verticalSpan-photoSpan)),
    centrePx:mid.map(round),centreErrorPx:round(distance(mid,photomid)),readPx:photo.readPx};
}

function crown(model,frame){
  const paint=model.root.getObjectByName('Светлый знак с лучом на верхней крышке');
  if(!paint?.visible)return {visible:false};
  const m=reference.crown,vertices=paint.geometry.attributes.position;
  const c=frame==='S04'?cameraFor(frame):null;
  // Four unchanged endpoints of the flat run of the roof. S05 calibrates this
  // plane only. No fixed-chassis registration exists for that frontal view.
  const basis=[[.572,.166],[.275,.166],[.275,-.644],[.572,-.644]];
  const map=homography(basis,m[frame].flatEnds);
  const points={};
  for(const [name,mark] of Object.entries(m.landmarks)){
    const p=paint.localToWorld(new T.Vector3().fromBufferAttribute(vertices,mark.index));
    const xy=map([p.x,p.z]);
    points[name]={roofPx:xy.map(round),roofErrorPx:round(distance(xy,mark[frame]))};
    if(c){
      p.project(c);
      const global=[(1+p.x)*1393,(1-p.y)*1053];
      points[name].chassisPx=global.map(round);
      points[name].chassisErrorPx=round(distance(global,mark[frame]));
    }
  }
  return {visible:true,points};
}

export function photoDetailsFit(directory) {
  const out={};
  for(const year of [1986,1987])for(const id of ['plate-edges','photo-details']){
    const d=modelDefinition(year,id),m=d.create(T),frames=year===1986?['F6','M02','F9']:['S04','S05','S06'];
    const results=out[d.code]={};
    for(const f of frames){
      if(keys[f])d.pose(m,registrations[keys[f]].pose);
      if(f==='M02')d.pose(m,{...m.defaults,yaw:41,boom:0,grab:4,loader:16,tip:23});
      m.root.updateMatrixWorld(true);
      results[f]=year===1986?ribs(m,f):jawShape(m,f);
      if(year===1987 && f!=='S06')results[f].crown=crown(m,f);
      if(directory&&f!=='S05')render(m.root,cameraFor(f),...marks.sources[f].size,directory+'/'+d.code+'-'+f+'.ppm');
    }
  }
  return out;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(photoDetailsFit(process.argv[2]),null,2));
