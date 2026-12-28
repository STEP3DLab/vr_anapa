import {obstacles,disposal} from './cleanup.js?v=215';
import {marks} from './survey.js?v=215';
const $=id=>document.getElementById(id);
const fmt=(n,d=1)=>Number(n||0).toFixed(d).replace('.',',');
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text};
const cl=(n,a,b)=>Math.max(a,Math.min(b,n));

// A second, north-fixed plan. Never infer distances from the pixels of a feed.
export function plan(canvas,w,e){
 const c=canvas.getContext('2d'),clear=!!w;
 c.setTransform(1,0,0,1,0,0);
 const W=canvas.width,H=canvas.height;
 c.fillStyle='#0d2236';c.fillRect(0,0,W,H);
 const s=clear?Math.min(W/17,H/11):Math.min(W,H)/4.55;
 const X=x=>W/2+(x-(clear?2:0))*s,Y=z=>H/2-z*s;
 function line(pts,col,width=3,dash=[]){
   c.beginPath();c.setLineDash(dash);c.strokeStyle=col;c.lineWidth=width;
   for(const [x,y] of pts)c.lineTo(x,y);
   c.stroke();c.setLineDash([]);
 }
 function label(t,x,y,col='#e9f4ff'){
   c.font='600 25px Arial';c.textAlign='center';c.textBaseline='middle';
   const width=c.measureText(t).width+22;
   x=cl(x,width/2+5,W-width/2-5);y=cl(y,22,H-22);
   c.fillStyle='#071a2cee';c.beginPath();c.roundRect(x-width/2,y-19,width,38,7);c.fill();
   c.fillStyle=col;c.fillText(t,x,y)
 }
 function dot(x,y,r,col){
   c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
 }
 function vehicle(x,y,angle){
   c.save();c.translate(x,y);c.rotate(-angle);c.beginPath();
   c.moveTo(24,0);c.lineTo(-18,17);c.lineTo(-10,0);c.lineTo(-18,-17);c.closePath();
   c.fillStyle='#87fff0';c.strokeStyle='#083445';c.lineWidth=4;c.fill();c.stroke();c.restore();
 }
 const dx=clear?1:.5;
 for(let a=-10;a<=10;a+=dx){
   line([[X(a),0],[X(a),H]],'#1b3750',1.8);
   line([[0,Y(a)],[W,Y(a)]],'#1b3750',1.8)
 }
 if(clear){
   const f=w.frame,bin=w.bin,load=w.load;
   c.strokeStyle='#65829a';c.lineWidth=2;c.strokeRect(X(-6),Y(5),16*s,10*s);
   for(const [x,z,b,d] of obstacles){
     c.fillStyle='#49637b';c.fillRect(X(x-b/2),Y(z+d/2),b*s,d*s)
   }
   c.fillStyle='#8c652c';c.fillRect(X(disposal.min),Y(disposal.half),(disposal.max-disposal.min)*s,2*disposal.half*s);
   c.fillStyle='#237f98';c.fillRect(X(bin.x-.45),Y(bin.z+.45),.9*s,.9*s);
   line(w.tether.points.map(p=>[X(p.x),Y(p.z)]),w.tether.force>140?'#ff8b67':'#e5c785',4);
   c.save();c.translate(X(f.x),Y(f.z));c.rotate(-f.angle);c.scale(s,s);
   c.fillStyle='#58adab';for(const z of [-1,1])c.fillRect(-1,z*.52-.135,2,.27);
   c.fillStyle=w.gap>.038?'#9cb9ca':'#86f9e3';c.fillRect(w.lip-.09,-w.width,.12,w.width*2);c.restore();
   if(w.holding)line([[X(load.x),Y(load.z)],[X(bin.x),Y(bin.z)]],'#8bf7ff',3,[7,7]);
   for(const p of w.rocks)dot(X(p.x),Y(p.z),s*p.r,'#ecf2fb');
   dot(X(load.x),Y(load.z),s*.215,'#ffb541');
   vehicle(X(f.x),Y(f.z),f.angle);
   label('Приёмник',X(bin.x),Y(bin.z+Math.sign(bin.z)*1.02),'#90edff');
   label('Сбор · '+w.count+'/9',X(7.6),Y(2.2),'#ffd480');
 }else{
   const u=a=>X(-a),v=a=>Y(a);
   c.lineWidth=2;c.strokeStyle='#65829a';c.strokeRect(u(1.8),v(1.8),3.6*s,3.6*s);
   line([...e.trail.map(([x,z])=>[u(z),v(x)]),[u(e.left),v(e.forward)]],'#50d5c6',5);
   if(!e.done)line([[u(e.left),v(e.forward)],[u(e.goal[1]),v(e.goal[0])]],'#fec367',4,[12,9]);
   marks.forEach(([x,z,t],i)=>{
     const col=i===e.step?'#ffc257':i<e.step?'#72dfcb':'#b9ccdc';
     dot(u(z),v(x),s*.115,col);label((i<e.step?'✓ ':'')+t+(e.log[i]!=null?' · '+e.log[i]+' Р/ч':''),u(z),v(x)+(i===0?-49:49),col)
   });
   vehicle(u(e.left),v(e.forward),e.heading+Math.PI/2);
 }
 const unit=clear?1:.5,l=s*unit/(clear?w.metres:e.metres);
 line([[28,H-29],[28,H-21],[28+l,H-21],[28+l,H-29]],'#c5d6e8');
 label(fmt(unit,clear?0:1)+' м',28+l/2,H-50)
}

// Guide pose follows actual tool motion. An operator can override it at any instant.
export function createGuide({T,year,roof,e,pose,view,select,refresh,settled}){
 const stage=$('stage'),first=year==='1986',side=first?-1:1;
 const box=document.createElement('div');box.id='guide';
 box.innerHTML=`<div class="guideNav"><button id="followCam">Автокамера</button><button id="bigMap" aria-expanded="false">Карта</button></div>
 <div id="mapSheet" hidden><canvas width="1120" height="700"></canvas></div>
 <div class="guideReadout"><strong></strong><span></span></div>`;
 stage.append(box);
 const cam=$('followCam'),map=$('bigMap'),sheet=$('mapSheet'),canvas=sheet.querySelector('canvas'),readout=box.lastElementChild;
 let follow=new URLSearchParams(location.search).get('guide')!=='0',yaw=0,pitch=0,zoom=1,drag=null;
 let last=0,elapsed=0,prev=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const a=new T.Vector3(),b=new T.Vector3(),target=a.clone(),eye=b.clone(),up=new T.Vector3(0,1,0);
 const on=()=>roof.active||e.on;
 function close(){sheet.hidden=true;map.setAttribute('aria-expanded','false');put(map,'Карта')}
 function toggle(){
   if(sheet.hidden){sheet.hidden=false;map.setAttribute('aria-expanded','true');put(map,'Закрыть');update(true)}
   else close()
 }
 for(const id of ['plan','routeMap']){
   const thumb=$(id);thumb.tabIndex=0;thumb.setAttribute('role','button');thumb.setAttribute('aria-label','Развернуть карту');
   thumb.onclick=toggle;thumb.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();toggle()}}
 }
 map.onclick=toggle;
 cam.onclick=()=>{
   follow=view()!==2||!follow;reset();select('2');refresh();update(true)
 };
 function reset(){
   yaw=0;pitch=0;zoom=1;prev=0;drag=null;close()
 }
 function update(force=false){
   if(box.hidden===on())box.hidden=!on();if(box.hidden)return;
   const active=view()===2&&follow;
   if(cam.getAttribute('aria-pressed')!==String(active))cam.setAttribute('aria-pressed',String(active));
   const now=performance.now();
   if(!force&&now-last<80)return;
   last=now;
   const w=roof.work,clean=roof.active;
   if(!sheet.hidden){
     const phone=sheet.clientWidth<620;
     const width=clean?1120:phone?762:900;
     if(canvas.width!==width)canvas.width=width;
     plan(canvas,clean?w:null,e);
   }
   const done=clean?w.done:e.done;
   readout.hidden=done||view()<0&&sheet.hidden;
   if(done)return;
   let t,s;
   if(clean){
     const kind=roof.state(pose());
     const offset=Math.hypot(w.bin.x-w.load.x,w.bin.z-w.load.z)*w.metres;
     t=({grab:'Захват',reopen:'Раскрытие',lift:'Подъём',carry:'До приёмника',release:'Разгрузка',lower:'Ковш',sweep:'Сбор',fall:'Падение'})[kind]||'Расчистка';
     s=w.delivered?(w.count+' из 9  ·  '+Math.round(w.collectedKg||0)+' кг'):kind==='carry'?fmt(offset,2)+' м':w.holding||w.falling?'Высота '+fmt(w.load.y*w.metres,2)+' м':w.loadKg+' кг';
     if(w.blocked){t='Стоп';s=w.blocked}
   }else{
     t=(e.step===2?'База':'Точка '+e.goal[2]);
     s=e.arrived?(settled()<.65?'Стабилизация '+Math.floor(settled()/.65*100)+'%':'Замер готов'):fmt(e.remaining,2)+' м  ·  '+(Math.abs(e.error)<.035?'прямо':(e.error>0?'влево ':'вправо ')+Math.round(Math.abs(e.error)*180/Math.PI)+'°')
   }
   put(readout.firstChild,t);put(readout.lastChild,s);
 }
 function camera(c){
   if(!on()||view()!==2)return;
   if(!follow){
     a.set(-.35*side,.97,0);b.set(4.5*side,3.3,4.6)
   }else if(roof.active){
     const w=roof.work,kind=roof.state(pose());
     if(kind==='release'||kind==='fall'||kind==='grab'&&roof.busy||kind==='lift'||kind==='reopen'){
       a.copy(roof.focus());a.y=Math.max(.76,Math.min(1.38,a.y));
       b.copy(a).add(new T.Vector3(2.05*side,1.04,first?2.45:2.1));
     }else if(kind==='lower'||kind==='sweep'){
       a.set(-side*(w.lip+.16),.5,0);
       b.set(-side*(w.lip+2.32),2.1,3.5);
     }else{
       a.set(-.58*side,1,.28);b.set(3.55*side,3.5,5.25)
     }
   }else{
     // World-fixed heading on the turning radius; the camera does not spin with the chassis.
     const flat=new T.Vector3(-3.65*side,0,-4.33*side).applyAxisAngle(up,-e.heading);
     a.set(0,.92,0);b.copy(flat);b.y=e.turning||e.arrived?4.7:3.22;
   }
   const now=performance.now();
   elapsed=prev?Math.max(.001,(now-prev)/1000):0;prev=now;
   const f=!elapsed||reduced.matches?1:1-Math.exp(-elapsed*6.4);
   target.lerp(a,f);eye.lerp(b,f);
   const offset=eye.clone().sub(target),sphere=new T.Spherical().setFromVector3(offset);
   sphere.radius*=zoom;sphere.theta+=yaw;sphere.phi=cl(sphere.phi+pitch,.10,1.59);
   c.position.setFromSpherical(sphere).add(target);c.lookAt(target);
   if(f<1&&(target.distanceToSquared(a)+eye.distanceToSquared(b)>.0005))refresh();
 }
 function grab(ev){
   if(view()!==2||!on())return false;
   drag={x:ev.clientX,y:ev.clientY,yaw,pitch,id:ev.pointerId};
   ev.currentTarget.setPointerCapture(ev.pointerId);return true
 }
 function move(ev){
   if(!drag||drag.id!==ev.pointerId)return false;
   yaw=drag.yaw+(drag.x-ev.clientX)*.009;
   pitch=cl(drag.pitch+(drag.y-ev.clientY)*.006,-1,.48);
   refresh();return true
 }
 function wheel(ev){
   if(!on()||view()!==2||!sheet.hidden)return;
   ev.preventDefault();zoom=cl(zoom*Math.exp(ev.deltaY*.0011),.64,1.48);refresh()
 }
 return {get follow(){return follow},update,camera,reset,close,grab,move,wheel,drop(){drag=null},destroy(){box.remove()}}
}
