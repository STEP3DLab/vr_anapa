import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Cleanup, localPoint} from '../cleanup.js';

for(const first of [true,false]){
 const year=first?1986:1987;
 test(year+' · full pickup, transfer, fall and blade sweep',()=>{
  const run=new Cleanup(first);
  run.tool({x:4,z:0,y:0},0,0);
  assert.equal(run.holding,false);
  run.tool({...run.pickup,y:0},1,0);
  run.tool({...run.pickup,y:0},0,0);
  assert.ok(run.holding);
  assert.equal(run.drive(1,0,false),0);
  run.tool({...run.pickup,y:.22},0,1);
  run.drive(2.55,0,false);
  assert.ok(run.overBin);
  run.tool({...run.bin,y:.22},1,1);
  assert.ok(run.falling&&!run.delivered);
  for(let i=0;i<60;i++)run.gravity(1/60);
  assert.ok(run.delivered&&!run.falling);
  run.drive(7-run.lip-2.55,0,true);
  assert.equal(run.blocked,'');
  assert.equal(run.count,9);
  assert.ok(run.done);
  for(const a of run.rocks)for(const b of run.rocks)if(a!==b)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=a.r+b.r-1e-8);
  run.reset();assert.deepEqual(run,new Cleanup(first));
 });
 test(year+' · a raised bucket does not remove stones',()=>{
  const run=new Cleanup(first),previous=structuredClone(run.rocks);
  run.drive(8,0,false);
  assert.match(run.blocked,/гусениц/);
  assert.deepEqual(run.rocks,previous);
  assert.equal(run.hits,1);
  run.drive(2,0,false);assert.equal(run.hits,1);
  assert.ok(run.drive(-1,0,false)<0);
 });
 test(year+' · no credit for dropping outside the tray',()=>{
  const run=new Cleanup(first);
  run.tool({...run.pickup,y:0},0,0);
  run.tool({...run.pickup,y:.3},0,1);
  run.drive(.55,0,false);
  run.tool({...run.pickup,y:.3},1,1);
  run.gravity(.5);
  assert.equal(run.delivered,false);
  assert.equal(run.load.y,0);
  assert.equal(run.holding,false);
 });
}
test('A long reverse step stops at the parapet and can be reversed',()=>{
 const run=new Cleanup(false);
 run.drive(-12,0,false);
 assert.equal(run.blocked,'Парапет');
 assert.ok(run.frame.x>-6);
 assert.ok(run.drive(.5,0,false)>0);
});
test('Turn and approach the ventilation shaft at an oblique angle',()=>{
 const run=new Cleanup(false);
 run.delivered=true;
 run.drive(0,Math.atan2(-3.45,4.1),false);
 run.drive(7,0,false);
 assert.equal(run.blocked,'Вентиляционная шахта');
});
test('A quarter turn places the implement on the left',()=>{
 const p=localPoint({x:1,z:2,angle:Math.PI/2},1,0);
 assert.deepEqual(p,{x:1,z:3});
});
