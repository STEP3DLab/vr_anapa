import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {createPhotoCamera,photoProjections} from '../photo-projection.js';
import {registrations} from '../registrations.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};
const marks=JSON.parse(readFileSync(new URL('./workshop-marks.json',import.meta.url)));
const round=n=>+n.toFixed(2);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function project(key,world) {
  const c=createPhotoCamera(key),[w,h]=photoProjections[key].sourceSize;
  const p=world.clone().project(c);
  return [(p.x+1)*w/2,(1-p.y)*h/2];
}
function postEnds(post) {
  const a=post.geometry.attributes.position,top=[],foot=[],unique=new Set();
  for(let i=0;i<a.count;i++) {
    const p=new T.Vector3().fromBufferAttribute(a,i);const id=p.toArray().map(n=>n.toFixed(5)).join('/');
    if(unique.has(id))continue;
    unique.add(id);(p.y>0?top:foot).push(post.localToWorld(p));
  }
  return [foot,top].map(group=>group.reduce((sum,p)=>sum.add(p),new T.Vector3()).divideScalar(group.length));
}
export function mastProjection(posts,projectPoint,[left,right]) {
  const points=posts.map(postEnds);
  const extent=which=>{
    const xs=points.map(pair=>projectPoint(pair[which])[0]);
    return [Math.min(...xs),Math.max(...xs)];
  };
  const bottom=extent(0),upper=extent(1);
  return {projected:upper.map(round),upperWidth:round(upper[1]-upper[0]),
    lowerWidth:round(bottom[1]-bottom[0]),absoluteWidthError:round(Math.abs((upper[1]-upper[0])-(right-left))),
    centreError:round((upper[0]+upper[1]-left-right)/2)};
}
export function workshopFit() {
  const mast={},loader={},tube={},suspension={},aperture={},distalTube={};
  for(const id of ['front-equipment','workshop']){
    const def=modelDefinition(1986,id),model=def.create(T),keyName=def.code;
    const posts=model.sections['Высокая решётчатая стойка'].children.filter(o=>o.name==='Пояс стойки');
    const gr=model.mechanisms.grab;
    const centre=name=>gr.worldToLocal(gr.getObjectByName(name).getWorldPosition(new T.Vector3())).y;
    const traverse=centre('Верхняя траверса');
    suspension[keyName]=round((centre('Верхний пояс подвеса')-traverse)/(traverse-centre('Балка между осями')));
    mast[keyName]={};aperture[keyName]={};
    for(const [key,observation] of Object.entries(marks.mast)) {
      def.pose(model,registrations[key].pose);
      const disk=model.root.getObjectByName('Утопленный торец корпуса'), pos=disk.geometry.attributes.position;
      const front=disk.geometry.parameters.height/2,ring=[];
      for(let i=0;i<pos.count;i++){
        const point=new T.Vector3().fromBufferAttribute(pos,i);
        if(Math.abs(point.y-front)<1e-6)ring.push(project(key,disk.localToWorld(point)));
      }
      const chord=Math.max(...ring.map(a=>Math.max(...ring.map(b=>dist(a,b)))));
      const observed=dist(...marks.cameraOpening[key].chord);
      aperture[keyName][key]={projectedChord:round(chord),observedChord:round(observed),error:round(Math.abs(chord-observed))};
      mast[keyName][key]=mastProjection(posts,p=>project(key,p),observation.top);
    }
  }
  for(const id of ['docking','workshop']){
    const def=modelDefinition(1987,id),model=def.create(T),keyName=def.code;
    loader[keyName]={};
    for(const [key,observation] of Object.entries(marks.ram)) {
      def.pose(model,registrations[key].pose);
      const k=model.mechanisms, pins=[k.framePins[0],k.liftPins[0]];
      const xy=pins.map(pin=>project(key,pin.getWorldPosition(new T.Vector3())));
      const errors=xy.map((pt,i)=>dist(pt,[observation.fixed,observation.moving][i]));
      loader[keyName][key]={projectedPins:xy.map(p=>p.map(round)),errors:errors.map(round),meanError:round((errors[0]+errors[1])/2)};
      const distal=model.root.getObjectByName('Боковой цилиндр у концевой оси стрелы');
      if(distal){
        distal.geometry.computeBoundingBox();
        const b=distal.geometry.boundingBox,ends=[b.min.y,b.max.y].map(y=>project(key,distal.localToWorld(new T.Vector3(0,y,0))));
        const observed=marks.distalTube[key];
        distalTube[key]={projectedEnds:ends.map(p=>p.map(round)),projectedLength:round(dist(...ends)),observedLength:round(dist(...observed)),
          endpointErrors:ends.map((p,i)=>round(dist(p,observed[i])))};
      }
      const barrel=model.root.getObjectByName('Длинный наружный цилиндр у пяты стрелы');
      if(!barrel)continue;
      const shell=barrel.children[0];shell.geometry.computeBoundingBox();
      const bounds=shell.geometry.boundingBox;
      const ends=[bounds.min.y,bounds.max.y].map(y=>project(key,shell.localToWorld(new T.Vector3(0,y,0))));
      tube[key]={projectedEnds:ends.map(p=>p.map(round)),endpointErrors:ends.map((p,i)=>round(dist(p,marks.barrel[key][i]))),
        projectedLength:round(dist(...ends)),observedLength:round(dist(...marks.barrel[key]))};
    }
  }
  return {mast,suspension,aperture,loader,tube,distalTube};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(workshopFit(),null,2));
