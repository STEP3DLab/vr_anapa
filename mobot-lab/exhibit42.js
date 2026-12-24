import * as T from './engine/three.module.min.js';
import {OrbitControls} from './engine/controls/OrbitControls.js';
import {makeMobotV41} from './models/mobot-engineering-v41-wheel-faces.js';
import {createV42,lightRig,archive,camFor,poses,previous} from './model.js';
import {makeConsole} from './console3d.js';
import {GLTFExporter} from './engine/exporters/GLTFExporter.js';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],param=new URLSearchParams(location.search);
const offline=!!window.ARCHIVE_IMAGES;
const icons={cube:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12m9-5-9 5-9-5',compare:'M3 5h18v14H3z M12 2v20 M3 16l4-5 5 5m4-7h1',desk:'M3 5h18v11H3z M6 20h12 M12 16v4 M8 8v5 M16 8v5 M6 10h4m4 2h4',full:'M3 9V3h6 M15 3h6v6M21 15v6h-6 M9 21H3v-6',arrow:'M19 12H5m6-6-6 6 6 6',plus:'M12 5v14m-7-7h14',minus:'M5 12h14',home:'M4 4v6h6 M4 10a8.5 8.5 0 1 1 1 7',play:'M6 3 21 12 6 21Z',pause:'M7 5v14 M17 5v14',save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',fit:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',next:'M5 12h14m-6-6 6 6-6 6'};
const svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[s]+'"/></svg>';
for(const i of all('[data-icon]'))i.outerHTML=svg(i.dataset.icon);
const frames={
 ...(offline?{a1:['A001','Со стороны ковша',1000,722,'A001.jpg'],p14:['P014','Ковш поднят',1000,788,'P014.jpg']}:{}),
 snow:['СКТБ № 4','Испытания на снегу',1000,716,'1987-snow-side.webp'],
 dispatch:['СКТБ № 2','Перед отправкой',1000,756,'1987-before-dispatch.webp'],
 ...(offline?{p32:['P032','Рабочее место',1600,1190,'P032.jpg'],p34:['P034','Панель крупно',1200,1082,'P034.jpg']}:{}),
};
const asset=n=>window.ARCHIVE_IMAGES?.[n]||'./media/'+n;
function renderer(options){try{return new T.WebGLRenderer(options)}catch(err){$('loading').textContent='Для просмотра нужен WebGL 2. Откройте файл в Chrome или Edge с включённым аппаратным ускорением.';throw err}}
const S=new T.Scene(),V=(...a)=>new T.Vector3(...a),R=renderer({antialias:true,alpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,1.85));const cvs=R.domElement;cvs.setAttribute('aria-label','Трёхмерная модель с управлением мышью и касанием');$('viewport').appendChild(cvs);
const self=createV42(T),robot=self.root,k=self.mechanisms,base=makeMobotV41(T);
S.add(robot,base.root);base.root.visible=false;lightRig(T,R,S);
const shade=new T.Group();S.add(shade);
const key=S.children.find(o=>o.isDirectionalLight);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.004;key.shadow.bias=-.00024;key.shadow.radius=3;
Object.assign(key.shadow.camera,{left:-2.5,right:2.5,bottom:-2.5,top:2.5,near:.1,far:14});key.shadow.camera.updateProjectionMatrix();
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const floor=new T.Mesh(new T.PlaneGeometry(35,35),new T.ShadowMaterial({opacity:.2,color:0x24334b}));floor.rotation.x=-Math.PI/2;floor.position.y=.139;floor.receiveShadow=true;shade.add(floor);
function contact(x,z,w,h,a){
 const c=document.createElement('canvas');c.width=128;c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#101723');g.addColorStop(.47,'rgba(21,31,49,.64)');g.addColorStop(1,'rgba(24,36,54,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 let o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:a,depthWrite:false}));o.position.set(x,.14,z);o.rotation.x=-Math.PI/2;shade.add(o);
}
contact(-.05,0,3.1,1.92,.28);for(let z of [-.42,.42])contact(.02,z,2.15,.41,.58);contact(-1.25,0,1.26,1.51,.15);
const ortho=new T.OrthographicCamera(-2,2,1,-1,.02,40);
const orbit=new OrbitControls(ortho,cvs);orbit.minZoom=.48;orbit.maxZoom=7;orbit.minPolarAngle=.01;orbit.maxPolarAngle=Math.PI*.546;orbit.enableDamping=false;orbit.zoomToCursor=true;
let mode='model',pose={...archive.hero},variant='hero',frame=frames[param.get('photo')]?param.get('photo'):Object.keys(frames)[0],isOld=false,over=false,mix=.72,view='iso',timer=null,desk=null,deskView='wide',needsPaint=true,needsFeeds=true,feedNumber=-1,fast=false,spin=false,hover=null,press=null,active=null,lastTime=0,rot=0,drift=0;
const dirty=()=>{needsPaint=true};orbit.addEventListener('change',dirty);
const bounds=(v,a,b)=>Math.max(a,Math.min(v,b)),deg=Math.PI/180;
const joints=[
 ['yaw','Поворот опоры',-30,240],['arm','Подъём стрелы',-9,4],['wrist','Наклон кисти',78,105],['claw','Раскрытие схвата',-10.2,19],['bucket','Подъём ковша',-8.25,30],['tip','Наклон ковша',-12,15]];
function styleInput(el){el.style.setProperty('--pos',(el.value-el.min)/(el.max-el.min)*100+'%')}
function values(){
 for(let [id,name,lo,hi] of joints){let el=$('s-'+id);if(!el)continue;
 const r=(pose[id]-lo)/(hi-lo);
 el.value=(id==='arm'?1-r:r)*100;
 styleInput(el);$('v-'+id).value=Math.round(el.value)+'%'}
}
const info=s=>{if($('info'))$('info').textContent=s};
function apply(guard=true){
 robot.visible=true;base.root.visible=false;
 if(guard){
  pose.bucket=Math.max(pose.bucket,-8.25+Math.max(0,pose.tip-8)*.35);
  if(pose.yaw<39&&pose.bucket>13)pose.bucket=13;
  if(pose.yaw>144&&pose.yaw<220&&pose.arm>3.4)pose.arm=3.4
 }
 self.adjust(variant,pose);values();needsFeeds=true;dirty();
}
function control(id,v,abs=false){
 const j=joints.find(a=>a[0]===id);if(j)pose[id]=bounds(abs?v:pose[id]+v,j[2],j[3]);else if(id==='track'){pose.track+=v;drift=bounds(drift+v*.015,-1.8,1.8)}else if(id==='turn')rot+=v*.015;apply()
}
const feedWidth=window.innerWidth<650?384:640;
const targets=[0,1,2].map(()=>new T.WebGLRenderTarget(feedWidth,feedWidth*.75,{depthBuffer:true}));
const cams=[0,1,2].map(()=>new T.PerspectiveCamera(38,4/3,.03,50));
const yard=new T.Group();S.add(yard);yard.visible=false;
function yardBlock(sz,xyz,color){
 const obj=new T.Mesh(new T.BoxGeometry(...sz),new T.MeshStandardMaterial({color,roughness:.88}));yard.add(obj);obj.position.set(...xyz);obj.receiveShadow=true;return obj
}
for(let i=-8;i<=8;i++)for(let j=-3;j<=3;j++)yardBlock([1.49,.12,1.49],[1.5*i,.077,1.5*j],(i+j)%2?0x949696:0xa1a19e);
for(let side of [-1,1]){yardBlock([27,.58,.32],[0,.415,side*3.45],0x8c9297);for(let i=-7;i<=7;i++)yardBlock([.08,.052,.018],[i*1.6,.545,side*3.28],0x2f3738)}
for(let i=0;i<15;i++){let rock=yardBlock([.22,.14,.31],[-2.5-Math.floor(i/5)*1.2,.23,(i%5)*.43-.72],0x555655);rock.rotation.set(.29,.87*i,.18)}
const robotBackground=new T.Color(0xc7d1d3);
function feeds(){
 S.background=robotBackground;yard.visible=true;shade.visible=false;R.shadowMap.enabled=false;
 yard.position.x=drift;yard.rotation.y=rot;robot.updateMatrixWorld(true);
 cams[0].position.set(.82,1.53,-1.33);cams[0].lookAt(-1.52,.46,0);
 const pin=k.gripper.getWorldPosition(V()),offset=V(-.4,.14,-1.5).applyAxisAngle(V(0,1,0),(pose.yaw-180)*deg);
 cams[1].position.copy(pin).add(offset);cams[1].lookAt(pin.clone().add(V(0,-.435,0)));cams[1].fov=42;cams[1].updateProjectionMatrix();
 cams[2].position.set(-2.85,2.06,-3.75);cams[2].lookAt(-.21,1.02,0);
 for(let i=0;i<3;i++){R.setRenderTarget(targets[i]);R.render(S,cams[i])}
 R.setRenderTarget(null);S.background=null;yard.visible=false;needsFeeds=false;
}
function ensureDesk(){
 if(desk)return;
 desk=makeConsole(T,targets.map(t=>t.texture));desk.scene.background=null;
 desk.camera.userData.initial=desk.camera.fov;desk.closeCamera.userData.initial=desk.closeCamera.fov;
 desk.original=desk.camera.clone();desk.near=desk.closeCamera.clone();
}
function fixDeskCam(c,w,h,normal=1.65){
 c.aspect=w/h;c.fov=2*Math.atan(Math.tan(c.userData.initial*deg/2)*Math.max(.99,normal/c.aspect))/deg;c.updateProjectionMatrix();
}
const monitor=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,2),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({toneMapped:false}));
flatCam.position.z=1;monitor.add(quad);
const isDeskFrame=()=>frame==='p32'||frame==='p34';
function paint(){
 needsPaint=false;let [W,H]=[$('viewport').clientWidth,$('viewport').clientHeight];
 let fc=frames[frame];
 if(mode==='compare'){let slot=$('photoRender'),a=fc[2]/fc[3];W=Math.min(slot.clientWidth,slot.clientHeight*a);H=W/a}
 if(mode==='desk'&&feedNumber>=0){const w=W,h=H;W=Math.min(w,h*4/3);H=W*.75}
 W=Math.max(2,Math.round(W));H=Math.max(2,Math.round(H));
 if(cvs.style.width!==W+'px'||cvs.style.height!==H+'px'){R.setSize(W,H);cvs.style.left='50%';cvs.style.top='50%';cvs.style.transform='translate(-50%,-50%)'}
 R.shadowMap.enabled=mode==='model';shade.visible=mode==='model';
 if(mode==='model'){
  const h=Math.max(2.35,3.65*H/W);ortho.left=-h*W/H/2;ortho.right=-ortho.left;ortho.top=h/2;ortho.bottom=-h/2;ortho.updateProjectionMatrix();R.render(S,ortho)
 }else if(mode==='compare'&&!isDeskFrame()){
  R.render(S,camFor(T,frame,fc[2],fc[3],isOld))
 }else{
  ensureDesk();if(needsFeeds)feeds();
  if(mode==='desk'&&feedNumber>=0){quad.material.map=targets[feedNumber].texture;R.render(monitor,flatCam);return}
  let cam=deskView==='wide'?desk.camera:desk.closeCamera;
  if(mode==='compare'){
   // Reproject from the positions of the lever sockets, plate corners, and the three monitor frames.
   const close=frame==='p34';
   cam=new T.PerspectiveCamera(close?12.630693:19.149424,W/H,.01,25);
   if(close){cam.position.set(-2.000717,2.105356,.145712);cam.quaternion.set(.2484421,.6854161,.2521591,-.6363152)}
   else{cam.position.set(.751058,1.941132,4.236873);cam.quaternion.set(-.1017597,.0828646,.0141455,.9912509)}
  }else fixDeskCam(cam,W,H,deskView==='wide'?1.53:1.38);
  R.render(desk.scene,cam)
 }
}
function selectView(v){
 view=v;let t=V(-.245,1.13,0),d={iso:[-4.12,2.08,-7.45],side:[0,.17,-8],other:[0,.17,8],top:[-.01,8,-.01],head:[-3,1,-7],wheel:[-1,1,-7]}[v];
 ortho.zoom=1;if(v==='head'){t=k.gripper.getWorldPosition(V()).add(V(0,-.42,0));ortho.zoom=1.94}
 if(v==='wheel'){t=V(-.07,.428,0);ortho.zoom=1.57}
 ortho.position.copy(t).add(V(...d));orbit.target.copy(t);orbit.update();highlight();dirty()
}
function highlight(){for(const el of all('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===view+'')}
function stop(){
 timer=null;spin=false;let a=$('demo');if(a){a.setAttribute('aria-pressed','false');a.innerHTML=svg('play')+'Рабочий цикл'}
 if($('spin'))$('spin').setAttribute('aria-pressed','false')
}
function reset(){
 if(desk){for(const item of desk.controls){item.pivot.rotation.set(0,0,0);item.pivot.position.set(0,0,0)}}
 fast=false;stop();rot=drift=0;pose={...archive.hero};variant='hero';apply(false);if(mode==='model')selectView('iso');
 info('');all('[data-pose]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.pose===variant+''))
}
function play(){
 if(timer){stop();return}
 reset();timer=performance.now();$('demo').setAttribute('aria-pressed','true');$('demo').innerHTML=svg('pause')+'Остановить показ'
}
function cycle(time){
 const clip=[
 [0,189,.9,94,-1,1.88,1.1,15,0],[2,189,.9,94,-1,1.88,1.1,15,19],[4,189,-4,90,13,1.88,1,6,19],
 [6,155,-6,88,14,5,1,2,19],[9,95,-1,92,12,8,0,1,19],[11,95,1.5,94,-5,8,0,1,19],
 [14,180,-4,93,-5,8,0,-6,19],[17,180,-1,93,4,24,5,-6,19],[19,180,-1,93,4,24,12,-6,19],[22,189,.9,94,-1,1.88,1.1,15,0]];
 let t=(time-timer)/1000,j=clip.findIndex(x=>x[0]>=t);if(j<0){reset();return}if(!j)return;
 let a=clip[j-1],b=clip[j],u=.5-.5*Math.cos(Math.PI*(t-a[0])/(b[0]-a[0]));
 const vals=['yaw','arm','wrist','claw','bucket','tip','roll','track'];vals.forEach((key,i)=>pose[key]=a[i+1]*(1-u)+b[i+1]*u);drift=pose.track*.015;apply(false);
}
function button(id,icon,text,tip){return '<button id="'+id+'" title="'+(tip||text)+'" aria-label="'+(tip||text)+'">'+(icon?svg(icon):'')+text+'</button>'}
function choices(list,attr='view'){return list.map(([val,s])=>'<button data-'+attr+'="'+val+'">'+s+'</button>').join('')}
function showModel(){
 $('eyebrow').textContent='Чернобыльская АЭС · 1987';$('title').textContent='Мобот-Ч-ХВ-2';
 $('tools').innerHTML=button('less','minus','','Отдалить')+button('more','plus','','Приблизить')+button('fit','fit','','Исходный ракурс');
 $('buttons').innerHTML=choices([['iso','Общий вид'],['side','Профиль'],['other','Другой борт'],['head','Схват'],['wheel','Ходовая']]);
 $('caption').textContent='Потяните для поворота · Колесо для масштаба';
 $('panel').innerHTML='<div class="row"><h2>Управление</h2><button class="reset" id="reset">'+svg('home')+'Сбросить</button></div><div class="stack">'+button('demo','play','Рабочий цикл')+'<div class="flex">'+button('spin',null,'Обзор 360°')+button('save','save','GLB')+'</div></div>'+
 '<fieldset class="divider"><legend>Положения машины</legend><div class="segments">'+choices([['hero','Общий вид'],['snow','На снегу'],['p14','Ковш поднят']],'pose')+'</div></fieldset>'+
 '<div class="sliders">'+joints.map(([key,n])=>'<div class="range"><label for="s-'+key+'">'+n+'<output id="v-'+key+'"></output></label><input type="range" min="0" max="100" step=".1" id="s-'+key+'"></div>').join('')+'</div>'+
 '<div class="bottom stack"><button class="cta" id="openDesk">'+svg('desk')+'Перейти к пульту '+svg('next')+'</button><p class="sub">Реконструкция по архивным фото. Проценты показывают положение регуляторов в демонстрационной модели.</p></div>';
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
 apply(false);selectView('iso')
}
function showCompare(){
 const f=frames[frame],deskFrame=isDeskFrame(),dual=!!previous[frame];if(!dual)isOld=false;
 if(deskFrame){ensureDesk();deskView=frame==='p34'?'near':'wide';pose={...archive.hero};variant='hero';apply(false)}
 $('title').textContent=f[1];$('eyebrow').textContent=deskFrame?'Пост оператора · '+f[0]:'Мобот-Ч-ХВ-2 · '+f[0];
 $('tools').innerHTML=dual?'<div class="segments" style="width:150px">'+choices([['old','v41'],['new','v42']],'rev')+'</div>':'';
 $('panel').innerHTML='<div><h2>Архивные снимки</h2></div><div class="stack" id="photos">'+Object.entries(frames).map(([code,x])=>'<button data-frame="'+code+'" class="choice"><img alt="" src="'+asset(x[4])+'"><span>'+x[1]+'<small>'+x[0]+'</small></span></button>').join('')+'</div><div class="divider stack" id="opacity" hidden><label for="opacityControl" class="row">Видимость 3D <output id="percent"></output></label><input type="range" id="opacityControl" min="0" max="100" value="'+Math.round(100*mix)+'"></div>'+
 '<div class="bottom stack"><div class="sub" id="note"></div><button class="cta" id="takePose">'+svg(deskFrame?'desk':'cube')+(deskFrame?'Открыть пульт':'Рассмотреть в 3D')+svg('next')+'</button></div>';
 $('buttons').innerHTML=choices([['pair','Рядом'],['overlay','Наложение']],'layer');
 $('caption').textContent=deskFrame?'Компоновка по фотографиям P032–P034':'';
 $('photo').src=asset(f[4]);$('pcap').textContent='Архив · '+f[0];$('mcap').textContent=deskFrame?'Реконструкция':'Модель · '+(isOld?'v41':'v42');
 all('[data-frame]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.frame===frame+'');b.onclick=()=>{frame=b.dataset.frame;isOld=false;showCompare()}});
 all('[data-rev]').forEach(b=>{b.setAttribute('aria-pressed',(b.dataset.rev==='old')===isOld);b.onclick=()=>{isOld=b.dataset.rev==='old';showCompare()}});
 $('takePose').onclick=()=>{if(!deskFrame){variant=frame;pose={...archive[variant]}}go(deskFrame?'desk':'model',deskFrame&&frame==='p34'?'near':'wide')};
 function layout(){
  $('comparison').classList.toggle('overlay',over);$('opacity').hidden=!over;cvs.style.opacity=over?mix:1;
  all('[data-layer]').forEach(e=>e.setAttribute('aria-pressed',(e.dataset.layer==='overlay')===over));
  $('percent').value=Math.round(mix*100)+'%';styleInput($('opacityControl'));dirty()
 }
 $('opacityControl').oninput=e=>{mix=e.target.value/100;layout()};
 all('[data-layer]').forEach(e=>e.onclick=()=>{over=e.dataset.layer==='overlay';layout()});
 layout();if(!deskFrame){robot.visible=!isOld;base.root.visible=isOld;if(isOld)base.mechanisms.setPose(previous[frame].pose);else self.adjust(frame)}
 const stats=frame==='p14'?['20,2','5,6']:['15,4','8,5'];
 $('note').innerHTML=deskFrame?'По фото восстановлены корпус и расположение органов управления. Часть надписей и функции переключателей условны.':dual?'<strong>Среднее отклонение 19 отметок</strong><br>v41 · '+stats[0]+' пикс. &nbsp; → &nbsp; v42 · '+stats[1]+' пикс.<br>Камера и поза подобраны по этим же точкам на кадре шириной 1000 пикселей.':(frame==='snow'?'Снег скрывает часть днища и кромки ковша. Положение машины подобрано по видимой части гусеницы.':'Ходовая, стрела и ковш показаны с ракурса камеры на снимке. Ширина шасси определена приближённо.');
 dirty()
}
const cmdDefs={track:['Ход','Назад','Вперёд',22],turn:['Поворот шасси','Вправо','Влево',28],yaw:['Поворот опоры','Вправо','Влево',28],arm:['Стрела','Вниз','Вверх',-6],claw:['Схват','Сжать','Раскрыть',12],bucket:['Ковш','Вниз','Вверх',14],tip:['Наклон ковша','На себя','От себя',10],wrist:['Кисть','На себя','От себя',13]};
let currentCommand='claw';
function showDesk(){
 ensureDesk();apply(false);feedNumber=-1;
 $('eyebrow').textContent='Мобот-Ч-ХВ-2 · 1987';$('title').textContent='Пост оператора';
 $('tools').innerHTML=button('save','save','GLB','Скачать 3D-модель поста');$('save').onclick=()=>download(true);
 $('buttons').innerHTML=choices([['wide','Весь пост'],['near','Пульт крупно'],['0','Ход'],['1','Схват'],['2','Общий вид']],'cam');
 $('caption').textContent='';$('panel').innerHTML='<div class="row"><h2>Управление</h2><button id="reset" class="reset">'+svg('home')+'Сбросить</button></div><div class="stack"><p class="sub">Выберите рычаг на пульте. Потяните его вверх или вниз либо используйте кнопки под списком.</p><div class="stack"><select id="part" aria-label="Механизм">'+Object.entries(cmdDefs).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select><div class="flex"><button data-dir="-1" id="neg"></button><button data-dir="1" id="pos"></button></div></div><span id="info" aria-live="polite"></span></div>'+
 '<fieldset class="divider"><legend>Движение шасси</legend><div class="keys"><span></span><button aria-label="Вперёд" data-key="w">↑</button><span></span><button aria-label="Влево" data-key="a">←</button><button aria-label="Назад" data-key="s">↓</button><button aria-label="Вправо" data-key="d">→</button></div></fieldset>'+
 '<div class="sub">W A S D — шасси. Q и E — выбранный механизм. Нажмите на экран телевизора, чтобы развернуть изображение.</div>'+
 '<div class="bottom stack">'+(offline?button('compareDesk','compare','Сравнить с фото'):'<a class="cta" href="./operator.html?model=1987">Пост в VR '+svg('next')+'</a>')+'<p class="sub">Панель восстановлена по фото P032–P034. Часть надписей, функции и ракурсы камер условны.</p></div>';
 if($('compareDesk'))$('compareDesk').onclick=()=>{frame=deskView==='near'?'p34':'p32';over=false;go('compare')};
 $('reset').onclick=()=>{reset();setDeskView('wide')};$('part').onchange=()=>selectAction($('part').value);
 all('[data-cam]').forEach(b=>b.onclick=()=>setDeskView(b.dataset.cam));
 for(const e of all('[data-key],[data-dir]')){e.onpointerdown=ev=>{e.setPointerCapture(ev.pointerId);e.classList.add('pressed');if(e.dataset.key)runKey(e.dataset.key);else engage(currentCommand,Number(e.dataset.dir))};e.onlostpointercapture=e.onpointercancel=()=>{e.classList.remove('pressed');release()};e.onkeydown=ev=>{if(['Enter',' '].includes(ev.key))e.onpointerKey=true};e.onclick=ev=>{if(e.onpointerKey||!ev.detail){e.onpointerKey=false;e.dataset.key?runKey(e.dataset.key):engage(currentCommand,+e.dataset.dir);release()}}}
 selectAction(currentCommand);setDeskView(deskView)
}
function setDeskView(key){release();feedNumber=/^\d$/.test(key)?+key:-1;if(feedNumber<0)deskView=key;
 for(const b of all('[data-cam]'))b.setAttribute('aria-pressed',key===b.dataset.cam+'');dirty()}
function selectAction(id){
 if(!cmdDefs[id])return;
 currentCommand=id;
 if($('part')){$('part').value=id;$('neg').textContent=cmdDefs[id][1];$('pos').textContent=cmdDefs[id][2]}
}
function release(){if(active){let p=active.obj?.pivot;if(p){p.rotation.set(0,0,0);p.position.set(0,0,0)}dirty()}active=null;press=null;all('.pressed').forEach(b=>b.classList.remove('pressed'))}
function moveCmd(dt){
 if(!active)return;let {id,dir,obj}=active;
 control(id,dir*dt*cmdDefs[id][3]*(fast?1.8:1));
 if(obj){let g=obj.pivot;
 if(obj.kind==='slider')g.position.z=-dir*19;else if(['yaw','turn'].includes(id))g.rotation.z=dir*.43;else g.rotation.x=-dir*.45}
 info(cmdDefs[id][0]+' · '+cmdDefs[id][dir===1?2:1])
}
function engage(id,dir,obj){
 if(!cmdDefs[id])return;
 if(active?.obj&&active.obj!==obj){active.obj.pivot.rotation.set(0,0,0);active.obj.pivot.position.set(0,0,0)}
 active={id,dir,obj:obj||desk?.controls.find(o=>o.action===id)};selectAction(id);moveCmd(.085)
}
function runKey(k){const d={w:['track',1],s:['track',-1],a:['turn',1],d:['turn',-1],q:[currentCommand,-1],e:[currentCommand,1]}[k];if(d)engage(...d)}
const ray=new T.Raycaster();
function pick(e){
 if(mode!=='desk'||feedNumber>=0)return;
 const b=cvs.getBoundingClientRect(),q=new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
 ray.setFromCamera(q,deskView==='wide'?desk.camera:desk.closeCamera);
 let h=ray.intersectObjects([...desk.controls.map(x=>x.mesh),...desk.screens],false)[0];
 if(!h)return;
 return desk.controls.find(x=>x.mesh===h.object)??{screen:desk.screens.indexOf(h.object)}
}
cvs.onpointerdown=e=>{
 if(mode==='model'){if(spin)stop();return}
 if(mode!=='desk')return;if(feedNumber>=0){setDeskView('wide');return}
 const o=pick(e);if(!o)return;if(o.screen!==undefined){setDeskView(''+o.screen);return}
 if(o.action==='mode'){fast=!fast;info(fast?'Ускоренный показ':'Обычная скорость');o.pivot.rotation.y=fast?1:0;o.pivot.rotation.x=fast?.4:0;dirty();return}
 if(o.action==='reset'){reset();return}
 selectAction(o.action);info(o.name+' · потяните рычаг');press={o,x:e.clientX,y:e.clientY};cvs.setPointerCapture(e.pointerId)
};
cvs.onpointermove=e=>{
 if(mode!=='desk')return;if(press){
   let dy=press.y-e.clientY,dx=e.clientX-press.x,dist=Math.abs(dx)>Math.abs(dy)?-dx:dy;
   if(Math.abs(dist)>4){if(!active||active.dir!==Math.sign(dist))engage(press.o.action,Math.sign(dist),press.o)}
   else if(active){let q=press;release();press=q}return}
 const item=pick(e);cvs.style.cursor=item||feedNumber>=0?'pointer':'default';
 if(item!==hover&&!active){hover=item;info(item?.name??(item?.screen!==undefined?'Канал '+(item.screen+1):''))}
};
cvs.onlostpointercapture=cvs.onpointercancel=()=>release();
document.addEventListener('keydown',e=>{
 if(mode!=='desk'||e.repeat||e.ctrlKey||e.metaKey)return;
 const key=({ArrowLeft:'a',ArrowRight:'d',ArrowDown:'s',ArrowUp:'w',KeyA:'a',KeyD:'d',KeyW:'w',KeyS:'s',KeyQ:'q',KeyE:'e'})[e.code];
 if(key&&e.target.tagName!=='SELECT'){e.preventDefault();runKey(key)}
});
document.addEventListener('keyup',e=>{if(e.code.startsWith('Arrow')||/^Key[WASDQE]$/.test(e.code))release()});window.addEventListener('blur',release);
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
  let copy=tree.clone(true);copy.userData={...copy.userData,illustrative:true,measured:false};
  if(isDesk){
   if(needsFeeds)feeds();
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
  copy.updateMatrixWorld(true);const file=await new GLTFExporter().parseAsync(copy,{binary:true,onlyVisible:true,maxTextureSize:2048,trs:true});
  let a=document.createElement('a');a.download=isDesk?'Mobot_1987_Console.glb':'Mobot_CH_HV_2_v42.glb';a.href=URL.createObjectURL(new Blob([file],{type:'model/gltf-binary'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(e){console.error(e);alert('Не удалось сохранить GLB. Повторите в Chrome или Edge.')}finally{for(const tex of stages)tex.dispose();b.disabled=false}
}
function go(to,near='wide'){
 stop();release();mode=to;let cmp=to==='compare';$('comparison').hidden=!cmp;$('viewport').hidden=cmp;
 $(cmp?'photoRender':'viewport').appendChild(cvs);cvs.style.opacity=1;cvs.style.cursor='';orbit.enabled=to==='model';
 document.querySelector('main').dataset.mode=to;for(const b of all('nav button[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===to+'');
 if(mode==='model')showModel();else if(cmp)showCompare();else{deskView=near;showDesk()}
 $('panel').scrollTop=0;dirty()
}
all('nav button[data-mode]').forEach(b=>b.onclick=()=>go(b.dataset.mode));
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('hideBrand');document.querySelector('header').hidden=document.body.classList.contains('hideBrand')}dirty()};
new ResizeObserver(dirty).observe($('stage'));window.addEventListener('resize',dirty);
function tick(t){
 let dt=Math.min(.09,Math.max(0,t-lastTime)*.001);lastTime=t;
 if(timer)cycle(t);if(spin){let delta=ortho.position.clone().sub(orbit.target);delta.applyAxisAngle(V(0,1,0),dt*.44);ortho.position.copy(orbit.target).add(delta);orbit.update();dirty()}
 if(active)moveCmd(dt);
 if(needsPaint)paint();requestAnimationFrame(tick);
}
go(['desk','compare'].includes(param.get('view'))?param.get('view'):'model',param.get('near')?'near':'wide');$('loading').hidden=true;
if(param.has('play')&&mode==='model')play();
window.view42={go,paint,archive,model:self,get desk(){return desk},get pose(){return pose},get camera(){return ortho},get canvas(){return cvs},get selected(){return currentCommand},setDeskView,reset};
requestAnimationFrame(tick);
