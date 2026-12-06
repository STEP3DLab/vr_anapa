import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {craneFrames} from '../models/motion-study.js';
import {assess1986Pose} from '../pose-check.js';
import {auditArchive} from '../research/archive-audit-fit.mjs';

const bytes = path => readFileSync(new URL('../'+path,import.meta.url));
const read = path => JSON.parse(bytes(path));

test('Fitted sleeve and held-out traverse and crossbar errors reproduce with the chassis cameras',()=>{
  const result=auditArchive();
  assert.deepEqual(result,read('research/archive-audit-results.json'));
  const old=result['v28a-lab'], next=result['v29a-lab'];
  for(const frame of ['M02','F6','F9']){
    assert.equal(old[frame].modelledRims,1);
    assert.equal(next[frame].modelledRims,2);
    assert(next[frame].intervalErrorPx < (frame==='M02'?3:6));
    assert(next[frame].traverseErrorPx < old[frame].traverseErrorPx);
    assert(Math.abs(next[frame].crossbarYErrorPx)<Math.abs(old[frame].crossbarYErrorPx));
  }
  assert(next.F6.traverseErrorPx>40 && next.F9.traverseErrorPx>55);
  const registration=read('research/archive-audit-pixels.json').registrationP014;
  assert(!registration.fitIndices.includes(0));
  assert(registration.rearCentreHoldoutPx>4 && registration.rearCentreHoldoutPx<5);
  for(const frame of ['S04','P014']){
    assert.equal(result['v40-lab'][frame].lightRearCap,false);
    assert(result['v41-lab'][frame].diameterErrorPx<1);
    assert(result['v41-lab'][frame].centreErrorPx>15);
  }
});

test('The rigid jaw assembly stays attached and clear in all three registered 1986 poses',()=>{
  const def=modelDefinition(1986,'archive-audit'),model=def.create(T),grab=model.mechanisms.grab;
  const old=modelDefinition(1986,'joint-marks').create(T).mechanisms.grab;
  const rod=o=>o.children.find(p=>p.name==='Наружный стержень подвеса');
  const ends=o=>[1,-1].map(s=>o.position.y+s*o.scale.y*o.geometry.parameters.height/2);
  const [top,bottom]=ends(rod(grab)), [oldTop,oldBottom]=ends(rod(old));
  assert(Math.abs(top-oldTop)<1e-9);
  assert(Math.abs(bottom-oldBottom+.052)<1e-9);
  const carrier='Посадка рамки на подвес';
  assert(Math.abs(grab.getObjectByName(carrier).position.y-old.getObjectByName(carrier).position.y+.052)<1e-9);
  for(const frame of Object.values(craneFrames)){
    def.pose(model,frame.pose);
    const {pairs,ground}=assess1986Pose(model).report;
    assert.equal(ground.below,false);
    assert.equal(pairs.length,5);
    assert(pairs.every(p=>p.status==='clear-in-checked-scope'));
  }
});

test('The field wheel treatment is confined to the near side and restores each stand configuration',()=>{
  const model=modelDefinition(1987,'archive-audit').create(T);
  const sides=model.parts.tracks.children.filter(o=>o.isGroup);
  const near=sides.find(o=>o.position.z<0),far=sides.find(o=>o.position.z>0);
  const cap='Светлая круглая крышка заднего колеса', rim='Сплошной торец задней крышки';
  const otherMaterial=far.getObjectByName(rim).material;
  assert.equal(far.getObjectByName(cap),undefined);
  for(const tool of ['breaker-loader','gripper','breaker-arm','gripper']){
    model.mechanisms.setWorkTool(tool);
    const field=tool==='gripper';
    assert.equal(near.getObjectByName(cap).visible,field);
    assert.equal(near.getObjectByName(rim).material===otherMaterial,!field);
    assert.equal(far.getObjectByName(rim).material,otherMaterial);
    const caps=near.children.filter(o=>o.name==='Вращающийся фланец опорного катка');
    assert.equal(caps.length,7);
    for(const group of caps){
      assert.equal(group.children.find(o=>o.isInstancedMesh).visible,!field);
      assert.equal(group.getObjectByName('Перфорированное кольцо стендового катка').visible,!field);
    }
  }
});

test('Both rated editions and GLB downloads match the published fixed-cohort report',()=>{
  const report=read('research/archive-audit-release.json');
  for(const [year,sum,scored,total] of [[1986,4013,57,61],[1987,4436,63,66]]){
    const {glb,criteriaAfter,criteriaBefore,newlyScored}=report.models[year];
    assert.deepEqual(modelDefinition(year,'archive-audit').revision.rating,{sum,scored,total});
    assert.deepEqual(criteriaAfter.map((v,i)=>v-criteriaBefore[i]),year===1986?[0,1,1]:[0,1,2]);
    assert.equal(newlyScored,0);
    assert.equal(createHash('sha256').update(bytes(glb.file)).digest('hex'),glb.sha256);
  }
});
