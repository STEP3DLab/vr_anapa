// Nominal limits from Kulgildinov et al., table 7.1. Surface and motor
// response constants are simulation assumptions, not measured curves.
export const gravityMS=9.81;
const clamp=x=>Math.max(-1,Math.min(1,x));

// Piecewise constant acceleration followed by cruising. A reversing motor
// first dissipates its current motion and only then develops opposite thrust.
// Integrate the *area* under its speed curve, including a partial final ramp.
function ramp(v,target,dt,accel,brake){
  let travel=0;
  if(v*target<0){
    const t=Math.min(dt,Math.abs(v)/brake);
    const end=Math.sign(v)*Math.max(0,Math.abs(v)-brake*t);
    travel=(v+end)*t/2;
    v=end;
    dt-=t;
  }
  const rate=Math.abs(target)<Math.abs(v)?brake:accel;
  const time=Math.abs(target-v)/rate;
  const end=dt>=time?target:v+Math.sign(target-v)*rate*dt;
  return {end,travel:travel+(v+end)*Math.min(time,dt)/2+end*Math.max(0,dt-time)};
}

export class Tracks {
  constructor(first){
    this.maxSpeed=(first?.24:.25)/3.6;
    this.pull=first?4000:5200;
    this.mass=first?450:580;
    this.capacity=first?88:100;
    this.gauge=first?1.184:.8442*.747;
    this.grip=first?.62:.35;
    this.yawEfficiency=.82;
    this.stop();
  }
  stop(){this.left=this.right=this.force=this.slip=this.effort=0}
  get speed(){return (this.left+this.right)/2}
  get yawRate(){return (this.right-this.left)*this.yawEfficiency/this.gauge}
  get braking(){return .26*Math.min(1,this.mass*gravityMS*this.grip/this.pull)}
  // Allow for one complete control interval before the next brake
  // command. Solve v*dt + v²/(2*a) = gap in metres for the speed request.
  approachLimit(gap,dt,pushed=0){
    const a=this.braking*this.mass/(this.mass+pushed);
    const v=Math.sqrt((a*dt)**2+2*a*Math.max(0,gap))-a*dt;
    return Math.min(1,v/this.maxSpeed);
  }
  resistance(steer,payload,pushed,drag){
    const mass=this.mass+payload;
    const available=Math.min(this.pull,mass*gravityMS*this.grip);
    const demand=drag+gravityMS*(mass*(.048+.11*Math.abs(steer))+.64*pushed);
    return {mass,available,demand};
  }
  step(dt,throttle,steer,payload=0,pushed=0,drag=0){
    if(!(dt>0)||!Number.isFinite(dt))return {distance:0,angle:0,leftTravel:0,rightTravel:0};
    throttle=clamp(throttle);
    steer=clamp(steer);
    const {mass,available,demand}=this.resistance(steer,payload,pushed,drag);
    const load=Math.min(1,demand/available);
    this.effort=(throttle||steer)?load:0;
    this.force=available*this.effort;
    this.slip=Math.max(0,this.effort-.5)/.5;
    const limit=this.maxSpeed*(1-load**2);
    const response=available/this.pull*this.mass/(mass+pushed);
    const l=ramp(this.left,limit*clamp(throttle-steer),dt,.15*response,.26*response);
    const r=ramp(this.right,limit*clamp(throttle+steer),dt,.15*response,.26*response);
    this.left=l.end;
    this.right=r.end;
    const spin=1+.22*this.slip;
    return {
      distance:(l.travel+r.travel)/2,
      angle:(r.travel-l.travel)*this.yawEfficiency/this.gauge,
      leftTravel:l.travel*spin,rightTravel:r.travel*spin
    };
  }
}
