import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {readScene} from '../scene-link.js';
import {cyclesFor} from '../cycles.js';
import {photoDetailsFit} from '../research/photo-details-fit.mjs';

const file=name=>readFileSync(new URL('../'+name,import.meta.url));
test('Registered rib spacing, rib centre and cheek position reproduce on independent exposures',()=>{
  const measurements=photoDetailsFit();
  assert.deepEqual(measurements,JSON.parse(file('research/photo-details-results.json')));
  for(const frame of ['F6','F9','M02']){
    const before=measurements['v20-lab'][frame],after=measurements['v22-lab'][frame];
    assert(after.spanErrorPx<before.spanErrorPx);
    assert(after.centreErrorPx>before.centreErrorPx);
  }
  for(const frame of ['S04','S05','S06']){
    const before=measurements['v33-lab'][frame],after=measurements['v34-lab'][frame];
    assert(after.plane.start.errorPx<before.plane.start.errorPx);
    assert.deepEqual(after.plane.end,before.plane.end);
    if(after.chassis)assert(after.chassis.start.errorPx<before.chassis.start.errorPx);
  }
  assert(!measurements['v33-lab'].S04.crown.visible);
  assert(measurements['v34-lab'].S04.crown.visible);
  assert(measurements['v34-lab'].S05.crown.points.arcLeft.roofErrorPx>25);
  for(const c of cyclesFor(1986,'gripper','photo-details'))
    assert(c.stages.every(stage=>stage.to.boom===c.start.boom));
});
test('Hood marks and jaw bevel follow the selected historical finish and tool',()=>{
  for(const [id,visibleSigns] of [['photo-details',0],['snow-details',2]]){
    const d=modelDefinition(1987,id),m=d.create(T),k=m.mechanisms;
    const marks=m.parts.body.children.filter(o=>o.name==='Светлый знак на торце кожуха');
    const decal=m.root.getObjectByName('Светлый знак с лучом на верхней крышке');
    const plate=k.fingers[0].group.children.find(o=>o.name==='Волнистая кромка губки');
    const geometry=plate.geometry;
    for(const tool of ['breaker-arm','breaker-loader','gripper']){
      k.setWorkTool(tool);
      assert.equal(decal.visible,tool==='gripper');
      assert.equal(marks.filter(o=>o.visible).length,tool==='gripper'?visibleSigns:4);
      assert.equal(plate.geometry===geometry,tool==='gripper');
    }
    assert.equal(readScene(new URLSearchParams({model:'1987',version:id}),d,[],[]).version,id);
  }
});
test('Both GLBs and fixed-cohort score totals match the release',()=>{
  const r=JSON.parse(file('research/photo-details-release.json'));
  for(const [year,scored,positions,total] of [[1986,57,61,4005],[1987,63,66,4428]]){
    const v=r.models[year],bytes=file(v.glb.file);
    assert.deepEqual([v.scored,v.positions,v.sumAfter,v.newlyScored],[scored,positions,total,0]);
    assert.equal(v.criteriaAfter.reduce((a,b)=>a+b),total);
    assert.equal(v.glb.sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(doc.scenes[0].extras.reconstruction.code,v.to+'-lab');
  }
});
