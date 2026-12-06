import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOperatorState,metresPerUnit} from '../operator-controls.js';
import {createYard} from '../operator-yard.js';
import {createMechanicalGuard,limitManualJoint} from '../motion-guard.js';
import {specifications} from '../technical-specs.js';
import {modelDefinition} from '../variants.js';
import * as T from '../engine/three.module.min.js';

globalThis.document??={createElement:()=>({getContext:()=>null})};
const near=(a,b,epsilon=1e-7)=>assert(Math.abs(a-b)<epsilon,`${a} ≠ ${b}`);
const run=(c,seconds,hz=60)=>{for(let i=0;i<Math.round(seconds*hz);i++)c.advance(1/hz)};

test('Established straight travel in one minute matches each historical source, including at different frame rates',()=>{
  const csv=readFileSync(new URL('../data/technical-specifications.csv',import.meta.url),'utf8');
  for(const year of [1986,1987]){
    const spec=specifications[year];
    for(const [label,value] of spec.rows){assert(csv.includes('"'+label+'","'+value+'"'))}
    const expected=year===1986?4:250/60;
    near(spec.speedMps*60,expected);
    for(const hz of [2,12,60,90]){
      const c=createOperatorState(year),s=c.state;
      c.press('w','forward');run(c,1,hz);const start=s.z;run(c,60,hz);
      near((start-s.z)*metresPerUnit,expected);
      c.release('w');const coast=s.z;run(c,1,hz);
      assert(s.z<coast&&metresPerUnit*(coast-s.z)<.009);assert.equal(s.speed,0);
      c.press('reverse','reverse');run(c,1,hz);near(s.speed,-spec.speedMps);
      c.press('stop','stop');const stopped={...s};run(c,1,hz);assert.deepEqual(s,stopped);
    }
  }
});

test('Analogue input, two-track steering and the explicit training rate share one speed budget',()=>{
  const c=createOperatorState(1987),s=c.state,v=specifications[1987].speedMps;
  c.press('stick','forward',.4);run(c,1);near(s.speed,v*.4);
  c.press('key','forward');run(c,1);near(s.speed,v);
  c.press('turn','left');run(c,1);near(s.speed,v/2);assert(s.heading>0&&s.x<0);
  c.release('key');c.release('stick');run(c,1);near(s.speed,0);
  const heading=s.heading;run(c,1);near(s.heading-heading,2*v/(1.26*metresPerUnit));
  c.press('rate','rate');assert.equal(s.rate,4);assert.equal(s.speed,0);
  c.press('new','forward');run(c,1);near(s.speed,4*v);
  c.selectYear(1986);assert.equal(s.rate,1);assert.equal(s.speed,0);assert(!c.active('forward'));
  c.selectYear(1987);assert.equal(s.rate,4);assert.equal(s.speed,0);
});

test('The yard stops both belts at a stone, survives held input, and permits reversing away immediately',()=>{
  for(const year of [1986,1987]){
    const c=createOperatorState(year),s=c.state,y=createYard(s.definition,year);y.sync(s);
    c.press('w','forward');
    for(let i=0;i<400&&!s.limit;i++)c.advance(.1,y.allowPose,y.allowTravel);
    assert.equal(s.speed,0);assert.equal(y.contact,'камень');assert(s.z<-.8);
    const {x,z,heading,distance}=s,phase=s.pose.track;
    for(let i=0;i<15;i++)c.advance(.1,y.allowPose,y.allowTravel);
    assert.deepEqual([s.x,s.z,s.heading,s.distance,s.pose.track],[x,z,heading,distance,phase]);
    c.release('w');c.press('s','reverse');c.advance(.1,y.allowPose,y.allowTravel);assert(s.z>z&&s.speed<0);
  }
});

test('Swept footprints block a spin between two free poses and a crossing between two free endpoints',()=>{
  for(const year of [1986,1987]){
    const {state:s}=createOperatorState(year),y=createYard(s.definition,year);y.sync(s);
    const [x,z,angle]=year===1986?[2,1.4,Math.PI]:[1.1,.5,2*Math.PI/9];
    assert(y.allowTravel(x,z,0));assert(y.allowTravel(x,z,angle));
    assert(!y.allowTravel(x,z,angle,{x,z,heading:0}));assert.equal(y.contact,'стойка');
    assert(y.allowTravel(4,-2.5,0));assert(y.allowTravel(4,-7.2,0));
    assert(!y.allowTravel(4,-7.2,0,{x:4,z:-2.5,heading:0}));assert.equal(y.contact,'вентиляционный короб');
    assert(!y.allowTravel(0,-9.35,0));assert.equal(y.contact,'парапет');
  }
});

test('A raised bucket can clear a fixture that stops the same bucket on its lowering path',()=>{
  for(const year of [1986,1987]){
    const {state:s}=createOperatorState(year),y=createYard(s.definition,year);
    const high={...s.pose,yaw:90,...(year===1986?{loader:16,tip:12}:{bucket:22,tip:-8})};
    const low={...high,...(year===1986?{loader:0,tip:0}:{bucket:4,tip:12})};
    const [x,z,obstacle]=year===1986?[1.9,-2,'камень']:[2.5,-2.9,'стойка'];
    Object.assign(s,{x,z,pose:high});y.sync(s);assert(y.allowPose(high));
    assert(!y.allowPose(low,high,s));assert.equal(y.contact,obstacle);
    assert(y.allowTravel(x,z,0),'trial geometry was rolled back');
  }
});

test('The lab yaw slider stops on its path even when a gripper could fit at both ends',()=>{
  const d=modelDefinition(1987,'joint-marks'),m=d.create(T),g=createMechanicalGuard(m,1987,'gripper',d.ground);
  const pose={...d.initial,arm:0,wrist:100,claw:24,bucket:22,tip:12,yaw:-60};
  for(const yaw of [-60,60]){const p={...pose,yaw};d.pose(m,p);assert.equal(g.blocked(p),'')}
  d.pose(m,pose);
  const stop=limitManualJoint(d,m,g,pose,'yaw',60);
  assert(stop.value>-60&&stop.value<0);assert.equal(stop.reason,'контакт узлов');
  assert.equal(g.blocked({...pose,yaw:stop.value}),'');
  assert.equal(limitManualJoint(d,m,g,{...pose,yaw:stop.value},'yaw',-60).value,-60);
  const old={...d.initial,bucket:-12,tip:8};d.pose(m,old);
  assert(m.mechanisms.bucketGround.clearance(old.bucket,old.tip)<0);
  assert.equal(limitManualJoint(d,m,g,old,'bucket',5).value,5,'restored links can raise the bucket from below the plane');
});
