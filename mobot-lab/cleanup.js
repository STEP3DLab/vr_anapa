import {pushDebris,settleDebris} from './debris.js?v=215';
import {Tether} from './tether.js?v=215';
import {Tracks,gravityMS} from './traction.js?v=215';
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
const lowLoad='Сначала поднимите стрелу',lowRim='Поднимите груз над бортиком приёмника';
const format=(v,d=2)=>v.toFixed(d).replace('.',',');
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
    this.maxPushedKg=this.peakTension=this.loadedDistance=this.missedDrops=0;
    this.landingX=this.landingZ=this.impactEnergy=this.dropHeight=0;
    this.peakLift=this.maxImpactEnergy=this.peakEffort=this.cableStops=0;
    this.vx=this.vz=0;
    this.releaseY=null;
    this.grabHint='';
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
  get collectedKg(){return this.rocks.reduce((kg,p)=>kg+(inStrip(p)?p.mass:0),0)}
  inBin(p){return Math.abs(p.x-this.bin.x)<.263&&Math.abs(p.z-this.bin.z)<.249}
  get overBin(){return this.inBin(this.load)}
  // The receiving pad has a raised deck and a lip. Count only a fully
  // supported footprint; an edge landing remains available for another lift.
  support(p){
    if(this.inBin(p))return .035;
    const dx=Math.max(0,Math.abs(p.x-this.bin.x)-.465);
    const dz=Math.max(0,Math.abs(p.z-this.bin.z)-.455);
    return dx*dx+dz*dz<.16**2?.13:0;
  }
  reportLines(){
    return [
      '',
      'Перевозка и укладка',
      'Путь шасси с грузом   '+format(this.loadedDistance)+' м',
      'Наибольшая высота низа груза над кровлей   '+format(this.peakLift)+' м',
      'Падение при последней укладке   '+format(this.dropHeight*100,1)+' см',
      'Энергия при последнем касании   '+format(this.impactEnergy,1)+' Дж',
      'Наибольшая энергия удара   '+format(this.maxImpactEnergy,1)+' Дж',
      'Отклонение от центра приёмника   '+format(Math.hypot(this.landingX,this.landingZ)*100,1)+' см',
      'Выгрузки мимо площадки   '+this.missedDrops,
      '',
      'Расчистка и привод',
      'Масса мелких обломков в зоне   '+this.collectedKg+' кг',
      'Максимальная масса толкаемых обломков   '+this.maxPushedKg+' кг',
      'Максимальная нагрузка на привод   '+format(100*this.peakEffort,1)+' %',
      'Пиковое натяжение кабеля   '+this.peakTension+' Н',
      'Остановки из-за натяжения кабеля   '+this.cableStops
    ];
  }
  get aligned(){return Math.abs(this.frame.angle)<.015&&Math.abs(this.frame.z)<.06}
  // The actual pin position is read after the articulated model has moved.
  tool(pin,opening,lift){
    const at=localPoint(this.frame,pin.x,pin.z);
    if(this.holding&&opening>.55){
      this.gripOffset=null;
      this.holding=false;
      this.falling=true;
      this.velocity=0;
      this.releaseY=this.load.y;
      // Preserve the rigid-body velocity at the release point, including
      // the tangential component of a chassis pivot.
      const speed=this.motor.speed/this.metres,yaw=this.motor.yawRate;
      this.vx=speed*Math.cos(this.frame.angle)-yaw*(this.load.z-this.frame.z);
      this.vz=speed*Math.sin(this.frame.angle)+yaw*(this.load.x-this.frame.x);
    }
    if(opening>.55)this.clawOpen=true;
    const separation=dist(this.load,at);
    this.grabHint='';
    if(!this.delivered&&!this.holding&&!this.falling){
      if(separation>=.2){
        this.grabHint='Совместите захват с грузом. Смещение '+Math.round(separation*this.metres*100)+' см.';
      }else if(pin.y-this.load.y>.1||lift>=.22&&this.load.y<.1){
        this.grabHint='Груз под захватом. Опустите стрелу.';
      }else if(this.load.y-pin.y>.1){
        this.grabHint='Груз на бортике. Приподнимите захват.';
      }
    }
    if(this.clawOpen&&opening<.32){
      this.clawOpen=false;
      if(!this.delivered&&!this.holding&&!this.falling&&!this.grabHint){
        if(this.loadKg>this.motor.capacity){this.blocked='Превышена грузоподъёмность';return}
        this.blocked='';
        this.holding=true;
        const off=relative(this.frame,this.load);
        this.gripOffset={x:off.x-pin.x,z:off.z-pin.z,y:this.load.y-pin.y};
      }
    }
    if(this.holding){
      // A non-central grip is fixed in chassis coordinates, and rotates
      // with the chassis rather than snapping back at the next renderer sync.
      const o=this.gripOffset;
      Object.assign(this.load,localPoint(this.frame,pin.x+o.x,pin.z+o.z));
      this.load.y=Math.max(this.support(this.load),pin.y+o.y);
      this.peakLift=Math.max(this.peakLift,this.load.y*this.metres);
      if(this.blocked===lowLoad&&this.load.y>=.09||
         this.blocked===lowRim&&this.load.y>=.13)this.blocked='';
    }
  }
  gravity(dt){
    if(!this.falling||!(dt>0)||!Number.isFinite(dt))return false;
    const g=gravityMS/this.metres,p=this.load;
    // Solve the vertical contact time analytically. With horizontal drift,
    // resample the support envelope before each small step across the rim.
    const n=Math.max(1,Math.ceil(Math.hypot(this.vx,this.vz)*dt/.001));
    for(let i=0;i<n;i++){
      const support=this.support(p),fall=Math.max(0,p.y-support);
      const contact=2*fall/(this.velocity+Math.sqrt(this.velocity**2+2*g*fall)||1);
      const t=Math.min(dt/n,contact);
      const next={x:p.x+t*this.vx,z:p.z+t*this.vz};
      if(this.support(next)>p.y+1e-10||roofContact(next,.16)){
        this.vx=this.vz=0;
      }else Object.assign(p,next);
      p.y-=t*(this.velocity+.5*g*t);this.velocity+=t*g;
      const floor=this.support(p);
      if(p.y<=floor+1e-10){
        this.landingSpeed=Math.hypot(this.velocity,this.vx,this.vz)*this.metres;
        this.impactEnergy=.5*this.loadKg*this.landingSpeed**2;
        this.maxImpactEnergy=Math.max(this.maxImpactEnergy,this.impactEnergy);
        this.dropHeight=Math.max(0,(this.releaseY??floor)-floor)*this.metres;
        this.landingX=(p.x-this.bin.x)*this.metres;
        this.landingZ=(p.z-this.bin.z)*this.metres;
        this.impacts++;p.y=floor;this.velocity=this.vx=this.vz=0;this.falling=false;
        this.delivered=this.overBin;
        if(!this.delivered)this.missedDrops++;
        break;
      }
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
      const candidate=localPoint(next,offset.x,offset.z);
      const hit=roofContact(candidate,.22);
      if(hit)return hit;
      if(this.load.y<.09)return lowLoad;
      if(this.load.y<this.support(candidate))return lowRim;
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
    if(!(dt>0)||!Number.isFinite(dt))return 0;
    const n=Math.max(1,Math.ceil(dt*60));
    let total=0;
    for(let i=0;i<n;i++){
      if(!bladeDown||throttle<0)this.pushed=0;
      const gauge=this.motor.gauge/this.motor.yawEfficiency;
      const drag=this.tether.drag(this.frame,throttle,steer,gauge);
      const remaining=stopAt-this.frame.x;
      // Assistance requests a speed on the motor braking envelope. Leave
      // reverse and turning free, and clip only the final fraction of travel.
      const requested=throttle>0&&!steer&&Number.isFinite(remaining)
        ?Math.min(throttle,this.motor.approachLimit(remaining*this.metres,dt/n,this.pushed))
        :throttle;
      const {distance:metres,angle}=this.motor.step(dt/n,requested,steer,this.holding?this.loadKg:0,this.pushed,drag);
      this.peakEffort=Math.max(this.peakEffort,this.motor.effort);
      const distance=metres/this.metres;
      this.maxForce=Math.max(this.maxForce,this.motor.force);
      if(!distance&&!angle){this.settle(dt/n);continue}
      const braking=distance>0&&remaining<=distance+1e-8;
      total+=this.drive(braking?Math.max(0,remaining):distance,angle,bladeDown,dt/n,steer,drag);
      if(this.blocked||braking||this.done){
        this.motor.stop();
        // Let residual motion finish before confirming the final count.
        if(this.done)this.settle(.25);
        break;
      }
    }
    return total;
  }
  drive(distance,turn,bladeDown,dt=0,steer=Math.sign(turn),drag=0){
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
      if(bladeDown&&this.pushed>0){
        // Evaluate the newly engaged mass before committing a step. A
        // stalled motor must not creep through a pile after each restart.
        const {available,demand}=this.motor.resistance(steer,this.holding?this.loadKg:0,this.pushed,drag);
        this.peakEffort=Math.max(this.peakEffort,Math.min(1,demand/available));
        this.maxForce=Math.max(this.maxForce,Math.min(available,demand));
        if(demand>=available){
          this.rocks=oldRocks;this.pushed=oldLoad;
          this.blocked='Недостаточно тяги. Сдайте назад и толкайте часть завала.';
          break;
        }
      }
      const accepted=this.tether.follow(next,obstacles,this.rocks);
      this.peakTension=Math.max(this.peakTension,this.tether.force);
      if(!accepted){
        if(!was.startsWith('Кабель'))this.cableStops++;
        this.rocks=oldRocks;this.pushed=oldLoad;
        this.blocked='Кабель натянут. Подайте кабель или сдайте назад.';
        break;
      }
      this.maxPushedKg=Math.max(this.maxPushedKg,this.pushed);
      if(this.holding){
        this.loadedDistance+=Math.abs(ds)*this.metres;
        const off=relative(f,this.load);
        Object.assign(this.load,localPoint(next,off.x,off.z));
      }
      const gauge=this.motor.gauge/(this.metres*this.motor.yawEfficiency);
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
