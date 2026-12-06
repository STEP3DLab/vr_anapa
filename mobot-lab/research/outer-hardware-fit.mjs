import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {cameraFor,marks as frames,render} from './profile-fit.mjs';
import {craneFrames} from '../models/motion-study.js';
import {registrations} from '../registrations.js';

const read = name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const marks=read('outer-hardware-marks.json');
const [matrix,translation]=read('motion-fit.json').fit.raisedToReference;
const round=n=>+n.toFixed(2);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function raised(p) {
  const [[a,b],[c,d]]=matrix;
  const x=p[0]-translation[0],y=p[1]-translation[1];
  return [(d*x-b*y)/(a*d-b*c),(a*y-c*x)/(a*d-b*c)];
}
function casing(model,ref,pixel) {
  const group=model.root.getObjectByName('Ось видимого корпуса');
  if(!group)return {present:false};
  const profile=group.children[0].geometry.parameters.points;
  const cuff=profile.at(-4).y, tip=profile.at(-1).y;
  const out={present:true};
  const stations={top:0,cuff,stem:tip};
  for(const [key,height] of Object.entries(stations)){
    const p=pixel(group.localToWorld(new T.Vector3(0,height,0)));
    out[key]={xy:p.map(round),errorPx:round(dist(p,ref[key]))};
  }
  const length=dist(out.top.xy,out.cuff.xy);
  const diameter=[];
  for(let i=0;i<180;i++){
    const a=i*Math.PI/180;
    const p=new T.Vector3(profile[1].x*Math.cos(a),0,profile[1].x*Math.sin(a));
    diameter.push(dist(pixel(group.localToWorld(p.clone())),pixel(group.localToWorld(p.negate()))));
  }
  return {...out,bodyLengthPx:round(length),observedBodyLengthPx:round(dist(ref.top,ref.cuff)),
    diameterPx:round(Math.max(...diameter)),observedDiameterPx:ref.diameterPx};
}
function track(model,ref,pixel) {
  const near=model.parts.tracks.children.find(o=>o.position.z<0);
  const ribs=near.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry');
  const ends=near.getObjectByName('Закруглённые наружные торцы поперечных рёбер');
  const shape=ends?.geometry.parameters.shapes.getPoints(20);
  const half=shape?Math.max(...shape.map(p=>p.x)):ribs.geometry.parameters.width/2;
  const height=shape?shape.find(p=>p.x===half&&p.y<0).y:-.00055;
  const depth=-.155;
  const top=[];
  for(let i=0;i<ribs.count;i++){
    const transform=new T.Matrix4();ribs.getMatrixAt(i,transform);
    const p=new T.Vector3().setFromMatrixPosition(transform);
    if(p.y<.55||p.x<-.60||p.x>.56)continue;
    const at=x=>pixel(near.localToWorld(new T.Vector3(x,height,depth).applyMatrix4(transform)));
    top.push({xy:at(0),width:Math.abs(at(half)[0]-at(-half)[0])});
  }
  top.sort((a,b)=>a.xy[0]-b.xy[0]);
  const [a,b]=[top[0].xy,top.at(-1).xy];
  const heightAt=x=>a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  const intervals=ref.bands.map(([left,right,y])=>{
    const x=(left+right)/2;
    return {x:round(x),widthPx:round(right-left),observedYPx:y,signedYPx:round(heightAt(x)-y)};
  });
  const widths=intervals.map(p=>p.widthPx).sort((x,y)=>x-y);
  const width=top.reduce((s,p)=>s+p.width,0)/top.length;
  const median=(widths[1]+widths[2])/2;
  return {roundedEnds:!!ends,widthPx:round(width),observedMedianPx:round(median),
    widthErrorPx:round(Math.abs(width-median)),projectedPitchPx:round((b[0]-a[0])/(top.length-1)),
    observedPitchPx:round((intervals.at(-1).x-intervals[0].x)/3),intervals};
}
export function outerHardware(dir) {
  const result={};
  for(const year of [1986,1987])for(const edition of ['lift-surfaces','outer-hardware']){
    const def=modelDefinition(year,edition), model=def.create(T), entries=result[def.code]={};
    for(const frame of (year===1986?['M02','F6','F9']:['S04','P014'])){
      const reference=frame==='P014'?'S04':frame;
      const camera=cameraFor(reference),[w,h]=frames.sources[reference].size;
      const at=p=>{const q=p.clone().project(camera),pt=[(1+q.x)*w/2,(1-q.y)*h/2];return frame==='P014'?raised(pt):pt;};
      def.pose(model,(year===1986?craneFrames[frame]:registrations['1987-before-dispatch']).pose);
      model.root.updateMatrixWorld(true);
      if(frame==='F9'){entries.F9={shown:!!model.root.getObjectByName('Наружный ступенчатый корпус за стойкой')?.visible};continue;}
      entries[frame]=year===1986?casing(model,marks.casing[frame],at):track(model,marks.ends[frame],at);
      if(frame==='S04'&&edition==='outer-hardware'){
        const sign=model.parts.body.children.filter(o=>o.name==='Светлый знак на торце кожуха'&&o.position.z<0);
        const box=new T.Box3();for(const mesh of sign)box.union(new T.Box3().setFromObject(mesh,true));
        entries.hoodMarkWorld=box.getCenter(new T.Vector3()).toArray();
      }
      if(dir&&frame!=='P014'){
        render(model.root,camera,w,h,dir+'/'+def.code+'-'+frame+'.ppm');
        const crop=({M02:[413,190,156,162],F6:[756,368,218,265],S04:[150,538,245,66]})[frame];
        camera.setViewOffset(w,h,...crop);
        render(year===1987?model.parts.tracks:model.root,camera,crop[2]*4,crop[3]*4,dir+'/'+def.code+'-'+frame+'-detail.ppm');
      }
    }
  }
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(outerHardware(process.argv[2]),null,2));
