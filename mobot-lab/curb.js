import * as T from './engine/three.module.min.js';
import {makeMobotV30} from './first30.js';
import {refine86} from './first31.js';
import {createV43} from './second43.js';
import {refine87} from './second44.js';
import {studio,finish} from './studio.js';
import {makeCanvasRenderer} from './software.js';
import {Crossing} from './curb-physics.js';
import {createCurbYard} from './curb-yard.js';
import {createMissionTracks} from './mission-tracks.js';
import {createMissionSound} from './mission-sound.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const first=params.get('model')!=='1987', year=first?'1986':'1987';
const run=new Crossing(first),{unit,h}=run.cfg,sound=createMissionSound();
let auto=params.get('auto')!=='0',pause=false,speed=1,cmd='',perspective=false,markers=true;
$('model').textContent=(first?'Ч-ХВ':'Ч-ХВ-2')+' · '+year;
$('home').href='./index.html?model='+year+'&task=curb#modes';
$(first?'v86':'v87').setAttribute('aria-current','page');
const stage=$('stage'),hud=$('hud'),c=hud.getContext('2d');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.05,110);
let R,soft=false;
try{R=new T.WebGLRenderer({antialias:true,alpha:false})}
catch{R=makeCanvasRenderer(T);soft=true}
stage.prepend(R.domElement);
studio(T,R,scene);
scene.background=new T.Color(first?0xc2d7e3:0xc2d0db);
scene.fog=new T.Fog(scene.background,9,38);
if(!soft){
  const sun=scene.children.find(o=>o.isDirectionalLight);
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-4,top:4,near:.1,far:22});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.006;sun.shadow.bias=-.0002;
}
createCurbYard(T,scene,run.cfg);
const model=finish(T,first?refine86(T,makeMobotV30(T)):refine87(T,createV43(T)));
const belts=createMissionTracks(T,model,first);
const body=new T.Group(),orient=new T.Group();
orient.add(model.root);orient.rotation.y=first?0:Math.PI;
orient.position.y=first?-.12:-.136;body.add(orient);scene.add(body);

// A slack lead follows the roof back to the approach. Never leave the rigid
// exhibition cable hanging in the air as the back of the vehicle rises.
const cordStart=first?[-1.031,.666-.12,.435]:[-.903,.708-.136,.491];
const cords=first?[cordStart]:[cordStart,[-.86,.753-.136,.442]];
const tails=[];
model.root.traverse(o=>{if(o.userData.trailing||o.name==='Наружный кабель связи')tails.push(o)});
const segments=92,cord=new T.InstancedMesh(new T.CylinderGeometry(.0105,.0105,1,7),
 new T.MeshStandardMaterial({color:0x1d2123,roughness:.78}),segments*cords.length);
cord.frustumCulled=false;cord.castShadow=true;scene.add(cord);
const up=new T.Vector3(0,1,0),link=new T.Object3D(),delta=new T.Vector3();
function layCable(){
  for(const tail of tails)tail.visible=false;
  body.updateMatrixWorld(true);
  for(const [j,end] of cords.entries()){
    const origin=body.localToWorld(new T.Vector3(...end));
    let a=origin;
    for(let i=1;i<=segments;i++){
      const d=(origin.x+6.6)*Math.pow(i/segments,1.4);
      const x=origin.x-d,{top,run:span}=run.cfg;
      const roof=x>0?0:Math.min(1,Math.max(0,1+(x+top)/span))*h;
      const slack=origin.y*Math.exp(-2.8*d*d);
      const y=Math.max(roof+.016,slack,x>0?Math.max(0,h+.016-.52*x):0);
      const z=origin.z+(j?-.31:.15)*(1-Math.exp(-1.5*d))+.062*Math.sin(x*3.1)*(1-Math.exp(-d));
      const b=new T.Vector3(x,y,z);
      delta.subVectors(b,a);link.position.lerpVectors(a,b,.5);
      link.scale.set(j?.78:1,delta.length()+.006,j?.78:1);
      link.quaternion.setFromUnitVectors(up,delta.normalize());link.updateMatrix();
      cord.setMatrixAt(j*segments+i-1,link.matrix);a=b;
    }
  }
  cord.instanceMatrix.needsUpdate=true;
}
let w=1,v=1,ratio=1,lastQ=-1,lastTravel=-1;
function resize(){
  w=stage.clientWidth;v=stage.clientHeight;ratio=Math.min(devicePixelRatio,soft?1:1.55);
  R.setPixelRatio(soft?Math.min(1,660/w):ratio);R.setSize(w,v,false);
  hud.width=w*ratio;hud.height=v*ratio;c.setTransform(ratio,0,0,ratio,0,0);
  camera.aspect=w/v;camera.updateProjectionMatrix();lastTravel=-1;paint();
}
function pose(){
  const q=run.q;
  if(q!==lastQ){
    belts.restore();
    if(first)model.setPose({yaw:0,boom:6,grab:6,loader:16*q,tip:-5+30*q,grabAzimuth:0,track:0});
    else model.adjust('hero',{yaw:180,arm:-1,wrist:90,claw:4,bucket:-8.25+34*q,tip:9-21*q,roll:0,track:0});
  }
  if(q!==lastQ||lastTravel!==run.travel){
    belts.sync({tether:run,frame:{x:run.travel,z:0,angle:0},beltTravel:{left:run.travel,right:run.travel}});
    lastQ=q;lastTravel=run.travel;
  }
  body.position.set(run.x,run.y,0);body.rotation.z=run.pitch;layCable();
  const height=Math.max(first?3.47:2.99,(first?4.95:4.34)/camera.aspect);
  const d=height*.5/Math.tan(camera.fov*Math.PI/360);
  const x=run.x+(first?.22:-.03),y=(first?1.12:.94)+run.y*.52;
  if(perspective)camera.position.set(x+d*.59,y+d*.38,d*.83);
  else camera.position.set(x,y+.045*d,d);
  camera.lookAt(x,y,0);camera.updateMatrixWorld(true);
  R.render(scene,camera);
}
function xy(x,y,z=0){
  const p=new T.Vector3(x,y,z).project(camera);
  return [(1+p.x)*w/2,(1-p.y)*v/2];
}
function line(a,b,color,pattern=[]){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.setLineDash(pattern);c.strokeStyle=color;c.lineWidth=2;c.stroke();c.setLineDash([]);
}
function dot([x,y],r,col){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();c.strokeStyle='#122a40';c.lineWidth=2;c.stroke();
}
function label(t,x,y,col){
  c.font='650 '+(w>560?13:11)+'px Inter, Arial';
  const tw=c.measureText(t).width+18;
  x=Math.max(6,Math.min(w-tw-6,x));y=Math.min(v-30,Math.max(46,y));
  c.beginPath();c.roundRect(x,y,tw,24,7);c.fillStyle='#0c243ded';c.fill();
  c.fillStyle=col;c.fillText(t,x+9,y+16);
}
function draw(){
  c.clearRect(0,0,w,v);if(!markers)return;
  const yellow='#ffca53',blue='#59edff',pivot=xy(0,h),cg=xy(run.lever,run.cy),base=xy(run.lever,h);
  const rocking=!['approach','done'].includes(run.phase);
  const foot=rocking&&Math.abs(run.lever)<.6?base:xy(run.lever,run.y);
  c.save();c.shadowColor='#172b44';c.shadowBlur=3;
  line(cg,foot,yellow,[5,4]);dot(cg,8,yellow);dot(cg,2,'#172b44');dot(foot,3.8,yellow);
  const left=run.lever<=0;
  label('ЦТ',cg[0]+(left?-48:14),cg[1]-27,yellow);
  const [x,y]=pivot;
  if(x>8&&x<w-4){
    line(pivot,[x,y-32],blue);dot(pivot,5.5,blue);
    if(rocking&&Math.abs(run.lever)<.6){
      const offset=left?1:-1;
      line(pivot,[x+offset*20,y+18],blue);
      label('Кромка',x+(left?16:-80),y+9,blue);
    }
  }else if(x>=w-4)label('Бордюр →',w-101,v*.61,blue);
  if(run.onBlade){
    const p=xy(run.bladeX,0);dot(p,6,'#7cfbc7');
    label('Упор ковша',p[0]-91,p[1]-42,'#7cfbc7');
  }
  c.restore();
}
const prompts={
  approach:['Наезд на трамплин','Двигайтесь вперёд. У кромки бордюра тренажёр остановит машину, чтобы вы могли оценить баланс.','go'],
  balance:['Остановка на кромке','Центр тяжести пока позади кромки. Удерживайте «Опустить ковш». Он одновременно повернётся вперёд.','down'],
  support:['Ковш принял нагрузку','Кромка ковша упёрлась в нижнюю площадку. Медленно поднимите ковш, чтобы опустить переднюю часть гусениц.','up'],
  lift:['Перенос опоры','Продолжайте поднимать ковш. Корпус наклоняется под собственным весом до контакта передних траков с площадкой.','up'],
  exit:['Съезд с бордюра','Передние траки на площадке. Двигайтесь вперёд, пока задняя часть гусениц не сойдёт с уступа.','go'],
  done:['Бордюр пройден','Машина полностью на нижней площадке. Нажмите «В начало» и повторите манёвр вручную.','']
};
const stages=Object.keys(prompts),keys=[...document.querySelectorAll('[data-cmd]')];
$('steps').innerHTML=stages.map(()=>'<i></i>').join('');
function show(id,s){if($(id).textContent!==s)$(id).textContent=s}
function fmt(v){return (v>0?'+':'')+v.toFixed(1).replace('-', '−').replace('.',',')}
function panel(){
  const k=run.phase,i=stages.indexOf(k),done=k==='done';
  const time=Math.floor(run.duration);
  show('clock',String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0'));
  show('mode',done?'Финиш':pause?'Пауза':auto?'Автопоказ':'Вручную');
  show('auto',done?'Повторить показ':pause?'Продолжить показ':auto?'Пауза':'Автопоказ');
  show('pitch',fmt(run.pitch*180/Math.PI)+'°');
  const cm=run.lever*unit*100;
  show('distance',Math.abs(cm)>99?fmt(cm/100)+' м':fmt(cm)+' см');
  $('marker').style.left=Math.min(100,Math.max(0,50+5*cm))+'%';
  show('contact',run.onBlade?'Ковш и край':k==='balance'||k==='lift'&&run.y+run.cfg.front*Math.sin(run.pitch)>.0001?'Кромка':'Гусеницы');
  show('step','Этап '+(i+1)+' из 6  ·  Учебный режим');
  [...$('steps').children].forEach((el,j)=>el.classList.toggle('reached',j<=i));
  let [title,help,suggest]=prompts[k];
  if(k==='balance'&&cm>0){
    title='Центр тяжести впереди';help='Вес машины наклоняет корпус вперёд. Продолжайте опускать ковш до контакта с нижней площадкой.';
  }
  if(k==='balance'&&cmd==='go')help='Ход заблокирован в учебной точке. Отпустите «Вперёд» и удерживайте «Опустить ковш».';
  if(k==='exit'&&run.x>.2)help='Продолжайте движение вперёд. Когда задние траки сойдут с кромки, корпус выровняется.';
  show('action',title);show('help',help);
  for(const key of keys){
    key.classList.toggle('pressed',key.dataset.cmd===cmd);
    key.classList.toggle('suggest',key.dataset.cmd===suggest);
  }
  for(const yr of ['1986','1987']){
    const a=yr==='1986'?$('v86'):$('v87'),url='./curb.html?model='+yr+'&auto='+(auto?1:0)+'&v=213';
    if(a.getAttribute('href')!==url)a.setAttribute('href',url);
  }
}
let previous='';
function paint(){
  const next=[run.x,run.y,run.q,run.pitch,perspective,w,v,ratio].join();
  if(previous!==next||lastTravel===-1){pose();previous=next;draw()}
  panel();
}
const stop=()=>{cmd='';panel()};
function take(s){if(run.phase==='done')return;auto=pause=false;cmd=s;panel()}
for(const key of keys){
  key.onpointerdown=e=>{e.preventDefault();key.setPointerCapture(e.pointerId);take(key.dataset.cmd)};
  key.onlostpointercapture=key.onpointerup=key.onpointercancel=()=>{if(cmd===key.dataset.cmd)stop()};
  key.oncontextmenu=e=>e.preventDefault();
  key.onclick=e=>{if(e.detail===0){take(key.dataset.cmd);setTimeout(stop,350)}};
}
const keymap={ArrowLeft:'back',ArrowRight:'go',ArrowDown:'down',ArrowUp:'up',KeyW:'go',KeyS:'back',KeyQ:'down',KeyE:'up'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(keymap[e.code]){e.preventDefault();if(!e.repeat)take(keymap[e.code])}
  else if(e.code==='Space'&&e.target===document.body){e.preventDefault();if(!e.repeat)$('auto').click()}
});
window.addEventListener('keyup',e=>{if(keymap[e.code]===cmd)stop()});
window.addEventListener('blur',stop);
$('reset').onclick=()=>{run.reset();cmd='';auto=pause=false;paint()};
$('auto').onclick=()=>{
  cmd='';
  if(run.phase==='done'){run.reset();auto=true;pause=false}
  else if(!auto){auto=true;pause=false}else pause=!pause;
  paint();
};
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?2:1;show('speed','×'+String(speed).replace('.',','))};
$('camera').onclick=()=>{perspective=!perspective;show('camera',perspective?'Вид ¾':'Вид сбоку');paint()};
$('lines').onclick=()=>{markers=!markers;$('lines').setAttribute('aria-pressed',String(markers));document.querySelector('.legend').style.display=markers?'flex':'none';draw()};
$('sound').onclick=async()=>{const on=await sound.toggle();show('sound',on?'Звук вкл.':'Звук выкл.');$('sound').setAttribute('aria-pressed',String(on))};
$('limit').textContent=first?'0,24 км/ч':'0,25 км/ч';
$('nominal').checked=false;
$('nominal').onchange=()=>{
 run.nominal=$('nominal').checked;speed=1;show('speed','×1');
};
let last=0;
function frame(now){
  const dt=last?Math.min(.18,(now-last)/1000):0;last=now;
  if(!pause&&!document.hidden&&run.phase!=='done'&&(auto||cmd||run.v||run.omega||run.phase==='balance'||run.phase==='lift')){
    run.advance(dt*speed,auto?'auto':cmd);paint();
  }
  sound.update({speed:Math.abs(run.v)*unit/(run.nominal?(first?.24:.25)/3.6:.65),tool:Math.abs(run.tool)*2.3,impact:run.impact,load:Math.abs(run.pitch)*2,paused:pause||document.hidden||run.phase==='done'});
  run.impact=0;run.tool=0;
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{last=0;stop()});
resize();$('loading').remove();new ResizeObserver(resize).observe(stage);
window.curbLab={run,paint,model,soft};
requestAnimationFrame(frame);
