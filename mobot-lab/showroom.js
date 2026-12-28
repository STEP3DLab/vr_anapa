import {createInstruments} from './instruments.js';
import {createGuide} from './mission-guide.js?v=215';
import {recordPass,modes as logModes} from './training-log.js';
import {createMissionTracks} from './mission-tracks.js';
import {createMissionSound} from './mission-sound.js';
import {trainingDose} from './console44.js';
import {createMissionGraphics} from './mission-graphics.js';
import {roofControls,paintPlan} from './roof-controls.js?v=215';
import {Survey, marks, TRACK_SCALE} from './survey.js?v=215';
import * as T from './engine/three.module.min.js';
import {OrbitControls} from './engine/controls/OrbitControls.js';
import {makeMobot1986V29a} from './models/mobot-ch-hv-1986-v29a-sleeve.js';
import {makeMobotV30} from './first30.js';
import {createV43} from './second43.js';
import {createV42,archive as archive87,camFor} from './model.js';
import {createPhotoCamera} from './photo-projection.js';
import {studio,finish} from './studio.js';
import {makeConsole as makeOldConsole} from './console3d.js';
import {makeConsole} from './console44.js';
import {refine86} from './first31.js';
import {refine87} from './second44.js';
import {makeCanvasRenderer} from './software.js';
import {GLTFExporter} from './engine/exporters/GLTFExporter.js';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],param=new URLSearchParams(location.search);
const offline=!!window.ARCHIVE_IMAGES;
const icons={cube:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12m9-5-9 5-9-5',compare:'M3 5h18v14H3z M12 2v20 M3 16l4-5 5 5m4-7h1',desk:'M3 5h18v11H3z M6 20h12 M12 16v4 M8 8v5 M16 8v5 M6 10h4m4 2h4',full:'M3 9V3h6 M15 3h6v6M21 15v6h-6 M9 21H3v-6',arrow:'M19 12H5m6-6-6 6 6 6',plus:'M12 5v14m-7-7h14',minus:'M5 12h14',home:'M4 4v6h6 M4 10a8.5 8.5 0 1 1 1 7',play:'M6 3 21 12 6 21Z',pause:'M7 5v14 M17 5v14',save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',fit:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',next:'M5 12h14m-6-6 6 6-6 6'};
const svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[s]+'"/></svg>';
for(const i of all('[data-icon]'))i.outerHTML=svg(i.dataset.icon);

const first=param.get('model')==='1986'||['f6','f9'].includes(param.get('photo'));
const [year,name,prev,rev]=first?['1986','Мобот-Ч-ХВ','v30','v31']:['1987','Мобот-Ч-ХВ-2','v43','v44'];
document.title=name+' · '+year+' · Технопарк РГСУ';
// Perspective approximation using the archival chassis and tool landmarks.
// Both model revisions share the same extrusion-independent camera framing.
const f9={yaw:160,boom:19,grab:20,loader:0,tip:-5,track:0};
function createCamera9(T){
 const cam=new T.PerspectiveCamera(39,738/1000,.04,80);
 cam.position.set(5.59284503,1.83192544,-2.5597133);
 cam.quaternion.set(.05297019,.85946294,.0816335,.50185016).normalize();cam.updateMatrixWorld(true);return cam
}
const archive=first?{
 hero:{yaw:12,boom:4,grab:6,loader:0,tip:0,track:0},
 f6:{yaw:40,boom:0,grab:3,loader:0,tip:-4.7,track:0},
 f9
}:{...archive87,dispatch:{...archive87.dispatch,yaw:-2,arm:-2.25,wrist:82.5,claw:14.5,roll:-12},measure:{...archive87.hero,arm:3.4,yaw:154.5,wrist:78,claw:19,roll:0,bucket:-6,tip:-6}};
if(first)for(const [id,p] of Object.entries(archive)){
 p.tvTilt=id==='f9'?-45:-34;p.tvPan=id==='f9'?-117:0;p.grabAzimuth=id==='f9'?-79:43;
}
const frames={
 ...(first?{
 f6:['Рис. 6','Грейфер над кожухом',1277,1000,'1986-fig6.webp'],
 f9:['Рис. 9','Стрела поднята',738,1000,'1986-fig9.webp']
 }:{
 dispatch:['СКТБ № 2','Перед отправкой',1000,756,'1987-before-dispatch.webp'],
 snow:['СКТБ № 4','Испытания на снегу',1000,716,'1987-snow-side.webp'],
 ...(offline?{a1:['A001','Со стороны ковша',1000,722,'A001.jpg'],p14:['P014','Ковш поднят',1000,788,'P014.jpg']}:{}),
 }),
 ...(offline?{p32:['P032','Рабочее место',1600,1190,'P032.jpg'],p34:['P034','Панель крупно',1200,1082,'P034.jpg']}:{}),
};
const asset=n=>window.ARCHIVE_IMAGES?.[n]||'./media/'+n;
function renderer(options){
 try{
  const c=document.createElement('canvas'),gl=c.getContext('webgl2',{...options,alpha:true,depth:true});
  if(gl)return new T.WebGLRenderer({...options,canvas:c,context:gl})
 }catch(err){console.warn('Запускаю просмотр через Canvas',err)}
 const r=makeCanvasRenderer(T);
 document.body.dataset.renderer='canvas';
 return r
}
const S=new T.Scene(),V=(...a)=>new T.Vector3(...a),R=renderer({antialias:true,alpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,R.isCanvasFallback?1.12:1.85));const cvs=R.domElement;cvs.setAttribute('aria-label','Трёхмерная модель с управлением мышью и касанием');$('viewport').appendChild(cvs);

const self=finish(T,first?refine86(T,makeMobotV30(T)):refine87(T,createV43(T))),robot=self.root,k=self.mechanisms;
let base;
function previousModel(){
 if(!base){base=finish(T,first?makeMobotV30(T):createV43(T));S.add(base.root);base.root.visible=false}
 return base
}
S.add(robot);studio(T,R,S);
const shade=new T.Group();S.add(shade);
const key=S.children.find(o=>o.isDirectionalLight);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.004;key.shadow.bias=-.00024;key.shadow.radius=3;
Object.assign(key.shadow.camera,{left:-2.5,right:2.5,bottom:-2.5,top:2.5,near:.1,far:14});key.shadow.camera.updateProjectionMatrix();
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const floor=new T.Mesh(new T.PlaneGeometry(35,35),new T.ShadowMaterial({opacity:.2,color:0x24334b}));floor.rotation.x=-Math.PI/2;floor.position.y=.139;floor.receiveShadow=true;shade.add(floor);
function contact(x,z,w,h,a){
 const c=document.createElement('canvas');c.width=128;c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#101723');g.addColorStop(.47,'rgba(21,31,49,.64)');g.addColorStop(1,'rgba(24,36,54,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 let o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:a,depthWrite:false}));o.position.set(x,.14,z);o.rotation.x=-Math.PI/2;shade.add(o);
}
contact(-.05,0,3.1,1.92,.28);for(let z of [-.42,.42])contact(.02,z,2.15,.41,.58);contact(first?1.35:-1.25,0,1.26,1.51,.15);

if(first)shade.position.y=-.02;
const ortho=new T.OrthographicCamera(-2,2,1,-1,.02,40);
const orbit=new OrbitControls(ortho,cvs);orbit.minZoom=.48;orbit.maxZoom=7;orbit.minPolarAngle=.01;orbit.maxPolarAngle=Math.PI*.546;orbit.enableDamping=false;orbit.zoomToCursor=true;
let mode='model',pose={...archive.hero},variant='hero',frame=Object.hasOwn(frames,param.get('photo'))?param.get('photo'):Object.keys(frames)[0],isOld=false,over=false,mix=.72,view='iso',timer=null,desk=null,deskView='wide',needsPaint=true,needsFeeds=true,feedNumber=-1,fast=false,spin=false,hover=null,press=null,active=null,lastTime=0;
const dirty=()=>{needsPaint=true};orbit.addEventListener('change',dirty);
const bounds=(v,a,b)=>Math.max(a,Math.min(v,b)),deg=Math.PI/180;

let layer=['overlay','wipe','large','triple'].includes(param.get('layer'))?param.get('layer'):'triple';
const joints=first?[
 ['yaw','Поворот опоры',-160,160],['boom','Подъём стрелы',0,32],['grab','Раскрытие грейфера',0,32],['loader','Подъём ковша',0,16],['tip','Наклон ковша',-5,25],['tvTilt','Наклон камеры',-37,10],['tvPan','Поворот камеры',-90,90],['grabAzimuth','Поворот грейфера',-90,90]
]:[
 ['yaw','Поворот опоры',-30,240],['arm','Подъём стрелы',-9,4],['wrist','Наклон кисти',78,105],['claw','Раскрытие схвата',-10.2,19],['bucket','Подъём ковша',-8.25,30],['tip','Наклон ковша',-12,15]];
function styleInput(el){el.style.setProperty('--pos',(el.value-el.min)/(el.max-el.min)*100+'%')}
function values(){
 for(let [id,name,lo,hi] of joints){let el=$('s-'+id);if(!el)continue;
 const r=(pose[id]-lo)/(hi-lo);
 el.value=(id==='arm'?1-r:r)*100;
 styleInput(el);$('v-'+id).value=['tvPan','tvTilt','grabAzimuth'].includes(id)?Math.round(pose[id])+'°':Math.round(el.value)+'%'}
}
const setText=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v};
const info=s=>setText($('info'),s);
// Keep numerical physics and dose observation on every step. Coalesce only
// presentation of the two 2D maps, and force final/explicit interaction frames.
const panelMapNext={roof:0,survey:0};
function allowPanelMap(key,force=false,now=performance.now()){
 if(!force&&now<panelMapNext[key])return false;
 panelMapNext[key]=now+125;return true;
}
let pendingMeasure;
function measure(){
 if(first||mode!=='model'||!$('actualSize'))return;
 const dimensions=self.envelope().map(x=>x.toFixed(2).replace('.',',')).join(' × ');
 $('actualSize').textContent='≈ '+dimensions+' м';
}
const exercise = new Survey(first,robot.userData.metersPerUnit||1);
const missionTracks=createMissionTracks(T,self,first),missionSound=createMissionSound();
let settledFor=0,filtered=trainingDose(0,0),lastHit=0,lastImpact=0,lastTools=[];
function soundTick(){
 if(!missionSound.enabled)return;
 const w=roof.work,m=roof.active?w.motor:exercise.motor;
 const tools=first?[pose.boom,pose.grab,pose.loader,pose.tip,pose.yaw]:[pose.arm,pose.claw,pose.bucket,pose.tip,pose.yaw];
 const change=tools.some((v,i)=>Math.abs(v-lastTools[i])>.0001);
 const impact=roof.active?(w.hits>lastHit?.95:w.impacts>lastImpact?Math.max(.22,w.landingSpeed/3):0):0;
 lastHit=w.hits;lastImpact=w.impacts;lastTools=tools;
 const speed=(Math.abs(m.left)+Math.abs(m.right))/(2*m.maxSpeed);
 missionSound.update({paused:mode!=='desk'||autoplay.paused||(!roof.active&&!exercise.on),speed,load:m.force/m.pull,tool:change?.65:0,rock:roof.active&&w.pushed?Math.min(1,.24+w.pushed/80)*speed:0,impact});
}
function meterTick(dt){
 if(!exercise.on||exercise.done)return;
 const before=settledFor,target=trainingDose(exercise.forward,exercise.left);
 settledFor=exercise.arrived&&!exercise.moving?settledFor+dt:0;
 filtered+=(target-filtered)*(1-Math.exp(-dt*timeScale/.72));
 if(settledFor>=.65)filtered=target;
 if(Math.round(filtered)!==reading||before<.65&&settledFor>=.65){
   readMeter(false);needsFeeds=true;dirty();
 }
}
let reading = 0;
function orientYard(){
 if(roof.active){roof.sync(pose);routeGroup.visible=false;return}
 const side=first?-1:1;
 yard.position.x=side*(exercise.forward*Math.cos(exercise.heading)+exercise.left*Math.sin(exercise.heading));
 yard.position.z=side*(exercise.forward*Math.sin(exercise.heading)-exercise.left*Math.cos(exercise.heading));
 yard.rotation.y=-exercise.heading;
 if(routeGroup)routeGroup.visible=exercise.on&&mode==='desk';
}
function saveMissionReport(task,lines){
  const href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');link.download='Mobot-'+year+'-'+task+'.txt';link.href=href;link.click();setTimeout(()=>URL.revokeObjectURL(href),30000)
}
function arrangeRoute(){
 const p=$('panel'),box=document.createElement('section');box.id='routeBox';
 box.innerHTML='<div class="routeTop"><strong>Разведка</strong><button id="surveyRate" title="Темп моделирования" aria-label="Изменить темп разведки">×8</button><button id="leaveRoute">Завершить</button></div><div class="routeBody"><canvas width="320" height="320" id="routeMap" aria-label="Схема движения робота"></canvas><div class="routeStep"><div id="phase" role="status"></div><strong id="liveDose"></strong><div id="guidance"></div><button id="routeAction"></button></div></div><div id="routeLog"></div><button hidden id="surveyReport">Отчёт · TXT</button>';
 const dose=p.querySelector('.dose');
 dose.before(box);
 const start=document.createElement('button');start.id='train';start.innerHTML=symbol('meter')+'Пройти маршрут'+svg('next');
 p.querySelector('.row').after(start);
 function toggle(on){
  release();exercise.on=on;
  $('title').textContent=on?'Разведка':'Пост оператора';
  if(!on)$('missionResult').hidden=true;
  if(on){reset();selectAction('track');setDeskView('2')}
  else{exercise.turning=false;exercise.motor.stop();setDeskView('wide')}
  syncMode();playerUI();needsFeeds=true;dirty();shareState();p.scrollTop=0
 }
 function syncMode(){
  box.hidden=!exercise.on;start.hidden=exercise.on;dose.hidden=exercise.on;
  p.classList.toggle('training',exercise.on);
  $('reset').title=exercise.on?'Начать маршрут заново':'Сбросить';
  readMeter()
 }
 $('surveyReport').onclick=()=>{
  if(!exercise.done)return;
  const lines=['Лаборатория «Мобот»  /  Технопарк РГСУ',name+' · '+year,'Учебный маршрут пройден','',
    ...exercise.log.map((v,i)=>marks[i][2]+'   '+v+' Р/ч'),
    'Максимум за маршрут   '+exercise.peak+' Р/ч','',...timeline(),...exercise.reportLines(),'',
    'Показания получены в симуляторе. Они не отражают реальную радиационную обстановку.'];
  saveMissionReport('survey',lines)
 };
 start.onclick=()=>toggle(true);
 $('leaveRoute').onclick=()=>toggle(false);
 $('routeAction').onclick=()=>{
  release();
  switch(exercise.action){
   case 'restart': toggle(true); break;
   case 'record':
    if(settledFor<.65)return;
    exercise.record(reading);settledFor=0;
    readMeter(); needsFeeds=true; dirty();
    break;
   case 'stop':
   case 'align':
    exercise.turning=!exercise.turning;
    drawCourse();
    break;
   case 'advance':
    engage('track',1); release(); drawCourse();
    break;
  }
 };
 $('reset').onclick=()=>{release();reset();setDeskView(exercise.on?'2':'wide');p.scrollTop=0};
 syncMode()
}
function drawCourse(force=true){
 const e=exercise;
 if(!e.on||mode!=='desk'||!$('routeMap'))return;
 const {done,goal,step,action,error}=e;
 const finalPoint=step===marks.length-1;
 const guidance={
  restart:'Робот на базе',record:'Остановка в точке',stop:'Поворот к цели…',
  advance:autoplay.on&&!autoplay.paused?'Движение к цели':'Удерживайте ↑ для движения',
  align:(error>0?'Влево на ':'Вправо на ')+Math.round(Math.abs(error)/deg)+'°'
 };
 const actions={
  restart:'Пройти ещё раз',record:finalPoint?'Завершить заезд':'Записать замер',
  stop:'Стоп',advance:'Шаг вперёд',align:'Курс на цель'
 };
 const pending=action==='record'&&settledFor<.65;
 $('routeAction').disabled=pending;
 const msg=pending?'Стабилизация показаний…':e.limit?'Граница. Смените курс':guidance[action];
 const set=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
 set('phase',done?'Маршрут пройден':(step+1)+' / '+marks.length+'  ·  '+(finalPoint?'Возврат на базу':'Точка '+goal[2]));
 set('liveDose',reading+' Р/ч');set('guidance',msg);set('routeAction',actions[action]);
 set('routeLog',(e.log.length?e.log.map((v,i)=>marks[i][2]+'  '+v).join('   ·   ')+'   ·   Пик  '+e.peak+' Р/ч':'Два замера и возврат на базу. Данные учебные.'));
 if($('routeData'))set('routeData','Путь '+(e.distance||0).toFixed(2).replace('.',',')+' м · Курс '+Math.round(e.bearing||0)+'° · До цели '+(e.remaining||0).toFixed(2).replace('.',',')+' м');
 setText($('leaveRoute'),done?'К пульту':'Выйти');
 $('routeBox').updateSteps?.(step);
 if(!allowPanelMap('survey',force))return;
 const c=$('routeMap').getContext('2d'),X=z=>160-z*76,Y=x=>160-x*76;
 c.clearRect(0,0,320,320);c.lineWidth=2;c.strokeStyle='#2c4864';
 for(let i=24;i<300;i+=34){c.beginPath();c.moveTo(i,24);c.lineTo(i,296);c.moveTo(24,i);c.lineTo(296,i);c.stroke()}
 c.lineWidth=4;c.strokeStyle='#62d6da';c.beginPath();for(const [x,z] of e.trail)c.lineTo(X(z),Y(x));c.lineTo(X(exercise.left),Y(exercise.forward));c.stroke();
 if(!done){c.setLineDash([8,8]);c.strokeStyle='#ffcb73';c.beginPath();c.moveTo(X(exercise.left),Y(exercise.forward));c.lineTo(X(goal[1]),Y(goal[0]));c.stroke();c.setLineDash([])}
 marks.forEach(([x,z,l],i)=>{
  const active=i===e.step;
  routeGroup.children[i].material.color.setHex(active?0xffab2e:i<e.step?0x33bca2:0xbccbdd);
  c.fillStyle=active?'#ffbf57':i<e.step?'#62d6da':'#b1c6dd';
  c.beginPath();c.arc(X(z),Y(x),active?17:11,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.font='bold 30px sans-serif';c.fillText(l,X(z)+21,Y(x)+11)
 });
 c.save();c.translate(X(exercise.left),Y(exercise.forward));c.rotate(-exercise.heading);c.beginPath();c.moveTo(0,-21);c.lineTo(15,15);c.lineTo(0,8);c.lineTo(-15,15);c.closePath();c.fillStyle='white';c.fill();c.strokeStyle='#1165ca';c.stroke();c.restore()
}

function readMeter(force=true){
 if(!desk)return;
 const n=roof.active?desk.setDose(roof.work.frame.x,roof.work.frame.z):desk.setDose(exercise.forward,exercise.left,exercise.on?Math.round(filtered):undefined);reading=n;exercise.observe(n);drawCourse(force);
 if(mode==='desk'&&$('radiation')){setText($('radiation'),n+' Р/ч');if($('doseBar').value!==n)$('doseBar').value=n}
}
function deskCamera(){
 return deskView==='meter'?desk.meterCamera:deskView==='wide'?desk.camera:desk.closeCamera
}
function apply(guard=true){
 robot.visible=true;if(base)base.root.visible=false;
 if(guard&&!first){
  pose.bucket=Math.max(pose.bucket,-8.25+Math.max(0,pose.tip-(roof.active?10.1:8))*.35);
  if(pose.yaw<39&&pose.bucket>13)pose.bucket=13;
  if(pose.yaw>144&&pose.yaw<220&&pose.arm>3.4)pose.arm=3.4
 }
 if(first)self.setPose(pose);else self.adjust(variant==='measure'?'hero':variant,pose);values();if(roof.active){roof.sync(pose);updateRoof(false)}readMeter(false);if(!first&&mode==='model'){clearTimeout(pendingMeasure);pendingMeasure=setTimeout(measure,110)}needsFeeds=true;dirty();
}
function control(id,v,abs=false){
 if(first&&!abs){if(id==='arm')v=-v;id=({arm:'boom',claw:'grab',bucket:'loader',wrist:'grabAzimuth'})[id]||id}
 const j=joints.find(a=>a[0]===id);if(j)pose[id]=bounds(abs?v:pose[id]+v,j[2],j[3]);else if(id==='track'){
   pose.track=(pose.track||0)+exercise.travel(v*TRACK_SCALE)/TRACK_SCALE;
 }else if(id==='turn')exercise.rotate(v*.015);
 apply()
}
const feedWidth=R.isCanvasFallback?336:window.innerWidth<650?384:640;
const targets=[0,1,2].map(()=>new T.WebGLRenderTarget(feedWidth,feedWidth*.75,{depthBuffer:true}));
const cams=[0,1,2].map(()=>new T.PerspectiveCamera(38,4/3,.03,50));
const yard=new T.Group();S.add(yard);yard.visible=false;
function yardBlock(sz,xyz,color){
 const obj=new T.Mesh(new T.BoxGeometry(...sz),new T.MeshStandardMaterial({color,roughness:.88}));yard.add(obj);obj.position.set(...xyz);obj.receiveShadow=true;return obj
}
for(let i=-8;i<=8;i++)for(let j=-3;j<=3;j++)yardBlock([1.49,.12,1.49],[1.5*i,.077,1.5*j],(i+j)%2?0x949696:0xa1a19e);
for(let side of [-1,1]){yardBlock([27,.58,.32],[0,.415,side*3.45],0x8c9297);for(let i=-7;i<=7;i++)yardBlock([.08,.052,.018],[i*1.6,.545,side*3.28],0x2f3738)}
for(let i=0;i<15;i++){let rock=yardBlock([.22,.14,.31],[-2.5-Math.floor(i/5)*1.2,.23,(i%5)*.43-.72],0x555655);rock.rotation.set(.29,.87*i,.18)}
const routeGroup=new T.Group();yard.add(routeGroup);
for(const [x,z] of marks){
 const ring=new T.Mesh(new T.RingGeometry(.19,.27,32),new T.MeshBasicMaterial({color:0xffab2e,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.set(first?x:-x,.143,first?-z:z);routeGroup.add(ring)
}
let graphics;
let enhanced=!R.isCanvasFallback&&param.get('fx')!=='0';
function graphicsTask(){
 return enhanced&&mode==='desk'?(roof.active?'clear':exercise.on?'survey':''):'';
}
function syncGraphics(){
 const task=graphicsTask();
 if(task&&!graphics)graphics=createMissionGraphics(T,R,S,yard,robot,first,routeGroup);
 graphics?.set(task);
}
function restoreContact(){
 missionTracks.restore();
 floor.visible=true;
 shade.position.y=first?-.02:0;
 shade.visible=false;
}
function drawFeed(cam){
 if(graphics?.active)graphics.render(cam,cam===panorama&&siteView===true);
 else R.render(S,cam);
}
const robotBackground=new T.Color(0xc7d1d3);
const roof=roofControls(T,first,yard,k,robot.userData.metersPerUnit||1,()=>{needsFeeds=true;dirty()});
let timeScale=[1,4,8].includes(+param.get('tempo'))?+param.get('tempo'):8,siteView=false;
let guide=null,instruments=null,runMode='manual',runTime=0;
function timeline(){
 return [logModes[runMode]+' · '+Math.round(runTime)+' с в тренажёре','Темп на финише   ×'+timeScale];
}
function setRate(){
 timeScale=timeScale===8?1:timeScale===1?4:8;
 for(const id of ['rate','surveyRate'])$(id).textContent='×'+timeScale;
 shareState();
}
const autoplay={on:false,paused:false,wait:0,elapsed:0};
const roofTexts={
 reopen:['Раскрыть захват','Захват пуст. Раскройте его и наведите на обломок.'],
 grab:['Захватить обломок','Сомкните захват на отмеченном фрагменте.'],
 lift:['Поднять стрелу','Поднимите обломок перед движением.'],
 carry:['К приёмнику','Нажмите для точной подачи или ведите груз стрелками к голубой площадке.'],
 release:['Разжать захват','Опустите груз в голубую зону.'],
 fall:['Выгрузка…','Дождитесь остановки обломка.'],
 lower:['Опустить ковш','Подведите режущую кромку к кровле.'],
 sweep:['Толкать ковшом','Нажмите для прохода по прямой. Соберите все фрагменты в жёлтой зоне.'],
 complete:['Повторить задание','Крупный фрагмент доставлен. Полоса расчищена.']
};
let shownLever=null;
function animateLever(action,dir=1){
 const next=desk?.controls.find(o=>o.action===action);
 if(shownLever&&shownLever!==next){
  shownLever.pivot.position.set(0,0,0);shownLever.pivot.rotation.set(0,0,0);dirty()
 }
 shownLever=next;
 if(next){
  const g=next.pivot;
  if(next.kind==='slider')g.position.z=-dir*19;
  else if(action==='turn')g.rotation.z=dir*.43;
  else g.rotation.x=-dir*.45;
  selectAction(action);dirty()
 }
}
function playerUI(){
 const a=autoplay;
 if(!$('player'))return;
 const hidden=!(roof.active||exercise.on);
 guide?.update(true);
 if($('player').hidden!==hidden)$('player').hidden=hidden;
 if($('watchBox').hidden===hidden)$('watchBox').hidden=!hidden;
 if(!a.on)animateLever(null);
 $('panel').classList.toggle('autoplaying',a.on&&!a.paused);
 $('showAuto').title=a.on?(a.paused?'Продолжить показ':'Поставить показ на паузу'):'Показать задание с начала';
 setText($('showAuto'),!a.on?'Автопоказ':a.paused?'▶ Продолжить':'Ⅱ Пауза');
 if($('manual').hidden===a.on)$('manual').hidden=!a.on;
 const label=a.on?Math.floor(a.elapsed)+' с':'';
 if($('timerLabel').textContent!==label)$('timerLabel').textContent=label;
}
function manual(){
 if(autoplay.on&&(roof.active||exercise.on))runMode='mixed';
 autoplay.on=autoplay.paused=false;animateLever(null);needsFeeds=true;dirty();
 exercise.turning=false;
 playerUI();updateRoof();drawCourse();shareState()
}
function playScenario(){
 if(autoplay.on){autoplay.paused=!autoplay.paused;release();needsFeeds=true;dirty();playerUI();updateRoof();drawCourse();shareState();return}
 const previous=feedNumber<0?deskView:String(feedNumber);
 if(roof.active){const tower=siteView;startRoof();siteView=tower}
 else if(exercise.on){reset();setDeskView('2')}
 setDeskView(previous);
 runMode='auto';
 Object.assign(autoplay,{on:true,paused:false,wait:1,elapsed:0});
 playerUI();updateRoof();drawCourse();shareState()
}
function startRoof(){
 manual();release();exercise.on=false;roof.enable(true);reset();
 $('panel').classList.add('training','clearing');
 $('train').hidden=$('clearRoof').hidden=$('routeBox').hidden=true;
 $('panel').querySelector('.dose').hidden=true;
 $('roofCard').hidden=false;
 $('rate').textContent='×'+timeScale;
 $('eyebrow').textContent=first?'Зона Н  /  1986':'Зона М  /  1987';
 $('title').textContent='Расчистка кровли';
 $('panel').scrollTop=0;selectAction('claw');
 setDeskView('2');playerUI();updateRoof();
}
function updateRoof(force=true){
 if(!roof.active||!$('roofCard'))return;
 const w=roof.work,state=roof.state(pose),[action,hint]=roofTexts[state];
 const label=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
 label('roofAction',roof.busy&&roof.travelling?'Стоп':action);
 if($('navData'))label('navData','Путь '+w.distance.toFixed(2).replace('.',',')+' м · Собрано '+(w.collectedKg||0)+' кг · Кабель до '+Math.round(w.peakTension||0)+' Н');
 const disabled=!!(roof.busy&&!roof.travelling||w.falling);
 if($('roofAction').disabled!==disabled)$('roofAction').disabled=disabled;
 label('roofHint',w.blocked||(state==='grab'&&w.grabHint)||(autoplay.on&&!autoplay.paused?({grab:'Смыкание захвата',lift:'Подъём груза',carry:'Перевозка к приёмнику',release:'Разгрузка',lower:'Опускание ковша',sweep:'Перемещение обломков'})[state]:null)||hint);
 label('roofScore',(w.delivered?'✓ Доставлен':w.holding?'В захвате':'Груз на кровле')+'  ·  '+w.count+' / 9');
 label('hitCount','Столкновения  '+w.hits);
 const m=w.motor;
 label('telemetry',Math.abs(m.speed*3.6).toFixed(2).replace('.',',')+' км/ч  ·  '+Math.round(m.force)+' Н  ·  '+(w.holding?w.loadKg:w.pushed)+' кг  ·  Нож '+Math.round(w.gap*w.metres*1000)+' мм');
 if(w.tether){
   const line=w.tether;
   label('lineInfo','Кабель  '+line.paid.toFixed(1).replace('.',',')+' м  ·  '+line.force+' Н');
   label('reel',line.locked?'Подать кабель':'Зажать кабель');
   $('lineInfo').style.color=line.force>150?'#a43d22':'#23486b';
 }
 $('roofCard').updateSteps?.(state==='complete'?3:w.delivered?2:w.holding||w.falling?1:0);
 if(allowPanelMap('roof',force))paintPlan($('plan'),w);
}
function roofAction(){
 if(roof.travelling){roof.cancel();roof.work.motor.stop();updateRoof();return}
 const s=roof.state(pose);
 release();
 if(s==='complete'){startRoof();return}

 roof.command(pose,s);
 updateRoof()
}
// The same checklist follows the simulated tool/route state in both control modes.
function missionUI(panel){
 const result=document.createElement('section');
 result.id='missionResult';result.hidden=true;
 result.innerHTML=`
  <div role="status"><h2 id="missionTitle"></h2><p id="missionSummary"></p></div>
  <p id="missionStats"></p>
  <div class="missionOptions">
   <button id="nextMission"></button><button id="replayMission">Повторить</button>
   <button id="roofReport">Отчёт · TXT</button>
   <button id="finishMission">К пульту</button>
   <a id="nextCurb">Бордюр →</a><a href="./?model=${year}&v=215#modes">Все задания</a>
  </div>`;
 panel.append(result);
 $('finishMission').before($('surveyReport'));
 for(const id of ['surveyReport','roofReport'])$(id).title='Скачать отчёт в формате TXT';
 $('finishMission').onclick=()=>go('desk');
 $('roofReport').onclick=()=>{
  const w=roof.work;
  if(!w.done||!roof.active)return;
  saveMissionReport('clear',['Лаборатория «Мобот»  /  Технопарк РГСУ',name+' · '+year,
   'Расчистка кровли завершена','',
   'Масса доставленного груза   '+w.loadKg+' кг',
   'Обломков в зоне сбора   '+w.count+' из '+w.rocks.length,
   'Столкновения   '+w.hits,
   'Путь шасси   '+w.distance.toFixed(2).replace('.',',')+' м',
   'Пиковое сопротивление   '+Math.round(w.maxForce)+' Н',
   'Скорость груза при касании   '+w.landingSpeed.toFixed(2).replace('.',',')+' м/с',
   'Просвет под ножом   '+Math.round(w.gap*w.metres*1000)+' мм',
   'Выдано кабеля   '+w.tether.paid.toFixed(1).replace('.',',')+' м','',...timeline(),...w.reportLines(),'',
   'Учебное задание. Данные получены в симуляторе.']);
 };
 function finish(clearing){
  const wasAuto=autoplay.on,w=roof.work;
  $('missionTitle').textContent=clearing?'Кровля расчищена':'Робот вернулся на базу';
  $('missionSummary').textContent=clearing?
    'Груз '+w.loadKg+' кг доставлен. Собрано '+w.count+' из '+w.rocks.length+' обломков. '+(w.hits?'Столкновения — '+w.hits+'.':'Без столкновений.'):
    exercise.log.map((v,i)=>marks[i][2]+' · '+v+' Р/ч').join('   /   ')+' Пик за маршрут · '+exercise.peak+' Р/ч. Учебные данные.';
  const fmt=(n,d=1)=>Number(n||0).toFixed(d).replace('.',',');
  $('missionStats').textContent=logModes[runMode]+' · '+Math.round(runTime)+' с · '+fmt(clearing?w.distance:exercise.distance,2)+' м'+
     (clearing?' · Собрано '+fmt(w.collectedKg,0)+' кг · Пик натяжения '+fmt(w.peakTension,0)+' Н':' · Суммарный поворот '+fmt(exercise.turnDegrees,0)+'°');
  $('nextCurb').nextElementSibling.href='./?model='+year+'&v=215&task='+(clearing?'clear':'survey')+'#modes';
  $('nextCurb').href='./curb.html?model='+year+'&v=215&auto='+(wasAuto?1:0);
  recordPass(year,clearing?'clear':'survey',runMode,$('missionSummary').textContent+' '+$('missionStats').textContent);
  $('roofReport').hidden=!clearing;
  $('surveyReport').hidden=clearing;
  $('nextMission').textContent=clearing?'К разведке':'К расчистке';
  $('nextMission').onclick=()=>{
   const previous=feedNumber<0?deskView:feedNumber===3?'2':String(feedNumber);
   go('desk');
   if(clearing)$('train').click();else startRoof();
   setDeskView(previous);
   if(wasAuto)playScenario();
   $('showAuto').focus({preventScroll:true});
  };
  $('replayMission').onclick=()=>{
   if(wasAuto){manual();playScenario()}else $('restartTask').click();
   $('showAuto').focus({preventScroll:true});
  };
  result.hidden=false;panel.scrollTop=0;
  if(panel.contains(document.activeElement))$('nextMission').focus({preventScroll:true});
 }
 function checklist(card,labels,clearing){
  const list=document.createElement('ol');
  list.className='missionSteps';list.setAttribute('aria-label','Этапы задания');
  for(const label of labels){
   const item=document.createElement('li');
   item.textContent=label;list.append(item)
  }
  card.firstElementChild.after(list);
  let current=-1;
  card.updateSteps=step=>{
   if(step===current)return;
   current=step;
   labels.forEach((label,i)=>{
    const item=list.children[i];
    item.textContent=(i<step?'✓ ':'')+label;
    item.classList.toggle('passed',i<step);
    if(i===step)item.setAttribute('aria-current','step');
    else item.removeAttribute('aria-current');
   });
   if(step===labels.length)finish(clearing);
   else result.hidden=true;
  };
 }
 checklist($('roofCard'),['Захват','Доставка','Расчистка'],true);
 checklist($('routeBox'),marks.map(([, ,l],i)=>i===marks.length-1?l:'Точка '+l),false);
}
function scenarioUI(){
 const p=$('panel');
 p.querySelector('.row').insertAdjacentHTML('afterend',
  '<section id="watchBox"><strong>Автопоказ</strong><div><select id="demoTask" aria-label="Сценарий"><option value="clear">Расчистка кровли</option><option value="survey">Разведка</option><option value="curb">Переезд через бордюр</option></select><button id="watchNow">'+svg('play')+'Пуск</button></div></section>');
 $('train').insertAdjacentHTML('afterend',
 '<button id="clearRoof">Расчистить кровлю</button>'+
 '<div id="player" hidden><button id="showAuto">▶ Автопоказ</button><button id="manual">Вручную</button><span id="timerLabel"></span><button id="restartTask" aria-label="Начать заново">'+svg('home')+'</button></div>'+
 '<section id="roofCard" hidden><div class="roofTop"><strong id="roofScore"></strong><button id="exitRoof">Выйти</button></div><div class="roofTop"><output id="telemetry"></output><button id="rate" title="Темп моделирования">×8</button></div><div class="roofTop"><button id="wireView" title="Показать кабель питания"><span id="lineInfo"></span></button><button id="reel"></button></div><div class="roofRow"><canvas id="plan" width="216" height="130" aria-label="План рабочего участка"></canvas><div><div id="roofHint" role="status"></div><button id="roofAction"></button></div></div><div class="roofTop"><span id="hitCount"></span><button id="siteView">ВТ-2</button><button id="panorama">Обзор кровли</button></div></section>');
 p.insertAdjacentHTML('beforeend','<small id="roofNote"><details><summary>Реконструкция и расчёт движения</summary><p>×1 — натуральный темп, ×4 и ×8 ускоряют механику. Приборы показывают скорость, расчётное сопротивление и массу груза или сдвигаемых обломков.</p><p>Кровли блока № 3 · <a href="https://www.ratical.org/radiation/Chernobyl/FromChernobylToFukushima2012.pdf#page=15" target="_blank" rel="noopener">схема на 25.07.1986</a>. Аппарели и сухотруб · <a href="https://djvu.online/file/XUecoCGMwlUKm" target="_blank" rel="noopener">Планетоходцы, рис. 9.10</a>.</p><p>Архивные фото для визуального контекста: А. Рассказов / УНИАН, <a href="https://photo.unian.net/photo/35029-godovshchina-avarii-na-chernobylskoy-aes" target="_blank" rel="noopener">24.07.1986</a> и <a href="https://photo.unian.net/photo/35030-razrushennaya-vzryvom-krysha-4-go-energobloka-chaes" target="_blank" rel="noopener">24.09.1986</a> (изменение состояния кровли машинного зала и аварийного блока); И. Костин / РИА Новости, <a href="https://int.ibrae.ac.ru/docs/publictions/2026_Borovoy_book_web.pdf#page=133" target="_blank" rel="noopener">очистка кровли блока № 3 в 1986 г., с. 132</a>. Эти кадры не определяют размеры рабочей площадки и не являются обмерами роботов.</p><p>ВТ-2 · 75,5 м от основания, шесть площадок. <a href="https://urdisc.com.ua/media/Shymanovsky_Visotnie_sooruzhenia_2015.pdf#page=55" target="_blank" rel="noopener">Описание и фото 1996 г., рис. 1.26</a>.</p><p>Скорость, масса шасси с оборудованием, предельная тяга и грузоподъёмность по <a href="https://rmebrk.kz/bilim/association/kulgildinov-kolik.pdf#page=155" target="_blank" rel="noopener">таблице 7.1</a>. Геометрия участков, положение башни, завалы, масса груза, сцепление и динамика приводов приближённые. Разметка учебная. Показан участок кабеля на крыше. Подача, сопротивление и защитная остановка при натяжении условны. Фототекстуры по лицензии Unsplash · <a href="https://unsplash.com/photos/nxm0Zgy5bTo">бетон</a> и <a href="https://unsplash.com/photos/6TDWSpFfPZY">металл</a>, <a href="https://unsplash.com/photos/izUxVfFnufE">небо</a>.</p></details> <a href="./operations.html">История работ</a></small>');
 missionUI(p);
 $('roofCard').insertAdjacentHTML('beforeend','<div id="navData"></div>');
 $('routeLog').insertAdjacentHTML('beforebegin','<div id="routeData"></div>');
 const audio=document.createElement('button');
 audio.type='button';audio.id='missionAudio';
 function audioState(){
   const on=missionSound.enabled;
   audio.title=on?'Выключить звук механизмов':'Включить звук механизмов';
   audio.setAttribute('aria-label',audio.title);audio.setAttribute('aria-pressed',String(on));
   audio.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6')+'"/></svg>';
 }
 audioState();audio.onclick=async()=>{await missionSound.toggle();audioState()};
 $('restartTask').before(audio);
 const curbURL='./curb.html?model='+year+'&v=215&auto=';
 const curb=document.createElement('button');curb.id='curbStart';curb.textContent='Переезд через бордюр';
 curb.onclick=()=>location.assign(curbURL+'0');
 if(!R.isCanvasFallback){
  const light=document.createElement('button');
  light.id='missionFx';light.type='button';
  light.setAttribute('aria-label','Освещение и эффекты сцены');
  light.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg><span>Эффекты</span>';
  function indicate(){
   light.setAttribute('aria-pressed',String(enhanced));
   light.title=enhanced?'Отключить эффекты и вернуться к исходному виду':'Включить освещение, фактуры и частицы';
  }
  indicate();
  light.onclick=()=>{
   enhanced=!enhanced;
   const url=new URL(location.href);
   if(enhanced)url.searchParams.delete('fx');else url.searchParams.set('fx','0');
   history.replaceState(history.state,'',url);
   indicate();needsFeeds=true;feedsInitialized=false;dirty();
  };
  $('restartTask').before(light);
 }
 $('watchNow').onclick=()=>{
  if($('demoTask').value==='curb'){location.assign(curbURL+'1');return}
  if($('demoTask').value==='clear')startRoof();else $('train').click();
  setDeskView('wide');playScenario()
 };
 const manualChoices=document.createElement('div');
 manualChoices.className='manual-scenarios';
 $('train').before(manualChoices);
 manualChoices.append($('train'),$('clearRoof'),curb);
 $('clearRoof').onclick=startRoof;
 $('exitRoof').onclick=()=>go('desk');
 $('roofAction').onclick=()=>{manual();roofAction()};
 $('showAuto').onclick=playScenario;
 $('restartTask').onclick=()=>{manual();if(roof.active)startRoof();else $('reset').click()};
 $('manual').onclick=()=>{manual();roof.cancel();updateRoof();drawCourse()};
 $('reel').onclick=()=>{
   const w=roof.work;
   w.tether.locked=!w.tether.locked;
   if(!w.tether.locked){
     if(w.blocked.startsWith('Кабель'))w.blocked='';
     w.tether.force=0;
   }
   updateRoof();dirty()
 };
 $('surveyRate').onclick=$('rate').onclick=setRate;
 $('surveyRate').textContent=$('rate').textContent='×'+timeScale;
 $('rate').setAttribute('aria-label','Изменить темп расчистки');
 const link=document.createElement('a');link.id='allTasks';link.textContent='Все задания';
 link.href='./?model='+year+'&v=215#modes';
 $('demoTask').parentElement.after(link);
 instruments=createInstruments(p,year,roof.work,exercise,()=>reading);
 guide=createGuide({T,year,roof,e:exercise,pose:()=>pose,view:()=>feedNumber,select:setDeskView,
   refresh:()=>{needsFeeds=true;dirty()},settled:()=>settledFor});
 guide.update(true);
 $('wireView').onclick=()=>{
  const back=feedNumber===3&&siteView==='wire';
  siteView=back?false:'wire';orbitAngle=0;setDeskView(back?'2':'3')
 };
 $('siteView').title='Вид с вентиляционной трубы ВТ-2';
 $('siteView').onclick=()=>{
  const back=feedNumber===3&&siteView===true;
  siteView=!back;orbitAngle=0;setDeskView(back?'2':'3')
 };
 $('panorama').onclick=()=>{
  const back=feedNumber===3&&!siteView;
  siteView=false;orbitAngle=0;setDeskView(back?'2':'3')
 };
 for(const id of ['leaveRoute','routeAction','reset'])$(id).addEventListener('click',()=>{if(autoplay.on)manual()},true);
 playerUI()
}
function scenarioTick(dt){
 const a=autoplay;
 if(mode!=='desk'||a.paused)return;
 if((roof.active&&!roof.work.done)||(exercise.on&&!exercise.done))runTime+=dt;
 meterTick(dt);
 if(roof.active&&!roof.work.done&&!active&&!roof.work.motor.left&&!roof.work.motor.right&&roof.work.settle(dt*timeScale)){
   roof.sync(pose);needsFeeds=true;dirty();updateRoof(false);
 }
 if(a.on){
   const seconds=Math.floor(a.elapsed);
   a.elapsed+=dt;
   if(seconds!==Math.floor(a.elapsed))playerUI()
 }
 if(roof.active&&!a.on&&!active&&!roof.busy&&
    (roof.work.motor.left||roof.work.motor.right)){
   roof.drive(pose,dt*timeScale,0);apply()
 }
 if(roof.active&&roof.advance(pose,dt*timeScale)){
   if(!roof.busy)animateLever(null);
   apply();return
 }
 if(!a.on)return;

 if((a.wait-=dt)>0)return;
 if(roof.active){
   const state=roof.state(pose);
   if(roof.work.blocked.startsWith('Кабель')){
     a.paused=true;animateLever(null);playerUI();updateRoof();shareState();return
   }
   if(state==='complete'){animateLever(null);a.on=false;return}
   if(roof.work.blocked){manual();return}
   if(state==='fall'||roof.busy)return;
   if(state==='carry'||state==='sweep'){
     animateLever('track');roof.drive(pose,dt*timeScale,1,0,true);
     if(roof.state(pose)!==state){animateLever(null);a.wait=.85}
     apply();return
   }
   const [id,dir]={reopen:['claw',1],grab:['claw',-1],lift:['arm',1],release:['claw',1],lower:['bucket',-1]}[state];
   animateLever(id,dir);roofAction();a.wait=1.6;
 }else if(exercise.on){
   if(exercise.done){animateLever(null);a.on=false;return}
   if(exercise.turning){animateLever('turn',Math.sign(exercise.error));return}
   if(exercise.arrived){animateLever(null);if(settledFor<.65)return;exercise.record(reading);settledFor=0;readMeter();needsFeeds=true;dirty();a.wait=1.3;return}
   if(exercise.action==='align'){exercise.turning=true;return}
   animateLever('track');if(exercise.drive(dt*timeScale,{id:'track',dir:1}))apply(false);
   if(exercise.arrived)a.wait=1.25
 }
}

let orbitAngle=0,orbitDrag=null;
const panorama=new T.PerspectiveCamera(54,4/3,.08,350);
function setCameras(){
 const side=first?-1:1;
 if(roof.active){
   const goal=roof.focus();
   cams[0].position.set(-.84*side,1.68,-1.47);
   cams[0].lookAt(-2.36*side,.22,0);
   cams[1].position.copy(goal).add(V(1.7*side,.85,1.25));
   cams[1].lookAt(goal);
   cams[2].position.set(3.6*side,3.55,5.25);
   cams[2].lookAt(-.66*side,.92,.16);
   if(siteView==='wire'&&feedNumber===3){
     const f=roof.work.frame;
     const span=Math.hypot(f.x+5.72,f.z+1.45);
     const c=Math.cos(f.angle),sn=Math.sin(f.angle);
     const target=V(side*((f.x+5.72)*c+(f.z+1.45)*sn)*.42,.12,
       side*((f.x+5.72)*sn-(f.z+1.45)*c)*.42);
     panorama.position.copy(V(.6*side,span*.67+1.48,span*.48*side).applyAxisAngle(V(0,1,0),orbitAngle)).add(target);
     panorama.lookAt(target);return
   }
   if(siteView&&feedNumber===3){
     const center=V(-6*side,31/roof.work.metres,-12*side);
     panorama.position.copy(V(53*side,19,83*side).divideScalar(roof.work.metres).applyAxisAngle(V(0,1,0),orbitAngle)).add(center);
     panorama.lookAt(center);return
   }
   panorama.position.copy(V(10.7*side,4.65,8.7*side).applyAxisAngle(V(0,1,0),orbitAngle)).add(V(-4*side,3,0));
   panorama.lookAt(-4*side,3,0);
   return
 }

 cams[0].position.set(.82*side,1.53,-1.33*side);cams[0].lookAt(-1.52*side,.46,0);
 const pin=(first?k.grab:k.gripper).getWorldPosition(V()),offset=V(-.4,.14,-1.5*side).applyAxisAngle(V(0,1,0),(pose.yaw-(first?0:180))*deg);
 cams[1].position.copy(pin).add(offset);cams[1].lookAt(pin.clone().add(V(0,first?-.59:-.435,0)));cams[1].fov=42;cams[1].updateProjectionMatrix();
 if(exercise.on){
   // Frame the full reach of the bucket and the survey ring on both machines.
   cams[2].position.set(-3.35*side,first?2.63:2.33,-4.36*side);
   cams[2].lookAt(-.09*side,first?1.05:1.04,0);
 }else{
   cams[2].position.set(-2.85*side,2.06,-3.75*side);cams[2].lookAt(-.21,1.02,0);
 }

}
let feedsInitialized=false,feedCursor=0;
function feeds(direct=false,w=0,h=0,stagger=false){
 S.background=robotBackground;yard.visible=true;shade.visible=false;R.shadowMap.enabled=false;
 if((roof.active||graphics?.active)&&!R.isCanvasFallback){
   R.shadowMap.enabled=true;
   Object.assign(key.shadow.camera,{left:-4,right:4,bottom:-4,top:4});
   key.shadow.camera.updateProjectionMatrix();
 }
 orientYard();robot.updateMatrixWorld(true);
 missionTracks.sync(roof.active?roof.work:null,exercise.on?exercise:null);
 setCameras();
 if(graphics?.active&&exercise.on){
  // The contact decals are in the robot frame, not the moving yard frame.
  shade.visible=true;shade.position.y=.001;floor.visible=false;
 }
 if(roof.active&&roof.sky&&!R.isCanvasFallback)S.background=roof.sky;
 if(roof.active)S.fog=feedNumber===3&&siteView===true?new T.Fog(0xc7d1d3,85/roof.work.metres,200/roof.work.metres):new T.Fog(0xc7d1d3,12,76);
 if(graphics?.active){
  if(exercise.on)S.background=new T.Color(first?0xb5c4cf:0xc2ced9);
  if(feedNumber!==3||!siteView)S.fog=new T.Fog(0xafc0ca,exercise.on?6:9,exercise.on?30:62);
 }
 if(direct){
  if(feedNumber===2)guide?.camera(cams[2]);
  const cam=feedNumber===3?panorama:cams[feedNumber];
  if(cam===panorama)cam.fov=siteView&&w<h?64:54;
  const normalFov=cam.fov;
  if(feedNumber===2&&(roof.active||exercise.on)&&w/h<1.28)
    cam.fov=Math.min(75,2*Math.atan(Math.tan(normalFov*deg/2)*1.28*h/w)/deg);
  cam.aspect=w/h;cam.updateProjectionMatrix();drawFeed(cam);
  cam.fov=normalFov;
  cam.aspect=4/3;cam.updateProjectionMatrix();
  restoreContact();S.fog=null;S.background=null;yard.visible=false;return
 }
 // A moving full desk refreshes one real channel each paint; the first
 // frame, paused view, still views and exports refresh all three.
 const channels=stagger&&feedsInitialized?[feedCursor++%3]:[0,1,2];
 for(const i of channels){R.setRenderTarget(targets[i]);drawFeed(cams[i])}
 feedsInitialized=true;
 R.setRenderTarget(null);restoreContact();S.fog=null;S.background=null;yard.visible=false;needsFeeds=false;
}
function ensureDesk(){
 if(desk)return;
 desk=makeConsole(T,targets.map(t=>t.texture));desk.scene.background=null;
 desk.camera.userData.initial=desk.camera.fov;desk.closeCamera.userData.initial=desk.closeCamera.fov;
 desk.original=desk.camera.clone();desk.near=desk.closeCamera.clone();
}
function fixDeskCam(c,w,h,normal=1.65){
 c.aspect=w/h;c.fov=2*Math.atan(Math.tan(c.userData.initial*deg/2)*Math.max(1.025,normal/c.aspect))/deg;c.updateProjectionMatrix();
}
const monitor=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,2),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({toneMapped:false}));
flatCam.position.z=1;monitor.add(quad);
const isDeskFrame=()=>frame==='p32'||frame==='p34';

function cameraFor(key){
 const fc=frames[key];
 if(!first)return camFor(T,key,fc[2],fc[3],false);
 return key==='f6'?createPhotoCamera('1986-fig6'):createCamera9(T);
}
function place(key,old){
 const m=old?previousModel():self;
 if(first){const args={...archive[key]};if(old){delete args.tvTilt;delete args.tvPan;delete args.grabAzimuth}m.setPose(args)}
 else m.adjust(key,key==='dispatch'?archive.dispatch:{});
 robot.visible=!old;if(base)base.root.visible=old;
}
function plate(key,old=false,w=1240){
 const f=frames[key],c=cameraFor(key);
 place(key,old);
 const s=R.getPixelRatio();R.setPixelRatio(1);
 R.setSize(w,Math.round(w*f[3]/f[2]),false);R.shadowMap.enabled=false;shade.visible=false;
 R.render(S,c);const url=cvs.toDataURL('image/png');
 R.setPixelRatio(s);cvs.style.width='';dirty();return url
}
const optical=new T.PerspectiveCamera(54,1,.012,70);
function throughCamera(w,h){
 const tube=view==='lower'?k.lowerEye:k.television;
 robot.updateMatrixWorld(true);
 optical.position.copy(tube.localToWorld(V(.326,0,-.071)));
 optical.lookAt(tube.localToWorld(V(1,0,-.071)));optical.aspect=w/h;
 optical.updateProjectionMatrix();orientYard();
 S.background=robotBackground;yard.visible=true;shade.visible=false;R.shadowMap.enabled=false;
 R.render(S,optical);S.background=null;yard.visible=false;
}
function paint(){
 syncGraphics();
 needsPaint=false;let [W,H]=[$('viewport').clientWidth,$('viewport').clientHeight];
 let fc=frames[frame];if(mode==='compare')matchScale();
 if(mode==='compare'){let slot=$('photoRender'),a=fc[2]/fc[3];W=Math.min(slot.clientWidth,slot.clientHeight*a);H=W/a}
 if(mode==='desk'&&feedNumber>=0&&!roof.active&&!exercise.on){const w=W,h=H;W=Math.min(w,h*4/3);H=W*.75}
 W=Math.max(2,Math.round(W));H=Math.max(2,Math.round(H));
 const nativeRatio=Math.min(devicePixelRatio,R.isCanvasFallback?1.12:graphics?.active?Math.min(1.65,Math.sqrt(1750000/(W*H))):1.85);
 const targetRatio=mode==='compare'?Math.min(3.2,Math.max(nativeRatio,(closeup?1560:1100)/Math.max(W,H))):nativeRatio;
 if(R.getPixelRatio()!==targetRatio){R.setPixelRatio(targetRatio);cvs.style.width=''}
 if(cvs.style.width!==W+'px'||cvs.style.height!==H+'px'){R.setSize(W,H);cvs.style.left='50%';cvs.style.top='50%';cvs.style.transform='translate(-50%,-50%)'}
 R.shadowMap.enabled=mode==='model';shade.visible=mode==='model';
 if(mode==='model'){
  if(['lens','lower'].includes(view)){throughCamera(W,H);return}
  const h=first?Math.max(3.13+Math.max(0,pose.boom-7)*.026,4.23*H/W):Math.max(2.62,4.22*H/W);ortho.left=-h*W/H/2;ortho.right=-ortho.left;ortho.top=h/2;ortho.bottom=-h/2;ortho.updateProjectionMatrix();R.render(S,ortho)
 }else if(mode==='compare'&&!isDeskFrame()){
  R.render(S,cameraFor(frame))
 }else{
  ensureDesk();if(mode==='desk'&&feedNumber>=0){feeds(true,W,H);return}
  if(needsFeeds)feeds(false,0,0,mode==='desk'&&deskMotion());
  let cam=deskCamera();
  if(mode==='compare'){
   cam=deskPhotoCamera(frame,W/H)
  }else fixDeskCam(cam,W,H,deskView==='wide'?1.67:1.38);
  R.render(mode==='compare'&&isOld?oldConsole().scene:desk.scene,cam)
 }
}
function selectView(v){
 view=v;orbit.enabled=!['lens','lower'].includes(v);if(first)$('caption').textContent=v==='lower'?'Обзор с ходовой камеры':v==='lens'?'Наведите камеру ползунками наклона и поворота':'Потяните для поворота · Колесо для масштаба';let t=first?V(.095,1.286,0):V(-.094,1.13,0),d={iso:[-4.12,2.08,-7.45],side:[0,.17,-8],other:[0,.17,8],top:[0,8,-.01],camera:[-2,.48,-7],lower:[-2,.48,-7],lens:[-2,.48,-7],head:[-3,1,-7],wheel:[-1,1,-7]}[v];

 if(first)d=[-d[0],d[1],-d[2]];
 ortho.zoom=1;if(v==='head'){t=(first?k.grab:k.gripper).getWorldPosition(V()).add(V(0,first?-.59:-.42,0));ortho.zoom=1.94}
 if(v==='camera'){t=k.television.getWorldPosition(V());t.y-=.088;ortho.zoom=2.85}if(v==='wheel'){t=V(-.07,.428,0);ortho.zoom=1.57}
 if(first&&['iso','side','other'].includes(v))t.y+=Math.max(0,pose.boom-7)*.014;ortho.position.copy(t).add(V(...d));orbit.target.copy(t);orbit.update();highlight();shareState();dirty()
}
function highlight(){for(const el of all('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===view+'');syncViews()}
function stop(){
 timer=null;spin=false;let a=$('demo');if(a){a.setAttribute('aria-pressed','false');a.innerHTML=svg('play')+'Запустить цикл'}
 if($('spin'))$('spin').setAttribute('aria-pressed','false')
}
function reset(){
 runTime=0;runMode='manual';guide?.reset();instruments?.reset();
 feedsInitialized=false;feedCursor=0;
 if(desk){for(const item of desk.controls){item.pivot.rotation.set(0,0,0);item.pivot.position.set(0,0,0)}}
 release();exercise.reset();filtered=trainingDose(0,0);settledFor=0;fast=false;stop();pose={...archive.hero};variant='hero';if(roof.active){siteView=false;roof.reset(pose)}apply(false);updateRoof();drawCourse();if(mode==='model')selectView('iso');
 info('');all('[data-pose]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.pose===variant+''))
}
function play(){
 if(timer){stop();return}
 reset();timer=performance.now();$('demo').setAttribute('aria-pressed','true');$('demo').innerHTML=svg('pause')+'Остановить показ'
}
function cycle(time){

 const clip=first?[
 [0,12,4,6,0,0,0],[2,12,4,6,0,0,18],[5,12,27,25,0,0,18],[9,98,32,28,0,0,18],
 [11,98,13,28,0,0,18],[13,98,13,3,0,0,18],[16,12,25,3,0,0,18],
 [19,12,4,6,14,9,18],[22,12,4,6,0,0,0]]:[
 [0,189,.9,94,-1,1.88,1.1,15,0],[2,189,.9,94,-1,1.88,1.1,15,19],[4,189,-4,90,13,1.88,1,6,19],
 [6,155,-6,88,14,5,1,2,19],[9,95,-1,92,12,8,0,1,19],[11,95,1.5,94,-5,8,0,1,19],
 [14,180,-4,93,-5,8,0,-6,19],[17,180,-1,93,4,24,5,-6,19],[19,180,-1,93,4,24,12,-6,19],[22,189,.9,94,-1,1.88,1.1,15,0]];
 let t=(time-timer)/1000,j=clip.findIndex(x=>x[0]>=t);if(j<0){reset();return}if(!j)return;
 let a=clip[j-1],b=clip[j],u=.5-.5*Math.cos(Math.PI*(t-a[0])/(b[0]-a[0]));
 const vals=first?['yaw','boom','grab','loader','tip','track']:['yaw','arm','wrist','claw','bucket','tip','roll','track'];vals.forEach((key,i)=>pose[key]=a[i+1]*(1-u)+b[i+1]*u);if(first){pose.tvPan=-Math.min(1,Math.max(0,(pose.yaw-12)/86))*64;pose.grabAzimuth=48+Math.sin(t/22*Math.PI)*-38}
 exercise.forward=pose.track*TRACK_SCALE;apply(false);
}
function button(id,icon,text,tip){return '<button id="'+id+'" title="'+(tip||text)+'" aria-label="'+(tip||text)+'">'+(icon?svg(icon):'')+text+'</button>'}
function choices(list,attr='view'){return list.map(([val,s])=>'<button data-'+attr+'="'+val+'">'+s+'</button>').join('')}
function showModel(){

 $('eyebrow').textContent='Чернобыльская АЭС · '+year+' · '+rev;$('title').textContent=name;
 $('tools').innerHTML=button('less','minus','','Отдалить')+button('more','plus','','Приблизить')+button('fit','fit','','Исходный ракурс');
 $('buttons').innerHTML=choices([['iso','Общий вид'],['side','Профиль'],['other','Другой борт'],['head',first?'Грейфер':'Схват'],...(first?[['camera','Камера'],['lens','Верхняя ТВ'],['lower','Ходовая ТВ']]:[]),['wheel','Ходовая'],['top','Сверху']]);
 $('caption').textContent=R.isCanvasFallback?'Поворот перетаскиванием · Режим без WebGL':'Потяните для поворота · Колесо для масштаба';
 $('panel').innerHTML='<div class="row"><h2>Управление</h2><button class="reset" id="reset">'+svg('home')+'Сбросить</button></div><div class="stack">'+button('demo','play','Запустить цикл')+'<div class="flex">'+button('spin',null,'360°','Автоматическое вращение')+button('save','save','GLB')+'</div></div>'+
 '<fieldset class="divider"><legend>Положения машины</legend><div class="segments">'+choices(first?[['hero','Исходное'],['f6','Как на рис. 6'],['f9','Как на рис. 9']]:[['hero','Исходное'],['dispatch','Отправка'],['snow','На снегу'],['p14','Ковш поднят']],'pose')+'</div></fieldset>'+
 (first?'':'<div class="dimensions stack"><div class="sub">Длина × ширина × высота без свободного кабеля</div><strong id="actualSize"></strong><button data-pose="measure">Поза для сверки с карточкой</button><div class="sub">На карточке P015 указано 2,2 × 1,1 × 1,4 м. Исходная поза неизвестна. Масштаб оценочный.</div></div>')+
 '<div class="sliders">'+joints.map(([key,n])=>'<div class="range"><label for="s-'+key+'">'+n+'<output id="v-'+key+'"></output></label><input type="range" min="0" max="100" step=".1" id="s-'+key+'"></div>').join('')+'</div>'+
 '<div class="bottom stack"><button class="cta" id="openDesk">'+svg('desk')+'Перейти к пульту '+svg('next')+'</button><p class="sub">Реконструкция по архивным фото. Положения и углы показаны условно. Точные размеры приводов неизвестны.</p></div>';
 $('openDesk').onclick=()=>go('desk');$('save').onclick=()=>download(false);$('save').title='Сохранить текущую позу в формате GLB';
 $('less').onclick=()=>{ortho.zoom=Math.max(.5,ortho.zoom/1.24);ortho.updateProjectionMatrix();dirty()};
 $('more').onclick=()=>{ortho.zoom=Math.min(6,ortho.zoom*1.24);ortho.updateProjectionMatrix();dirty()};$('fit').onclick=()=>{stop();selectView('iso')};
 all('[data-view]').forEach(e=>e.onclick=()=>{if(spin)stop();selectView(e.dataset.view)});
 for(let [id,n,lo,hi] of joints)$('s-'+id).oninput=e=>{stop();let f=e.target.value/100;control(id,lo+(hi-lo)*(id==='arm'?1-f:f),true);all('[data-pose]').forEach(b=>b.setAttribute('aria-pressed','false'))};
 $('reset').onclick=reset;
 $('demo').classList.add('main');$('demo').onclick=play;$('spin').onclick=()=>{if(spin){stop();return}stop();selectView('iso');spin=true;$('spin').setAttribute('aria-pressed','true')};
 for(const e of all('[data-pose]')){
  e.setAttribute('aria-pressed',e.dataset.pose===variant+'');
  e.onclick=()=>{stop();variant=e.dataset.pose;pose={...archive[variant]};apply(false);selectView(variant==='hero'?'iso':'side');all('[data-pose]').forEach(b=>b.setAttribute('aria-pressed',b===e))};
 }
 apply(false);selectView('iso');measure()
}

const details={
 f6:['Камера',.49,.156,3.2,'Сравните торец камеры, прямой кожух и поворотную вилку. В режиме «Модель» доступны наклон и поворот.'],
 f9:['Телекамера',.839,.314,2.85,'Камера и подвес повёрнуты независимо от стойки. Ракурс оценён по направлению объектива.'],
 dispatch:['Схват',.833,.413,2.95,'Проследите сужение стрелы к пальцу и сравните наклон наружных щёк схвата.'],
 snow:['Подвес',.166,.315,2.7,'Сравните раму подвеса и закрытые створки. Нижняя часть гусениц на снимке скрыта снегом.'],
 a1:['Створки',.18,.413,2.7,'Рассмотрите боковой скос створок и их задние стенки. Цвета по снимку приблизительны.'],
 p14:['Ходовая',.48,.797,2.12,'Сверьте ступицы, зазоры между башмаками и выход кабелей в кормовой части.'],
 p32:['Мониторы',.51,.534,1.66,'Сравните посадку трёх мониторов и приборный блок. Сигнал на экранах формируют виртуальные камеры.'],
 p34:['Рычаги',.485,.414,2.25,'Сверьте наклон трёх рукояток и положение тумблеров. Подписи и функции восстановлены условно.']
};
let priorFrame='', closeup=param.get('detail')==='1', divider=50, formerDesk;
isOld=param.get('old')==='1';
function deskPhotoCamera(key,aspect){
 const close=key==='p34',cam=new T.PerspectiveCamera(close?12.630693:19.149424,aspect,.01,25);
 if(close){cam.position.set(-2.000717,2.105356,.145712);cam.quaternion.set(.2484421,.6854161,.2521591,-.6363152)}
 else{cam.position.set(.751058,1.941132,4.236873);cam.quaternion.set(-.1017597,.0828646,.0141455,.9912509)}
 return cam;
}
function oldConsole(){
 if(!formerDesk)formerDesk=makeOldConsole(T,targets.map(t=>t.texture));
 return formerDesk;
}
function beforeDesk(w){
 const f=frames[frame],h=Math.round(w*f[3]/f[2]),ratio=R.getPixelRatio();
 if(needsFeeds)feeds();
 R.setPixelRatio(1);R.setSize(w,h,false);R.shadowMap.enabled=false;
 R.render(oldConsole().scene,deskPhotoCamera(frame,w/h));
 const img=cvs.toDataURL();R.setPixelRatio(ratio);cvs.style.width='';dirty();return img
}
function matchScale(){
 if(mode!=='compare')return;
 const [,x,y,scale]=details[frame],f=frames[frame];
 const mag=closeup?scale:1;
 for(const node of [$('photo'),$('before'),$('photoRender')]){
   let rect=node.parentElement;
   let w=rect.clientWidth,h=rect.clientHeight;
   if(!w||!h)continue;
   const dw=Math.min(w,h*f[2]/f[3]),dh=dw*f[3]/f[2];
   const tx=bounds((.5-x)*mag,-(mag-1)/2,(mag-1)/2)*dw;
   const ty=bounds((.5-y)*mag,-(mag-1)/2,(mag-1)/2)*dh;
   node.style.transform='translate('+tx+'px,'+ty+'px) scale('+mag+')'
 }
}
// Stable share links preserve view selectors, not evolving mechanical pose/progress.
function buildViewURL(href,state){
 const url=new URL(href),q=url.searchParams;
 for(const k of ['task','photo','layer','detail','near','play','old','focus','camera','auto','post','tempo','feed'])q.delete(k);
 q.set('model',state.year);q.set('view',state.mode);
 if(state.mode==='compare'){
  q.set('photo',state.frame);q.set('layer',state.layer);
  if(state.closeup)q.set('detail','1');
  if(state.isOld)q.set('old','1');
 }else if(state.mode==='desk'){
  if(state.task)q.set('task',state.task);
  if(state.feed>=0&&state.feed<=3){
   if(state.task==='clear'&&state.feed===3)q.set('camera',state.site==='wire'?'wire':state.site?'tower':'roof');
   else if(state.feed<3)q.set('feed',String(state.feed));
  }else if(state.deskView==='meter'||state.deskView==='near')q.set('near',state.deskView==='meter'?'meter':'1');
  if(state.task&&[1,4].includes(state.tempo))q.set('tempo',String(state.tempo));
  if(state.task&&state.feed<0&&state.deskView==='wide')q.set('post','1');
  if(state.task&&state.auto)q.set('auto','1');
 }else if(state.mode==='model'){
  if(state.year==='1987'&&state.variant==='measure')q.set('focus','size');
  else if(state.focus&&state.focus!=='iso')q.set('focus',state.focus);
 }
 return url;
}
function shareState(){
 if(location.protocol==='file:')return;
 const url=buildViewURL(location.href,{
  year,mode,frame,layer,closeup,isOld,variant,focus:view,deskView,feed:feedNumber,site:siteView,tempo:timeScale,
  task:mode==='desk'?(roof.active?'clear':exercise.on?'survey':''):'',
  auto:autoplay.on&&!autoplay.paused
 });
 if(mode==='desk'&&guide&&!guide.follow)url.searchParams.set('guide','0');else url.searchParams.delete('guide');
 history.replaceState(null,'',url)
}
function showCompare(){
 const f=frames[frame],deskFrame=isDeskFrame(),d=details[frame],cmp=$('comparison');
 if(deskFrame){ensureDesk();deskView=frame==='p34'?'near':'wide';apply(false)}
 const was=deskFrame?'Исходный пульт':prev,now=deskFrame?'Новый пульт':rev;
 $('title').textContent=f[1];$('eyebrow').textContent=(deskFrame?'Пост оператора':name+' · '+year)+' · '+f[0];
 $('tools').innerHTML='';
 $('panel').innerHTML='<div class="row"><h2>Архивные снимки</h2><span class="count"></span></div><div class="stack" id="photos">'+Object.entries(frames).map(([code,x])=>'<button data-frame="'+code+'" class="choice"><img alt="" src="'+asset(x[4])+'"><span>'+x[1]+'<small>'+x[0]+'</small></span></button>').join('')+'</div>'+
 '<div class="divider stack" id="opacity" hidden><label for="opacityControl" class="row">Видимость 3D <output id="percent"></output></label><input type="range" id="opacityControl" min="0" max="100" value="'+Math.round(100*mix)+'"></div>'+
 '<div class="stack inspect"><button id="enlarge">'+svg('plus')+'Увеличить узел</button><div class="sub" id="note"></div></div>'+
 '<div class="bottom stack"><button class="cta" id="takePose">'+svg(deskFrame?'desk':'cube')+(deskFrame?'Открыть пульт':'Рассмотреть в 3D')+svg('next')+'</button></div>';
 $('buttons').innerHTML=choices([['triple','Все три'],['wipe','Шторка'],['overlay','Наложение'],['large','Крупно']],'layer')+
 '<span class="revGroup">'+choices([['old','До'],['new','После']],'rev')+'</span>';
 $('photo').src=asset(f[4]);$('photo').alt=f[1]+' · '+f[0];$('pcap').textContent='Архив · '+f[0];$('bcap').textContent=deskFrame?was:'До · '+was;
 $('note').textContent=d[4];
 const buttons=all('[data-frame]');
 document.querySelector('.count').textContent=(Object.keys(frames).indexOf(frame)+1)+' / '+buttons.length;
 for(const b of buttons){b.setAttribute('aria-pressed',b.dataset.frame===frame+'');b.onclick=()=>{
  const top=$('panel').scrollTop;frame=b.dataset.frame;isOld=false;showCompare();workspace();$('panel').scrollTop=top;
  if(window.innerWidth<=900)document.querySelector('.field').scrollIntoView({block:'start'});
 }}
 $('takePose').onclick=()=>{if(!deskFrame){variant=frame;pose={...archive[variant]}}go(deskFrame?'desk':'model',deskFrame&&frame==='p34'?'near':'wide')};
 const track=$('wipeTrack');
 const changeCut=x=>{
  divider=bounds(x,0,100);cmp.style.setProperty('--cut',divider+'%');
  track.setAttribute('aria-valuenow',Math.round(divider));track.setAttribute('aria-valuetext','Архив '+Math.round(divider)+'%')
 };
 const slide=e=>{const box=track.getBoundingClientRect();changeCut((e.clientX-box.x)*100/box.width)};
 track.onpointerdown=e=>{track.setPointerCapture(e.pointerId);slide(e)};
 track.onpointermove=e=>{if(track.hasPointerCapture(e.pointerId))slide(e)};
 track.onkeydown=e=>{
  const q={ArrowLeft:divider-2,ArrowRight:divider+2,Home:0,End:100}[e.key];
  if(q!==undefined){e.preventDefault();changeCut(q)}
 };
 function layout(){
  over=layer==='overlay';const triple=layer==='triple',wipe=layer==='wipe';
  if(triple)isOld=false;
  cmp.className=triple?'triple':wipe?'overlay wipe':over?'overlay':layer==='large'?'large':'';
  $('pre').hidden=!triple;track.hidden=!wipe;$('wipeLabel').textContent=isOld?was:now;changeCut(divider);
  if(triple&&f[3]>f[2])cmp.classList.add('portrait');
  if(triple&&priorFrame!==frame){
   const w=Math.min(f[2],1280);
   $('before').src=deskFrame?beforeDesk(w):plate(frame,true,w);priorFrame=frame
  }
  if(!deskFrame)place(frame,isOld);
  $('opacity').hidden=!over;cvs.style.opacity=over?mix:1;
  $('mcap').textContent=deskFrame?(isOld?was:now):isOld?'До · '+was:'После · '+now;
  $('caption').textContent=wipe?'Перетащите границу между фото и моделью':over?'Регулируйте видимость модели':'';
  $('enlarge').innerHTML=svg(closeup?'minus':'plus')+(closeup?'Весь кадр':'Увеличить · '+d[0].toLowerCase());
  $('enlarge').setAttribute('aria-pressed',String(closeup));
  all('[data-layer]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.layer===layer+''));
  document.querySelector('.revGroup').hidden=triple;
  all('[data-rev]').forEach(e=>{e.setAttribute('aria-pressed',(e.dataset.rev==='old')===isOld)});
  $('percent').value=Math.round(mix*100)+'%';styleInput($('opacityControl'));matchScale();shareState();dirty()
 }
 $('enlarge').onclick=()=>{closeup=!closeup;layout()};
 $('opacityControl').oninput=e=>{mix=e.target.value/100;cvs.style.opacity=mix;$('percent').value=Math.round(mix*100)+'%';styleInput(e.target)};
 all('[data-layer]').forEach(e=>e.onclick=()=>{layer=e.dataset.layer;layout()});
 all('[data-rev]').forEach(b=>b.onclick=()=>{isOld=b.dataset.rev==='old';layout()});
 layout()
}
const cmdDefs={track:['Ход','Назад','Вперёд',22],turn:['Поворот шасси','Вправо','Влево',28],yaw:['Поворот опоры','Вправо','Влево',28],arm:['Стрела','Вниз','Вверх',-6],claw:['Схват','Сжать','Раскрыть',12],bucket:['Ковш','Вниз','Вверх',14],tip:['Наклон ковша','На себя','От себя',10],wrist:['Кисть','На себя','От себя',13]};
if(first){cmdDefs.tvPan=['Поворот камеры','Влево','Вправо',30];cmdDefs.tvTilt=['Наклон камеры','Вниз','Вверх',15];cmdDefs.wrist=['Поворот грейфера','Влево','Вправо',28];cmdDefs.claw[0]='Грейфер'}
let currentCommand='claw';
function showDesk(){
 ensureDesk();apply(false);feedNumber=-1;

 $('eyebrow').textContent=name+' · '+year+' · '+rev;$('title').textContent='Пост оператора';
 $('tools').innerHTML=button('save','save','GLB','Скачать 3D-модель поста');$('save').onclick=()=>download(true);
 $('buttons').innerHTML=choices([['wide','Весь пост'],['near','Пульт крупно'],['meter','Дозиметр'],['0','Ход'],['1',first?'Грейфер':'Схват'],['2','Общий вид']],'cam');
 $('caption').textContent='';$('panel').innerHTML='<div class="row"><h2>Управление</h2><button id="reset" class="reset">'+svg('home')+'Сбросить</button></div><div class="stack"><p class="sub">Выберите рычаг на пульте. Потяните его вверх или вниз либо используйте кнопки под списком.</p><div class="stack"><select id="part" aria-label="Механизм">'+Object.entries(cmdDefs).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select><div class="flex"><button data-dir="-1" id="neg"></button><button data-dir="1" id="pos"></button></div></div><span id="info" aria-live="polite"></span></div>'+
 '<div class="dose"><button id="doseZoom" aria-label="Рассмотреть дозиметр"><span>Мощность дозы</span><strong id="radiation">—</strong></button><progress id="doseBar" max="200" value="0"></progress><small>Учебная имитация. Удерживайте ↑ или ↓, чтобы изменить положение машины.</small></div>'+
 '<fieldset class="divider"><legend>Движение шасси</legend><div class="keys"><span></span><button aria-label="Вперёд" data-key="w">↑</button><span></span><button aria-label="Влево" data-key="a">←</button><button aria-label="Назад" data-key="s">↓</button><button aria-label="Вправо" data-key="d">→</button></div></fieldset>'+
 '<div class="sub">W A S D — шасси. Q и E — выбранный механизм. Нажмите на экран телевизора, чтобы развернуть изображение.</div>'+
 '<div class="bottom stack">'+(offline?button('compareDesk','compare','Сравнить с фото'):'<a class="cta" href="./operator.html?model=' +year+'">Пост в VR '+svg('next')+'</a>')+'<p class="sub">Пульт по снимкам 1987 года. Связь с моделью, функции переключателей и виды с камер условны.</p></div>';
 if($('compareDesk'))$('compareDesk').onclick=()=>{frame=deskView==='near'?'p34':'p32';layer='triple';go('compare')};
 $('reset').onclick=()=>{reset();setDeskView('wide')};$('part').onchange=()=>selectAction($('part').value);
 all('[data-cam]').forEach(b=>b.onclick=()=>setDeskView(b.dataset.cam));
 for(const e of all('[data-key],[data-dir]')){e.onpointerdown=ev=>{e.setPointerCapture(ev.pointerId);e.classList.add('pressed');if(e.dataset.key)runKey(e.dataset.key);else engage(currentCommand,Number(e.dataset.dir))};e.onlostpointercapture=e.onpointercancel=()=>{e.classList.remove('pressed');release()};e.onkeydown=ev=>{if(['Enter',' '].includes(ev.key))e.onpointerKey=true};e.onclick=ev=>{if(e.onpointerKey||!ev.detail){e.onpointerKey=false;e.dataset.key?runKey(e.dataset.key):engage(currentCommand,+e.dataset.dir);release()}}}
 $('doseZoom').onclick=()=>setDeskView(deskView==='meter'?'wide':'meter');readMeter();selectAction(currentCommand);setDeskView(deskView)
}
function setDeskView(key){guide?.reset();release();feedNumber=/^\d$/.test(key)?+key:-1;if(feedNumber<0)deskView=key;
 guide?.update(true);
 if($('panorama')){
  $('panorama').textContent=feedNumber===3&&!siteView?'К роботу':'Обзор кровли';
  for(const [id,view] of [['siteView',true],['panorama',false],['wireView','wire']]){
   $(id).setAttribute('aria-pressed',String(feedNumber===3&&siteView===view));
  }
 }
 shareState();
 for(const b of all('[data-cam]'))b.setAttribute('aria-pressed',key===b.dataset.cam+'');syncViews();dirty()}
function selectAction(id){
 if(!cmdDefs[id])return;
 currentCommand=id;
 if($('part')){if($('part').value!==id)$('part').value=id;setText($('neg'),cmdDefs[id][1]);setText($('pos'),cmdDefs[id][2])}
}
function release(){const wasActive=!!active;if(active){let p=active.obj?.pivot;if(p){p.rotation.set(0,0,0);p.position.set(0,0,0)}needsFeeds=true;dirty()}active=null;press=null;all('.pressed').forEach(b=>b.classList.remove('pressed'));if(wasActive){updateRoof();drawCourse()}}
function moveCmd(dt){
 if(!active)return;let {id,dir,obj}=active;
 if(roof.active&&(id==='track'||id==='turn')){
   roof.drive(pose,dt*timeScale,id==='track'?dir:0,id==='turn'?dir:0);
   apply()
 }else if(exercise.on&&(id==='track'||id==='turn')){
   if(exercise.drive(dt*timeScale,active)) apply(false)
 }else control(id,dir*dt*cmdDefs[id][3]*(fast?1.8:1));
 if(obj){let g=obj.pivot;
 if(obj.kind==='slider')g.position.z=-dir*19;else if(['yaw','turn'].includes(id))g.rotation.z=dir*.43;else g.rotation.x=-dir*.45}
 info(cmdDefs[id][0]+' · '+cmdDefs[id][dir===1?2:1])
}
function engage(id,dir,obj){
 if(!cmdDefs[id]||(mode==='desk'&&$('missionResult')?.hidden===false))return;
 if(autoplay.on)manual();if(roof.active){roof.cancel();if(id!=='track'&&id!=='turn')roof.work.motor.stop()}
 exercise.turning=false;
 if(active?.obj&&active.obj!==obj){active.obj.pivot.rotation.set(0,0,0);active.obj.pivot.position.set(0,0,0)}
 active={id,dir,obj:obj||desk?.controls.find(o=>o.action===id)};selectAction(id);moveCmd(.085)
}
function runKey(k){const d={w:['track',1],s:['track',-1],a:['turn',1],d:['turn',-1],q:[currentCommand,-1],e:[currentCommand,1]}[k];if(d)engage(...d)}
const ray=new T.Raycaster();
function pick(e){
 if(mode!=='desk'||feedNumber>=0)return;
 const b=cvs.getBoundingClientRect(),q=new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
 ray.setFromCamera(q,deskCamera());
 let h=ray.intersectObjects([...desk.controls.map(x=>x.mesh),...desk.screens,desk.meter],true)[0];
 if(!h)return;
 if(desk.meter.getObjectById(h.object.id))return {meter:true,name:'Измеритель мощности дозы'};
 return desk.controls.find(x=>x.mesh===h.object)??{screen:desk.screens.indexOf(h.object)}
}
cvs.onpointerdown=e=>{
 if(mode==='model'){if(spin)stop();return}
 if(mode!=='desk')return;if(guide?.grab(e))return;if(feedNumber===3){
   orbitDrag={x:e.clientX,angle:orbitAngle};
   cvs.setPointerCapture(e.pointerId);return
 }
 if(feedNumber>=0){setDeskView('wide');return}
 const o=pick(e);if(!o)return;if(o.meter){setDeskView(deskView==='meter'?'wide':'meter');return}if(o.screen!==undefined){setDeskView(''+o.screen);return}
 if(o.action==='mode'){fast=!fast;info(fast?'Ускоренный показ':'Обычная скорость');o.pivot.rotation.y=fast?1:0;o.pivot.rotation.x=fast?.4:0;dirty();return}
 if(o.action==='reset'){manual();reset();return}
 selectAction(o.action);info(o.name+' · потяните рычаг');press={o,x:e.clientX,y:e.clientY};cvs.setPointerCapture(e.pointerId)
};
cvs.addEventListener('wheel',ev=>guide?.wheel(ev),{passive:false});
cvs.onpointermove=e=>{
 if(guide?.move(e))return;
 if(orbitDrag){
   orbitAngle=orbitDrag.angle+(orbitDrag.x-e.clientX)*.009;
   needsFeeds=true;dirty();return
 }
 if(mode!=='desk')return;if(press){
   let dy=press.y-e.clientY,dx=e.clientX-press.x,dist=Math.abs(dx)>Math.abs(dy)?-dx:dy;
   if(Math.abs(dist)>4){if(!active||active.dir!==Math.sign(dist))engage(press.o.action,Math.sign(dist),press.o)}
   else if(active){let q=press;release();press=q}return}
 const item=pick(e);cvs.style.cursor=item||feedNumber>=0?'pointer':'default';
 if(item!==hover&&!active){hover=item;info(item?.name??(item?.screen!==undefined?'Канал '+(item.screen+1):''))}
};
cvs.onlostpointercapture=cvs.onpointercancel=()=>{if(orbitDrag||press)release();orbitDrag=null;guide?.drop()};
document.addEventListener('keydown',e=>{
 if(mode!=='desk'||e.ctrlKey||e.metaKey)return;
 if(e.code==='Escape')guide?.close();
 if(e.target.closest?.('select,input,textarea,dialog,[contenteditable=true]'))return;
 if(e.code==='Space'&&(active||roof.busy||exercise.turning||autoplay.on&&!e.target.closest?.('button,a,summary'))){
   e.preventDefault();if(e.repeat)return;
   if(autoplay.on)playScenario();
   else {release();exercise.turning=false;roof.cancel();roof.work.motor.stop();exercise.motor.stop();updateRoof();drawCourse();dirty()}
   return
 }
 if(e.repeat){if(e.code.startsWith('Arrow'))e.preventDefault();return}
 const key=({ArrowLeft:'a',ArrowRight:'d',ArrowDown:'s',ArrowUp:'w',KeyA:'a',KeyD:'d',KeyW:'w',KeyS:'s',KeyQ:'q',KeyE:'e'})[e.code];
 if(key&&e.target.tagName!=='SELECT'){e.preventDefault();runKey(key);document.querySelector('[data-key="'+key+'"]')?.classList.add('pressed')}
});
document.addEventListener('keyup',e=>{if(e.code.startsWith('Arrow')||/^Key[WASDQE]$/.test(e.code))release()});window.addEventListener('blur',()=>{if(!autoplay.on)exercise.turning=false;release();drawCourse()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&mode==='desk'){
   release();
   if(autoplay.on&&!autoplay.paused&&$('missionResult')?.hidden)playScenario();
   else if(!autoplay.on){exercise.turning=false;roof.cancel();exercise.motor.stop();roof.work.motor.stop();updateRoof();drawCourse()}
 }
});
// For the export snapshot only, after expanding instanced objects.
// Re-index each mesh that contains triangles of zero area. Preserve the
// source geometry, normals, UV seams and the draw groups of other objects.
function cleanExportGeometry(root,T) {
  const a = new T.Vector3(), b = a.clone(), c = a.clone();
  const done = new Map();
  let skipped=0;
  root.traverseVisible(o=>{
    if(!o.isMesh || o.isInstancedMesh || Array.isArray(o.material))return;
    const g=o.geometry;
    if(done.has(g)){o.geometry=done.get(g);return}
    const pos=g.attributes.position, ix=g.index?.array;
    const n=ix?.length??pos.count;
    const kept=[];
    let lost=0;
    for(let i=0;i+2<n;i+=3){
      const x=ix?ix[i]:i, y=ix?ix[i+1]:i+1, z=ix?ix[i+2]:i+2;
      a.fromBufferAttribute(pos,x);b.fromBufferAttribute(pos,y);c.fromBufferAttribute(pos,z);
      if(b.sub(a).cross(c.sub(a)).lengthSq()<=4e-26){lost++; continue}
      kept.push(x,y,z);
    }
    if(lost && kept.length){
      const next=new T.BufferGeometry().copy(g);
      next.clearGroups();
      next.setIndex(kept);next.setDrawRange(0,kept.length);
      skipped+=lost;o.geometry=next;
    }
    done.set(g,o.geometry);
  });
  return skipped;
}

async function download(isDesk){
 const b=$('save');b.disabled=true;let stages=[];
 try{
  const tree=isDesk?desk.root:robot;
  let copy=tree.clone(true);
  if(!isDesk&&!first){
   copy.scale.multiplyScalar(tree.userData.metersPerUnit);
   copy.userData.dimensionsWithoutLooseCable=self.envelope();
   if(variant==='measure')copy.traverse(o=>{if(o.userData.trailing)o.visible=false});
  }copy.userData={...copy.userData,illustrative:true,measured:false};
  if(isDesk){
   feeds();
   copy.traverse(o=>{if(o.name.startsWith('Кинескоп ')){
    const src=targets[Number(o.name.slice(-1))-1];
    const {width:w,height:h}=src,rgba=new Uint8Array(4*w*h);
    R.readRenderTargetPixels(src,0,0,w,h,rgba);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(w,h);
    const levels=Array.from({length:256},(_,i)=>Math.round(255*(i<=.798?12.92*i/255:1.055*(i/255)**(1/2.4)-.055)));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=4*(y*w+x),j=4*((h-1-y)*w+x);for(let k=0;k<3;k++)img.data[j+k]=levels[rgba[i+k]];img.data[j+3]=255
    }
    ctx.putImageData(img,0,0);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    o.material=new T.MeshBasicMaterial({map,color:0xeaf1ff});stages.push(map)
   }})
  }
  // Ordinary glTF nodes preserve every tread and bolt in viewers without EXT_mesh_gpu_instancing.
  const instances=[];copy.traverseVisible(o=>{if(o.isInstancedMesh)instances.push(o)});
  for(const a of instances){const parent=a.parent,group=new T.Group();group.name=a.name||'Повторяющиеся элементы';group.position.copy(a.position);group.quaternion.copy(a.quaternion);group.scale.copy(a.scale);parent.add(group);
    for(let i=0;i<a.count;i++){const child=new T.Mesh(a.geometry,a.material);a.getMatrixAt(i,child.matrix);child.matrix.decompose(child.position,child.quaternion,child.scale);group.add(child)}
    parent.remove(a)
  }
  if(!isDesk)cleanExportGeometry(copy,T);
  copy.updateMatrixWorld(true);const file=await new GLTFExporter().parseAsync(copy,{binary:true,onlyVisible:true,maxTextureSize:4096,trs:true});
  let a=document.createElement('a');a.download=isDesk?'Mobot_Console_1987.glb':'Mobot_'+year+'_'+rev+'.glb';a.href=URL.createObjectURL(new Blob([file],{type:'model/gltf-binary'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(e){console.error(e);alert('Не удалось сохранить GLB. Повторите в Chrome или Edge.')}finally{for(const tex of stages)tex.dispose();b.disabled=false}
}
const glyphs={
 iso:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 side:'M4 13h16a4 4 0 0 1 0 8H4a4 4 0 0 1 0-8Zm3 4h10M9 13V9h6v4M12 9l5-6 5 4',
 other:'M20 13H4a4 4 0 0 0 0 8h16a4 4 0 0 0 0-8Zm-3 4H7m8-4V9H9v4m3-4L7 3 2 7',
 head:'M10 2h4v6h-4zM10 6 4 11v6l4 4m6-15 6 5v6l-4 4',
 camera:'M3 6h12v12H3zM15 10l6-3v10l-6-3',
 lens:'M3 5h18v13H3zM8 21h8M9 12l3-3 3 3',
 lower:'M3 5h18v13H3zM8 21h8m-7-11 3 3 3-3',
 wheel:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0m6 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 top:'M3 4h4v16H3zm14 0h4v16h-4zM7 8h10M7 16h10m-5-4V2',
 meter:'M3 18a10 10 0 1 1 18 0H3zm9-4 5-6m-6 6h2',
 wide:'M2 4h20v13H2zm5 17h10m-5-4v4',
 near:'M3 7h18M3 17h18M8 4v6m8 4v6',
 spin:'M3 11a9 5 0 1 1 4 5l-4-3m0 5v-5h5',
 size:'M3 5v14m18-14v14M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4',
 share:'M8 9H5v12h14V9h-3M12 15V2m-5 5 5-5 5 5'
};
function symbol(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[k]+'"/></svg>'}
function workspace(){
 const panel=$('panel');
 mobileViews();
 panel.removeAttribute('data-section');
 if(mode==='model'){
  $('eyebrow').textContent='Чернобыльская АЭС  /  '+year;
  $('spin').insertAdjacentHTML('afterbegin',symbol('spin'));
  $('save').setAttribute('aria-label',$('save').title);
  const tabs=document.createElement('div');tabs.className='sections';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Разделы управления');
  panel.querySelector('.divider').before(tabs);
  const sections=[['Механизмы','.sliders'],['Положения','fieldset'],...first?[]:[['Габариты','.dimensions']]];
  for(const [label,sel] of sections){
   const b=document.createElement('button');b.textContent=label;tabs.append(b);
   b.onclick=()=>{sections.forEach(([l,s],i)=>{panel.querySelector(s).hidden=l!==label;tabs.children[i].setAttribute('aria-pressed',String(l===label))});panel.dataset.section=sel.slice(1)};
  }
  tabs.children[!first&&variant==='measure'?2:0].click();
  panel.querySelector('legend').textContent='Выберите положение машины';
  const measureButton=panel.querySelector('[data-pose=measure]');
  if(measureButton)measureButton.textContent='Установить контрольную позу';
  $('caption').textContent=matchMedia('(pointer:coarse)').matches?'Вращайте одним пальцем, меняйте масштаб двумя':'Вращайте мышью  ·  Меняйте масштаб колесом';
  if(R.isCanvasFallback)$('caption').textContent+='  ·  Без WebGL';
 }
 if(mode==='desk'){
  panel.querySelector('h2').textContent='Управление роботом';
  $('caption').textContent=R.isCanvasFallback?'Без WebGL · Частота изображения снижена для управления':'При движении экраны обновляются поочередно; на паузе все каналы обновлены';
  panel.querySelector('.sub').textContent='Удерживайте кнопку или двигайте рычаг на пульте.';
  panel.querySelector('.dose small').textContent='Учебные показания. Перемещайте робота стрелками, чтобы увидеть изменение уровня.';
  panel.querySelector('.divider').after(panel.querySelector('.dose'));
 }
 for(const b of all('#buttons [data-view],#buttons [data-cam]')){
  let key=b.dataset.view||b.dataset.cam;
  b.insertAdjacentHTML('afterbegin',symbol(glyphs[key]?key:'wide'));
 }
 if(mode==='compare')$('tools').innerHTML='<button id="prevPic" aria-label="Предыдущий снимок">'+svg('arrow')+'</button><button id="nextPic" aria-label="Следующий снимок">'+svg('next')+'</button>';
 if(mode==='compare')for(const [id,d] of [['prevPic',-1],['nextPic',1]])$(id).onclick=()=>{
  const pics=all('[data-frame]'),i=pics.findIndex(p=>p.dataset.frame===frame);
  pics[(i+d+pics.length)%pics.length].click();$(id).focus({preventScroll:true})
 };
 panel.classList.remove('autoplaying');
 if(mode==='desk'){arrangeRoute();scenarioUI()}else panel.classList.remove('training');
 if(!offline){
  const link=document.createElement('button');link.id='copyView';link.title='Копировать ссылку на режим';link.setAttribute('aria-label',link.title);link.innerHTML=symbol('share');
  link.onclick=async()=>{shareState();try{await navigator.clipboard.writeText(location.href);$('notice').textContent='Ссылка на режим скопирована';setTimeout(()=>$('notice').textContent='',2300)}catch{prompt('Ссылка на режим (задание начнётся заново)',location.href)}};
  if(mode==='compare'){$('tools').append(link);link.style.display='inline-flex'}else{ $('tools').append(link); const compact=$('compactViews');if(compact){const quickShare=link.cloneNode(true);quickShare.id='mobileShare';quickShare.onclick=link.onclick;compact.append(quickShare)}}
 }
}
function mobileViews(){
 $('compactViews')?.remove();
 if(mode==='compare')return;
 const items=all('#buttons button');
 const box=document.createElement('div');box.id='compactViews';
 const jump=mode==='desk'?'meter':first?'camera':'head';
 const key=b=>b.dataset.cam||b.dataset.view;
 box.innerHTML='<button aria-label="Предыдущий вид">'+svg('arrow')+'</button><select aria-label="Все ракурсы">'+items.map(b=>'<option value="'+key(b)+'">'+b.textContent+'</option>').join('')+'</select><button aria-label="Следующий вид">'+svg('next')+'</button><button id="quickView">'+symbol(jump)+items.find(b=>key(b)===jump).textContent+'</button>';
 $('buttons').after(box);
 const [prev,sel,next,quick]=box.children;
 sel.onchange=()=>items[sel.selectedIndex].click();
 prev.onclick=()=>items[(sel.selectedIndex+items.length-1)%items.length].click();
 next.onclick=()=>items[(sel.selectedIndex+1)%items.length].click();
 quick.dataset.original=quick.innerHTML;quick.onclick=()=>items.find(b=>key(b)===(sel.value===jump?key(items[0]):jump)).click();
 syncViews()
}
function syncViews(){
 const select=document.querySelector('#compactViews select');
 if(!select)return;
 const b=document.querySelector('#buttons [aria-pressed=true]');
 if(!b)return;
 select.value=b.dataset.cam||b.dataset.view;
 $('quickView').setAttribute('aria-pressed',String(select.value===(mode==='desk'?'meter':first?'camera':'head')))
 const q=$('quickView');q.innerHTML=q.getAttribute('aria-pressed')==='true'?symbol(mode==='desk'?'wide':'iso')+(mode==='desk'?'Весь пост':'Общий вид'):q.dataset.original;
}

function go(to,near='wide'){
 guide?.destroy();guide=null;instruments=null;
 manual();
 if(roof.active){Object.assign(key.shadow.camera,{left:-2.5,right:2.5,bottom:-2.5,top:2.5});key.shadow.camera.updateProjectionMatrix();roof.enable(false);$('panel').classList.remove('clearing','training');reset()}

 if(to!=='compare'&&mode==='compare')priorFrame='';
 if(mode==='desk'&&exercise.on){exercise.on=false;reset()}

 stop();release();mode=to;let cmp=to==='compare';$('comparison').hidden=!cmp;$('viewport').hidden=cmp;
 $(cmp?'photoRender':'viewport').appendChild(cvs);cvs.style.opacity=1;cvs.style.cursor='';orbit.enabled=to==='model';
 document.querySelector('main').dataset.mode=to;for(const b of all('nav button[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===to+'');
 if(graphics)graphics.set('');
 if(mode==='model')showModel();else if(cmp)showCompare();else{deskView=near;showDesk()}
 workspace();$('panel').scrollTop=0;shareState();dirty()
}
all('nav button[data-mode]').forEach(b=>b.onclick=()=>go(b.dataset.mode));

for(const b of all('[data-machine]')){
 b.setAttribute('aria-pressed',b.dataset.machine===year);
 b.onclick=()=>{if(b.dataset.machine===year)return;shareState();const url=new URL(location.href);url.searchParams.set('model',b.dataset.machine);for(const p of ['photo','play','detail','old','focus'])url.searchParams.delete(p);location.href=url.href}
}
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('hideBrand');document.querySelector('header').hidden=document.body.classList.contains('hideBrand')}dirty()};
new ResizeObserver(dirty).observe($('stage'));window.addEventListener('resize',dirty);
// The CPU renderer can take longer than a display frame. Leave a real idle
// window between costly paints so pointer/keyboard events can reach the player.
// The visual rate is independent of the existing mechanical timestep.
function nextCanvasPaintAt(start,end){
 const cost=Math.max(0,end-start);
 return end+Math.max(65,Math.min(1800,cost*1.25));
}
function nextDeskPaintAt(start,end){
 const cost=Math.max(0,end-start);
 return end+Math.max(90,Math.min(1800,cost*1.25));
}
function deskMotion(){
 return mode==='desk'&&!autoplay.paused&&(autoplay.on||!!active||exercise.turning||(exercise.on&&exercise.moving)||
  (roof.active&&(roof.busy||roof.work.falling||!!roof.work.motor.left||!!roof.work.motor.right)));
}
let nextCanvasPaint=0,nextDeskPaint=0,wasDeskMoving=false;
function tick(t){
 let dt=Math.min(R.isCanvasFallback ? .24 : .09,Math.max(0,t-lastTime)*.001);lastTime=t;
 if(timer)cycle(t);if(spin){let delta=ortho.position.clone().sub(orbit.target);delta.applyAxisAngle(V(0,1,0),dt*.44);ortho.position.copy(orbit.target).add(delta);orbit.update();dirty()}
 scenarioTick(dt);
 if(mode==='desk'&&!autoplay.paused&&exercise.on&&(exercise.turning||(!autoplay.on&&active?.id!=='track'&&active?.id!=='turn'&&exercise.moving))&&exercise.drive(dt*timeScale))apply(false);
 if(active)moveCmd(dt);
 guide?.update();
 if(!autoplay.paused)instruments?.tick(roof.active?'clear':exercise.on?'survey':'',dt,timeScale);
 soundTick();
 const drifting=graphics?.active&&graphicsTask()&&!autoplay.paused&&
  graphics.step(dt,roof.active?roof.work:null,exercise);
 if(drifting){needsFeeds=true;dirty()}
 const moving=deskMotion()||!!drifting;
 if(wasDeskMoving&&!moving){needsFeeds=true;dirty();updateRoof();drawCourse()}
 wasDeskMoving=moving;
 if(needsPaint&&(!R.isCanvasFallback||performance.now()>=nextCanvasPaint)&&(!moving||performance.now()>=nextDeskPaint)){
  const start=performance.now();paint();const end=performance.now();
  if(R.isCanvasFallback)nextCanvasPaint=nextCanvasPaintAt(start,end);
  if(moving)nextDeskPaint=graphics?.active?
    end+Math.max(feedNumber<0?35:13,Math.min(240,(end-start)*.65)):nextDeskPaintAt(start,end);
 }
 requestAnimationFrame(tick);
}
go(['desk','compare'].includes(param.get('view'))?param.get('view'):'model',param.get('near')==='meter'?'meter':param.get('near')?'near':'wide');
if(mode==='model'&&(['iso','side','other','head','wheel','top'].includes(param.get('focus'))||(first&&['camera','lens','lower'].includes(param.get('focus'))))){selectView(param.get('focus'));shareState()}
if(mode==='model'&&param.get('focus')==='size'&&!first){all('[data-pose]').find(b=>b.dataset.pose==='measure').onclick();document.querySelector('.sections button:last-child').click();measure();shareState()}
if(mode==='desk'&&param.get('task')==='survey')$('train').click();
if(mode==='desk'&&param.get('task')==='clear'){
 startRoof();
 if(param.get('tempo')==='1'||param.get('tempo')==='4'){
   timeScale=Number(param.get('tempo'));$('rate').textContent='×'+timeScale;
 }
 if(param.get('camera')==='wire')$('wireView').click();
 if(param.get('camera')==='tower')$('siteView').click();
 if(param.get('camera')==='roof')$('panorama').click();
}
// Explicit camera/feed/near take priority over the task's default camera. Legacy post=1 wins for full automatic desk view.
if(mode==='desk'){
 if(param.get('post')==='1')setDeskView('wide');
 else if(['0','1','2'].includes(param.get('feed')))setDeskView(param.get('feed'));
 else if(param.get('near')==='meter')setDeskView('meter');else if(param.get('near'))setDeskView('near');
 if(param.get('auto')==='1'&&(exercise.on||roof.active))playScenario();
 shareState();
}
$('loading').hidden=true;
if(param.has('play')&&mode==='model')play();
window.viewLab=window.view42={year,rev,get fx(){return graphics?.active||false},plate,go,paint,archive,model:self,get desk(){return desk},get pose(){return pose},get camera(){return ortho},get canvas(){return cvs},get selected(){return currentCommand},setDeskView,reset};
requestAnimationFrame(tick);

