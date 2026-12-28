import {pushDebris,settleDebris} from './debris.js';
import {Tether} from './tether.js';
import {Tracks,gravityMS} from './traction.js';
// Planar, swept collision model for the teaching scene. Units match the meshes,
// not surveyed metres. Forward is +x and the left side of the robot is +z.
export const roofBounds = [-6, 10, -5, 5];
export const disposal = {min:6.65,max:8.55,half:1.55};
export const obstacles = [
  [-3.6,2.1,1.9,1.25,'Вентиляционная шахта'],
  [4.1,-3.45,2.3,1.15,'Вентиляционная шахта'],
  [6.8,3.55,2.6,1.35,'Плиты перекрытия'],
  [-1,-3.98,2.7,.74,'Трубопровод'],
  [-1.5,3.85,2.8,.85,'Завал']
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inStrip=p=>p.x-p.r>=disposal.min&&p.x+p.r<=disposal.max&&Math.abs(p.z)+p.r<=disposal.half;
export function localPoint(frame,x,z){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return {x:frame.x+c*x-s*z,z:frame.z+s*x+c*z};
}
export function relative(frame,p){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return {x:(p.x-frame.x)*c+(p.z-frame.z)*s,z:(p.z-frame.z)*c-(p.x-frame.x)*s};
}
export function roofContact(p,r){
  const [x0,x1,z0,z1]=roofBounds;
  if(p.x-r<=x0||p.x+r>=x1||p.z-r<=z0||p.z+r>=z1)return 'Парапет';
  for(const [x,z,w,d,label] of obstacles){
    const dx=Math.max(0,Math.abs(p.x-x)-w/2),dz=Math.max(0,Math.abs(p.z-z)-d/2);
    if(Math.hypot(dx,dz)<r)return label;
  }
  return '';
}
export class Cleanup {
  constructor(first,metresPerUnit=1){
    this.metres=metresPerUnit;
    this.first=first;
    
    this.pickup=first?{x:.29,z:-1.62}:{x:.14,z:1.10};
    this.bin={x:this.pickup.x+2.55,z:this.pickup.z};
    this.reset();
  }
  reset(){
    this.lip=this.first?1.956:1.59;
    this.width=this.first?.749:.523;
    this.gap=.002;
    this.beltTravel={left:0,right:0};
    this.distance=this.maxForce=this.impacts=this.landingSpeed=0;
    this.tether=new Tether(this.first,this.metres);
    this.motor=new Tracks(this.first);
    this.loadKg=64;
    this.gripOffset=null;
    this.clawOpen=true;
    this.pushed=0;
    this.frame={x:0,z:0,angle:0};
    this.load={...this.pickup,y:0};
    this.holding=false;
    this.delivered=false;
    this.falling=false;
    this.velocity=0;
    this.blocked='';
    this.hits=0;
    this.rocks=Array.from({length:9},(_,i)=>({
      mass:10+2*(i%4),spin:0,x:4.62+Math.floor(i/3)*.52+.094*Math.sin(i*2),z:(i%3-1)*.34+.024*Math.cos(i*3),r:.125+(i%4)*.009
    }));
  }
  get count(){return this.rocks.filter(inStrip).length}
  get done(){return this.delivered&&this.count===this.rocks.length}
  get overBin(){return Math.abs(this.load.x-this.bin.x)<.263&&Math.abs(this.load.z-this.bin.z)<.249}
  get aligned(){return Math.abs(this.frame.angle)<.015&&Math.abs(this.frame.z)<.06}
  // The actual pin position is read after the articulated model has moved.
  tool(pin,opening,lift){
    const at=localPoint(this.frame,pin.x,pin.z);
    if(this.holding&&opening>.55){
      this.gripOffset=null;
      this.holding=false;
      this.falling=true;
      this.velocity=0;
    }
    if(opening>.55)this.clawOpen=true;
    if(this.clawOpen&&opening<.32){
      this.clawOpen=false;
      if(!this.delivered&&!this.holding&&!this.falling&&lift<.22&&dist(this.load,at)<.2){
        if(this.loadKg>this.motor.capacity){this.blocked='Превышена грузоподъёмность';return}
        this.blocked='';
        this.holding=true;
        this.gripOffset={x:this.load.x-at.x,z:this.load.z-at.z,y:this.load.y-pin.y};
      }
    }
    if(this.holding){
      const o=this.gripOffset;
      this.load.x=at.x+o.x;this.load.z=at.z+o.z;this.load.y=Math.max(0,pin.y+o.y);
    }
  }
  gravity(dt){
    if(!this.falling)return false;
    const g=gravityMS/this.metres;
    const support=this.overBin?.035:0,fall=Math.max(0,this.load.y-support);
    const contact=2*fall/(this.velocity+Math.sqrt(this.velocity**2+2*g*fall)||1);
    const t=Math.min(dt,contact);
    this.load.y-=t*(this.velocity+.5*g*t);this.velocity+=t*g;
    if(dt>=contact){
      this.landingSpeed=this.velocity*this.metres;
      this.impacts++;this.load.y=support;this.velocity=0;this.falling=false;
      this.delivered=this.overBin;
    }
    return true;
  }
  obstruction(next){
    // Overlapping discs bound the tracks, the blade corners and the load.
    const probes=[[-.54,0,.59],[.12,0,.65],[.67,0,.59]];
    for(const z of [-1,0,1])probes.push([this.lip-.24,z*(this.width-.23),.31]);
    for(const [x,z,r] of probes){
      const p=localPoint(next,x,z);
      const hit=roofContact(p,r);
      if(hit)return hit;
      if(!this.holding&&!this.delivered&&dist(this.load,p)<r+.17)return 'Крупный обломок';
      if(dist(p,this.bin)<r+.31)return 'Приёмная площадка';
    }
    if(this.holding){
      const offset=relative(this.frame,this.load);
      const hit=roofContact(localPoint(next,offset.x,offset.z),.22);
      if(hit)return hit;
      if(this.load.y<.09)return 'Сначала поднимите стрелу';
    }
    for(const stone of this.rocks){
      const p=relative(next,stone);
      if(Math.abs(p.z)<.62&&p.x>-.95&&p.x<1.01)return 'Обломки у гусениц';
    }
    return '';
  }
  push(next,dt){return pushDebris(this,next,dt)}
  settle(dt){return settleDebris(this,dt)}
  // Limit substeps even under accelerated playback. No accumulated energy
  // is released on moving away from a wall.
  move(dt,throttle,steer,bladeDown,stopAt=Infinity){
    const n=Math.max(1,Math.ceil(dt*60));
    let total=0;
    for(let i=0;i<n;i++){
      if(!bladeDown||throttle<0)this.pushed=0;
      const {distance:metres,angle}=this.motor.step(dt/n,throttle,steer,this.holding?this.loadKg:0,this.pushed,throttle>0?this.tether.force:0);
      const distance=metres/this.metres;
      this.maxForce=Math.max(this.maxForce,this.motor.force);
      if(!distance&&!angle){this.settle(dt/n);continue}
      const remaining=stopAt-this.frame.x;
      const braking=distance>0&&remaining<=distance+1e-8;
      total+=this.drive(braking?Math.max(0,remaining):distance,angle,bladeDown,dt/n);
      if(this.blocked||braking||this.done){this.motor.stop();break}
    }
    return total;
  }
  drive(distance,turn,bladeDown,dt=0){
    const steps=Math.max(1,Math.ceil(Math.abs(distance)/.035),Math.ceil(Math.abs(turn)/.018));
    const was=this.blocked;
    this.blocked='';
    let moved=0;
    for(let i=0;i<steps;i++){
      const f=this.frame,ds=distance/steps;
      const da=turn/steps;
      const arc=da?ds*Math.sin(da/2)/(da/2):ds;
      const next={...localPoint({...f,angle:f.angle+da/2},arc,0),angle:f.angle+da};
      const hit=this.obstruction(next);
      const oldRocks=this.rocks,oldLoad=this.pushed;
      if(hit||(bladeDown&&(ds>0||turn)&&!this.push(next,dt/steps))){
        this.blocked=hit||'Завал упёрся в препятствие';
        if(!was)this.hits++;
        break;
      }
      if(dt&&(!bladeDown||ds<0&&!turn))this.settle(dt/steps);
      if(!this.tether.follow(next,obstacles,this.rocks)){
        this.rocks=oldRocks;this.pushed=oldLoad;
        this.blocked='Кабель натянут. Подайте кабель или сдайте назад.';
        break;
      }
      if(this.holding){
        const off=relative(f,this.load);
        Object.assign(this.load,localPoint(next,off.x,off.z));
      }
      const gauge=this.first?1.184:.8442;
      const spin=1+.22*this.motor.slip;
      this.beltTravel.left+=(ds-da*gauge/2)*spin;
      this.beltTravel.right+=(ds+da*gauge/2)*spin;
      this.distance+=Math.abs(ds)*this.metres;
      this.frame=next;
      moved+=ds;
    }
    return moved;
  }
}
