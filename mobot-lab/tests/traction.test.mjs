import test from 'node:test';
import assert from 'node:assert/strict';
import {Cleanup} from '../cleanup.js';

for(const first of [true,false]){
 const year=first?1986:1987;
 test(year+' · acceleration, speed limit, braking without reversal',()=>{
   const r=new Cleanup(first);
   r.move(.1,1,0,false);
   const v=r.motor.speed;
   r.move(2,1,0,false);
   assert.ok(v>0&&v<r.motor.speed);
   assert.ok(r.motor.speed*3.6<=(first?.24:.25));
   const x=r.frame.x;
   r.move(1,0,0,false);
   assert.ok(r.frame.x>x);
   assert.equal(r.motor.speed,0);
 });
 test(year+' · opposite tracks pivot about the centre',()=>{
   const r=new Cleanup(first);
   r.move(2,0,1,false);
   assert.ok(r.frame.angle>0);
   assert.equal(r.frame.x,0);assert.equal(r.frame.z,0);
 });
 test(year+' · overloaded claw cannot pick up, closed claw cannot snap to a load',()=>{
   const r=new Cleanup(first),pin={...r.pickup,y:0};
   r.loadKg=r.motor.capacity+1;r.tool(pin,0,0);
   assert.ok(!r.holding&&r.blocked);
   r.loadKg=60;r.tool(pin,0,0);assert.ok(!r.holding);
   r.tool(pin,1,0);r.tool(pin,0,0);assert.ok(r.holding);
 });
 test(year+' · collision-free sweep at different integration rates',()=>{
   for(const dt of [1/60,.125,1.92]){
     const r=new Cleanup(first);
     r.delivered=true;
     let peak=0;
     for(let i=0;i<120/dt&&!r.done;i++){
       r.move(dt,1,0,true,7-r.lip);
       peak=Math.max(peak,r.pushed);
     }
     assert.ok(peak>=90);
     assert.equal(r.hits,0);
     assert.ok(r.done);
     assert.equal(r.motor.speed,0);
   }
 });
 test(year+' · heavier pile reduces speed and raises resistance',()=>{
   const {motor}=new Cleanup(first);
   motor.step(4,1,0,0,0);
   const {force,speed}=motor;
   motor.step(4,1,0,0,110);
   assert.ok(motor.force>force&&motor.speed<speed);
 });
}
test('Free fall is independent of the frame interval',()=>{
 const r=new Cleanup(false);
 r.load.y=1;r.falling=true;
 r.gravity(.2);
 assert.ok(Math.abs(r.load.y-.8038)<1e-8);
 r.gravity(.26);assert.equal(r.load.y,0);
});

for(const first of [true,false]){
 const year=first?1986:1987;
 test(year+' · exact drive integral through braking and reversal',()=>{
   const trace=n=>{
     const {motor}=new Cleanup(first);
     let x=0;
     for(const [seconds,dir] of [[1.7,1],[2.5,-1],[1,0]]){
       for(let i=0;i<n;i++)x+=motor.step(seconds/n,dir,0).distance;
     }
     assert.equal(motor.speed,0);
     return x;
   };
   assert.ok(trace(1)<0);
   assert.ok(Math.abs(trace(1)-trace(1000))<1e-10);
 });
 test(year+' · a jam cannot be overcome by tapping the lever repeatedly',()=>{
   const w=new Cleanup(first);
   w.rocks=[{x:w.lip+.125,z:0,r:.125,mass:900,spin:0}];
   const before=structuredClone([w.frame,w.rocks,w.beltTravel,w.tether.points]);
   for(let i=0;i<5;i++){
     assert.equal(w.move(.3,1,0,true),0);
     assert.match(w.blocked,/тяги/);
     assert.deepEqual([w.frame,w.rocks,w.beltTravel,w.tether.points],before);
   }
   assert.equal(w.peakEffort,1);
   assert.ok(w.move(.1,-1,0,true)<0);
 });
 test(year+' · assistance ramps down before arriving at the tray',()=>{
   const w=new Cleanup(first,first?1:.747);
   let max=0,previous=0;
   for(let i=0;i<4000&&w.frame.x<2.55-1e-8;i++){
     previous=w.motor.speed;
     max=Math.max(max,previous);
     w.move(1/60,1,0,false,2.55);
   }
   assert.ok(Math.abs(w.frame.x-2.55)<1e-8);
   assert.ok(max>.05&&previous<max*.2);
   assert.equal(w.motor.speed,0);
 });
}
