import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {readScene,sceneURL} from '../scene-link.js';

test('v11 preserves the entire v10 geometry and moves no parts; only 14 rims and 14 discs are recolored',()=>{
 const v10=modelDefinition(1986,'cover-only'),v11=modelDefinition(1986,'rim-tone');
 const a=v10.create(T),b=v11.create(T);
 const shot=model=>{
  model.root.updateMatrixWorld(true);const rows=[];
  model.root.traverse(o=>{if(o.isMesh) rows.push({name:o.name,world:o.matrixWorld.toArray(),geometry:o.geometry,material:o.material,color:o.material.color.getHex()})});
  return rows;
 };
 for(const motion of [{},{yaw:37,boom:58,track:0.8}]){
  v10.pose(a,{...v10.initial,...motion});v11.pose(b,{...v11.initial,...motion});
  const sa=shot(a),sb=shot(b);assert.equal(sa.length,sb.length);
  let rims=0,faces=0;
  sa.forEach(({name,world,geometry,material,color},i)=>{
    const ob=sb[i];assert.equal(ob.name,name);assert.deepEqual(ob.world,world);
    assert.deepEqual(ob.geometry.index?.array,geometry.index?.array);
    for(const attr of Object.keys(geometry.attributes))assert.deepEqual(ob.geometry.attributes[attr].array,geometry.attributes[attr].array);
    if(ob.color===color)return;
    assert.equal(material.roughness,ob.material.roughness);assert.equal(material.metalness,ob.material.metalness);
    if(name==='Светлая закраина нижнего катка'){assert.equal(ob.color,0xb9b5aa);rims++}
    else if(name==='Лицевой диск'){assert.equal(ob.color,0x424242);faces++}
    else assert.fail(name);
  });
  assert.equal(rims,14);assert.equal(faces,14);
 }
 const u=sceneURL('https://example.com/mobot-lab/',{year:1986,def:v11,version:'rim-tone',mode:'drive',pose:v11.initial});
 assert.equal(readScene(new URL(u).searchParams,v11,[],[]).version,'rim-tone');
 assert.equal(readScene(new URLSearchParams('version=rim-tone'),modelDefinition(1987),[],[]).version,'baseline');
});
test('Published contrast evidence preserves the held-out check and does not silently change photo scale',()=>{
 const e=JSON.parse(readFileSync(new URL('../research/rim-tone-evidence.json',import.meta.url),'utf8'));
 assert.deepEqual(e.views.fig6.means,[.1621,.125]);
 assert.deepEqual(e.views.fig9.means,[.3803,.3018]);
 assert.equal(e.views.fig6.shiftCasesBetter,7);assert.equal(e.views.fig9.shiftCasesBetter,9);
});

test('Offline worker is valid JavaScript and it precaches the complete v11 evidence set',()=>{
 const source=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new Function(source));
 for(const file of ['rim-tone-evidence.json','rim-tone-compare.webp','rim-tone-render.mjs','rim-tone-study.py'])
  assert(source.includes("'research/"+file+"'"),file);
});
