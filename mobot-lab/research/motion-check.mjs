import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {cameraFor,marks as archive,render} from './profile-fit.mjs';
import {mastProjection} from './workshop-fit.mjs';
import {craneStudy,loaderStudy} from '../models/motion-study.js';

const read = name => JSON.parse(readFileSync(new URL(name,import.meta.url)));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const round=n=>+n.toFixed(3);
const marks=read('motion-marks.json'), data=read('motion-fit.json');
function projected(camera,width,height,p) {
  const q=p.clone().project(camera);
  return [(1+q.x)*width/2,(1-q.y)*height/2];
}
const point=(xy,observed)=>({xy:xy.map(round),errorPx:round(distance(xy,observed))});

export function motionCheck(folder) {
  const crane=craneStudy(T);
  const posts=crane.model.sections['Высокая решётчатая стойка'].children.filter(p=>p.name==='Пояс стойки');
  const nodes=['Палец подвеса','Верхняя траверса'].map(name=>crane.model.root.getObjectByName(name));
  const cameras=Object.fromEntries(['F6','M02','F9'].map(f=>[f,cameraFor(f)]));
  function measureCrane(frame,angle) {
    crane.pose(frame,angle);
    const pose=archive[1986][frame], project=p=>projected(cameras[frame],...archive.sources[frame].size,p);
    const [pin,traverse]=nodes.map((p,i)=>point(project(p.getWorldPosition(new T.Vector3())),i?pose.top:pose.pin));
    const result={pin,traverse};
    if (pose.mastUpperEdgesX) result.mast=mastProjection(posts,project,pose.mastUpperEdgesX);
    if (pose.heel) result.heel=point(project(crane.model.mechanisms.boom.getWorldPosition(new T.Vector3())),pose.heel);
    return result;
  }
  // Fit only the two low poses. Read uncertainty for post centre on F6 is
  // set to 12 px to allow for the top plate occluding the four chord ends.
  let best, cost=Infinity;
  for(let i=-120;i<=120;i++) {
    const angle=i/10;
    const f=measureCrane('F6',angle), m=measureCrane('M02',angle);
    const value=(f.mast.centreError/12)**2+(f.pin.errorPx/23)**2+(f.traverse.errorPx/7)**2
      +(m.pin.errorPx/5)**2+(m.traverse.errorPx/4)**2;
    if (value<cost){cost=value;best=angle;}
  }
  const craneResult={angleDegrees:best,searchDegrees:[-12,12,.1],frames:{}};
  for(const [name,angle] of [['v26a',0],['trial',best]]) {
    const out={};craneResult.frames[name]=out;
    for(const frame of ['F6','M02','F9']) {
      out[frame]=measureCrane(frame,angle);
      if(folder)render(crane.model.root,cameras[frame],...archive.sources[frame].size,folder+'/'+name+'-'+frame+'.ppm');
    }
  }
  const camera=cameraFor('S04'), rig={}, curves={};
  const {raisedToReference:[r,t]}=data.fit, det=r[0][0]*r[1][1]-r[1][0]*r[0][1];
  function toRaised(p) {
    const x=p[0]-t[0],y=p[1]-t[1];
    return [(r[1][1]*x-r[0][1]*y)/det,(-r[1][0]*x+r[0][0]*y)/det];
  }
  let wheelXY;
  for(const [label,trial] of [['v38',false],['trial',true]]) {
    const scene=loaderStudy(T,data,marks,trial), out={};rig[label]=out;
    if (!trial) {
      const profile=scene.model.mechanisms.sourceProfile();
      wheelXY=[...profile.terminalWheels,...profile.lowerWheels].map(p=>[p.x,p.y]);
    }
    const k=scene.model.mechanisms;
    const panel=k.scoopShell.children.find(p=>p.geometry?.type==='ExtrudeGeometry' && p.position.z<-.76 && !p.name);
    const attr=panel.geometry.attributes.position;
    const verts=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i));
    const faceZ=Math.min(...verts.map(v=>v.z));
    const corner=verts.filter(p=>Math.abs(p.z-faceZ)<1e-5)
      .sort((a,b)=>a.distanceToSquared(new T.Vector3(.064,.23,faceZ))-b.distanceToSquared(new T.Vector3(.064,.23,faceZ)))[0];
    const top=panel.localToWorld(corner.clone());
    const upperRear=trial?[...data.referenceStationsXY.upperRear,marks.z.case]:
      k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша').getWorldPosition(new T.Vector3()).toArray();
    const here=node=>node.getWorldPosition(new T.Vector3()).toArray().slice(0,2);
    out.reference={rear:trial?data.fit.rearXY:here(k.bucketLift),front:trial?data.fit.frontXY:here(k.bucketTilt),
      nearTop:top.toArray(),upperRear,nearLip:scene.lip().toArray()};
    out.upperCornerS04=point(projected(camera,1000,756,top),archive[1987].S04.root);
    const curve=[];let min=Infinity,max=0, underside=Infinity;
    for(let i=0;i<=100;i++) {
      const strokes=scene.pose(i/100), world=scene.lip();
      if(strokes){min=Math.min(min,...strokes);max=Math.max(max,...strokes);}
      underside=Math.min(underside,world.y);
      curve.push(world.toArray().map(n=>+n.toFixed(7)));
      if([0,50,100].includes(i)){
        const frame=i===0?'S04':i===100?'P014':'mid';
        const project=p=>{const q=projected(camera,1000,756,p);return i===100?toRaised(q):q;};
        if(i!==50) {
          out[frame]={lip:point(project(world),marks['stations'+frame].lip)};
          if(trial) out[frame].lowerEye=point(project(scene.lowerEye()),marks['stations'+frame].lowerEye);
        }
        if(folder)render(scene.model.root,camera,1000,756,folder+'/'+label+'-'+frame+'.ppm');
      }
    }
    out.travel={poses:101,minLipY:round(underside),...(trial?{minExposedRod:round(min),maxExposedRod:round(max)}:{})};
    curves[label]=curve;
  }
  return {crane:craneResult,loader:rig,wheelXY,curves};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(motionCheck(process.argv[2]),null,2));
}
