import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {modelDefinition} from '../variants.js';
import * as T from '../engine/three.module.min.js';
import {outerFacesFit} from '../research/outer-faces-fit.mjs';

test('The cap width and pin radius improve in the control exposures, with the signed tradeoffs retained',()=>{
  const results=outerFacesFit();
  assert.deepEqual(results,JSON.parse(readFileSync(new URL('../research/outer-faces-results.json',import.meta.url))));
  for(const frame of ['F6','M02']) {
    const a=results['v23a-lab'][frame], b=results['v24-lab'][frame];
    assert(b.widthErrorPx<a.widthErrorPx);assert.equal(b.centreErrorPx,a.centreErrorPx);
  }
  for(const frame of ['S04','S06']) {
    const a=results['v35-lab'][frame], b=results['v36-lab'][frame];
    assert(b.radiusErrorPx<a.radiusErrorPx);assert.equal(b.centreErrorPx,a.centreErrorPx);
  }
  assert(results['v36-lab'].S06.absoluteBottomErrorPx>results['v35-lab'].S06.absoluteBottomErrorPx);
  assert(results['v24-lab'].F6.heightErrorPx>results['v23a-lab'].F6.heightErrorPx);
});
test('The tilt pin seat stays fixed and snow finishes belong to the photographed running gear only',()=>{
  const models=['outer-faces','faces-snow'].map(id=>modelDefinition(1987,id).create(T));
  for(const [i,m] of models.entries()) {
    const k=m.mechanisms,pins=k.bucketLift.children.filter(o=>o.isMesh&&o.position.x===k.bucketTilt.position.x&&Math.abs(o.position.z)>.82);
    const caps=m.root.getObjectsByProperty('name','Выпуклая крышка опорного катка');
    assert.equal(pins.length,2);assert.equal(caps.length,14);
    for(const mode of ['gripper','breaker-arm','breaker-loader','gripper']) {
      k.setWorkTool(mode);
      for(const pin of pins){assert.equal(pin.geometry.type,mode==='gripper'&&pin.position.z<0?'LatheGeometry':'CylinderGeometry');assert.equal(pin.position.x,k.bucketTilt.position.x);assert.equal(pin.position.y,k.bucketTilt.position.y)}
      assert.equal(new Set(caps.map(o=>o.material)).size,i&&mode==='gripper'?2:1);
    }
  }
});
