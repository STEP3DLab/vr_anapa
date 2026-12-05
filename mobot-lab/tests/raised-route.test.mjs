import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../engine/three.module.min.js';
import {makeMobot} from '../models/mobot-engineering-v23-model.js';
import {makeMobotV27Lab} from '../models/mobot-engineering-v27-jaw-only-lab-model.js';
import {assessPose} from '../pose-check.js';
import {cyclesFor,phaseProgress,sampleCycle} from '../cycles.js';
import {readScene,sceneURL} from '../scene-link.js';
import {machines} from '../catalog.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
const id='raised-route';
test('The separate raised route clears checked surfaces while the stress pose stays detectable',()=>{
 for(const [revision,create] of [['baseline',makeMobot],['jaw-only',makeMobotV27Lab]]){
  const cycle=cyclesFor(1987,'gripper',revision).find(c=>c.id===id);
  for(const quality of ['mobile','desktop']){
   const m=create(T,quality);m.mechanisms.setWorkTool('gripper');
   let count=0;
   for(let p=0;p<cycle.stages.length;p++){
    const t0=phaseProgress(cycle,p),t1=phaseProgress(cycle,p+1);
    for(let i=0;i<=300;i++){
     m.mechanisms.setPose(sampleCycle(cycle,t0+(t1-t0)*i/300).pose);
     const {report,messages}=assessPose(m,'gripper');
     assert.equal(report.status,'clear-in-checked-scope',JSON.stringify({p,i,quality,revision,messages}));
     assert.equal(report.allPairsChecked,false);count++;
    }
   }
   assert.equal(count,1806);
   m.mechanisms.setPose({yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0});
   assert.equal(assessPose(m,'gripper').report.loaderContacts.witness.cylinder,'left-housing');
  }
  assert.deepEqual(sampleCycle(cycle,1).pose,cycle.start);
 }
});
test('Raised route is optional, linkable and stays outside the four original exercise datasets',()=>{
 const def=machines[1987];
 const u=new URL(sceneURL('https://example.test/mobot-lab/',{year:1987,def,version:'jaw-only',mode:'drive',tool:'gripper',pose:def.initial,cycle:id}));
 assert.equal(readScene(u.searchParams,def,[],[]).cycle,id);
 assert.equal(cyclesFor(1987,'gripper').some(c=>c.id===id),false);
 assert.equal(cyclesFor(1987,'gripper','bucket').some(c=>c.id===id),false);
 assert.equal(cyclesFor(1987,'breaker-arm','baseline').some(c=>c.id===id),false);
});
