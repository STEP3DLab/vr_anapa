// Run from repository root with Node >=22:
// node research/mobot/1987/2026-12-02-contact-coverage-run.mjs
// CPU geometry only: no browser, WebGL or textures.
import * as T from '../../../mobot-assets/three.core.min.js';
import {makeMobot} from '../../../mobot-engineering-v23-model.js';
import {initial,poses} from './night-20261118/poses.js';
import {inspectThreeGroups,selfTest} from './2026-12-02-contact-coverage-lab.mjs';
import assert from 'node:assert/strict';
globalThis.document={createElement:()=>({getContext:()=>null})};
const cases=[...poses.map(([name,tool,values])=>({name,tool,values,kind:'preset'}))];
for(const tool of ['gripper','breaker-arm','breaker-loader'])
 for(const [name,values] of [
 ['low',{arm:-18,wrist:55,claw:24,bucket:-8,tip:-25}],
 ['high',{arm:25,wrist:115,claw:0,bucket:36,tip:25}],
 ['rear',{yaw:180,arm:-18,wrist:90,bucket:20}],
 ['front-low',{yaw:0,arm:-18,wrist:90,bucket:36,tip:25}]
 ])cases.push({name,tool,values,kind:'stress'});
const rows=[],motion=[],summary={};
for(const quality of ['desktop','mobile']){
 const robot=makeMobot(T,quality),m=robot.mechanisms;
 for(const {name,tool,values,kind} of cases){
  m.setWorkTool(tool);m.setPose({...initial,...values});
  const r=inspectThreeGroups(T,robot),old=m.inspectPose();
  assert.deepEqual(r.coverage.map(c=>c.a+'/'+c.b),['head/working','head/hood','working/hood']);
  assert.deepEqual([m.fingerHead.visible,m.breakerArm.visible,m.breakerLoader.visible,m.scoopShell.visible],
    [tool==='gripper',tool==='breaker-arm',tool==='breaker-loader',tool!=='breaker-loader']);
  const coverage=r.coverage.map(c=>({pair:c.a+'/'+c.b,state:c.state,pairs:c.pairs,candidates:c.candidates.length,examples:c.candidates.slice(0,3),gap:c.minAxisGap??null}));
  coverage.forEach(c=>summary[c.state]=(summary[c.state]??0)+1);
  rows.push({quality,kind,name,tool,values:{...initial,...values},meshCounts:r.meshCounts,legacyAlerts:old.alerts.length,coverage});
 }
 m.setWorkTool('gripper');m.setPose(initial);
 const point=node=>node.getWorldPosition(new T.Vector3());
 for(const [label,node,change] of [['arm',m.gripper,{arm:25}],['yaw',m.gripper,{yaw:90}],['bucket',m.bucketTilt,{bucket:36}],['tip',m.blade,{tip:25}],['claw',m.fingers[0].group,{claw:24}]]){
  m.setPose(initial);const a=point(node);m.setPose({...initial,...change});
  const d=a.distanceTo(point(node));assert.ok(d>1e-8,label);motion.push({quality,label,changed:true,sceneDisplacement:d});
 }
}
assert.equal(rows.length,36);
assert.equal(Object.values(summary).reduce((a,b)=>a+b,0),108);
assert.equal(summary.unknown??0,0);
console.log(JSON.stringify({fixture:selfTest(),summary,motion,rows},null,2));
