import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {liftSurfaceFit} from '../research/lift-surfaces-fit.mjs';
import {modelDefinition} from '../variants.js';
import {photographedBoomPose} from '../scene-link.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const json=file=>JSON.parse(read('research/'+file));
test('Pitch and size gains survive independent photographs while absolute residuals remain visible',()=>{
  const actual=liftSurfaceFit();
  assert.deepEqual(actual,json('lift-surfaces-results.json'));
  const fitBands=actual['v25a-lab'].M02.ribs;
  const countByPitch=Math.round(fitBands.reduce((s,b)=>s+b.spanPx**2,0) /
    fitBands.reduce((s,b)=>s+b.spanPx*b.observedPitchPx,0));
  assert.equal(countByPitch,actual['v26a-lab'].M02.ribs[0].depictedCount);
  for(const frame of ['M02','F6']){
    const a=actual['v25a-lab'][frame], b=actual['v26a-lab'][frame];
    for(const [i,band] of b.ribs.entries()){
      assert(band.pitchErrorPx<a.ribs[i].pitchErrorPx-2);
      assert.equal(band.bandCentreSignedYPx,a.ribs[i].bandCentreSignedYPx);
    }
    assert.deepEqual(a.hanger,b.hanger);
  }
  assert.equal(actual['v26a-lab'].F9.pitchReadable,false);
  assert(actual['v26a-lab'].F6.hanger.collarCentreErrorPx>50);
  for(const [before,after,frame] of [['v37-lab','v38-lab','S04'],['v37-snow','v38-snow','S06']]){
    const a=actual[before][frame],b=actual[after][frame];
    assert(b.lengthErrorPx<a.lengthErrorPx-30);
    assert(b.endErrorPx<a.endErrorPx-20);
    assert(b.roofRiseErrorPx<a.roofRiseErrorPx);
    if(frame==='S06')assert(b.roofCentreErrorPx>a.roofCentreErrorPx+8);
  }
});

test('The 1986 relief keeps its chassis, supports and archived positions',()=>{
  const original=modelDefinition(1986,'support-frames').create(T);
  const current=modelDefinition(1986,'lift-surfaces').create(T);
  const bands=m=>m.mechanisms.boom.children.filter(o=>o.name==='Ребристый наружный элемент над поясом стрелы');
  assert.deepEqual(bands(original).map(o=>o.geometry.attributes.position.count/22),[37,37]);
  assert.deepEqual(bands(current).map(o=>o.geometry.attributes.position.count/22),[68,68]);
  const supports=m=>m.mechanisms.boom.children.filter(o=>o.name==='Основа полосы над верхним поясом')
    .map(o=>[0,1].map(t=>o.geometry.parameters.path.getPoint(t).toArray()));
  assert.deepEqual(supports(current),supports(original));
  for(const [angle,expected] of [[0,0],[15,0],[16,32],[32,32]]){
    assert.equal(photographedBoomPose(1986,'lift-surfaces',{boom:angle}).boom,expected);
  }
});

test('The field housing closes between its pins at mid-stroke and extremes; stand tools retain their original installation',()=>{
  for(const version of ['lift-surfaces','lift-surfaces-snow']){
    const def=modelDefinition(1987,version), model=def.create(T), k=model.mechanisms;
    const near=k.bucketLift.children.find(o=>o.name==='Короткий привод наклона у щеки'&&o.position.z<0);
    const far=k.bucketLift.children.find(o=>o.name===near.name&&o.position.z>0);
    const field=k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша');
    const front=k.bucketTilt.children.find(o=>o.name==='Палец передней тяги наклона'&&o.position.z<0);
    const extension=front.getObjectByName('Наружная часть пальца тяги');
    const rear=k.bucketLift.getObjectByName('Посадка корпуса на наружную опору');
    for(const tool of ['gripper','breaker-loader','breaker-arm','gripper']){
      const isField=tool==='gripper';
      assert.equal(k.setWorkTool(tool),tool);
      assert.equal(near.visible,!isField);assert.equal(far.visible,true);
      for(const o of [field,extension,rear])assert.equal(o.visible,isField);
      if(!isField)continue;
      const rod=field.getObjectByName('Открытый участок штока до пальца ковша');
      const shell=field.getObjectByName('Светлая гильза с уступом и концевой втулкой');
      const roof=field.getObjectByName('Верхняя прямоугольная крышка привода');
      const sleeveEnd=Math.max(...shell.geometry.parameters.points.map(p=>p.y));
      const pinFace=-front.geometry.parameters.height/2;
      const outerEnd=extension.position.y-extension.geometry.parameters.height/2;
      assert(Math.abs(extension.position.y+extension.geometry.parameters.height/2-pinFace)<1e-9);
      const pinStation=field.position.z-front.position.z;
      assert(pinStation>outerEnd&&pinStation<pinFace);
      for(const bucket of [-8,0,12,24,36])for(const tip of [-25,-12,0,12,25]){
        def.pose(model,{...def.initial,bucket,tip});
        k.updateLinkages();model.root.updateMatrixWorld(true);
        const endpoint=rod.localToWorld(new T.Vector3(0,.5,0));
        assert(endpoint.distanceTo(front.localToWorld(new T.Vector3(0,pinStation,0)))<1e-7);
        const start=rod.localToWorld(new T.Vector3(0,-.5,0));
        assert(start.distanceTo(field.localToWorld(new T.Vector3(sleeveEnd,0,0)))<1e-7);
        assert(rod.scale.y>.06);
        assert(roof.getWorldPosition(new T.Vector3()).y>field.getWorldPosition(new T.Vector3()).y);
      }
    }
    const clearance=json('lift-surfaces-clearance.json').versions[def.code];
    assert.equal(clearance.poses,88);
    for(const row of Object.values(clearance.relativeTilts))for(const pair of Object.values(row)){
      assert.deepEqual(pair.hits,[]);assert.deepEqual(pair.unresolved,[]);
    }
  }
});

test('Only one criterion in the original cohort changes for each release; both archives reopen',()=>{
  const report=json('lift-surfaces-release.json').models;
  for(const [year,n,sums,delta] of [[1986,57,[4009,4010],[0,0,1]],[1987,63,[4431,4432],[0,1,0]]]){
    const r=report[year];
    assert.deepEqual(modelDefinition(year,'lift-surfaces').revision.rating,{sum:r.sumAfter,scored:r.scored,total:r.positions});
    assert.deepEqual([r.sumBefore,r.sumAfter],sums);assert.equal(r.scored,n);assert.equal(r.newlyScored,0);
    assert.deepEqual(r.criteriaAfter.map((v,i)=>v-r.criteriaBefore[i]),delta);
    const bytes=read(r.glb.file);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),r.glb.sha256);
    assert.equal(r.glb.errors+r.glb.warnings,0);
  }
});
