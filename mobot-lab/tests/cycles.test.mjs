import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {variants,modelDefinition} from '../variants.js';
import {cyclesFor,sampleCycle,phaseProgress} from '../cycles.js';
import {assessPose,assess1986Pose} from '../pose-check.js';
import {readScene,sceneURL} from '../scene-link.js';
globalThis.document={createElement:()=>({getContext:()=>null})};

test('All teaching cycles have bounded continuous keyframes and return to their initial pose',()=>{
  for(const year of [1986,1987])for(const tool of ['gripper','breaker-arm','breaker-loader']) {
    const def=modelDefinition(year),cycles=cyclesFor(year,tool);
    for(const cycle of cycles) {
      assert.deepEqual(sampleCycle(cycle,-1).pose,cycle.start);
      assert.deepEqual(sampleCycle(cycle,NaN).pose,cycle.start);
      assert.deepEqual(sampleCycle(cycle,2).pose,cycle.start);
      assert.equal(sampleCycle(cycle,1).finished,true);
      for(let i=0;i<cycle.stages.length;i++) {
        const t=phaseProgress(cycle,i),current=sampleCycle(cycle,t);
        assert.equal(current.index,i);
        const before=sampleCycle(cycle,t-1e-9).pose,after=sampleCycle(cycle,t+1e-9).pose;
        for(const [key,,min,max] of def.joints) {
          assert(current.pose[key]>=min&&current.pose[key]<=max);
          assert(Math.abs(before[key]-after[key])<1e-5,'Discontinuous keyframe: '+cycle.id+'/'+key);
        }
      }
    }
  }
});

test('Sampled cycles avoid the checked contact pairs in all model revisions and three tool selections',()=>{
  let count=0;
  for(const year of [1986,1987])for(const revision of variants[year]) {
    const def=modelDefinition(year,revision.id),model=def.create(T);
    for(const tool of year===1986?['gripper']:['gripper','breaker-arm','breaker-loader']) {
      if(year===1987)model.mechanisms.setWorkTool(tool);
      for(const cycle of cyclesFor(year,tool,revision.id))for(let i=0;i<=120;i++) {
        const {pose}=sampleCycle(cycle,i/120);def.pose(model,pose);
        const {report,messages}=year===1986?assess1986Pose(model):assessPose(model,tool);
        assert.equal(report.status,'clear-in-checked-scope',JSON.stringify({year,revision:revision.code,tool,cycle:cycle.id,t:i/120,messages}));
        assert.equal(report.allPairsChecked,false);count++;
      }
    }
  }
  console.log('Cycle pose samples:',count,'(selected pairs and nominal ground only; not continuous or physical validation)');
});

test('Scene links preserve experimental revision and still validate the model-specific selection',()=>{
  for(const year of [1986,1987])for(const revision of variants[year]) {
    const def=modelDefinition(year,revision.id);
    const target=sceneURL('https://example.test/mobot-lab/?version=obsolete',{year,def,version:revision.id,mode:'drive',pose:def.initial,tool:'gripper'});
    const restored=readScene(new URL(target).searchParams,def,[],[]);
    assert.equal(restored.version,revision.id);
    assert.equal(modelDefinition(year,restored.version).code,revision.code);
  }
  assert.equal(modelDefinition(1986,'jaw').revision.id,'baseline');
  assert.equal(modelDefinition(1987,'unknown').revision.id,'baseline');
  const def=modelDefinition(1987);
  assert.equal(readScene(new URLSearchParams('version=old'),def,[],[]).version,'baseline');
});
