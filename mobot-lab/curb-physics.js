// Planar training model. Local +X is the direction of travel. Joint and
// cutting-edge positions come from the v31 / v44 meshes. The mass fractions,
// inertia, damping, kerb and acceleration are assumptions, not factory data.
const rad=Math.PI/180, {sin,cos,hypot,atan2,asin,min,max}=Math;
const clamp=(v,l,h)=>max(l,min(h,v));
const blend=t=>(t=clamp(t,0,1))*t*(3-2*t);
const rotate=(x,y,a)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)];
export function rig(first,q) {
  const [x0,y0]=first?[1.397312,.450979]:[1.155167,.326907];
  const base=first?.12:.136;
  // The second parallelogram has a moving origin. Fit the scoop pin arc
  // through the three measured positions at 0, 50 and 100% of travel.
  const [dx,dy]=first?rotate(x0+.105,y0-.543,16*q*rad):rotate(x0-.113,y0-.380,34*q*rad);
  const x=dx+(first?-.105:.113),y=dy+(first?.543:.380)-base;
  function point(a,b){
    const [u,v]=rotate(a-x0,b-y0,q*(first?46:55)*rad);
    return [x+u,y+v];
  }
  const [bx,by]=point(first?1.58:1.315,.485);
  const [ax,ay]=first?[-.105,.543-base]:[.113,.380-base];
  // Fixed chassis (including the parked crane), lifting links, scoop.
  const cx=.74*(first?-.315:-.241)+.10*(ax+x)/2+.16*bx;
  const cy=.74*(first?.653:.575)+.10*(ay+y)/2+.16*by;
  // Lower convex envelope of the visible scoop in its lowered pose.
  // Contact migrates from the tip to the floor sheet, then the heel.
  const lip=first?point(1.9535482,.1220768):point(1.5881295,.1492815);
  const heel=first?point(1.3113302,.1819375):point(1.1890448,.1901179);
  const underside=first
    ?[lip,point(1.9607067,.1234018),point(1.9215506,.1236275),heel,point(1.3050557,.1854054)]
    :[lip,point(1.5938283,.1544906),point(1.5584059,.1508788),heel,point(1.1722749,.1940253)];
  return {cx,cy,lip,heel,underside};
}
export function course(first){
  const unit=first?1:.747;
  const a=rig(first,1),b=rig(first,0);
  return {first,unit,h:.14/unit,run:1.65/unit,top:.51/unit,
    front:first?.4874:.475,rear:first?.7263:.610,
    pivot:a.cx+.66*(b.cx-a.cx),start:-3.35/unit,end:1.55/unit};
}
export class Crossing {
  constructor(first=true){this.cfg=course(first);this.nominal=false;this.reset()}
  reset(){
    this.x=this.cfg.start;this.y=this.pitch=this.omega=this.v=this.travel=this.age=0;
    this.onBlade=false;this.q=1;this.phase='approach';this.impact=0;this.tool=0;this.duration=0;
    this.report();
  }
  report(){
    const {cx,cy,underside}=rig(this.cfg.first,this.q);
    const [a,b]=rotate(cx,cy,this.pitch);
    const [u,v]=underside.map(pt=>rotate(...pt,this.pitch)).reduce((a,b)=>a[1]<=b[1]?a:b);
    this.lever=this.x+a;this.cy=this.y+b;this.bladeX=this.x+u;this.gap=this.y+v;
  }
  stage(s){this.phase=s;this.age=0}
  // Locked tracks at the instructor's stop. Rotation is driven solely by
  // gravity about the ledge, limited by unilateral deck and blade contacts.
  rock(dt){
    const {h,unit,pivot:p,front,first}=this.cfg;
    const {underside,cx,cy}=rig(first,this.q);
    const limit=([a,b])=>-asin(min(1,h/hypot(a-p,b)))-atan2(b,a-p);
    const nose=limit([front,0]),blade=max(...underside.map(limit)),floor=max(nose,blade);
    const lever=(cx-p)*cos(this.pitch)-cy*sin(this.pitch);
    const inertia=(first?.68:.58)**2+(cx-p)**2+cy**2;
    this.omega+=(-9.81/unit*lever/inertia-1.6*this.omega)*dt;
    const free=this.pitch>floor+1e-6;
    this.pitch+=this.omega*dt;
    if(this.pitch>=0){this.pitch=0;this.omega=min(0,this.omega)}
    if(this.pitch<=floor){
      if(free||this.phase==='balance')this.impact=max(this.impact,min(1,-this.omega*2.7));
      this.pitch=floor;this.omega=0;
      if(blade>nose&&this.phase==='balance')this.stage('support');
      if(blade<=nose&&this.phase==='lift'&&this.q>=1)this.stage('exit');
    }
    this.x=-p*cos(this.pitch);this.y=h-p*sin(this.pitch);
    this.onBlade=blade>nose&&this.pitch<=floor+1e-10;
  }
  approach(){
    const {h,run,top,front,rear,first}=this.cfg;
    const a=Math.atan(h/run),d=this.x+top;
    const r=rig(first,1);
    // At the foot the lowest front and rear shoes bridge the change of grade.
    if(d+front<=-run){this.pitch=this.y=0;return}
    if(d-rear*cos(a)<-run){
      this.pitch=asin(clamp((d+run)*sin(a)/(front+rear)+front*sin(a)/(front+rear),0,1));
      for(let i=0;i<4;i++)this.pitch=asin(clamp((d+run+front*cos(this.pitch))*h/run/(front+rear),0,1));
      this.y=rear*sin(this.pitch);return;
    }
    // Rock down onto the landing once the mass passes the ramp's upper end.
    this.pitch=a*(1-blend((d+r.cx*cos(a)-r.cy*sin(a))/.235));
    this.y=h+Math.tan(this.pitch)*d;
  }
  descent(){
    const {h,front,rear}=this.cfg;
    // Keep the front shoe on the landing. The edge then moves under the
    // inclined rear return run. Solve both contacts in chassis coordinates.
    let low=0,high=.83;
    for(let i=0;i<20;i++){
      const a=(low+high)*.5;
      const excess=max(0,this.x-rear*cos(a));
      const height=(front+rear)*sin(a)+(excess?excess*Math.tan(.69+a):(this.x-rear*cos(a))*Math.tan(a));
      if(height<h)low=a;else high=a;
    }
    this.pitch=low<.00001?0:-low;this.y=-front*sin(this.pitch);
  }
  step(dt,command=''){
    if(this.phase==='done')return;
    const {unit,pivot,start,end}=this.cfg;
    this.age+=dt;this.duration+=dt;this.tool=0;
    if(this.phase==='approach'||this.phase==='exit'){
      const entering=this.phase==='approach',dir=command==='go'?1:command==='back'&&entering?-1:0;
      const stop=entering?-pivot:end;
      const topSpeed=this.nominal?(this.cfg.first?.24:.25)/3.6:.65;
      const speed=min(topSpeed/unit,Math.sqrt(max(0,2*1.1/unit*(stop-this.x))));
      this.v+=clamp((dir>0?speed:dir*topSpeed*.63/unit)-this.v,-(this.nominal?.19:1.4)*dt/unit,(this.nominal?.19:1.4)*dt/unit);
      const old=this.x;
      this.x=clamp(old+this.v*dt*cos(this.pitch),start,stop);
      this.travel+=(this.x-old)/cos(this.pitch);
      if(entering)this.approach();else this.descent();
      if(this.x<=start)this.v=0;
      if(stop-this.x<.00001){this.v=0;this.stage(entering?'balance':'done')}
    }else{
      const k=this.q;
      if(command==='down')this.q=max(0,this.q-dt*.42);
      if(command==='up'){
        if(this.phase==='support')this.stage('lift');
        this.q=min(1,this.q+dt*.35);
      }
      this.tool=(this.q-k)/dt;
      this.rock(dt);
    }
    this.report();
  }
  automatic(){
    switch(this.phase){
      case 'approach':return this.duration>.7?'go':'';
      case 'balance':return this.age>2?'down':'';
      case 'support':return this.age>1.8?'up':'';
      case 'lift':return 'up';
      case 'exit':return this.age>1.2?'go':'';
      default:return '';
    }
  }
  advance(t,cmd=''){
    this.impact=0;
    for(let rest=t;rest>1e-8;rest-=1/120)this.step(min(rest,1/120),cmd==='auto'?this.automatic():cmd);
  }
}
