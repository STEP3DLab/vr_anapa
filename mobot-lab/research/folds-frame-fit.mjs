import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor,marks,render} from './profile-fit.mjs';
import {homography} from './exterior-fit.mjs';

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const refs=read('folds-frame-marks.json'),old=read('photo-details-marks.json');
const round=x=>+x.toFixed(2),dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const mean=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const key={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
function projection(frame){
  const cam=cameraFor(frame),[w,h]=marks.sources[frame].size;
  return {cam,xy:v=>{const p=v.clone().project(cam);return [(p.x+1)*w/2,(1-p.y)*h/2]}};
}
function measureGrab(m,f){
  const {cam,xy}=projection(f),wpos=o=>o.getWorldPosition(new T.Vector3()),observed=old.ribs[f];
  const sides=[-1,1].map(side=>{
    const p=m.sections['Ковшевая челюсть '+side].getObjectByName('Оболочка и наружные рёбра челюсти');
    const facing=new T.Vector3(side,0,0).transformDirection(p.matrixWorld).dot(cam.getWorldDirection(new T.Vector3()));
    const rails=p.children.filter(o=>o.name==='Наружное поперечное ребро').sort((a,b)=>b.position.y-a.position.y);
    return {side,facing,rails,pts:rails.map(o=>xy(wpos(o)))};
  });
  const {rails,pts,side}=f==='F9'?sides.sort((a,b)=>b.pts[0][0]-a.pts[0][0])[0]:sides.sort((a,b)=>a.facing-b.facing)[0];
  const middle=mean(...pts),photo=mean(observed.upper,observed.lower),span=pts[1][1]-pts[0][1],want=observed.lower[1]-observed.upper[1];
  const ends=[-.5,.5].map(t=>xy(rails[0].localToWorld(new T.Vector3(0,0,t*rails[0].geometry.parameters.depth)))).sort((a,b)=>a[0]-b[0]);
  const vector=(a,b)=>b.map((v,i)=>v-a[i]);
  const result={side,spanPx:round(span),spanErrorPx:round(Math.abs(span-want)),centrePx:middle.map(round),centreErrorPx:round(dist(middle,photo)),
    railVectorErrorPx:round(dist(vector(...ends),vector(...refs.railVector[f])))};
  const ref=refs.sleeve[f];
  if(ref.edgesX){
    const neck=m.mechanisms.grab.getObjectByName('Шейка подвеса'),r=neck.geometry.parameters.radiusTop;
    const pts=Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;return xy(neck.localToWorld(new T.Vector3(r*Math.cos(a),0,r*Math.sin(a))))});
    const x=pts.map(p=>p[0]),width=Math.max(...x)-Math.min(...x),centre=xy(wpos(neck));
    result.sleeve={widthPx:round(width),widthErrorPx:round(Math.abs(width-(ref.edgesX[1]-ref.edgesX[0]))),centrePx:centre.map(round),
      centreErrorPx:round(dist(centre,[(ref.edgesX[1]+ref.edgesX[0])/2,ref.centreY]))};
  }
  return result;
}
function measureWeb(m,f){
  const {cam,xy}=projection(f),ref=refs.web[f];
  const turret=m.parts.turret,webs=turret.children.filter(p=>p.name==='Трапециевидная щека стойки со сквозным окном');
  const side=webs.sort((a,b)=>a.getWorldPosition(new T.Vector3()).distanceTo(cam.position)-b.getWorldPosition(new T.Vector3()).distanceTo(cam.position))[0];
  const outline=side.geometry.parameters.shapes,shell=outline.getPoints().slice(0,4).map(p=>p.toArray());
  const local=homography(shell,ref.outer);
  const toWorld=([x,y])=>xy(side.localToWorld(new T.Vector3(x,y,.007)));
  const points=outline.holes[0].getPoints(40);
  const floor=Math.min(...points.map(p=>p.y));
  const nearX=Math.min(...points.filter(p=>p.y<floor+.016).map(p=>p.x));
  const corner=[nearX,floor],near=local(corner),global=toWorld(corner);
  const caps=turret.children.filter(p=>p.name==='Видимая головка на полке открытой стойки'&&Math.sign(p.position.z)===Math.sign(side.position.z)).sort((a,b)=>a.position.x-b.position.x);
  return {side:Math.sign(side.position.z),cornerOnPlatePx:near.map(round),cornerOnChassisPx:global.map(round),
    localErrorXY:near.map((v,i)=>round(v-ref.corner[i])),localErrorPx:round(dist(near,ref.corner)),globalErrorPx:round(dist(global,ref.corner)),
    caps:caps.map((cap,i)=>{const centre=cap.localToWorld(new T.Vector3(0,.004,0)),projected=xy(centre);
      const registered=local([cap.position.x,cap.position.y+.004]);
      return {photo:ref.caps[i],localErrorPx:round(dist(registered,ref.caps[i])),globalErrorPx:round(dist(projected,ref.caps[i]))}})};
}
function pose(d,m,f){d.pose(m,f==='M02'?{...m.defaults,yaw:41,boom:0,grab:4,loader:16,tip:23}:registrations[key[f]].pose);m.root.updateMatrixWorld(true)}
export function foldsFrameFit(directory){
  const out={};
  for(const year of [1986,1987])for(const id of ['photo-details','folds-frame']){
    const d=modelDefinition(year,id),m=d.create(T),frames=year===1986?['F6','M02','F9']:['S04','S06'];
    const result=out[d.code]={};
    for(const f of frames){pose(d,m,f);result[f]=year===1986?measureGrab(m,f):measureWeb(m,f);
      if(directory)render(m.root,cameraFor(f),...marks.sources[f].size,directory+'/'+d.code+'-'+f+'.ppm')}
  }
  // An indexing angle inferred solely from the F6 upper rail is a separate placement hypothesis.
  const d=modelDefinition(1986,'folds-frame'),m=d.create(T),carrier=m.sections['Открытая рамка грейфера'].parent;
  pose(d,m,'F6');let best={angle:0,error:Infinity};
  for(let a=-90;a<=90;a+=2){carrier.rotation.y=T.MathUtils.degToRad(a);m.root.updateMatrixWorld(true);
    const e=measureGrab(m,'F6').railVectorErrorPx;if(e<best.error)best={angle:a,error:e}}
  out.orientationTrial={...best,frames:{}};
  for(const f of ['F6','M02','F9']){pose(d,m,f);out.orientationTrial.frames[f]=measureGrab(m,f)}
  return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(foldsFrameFit(process.argv[2]),null,2));
