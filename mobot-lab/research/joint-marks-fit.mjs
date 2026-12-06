import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {craneFrames} from '../models/motion-study.js';
import {cameraFor,marks as frames,render} from './profile-fit.mjs';

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const input=read('joint-marks-input.json');
const flange=read('motion-marks.json').flange;
const motion=read('motion-fit.json').fit;
const average=pts=>[0,1].map(i=>pts.reduce((s,p)=>s+p[i],0)/pts.length);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const rms=values=>Math.hypot(...values)/Math.sqrt(values.length);
const round=n=>Number(n.toFixed(2));
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
function raised(p) {
  const [[[a,b],[c,d]],t]=motion.raisedToReference;
  const [x,y]=delta(p,t);
  return [(d*x-b*y)/(a*d-b*c),(a*y-c*x)/(a*d-b*c)];
}
function strap(model,frame,pixel) {
  const refs=input.strap[frame];
  const plate=model.root.getObjectByName('Нижняя планка за стойкой');
  if(!plate)return {present:false};
  // Read the midpoint of the actual clipped end of the plate, and the
  // exposed face of the end pin. Both are vertices/stations of the release mesh.
  const edge=plate.geometry.parameters.shapes.getPoints();
  const x=Math.min(...edge.map(p=>p.x));
  const cut=edge.filter(p=>Math.abs(p.x-x)<1e-8);
  const y=(Math.min(...cut.map(p=>p.y))+Math.max(...cut.map(p=>p.y)))/2;
  const pin=model.root.getObjectByName('Видимый торец на конце планки');
  const tip=pixel(pin.localToWorld(new T.Vector3(0,pin.geometry.parameters.height/2,0)));
  const overlap=pixel(plate.localToWorld(new T.Vector3(x,y,plate.geometry.parameters.options.depth)));
  const station=(p,s)=>({xy:p.map(round),errorPx:round(distance(p,s))});
  return {present:true,end:station(tip,refs.end),overlap:station(overlap,refs.overlap),
    spanPx:round(distance(tip,overlap)),observedSpanPx:round(distance(refs.end,refs.overlap)),
    spanErrorPx:round(Math.abs(distance(tip,overlap)-distance(refs.end,refs.overlap)))};
}
function ring(model,frame,pixel) {
  const dots=model.mechanisms.bucketLift.children.filter(o=>o.name==='Светлая отметка вокруг пальца рычага'&&o.position.z<0);
  const points=dots.map(p=>pixel(p.localToWorld(new T.Vector3(0,-p.geometry.parameters.height/2,0))));
  const ref=flange[frame], centre=average(points),observed=average(ref);
  const offsets=points.map(p=>delta(p,centre)), offsetsRef=ref.map(p=>delta(p,observed));
  let best;
  // Relative ordering is observed. No identity is assigned to a single fastener.
  for(const dir of [-1,1])for(let start=0;start<6;start++){
    const order=ref.map((_,i)=>(start+dir*i+6)%6);
    const shape=rms(order.map((idx,i)=>distance(offsets[idx],offsetsRef[i])));
    if(!best||shape<best.shape)best={order,shape};
  }
  return {centrePx:centre.map(round),observedCentrePx:observed.map(round),centreErrorPx:round(distance(centre,observed)),
    radiusPx:round(rms(points.map(p=>distance(p,centre)))),observedRadiusPx:round(rms(ref.map(p=>distance(p,observed)))),
    relativeRmsPx:round(best.shape),absoluteRmsPx:round(rms(best.order.map((idx,i)=>distance(points[idx],ref[i])))),
    pointsPx:best.order.map(i=>points[i].map(round))};
}
export function measureJoints(dir) {
  const output={};
  for(const year of [1986,1987])for(const id of ['outer-hardware','joint-marks']){
    const d=modelDefinition(year,id),m=d.create(T),record=output[d.code]={};
    for(const frame of (year===1986?['M02','F6','F9']:['S04','P014'])){
      const src=frame==='P014'?'S04':frame, camera=cameraFor(src),[w,h]=frames.sources[src].size;
      const pixel=p=>{const q=p.clone().project(camera),xy=[(1+q.x)*w/2,(1-q.y)*h/2];return frame==='P014'?raised(xy):xy;};
      const base=registrations['1987-before-dispatch'].pose;
      const pose=year===1986?craneFrames[frame].pose:frame==='S04'?base:
        {...base,yaw:180,bucket:base.bucket-motion.liftDeg,tip:base.tip+motion.relativeDeg};
      d.pose(m,pose);m.root.updateMatrixWorld(true);
      if(frame==='F9'){record.F9={shown:m.root.getObjectByName('Наружный ступенчатый корпус за стойкой').visible};continue;}
      record[frame]=year===1986?strap(m,frame,pixel):ring(m,frame,pixel);
      if(dir){
        if(frame==='F6'||frame==='S04')render(m.root,camera,w,h,dir+'/'+d.code+'-'+frame+'.ppm');
        const crop=frame==='P014'?input.p014RenderInS04Coordinates:input.crops[frame];
        camera.setViewOffset(w,h,...crop);
        render(m.root,camera,crop[2]*3,crop[3]*3,dir+'/'+d.code+'-'+frame+'-detail.ppm');
      }
    }
  }
  // Two rejected changes, kept as numbers only. Each candidate is fitted on
  // its first exposure and then projected with the independent camera and pose.
  for(const [year,train,hold,z,fitPt,other] of [
    [1986,'M02','F6',0,input.strap.M02.candidateStay,input.strap.F6.candidateStay],
    [1987,'S04','P014',-.878,average(flange.S04),average(flange.P014)]]){
    const d=modelDefinition(year,'joint-marks'),m=d.create(T);
    const parent=year===1986?m.sections['Высокая решётчатая стойка']:m.mechanisms.bucketLift;
    const base=registrations['1987-before-dispatch'].pose;
    function project(frame,v){
      const src=frame==='P014'?'S04':frame;
      const c=cameraFor(src),[w,h]=frames.sources[src].size;
      const p=parent.localToWorld(v.clone()).project(c),xy=[(1+p.x)*w/2,(1-p.y)*h/2];
      return frame==='P014'?raised(xy):xy;
    }
    d.pose(m,year===1986?craneFrames[train].pose:base);m.root.updateMatrixWorld(true);
    const origin=project(train,new T.Vector3(0,0,z));
    const [a,c]=delta(project(train,new T.Vector3(1,0,z)),origin);
    const [b,e]=delta(project(train,new T.Vector3(0,1,z)),origin);
    const [x,y]=delta(fitPt,origin);
    const v=new T.Vector3((e*x-b*y)/(a*e-b*c),(a*y-c*x)/(a*e-b*c),z);
    d.pose(m,year===1986?craneFrames[hold].pose:{...base,bucket:base.bucket-motion.liftDeg,tip:base.tip+motion.relativeDeg});m.root.updateMatrixWorld(true);
    const held=project(hold,v);
    output[year===1986?'upperStayTrial':'capCentreTrial']={fit:train,control:hold,projectedPx:held.map(round),errorPx:round(distance(held,other)),local:v.toArray().map(n=>+n.toFixed(6))};
  }
  return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(measureJoints(process.argv[2]),null,2));
