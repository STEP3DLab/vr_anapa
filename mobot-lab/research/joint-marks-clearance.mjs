import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';
import {craneFrames} from '../models/motion-study.js';

globalThis.document??={createElement:()=>({getContext:()=>null})};
const craneDef=modelDefinition(1986,'joint-marks'),crane=craneDef.create(T);
const housing=crane.root.getObjectByName('Наружный ступенчатый корпус за стойкой');
const intersects=(name,a,b)=>inspectGroupPairs([{id:name,a,b}])[0];
const craneChecks=[];
for(let boom=0;boom<=32;boom++){
  craneDef.pose(crane,{...craneFrames.F6.pose,boom});
  const shown=housing.visible;
  housing.visible=true;
  const hit=intersects('envelope/boom',housing,crane.mechanisms.boom);
  housing.visible=shown;
  craneChecks.push({boom,shown,hits:hit.hits.length,unresolved:hit.unresolved.length});
}
craneDef.pose(crane,craneFrames.M02.pose);
const mesh=name=>housing.getObjectByName(name);
const connections=[
  ['stem/tang','Гильза, нижняя обойма и открытый стержень','Нижняя серьга видимого стержня'],
  ['tang/strap','Нижняя серьга видимого стержня','Нижняя планка за стойкой'],
  ['strap/end','Нижняя планка за стойкой','Видимый торец на конце планки']
].map(([pair,a,b])=>({pair,status:intersects(pair,mesh(a),mesh(b)).status}));

const def=modelDefinition(1987,'joint-marks'),loader=def.create(T),k=loader.mechanisms;
const point=new T.Vector3(), checks=[];
for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
  k.setWorkTool(tool);
  const {clearance,limit}=k.bucketGround;
  const datum=k.sourceProfile().lowerTrackDatum;
  let maxDifference=0,below=0;
  for(const bucket of [-8,0,12,28,36])for(const tip of [-25,-12,0,3,12,25]){
    def.pose(loader,{...def.initial,bucket,tip});loader.root.updateMatrixWorld(true);
    let actual=Infinity;
    for(const part of [k.scoopShell,k.breakerLoader])part.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const vertices=mesh.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++)
        actual=Math.min(actual,point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).y);
    });
    const height=clearance(bucket,tip);
    below+=Number(actual<datum);
    maxDifference=Math.max(maxDifference,Math.abs(height-(actual-datum)));
  }
  const start={...def.initial};
  const low=limit(start,'bucket',-8);
  const tip=limit({...start,bucket:low},'tip',25);
  const retreat=limit({...start,bucket:low,tip},'bucket',36);
  const escape=limit({...start,bucket:-8,tip:25},'bucket',36);
  const boss=k.bucketLift.children.find(o=>o.name==='Круглая накладка бокового рычага' && o.position.z<0);
  const heads=k.bucketLift.children.filter(o=>o.name==='Светлая отметка вокруг пальца рычага' && o.position.z<0);
  const cap=boss.position.z-boss.geometry.parameters.height/2;
  const seat=Math.max(...heads.map(o=>Math.abs(cap-o.position.z-o.geometry.parameters.height*o.scale.y/2)));
  checks.push({tool,poses:30,unconstrainedBelowDatum:below,maxVertexDifference:Number(maxDifference.toExponential(3)),
    maxAxialHeadToCapGap:+seat.toFixed(6),lastReachable:{bucket:low,tip},groundGapAtStop:+clearance(low,tip).toFixed(6),
    followingWholeDegreeGap:+clearance(low,tip+1).toFixed(6),retreatBucket:retreat,recoveryFromBelowDatum:escape});
}
console.log(JSON.stringify({units:'Scene units, no metric calibration. The 33 boom angles also test the unshown envelope. The manual limit covers the rigid bucket and any tool carried on its cheek, at the UI step of one degree.',crane:craneChecks,connections,loader:checks},null,2));
