import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {craneFrames} from '../models/motion-study.js';
import {cameraFor,marks} from './profile-fit.mjs';
import {pathToFileURL} from 'node:url';

const round=n=>+n.toFixed(2);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function separatePose() {
  const model=modelDefinition(1986,'archive-audit').create(T), {turntable,boom,grab}=model.mechanisms;
  const names=['Палец подвеса','Верхняя траверса','Балка между осями'];
  const [pin,top]=names.slice(0,2).map(n=>model.root.getObjectByName(n));
  const rails=model.sections['Открытая рамка грейфера'].children.filter(o=>o.name===names[2]);
  const out={};
  for(const frame of Object.keys(craneFrames)){
    const {pose}=craneFrames[frame], [width,height]=marks.sources[frame].size;
    const source=marks[1986][frame], camera=cameraFor(frame), v=new T.Vector3();
    model.setPose(pose);
    const xy=o=>{
      o.getWorldPosition(v).project(camera);
      return [(v.x+1)*width/2,(1-v.y)*height/2];
    };
    function evalPose(yaw,lift){
      turntable.rotation.y=T.MathUtils.degToRad(yaw);
      boom.rotation.z=-T.MathUtils.degToRad(lift);grab.rotation.z=-boom.rotation.z;
      const pivot=distance(xy(pin),source.pin), traverse=distance(xy(top),source.top);
      const crossbar=rails.reduce((n,o)=>n+xy(o)[1],0)/rails.length-source.crossbarY;
      return {yaw,lift,pivot,traverse,crossbar};
    }
    const cost=c=>Math.hypot(c.pivot/source.readPx.pin,c.traverse/source.readPx.top,c.crossbar/source.readPx.crossbar);
    const worst=c=>Math.max(c.pivot/source.readPx.pin,c.traverse/source.readPx.top,Math.abs(c.crossbar)/source.readPx.crossbar);
    const fitValues=c=>({...c,worstRatio:worst(c)});
    const baseline=evalPose(pose.yaw,pose.boom);
    let jointFit=null,wideJointFit=null;
    let pinFit=baseline, constrained=null, widePinFit=baseline;
    let compatiblePinPoses=0, compatibleAll=0, wideCompatibleAll=0;
    for(let yaw=-180;yaw<180;yaw+=.5)for(let lift=-12;lift<=44;lift+=.5){
      const c=evalPose(yaw,lift);
      if(!wideJointFit||worst(c)<worst(wideJointFit))wideJointFit=c;
      if(c.pivot<widePinFit.pivot)widePinFit=c;
      const pinOK=c.pivot<=source.readPx.pin;
      const all=pinOK&&c.traverse<=source.readPx.top&&Math.abs(c.crossbar)<=source.readPx.crossbar;
      if(all)wideCompatibleAll++;
      if(lift<0||lift>32)continue;
      if(!jointFit||worst(c)<worst(jointFit))jointFit=c;
      if(c.pivot<pinFit.pivot)pinFit=c;
      if(!pinOK)continue;
      compatiblePinPoses++;
      if(!constrained||cost(c)<cost(constrained))constrained=c;
      if(all)compatibleAll++;
    }
    const prettify=p=>p&&Object.fromEntries(Object.entries(p).map(([k,v])=>[k,round(v)]));
    out[frame]={baseline:prettify(fitValues(baseline)),pinFit:prettify(pinFit),
      jointFit:prettify(fitValues(jointFit)),wideJointFit:prettify(fitValues(wideJointFit)),bestWithPinInReadingBand:prettify(constrained),
      compatiblePinPoses,compatibleAll,widePinFit:prettify(widePinFit),wideCompatibleAll,readingBandsPx:source.readPx};
  }
  return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(separatePose(),null,2));
