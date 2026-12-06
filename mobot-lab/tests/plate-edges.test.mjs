import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {plateEdgesFit} from '../research/plate-edges-fit.mjs';
import {modelDefinition} from '../variants.js';
import {readScene} from '../scene-link.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
test('Edge measurements retain both local improvements and worse body-registered controls',()=>{
  const fit=plateEdgesFit();
  assert.deepEqual(fit,JSON.parse(read('research/plate-edges-results.json')));
  const models=fit.models,old=models['v19-lab'],now=models['v20-lab'];
  for(const f of ['F6','M02']){
    assert(now[f].plane.shoulderToEdgePx<old[f].plane.shoulderToEdgePx);
    assert.deepEqual(now[f].chassisCornersPx,old[f].chassisCornersPx);
  }
  assert(now.M02.chassis.shoulderToEdgePx>old.M02.chassis.shoulderToEdgePx);
  assert(now.F6.chassis.stripToEdgePx>old.F6.chassis.stripToEdgePx);
  for(const f of ['S04','S05','S06']){
    const before=models['v32-lab'][f],after=models['v33-lab'][f];
    assert(before.plane.end.errorPx>after.plane.end.errorPx);
    assert.deepEqual(before.plane.upperPin,after.plane.upperPin);
    assert.deepEqual(before.plane.start,after.plane.start);
  }
  assert.equal(fit.loaderTranslation.adopted,false);
  assert(fit.loaderTranslation.frames.M02.trial.centreErrorPx>fit.loaderTranslation.frames.M02.original.centreErrorPx);
  assert.equal(fit.clocking.adopted,false);
  assert(fit.clocking.S06.trial.cornersRmsPx>fit.clocking.S06.original.cornersRmsPx);
  for(const [version,count] of [['v20-lab',31],['v33-lab',25]]){
    assert.deepEqual(fit.contacts[version],{count,hits:[],unresolved:[]});
  }
});
test('Both downloadable edge reconstructions reopen the dated scene and reconcile by criterion',()=>{
  const release=JSON.parse(read('research/plate-edges-release.json'));
  for(const year of [1986,1987]){
    const entry=release.models[year],data=read(entry.glb.file);
    const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    assert.equal(data.length,data.readUInt32LE(8));
    assert.equal(createHash('sha256').update(data).digest('hex'),entry.glb.sha256);
    const meta=gltf.scenes[0].extras.reconstruction,scene=new URL(meta.sceneURL);
    assert.equal(meta.code,entry.to+'-lab');
    assert.equal(readScene(scene.searchParams,modelDefinition(year,'plate-edges'),[],[]).version,'plate-edges');
    assert.equal(meta.physicalScaleKnown,false);
    assert.equal(entry.criteriaAfter.reduce((sum,x)=>sum+x),entry.sumAfter);
    assert.equal(entry.criteriaBefore.reduce((sum,x)=>sum+x),entry.sumBefore);
    assert.equal(entry.positions-entry.scored,entry.unscored.length);
    assert.equal(entry.similarityPercentAfter,+(entry.sumAfter/entry.scored).toFixed(2));
    assert.equal(entry.coveragePercent,+(100*entry.scored/entry.positions).toFixed(2));
  }
});
