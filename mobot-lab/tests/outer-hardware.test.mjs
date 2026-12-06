import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {craneFrames} from '../models/motion-study.js';
import {outerHardware} from '../research/outer-hardware-fit.mjs';

const bytes=file=>readFileSync(new URL('../'+file,import.meta.url));
const read=name=>JSON.parse(bytes('research/outer-hardware-'+name+'.json'));
test('Identifiable exterior details retain separate size, position and independent controls',()=>{
  const metrics=outerHardware();
  assert.deepEqual(metrics,read('results'));
  const crane=metrics['v27a-lab'].F6;
  assert(Math.abs(crane.bodyLengthPx-crane.observedBodyLengthPx)<5);
  assert(crane.top.errorPx>20 && crane.cuff.errorPx>15);
  for(const frame of ['S04','P014']){
    const old=metrics['v38-lab'][frame],current=metrics['v39-lab'][frame];
    assert(current.widthErrorPx<old.widthErrorPx);
    assert.deepEqual(current.intervals.map(v=>v.signedYPx),old.intervals.map(v=>v.signedYPx));
    assert.equal(current.projectedPitchPx,old.projectedPitchPx);
  }
  const photo=read('pixels'),marks=read('marks');
  for(const frame of ['S04','P014'])assert.deepEqual(photo[frame].halfContrastChordsPx,marks.ends[frame].bands);
  assert.equal(photo.P016.tipChecks.length,6);
  for(const tip of photo.P016.tipChecks)assert(Math.min(...tip.localProjectionBelowShoeEdgePx)>.8);
});
test('The mast casing appears on the low-boom frames and follows the fixed mast',()=>{
  const def=modelDefinition(1986,'outer-hardware'),model=def.create(T),group=model.root.getObjectByName('Наружный ступенчатый корпус за стойкой');
  assert.equal(group.parent,model.sections['Высокая решётчатая стойка']);
  for(const frame of ['M02','F9','F6','F9','M02']){
    def.pose(model,craneFrames[frame].pose);assert.equal(group.visible,frame!=='F9');
  }
  const clearance=read('clearance').crane;
  assert.deepEqual(clearance.map(p=>p.boom),Array.from({length:33},(_,i)=>i));
  assert(clearance.every(p=>p.surfaceHits===0&&p.unresolved===0));
});
test('Rounded ends follow the actual shoes through every phase and tool change',()=>{
  const def=modelDefinition(1987,'outer-hardware'),model=def.create(T),k=model.mechanisms;
  const end=model.parts.tracks.getObjectByName('Закруглённые наружные торцы поперечных рёбер');
  const rib=end.parent.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry');
  assert.equal(end.instanceMatrix,rib.instanceMatrix);
  assert(end.parent.position.z<0);
  const before=new T.Matrix4(),after=new T.Matrix4();
  for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
    k.setWorkTool(tool);assert.equal(end.visible,tool==='gripper');
    rib.geometry.computeBoundingBox();
    assert(Math.abs(rib.geometry.boundingBox.min.z-(end.visible?-.143:-.155))<1e-6);
    k.setTrackPhase(0);end.getMatrixAt(0,before);
    for(const f of [-.81,-.031,.17,.64]){k.setTrackPhase(f);end.getMatrixAt(0,after);assert(!before.equals(after));}
  }
  const winter=modelDefinition(1987,'lift-surfaces-snow').create(T);
  assert.equal(winter.root.getObjectByName(end.name),undefined);
  assert(read('clearance').belt.every(v=>v.minAboveDatum>=0 && v.minTransverseGapToNearCarrier>0));
});
test('P031 camera improvements on held chassis features do not certify movement of the bucket',()=>{
  const runs=read('winter');
  for(const {wheelOnly:a,fixedReferences:b} of Object.values(runs)){
    assert(b.heldEmblemErrorPx<a.heldEmblemErrorPx);
    assert(Math.abs(b.heldOuterEdgeSignedYPx)<Math.abs(a.heldOuterEdgeSignedYPx));
    const p=b.independentPose.trial.marks;
    assert(p.nearLip.errorPx>120 && p.farLip.errorPx>160);
  }
  const {wheelOnly,fixedReferences}=runs.focal1500;
  assert(fixedReferences.independentPose.trial.marks.nearLip.errorPx>wheelOnly.independentPose.trial.marks.nearLip.errorPx);
});
test('Rated versions, fixed-cohort changes and downloadable snapshots agree',()=>{
  const release=read('release');
  for(const [year,total,scored,points,delta] of [[1986,61,57,4010,0],[1987,66,63,4433,1]]){
    const row=release.models[year];
    assert.deepEqual(modelDefinition(year,'outer-hardware').revision.rating,{sum:points,scored,total});
    assert.deepEqual(row.criteriaAfter.map((v,i)=>v-row.criteriaBefore[i]),[0,0,delta]);
    assert.equal(row.newlyScored,0);assert.equal(row.sumAfter,points);
    const glb=bytes(row.glb.file);assert.equal(row.glb.bytes,glb.length);
    assert.equal(createHash('sha256').update(glb).digest('hex'),row.glb.sha256);
    assert.equal(row.glb.errors+row.glb.warnings,0);
  }
});
