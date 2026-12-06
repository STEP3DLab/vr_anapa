import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {cameraFor,marks} from './profile-fit.mjs';
import {registrations} from '../registrations.js';
const m=modelDefinition(1986,'plate-edges').create(T),{boom,grab}=m.mechanisms;
const loop=boom.getObjectByName('Петля кабеля у оголовка стрелы');
const path=loop.geometry.parameters.path,vertices=path.getPoints(128);
// Highest visible centreline, read in full source raster, from top left.
const apex={F6:[288,200],M02:[162,18],F9:[270,25]};
function measure(frame,factor){
  const pose=frame==='M02'?{yaw:41,boom:0}:registrations['1986-fig'+(frame==='F6'?6:9)].pose;
  m.setPose(pose);
  const camera=cameraFor(frame),[w,h]=marks.sources[frame].size;
  function project(p){const v=p.clone().project(camera);return new T.Vector2((1+v.x)*w/2,(1-v.y)*h/2);}
  const pin=project(grab.getWorldPosition(new T.Vector3()));
  let top;
  for(let i=0;i<vertices.length;i++){
    const p=vertices[i].clone(),base=T.MathUtils.lerp(vertices[0].y,vertices.at(-1).y,i/(vertices.length-1));
    p.y=base+(p.y-base)*factor;
    const xy=project(loop.localToWorld(p));if(!top||xy.y<top.y)top=xy;
  }
  const target=new T.Vector2(...apex[frame]),refPin=new T.Vector2(...marks[1986][frame].pin);
  return {relativeHeightErrorPx:Math.abs((pin.y-top.y)-(refPin.y-target.y)),absoluteApexErrorPx:top.distanceTo(target)};
}
let factor=1;
for(let j=50;j<=250;j++)if(measure('F6',j/100).relativeHeightErrorPx<measure('F6',factor).relativeHeightErrorPx)factor=j/100;
const clean=(f,k)=>Object.fromEntries(Object.entries(measure(f,k)).map(([key,v])=>[key,+v.toFixed(2)]));
console.log(JSON.stringify({factor,apex,frames:Object.fromEntries(Object.keys(apex).map(f=>[f,{before:clean(f,1),after:clean(f,factor)}]))},null,2));
