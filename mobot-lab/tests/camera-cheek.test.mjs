import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';
import {readScene,sceneURL} from '../scene-link.js';
import {cameraCheekOutline} from '../models/mobot-ch-hv-1986-v13-camera-cheek-lab-model.js';

test('Only the visible camera cheek changes and the 15 selected boom poses stay clear',()=>{
 const v12=modelDefinition(1986,'cover-ring'),v13=modelDefinition(1986,'camera-cheek');
 const a=v12.create(T),b=v13.create(T);
 assert.equal(a.objects.length,b.objects.length);
 const cheek=b.root.getObjectByName('Наружная щека опоры, контур по рис. 3');
 const shell=b.root.getObjectByName('Профилированный корпус верхней камеры');
 for(const motion of [{},{yaw:73,boom:25,grab:10}]){
  v12.pose(a,{...v12.initial,...motion});v13.pose(b,{...v13.initial,...motion});
  a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
  let changes=0;
  a.objects.forEach((old,i)=>{
   const next=b.objects[i];
   if(next===cheek){assert.equal(old.name,'Щека опоры корпуса, схема C');assert(old.position.z>0);changes++;return;}
   assert.equal(old.name,next.name);
   assert.deepEqual(old.matrixWorld.toArray(),next.matrixWorld.toArray());
   assert.deepEqual(old.geometry.attributes.position.array,next.geometry.attributes.position.array);
  });
  assert.equal(changes,1);
 }
 for(const yaw of [-180,-90,0,90,180])for(const boom of [0,16,32]){
  v13.pose(b,{...v13.initial,yaw,boom});b.root.updateMatrixWorld(true);
  const results=inspectGroupPairs([{id:'boom',a:cheek,b:b.mechanisms.boom},{id:'shell',a:cheek,b:shell}]);
  assert.deepEqual(results.map(r=>r.status),['clear-in-checked-scope','confirmed']);
 }
 const url=sceneURL('https://example.test/mobot-lab/',{year:1986,def:v13,version:'camera-cheek',mode:'drive',pose:v13.initial});
 assert.equal(readScene(new URL(url).searchParams,v13,[],[]).version,'camera-cheek');
 assert.equal(readScene(new URLSearchParams('version=camera-cheek'),modelDefinition(1987),[],[]).version,'baseline');
});
test('The cheek outline and single-view holdout are retained with the offline evidence',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
 const e=JSON.parse(read('research/camera-cheek-evidence.json'));
 assert.deepEqual(e.polygonLocal,cameraCheekOutline);
 assert.equal(e.holdoutMarks.length,4);
 assert.deepEqual(e.meanErrorPx,[11.74,1.46]);
 assert.match(e.scope,/one photograph/i);
 assert.match(read('variants-audit.html'),/Камера, ось, дальняя сторона/);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
 assert.match(read('offline-worker.js'),/'research\/camera-cheek-evidence.json'/);
});
