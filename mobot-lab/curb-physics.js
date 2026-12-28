import {curbProfile} from './curb-profile.js';

// A hypothesis for a training exercise. The CAD poses set the track profile,
// pin locus and the transport position of the loader. Neither mass breakdown
// nor curb dimensions are archival data. +X is travel, Y is up, Z is lateral.
const {sin,cos,tan,abs,min,max,sqrt,PI}=Math, rad=PI/180;
const clamp=(x,a,b)=>max(a,min(b,x));
const approach=(x,goal,d)=>x+clamp(goal-x,-d,d);
const raisedBlade=[
  // lower envelope of the raised loader, including the rear of the scoop
  [[1.13,.498],[1.53,.498],[1.987,.878]],
  [[.807,.701],[1.076,.701],[1.405,.970]]
];
export function course(first){
  const unit=first?1:.747,track=curbProfile(first);
  const h=.12/unit,top=.16/unit;
  // At the instructor stop the portion of the straight run between near
  // and far pins is precisely the width of the stone when the body levels.
  const far=first?.135:.088,near=far-top;
  function endAngle(u,sign){
    let lo=0,hi=.77;
    for(let i=0;i<34;i++){
      const a=sign*(lo+hi)*.5;
      if(h-u*sin(a)+track.support(tan(a)).y>0)lo=abs(a);else hi=abs(a);
    }
    return sign*lo;
  }
  const up=endAngle(near,1),down=endAngle(far,-1);
  return {first,unit,h,top,track,near,far,up,down,stop:-top-near*cos(up),
    start:first?-2.48:-2.57,end:first?1.67:1.55,
    nominalSpeed:(first?.24:.25)/3.6,maxSwing:first?152:118};
}

// Normalized mass groups. Lengths measured in the v31 and v44 models at the
// poses below. The fixed group includes the unmoving front bucket and turret
// axis. The other two centres move with the actual azimuth of the boom.
export function rig(first,degrees){
  const a=degrees*rad,dir=first?1:-1;
  const base=first?.29:.14,reach=first?1.52707:1.05219;
  const arm=first?.094:.10,grip=first?.061:.079;
  const fixed=1-arm-grip;
  const radius=reach*(arm*.53+grip);
  const cx=fixed*(first?.025:.058)+base*(arm+grip)-radius*cos(a);
  const cy=fixed*(first?.575:.513)+arm*(first?1.97:1.385)+grip*(first?1.46:1.075);
  const cz=dir*radius*sin(a);
  return {cx,cy,cz,base,reach,gripX:base-reach*cos(a),gripZ:dir*reach*sin(a)};
}
export function armPose(first,swing){
  return first?{yaw:swing,loader:16,tip:25,boom:12,grab:6,grabAzimuth:0,track:0}
    :{yaw:180-swing,arm:0,wrist:90,claw:4,bucket:25.75,tip:-12,roll:0,track:0};
}

// Under traction, keep at least one foot on the roof and the other on the
// curb if the belt overlaps it. This includes the sloping entry shoes and
// the round return wheels, with no artificial wedge beneath the machine.
function onRoof(cfg,x,direction){
  const {track,top,h}=cfg;
  function gap(a){
    const t=tan(a),low=track.support(t),over=track.support(t,-top-x,-x);
    return over?over.y-low.y-h:Infinity;
  }
  if(gap(0)>=0)return {pitch:0,y:0};
  let l=0,r=.77;
  for(let i=0;i<24;i++){
    const m=(l+r)/2;
    if(gap(direction*m)<0)l=m;else r=m;
  }
  const pitch=direction*r;
  return {pitch,y:-track.support(tan(pitch)).y};
}
export class Crossing {
  constructor(first=true){this.cfg=course(first);this.nominal=false;this.reset()}
  reset(){
    this.x=this.cfg.start;this.y=this.pitch=this.omega=this.v=this.travel=this.age=0;
    this.swing=this.slew=this.tool=this.duration=this.impact=0;
    this.phase='approach';this.crossed=false;
    this.report();
  }
  stage(s){if(s!==this.phase){this.phase=s;this.age=0}}
  report(){
    const {first,h,top}=this.cfg,a=this.pitch,cs=cos(a),sn=sin(a);
    const m=this.mass=rig(first,this.swing);
    this.cgX=this.x+m.cx*cs-m.cy*sn;
    this.cy=this.y+m.cx*sn+m.cy*cs;this.cz=m.cz;
    this.edge=this.crossed?0:-top;this.lever=this.cgX-this.edge;
    // The front bucket is fixed throughout the manoeuvre.
    this.gap=min(...raisedBlade[first?0:1].map(([x,y])=>{
      const wx=this.x+x*cs-y*sn;
      return this.y+x*sn+y*cs-(wx>=-top&&wx<=0?h:0);
    }));
  }
  drive(dt,cmd){
    const c=this.cfg,leaving=this.phase==='exit';
    const dir=cmd==='go'?1:cmd==='back'&&!leaving?-1:0;
    const target=leaving?c.end:c.stop;
    const accel=(this.nominal?.20:1.1)/c.unit;
    const speed=(this.nominal?c.nominalSpeed:.56)/c.unit;
    const left=max(0,target-this.x),brake=sqrt(2*accel*left);
    // Ease down on the steep parts where only a few shoes are in contact.
    const factor=leaving?(this.x<c.track.rear+.25?.60:1):this.x>-.98?.61:1;
    this.v=approach(this.v,dir>0?min(brake,speed*factor):dir*.58*speed,accel*dt);
    const prev=this.x;
    this.x=clamp(prev+this.v*dt*cos(this.pitch),c.start,target);
    if(this.x<=c.start)this.v=0;
    if(target-this.x<1e-6){this.v=0;this.x=target}
    this.travel+=(this.x-prev)/cos(this.pitch);
    Object.assign(this,onRoof(c,this.x,leaving?-1:1));
    if(leaving){
      if(this.x===target)this.stage('done');
    }else if(this.x===target){
      this.pitch=c.up;this.y=c.h-c.near*sin(c.up);
      this.stage('balance');
    }else this.stage(this.pitch>1e-5?'climb':'approach');
  }
  rock(dt,cmd){
    const c=this.cfg;
    // Limit turntable motion independently from chassis motion.
    const rate=cmd==='swing'?1:cmd==='return'?-1:0;
    const maxRate=this.nominal?13:32;
    this.slew=approach(this.slew,rate*maxRate,dt*maxRate*3.5);
    this.swing=clamp(this.swing+dt*this.slew,0,c.maxSwing);
    if(this.swing===0||this.swing===c.maxSwing)this.slew=0;
    this.tool=abs(this.slew)/maxRate;
    const {cx,cy}=rig(c.first,this.swing);
    // With no track advance the body rocks about the entry corner. On a
    // level top the contact changes to a patch and then the departure edge.
    // Loss of support depends on the gravity moment, never on a yaw trigger.
    if(this.pitch===0){
      this.crossed=cx>c.far||(cx>=c.near&&this.crossed);
      if(cx>=c.near&&cx<=c.far)this.omega=0;
    }else this.crossed=this.pitch<0;
    const u=this.crossed?c.far:c.near;
    const arm=(cx-u)*cos(this.pitch)-cy*sin(this.pitch);
    const inertia=(c.first?.65:.56)**2+(cx-u)**2+cy**2;
    if(this.pitch!==0||cx<c.near||cx>c.far){
      this.omega+=(-9.81/c.unit*arm/inertia-2.7*this.omega)*dt;
      const next=this.pitch+this.omega*dt;
      if((this.pitch>0&&next<=0)||(this.pitch<0&&next>=0)){
        this.pitch=0;this.omega=0;
        this.crossed=cx>c.far;
      }else if(next>=c.up){
        this.pitch=c.up;this.omega=0;
      }else if(next<=c.down){
        this.impact=min(1,abs(this.omega));this.pitch=c.down;this.omega=0;
        this.stage('exit');this.slew=0;
      }else this.pitch=next;
    }
    const pin=this.crossed?c.far:c.near;
    this.x=(this.crossed?0:-c.top)-pin*cos(this.pitch);
    this.y=c.h-pin*sin(this.pitch);
    if(this.phase!=='exit')this.stage(this.pitch<c.up-1e-6?'pivot':'balance');
  }
  step(dt,cmd){
    if(this.phase==='done')return;
    this.age+=dt;this.duration+=dt;this.tool=0;
    if(this.phase==='balance'||this.phase==='pivot')this.rock(dt,cmd);
    else this.drive(dt,cmd);
    this.report();
  }
  automatic(){
    switch(this.phase){
      case 'approach':case 'climb':return this.duration>.7?'go':'';
      case 'balance':return this.age>1.55?'swing':'';
      case 'pivot':return 'swing';
      case 'exit':return this.age>1.25?'go':'';
      default:return '';
    }
  }
  advance(t,cmd=''){
    this.impact=0;
    for(let rest=t;rest>1e-8;rest-=1/120)this.step(min(rest,1/120),cmd==='auto'?this.automatic():cmd);
  }
}

// Review frames are solver states, not interpolated poses. Releasing a paused
// frame to the operator must preserve both drive and angular momentum.
export const trialAngles=[90,106,118];
export function crossingFilm(first=true,nominal=false,angle=0){
  if(angle&&!trialAngles.includes(angle))throw new RangeError('Unsupported trial angle');
  const sim=new Crossing(first),frames=[],cues={},fps=30;
  sim.nominal=nominal;
  const capture=()=>{
    if(cues[sim.phase]===undefined)cues[sim.phase]=frames.length;
    const {x,y,pitch,omega,v,travel,age,swing,slew,tool,duration,impact,phase,crossed}=sim;
    frames.push({x,y,pitch,omega,v,travel,age,swing,slew,tool,duration,impact,phase,crossed});
  };
  if(angle){
    // Identical instructor stop, identical unloaded turn. Symmetric ramp-up
    // and coast-down under the slew limiter give the requested final angle.
    while(sim.phase!=='balance'&&sim.duration<120)sim.step(1/120,sim.automatic());
    if(sim.phase!=='balance')throw Error('Missing stop');
    sim.duration=0;
    const release=.5+angle/(nominal?13:32);
    let elapsed=0;
    do{
      capture();
      const until=elapsed+1/fps;
      while(elapsed<until-1e-10){
        const stop=elapsed<.5?.5:elapsed<release?release:Infinity;
        const to=min(until,stop);
        sim.advance(to-elapsed,elapsed<.5||elapsed>=release?'':'swing');
        elapsed=to;
      }
      // Allow the chassis to settle without adding any drive command.
    }while(elapsed<release+6&&(elapsed<release+.6||sim.slew||sim.omega||
      (sim.phase==='pivot'&&(sim.cgX>0||sim.cgX< -sim.cfg.top))));
    capture();
  }else{
    capture();
    while(sim.phase!=='done'&&sim.duration<120){
      sim.advance(1/fps,'auto');capture();
    }
    if(sim.phase!=='done')throw Error('Missing finish');
  }
  const last=frames.length-1,final=frames[last];
  return {angle,fps,cues,last,final,
    seek(run,index){
      if(run.cfg.first!==first)throw new Error('Vehicle mismatch');
      const frame=frames[clamp(Math.round(index)||0,0,last)];
      Object.assign(run,frame,{nominal,impact:0});
      run.report();
    },
    // A manually driven passage has its own clock. Locate the corresponding
    // part of the demonstration by pose, not by elapsed operator time.
    locate(run){
      const k=run.phase,from=cues[k]??0;
      const value=p=>k==='pivot'?-p.pitch:k==='balance'?p.swing:p.x;
      let l=from,r=last;
      while(l<r){
        const m=(l+r)>>1;
        if(frames[m].phase===k&&value(frames[m])<value(run))l=m+1;
        else r=m;
      }
      return frames[l].phase===k?l:max(from,l-1);
    }
  };
}
