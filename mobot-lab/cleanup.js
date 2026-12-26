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
const inStrip=p=>p.x>=disposal.min&&p.x<=disposal.max&&Math.abs(p.z)<=disposal.half;
export function localPoint(frame,x,z){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return {x:frame.x+c*x-s*z,z:frame.z+s*x+c*z};
}
function relative(frame,p){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return {x:(p.x-frame.x)*c+(p.z-frame.z)*s,z:(p.z-frame.z)*c-(p.x-frame.x)*s};
}
function contact(p,r){
  const [x0,x1,z0,z1]=roofBounds;
  if(p.x-r<=x0||p.x+r>=x1||p.z-r<=z0||p.z+r>=z1)return 'Парапет';
  for(const [x,z,w,d,label] of obstacles){
    const dx=Math.max(0,Math.abs(p.x-x)-w/2),dz=Math.max(0,Math.abs(p.z-z)-d/2);
    if(Math.hypot(dx,dz)<r)return label;
  }
  return '';
}
export class Cleanup {
  constructor(first){
    this.first=first;
    this.width=first?.8:.56;
    this.lip=first?1.83:1.62;
    this.pickup=first?{x:.29,z:-1.62}:{x:.14,z:1.10};
    this.bin={x:this.pickup.x+2.55,z:this.pickup.z};
    this.reset();
  }
  reset(){
    this.frame={x:0,z:0,angle:0};
    this.load={...this.pickup,y:0};
    this.holding=false;
    this.delivered=false;
    this.falling=false;
    this.velocity=0;
    this.blocked='';
    this.hits=0;
    this.rocks=Array.from({length:9},(_,i)=>({
      x:4.62+Math.floor(i/3)*.52,z:(i%3-1)*.34,r:.125+(i%4)*.009
    }));
  }
  get count(){return this.rocks.filter(inStrip).length}
  get done(){return this.delivered&&this.count===this.rocks.length}
  get overBin(){return dist(this.load,this.bin)<.31}
  get aligned(){return Math.abs(this.frame.angle)<.015&&Math.abs(this.frame.z)<.06}
  // The actual pin position is read after the articulated model has moved.
  tool(pin,opening,lift){
    const at=localPoint(this.frame,pin.x,pin.z);
    if(this.holding&&opening>.55){
      this.holding=false;
      this.falling=true;
      this.velocity=0;
    }
    if(!this.delivered&&!this.holding&&!this.falling&&opening<.32&&lift<.22&&dist(this.load,at)<.2){
      this.holding=true;
    }
    if(this.holding)Object.assign(this.load,at,{y:Math.max(0,pin.y)});
  }
  gravity(dt){
    if(!this.falling)return false;
    this.velocity+=dt*6.8;
    this.load.y-=dt*this.velocity;
    if(this.load.y<=0){
      this.load.y=0;this.falling=false;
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
      const hit=contact(p,r);
      if(hit)return hit;
      if(!this.holding&&!this.delivered&&dist(this.load,p)<r+.17)return 'Крупный обломок';
      if(dist(p,this.bin)<r+.31)return 'Приёмная площадка';
    }
    if(this.holding){
      const offset=relative(this.frame,this.load);
      const hit=contact(localPoint(next,offset.x,offset.z),.22);
      if(hit)return hit;
      if(this.load.y<.09)return 'Сначала поднимите стрелу';
    }
    for(const stone of this.rocks){
      const p=relative(next,stone);
      if(Math.abs(p.z)<.62&&p.x>-.95&&p.x<1.01)return 'Обломки у гусениц';
    }
    return '';
  }
  push(next){
    const pieces=this.rocks.map(p=>({...p}));
    // Project the leading edge and resolve the contacts along the direction
    // of travel. A blocked pile rejects the entire step, including the chassis.
    const rows=pieces.map(p=>({...relative(next,p),p})).sort((a,b)=>a.x-b.x);
    for(let i=0;i<rows.length;i++){
      const a=rows[i];
      if(Math.abs(a.z)<this.width+a.p.r&&a.x>=this.lip-.23)
        a.x=Math.max(a.x,this.lip+a.p.r);
      for(let j=0;j<i;j++){
        const b=rows[j],gap=a.p.r+b.p.r,dz=a.z-b.z;
        if(Math.abs(dz)<gap)a.x=Math.max(a.x,b.x+Math.sqrt(gap*gap-dz*dz));
      }
      const result=localPoint(next,a.x,a.z);
      if(contact(result,a.p.r)||dist(result,this.bin)<.38)return false;
      Object.assign(a.p,result);
    }
    this.rocks=pieces;
    return true;
  }
  drive(distance,turn,bladeDown){
    const steps=Math.max(1,Math.ceil(Math.abs(distance)/.035),Math.ceil(Math.abs(turn)/.018));
    const was=this.blocked;
    this.blocked='';
    let moved=0;
    for(let i=0;i<steps;i++){
      const f=this.frame,ds=distance/steps;
      const next={...localPoint(f,ds,0),angle:f.angle+turn/steps};
      const hit=this.obstruction(next);
      if(hit||(bladeDown&&(ds>0||turn)&&!this.push(next))){
        this.blocked=hit||'Завал упёрся в препятствие';
        if(!was)this.hits++;
        break;
      }
      if(this.holding){
        const off=relative(f,this.load);
        Object.assign(this.load,localPoint(next,off.x,off.z));
      }
      this.frame=next;
      moved+=ds;
    }
    return moved;
  }
}
