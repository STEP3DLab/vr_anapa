import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {cameraStudy} from '../models/ktp63-study.js';
import {boomTravel} from '../models/boom-continuity.js';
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

test('historical 1986 and 1987-only camera mode are untouched',()=>{
  for(const [year,trial,connected] of [[1986,false,false],[1987,true,true]]){
    const view=cameraStudy(T,year,trial,connected);
    assert.equal(view.boomJoint,null);
    assert.equal(view.model.root.userData.boomContinuity,undefined);
  }
});
