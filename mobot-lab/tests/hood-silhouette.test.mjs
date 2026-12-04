import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {assess1986Pose} from '../pose-check.js';
import {hoodAffectedNames,hoodCrownX,hoodFrontFactor} from '../models/mobot-ch-hv-1986-v14-hood-silhouette-lab-model.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('v14 changes only five hood meshes, shortening the front half without moving chassis',()=>{
 const v13=modelDefinition(1986,'camera-cheek'),v14=modelDefinition(1986,'hood-silhouette');
 const a=v13.create(T),b=v14.create(T);a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true);
 assert.equal(a.objects.length,b.objects.length);
 let changes=0;
 a.objects.forEach((x,i)=>{
  const y=b.objects[i];assert.equal(x.name,y.name);assert.deepEqual(x.matrixWorld.toArray(),y.matrixWorld.toArray());
  const u=x.geometry.attributes.position,v=y.geometry.attributes.position;
  if(!hoodAffectedNames.includes(x.name)){assert.deepEqual(u.array,v.array);return;}
  changes++;
  for(let j=0;j<u.count;j++){
   const old=new T.Vector3().fromBufferAttribute(u,j).applyMatrix4(x.matrix);
   const now=new T.Vector3().fromBufferAttribute(v,j).applyMatrix4(y.matrix);
   const exp=old.x>hoodCrownX?hoodCrownX+(old.x-hoodCrownX)*hoodFrontFactor:old.x;
   assert(Math.abs(now.x-exp)<1e-6);assert(Math.abs(now.y-old.y)<1e-6);assert(Math.abs(now.z-old.z)<1e-6);
  }
 });
 assert.equal(changes,5);
 const sa=new T.Box3().setFromObject(a.root.getObjectByName('Арочный кожух'),true).getSize(new T.Vector3());
 const sb=new T.Box3().setFromObject(b.root.getObjectByName('Арочный кожух'),true).getSize(new T.Vector3());
 assert(sb.x<.75*sa.x);assert.equal(sb.y,sa.y);assert.equal(sb.z,sa.z);
 for(const yaw of [-180,-90,0,90,180])for(const boom of [0,16,32])for(const grab of [0,16,32]){
  v14.pose(b,{...v14.initial,yaw,boom,grab});assert.equal(assess1986Pose(b).report.status,'clear-in-checked-scope');
 }
});
test('Hood selection is made from fig6 only, both views improve with fixed cameras',()=>{
 const e=JSON.parse(read('research/hood-silhouette-evidence.json'));
 assert.equal(e.frontFactor,hoodFrontFactor);
 assert.equal(e.fit,'fig6');assert.equal(e.holdout,'fig9');
 assert.deepEqual(e.views.fig6.rmsPx,[30.08,5.63]);
 assert.deepEqual(e.views.fig9.rmsPx,[43.69,30.61]);
 assert(Object.values(e.views).every(v=>v.gainPxWithCommonMarkShift8[0]>0));
 assert.match(read('variants-audit.html'),/Второй снимок в подборе не участвовал/);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
});
