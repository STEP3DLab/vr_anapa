import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {rearRightCover} from '../models/mobot-ch-hv-1986-v9-cover-lab-model.js';
import {sceneURL,readScene} from '../scene-link.js';
const added=o=>o.name.startsWith('Выступ крышки заднего колеса');
function meshes(m,onlyNew=false){
 const r=[];m.root.updateMatrixWorld(true);
 m.root.traverse(o=>{
  if(!o.isMesh||added(o)!==onlyNew)return;
  const g=o.geometry,attributes={...g.attributes};
  if(g.index)attributes.index=g.index;
  const signatures=Object.fromEntries(Object.entries(attributes).map(([k,a])=>[k,createHash('sha256').update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)).digest('hex')]));
  if(o.isInstancedMesh)signatures.instances=createHash('sha256').update(Buffer.from(o.instanceMatrix.array.buffer)).digest('hex');
  r.push([o.name,o.visible,signatures,o.matrixWorld.toArray(),o.material.color?.getHex()]);
 });
 return r;
}
test('v10 uses the unchanged v7 suspension and geometry, with exactly the six v9 right-cover accents',()=>{
 const base=modelDefinition(1986,'baseline'),v10=modelDefinition(1986,'cover-only'),v9=modelDefinition(1986,'cover');
 const a=base.create(T),b=v10.create(T),old=v9.create(T);
 assert.equal(a.v7.extension,.105);assert.equal(b.v7.extension,.105);assert.equal(old.v7.extension,.135);
 assert.equal(b.objects.length-a.objects.length,6);
 const cap=rearRightCover(b);assert.equal(cap.children.filter(added).length,6);
 assert.equal(meshes(b,true).length,6);
 old.root.updateMatrixWorld(true);
 const donor=rearRightCover(old);
 assert.deepEqual(cap.children.map(x=>[x.name,x.matrix.toArray(),x.geometry.parameters]),donor.children.map(x=>[x.name,x.matrix.toArray(),x.geometry.parameters]));
 for(const values of [{},{boom:22,loader:9,track:-97},{boom:7,loader:20,track:62},{yaw:-45,boom:32},{yaw:81,grab:0},{yaw:9,grab:60,loader:11}]){
   const pose={...base.initial,...values};base.pose(a,pose);v10.pose(b,pose);v9.pose(old,pose);
   assert.deepEqual(meshes(b),meshes(a));assert.deepEqual(meshes(b,true),meshes(old,true));
   assert.deepEqual(b.auditPose(),a.auditPose());
 }
});
test('v10 is requested explicitly, serializes its URL and cannot replace either default',()=>{
 const def=modelDefinition(1986,'cover-only');
 const u=sceneURL('https://example.test/mobot-lab/',{year:1986,def,version:'cover-only',mode:'drive',pose:def.initial});
 assert.equal(readScene(new URL(u).searchParams,def,[],[]).version,'cover-only');
 assert.equal(readScene(new URLSearchParams('model=1987&version=cover-only'),modelDefinition(1987),[],[]).version,'baseline');
 assert.equal(modelDefinition(1986).code,'v7');assert.equal(modelDefinition(1987).code,'v23');
});
