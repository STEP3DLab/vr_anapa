// Nominal limits from Kulgildinov et al., table 7.1. Surface and motor
// response constants are simulation assumptions, not measured curves.
export const gravityMS=9.81;
export class Tracks {
  constructor(first){
    this.maxSpeed=(first?.24:.25)/3.6;
    this.pull=first?4000:5200;
    this.mass=first?450:580;
    this.capacity=first?88:100;
    this.gauge=first?1.184:.8442*.747;
    this.grip=first?.62:.35;
    this.stop();
  }
  stop(){this.left=this.right=this.force=this.slip=this.effort=0}
  get speed(){return (this.left+this.right)/2}
  step(dt,throttle,steer,payload=0,pushed=0,drag=0){
    const mass=this.mass+payload;
    const available=Math.min(this.pull,mass*gravityMS*this.grip);
    const demand=drag+gravityMS*(mass*(.048+.11*Math.abs(steer))+.64*pushed);
    const load=Math.min(1,demand/available);
    this.slip=Math.max(0,load-.45)/.55;
    this.force=throttle||steer?Math.min(demand,available):0;
    const limit=this.maxSpeed*(1-load**2);
    this.effort=(throttle||steer)?load:0;
    const approach=(v,t)=>{
      const target=limit*Math.max(-1,Math.min(1,t));
      const accel=(v*t<=0||Math.abs(target)<Math.abs(v))?.26:.15;
      const dv=dt*accel*available/this.pull*this.mass/(mass+pushed);
      return v+Math.max(-dv,Math.min(dv,target-v));
    };
    this.left=approach(this.left,throttle-steer);
    this.right=approach(this.right,throttle+steer);
    return {distance:this.speed*dt,angle:(this.right-this.left)*dt/this.gauge*.82};
  }
}
