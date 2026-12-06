import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {wearEdgeMidpoint} from '../models/loader-stations.js';
import {loaderStudy,craneStudy} from '../models/motion-study.js';
import {motionCheck} from '../research/motion-check.mjs';
import {raisedBucketCheck} from '../research/batanov-raised-check.mjs';

const read=k=>readFileSync(new URL('../'+k,import.meta.url),'utf8');
const data=k=>JSON.parse(read('research/'+k+'.json'));
test('The comparison tracks the midpoint of an actual metal edge at each end of the bent wear strip',()=>{
  const {model}=loaderStudy(T,data('motion-fit'),data('motion-marks'),false);
  const {blade,scoopShell}=model.mechanisms;
  const p=blade.geometry.attributes.position;
  for(const side of [-1,1]){
    const mid=wearEdgeMidpoint(T,blade,scoopShell,side);
    const close=new Map();
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i);
      if(v.distanceTo(mid)<.01)close.set(v.toArray().join(','),v);
    }
    assert.equal(close.size,2);
    const [a,b]=close.values();
    assert(mid.distanceTo(a.clone().lerp(b,.5))<1e-8);
    const front=scoopShell.worldToLocal(blade.localToWorld(mid));
    assert(side*front.z>.75 && front.x<-.455);
  }
  assert.equal(raisedBucketCheck().models['v38-lab'].lip.errorPx,16.02);
});
test('The actual rigs reproduce archived endpoints, held-out discrepancies and mixed crane results',()=>{
  const actual=motionCheck();
  assert.deepEqual(actual,data('motion-check'));
  const {trial,v38}=actual.loader;
  assert(trial.P014.lip.errorPx<2 && v38.P014.lip.errorPx>20);
  assert(trial.upperCornerS04.errorPx>19 && v38.upperCornerS04.errorPx<1);
  assert(trial.travel.minExposedRod>0);
  const {v26a,trial:lean}=actual.crane.frames;
  assert(lean.F9.pin.errorPx>v26a.F9.pin.errorPx);
  assert(lean.F9.traverse.errorPx<v26a.F9.traverse.errorPx);
  assert(Math.abs(lean.F9.mast.centreError)>Math.abs(v26a.F9.mast.centreError));
  const winter=data('motion-winter');
  for(const cam of Object.values(winter)){
    assert.equal(cam.unusedWheelIndices.length,3);
    assert(cam.independentPose.trial.marks.nearLip.errorPx>170);
    assert(cam.independentPose.trial.marks.farLip.errorPx>220);
  }
});
test('The moving attachment stays on the rocker and the archival upper boom faces aft at P014',()=>{
  const rig=loaderStudy(T,data('motion-fit'),data('motion-marks'),true);
  const start=rig.lip(),foot=rig.lift.getWorldPosition(new T.Vector3());
  const radius=rig.lowerEye().sub(foot).length();
  for(let n=0;n<=100;n++) {
    assert(rig.pose(n/100).every(v=>v>0));
    assert(rig.lift.getWorldPosition(new T.Vector3()).distanceTo(foot)<1e-8);
    assert(Math.abs(rig.lowerEye().sub(foot).length()-radius)<1e-8);
  }
  assert(Math.abs(rig.model.mechanisms.turntable.rotation.y-Math.PI)<1e-8);
  assert(rig.lip().y>start.y+.2);
  rig.pose(0);assert(rig.lip().distanceTo(start)<1e-8);
  const crane=craneStudy(T,1.3);crane.pose('F9');
  const pin=crane.model.root.getObjectByName('Палец подвеса');
  const high=pin.getWorldPosition(new T.Vector3());crane.pose('M02');crane.pose('F9');
  assert(pin.getWorldPosition(new T.Vector3()).distanceTo(high)<1e-8);
});
test('The review retains the 127 historical rows, their blanks and all three category scores',()=>{
  const rows=read('data/motion-revision.csv').trim().split('\n').slice(1);
  const sums={1986:[],1987:[]}, ids={1986:[],1987:[]};
  for(const line of rows){
    const fields=Array.from(line.matchAll(/(?:^|;)("(?:[^"]|"")*"|[^;]*)/g),match=>match[1]);
    const [year,id,,,,,,a,b,c,d,e,f]=fields;
    assert.deepEqual([a,b,c],[d,e,f]);ids[year].push(+id);
    if(a!=='')sums[year].push(+a + +b + +c);
  }
  for(const [year,total,scored,sum] of [[1986,61,57,4010],[1987,66,63,4432]]){
    assert.deepEqual(ids[year],Array.from({length:total},(_,i)=>i+1));
    assert.equal(sums[year].length,scored);assert.equal(sums[year].reduce((a,b)=>a+b),sum);
  }
});
