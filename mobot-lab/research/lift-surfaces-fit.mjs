import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations,loadedScoop1986} from '../registrations.js';
import {cameraFor,render} from './profile-fit.mjs';

const marks=JSON.parse(readFileSync(new URL('lift-surfaces-marks.json',import.meta.url)));
const frames={M02:loadedScoop1986,F6:registrations['1986-fig6'],F9:registrations['1986-fig9'],
  S04:registrations['1987-before-dispatch'],S06:registrations['1987-snow-side']};
const round=n=>+n.toFixed(2);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const yAt=(a,b,x)=>a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
function early(model,frame,at) {
  const boom=model.mechanisms.boom;
  const strips=boom.children.filter(o=>o.name==='Ребристый наружный элемент над поясом стрелы');
  const supports=boom.children.filter(o=>o.name==='Основа полосы над верхним поясом');
  const ref=marks.ribs[frame];
  if(!ref)return {pitchReadable:false,reason:'Opposite view, individual marks unresolved'};
  const neck=model.mechanisms.grab.getObjectByName('Шейка подвеса');
  const band=model.mechanisms.grab.children.filter(o=>o.name==='Поясок наружного корпуса подвеса')
    .sort((a,b)=>a.position.y-b.position.y)[0];
  const end=at(neck,new T.Vector3(0,-neck.geometry.parameters.height/2,0)), collar=at(band);
  const observed=marks.neck[frame];
  const [a,b]=ref.line,length=distance(a,b);
  const runs=supports.map((part,i)=>{
    const path=part.geometry.parameters.path;
    const start=at(part,path.getPoint(0)),end=at(part,path.getPoint(1));
    return {span:distance(start,end),stationY:yAt(start,end,ref.atColumn),count:strips[i].geometry.attributes.position.count/22};
  }).sort((a,b)=>a.stationY-b.stationY);
  return {pitchReadable:true,ribs:runs.map(({span,stationY,count},i)=>{
    const row=ref.rows[i], peaks=row.peaks;
    const observed=(peaks.at(-1)-peaks[0])/(peaks.length-1);
    const targetY=yAt(a,b,ref.atColumn)+row.offset*length/(b[0]-a[0]);
    return {depictedCount:count,spanPx:round(span),observedPitchPx:round(observed),
      pitchPx:round(span/count),pitchErrorPx:round(Math.abs(span/count-observed)),
      bandCentreSignedYPx:round(stationY-targetY)};
  }),hanger:{collarPx:collar.map(round),collarCentreErrorPx:round(distance(collar,observed.ring)),
    lowerEndPx:end.map(round),lowerEndErrorPx:round(distance(end,observed.end)),
    intervalErrorPx:round(Math.abs((end[1]-collar[1])-(observed.end[1]-observed.ring[1])))}};
}
export function measureTiltHousing(model,ref,at) {
  const k=model.mechanisms;
  const old=k.bucketLift.children.find(o=>o.name==='Короткий привод наклона у щеки'&&o.position.z<0);
  const field=k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша');
  const group=field??old;
  const shell=group.getObjectByName(field?'Светлая гильза с уступом и концевой втулкой':'Светлая наружная гильза привода');
  const profile=shell.geometry.parameters.points;
  const forward=at(shell,new T.Vector3(0,Math.max(...profile.map(p=>p.y)),0));
  const rear=at(group); // Rear cap face on the old model reaches x=-0.00075, within 0.3 px.
  const lid=group.getObjectByName(field?'Верхняя прямоугольная крышка привода':'Прямоугольная тыльная крышка привода');
  const vertices=lid.geometry.attributes.position;
  const xy=Array.from({length:vertices.count},(_,i)=>at(lid,new T.Vector3().fromBufferAttribute(vertices,i)));
  const extent=[Math.min(...xy.map(p=>p[0])),Math.max(...xy.map(p=>p[0]))];
  const mid=(extent[0]+extent[1])/2, index=lid.geometry.index;
  let roof=Infinity;
  for(let i=0;i<index.count;i+=3){
    const triangle=[0,1,2].map(j=>xy[index.getX(i+j)]);
    for(let j=0;j<3;j++){
      const a=triangle[j],b=triangle[(j+1)%3];
      if((a[0]>mid)!==(b[0]>mid))roof=Math.min(roof,yAt(a,b,mid));
    }
  }
  const centre=[mid,roof], observed=[(ref.lidX[0]+ref.lidX[1])/2,ref.roofY];
  const seenLength=distance(ref.end,ref.rear);
  const outlet=group.getObjectByName('Наружный ввод у верхней крышки');
  const endOfOutlet=outlet?at(outlet,new T.Vector3(0,Math.max(...outlet.geometry.parameters.points.map(p=>p.y)),0)):null;
  return {rearPx:rear.map(round),rearErrorPx:round(distance(rear,ref.rear)),endPx:forward.map(round),
    endErrorPx:round(distance(forward,ref.end)),lengthPx:round(distance(rear,forward)),
    observedLengthPx:round(seenLength),lengthErrorPx:round(Math.abs(distance(rear,forward)-seenLength)),
    roofPx:centre.map(round),roofCentreErrorPx:round(distance(centre,observed)),
    roofRiseErrorPx:round(Math.abs((rear[1]-roof)-(ref.rear[1]-ref.roofY))),
    lidWidthErrorPx:round(Math.abs((extent[1]-extent[0])-(ref.lidX[1]-ref.lidX[0]))),
    outletEndPx:endOfOutlet?.map(round)??null,outletEndErrorPx:endOfOutlet?round(distance(endOfOutlet,ref.outlet)):null};
}
export function liftSurfaceFit(directory) {
  const results={};
  for(const [frame,registration] of Object.entries(frames)) {
    const year=frame.startsWith('S')?1987:1986;
    for(const id of (frame==='S06'?['supports-snow','lift-surfaces-snow']:['support-frames','lift-surfaces'])) {
      const def=modelDefinition(year,id),model=def.create(T),camera=cameraFor(frame),[w,h]=marks.sources[frame].size;
      def.pose(model,registration.pose);
      model.root.updateMatrixWorld(true);
      const at=(part,point=new T.Vector3())=>{
        const screen=part.localToWorld(point).project(camera);
        return [(1+screen.x)*w/2,(1-screen.y)*h/2];
      };
      (results[def.code]??={})[frame]=year===1986?early(model,frame,at):measureTiltHousing(model,marks.housing[frame],at);
      if(directory)render(model.root,camera,2*w,2*h,directory+'/'+def.code+'-'+frame+'.ppm');
    }
  }
  return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(liftSurfaceFit(process.argv[2]),null,2));
