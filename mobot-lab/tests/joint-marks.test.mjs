import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {measureJoints} from '../research/joint-marks-fit.mjs';

const bytes=f=>readFileSync(new URL('../'+f,import.meta.url));
const read=n=>JSON.parse(bytes('research/joint-marks-'+n+'.json'));

test('Independent positions and local proportions are measured separately on both machines',()=>{
  const q=measureJoints();
  assert.deepEqual(q,read('results'));
  assert.equal(q['v27a-lab'].F6.present,false);
  const strap=q['v28a-lab'].F6;
  assert(strap.spanErrorPx<2 && strap.end.errorPx>10 && strap.overlap.errorPx>16);
  assert.equal(q['v28a-lab'].F9.shown,false);
  for(const frame of ['S04','P014']){
    const a=q['v39-lab'][frame],b=q['v40-lab'][frame];
    assert(b.relativeRmsPx<1 && a.relativeRmsPx>5);
    assert.deepEqual(b.centrePx,a.centrePx);
  }
  assert(q.upperStayTrial.errorPx>35);
  assert(q.capCentreTrial.errorPx>q['v40-lab'].P014.centreErrorPx);
  const c=read('clearance');
  assert(c.crane.length===33 && c.crane.every(p=>!p.hits&&!p.unresolved&&p.shown===(p.boom===0)));
  assert(c.connections.every(p=>p.status==='confirmed'));
});

test('The seated near heads keep their measured face, opposite side and stand setups',()=>{
  const a=modelDefinition(1987,'outer-hardware').create(T),b=modelDefinition(1987,'joint-marks').create(T);
  const get=m=>m.mechanisms.bucketLift.children.filter(o=>o.name==='Светлая отметка вокруг пальца рычага');
  const boss=b.mechanisms.bucketLift.children.find(o=>o.name==='Круглая накладка бокового рычага'&&o.position.z<0);
  for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
    b.mechanisms.setWorkTool(tool);a.mechanisms.setWorkTool(tool);
    const before=get(a),after=get(b);
    assert.equal(after.length,12);
    for(const [i,part] of after.entries()){
      const old=before[i];
      if(tool!=='gripper'||part.position.z>0){
        assert.deepEqual(part.position.toArray(),old.position.toArray());
        assert.equal(part.scale.y,old.scale.y);
        continue;
      }
      const height=part.geometry.parameters.height*part.scale.y;
      const cap=boss.position.z-boss.geometry.parameters.height/2;
      assert(Math.abs(part.position.z+height/2-cap)<1e-9);
      assert(Math.abs(part.position.z-height/2-old.position.z+old.geometry.parameters.height/2)<1e-9);
      const radius=Math.hypot(part.position.x-boss.position.x,part.position.y-boss.position.y);
      assert(radius+part.geometry.parameters.radiusTop<boss.geometry.parameters.radiusTop);
    }
  }
});

test('Manual lift and tilt stop above the model datum and can retreat, for all mounted tools',()=>{
  const def=modelDefinition(1987,'joint-marks'),model=def.create(T),k=model.mechanisms;
  const point=new T.Vector3();
  for(const tool of ['gripper','breaker-arm','breaker-loader','gripper']){
    k.setWorkTool(tool);
    const {clearance,limit}=k.bucketGround;
    for(const bucket of [-8,12,36])for(const tip of [-25,3,25]){
      def.pose(model,{...def.initial,bucket,tip});model.root.updateMatrixWorld(true);
      let actual=Infinity;
      for(const group of [k.scoopShell,k.breakerLoader])group.traverseVisible(o=>{
        if(!o.isMesh)return;
        const attr=o.geometry.attributes.position;
        for(let i=0;i<attr.count;i++)actual=Math.min(actual,point.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).y);
      });
      assert(Math.abs(clearance(bucket,tip)-(actual-k.sourceProfile().lowerTrackDatum))<1e-7);
    }
    const start={...def.initial},low=limit(start,'bucket',-8);
    assert(low>-8 && clearance(low,start.tip)>=0 && clearance(low-1,start.tip)<0);
    const tip=limit({...start,bucket:low},'tip',25);
    assert(tip<25 && clearance(low,tip)>=0 && clearance(low,tip+1)<0);
    assert.equal(limit({...start,bucket:low,tip},'bucket',36),36);
    assert.equal(limit({...start,bucket:-8,tip:25},'bucket',36),36);
    assert.equal(limit({...start,bucket:12.3},'bucket',15.5),15.5);
  }
  assert.equal(modelDefinition(1987,'outer-hardware').create(T).mechanisms.bucketGround,undefined);
});

test('Both tagged snapshots and the complete fixed-cohort ledger correspond to the rated editions',()=>{
  const report=read('release');
  for(const [year,count,scored,sum,delta] of [[1986,61,57,4011,1],[1987,66,63,4433,0]]){
    const row=report.models[year];
    assert.deepEqual(modelDefinition(year,'joint-marks').revision.rating,{sum,scored,total:count});
    assert.deepEqual(row.criteriaAfter.map((v,i)=>v-row.criteriaBefore[i]),[0,0,delta]);
    assert.equal(row.newlyScored,0);
    const data=bytes(row.glb.file);
    assert.equal(data.length,row.glb.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'),row.glb.sha256);
    assert.equal(row.glb.errors+row.glb.warnings,0);
  }
  const print=read('reprint');
  assert.equal(print.additionalIndependentExposures,0);
  assert(Object.values(print.matches).every(m=>m.inliers>390 && m.fractionOfFigureSpanned>.8));
});
