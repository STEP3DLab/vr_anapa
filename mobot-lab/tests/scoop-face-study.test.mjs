import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {createScoopFaceStudy,cheekTrace} from '../models/scoop-face-study.js';
globalThis.document??={createElement:()=>({getContext:()=>null})};

test('dispatch photo detailing stays on the existing near cheek and preserves original data',()=>{
  const model=modelDefinition(1987,'lift-surfaces').create(T), k=model.mechanisms;
  const original=[...k.scoopShell.children], vertices=original.map(o=>o.geometry?.attributes.position.array.slice());
  const probes=JSON.stringify(k.sourceProfile().bucketProbes);
  const study=createScoopFaceStudy(T,model);
  assert.equal(study.layer.children.filter(m=>m.geometry.type==='CircleGeometry').length,cheekTrace.dots.length);
  assert.equal(study.layer.children.filter(m=>m.name.startsWith('Видимая')).length,cheekTrace.upper.length+cheekTrace.lower.length-2);
  assert.equal(study.layer.parent,k.scoopShell);
  const before=study.cheek.material;
  assert.equal(study.layer.visible,false);
  study.set(true);
  assert.equal(study.layer.visible,true);assert.notEqual(study.cheek.material,before);
  for(const [i,o] of original.entries())assert.deepEqual(o.geometry?.attributes.position.array,vertices[i]);
  assert.equal(JSON.stringify(k.sourceProfile().bucketProbes),probes);
  study.set(false);assert.equal(study.cheek.material,before);
});
