import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {craneFrames} from '../models/motion-study.js';
import {cameraFor, marks as frames, render} from './profile-fit.mjs';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const observations = json('archive-audit-pixels.json');
const motion = json('motion-fit.json').fit;
const sleeveEdges = json('folds-frame-marks.json').sleeve;
const round = n => +n.toFixed(2);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);

function toRaisedFrame([u,v]) {
  const [[[a,b],[c,d]],t] = observations.registrationP014.referenceFromRaised;
  const x=u-t[0], y=v-t[1], det=a*d-b*c;
  return [(d*x-b*y)/det, (a*y-c*x)/det];
}

// Intersect the projected circumference with a line through its centre.
// A vertical cut reads the lower silhouette of a sleeve rim. A horizontal
// cut reads the diameter of a wheel cap through the photographed light face.
function rimSection(part, project, axis, bottom=false) {
  const {radiusTop,radiusBottom,height}=part.geometry.parameters;
  const r=bottom?radiusBottom:radiusTop, y=bottom?-height/2:height/2;
  const at=angle=>project(part.localToWorld(new T.Vector3(r*Math.cos(angle),y,r*Math.sin(angle))));
  const centre=project(part.localToWorld(new T.Vector3(0,y,0))), values=[];
  let prev=at(0);
  for(let i=1;i<=128;i++){
    const p=at(i*Math.PI/64), lo=prev[axis]-centre[axis], hi=p[axis]-centre[axis];
    if((lo<=0&&hi>0)||(lo>0&&hi<=0)){
      const t=lo/(lo-hi);
      values.push(prev[1-axis]+t*(p[1-axis]-prev[1-axis]));
    }
    prev=p;
  }
  return {centre, min:Math.min(...values), max:Math.max(...values)};
}

function sleeve(model,frame,project) {
  const grab=model.mechanisms.grab;
  const upper=grab.children.filter(o=>o.name==='Поясок наружного корпуса подвеса')
    .reduce((a,b)=>a.position.y<b.position.y?a:b);
  const lower=grab.getObjectByName('Нижняя закраина шейки подвеса');
  const read=observations[frame], up=rimSection(upper,project,0,true);
  const traverse=project(model.root.getObjectByName('Верхняя траверса').getWorldPosition(new T.Vector3()));
  const rail=model.sections['Открытая рамка грейфера'].children.filter(o=>o.name==='Балка между осями');
  const railY=rail.reduce((sum,o)=>sum+project(o.getWorldPosition(new T.Vector3()))[1],0)/rail.length;
  const edges=sleeveEdges[frame].edgesX;
  const result={modelledRims:lower?2:1,upperEdgeY:round(up.max),upperYErrorPx:round(up.max-read.upperY),
    centreXErrorPx:edges?round(up.centre[0]-(edges[0]+edges[1])/2):null,
    traversePx:traverse.map(round),crossbarY:round(railY),
    crossbarYErrorPx:round(railY-frames['1986'][frame].crossbarY),
    traverseErrorPx:round(distance(traverse,frames['1986'][frame].top)),intervalPx:null};
  if(lower){
    const end=rimSection(lower,project,0,true);
    result.lowerEdgeY=round(end.max);
    result.lowerYErrorPx=round(end.max-read.lowerY);
    result.intervalPx=round(end.max-up.max);
    result.intervalErrorPx=round(Math.abs(end.max-up.max-read.intervalPx));
  }
  return result;
}

function wheels(model,frame,project) {
  const side=model.parts.tracks.children.find(o=>o.position.z<0);
  const rear=side.getObjectByName('Наружная крышка заднего приводного колеса');
  const cap=rear.getObjectByName('Светлая круглая крышка заднего колеса');
  const oldDisc=rear.getObjectByName('Сплошной торец задней крышки');
  const material=o=>o.material.color.getHexString();
  const ref=observations[frame].rear;
  const oldCentre=project(oldDisc.localToWorld(new T.Vector3(0,0,oldDisc.geometry.parameters.options.depth)));
  const roadRims=side.children.filter(o=>o.geometry?.type==='TorusGeometry');
  // Near side has negative z. The cylinder's local -Y is its exterior face.
  const outside=cap?rimSection(cap,project,1,true):null;
  const p=outside?.centre??oldCentre;
  return {lightRearCap:!!outside,diameterPx:outside?round(outside.max-outside.min):null,
    diameterErrorPx:outside?round(Math.abs(outside.max-outside.min-ref.widthPx)):null,
    centrePx:p.map(round),centreErrorPx:round(distance(p,ref.centrePx)),
    roadRimCount:roadRims.length,roadRimSRGB:material(roadRims[0]),
    rearDiscSRGB:material(oldDisc),rearCapSRGB:cap?material(cap):null};
}

export function auditArchive(dir) {
  const result={};
  for(const year of [1986,1987]) for(const id of ['joint-marks','archive-audit']){
    const def=modelDefinition(year,id), model=def.create(T), entry=result[def.code]={};
    for(const frame of year===1986?['M02','F6','F9']:['S04','P014']){
      const key=frame==='P014'?'S04':frame, camera=cameraFor(key),[w,h]=frames.sources[key].size;
      const base=registrations['1987-before-dispatch'].pose;
      const pose=year===1986?craneFrames[frame].pose:frame==='S04'?base:
        {...base,yaw:180,bucket:base.bucket-motion.liftDeg,tip:base.tip+motion.relativeDeg};
      def.pose(model,pose);
      model.root.updateMatrixWorld(true);
      const project=p=>{
        const q=p.clone().project(camera),xy=[(q.x+1)*w/2,(1-q.y)*h/2];
        return frame==='P014'?toRaisedFrame(xy):xy;
      };
      entry[frame]=year===1986?sleeve(model,frame,project):wheels(model,frame,project);
      if(dir)render(model.root,camera,w*2,h*2,dir+'/'+def.code+'-'+frame+'.ppm');
    }
  }
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(auditArchive(process.argv[2]),null,2));
