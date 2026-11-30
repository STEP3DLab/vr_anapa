import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {assessPose} from '../pose-check.js';

globalThis.document={createElement:()=>({getContext:()=>null})};
// Independent archived fixture from the 30.11.2026 audit, previously silent
// in the main console because the loader cylinders were outside its scope.
const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};

test('The known loader contact reaches the console in all three 1987 revisions; the initial pose stays clear',()=>{
  for(const version of ['baseline','trial','jaw']) {
    const def=modelDefinition(1987,version),model=def.create(T);
    model.mechanisms.setWorkTool('gripper');
    def.pose(model,def.initial);
    const initial=assessPose(model,'gripper');
    assert.equal(initial.report.status,'clear-in-checked-scope',version);
    assert.equal(initial.report.loaderContacts.status,'clear-in-checked-scope');
    assert.equal(initial.report.loaderContacts.broadPairs,0);
    assert.deepEqual(initial.messages,[]);

    def.pose(model,critical);
    const {messages,report}=assessPose(model,'gripper');
    assert.equal(report.status,'confirmed',version);
    assert(report.scope.contactPairs.includes('active-tool/loader-cylinders'));
    assert.equal(report.loaderContacts.cylinders,4);
    assert.equal(report.loaderContacts.status,'confirmed');
    assert.equal(report.loaderContacts.witness.cylinder,'left-housing');
    assert(report.loaderContacts.witness.normalizedMargin>1e-6);
    assert(report.loaderContacts.witness.point.every(Number.isFinite));
    assert.equal(report.loaderContacts.completeVolumeTest,false);
    assert.equal(report.allPairsChecked,false);
    assert.match(messages.join(' '),/Подтверждено пересечение рабочего органа с приводом погрузчика/);

    def.pose(model,def.initial);
    assert.deepEqual(assessPose(model,'gripper').messages,[],'A previous collision must not leak into the restored pose');
  }
});

test('An overlapping cylinder bound without a strict witness remains unresolved',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  def.pose(model,{...critical,bucket:-8,claw:0,tip:0});
  const {messages,report}=assessPose(model,'gripper');
  assert(report.loaderContacts.broadPairs>0);
  assert.equal(report.loaderContacts.witness,null);
  assert.equal(report.loaderContacts.status,'unresolved');
  assert.match(messages.join(' '),/Возможен контакт рабочего органа и приводов погрузчика; зазор не установлен/);
});

test('The loader-mounted breaker does not test the hidden carried tool as an independent collision',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  model.mechanisms.setWorkTool('breaker-loader');def.pose(model,critical);
  const {messages,report}=assessPose(model,'breaker-loader');
  assert.equal(model.mechanisms.fingerHead.visible,false);
  assert.equal(report.loaderContacts.status,'not-applicable');
  assert.deepEqual(report.scope.contactPairs,[]);
  assert(!messages.some(message=>/с приводом погрузчика|и приводов погрузчика/.test(message)));
});

test('Unsupported cylinder geometry is reported as unavailable rather than clear',()=>{
  const def=modelDefinition(1987,'baseline'),model=def.create(T);
  def.pose(model,def.initial);
  model.mechanisms.loaderHousings[0].o.geometry.parameters.radialSegments=8;
  const {messages,report}=assessPose(model,'gripper');
  assert.equal(report.loaderContacts.status,'unavailable');
  assert.equal(report.status,'unresolved');
  assert.match(messages.join(' '),/Проверка рабочего органа и приводов погрузчика недоступна/);
});
