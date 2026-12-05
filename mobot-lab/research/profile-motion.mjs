import {modelDefinition} from '../variants.js';
import {cyclesFor,phaseProgress,sampleCycle} from '../cycles.js';
import {assess1986Pose,assessPose} from '../pose-check.js';
import * as T from '../engine/three.module.min.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};
const result={scope:'Discrete poses; five 1986 surface pairs, active tool/bucket, hood and loader cylinders in 1987, nominal datum. Other pairs and continuous motion are unverified.',models:{}};
function classify(year,model,tool) {
  const {report:r}=year===1986?assess1986Pose(model):assessPose(model,tool);
  if(['unavailable','broad-only'].includes(r.status))throw Error(r.refinementUnavailable);
  const hits=[],uncertain=[];
  if(year===1986){
    if(r.ground.below)hits.push('datum');
    for(const p of r.pairs){
      if(p.status==='confirmed')hits.push(p.id);
      if(p.status==='unresolved')uncertain.push(p.id);
    }
  }else{
    if(r.surfaces.ground || r.broad.clearance < -.001)hits.push('datum');
    for(const e of r.surfaces.envelopes){
      if(e.hits.length)hits.push(e.group);
      if(e.unresolved.length)uncertain.push(e.group);
    }
    if(r.loaderContacts.status==='confirmed')hits.push('loader cylinders');
    if(r.loaderContacts.status==='unresolved')uncertain.push('loader cylinders');
  }
  return {hits,uncertain};
}
const selected=process.argv[2];
for(const year of [1986,1987])for(const id of (selected?[selected]:(year===1987?['workshop','profile','cheek-profile']:['workshop','profile']))){
  const def=modelDefinition(year,id), model=def.create(T),runs={};
  result.models[def.code]=runs;
  for(const tool of year===1986?['gripper']:['gripper','breaker-arm','breaker-loader']){
    model.mechanisms.setWorkTool?.(tool);
    const check=(name,poses)=>{
      const hits={},uncertain={},flaggedPoses={};let confirmed=0,unresolved=0;
      for(const [i,pose] of poses.entries()){
        def.pose(model,pose);
        const a=classify(year,model,tool);
        if(a.hits.length || a.uncertain.length)flaggedPoses[i]=pose;
        if(a.hits.length)confirmed++;
        if(a.uncertain.length)unresolved++;
        for(const [entries,store] of [[a.hits,hits],[a.uncertain,uncertain]])
          for(const key of entries)(store[key]??=[]).push(i);
      }
      runs[name]={count:poses.length,confirmed,unresolved,hits,uncertain,flaggedPoses};
    };
    for(const cycle of cyclesFor(year,tool,id)){
      const poses=[cycle.start];
      for(let i=0;i<cycle.stages.length;i++){
        const a=phaseProgress(cycle,i),b=phaseProgress(cycle,i+1);
        for(let j=1;j<=6;j++)poses.push(sampleCycle(cycle,a+(b-a)*j/6).pose);
      }
      check(tool+'/'+cycle.id,poses);
    }
    const stress=[def.initial];
    for(const [joint,,min,max] of def.joints)if(joint!=='track')
      for(const value of [min,(min+max)/2,max])stress.push({...def.initial,[joint]:value});
    // Two opposing whole-machine extremes and side-on/intermediate working poses.
    for(const f of [0,.25,.5,.75,1]) for(const yaw of [0,90,-90])
      stress.push(Object.fromEntries(def.joints.map(([key,,a,b])=>[key,key==='yaw'?yaw:a+f*(b-a)])));
    if(year===1987)stress.push({...def.initial,yaw:0,arm:25,wrist:55,bucket:36,tip:25});
    check(tool+'/limits',stress);
  }
}
console.log(JSON.stringify(result,null,2));
