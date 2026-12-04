import * as T from '../engine/three.module.min.js';
import {referenceVariants,measureVariant} from './raised-sequence.mjs';
import {makeMobotV27Lab} from '../models/mobot-engineering-v27-jaw-only-lab-model.js';
import {assessPose} from '../pose-check.js';

const pick=id=>referenceVariants.find(x=>x[0]===id)[1];
const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};
const result={scope:'Digital surface intersections only, not hardware acceptance.',steps:41,pathIndexBase:0,versions:{}};
for(const [id,make] of [['v23',pick('v23')],['v25',pick('v25')],['v27',makeMobotV27Lab]]){
 const check={};
 for(const [type,end] of Object.entries({main:{},wrist110:{wrist:110},tip20:{tip:20},yaw5:{yaw:5}})){
  const {rows}=measureVariant(make,{steps:40,end,tools:['gripper','breaker-arm']});
  const metrics={};
  for(const quality of ['desktop','mobile']){
   const crop=rows.filter(x=>x.quality===quality&&x.pair==='head/working');
   metrics[quality]=Object.fromEntries(['gripper','breaker-arm'].map(tool=>{
    const f=crop.filter(x=>x.tool===tool),first=f.find(x=>x.state==='surface-witness');
    return [tool,{first:first?+first.name:null,pairs:f.reduce((s,x)=>s+(x.counts['surface-witness']||0),0),unresolved:f.reduce((s,x)=>s+(x.counts.unresolved||0),0)}];
   }));
  }
  if(JSON.stringify(metrics.desktop)!==JSON.stringify(metrics.mobile))throw Error('Quality-dependent result');
  check[type]=metrics.desktop;
 }
 const model=make(T,'mobile');model.mechanisms.setWorkTool('gripper');
 model.mechanisms.setPose(critical);model.root.updateMatrixWorld(true);
 const c=assessPose(model,'gripper').report.loaderContacts;
 result.versions[id]={paths:check,criticalLoader:{status:c.status,cylinder:c.witness?.cylinder||null}};
}
console.log(JSON.stringify(result,null,2));
