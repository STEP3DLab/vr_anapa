import test from 'node:test';
import assert from 'node:assert/strict';
import {Survey,YARD_LIMIT} from '../survey.js';
import {trainingDose} from '../console44.js';

const forward={id:'track',dir:1},reverse={id:'track',dir:-1},turn={id:'turn',dir:1};
const meter=s=>trainingDose(s.forward,s.left);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,`${x} vs ${y}`);
for(const first of [true,false]){
  const year=first?1986:1987;
  const start=()=>Object.assign(new Survey(first),{on:true});

  test(year+' · survey accelerates, coasts to a stop and pivots on opposite tracks',()=>{
    const s=start();
    assert.ok(s.drive(.1,forward));
    const initial=s.motor.speed;
    s.drive(2,forward);
    assert.ok(s.motor.speed>initial&&initial>0);
    const before=s.forward;
    s.drive(2);
    assert.ok(s.forward>before);
    assert.equal(s.moving,false);
    near(s.beltTravel.left,s.forward);
    near(s.beltTravel.right,s.forward);
    const stopped=s.forward;
    s.drive(2,turn);
    assert.ok(s.heading>0);
    near(s.beltTravel.left-stopped,stopped-s.beltTravel.right);
    near(s.forward,stopped);
    near(s.left,0);
    s.drive(2);
    assert.equal(s.moving,false);
    assert.equal(s.drive(1),false);
  });

  test(year+' · no latent motion or spinning tracks at a wall or a held mark',()=>{
    const s=start();
    s.drive(40,reverse);
    s.drive(4,reverse);
    assert.equal(s.moving,false);
    assert.equal(s.limit,true);
    near(s.forward,-YARD_LIMIT);
    near(s.beltTravel.left,-YARD_LIMIT);
    s.drive(60,forward);
    assert.equal(s.limit,false);
    assert.ok(s.arrived);
    near(s.forward,.985);
    near(s.beltTravel.right,.985);
    assert.equal(s.drive(.5,forward),false);
    assert.equal(s.drive(.5,turn),false);
    assert.equal(s.moving,false);
    assert.ok(s.record(meter(s)));
    s.reset();
    assert.deepEqual(s,start());
  });

  test(year+' · automatic survey reaches every mark at both normal and accelerated frame intervals',()=>{
    let expected;
    for(const dt of [1/60,.125,.72,1.92]){
      const s=start();
      for(let elapsed=0;elapsed<150&&!s.done;elapsed+=dt){
        if(s.arrived){
          assert.equal(s.moving,false);
          assert.ok(s.record(meter(s)));
          continue;
        }
        if(s.action==='align') s.turning=true;
        s.drive(dt,s.turning?null:forward);
        s.observe(meter(s));
      }
      assert.deepEqual(s.log,[137,80,15]);
      assert.equal(s.peak,137);
      assert.equal(s.moving,false);
      expected ??= s.beltTravel;
      near(s.beltTravel.left,expected.left);
      near(s.beltTravel.right,expected.right);
    }
  });
}

for(const first of [true,false]){
  const year=first?1986:1987;
  test(year+' · survey keeps a metric log for each leg, including a manual detour',()=>{
    const s=Object.assign(new Survey(first),{on:true});
    near(s.remaining,(1.1-.115)*s.metres);
    s.drive(2,reverse);s.drive(2);
    assert.ok(s.reverseDistance>0);
    for(let i=0;i<500&&!s.done;i++){
      if(s.arrived){
        assert.equal(s.record(NaN),false);
        assert.equal(s.record(meter(s)),true);
      }else{
        if(s.action==='align')s.turning=true;
        s.drive(.5,s.turning?null:forward);
      }
    }
    assert.ok(s.done&&s.turnDegrees>180);
    near(s.remaining,0);
    near(s.legs.reduce((sum,l)=>sum+l.distance,0),s.distance);
    near(s.legs.reduce((sum,l)=>sum+l.seconds,0),s.driveSeconds);
    assert.ok(s.driveSeconds>0);
    near(s.legs[0].distance,.985*s.metres+2*s.reverseDistance);
    assert.deepEqual(s.legs.map(l=>l.reading),s.log);
    assert.doesNotMatch(s.reportLines().join('\n'),/NaN|undefined|Infinity/);
  });
  test(year+' · positive cross-track error is to the left of the current guide line',()=>{
    const s=Object.assign(new Survey(first),{on:true});
    s.rotate(Math.PI/2);s.travel(.16);
    near(s.bearing,90);near(s.crossTrack,.16*s.metres);
    s.rotate(-Math.PI);s.travel(.28);
    near(s.bearing,-90);near(s.crossTrack,-.12*s.metres);
    near(s.maxDeviation,.16*s.metres);
  });
}

test('A near-miss maintains track speed instead of applying the arrival brake',()=>{
  const s=Object.assign(new Survey(),{on:true});
  s.rotate(Math.PI/2);s.travel(.1151);s.rotate(-Math.PI/2);
  assert.equal(s.entryDistance(1),Infinity);
  s.drive(2,forward);
  const speed=s.motor.speed;
  s.drive(15,forward);
  assert.ok(s.forward>1.1&&!s.arrived);
  near(s.motor.speed,speed);
});
