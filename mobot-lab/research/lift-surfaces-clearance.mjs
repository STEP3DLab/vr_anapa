import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};
const round=n=>+n.toFixed(6);
const report={units:'Uncalibrated scene coordinates. Fixed end radius and pin centre are checked independently of boom pose.',
  scope:'Near tilt actuator, carrier plate, spring guides and removable bucket. Pin and its own rear mounting are intended contacts. Surface pairs are tested at each 5 degrees of relative tilt. Lifting the parent rigidly rotates all of those parts together. In addition, test both endpoint stations and ground gap against the datum over the working and stress grid.',versions:{}};
for(const version of ['support-frames','lift-surfaces','lift-surfaces-snow']) {
  const def=modelDefinition(1987,version),model=def.create(T),k=model.mechanisms;
  const drive=k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша')??
    k.bucketLift.children.find(p=>p.name==='Короткий привод наклона у щеки'&&p.position.z<0);
  const carrier=k.bucketLift.children.find(p=>p.geometry?.type==='ExtrudeGeometry'&&!p.name&&p.position.z<0);
  const spring=k.bucketLift.children.find(p=>p.name==='Пружина в обойме рычага'&&p.position.z<0);
  const guide=k.bucketLift.children.find(p=>p.name==='Открытая обойма разгрузочной пружины'&&p.position.z<0);
  const scoop=k.bucketTilt.getObjectByName('Съёмный ковш');
  const eye=k.bucketTilt.children.find(p=>p.name==='Палец передней тяги наклона'&&p.position.z<0);
  const rod=drive.children.find(p=>p.geometry.type==='CylinderGeometry');
  const shell=drive.children.find(p=>p.geometry.type==='LatheGeometry');
  const end=Math.max(...shell.geometry.parameters.points.map(p=>p.y));
  const grid=report.versions[def.code]={poses:0,minExposedRod:null,maxExposedRod:0,maxFrontEyeError:0,
    minCaseToDatum:null,relativeTilts:{}};
  for(const bucket of [-8,0,6,12,18,24,30,36])for(let tip=-25;tip<=25;tip+=5){
    def.pose(model,{...def.initial,bucket,tip});
    model.root.updateMatrixWorld(true);
    const joint=rod.localToWorld(new T.Vector3(0,.5,0));
    const rear=rod.localToWorld(new T.Vector3(0,-.5,0));
    const shellEnd=drive.localToWorld(new T.Vector3(end,0,0));
    const stroke=joint.distanceTo(shellEnd);
    const gap=new T.Box3().setFromObject(shell).min.y;
    grid.poses++;
    grid.maxFrontEyeError=Math.max(grid.maxFrontEyeError,joint.distanceTo(eye.localToWorld(new T.Vector3(0,drive.position.z-eye.position.z,0))));
    grid.minExposedRod=Math.min(grid.minExposedRod??Infinity,stroke);
    grid.maxExposedRod=Math.max(grid.maxExposedRod,stroke);
    grid.minCaseToDatum=Math.min(grid.minCaseToDatum??Infinity,gap);
    if(version!=='support-frames'&&rear.distanceTo(shellEnd)>1e-7)throw Error('Rod is detached from sleeve');
    if(bucket!==0)continue;
    const pairs=inspectGroupPairs([['carrier',carrier],['bucket',scoop],['spring',spring],['guide',guide]].map(([id,b])=>({id,a:drive,b})));
    grid.relativeTilts[tip]=Object.fromEntries(pairs.map(p=>[p.id,{hits:p.hits.map(h=>h.parts),unresolved:p.unresolved}]));
  }
  for(const key of ['minExposedRod','maxExposedRod','maxFrontEyeError','minCaseToDatum'])grid[key]=round(grid[key]);
}
console.log(JSON.stringify(report,null,2));
