import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';
import {craneFrames} from '../models/motion-study.js';

globalThis.document??={createElement:()=>({getContext:()=>null})};
const craneDef=modelDefinition(1986,'outer-hardware'),crane=craneDef.create(T);
const shell=crane.root.getObjectByName('Наружный ступенчатый корпус за стойкой');
const arm=crane.mechanisms.boom;
const craneChecks=[];
for(let boom=0;boom<=32;boom++){
  craneDef.pose(crane,{...craneFrames.F6.pose,boom});
  const shown=shell.visible;
  // Also test the fixed envelope at undocumented angles, independently of the display gate.
  shell.visible=true;
  const [check]=inspectGroupPairs([{id:'shell-boom',a:shell,b:arm}]);
  shell.visible=shown;
  craneChecks.push({boom,shown,surfaceHits:check.hits.length,unresolved:check.unresolved.length});
}
const def=modelDefinition(1987,'outer-hardware'),loader=def.create(T),k=loader.mechanisms;
const tips=loader.parts.tracks.getObjectByName('Закруглённые наружные торцы поперечных рёбер');
const carrier=k.bucketLift.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&o.position.z<0);
const g=k.sourceProfile().lowerTrackDatum;
const atTravel=(key,f)=>{
  const [,,min,max]=def.joints.find(([joint])=>joint===key);
  return min+(max-min)*f;
};
const beltChecks=[];
for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
  k.setWorkTool(tool);
  let minAboveGround=Infinity,minimumGap=Infinity;
  for(let i=0;i<=32;i++){
    const f=i/32;
    def.pose(loader,{...def.initial,bucket:atTravel('bucket',f),tip:atTravel('tip',f),track:atTravel('track',f)});
    loader.root.updateMatrixWorld(true);
    tips.computeBoundingBox();
    const b=tips.boundingBox.clone().applyMatrix4(tips.matrixWorld);
    minAboveGround=Math.min(minAboveGround,b.min.y-g);
    const panel=new T.Box3().setFromObject(carrier,true);
    // Disjoint transverse bounds prove separation for every triangle in the two meshes.
    minimumGap=Math.min(minimumGap,Math.max(panel.min.z-b.max.z,b.min.z-panel.max.z));
  }
  beltChecks.push({tool,shown:tips.visible,steps:33,minAboveDatum:+minAboveGround.toFixed(5),
    minTransverseGapToNearCarrier:+minimumGap.toFixed(5)});
}
console.log(JSON.stringify({units:'Scene coordinates without metric calibration. Local envelope checks only.',crane:craneChecks,belt:beltChecks},null,2));
