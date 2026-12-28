// Planar, quasi-static line. Only the section laid on the training roof is
// modelled. The feed resistance, stiffness and stop thresholds are estimates.
const links=44;
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const anchor={x:-5.72,z:-1.45};
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function project(p,boxes,rocks){
  p.x=clamp(p.x,-5.88,9.88);p.z=clamp(p.z,-4.7,4.7);
  for(const [x,z,w,d] of boxes){
    const dx=p.x-x,dz=p.z-z;
    const u=w/2+.065-Math.abs(dx),v=d/2+.065-Math.abs(dz);
    if(u>0&&v>0){
      if(u<v)p.x+=Math.sign(dx||1)*u;
      else p.z+=Math.sign(dz||1)*v;
    }
  }
  for(const r of rocks){
    const dx=p.x-r.x,dz=p.z-r.z,limit=r.r+.065;
    if(dx*dx+dz*dz>=limit*limit)continue;
    const d=Math.hypot(dx,dz);
    p.x=r.x+limit*(d?dx/d:1);p.z=r.z+limit*(d?dz/d:0);
  }
}
export class Tether{
  constructor(first,scale){
    this.first=first;
    this.scale=scale;
    this.locked=false;
    this.force=0;
    const end=this.end({x:0,z:0,angle:0});
    this.points=Array.from({length:links+1},(_,i)=>{
      const t=i/links;
      return {x:anchor.x+t*(end.x-anchor.x),z:anchor.z+t*(end.z-anchor.z)+.49*Math.sin(2*Math.PI*t)};
    });
    this.paid=this.arc();
  }
  end(frame){
    const x=this.first?-1.65:-1.85,z=this.first?-.312:-.48039;
    const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
    return {x:frame.x+c*x-s*z,z:frame.z+s*x+c*z};
  }
  // Project tension onto the motion of the rear cable outlet. The last
  // segment, not the straight line to the anchor, determines the direction.
  // Payout can oppose a pivot as well as a translation. A slack cable cannot
  // push the chassis. Convert resisting power to equivalent tractive force.
  drag(frame,throttle,steer,gauge){
    if(!this.force||(!throttle&&!steer))return 0;
    const a=this.points[links-1],b=this.points[links],d=length(a,b);
    if(d<1e-8)return 0;
    const rate=2*steer*this.scale/gauge;
    const vx=throttle*Math.cos(frame.angle)-rate*(b.z-frame.z);
    const vz=throttle*Math.sin(frame.angle)+rate*(b.x-frame.x);
    const velocity=(b.x-a.x)*vx+(b.z-a.z)*vz;
    return this.force*Math.max(0,velocity)/(d*(Math.abs(throttle)+Math.abs(steer)));
  }
  arc(){
    let sum=0;
    for(let i=1;i<=links;i++)sum+=length(this.points[i-1],this.points[i]);
    return sum*this.scale;
  }
  // Solve the candidate route before committing a chassis step. Local
  // friction preserves bends behind the robot and lets slack collect on return.
  follow(frame,boxes,rocks){
    const before=this.points,previous=this.arc();
    const p=before.map(q=>({...q}));
    p[links]=this.end(frame);
    const rest=this.paid/(links*this.scale);
    for(let pass=0;pass<6;pass++){
      for(let j=1;j<=links;j++){
        const i=pass%2?j:links+1-j;
        const a=p[i-1],b=p[i],d=length(a,b);
        if(d<=rest)continue;
        const f=(d-rest)/d*(i===1||i===links?1:.5);
        const dx=(b.x-a.x)*f,dz=(b.z-a.z)*f;
        if(i>1){a.x+=dx;a.z+=dz}
        if(i<links){b.x-=dx;b.z-=dz}
      }
      for(let i=1;i<links;i++)project(p[i],boxes,rocks);
    }
    this.points=p;
    const arc=this.arc();
    const stretch=Math.max(0,arc-this.paid);
    const limit=this.locked?this.paid:11;
    const excess=Math.max(0,arc-limit);
    this.force=Math.min(260,Math.round(3*arc+Math.min(32,stretch*1700)+excess*1250));
    if(excess>.15&&arc>previous){
      this.points=before;return false;
    }
    if(!this.locked)this.paid=Math.max(this.paid,Math.min(limit,arc-.012));
    return true;
  }
}
