import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {readScene,sceneURL} from '../scene-link.js';
import {rearRightCover} from '../models/mobot-ch-hv-1986-v9-cover-lab-model.js';
import {coverRadiusFractionV12} from '../models/mobot-ch-hv-1986-v12-cover-ring-lab-model.js';

test('v12 changes only six local positions, preserving cover dimensions and each head shape',()=>{
 const v11=modelDefinition(1986,'rim-tone'),v12=modelDefinition(1986,'cover-ring');
 const a=v11.create(T),b=v12.create(T);
 const sa=[],sb=[];
 a.root.traverse(o=>{if(o.isMesh)sa.push(o)});b.root.traverse(o=>{if(o.isMesh)sb.push(o)});
 assert.equal(sa.length,sb.length);
 for(const phase of [0,17,63]){
  v11.pose(a,{...v11.initial,track:phase});v12.pose(b,{...v12.initial,track:phase});
  a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
  let changes=0;
  sa.forEach((x,i)=>{
   const y=sb[i];assert.equal(x.name,y.name);
   assert.deepEqual(y.geometry.attributes.position.array,x.geometry.attributes.position.array);
   assert.deepEqual(y.geometry.index?.array,x.geometry.index?.array);
   assert.deepEqual(y.quaternion.toArray(),x.quaternion.toArray());
   assert.equal(y.material.color.getHex(),x.material.color.getHex());
   if(!x.name.startsWith('Выступ крышки заднего колеса ')){
    assert.deepEqual(y.matrixWorld.toArray(),x.matrixWorld.toArray());
    return;
   }
   assert.equal(y.parent,rearRightCover(b));
   assert.equal(y.position.y,x.position.y);
   assert(Math.abs(Math.atan2(y.position.z,y.position.x)-Math.atan2(x.position.z,x.position.x))<1e-12);
   const rr=y.parent.geometry.parameters.radiusTop;
   assert(Math.abs(Math.hypot(y.position.x,y.position.z)/rr-coverRadiusFractionV12)<1e-12);
   changes++;
  });
  assert.equal(changes,6);
 }
 const u=sceneURL('https://example.test/mobot-lab/',{year:1986,def:v12,version:'cover-ring',mode:'drive',pose:v12.initial});
 assert.equal(readScene(new URL(u).searchParams,v12,[],[]).version,'cover-ring');
 assert.equal(readScene(new URLSearchParams('version=cover-ring'),modelDefinition(1987),[],[]).version,'baseline');
});
test('Published photo comparison keeps single-view limitation and precaches its evidence',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),d=JSON.parse(read('research/cover-ring-evidence.json'));
 assert.deepEqual(d.baselineAndTrial,[.925,coverRadiusFractionV12]);
 assert.deepEqual(d.rmsBeforeAfter,[.08782,.06159]);
 assert.equal(d.sensitivity[0].improved,315);
 assert.match(d.scope,/One photo/);
 assert.match(read('variants-audit.html'),/Крышка v12 в 3D/);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
 assert.match(read('offline-worker.js'),/'research\/cover-ring-evidence.json'/);
});
