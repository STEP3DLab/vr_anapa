import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {cameraStudy} from '../models/ktp63-study.js';
import {boomTravel} from '../models/boom-continuity.js';
import {modelDefinition} from '../variants.js';
import {photographedBoomPose,resolveSceneVersion} from '../scene-link.js';
import {createMechanicalGuard,limitManualJoint} from '../motion-guard.js';
import {createOperatorState} from '../operator-controls.js';
import {inspectGroupPairs} from '../engine/contact.js';
globalThis.document??={createElement:()=>({getContext:()=>null})};
const world=n=>n.getWorldPosition(new T.Vector3());

test('1986 exhibit lift: closed endpoints, rigid parts, telescopic engagement and frame clearance',()=>{
  const current=cameraStudy(T,1986,true,true);
  const {model,boomJoint:j}=current;
  const fixed=j.fixed;
  const selected=fixed.flatMap(b=>[...j.truss,j.guide,j.crank].map(a=>({id:a.name+'/'+b.name,a,b})));
  selected.push(...[j.guide,j.crank].map(a=>({id:a.name+'/camera',a,b:current.stations[0]})));
  const stationary=world(j.lower);
  const cam=current.stations[0].matrixWorld.clone();
  let last=Infinity;
  for(let tick=0;tick<=boomTravel*4;tick++){
    const boom=tick/4;
    model.setPose({boom});
    const length=j.rodEye.position.y;
    assert.ok(length<last);
    last=length;
    assert.ok(world(j.cap).distanceTo(world(j.upper))<1e-9);
    assert.ok(world(j.rodEye).distanceTo(world(j.lower))<1e-9);
    assert.ok(world(j.lower).distanceTo(stationary)<1e-9);
    assert.ok(length>j.shellLength+.04 && length-j.rodLength<j.shellLength-.02);
    assert.ok(length-j.rodLength>.031 && j.rod.scale.y===1);
    assert.ok(j.guide.visible && j.crank.visible);
    assert.ok(current.stations[0].matrixWorld.equals(cam));
    const anomalies=inspectGroupPairs(selected).filter(r=>r.hits.length||r.unresolved.length);
    assert.deepEqual(anomalies.map(r=>r.id),[],`boom = ${boom}`);
  }
  // Whole deck rotates without breaking either hinge.
  model.setPose({yaw:55,boom:9});
  assert.ok(world(j.cap).distanceTo(world(j.upper))<1e-9);
  assert.ok(world(j.rodEye).distanceTo(world(j.lower))<1e-9);
});

test('Main movable model preserves intermediate angles and moves the actual grapple',()=>{
  const def=modelDefinition(1986,'boom-demo'),model=def.create(T),j=model.mechanisms.boomJoint;
  assert(j);assert.equal(model.root.userData.historicalDriveVerified,false);
  assert.equal(resolveSceneVersion(new URLSearchParams('version=boom-demo'),1986),'boom-demo');
  assert.equal(photographedBoomPose(1986,'boom-demo',{boom:14}).boom,14);
  assert.equal(photographedBoomPose(1986,'archive-audit',{boom:14}).boom,0);
  def.pose(model,def.initial);const low=world(model.mechanisms.grab);
  const guard=createMechanicalGuard(model,1986,'gripper',model.groundY??def.ground);
  const result=limitManualJoint(def,model,guard,def.initial,'boom',16);
  assert(result.value>0,'manual movement must not be completely blocked: '+result.reason);
  assert(world(model.mechanisms.grab).distanceTo(low)>.001);
  for(const boom of [0,8,16,24,32]){
    def.pose(model,{...def.initial,boom});assert.ok(world(j.cap).distanceTo(world(j.upper))<1e-9);
    assert.ok(world(j.rodEye).distanceTo(world(j.lower))<1e-9);
  }
  const operator=createOperatorState(1986);assert.equal(operator.state.definition.revision.id,'boom-demo');
  assert(operator.state.joints.some(([key])=>key==='boom'));
});

test('historical 1986 and 1987-only camera mode are untouched',()=>{
  for(const [year,trial,connected] of [[1986,false,false],[1987,true,true]]){
    const view=cameraStudy(T,year,trial,connected);
    assert.equal(view.boomJoint,null);
    assert.equal(view.model.root.userData.boomContinuity,undefined);
  }
});
