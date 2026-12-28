import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {Crossing,course,rig} from '../curb-physics.js';
import {createCurbYard} from '../curb-yard.js';

const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol,`${x} vs ${y}`);
const sequence=['approach','balance','support','lift','exit','done'];

// Check the independent piecewise deck profile at the shoes, every change
// of grade spanned by the lower run, and both possible points of blade contact.
function checkContacts(v){
  const {h,run,top,rear,front,pivot,first}=v.cfg;
  const cs=Math.cos(v.pitch),sn=Math.sin(v.pitch);
  const deck=x=>x>0||x< -top-run?0:x>=-top?h:h*(1+(x+top)/run);
  function clearance([a,b]){
    const x=v.x+a*cs-b*sn;
    return v.y+a*sn+b*cs-deck(x);
  }
  const {underside}=rig(first,v.q);
  const blade=Math.min(...underside.map(clearance));
  assert.ok(blade>=-1e-7);
  assert.ok(clearance([front,0])>=-1e-7);
  assert.ok(clearance([-rear,0])>=-1e-7);
  for(const x of [-top-run,-top,0]){
    if(x>=v.x-rear*cs&&x<=v.x+front*cs)
      assert.ok(v.y+(x-v.x)*sn/cs>=deck(x)-2e-6);
  }
  if(['balance','support','lift'].includes(v.phase)){
    near(v.x+pivot*cs,0);
    near(v.y+pivot*sn,h);
    near(v.v,0);
    assert.ok(v.pitch<=0);
  }
  if(v.onBlade)near(blade,0);
  if(v.phase==='support'){
    assert.ok(v.onBlade);
    near(blade,0);
  }
  if(v.phase==='exit')near(v.y+front*sn,0);
}

for(const first of [true,false]){
  const year=first?1986:1987;
  test(year+' · rendered ramp and landing match the mechanical profile',()=>{
    const cfg=course(first),scene=new T.Scene();
    const yard=createCurbYard(T,scene,cfg);
    scene.updateMatrixWorld(true);
    const ramp=yard.getObjectByName('Настил аппарели');
    const box=new T.Box3().setFromObject(ramp,true);
    near(box.min.x,-cfg.top-cfg.run);
    near(box.max.x,-cfg.top);
    near(box.min.y,0);
    near(box.max.y,cfg.h);
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
    for(const [x,y] of [[cfg.start,0],[-cfg.top-cfg.run*.5,cfg.h/2],[-cfg.top/2,cfg.h],[.01,0],[cfg.end,0]]){
      ray.ray.origin.set(x,1,0);
      near(ray.intersectObject(yard,true)[0].point.y,y);
    }
    yard.dispose();
    assert.equal(scene.children.length,0);
  });

  test(year+' · manual release, reverse, locked pivot, blade support, lift and reset',()=>{
    const v=new Crossing(first),{start,pivot,h,end}=v.cfg;
    v.advance(1,'back');
    near(v.x,start);near(v.v,0);
    v.advance(.4,'go');
    const moving=v.x;
    assert.ok(moving>start&&v.v>0);
    v.advance(1);
    assert.ok(v.x>moving);
    near(v.v,0);
    v.advance(2,'back');
    near(v.x,start);near(v.v,0);near(v.travel,0);
    v.advance(10,'go');
    assert.equal(v.phase,'balance');
    near(v.x,-pivot);near(v.y,h);near(v.pitch,0);near(v.v,0);
    assert.ok(v.lever<0);
    const locked=v.travel;
    v.advance(2,'go');
    near(v.x,-pivot);near(v.pitch,0);near(v.q,1);
    v.advance(.2,'down');
    assert.ok(v.q>0&&v.q<1);
    const partial=v.q;
    v.advance(.7);
    near(v.q,partial);
    v.advance(5,'down');
    assert.equal(v.phase,'support');
    assert.ok(v.impact>0&&v.lever>0&&v.pitch<0);
    checkContacts(v);
    const tilted=v.pitch;
    v.advance(1,'go');
    near(v.travel,locked);near(v.pitch,tilted);
    near(v.impact,0);
    v.advance(.5,'up');
    assert.equal(v.phase,'lift');
    v.advance(5,'up');
    assert.equal(v.phase,'exit');
    assert.ok(v.pitch<tilted&&!v.onBlade);
    near(v.travel,locked);near(v.q,1);
    checkContacts(v);
    v.advance(10,'go');
    assert.equal(v.phase,'done');
    near(v.x,end);near(v.pitch,0);near(v.y,0);near(v.v,0);
    v.advance(1,'back');
    near(v.x,end);
    v.reset();
    assert.deepEqual(v,new Crossing(first));
  });

  test(year+' · all contacts and transitions remain stable on slow or uneven frames',()=>{
    let ref;
    for(const steps of [[1/120],[.016],[.09],[.24],[.005,.31,.043,.1],[1.92]]){
      const v=new Crossing(first),phases=[v.phase];
      let rise=0,dip=0,impact=0;
      for(let i=0;i<5000&&v.duration<35&&v.phase!=='done';i++){
        v.advance(steps[i%steps.length],'auto');
        checkContacts(v);
        assert.ok(v.q>=0&&v.q<=1);
        assert.ok(v.impact>=0&&v.impact<=1);
        if(v.phase!==phases.at(-1))phases.push(v.phase);
        rise=Math.max(rise,v.pitch);
        dip=Math.min(dip,v.pitch);
        impact=Math.max(impact,v.impact);
      }
      assert.deepEqual(phases,sequence);
      assert.ok(rise>0&&dip<0&&impact>0);
      assert.ok(v.travel>v.cfg.end-v.cfg.start);
      // The stop detector is latched at a gap below 10⁻⁵ scene units.
      near(v.x,v.cfg.end,1e-5);near(v.pitch,0);near(v.v,0);
      ref??=v;
      near(v.duration,ref.duration,.1);
      near(v.travel,ref.travel,.0001);
    }
  });
}

for(const first of [true,false]){
  test('Nominal travel is speed limited and requires the same bucket sequence '+(first?1986:1987),()=>{
    const v=new Crossing(first);
    v.nominal=true;
    const seen=new Set();
    for(let i=0;i<1100&&v.phase!=='done';i++){
      v.advance(.1,'auto');seen.add(v.phase);checkContacts(v);
      assert.ok(Math.abs(v.v)*v.cfg.unit<=(first?.24:.25)/3.6+1e-6);
    }
    assert.deepEqual([...seen],sequence);
    assert.ok(v.duration>79);
  });
}
