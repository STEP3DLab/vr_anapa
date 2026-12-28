import {Cleanup,disposal,obstacles} from './cleanup.js?v=215';
import {createRoof} from './roof-scene.js?v=215';

// Adapter between the vehicle's actual joints, the roof and the console.
export function roofControls(T, first, yard, model, metresPerUnit, refresh) {
  const work=new Cleanup(first,metresPerUnit);
  let environment,open=false,animation=null;
  const pin=first?model.grab:model.gripper;
  const hand=new T.Vector3(),sign=first?1:-1;
  // Measure the cutting edge of the current rigid tool, after linkage animation.
  const blade=first?model.scoop.getObjectByName('Светлая кромка ножа'):model.blade;
  const edgeBox=new T.Box3(), bladeTip=first?-5:10.1;
  const angles=first?{
    claw:['grab',5,32],arm:['boom',0,17],bucket:['loader',0,13]
  }:{
    claw:['claw',-8,19],arm:['arm',4,-9],bucket:['bucket',-8.25,15]
  };
  function ratio(pose,key){
    const [joint,a,b]=angles[key];
    return (pose[joint]-a)/(b-a);
  }
  function set(pose,key,t){
    const [joint,a,b]=angles[key];
    pose[joint]=a+(b-a)*t;
  }
  function reset(pose){
    animation=null;work.reset();
    Object.assign(pose,{yaw:90,track:0,tip:first?-5:0},first?{grabAzimuth:0}:{wrist:90,roll:0});
    set(pose,'bucket',1);set(pose,'claw',1);set(pose,'arm',0);
  }
  function enable(active){
    open=active;animation=null;
    if(active&&!environment){
      environment=createRoof(T,work,refresh);
      environment.root.scale.set(sign,1,-sign);
      environment.root.position.y=first?.12:.136;
      yard.add(environment.root);
    }
    for(const o of yard.children)o.visible=(o===environment?.root)===active;
  }
  function sync(pose){
    if(!open)return;
    pin.getWorldPosition(hand);
    if(blade){
      edgeBox.setFromObject(blade,true);
      work.lip=first?edgeBox.max.x:-edgeBox.min.x;
      work.width=(edgeBox.max.z-edgeBox.min.z)*.5;
      work.gap=Math.max(0,edgeBox.min.y-environment.root.position.y);
    }
    work.tool({x:sign*hand.x,z:-sign*hand.z,y:Math.max(0,hand.y-(first?2.09:1.79))},
      ratio(pose,'claw'),ratio(pose,'arm'));
    const f=work.frame,c=Math.cos(f.angle),s=Math.sin(f.angle);
    yard.position.set(-sign*(f.x*c+f.z*s),0,sign*(f.z*c-f.x*s));
    yard.rotation.y=-f.angle;
    environment.update();
  }
  function state(pose){
    if(work.done)return 'complete';
    if(work.falling)return 'fall';
    if(work.delivered)return work.gap>.038?'lower':'sweep';
    if(!work.holding)return work.clawOpen?'grab':'reopen';
    if(animation?.placing||animation?.opening)return 'release';
    if(ratio(pose,'arm')<.9)return 'lift';
    return work.overBin&&(!work.aligned||work.frame.x>=2.55-1e-8)?'release':'carry';
  }
  function drive(pose,dt,throttle,steer=0,assist=false){
    if(work.done)return;
    const target=assist&&work.aligned&&!steer?
      (work.holding?2.55:7-work.lip):Infinity;
    pose.track+=work.move(dt,throttle,steer,work.gap<.30,target)/.015;
  }
  function command(pose,kind){
    const action={reopen:['claw',1],grab:['claw',0],lift:['arm',1],release:['claw',1],lower:['bucket',0]}[kind];
    if(kind==='carry'||kind==='sweep'){
      const end=work.aligned?(work.holding?2.55:7-work.lip):work.frame.x+.16;
      animation={key:'travel',end,t:0};
      return true;
    }
    if(kind==='release'&&work.overBin){
      // Seat the load gently before opening. The operator can still open at
      // full height manually, in which case the same free-fall law applies.
      animation={key:'arm',from:ratio(pose,'arm'),to:first?.15:.27,t:0,placing:true};
      return true;
    }
    if(!action)return false;
    animation={key:action[0],from:ratio(pose,action[0]),to:action[1],tip:pose.tip,t:0};
    return true;
  }
  function advance(pose,dt){
    const fall=work.gravity(dt);
    if(!animation)return fall;
    const a=animation;
    if(a.key==='travel'){
      a.t+=dt;
      pose.track+=work.move(dt,1,0,work.gap<.30,a.end)/.015;
      if(a.t>96||!work.motor.speed||work.done||work.holding&&work.overBin&&!work.aligned){animation=null;work.motor.stop()}
      return true;
    }
    a.t=Math.min(1,a.t+dt/({claw:3.2,arm:5,bucket:4}[a.key]));
    set(pose,a.key,a.from+(a.to-a.from)*a.t*a.t*(3-2*a.t));
    if(a.key==='bucket')pose.tip=a.tip+(bladeTip-a.tip)*a.t*a.t*(3-2*a.t);
    if(a.t===1){
      if(a.placing)animation={key:'claw',from:ratio(pose,'claw'),to:1,t:0,opening:true};
      else if(a.opening&&work.delivered)animation={key:'arm',from:ratio(pose,'arm'),to:1,t:0};
      else animation=null;
    }
    return true;
  }
  return {get sky(){return environment?.sky},work,reset,enable,sync,state,drive,command,advance,
    cancel(){animation=null},get travelling(){return animation?.key==='travel'},get busy(){return !!animation},get active(){return open},
    focus(){return hand.clone().add(new T.Vector3(0,first?-.95:-.77,0))}};
}

export function paintPlan(canvas,work){
  const c=canvas.getContext('2d'),f=work.frame;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
  c.translate(77,65);c.scale(12,12);
  c.strokeStyle='#40566d';c.lineWidth=.07;
  for(let x=-6;x<=10;x+=2)c.strokeRect(x,-5,2,10);
  c.fillStyle='#637a8f';for(const [x,z,w,d] of obstacles)c.fillRect(x-w/2,z-d/2,w,d);
  c.fillStyle='#c0872e';c.fillRect(disposal.min,-disposal.half,disposal.max-disposal.min,2*disposal.half);
  c.fillStyle='#4bdef5';c.fillRect(work.bin.x-.45,work.bin.z-.45,.9,.9);
  c.beginPath();c.strokeStyle=work.tether.force>140?'#ff785c':'#f0c870';c.lineWidth=.14;
  for(const p of work.tether.points)c.lineTo(p.x,p.z);
  c.stroke();
  c.fillStyle='#fff';for(const p of work.rocks)c.fillRect(p.x-.15,p.z-.15,.3,.3);
  c.fillStyle='#ffba4a';c.fillRect(work.load.x-.26,work.load.z-.26,.52,.52);
  c.translate(f.x,f.z);c.rotate(f.angle);c.fillStyle='#83ffe1';
  c.beginPath();c.moveTo(1,0);c.lineTo(-.7,.58);c.lineTo(-.42,0);c.lineTo(-.7,-.58);c.fill();
}
