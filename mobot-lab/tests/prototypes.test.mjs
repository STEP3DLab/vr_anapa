import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {machines} from '../catalog.js';
import {assess1986Pose} from '../pose-check.js';
import {makeMobot1986V8Lab} from '../models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot} from '../models/mobot-engineering-v24b-actuator-lab-model.js';
import {makeMobot as makeV25} from '../models/mobot-engineering-v25-jaw-edge-lab-model.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('1986 lab variant has a longer physical assembly in the 3D scene, with its original available separately',()=>{
 const base=machines[1986].create(T),m=makeMobot1986V8Lab(T);
 assert.equal(base.root.userData.version,'1986-v7');
 assert.equal(m.root.userData.version,'1986-v8-lab');
 assert.equal(base.v7.extension,.105);assert.equal(m.v7.extension,.135);
 const centre=model=>model.root.getObjectByName('Верхняя траверса').getWorldPosition(new T.Vector3());
 assert(Math.abs(centre(base).distanceTo(centre(m))-.03)<1e-8);
 let checked=0;
 for(const yaw of [-180,-135,-90,-45,0,45,90,135,180])
 for(const boom of [0,16,32])for(const grab of [0,16,32])
 for(const loader of [0,8,16])for(const tip of [-5,10,25]){
  m.setPose({yaw,boom,grab,loader,tip,track:0});checked++;
  assert.equal(assess1986Pose(m).report.status,'clear-in-checked-scope');
 }
 assert.equal(checked,729);
});
test('1987 lab variant makes the three existing actuator assemblies telescope inside the v23 envelope',()=>{
 const lab=makeMobot(T,'mobile'),base=machines[1987].create(T),act=m=>m.mechanisms;
 const scales=m=>[act(m).actuatorArmHousing,act(m).actuatorArmScrew,...act(m).loaderHousings.map(x=>x.o),...act(m).loaderScrews.map(x=>x.o)].map(x=>x.scale.y);
 assert.equal(base.root.userData.version,'v23-research');assert.equal(lab.root.userData.version,'v24b-actuator-lab');
 const verified=[.488,.4167885870515141,.573,.573,.49905212413866784,.49905212413866784];
 const near=(x,y)=>Math.abs(x-y)<1e-10;
 for(const tool of ['gripper','breaker-arm','breaker-loader']){
  act(base).setWorkTool(tool);act(lab).setWorkTool(tool);
  for(const arm of [-18,0,25])for(const bucket of [-8,0,16,36])for(const yaw of [-180,0,180]){
   const p={...machines[1987].initial,arm,bucket,yaw};
   act(base).setPose(p);act(lab).setPose(p);
   const a=scales(lab),b=scales(base);
   assert(a.every((x,i)=>near(x,verified[i])));
   assert(a[0]<=b[0]&&a[2]<=b[2]&&a[3]<=b[3]);
   for(const [hi,si,share] of [[0,1,.54],[2,4,.55],[3,5,.55]]){
    const pinDistance=b[si]/share;assert(a[si]<pinDistance&&a[hi]+a[si]>pinDistance);
   }
  }
 }
});
test('Prototype page keeps evidence labels, baseline and self-contained offline assets',()=>{
 const html=read('prototypes.html'),worker=read('offline-worker.js');
 assert.match(html,/Базовые v7 и v23.*не заменены/);
 assert.match(read('index.html'),/href="\.\/prototypes\.html"/);
 for(const p of ['prototypes.html','prototypes.js','models/mobot-ch-hv-1986-v8-lab-model.js','models/mobot-engineering-v24b-actuator-lab-model.js','models/mobot-engineering-v25-jaw-edge-lab-model.js'])assert(worker.includes("'"+p+"'")&&read(p).length);
});
test('The static and early viewer error states do not attribute a base view to the wrong robot',()=>{
 const html=read('prototypes.html'),script=read('prototypes.js');
 assert.match(html,/<h2 id="modelTitle">Резервные кадры двух моделей/);
 assert.match(html,/id="staticPreviews"[\s\S]*1986-overview.webp[\s\S]*1987-overview.webp/);
 assert.match(html,/id="prototypeScene"[^>]* hidden><\/div>/);
 assert.match(script,/catch\(error\)\{\s*showFallback\('/);
 const fallback=script.slice(script.indexOf('function showFallback'),script.indexOf('\ntry{'));
 assert.match(fallback,/surface.hidden=true;previews.hidden=false/);
 assert.match(fallback,/modelTitle.*def.title.*year/);
 assert.match(fallback,/for\(const id of activeControls\)\$\(id\).hidden=true/);
});

test('Prototype share state reuses the bounded parser without non-prototype state',async()=>{
 const {readScene,sceneURL}=await import('../scene-link.js');
 const def=machines[1987],pose={...def.initial,arm:22,yaw:-65,wrist:60};
 const target=sceneURL('https://example.test/mobot-lab/prototypes.html?discard=yes#old',{year:1987,def,mode:'drive',pose,tool:'breaker-arm',camera:{view:'side',direction:[0,0,-1],up:[0,1,0],zoom:1.2}});
 const url=new URL(target),decoded=readScene(url.searchParams,def,[],[]);
 assert.equal(url.pathname,'/mobot-lab/prototypes.html');
 assert.equal(url.searchParams.has('discard'),false);assert.equal(url.hash,'');
 assert.deepEqual(decoded.pose,pose);assert.equal(decoded.tool,'breaker-arm');
 assert.equal(decoded.camera.view,'side');assert.equal(decoded.camera.zoom,1.2);
 const bad=readScene(new URLSearchParams('pose=900,900,900,900,900,900,900&tool=ghost&dir=1,1,1&z=200'),def,[],[]);
 assert.equal(bad.tool,'gripper');assert.equal(bad.camera,null);assert.equal(bad.pose.yaw,180);
 assert.match(read('prototypes.html'),/id="sceneLink" type="text" readonly/);
 assert(read('offline-worker.js').includes("'scene-link.js'"));
});
test('V25 changes only visible jaw edges without adding to their local bounding envelope',()=>{
 const standard=makeMobot(T,'mobile'),trial=makeV25(T,'mobile',{jawEdgeTrial:true});
 assert.equal(trial.root.userData.version,'v25-jaw-edge-lab');
 assert.equal(trial.root.userData.jawEdgeExperiment.exactProfileKnown,false);
 const shells=model=>model.mechanisms.fingers.map(f=>f.group.children.filter(o=>o.geometry));
 const a=shells(standard),b=shells(trial);
 const look=(o)=>o.geometry.getAttribute('position');
 for(let i=0;i<2;i++){
  assert.equal(a[i].length,b[i].length);
  for(let j=0;j<a[i].length;j++){
   const x=a[i][j],y=b[i][j];
   if(y.name==='Волнистая кромка губки')assert(look(y).count>look(x).count*3);
   x.geometry.computeBoundingBox();y.geometry.computeBoundingBox();
   const A=x.geometry.boundingBox.clone().translate(x.position).expandByScalar(1e-8);
   assert(A.containsBox(y.geometry.boundingBox.clone().translate(y.position)));
  }
 }
 const blocked=new Set([...a.flat(),...b.flat()]);
 const all=m=>{const list=[];m.root.traverse(o=>{if(o.geometry&&!blocked.has(o))list.push(o)});return list;};
 const m=all(standard),n=all(trial);
 assert.equal(m.length,n.length);
 for(let i=0;i<m.length;i++){
  assert.equal(m[i].name,n[i].name);assert.deepEqual(look(m[i]).array,look(n[i]).array);
 }
 for(const tool of ['gripper','breaker-arm','breaker-loader'])
 for(const claw of [0,8,16,24])for(const wrist of [55,90,115])for(const arm of [-18,0,25]){
  const p={...machines[1987].initial,arm,wrist,claw};for(const model of [standard,trial]){
   model.mechanisms.setWorkTool(tool);machines[1987].pose(model,p);model.root.updateMatrixWorld(true)
  }
  for(let j=0;j<2;j++){
   const s=standard.mechanisms.fingers[j],t=trial.mechanisms.fingers[j];
   assert(s.group.matrixWorld.equals(t.group.matrixWorld));
   assert.equal(s.group.visible,t.group.visible);
  }
 }
});
