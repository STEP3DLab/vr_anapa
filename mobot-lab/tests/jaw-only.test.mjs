import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {sceneURL,readScene} from '../scene-link.js';
import {assessPose} from '../pose-check.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
const sha=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
function audit(m){
 const r=[];m.root.updateMatrixWorld(true);
 m.root.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,attributes={...g.attributes};
  if(g.index)attributes.index=g.index;
  const sig=Object.fromEntries(Object.entries(attributes).map(([k,a])=>[k,sha(a.array)]));
  if(o.isInstancedMesh)sig.instances=sha(o.instanceMatrix.array);
  r.push({name:o.name,parent:o.parent.name,visible:o.visible,sig,world:o.matrixWorld.toArray(),color:o.material.color?.getHex()});
 });
 return r;
}
test('v27 changes exactly four edge plates and two adjoining strips; rest and actuators are v23',()=>{
 const base=modelDefinition(1987,'baseline'),next=modelDefinition(1987,'jaw-only'),source=modelDefinition(1987,'jaw');
 const a=base.create(T),b=next.create(T),c=source.create(T);
 assert.equal(b.root.userData.actuatorExperiment,undefined);assert.equal(c.root.userData.actuatorExperiment.fixedHousingAndRodLengths,true);
 for(const tool of ['gripper','breaker-arm','breaker-loader']){
  for(const [wrist,bucket] of [[15,0],[115,36]]){
   for(const [def,m] of [[base,a],[next,b],[source,c]]){
    m.mechanisms.setWorkTool(tool);def.pose(m,{...def.initial,yaw:25,arm:25,claw:24,wrist,bucket});
   }
   const aa=audit(a),bb=audit(b),cc=audit(c);assert.equal(aa.length,bb.length);
   const delta=bb.map((row,i)=>JSON.stringify(row)!==JSON.stringify(aa[i])?i:-1).filter(i=>i>=0);
   assert.equal(delta.length,6);
   assert.equal(delta.filter(i=>bb[i].name==='Волнистая кромка губки').length,4);
   for(const i of delta){assert.match(bb[i].parent,/^Широкая губка/);assert.deepEqual(bb[i],cc[i]);}
  }
 }
 const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};
 for(const [def,m] of [[base,a],[next,b]]){
  m.mechanisms.setWorkTool('gripper');
  def.pose(m,critical);
  assert.equal(assessPose(m,'gripper').report.loaderContacts.status,'confirmed');
 }
});
test('v27 round-trips correctly and is not a default',()=>{
 const def=modelDefinition(1987,'jaw-only');
 const u=sceneURL('https://example.test/mobot-lab/',{year:1987,def,version:'jaw-only',mode:'drive',pose:def.initial,tool:'gripper'});
 assert.equal(readScene(new URL(u).searchParams,def,[],[]).version,'jaw-only');
 assert.equal(readScene(new URLSearchParams('model=1986&version=jaw-only'),modelDefinition(1986),[],[]).version,'baseline');
 assert.equal(modelDefinition(1987).code,'v23');
});
test('v27 evidence matches the stored comparison with same collision settings',()=>{
 const file=p=>new URL('../research/'+p,import.meta.url);
 const d=JSON.parse(execFileSync(process.execPath,[fileURLToPath(file('jaw-only-evidence.mjs'))],{encoding:'utf8'}));
 assert.deepEqual(d,JSON.parse(readFileSync(file('jaw-only-evidence.json'),'utf8')));
 assert.deepEqual(d.versions.v25.paths,d.versions.v27.paths);
 assert.equal(d.versions.v27.criticalLoader.status,'confirmed');
});
