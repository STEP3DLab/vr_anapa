import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {Crossing,course,rig,armPose,crossingFilm,trialAngles} from '../curb-physics.js';
import {createCurbYard} from '../curb-yard.js';
import {makeMobotV30} from '../first30.js';
import {refine86} from '../first31.js';
import {createV43} from '../second43.js';
import {refine87} from '../second44.js';

const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol,`${x} vs ${y}`);
const sequence=['approach','climb','balance','pivot','exit','done'];

// Clip every segment of the sampled lower track profile against both vertical
// faces, independently of the solver's analytic roller and tangent queries.
// The 1° chords lie up to 8 micrometres above the true contact on a wheel.
function checkContacts(v){
  const {h,top,track,up,down}=v.cfg;
  const cs=Math.cos(v.pitch),sn=Math.sin(v.pitch);
  let floor=Infinity,crown=Infinity,footX,prevX,prevY;
  for(const [a,b] of track.points){
    const x=v.x+a*cs-b*sn,y=v.y+a*sn+b*cs;
    if(y<floor){floor=y;footX=x}
    if(x>=-top&&x<=0)crown=Math.min(crown,y-h);
    for(const edge of [-top,0]){
      if((prevX<edge&&x>edge)||(prevX>edge&&x<edge)){
        const t=(edge-prevX)/(x-prevX);
        crown=Math.min(crown,prevY+t*(y-prevY)-h);
      }
    }
    prevX=x;prevY=y;
  }
  assert.ok(floor>=-1e-8&&crown>=-1e-8,'track penetrated roof or curb');
  // The driving solver brackets pitch in 24 bisections over 0.77 radians.
  assert.ok(v.pitch<=up+5e-8&&v.pitch>=down-5e-8);
  assert.ok(v.gap>0,'the raised loader must stay clear');
  if(v.phase!=='pivot'){
    near(floor,0,1e-5);
    if(v.pitch>0)assert.ok(footX< -top,'rear shoes must still touch the approach');
    if(v.pitch<0)assert.ok(footX>0,'front shoes must touch the landing');
  }
  if(v.pitch||v.phase==='pivot')near(crown,0,1e-5);
  if(v.phase==='balance'||v.phase==='pivot'){
    near(v.v,0);
    // At level attitude the two edges simultaneously support the lower run.
    if(v.pitch>=0){
      near(v.x+v.cfg.near*cs,-top);
      near(v.y+v.cfg.near*sn,h);
    }
    if(v.pitch<=0){
      near(v.x+v.cfg.far*cs,0);
      near(v.y+v.cfg.far*sn,h);
    }
  }
}

function vehicle(first){
  const previous=globalThis.document;
  try {
    globalThis.document={createElement:()=>({getContext:()=>null})};
    return first?refine86(T,makeMobotV30(T)):refine87(T,createV43(T));
  } finally {
    if(previous)globalThis.document=previous;
    else delete globalThis.document;
  }
}

test('Equal swing can leave one chassis balanced on top while the other tips forward',()=>{
  const [a,b]=[new Crossing(true),new Crossing(false)];
  for(const v of [a,b]){
    v.advance(10,'go');
    const locked=v.travel;
    v.advance(3.3,'swing');
    // Let the turntable brake. Gravity alone must decide the final support.
    v.advance(5);
    near(v.slew,0);near(v.travel,locked);near(v.omega,0);
    checkContacts(v);
  }
  near(a.swing,b.swing);
  assert.ok(a.cgX> -a.cfg.top&&a.cgX<0);
  near(a.pitch,0);near(a.y,a.cfg.h);
  assert.ok(b.cgX>0);
  near(b.pitch,b.cfg.down);
  assert.equal(b.phase,'exit');
  // The supported machine can rock back to its original contacts.
  const locked=a.travel;
  for(let i=0;i<720;i++){
    a.advance(1/120,'return');
    near(a.travel,locked);
    checkContacts(a);
  }
  assert.equal(a.phase,'balance');
  near(a.pitch,a.cfg.up);near(a.swing,0);
});

for(const first of [true,false]){
  const year=first?1986:1987;
  test(year+' · single 120 × 160 mm curb with two vertical faces and a level deck',()=>{
    const cfg=course(first),{top,h,unit,start,end}=cfg,scene=new T.Scene();
    near(h*unit,.12);near(top*unit,.16);near(cfg.far-cfg.near,top);
    const yard=createCurbYard(T,scene,cfg);
    scene.updateMatrixWorld(true);
    const curb=yard.getObjectByName('Бордюр');
    const box=new T.Box3().setFromObject(curb,true);
    near(box.min.x,-top);near(box.max.x,0);near(box.min.y,0);near(box.max.y,h);
    const ray=new T.Raycaster(),gauge=first?1.184:.8442;
    for(const z of [-gauge/2,0,gauge/2]){
      ray.ray.direction.set(0,-1,0);
      for(const x of [start,-top-.4,-top-.001,-top+.001,-top/2,-.001,.001,.4,end]){
        ray.ray.origin.set(x,1,z);
        near(ray.intersectObject(yard,true)[0].point.y,x< -top||x>0?0:h);
      }
      for(const dir of [-1,1])for(const y of [.001,h*.5,h-.001]){
        ray.ray.origin.set(-dir,y,z);ray.ray.direction.set(dir,0,0);
        near(ray.intersectObject(curb)[0].point.x,dir>0?-top:0);
      }
    }
    yard.dispose();
    assert.equal(scene.children.length,0);
  });

  test(year+' · gripper follows the CAD pin and clears the fixed bucket',()=>{
    const model=vehicle(first),k=model.mechanisms,c=course(first);
    const pin=first?k.grab:k.gripper,bucket=first?k.scoop:k.scoopShell;
    const body=new T.Group();
    model.root.rotation.y=first?0:Math.PI;
    model.root.position.y=-c.track.ground;
    body.add(model.root);
    let initial;
    for(const swing of [0,45,90,c.maxSwing]){
      const pose=armPose(first,swing),r=rig(first,swing);
      if(first)model.setPose(pose);else model.adjust('hero',pose);
      body.updateMatrixWorld(true);
      const p=pin.getWorldPosition(new T.Vector3());
      near(p.x,r.gripX,5e-5);near(p.z,r.gripZ,5e-5);
      const shell=new T.Box3().setFromObject(bucket,true);
      initial??=shell;
      assert.ok(shell.equals(initial));
      assert.ok(!shell.intersectsBox(new T.Box3().setFromObject(pin,true)));
    }
    // Lowest attitude on the exit edge. Check the actual raised scoop mesh.
    body.rotation.z=c.down;
    body.position.y=c.h-c.far*Math.sin(c.down);
    body.updateMatrixWorld(true);
    assert.ok(new T.Box3().setFromObject(bucket,true).min.y>0);
  });

  test(year+' · manual brake, reverse, insufficient swing, return, unpowered pivot and exit',()=>{
    const v=new Crossing(first),{start,stop,up,down,end,maxSwing}=v.cfg;
    const initial={...v};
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
    near(v.x,stop);near(v.pitch,up);near(v.v,0);
    assert.ok(v.lever<0);
    checkContacts(v);
    const locked=v.travel,initialCG=v.cgX;
    v.advance(2,'go');v.advance(1,'back');
    near(v.x,stop);near(v.travel,locked);near(v.swing,0);
    v.advance(2,'swing');v.advance(1);
    assert.ok(v.swing>50&&v.swing<80&&v.cgX>initialCG&&v.lever<0);
    near(v.slew,0);near(v.travel,locked);near(v.pitch,up);
    v.advance(3,'return');
    near(v.swing,0);near(v.cgX,initialCG);near(v.pitch,up);
    assert.equal(v.phase,'balance');
    let lift=false,level=false,fall=false;
    for(let i=0;i<1200&&v.phase!=='exit';i++){
      const before=v.pitch;
      v.advance(1/120,'swing');
      near(v.travel,locked);near(v.v,0);
      checkContacts(v);
      assert.ok(v.pitch<=before+1e-8&&before-v.pitch<.012);
      if(v.phase!=='pivot')continue;
      if(!lift){
        assert.ok(v.swing>90&&v.swing<maxSwing&&v.lever>0);
        lift=true;
      }
      if(v.pitch===0)level=true;
      if(v.pitch<0){
        assert.ok(level&&v.crossed&&v.lever>0);
        fall=true;
      }
    }
    assert.ok(lift&&level&&fall);
    assert.equal(v.phase,'exit');
    near(v.pitch,down);near(v.omega,0);near(v.travel,locked);
    assert.ok(v.impact>0&&v.impact<=1);
    v.advance(1);
    near(v.pitch,down);near(v.travel,locked);near(v.impact,0);
    v.advance(10,'go');
    assert.equal(v.phase,'done');
    near(v.x,end);near(v.pitch,0);near(v.y,0);near(v.v,0);
    assert.ok(v.travel>locked);
    v.advance(1,'back');near(v.x,end);
    v.reset();
    assert.deepEqual({...v},initial);
  });

  for(const nominal of [false,true]){
    test(year+' · '+(nominal?'nominal':'training')+' auto crossing on steady and uneven frames',()=>{
      let ref;
      const limit=nominal?(first?.24:.25)/3.6:.56;
      for(const steps of [[1/120],[.016],[.09],[.24],[.005,.31,.043,.1],[1.92]]){
        const v=new Crossing(first),phases=[v.phase];
        v.nominal=nominal;
        let peak=0,impact=0;
        for(let i=0;v.duration<120&&v.phase!=='done';i++){
          v.advance(steps[i%steps.length],'auto');
          checkContacts(v);
          const speed=Math.abs(v.v)*v.cfg.unit;
          assert.ok(speed<=limit+1e-7&&Math.abs(v.slew)<=(nominal?13:32)+1e-7);
          assert.ok(v.swing>=0&&v.swing<=v.cfg.maxSwing);
          assert.ok(v.impact>=0&&v.impact<=1);
          peak=Math.max(peak,speed);impact=Math.max(impact,v.impact);
          if(v.phase!==phases.at(-1))phases.push(v.phase);
        }
        assert.deepEqual(phases,sequence);
        near(peak,limit);assert.ok(impact>0);
        near(v.x,v.cfg.end);near(v.v,0);near(v.pitch,0);
        assert.ok(v.duration>(v.cfg.end-v.cfg.start)*v.cfg.unit/limit);
        ref??=v;
        near(v.duration,ref.duration,.1);
        near(v.travel,ref.travel,.0001);
      }
    });
  }
}

for(const first of [true,false])for(const nominal of [false,true]){
  const name=(first?'1986':'1987')+' · '+(nominal?'nominal':'training');
  test(name+' · single-frame review preserves reversible motion and manual takeover',()=>{
    const film=crossingFilm(first,nominal);
    const v=new Crossing(first);
    assert.deepEqual(Object.keys(film.cues),sequence);
    assert.throws(()=>film.seek(new Crossing(!first),0));
    for(const k of sequence){
      const index=film.cues[k];
      film.seek(v,index);
      assert.equal(v.phase,k);near(v.impact,0);checkContacts(v);
      if(index===0)continue;
      film.seek(v,index-1);
      assert.notEqual(v.phase,k);
      v.advance(1/film.fps,'auto');
      assert.equal(v.phase,k);checkContacts(v);
    }
    const idx=film.cues.pivot+3;
    film.seek(v,idx);const copied={...v};
    assert.ok(v.omega<0&&v.slew>0);
    film.seek(v,0);film.seek(v,idx);assert.deepEqual({...v},copied);
    film.seek(v,film.cues.balance);
    const odometer=v.travel;v.advance(.8,'swing');v.advance(2);
    assert.equal(v.phase,'balance');near(v.travel,odometer);
    assert.ok(film.locate(v)>film.cues.balance);
    v.advance(16,'swing');assert.equal(v.phase,'exit');
    v.advance(60,'go');assert.equal(v.phase,'done');
  });
  test(name+' · identical azimuth trials compare final support without driving',()=>{
    assert.throws(()=>crossingFilm(first,nominal,125));
    for(const angle of trialAngles){
      const film=crossingFilm(first,nominal,angle),v=new Crossing(first);
      film.seek(v,0);const odometer=v.travel;
      near(v.swing,0);assert.equal(v.phase,'balance');
      const target=angle===90?'balance':angle===106&&first?'pivot':'exit';
      for(let i=0;i<=film.last;i++){
        film.seek(v,i);checkContacts(v);near(v.travel,odometer);near(v.v,0);
      }
      near(v.swing,angle,.001);near(v.omega,0);near(v.slew,0);
      assert.equal(v.phase,target);
      const pitch=v.pitch;
      v.advance(2);near(v.pitch,pitch);
      if(target==='pivot')near(pitch,0);
      if(target!=='exit')v.advance(10,'swing');
      assert.equal(v.phase,'exit');v.advance(60,'go');assert.equal(v.phase,'done');
    }
  });
}
