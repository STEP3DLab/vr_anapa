import test from 'node:test';
import assert from 'node:assert/strict';
import {Cleanup,disposal,localPoint} from '../cleanup.js';
import {pushDebris,settleDebris} from '../debris.js';

function stone(x,z,mass=10,r=.125){return {x,z,r,mass,spin:0}}
function yard(first=true){
  const w=new Cleanup(first,first?1:.747);
  w.lip=first?1.956:1.614;
  w.width=first?.749:.523;
  w.gap=.005;
  return w;
}
function apart(rocks){
  for(const [i,p] of rocks.entries()){
    for(let j=0;j<i;j++){
      const q=rocks[j];
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=p.r+q.r-1e-6,'fragment penetration');
    }
  }
}

for(const [first,width] of [[true,.749],[true,.8],[false,.523],[false,.56]]){
  test('Full sweep without overlap, '+(first?1986:1987)+' half width '+width,()=>{
    const w=yard(first);
    w.width=width;
    w.frame.x=2.55;
    let peak=0;
    for(let i=0;i<3200&&w.frame.x<7-w.lip;i++){
      const next={...w.frame,x:Math.min(7-w.lip,w.frame.x+.0012)};
      assert.ok(pushDebris(w,next,1/60));
      w.frame=next;
      peak=Math.max(peak,w.pushed);
      apart(w.rocks);
    }
    assert.equal(peak,w.rocks.reduce((sum,p)=>sum+p.mass,0));
    assert.equal(w.count,9);
    assert.ok(settleDebris(w,.3));
    assert.ok(!settleDebris(w,.3));
    for(const p of w.rocks){
      assert.ok(p.x-p.r>=disposal.min&&p.x+p.r<=disposal.max);
      assert.ok(Math.abs(p.z)+p.r<=disposal.half);
      assert.ok(p.spin>0);
    }
  });
}

test('Glancing impact, clean miss and raised bucket',()=>{
  const w=yard(),p=stone(w.lip+.1,w.width+.075),outside=stone(w.lip+.1,-w.width-.2);
  w.rocks=[p,outside];
  const next={...w.frame,x:.01};
  assert.ok(pushDebris(w,next,.12));
  assert.ok(w.rocks[0].z>p.z);
  assert.ok(w.rocks[0].twist>0);
  assert.equal(w.rocks[1].x,outside.x);
  assert.equal(w.pushed,p.mass);
  w.gap=.27;w.rocks=[p];
  assert.ok(pushDebris(w,next,.12));
  assert.equal(w.rocks[0].x,p.x);
  assert.equal(w.pushed,0);
});

test('Turning the machine pushes a side fragment in roof coordinates',()=>{
  const w=yard();
  w.frame.angle=.83;
  const p=localPoint(w.frame,w.lip-.12,w.width+.125);
  w.rocks=[stone(p.x,p.z)];
  assert.ok(pushDebris(w,{...w.frame,angle:.84},.08));
  assert.ok(w.rocks[0].z>p.z&&w.rocks[0].x<p.x);
  assert.ok(Math.hypot(w.rocks[0].vx,w.rocks[0].vz)>.1);
});

test('Impulse transfer respects mass, recoil and sliding friction',()=>{
  function strike(mass){
    const w=yard();
    w.rocks=[{...stone(4,0),vx:.6},stone(4.251,0,mass)];
    assert.ok(settleDebris(w,1/60));
    apart(w.rocks);
    const [a,b]=w.rocks;
    assert.ok(.5*(a.mass*a.vx**2+b.mass*b.vx**2)<1.8);
    assert.ok(a.vx<b.vx);
    return w;
  }
  const light=strike(8),heavy=strike(20);
  assert.ok(light.rocks[1].vx>heavy.rocks[1].vx);
  assert.ok(heavy.rocks[0].vx<light.rocks[0].vx);
  assert.ok(strike(150).rocks[0].vx<0);
  const x=heavy.rocks[1].x;
  assert.ok(settleDebris(heavy,.4));
  assert.ok(heavy.rocks[1].x>x);
  assert.equal(heavy.rocks[1].vx,0);
  assert.equal(settleDebris(heavy,.4),false);
  assert.equal(heavy.pushed,0);
});

test('A wall or receiving tray rejects the entire step',()=>{
  const w=yard();
  for(const [x,z] of [[10,-.1],[w.bin.x-.465,w.bin.z]]){
    w.frame.x=x-w.lip-.252;w.frame.z=z;
    w.rocks=[stone(x-.127,z)];
    const original=structuredClone(w.rocks);
    w.pushed=30;
    assert.equal(pushDebris(w,{...w.frame,x:w.frame.x+.005},.05),false);
    assert.deepEqual(w.rocks,original);
    assert.equal(w.pushed,30);
  }
});

test('Loose fragment rebounds from the parapet independently of its neighbours',()=>{
  const w=yard();
  w.rocks=[{...stone(9.874,0),vx:.7,vz:.25},{...stone(5,0),vx:.6}];
  assert.ok(settleDebris(w,1/60));
  const [a,b]=w.rocks;
  assert.ok(a.x+a.r<10&&a.vx<0&&a.vz>=0&&a.vz<.25);
  assert.ok(b.x>5&&b.vx>.45);
});
