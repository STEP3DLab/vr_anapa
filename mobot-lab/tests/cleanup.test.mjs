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

for(const first of [true,false]){
 const year=first?1986:1987;
 const create=()=>new Cleanup(first,first?1:.747);
 test(year+' · off-axis grip rotates with the chassis without a render-time jump',()=>{
   const w=create(), pin={...w.pickup,x:w.pickup.x+.08,y:0};
   w.tool(pin,0,0);
   pin.y=.3;w.tool(pin,0,1);
   w.drive(0,.15,false);
   const p={...w.load};
   w.tool(pin,0,1);
   assert.ok(Math.abs(w.frame.angle-.15)<1e-8);
   assert.ok(Math.hypot(w.load.x-p.x,w.load.z-p.z)<1e-10);
 });
 test(year+' · free flight retains horizontal momentum and impact energy in SI units',()=>{
   for(const dt of [1/120,.13,1.92]){
     const w=create(), pin={...w.pickup,y:0};
     w.tool(pin,0,0);
     pin.y=.35;w.tool(pin,0,1);
     w.move(1,1,0,false);
     const speed=w.motor.speed,x=w.load.x;
     assert.ok(speed>0);
     w.tool(pin,1,1);
     for(let i=0;i<90&&w.falling;i++)w.gravity(dt);
     assert.equal(w.missedDrops,1);
     const t=Math.sqrt(2*.35*w.metres/9.81);
     assert.ok(Math.abs((w.load.x-x)*w.metres-speed*t)<1e-8);
     assert.ok(Math.abs(w.impactEnergy-w.loadKg*(9.81*.35*w.metres+.5*speed**2))<1e-7);
     assert.equal(w.gravity(.1),false);
     assert.equal(w.impacts,1);
   }
 });
 test(year+' · landing on the tray rim, lifting again and placing into the tray',()=>{
   const w=create(),pin={...w.pickup,y:0};
   w.tool(pin,0,0); pin.y=.22;w.tool(pin,0,1);
   w.drive(2.12,0,false);
   w.tool(pin,1,1);w.gravity(1);
   assert.equal(w.delivered,false);
   assert.equal(w.missedDrops,1);
   assert.equal(w.load.y,.13);
   pin.y=.13;w.tool(pin,0,.4);
   assert.equal(w.holding,true);
   pin.y=.21;w.tool(pin,0,1);
   w.drive(.43,0,false);
   pin.y=.055;w.tool(pin,0,.16);
   w.tool(pin,1,.16);w.gravity(1);
   assert.equal(w.delivered,true);
   assert.equal(w.impacts,2);
   assert.ok(w.impactEnergy<w.maxImpactEnergy);
   assert.ok(Math.abs(w.loadedDistance-2.55*w.metres)<1e-8);
   w.drive(7-w.lip-2.55,0,true);
   assert.equal(w.collectedKg,114);
   assert.equal(w.maxPushedKg,114);
   assert.doesNotMatch(w.reportLines().join('\n'),/NaN|undefined|Infinity/);
   w.reset();assert.deepEqual(w,create());
 });
}
