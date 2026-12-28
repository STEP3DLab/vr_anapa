import test from 'node:test';
import assert from 'node:assert/strict';
import {Cleanup} from '../cleanup.js';
import {Tether} from '../tether.js';

for(const first of [true,false]){
 const year=first?1986:1987;
 const make=()=>new Cleanup(first,first?1:.747);
 test(year+' · locked feed stops travel, retreat and payout release tension',()=>{
   const r=make(),line=r.tether;
   const start=line.paid;
   line.locked=true;
   const driven=r.drive(2.5,0,false);
   assert.ok(driven>0&&driven<2.5);
   assert.match(r.blocked,/Кабель/);
   assert.ok(line.force>150);
   assert.equal(line.paid,start);
   assert.deepEqual(line.points.at(-1),line.end(r.frame));
   assert.ok(r.drive(-.2,0,false)<0);
   line.locked=false;
   assert.ok(r.drive(1.6,0,false)>1.59);
   assert.ok(line.paid>start);
   assert.equal(r.hits,0);
   r.reset();assert.deepEqual(r,make());
 });
 test(year+' · moving cable end follows a turn, anchor stays fixed',()=>{
   const r=make(),t=r.tether,a={...t.points[0]},last={...t.points.at(-1)};
   r.drive(0,.5,false);
   assert.deepEqual(t.points[0],a);
   assert.notDeepEqual(t.points.at(-1),last);
   assert.deepEqual(t.points.at(-1),t.end(r.frame));
 });
 test(year+' · jam during push rolls back the debris and chassis together',()=>{
   const r=make();
   r.delivered=true;
   r.drive(3.2,0,true);
   r.tether.locked=true;
   r.drive(2,0,true);
   assert.match(r.blocked,/Кабель/);
   const frozen=structuredClone([r.frame,r.rocks,r.tether.points]);
   assert.equal(r.drive(.1,0,true),0);
   assert.deepEqual([r.frame,r.rocks,r.tether.points],frozen);
 });
 test(year+' · glancing blade contact redirects an edge stone',()=>{
   const r=make(),z=r.width+.04;
   r.rocks=[{x:r.lip+.1,z,r:.14,mass:11,spin:0}];
   r.drive(.1,0,true);
   assert.ok(r.rocks[0].z>z&&r.rocks[0].spin>0);
 });
}
test('A cable bend clears a rectangular footing and a rock',()=>{
 const t=new Tether(true,1);
 const r={...t.points[32],r:.13},q={...t.points[10]};
 t.follow({x:.02,z:0,angle:0},[[q.x,q.z,.23,.31]],[r]);
 for(const p of t.points){
   assert.ok(Math.hypot(p.x-r.x,p.z-r.z)>=r.r);
   assert.ok(Math.abs(p.x-q.x)>.115||Math.abs(p.z-q.z)>.155);
 }
});

test('The cable resists payout along its last segment and cannot push the chassis',()=>{
  const frame={x:0,z:0,angle:0},t=new Tether(true,1),b=t.points.at(-1),a=t.points.at(-2);
  t.force=75;
  a.z=b.z;a.x=b.x-.1;
  assert.ok(Math.abs(t.drag(frame,1,0,1)-75)<1e-9);
  assert.equal(t.drag(frame,-1,0,1),0);
  assert.equal(t.drag(frame,0,0,1),0);
  a.z=b.z-.1;a.x=b.x;
  assert.equal(t.drag(frame,1,0,1),0);
  assert.equal(t.drag(frame,0,1,1),0);
  assert.ok(t.drag(frame,0,-1,1)>75);
});
