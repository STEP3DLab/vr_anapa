import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {exteriorFit} from '../research/exterior-fit.mjs';
import {modelDefinition} from '../variants.js';
import {readScene,comparisonURL} from '../scene-link.js';

const read=n=>readFileSync(new URL('../'+n,import.meta.url)),json=n=>JSON.parse(read(n));
test('Independent dimensions and absolute control errors reproduce from the released meshes',()=>{
  const result=exteriorFit();assert.deepEqual(result,json('research/exterior-results.json'));
  const models=result.models,before=models['v18-lab'],after=models['v19-lab'];
  for(const f of ['F6','M02','F9']){
    assert(after[f].traverse.residualPx<before[f].traverse.residualPx);
    assert.equal(after[f].traverse.widthPx,before[f].traverse.widthPx);
  }
  assert.equal(after.F9.mast.original.centreError,-71.67);
  for(const f of ['F6','M02']){
    assert(after[f].cap.edgeErrorPx<before[f].cap.edgeErrorPx);
    assert(after[f].eye.residualPx<before[f].eye.residualPx);
  }
  assert.deepEqual(result.capContact['v19-lab'].clashes,[]);
  for(const f of ['F6','M02']){
    assert.equal(result.eyeVisibility[1.075][f].visible,result.eyeVisibility[1][f].visible);
    assert.equal(result.eyeVisibility[1.075][f].blockedByJaw,0);
    assert(result.eyeVisibility[1.2][f].visible<5);
  }
  assert.equal(result.capContact.symmetricTrial.clashes.length,33);
  const prior=models['v31-lab'],now=models['v32-lab'];
  for(const f of ['S04','S05','S08'])assert(now[f].bladeInCheek.residualPx<prior[f].bladeInCheek.residualPx);
  assert(now.S06.bands.every((b,i)=>b.centreErrorPx>prior.S06.bands[i].centreErrorPx));
  assert(result.transverseDirections.holdout.every(v=>v.absErrorPx<1));
  assert(result.transverseDirections.bucket.absErrorPx>15);
  assert.equal(result.liftCentreTrial.adopted,false);
  assert.notEqual(...result.liftCentreTrial.rigidSpanByFrameScene);
});
test('v19 linkage endpoints stay seated throughout the jaw range',()=>{
  const m=modelDefinition(1986,'exterior').create(T);
  for(let grab=0;grab<=32;grab++){
    m.setPose({grab,boom:grab,yaw:2*grab});
    for(const l of m.v7.linkages){
      const start=l.A, joint=l.elbow.position, end=l.eye.clone().applyMatrix4(l.jaw.matrix);
      for(const [index,[a,b,bar]] of [[start,joint,l.first],[joint,end,l.second]].entries()){
        assert(Math.abs(a.distanceTo(b)-m.v7.lengths[index])<1e-8);
        assert(bar.position.distanceTo(a.clone().lerp(b,.5))<1e-8);
      }
    }
  }
});
test('Field blade probes follow the same bend as the mesh, including after tool changes',()=>{
  const d=modelDefinition(1987,'exterior'),m=d.create(T),k=m.mechanisms;
  for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
    k.setWorkTool(tool);d.pose(m,{...d.initial,bucket:24,tip:12});
    const probe=k.sourceProfile().bucketProbes,points=k.blade.geometry.attributes.position;
    for(let i=0;i<points.count;i++){
      const v=new T.Vector3().fromBufferAttribute(points,i).applyMatrix4(k.blade.matrix);
      assert(probe.some(p=>Math.hypot(v.x-p.x,v.y-p.y,v.z-p.z)<1e-5));
    }
    const pads=k.gripper.children.filter(o=>o.name==='Ступенчатый край хомута оголовка');
    assert.equal(pads.length,4);assert(pads.every(p=>p.visible===(tool==='gripper')));
  }
});
test('Release manifests, GLB metadata and deep links identify the correct two models',()=>{
  const release=json('research/exterior-release.json');
  for(const year of [1986,1987]){
    const r=release.models[year],b=read(r.glb.file),glb=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.equal(b.readUInt32LE(8),b.length);assert.equal(glb.meshes.length,r.glb.meshDefinitions);
    assert.equal(createHash('sha256').update(b).digest('hex'),r.glb.sha256);
    assert.equal(glb.scenes[0].extras.reconstruction.code,r.to+'-lab');
    assert.equal(r.newlyScored,0);
    const def=modelDefinition(year,'exterior'),params=new URL(glb.scenes[0].extras.reconstruction.sceneURL).searchParams;
    assert.equal(readScene(params,def,[],[]).version,'exterior');
    assert.equal(new URL(comparisonURL('https://example.org/', 'exterior')).searchParams.get('pair'),'exterior');
  }
});
