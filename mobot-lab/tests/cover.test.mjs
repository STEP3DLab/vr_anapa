import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {makeMobot1986V8Lab} from '../models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot1986V9Lab,rearRightCover} from '../models/mobot-ch-hv-1986-v9-cover-lab-model.js';
import {modelDefinition} from '../variants.js';
import {readScene,sceneURL} from '../scene-link.js';

const snapshot=m=>{
  const state=[];
  m.root.updateMatrixWorld(true);
  m.root.traverse(o=>{
    if(o.isMesh&&!o.name.startsWith('Выступ крышки заднего колеса'))
      state.push([o.name,o.matrixWorld.toArray(),Array.from(o.geometry.attributes.position.array)]);
  });
  return state;
};
test('V9 adds six raised details only on the photographed cover; existing geometry and transforms stay exact',()=>{
 const def=modelDefinition(1986,'cover'),before=makeMobot1986V8Lab(T),after=makeMobot1986V9Lab(T);
 const cover=rearRightCover(after),r=cover.geometry.parameters.radiusTop,h=cover.geometry.parameters.height;
 assert.equal(after.objects.length-before.objects.length,6);
 assert.equal(cover.children.length,6);
 for(const [i,head] of cover.children.entries()){
  assert.equal(head.name,'Выступ крышки заднего колеса '+(i+1));
  assert.equal(head.parent,cover);
  assert(Math.hypot(head.position.x,head.position.z)+head.geometry.parameters.radiusBottom<r);
  assert(head.position.y-head.geometry.parameters.height/2<h/2);
  assert(head.position.y+head.geometry.parameters.height/2>h/2);
 }
 for(const track of [-97,0,62]){
  const pose={...def.initial,boom:22,loader:9,track};
  def.pose(before,pose);def.pose(after,pose);
  assert.deepEqual(snapshot(after),snapshot(before));
  assert.deepEqual(after.auditPose(),before.auditPose());
 }
});
test('Cover version stays on 1986 and is present in the offline cache',()=>{
 const def=modelDefinition(1986,'cover'),other=modelDefinition(1987);
 const url=sceneURL('https://example.test/mobot-lab/',{year:1986,def,version:'cover',mode:'drive',pose:def.initial});
 assert.equal(readScene(new URL(url).searchParams,def,[],[]).version,'cover');
 assert.equal(readScene(new URLSearchParams('model=1987&version=cover'),other,[],[]).version,'baseline');
 assert.match(readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8'), /models\/mobot-ch-hv-1986-v9-cover-lab-model\.js/);
});
