import * as T from './engine/three.module.min.js';
import {makeMobotV30} from './first30.js';
import {refine86} from './first31.js';
import {createV43} from './second43.js';
import {refine87} from './second44.js';
import {studio,finish} from './studio.js';
import {makeCanvasRenderer} from './software.js';
import {recordPass} from './training-log.js';
import {Crossing,armPose,crossingFilm,trialAngles} from './curb-physics.js?v=215';
import {createCurbYard} from './curb-yard.js?v=215';
import {createMissionTracks} from './mission-tracks.js';
import {createMissionSound} from './mission-sound.js';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const first=params.get('model')!=='1987', year=first?'1986':'1987';
const run=new Crossing(first),{unit,h}=run.cfg,sound=createMissionSound();
let auto=params.get('auto')!=='0',pause=false,speed=1,cmd='',perspective=0,markers=true;
$('model').textContent=(first?'Ч-ХВ':'Ч-ХВ-2')+' · '+year;
$('home').href='./index.html?model='+year+'&task=curb#modes';
$(first?'v86':'v87').setAttribute('aria-current','page');
$('nextTask').href='./1987.html?model='+year+'&view=desk&task=clear&auto=1&v=215';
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
orient.position.y=-run.cfg.track.ground;body.add(orient);scene.add(body);

// A slack lead follows the roof back to the approach. Never leave the rigid
// exhibition cable hanging in the air as the back of the vehicle rises.
const cordStart=first?[-1.031,.666-.12,.435]:[-.903,.708-.13798,.491];
const cords=first?[cordStart]:[cordStart,[-.86,.753-.13798,.442]];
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
      const x=origin.x-d,{top}=run.cfg;
      const roof=Math.max(0,h-.68*Math.max(0,x,-top-x));
      const slack=origin.y*Math.exp(-2.8*d*d);
      const y=Math.max(roof+.016,slack);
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
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){const a=clamp(t);return a*a*(3-2*a)}
if(!first)$('arc').setAttribute('transform','translate(0 88) scale(1 -1)');
function resize(){
  w=stage.clientWidth;v=stage.clientHeight;ratio=Math.min(devicePixelRatio,soft?1:1.55);
  R.setPixelRatio(soft?Math.min(1,660/w):ratio);R.setSize(w,v,false);
  hud.width=w*ratio;hud.height=v*ratio;c.setTransform(ratio,0,0,ratio,0,0);
  camera.aspect=w/v;camera.updateProjectionMatrix();lastTravel=-1;paint();
}
function pose(){
  const q=run.swing;
  if(q!==lastQ){
    belts.restore();
    const pose=armPose(first,q);
    if(first)model.setPose(pose);else model.adjust('hero',pose);
  }
  if(q!==lastQ||lastTravel!==run.travel){
    belts.sync({tether:run,frame:{x:run.travel,z:0,angle:0},beltTravel:{left:run.travel,right:run.travel}});
    lastQ=q;lastTravel=run.travel;
  }
  body.position.set(run.x,run.y,0);body.rotation.z=run.pitch;layCable();
  // Ease up to an oblique angle during the azimuth change. Side and
  // overhead views remain fixed relative to the chassis throughout.
  const approach=smooth((-run.x-1)/1.45);
  const orbit=smooth(run.swing/68)*(1-smooth((run.swing-79)/(run.cfg.maxSwing-79)));
  const side=perspective===1,three=perspective===2,top=perspective===3;
  const az=side||top?0:three?-.61:-.115-.13*approach-.32*orbit;
  const tilt=side?.035:top?1.54:three?.44:.102+.044*approach+.37*orbit;
  const tall=first?3.62:3.12;
  const turned=first?smooth((run.swing-78)/62):0;
  const broad=(first?4.7:4.08)+turned*.46+approach*(first?.6:1.12);
  const height=Math.max(tall, broad/camera.aspect)*(top?1.1:1);
  const d=height*.5/Math.tan(camera.fov*Math.PI/360);
  const x=run.x+(first?.13:-.09)+approach*(first?.44:.68)+turned*.35;
  const y=top?.5:(first?1.16:.97)+run.y*.52;
  camera.position.set(x+d*Math.sin(az)*Math.cos(tilt),y+d*Math.sin(tilt),d*Math.cos(az)*Math.cos(tilt));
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
function supportedAcross(){
  return run.phase==='pivot'&&run.pitch===0&&run.cgX>=-run.cfg.top&&run.cgX<=0;
}
function draw(){
  c.clearRect(0,0,w,v);if(!markers)return;
  const yellow='#ffca53',blue='#59edff',pivot=xy(run.edge,h,run.cz);
  const cg=xy(run.cgX,run.cy,run.cz),active=run.pitch!==0||run.phase==='pivot';
  const compact=w<620||v<370;
  const patch=supportedAcross();
  const edgeLabel=patch?'Обе кромки':run.crossed?'Дальняя кромка':'Ближняя кромка';
  show('support',compact&&active?edgeLabel:'Опора');
  const foot=xy(run.cgX,active?h:0,run.cz);
  c.save();c.shadowColor='#172b44';c.shadowBlur=3;
  if(perspective!==3)line(cg,foot,yellow,[5,4]);
  const [x,y]=pivot;
  if(x>6&&x<w-6&&run.phase!=='done'&&!(run.phase==='exit'&&!active)){
    const half=first?.69:.52;
    line(xy(run.edge,h,-half),xy(run.edge,h,half),blue,[3,4]);
    if(active)line(pivot,foot,blue,[3,3]);
    if(patch){
      const other=run.crossed?-run.cfg.top:0;
      line(xy(other,h,-half),xy(other,h,half),blue,[3,4]);
      line(pivot,xy(other,h,run.cz),blue);
      dot(xy(other,h,run.cz),4.5,blue);
    }
    dot(pivot,patch?4.5:5.5,blue);
    if(!active&&run.phase==='approach'){
      line(pivot,[x-15,y-24],blue);label('Бордюр 12 см',x-100,y-47,blue);
    }else if(active&&perspective!==3&&!compact){
      const offset=run.lever<=0?1:-1;
      line(pivot,[x+offset*20,y+18],blue);
      label(edgeLabel,x+(offset===1?17:-131),y+9,blue);
    }
  }
  if(perspective!==3)dot(foot,3.8,yellow);
  dot(cg,8,yellow);dot(cg,2,'#172b44');label('ЦТ',cg[0]+(run.lever<=0?-48:14),cg[1]-27,yellow);
  c.restore();
}
const prompts={
  approach:['Подход к бордюру','Двигайтесь прямо. Стрела направлена к корме, ковш поднят. Впереди поперечный бетонный бордюр высотой 12 см.','go'],
  climb:['Наезд гусеницами','Передние звенья заходят на ребро. Продолжайте движение до учебной остановки. Задние катки пока на кровле.','go'],
  balance:['Остановка на ребре','Отпустите ход. Удерживайте «Стрела вперёд». Поворот манипулятора сместит центр тяжести к ближней кромке.','swing'],
  pivot:['Перенос веса','Продолжайте поворот стрелы. Задние катки отрываются от кровли, и корпус наклоняется вперёд под собственным весом.','swing'],
  exit:['Передние траки на кровле','Двигайтесь вперёд. Дальняя кромка поддерживает гусеницы, пока с бордюра не сойдёт корма.','go'],
  done:['Бордюр пройден','Машина снова на ровной кровле. Нажмите «В начало», чтобы самостоятельно пройти этот участок.','']
};
const stages=Object.keys(prompts),keys=[...document.querySelectorAll('[data-cmd]')];
$('steps').innerHTML=stages.map(()=>'<i></i>').join('');
function show(id,s){if($(id).textContent!==s)$(id).textContent=s}
function fmt(v){if(Math.abs(v)<.05)return '0,0';return (v>0?'+':'')+v.toFixed(1).replace('-', '−').replace('.',',')}
// The scrubber reviews an independent reference pass. Moving it never
// awards a completion, and the next drive command takes over a real state.
const scrub=$('scrubber'),cueButtons=[...document.querySelectorAll('[data-cue]')];
const angleButtons=[...document.querySelectorAll('[data-angle]')];
let reference=crossingFilm(first),film=reference,linked=auto,trialTime=0;
let loggable=true,drove=false,watched=false,peak=0;
const seconds=t=>t.toFixed(1).replace('.',',');
function cacheFrame(){
  if(film.angle)return Math.min(film.last,Math.floor(trialTime*film.fps+1e-8));
  if(run.phase==='done')return film.last;
  return linked?Math.min(film.last-1,Math.round(run.duration*film.fps)):film.locate(run);
}
function review(){
  const index=cacheFrame(),trial=!!film.angle;
  const pos=index===film.last?film.final.duration:index/film.fps;
  scrub.max=film.last;scrub.value=index;
  scrub.setAttribute('aria-valuetext',seconds(pos)+' с, '+prompts[run.phase][0]);
  show('filmClock',seconds(pos)+' / '+seconds(film.final.duration)+' с');
  $('angles').hidden=!trial;$('chapters').hidden=trial;
  for(const key of cueButtons)key.setAttribute('aria-pressed',String(key.dataset.cue===run.phase));
  for(const key of angleButtons)key.setAttribute('aria-pressed',String(+key.dataset.angle===film.angle));
}
function seek(index,playing=false){
  const at=Math.max(0,Math.min(film.last,Math.round(index)));
  cmd='';auto=true;pause=!playing;linked=true;loggable=false;
  trialTime=at/film.fps;film.seek(run,at);last=0;
  paint();
}
scrub.oninput=()=>seek(scrub.valueAsNumber);
// Once a pointer scrub ends, arrow keys operate the machine again. Keyboard
// focus via Tab still gives the native slider its full key bindings.
scrub.onpointerup=()=>scrub.blur();
$('earlier').onclick=()=>seek(cacheFrame()-1);
$('later').onclick=()=>seek(cacheFrame()+1);
for(const button of cueButtons)button.onclick=()=>seek(reference.cues[button.dataset.cue]);
function experiment(angle){
  film=crossingFilm(first,run.nominal,angle);
  const other=crossingFilm(!first,run.nominal,angle);
  for(const [id,pass] of [['result86',first?film:other],['result87',first?other:film]]){
    const p=pass.final;
    const where=p.phase==='balance'?'задние траки на кровле':p.phase==='exit'?'передние траки на кровле':'равновесие на камне';
    show(id,fmt(p.pitch*180/Math.PI)+'° · '+where);
  }
  seek(0,true);
}
$('trial').onclick=()=>experiment(106);
for(const button of angleButtons)button.onclick=()=>experiment(+button.dataset.angle);
function restart(isAuto){
  cmd='';film=reference;run.reset();auto=linked=isAuto;pause=false;
  loggable=true;drove=watched=false;peak=last=0;paint();
}
$('leaveTrial').onclick=()=>restart(true);
$('practice').onclick=()=>restart(false);
function panel(){
  review();
  const k=run.phase,i=stages.indexOf(k),done=k==='done';
  const trial=!!film.angle,settled=trial&&cacheFrame()===film.last;
  const time=Math.floor(run.duration);
  $('finish').hidden=!done;
  document.querySelector('.manual').hidden=done;
  $('outcomes').hidden=!trial;
  $('steps').hidden=trial;
  show('clock',String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0'));
  show('mode',settled?'Итог':done?'Финиш':pause?'Пауза':trial?'Опыт':auto?'Автопоказ':'Вручную');
  show('auto',settled?'Повторить опыт':done?'Повторить показ':pause?'Продолжить':auto?'Пауза':'Автопоказ');
  show('pitch',fmt(run.pitch*180/Math.PI)+'°');
  const cm=(supportedAcross()?run.cgX:run.lever)*unit*100;
  const past=run.crossed&&run.pitch===0&&run.phase!=='pivot';
  show('distance',past?'Пройдено':Math.abs(cm)>99?fmt(cm/100)+' м':fmt(cm)+' см');
  show('reference',past?'Бордюр':run.crossed||supportedAcross()?'ЦТ от дальней кромки':'ЦТ от ближней кромки');
  $('marker').parentNode.style.visibility=past?'hidden':'visible';
  $('marker').style.left=Math.min(100,Math.max(0,50+2*cm))+'%';
  show('slew',Math.round(run.swing)+'°');
  $('armIcon').setAttribute('transform','rotate('+(first?-1:1)*run.swing+' 48 44)');
  $('massIcon').setAttribute('cx',48+(run.mass.cx-run.mass.base)*37/run.mass.reach);
  $('massIcon').setAttribute('cy',44+run.cz*37/run.mass.reach);
  show('step','Этап '+(i+1)+' из 6  ·  Учебная реконструкция');
  [...$('steps').children].forEach((el,j)=>el.classList.toggle('reached',j<=i));
  let [title,help,suggest]=prompts[k];
  if(k==='balance'&&run.swing>1){
    title='Поворот манипулятора';
    help='Продолжайте поворот. Пока жёлтая точка позади кромки, машина опирается на задние траки.';
  }
  if(k==='balance'&&cmd==='go')help='Ход остановлен для упражнения. Отпустите «Вперёд» и удерживайте «Стрела вперёд».';
  if(supportedAcross()){
    title='Равновесие на бордюре';help='Центр тяжести находится над камнем. Доверните стрелу вперёд для переноса опоры на дальнее ребро.';
  }
  if(k==='pivot'&&run.crossed&&!supportedAcross()){
    title='Переход через дальнее ребро';help='Нос машины опускается. Подождите, пока передние траки коснутся кровли. Фронтальный ковш остаётся на весу.';
  }
  if(k==='exit'&&run.x>.2)help='Продолжайте движение вперёд. Когда задние траки сойдут с кромки, корпус выровняется.';
  if(k==='exit'&&run.pitch===0){title='Выезд на ровную кровлю';help='Обе гусеницы на кровле. Проедьте чуть дальше, чтобы полностью освободить проход.'}
  if((cmd==='return'||cmd==='swing')&&['approach','climb'].includes(k))help='Поворот манипулятора доступен после остановки на бордюре. Сейчас удерживайте «Вперёд».';
  if(auto){
    if(k==='approach')help='На пути один ряд бетонных камней высотой 12 см. Стрела над кормой, фронтальный ковш поднят.';
    if(k==='climb')help='Наклонная ветвь гусеницы заходит на вертикальную грань. Нос машины поднимается, задние катки остаются на кровле.';
    if(k==='balance')help=run.swing<1?'Учебная остановка. Центр тяжести позади кромки. Сейчас повернётся стрела, а гусеницы останутся на месте.':'Стрела с захватом идёт от кормы вперёд. Жёлтая точка приближается к кромке. Ковш погрузчика остаётся поднятым.';
    if(k==='pivot'&&!supportedAcross())help=run.crossed?'Опора перешла на дальнее ребро. Машина опускается на передние траки под действием собственного веса.':'Центр тяжести прошёл ближнюю кромку. Задние катки отрываются от кровли, при остановленных гусеницах.';
    if(k==='exit')help=run.pitch===0?'Бордюр остался позади. Обе гусеницы полностью опираются на кровлю.':'Передние траки коснулись кровли. Ход возобновляется, корма плавно сходит с кромки.';
    if(k==='done')help='Манипулятор переместил центр тяжести. Гусеницы преодолели бордюр без опоры на ковш. Теперь можно повторить вручную.';
  }
  if(pause&&k==='balance')help='Показ остановлен. Удерживайте «Стрела вперёд», чтобы повернуть манипулятор вручную. Гусеницы останутся на месте.';
  if(done)help='Гусеницы снова на кровле. Ковш оставался поднятым. Можно проехать вручную или перейти к расчистке.';
  if(trial){
    show('step','Опыт · расчётный итог');
    title='Поворот до '+film.angle+'°';
    help=film.angle===106?'При одном угле у машин разные точки опоры. Сравните их наклон.':'Сравните наклон после остановки стрелы. Выберите другой угол для повтора.';
    if(settled){
      title='Стрела остановлена · '+film.angle+'°';
      help=k==='exit'?'Продолжите движение кнопкой «Вперёд» или выберите другой угол.':'Удерживайте «Стрела вперёд» до касания передними траками кровли.';
    }
    suggest=k==='exit'?'go':'swing';
  }
  show('action',title);show('help',help);
  for(const key of keys){
    key.classList.toggle('pressed',key.dataset.cmd===cmd);
    key.classList.toggle('suggest',key.dataset.cmd===suggest);
  }
  for(const yr of ['1986','1987']){
    const a=yr==='1986'?$('v86'):$('v87'),url='./curb.html?model='+yr+'&auto='+(auto?1:0)+(trial?'&angle='+film.angle:k==='balance'&&!run.swing&&(!auto||pause)?'&at=balance':'')+'&v=215';
    if(a.getAttribute('href')!==url)a.setAttribute('href',url);
  }
}
let previous='';
function paint(){
  const next=[run.x,run.y,run.swing,run.pitch,perspective,w,v,ratio].join();
  if(previous!==next||lastTravel===-1){pose();previous=next;draw()}
  panel();
}
const stop=()=>{cmd='';panel()};
function take(s){
  if(run.phase==='done')return;
  film=reference;linked=auto=pause=false;cmd=s;panel();
}
for(const key of keys){
  key.onpointerdown=e=>{e.preventDefault();key.setPointerCapture(e.pointerId);take(key.dataset.cmd)};
  key.onlostpointercapture=key.onpointerup=key.onpointercancel=()=>{if(cmd===key.dataset.cmd)stop()};
  key.oncontextmenu=e=>e.preventDefault();
  key.onclick=e=>{if(e.detail===0){take(key.dataset.cmd);setTimeout(stop,350)}};
}
const keymap={ArrowLeft:'back',ArrowRight:'go',ArrowDown:'return',ArrowUp:'swing',KeyW:'go',KeyS:'back',KeyQ:'return',KeyE:'swing'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target===scrub&&e.code.startsWith('Arrow'))return;
  if(keymap[e.code]){e.preventDefault();if(!e.repeat)take(keymap[e.code])}
  else if(e.code==='Space'&&e.target===document.body){e.preventDefault();if(!e.repeat)$('auto').click()}
});
window.addEventListener('keyup',e=>{if(keymap[e.code]===cmd)stop()});
window.addEventListener('blur',stop);
$('reset').onclick=()=>restart(false);
$('auto').onclick=()=>{
  cmd='';
  if(film.angle&&cacheFrame()===film.last)return seek(0,true);
  if(run.phase==='done')return restart(true);
  if(!auto){auto=true;pause=false}else pause=!pause;
  paint();
};
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?2:speed===2?.25:1;show('speed','×'+String(speed).replace('.',','))};
$('camera').onclick=()=>{perspective=(perspective+1)%4;show('camera',['Автокамера','Вид сбоку','Вид ¾','Вид сверху'][perspective]);paint()};
$('lines').onclick=()=>{markers=!markers;$('lines').setAttribute('aria-pressed',String(markers));document.querySelector('.legend').style.display=markers?'flex':'none';draw()};
$('sound').onclick=async()=>{const on=await sound.toggle();show('sound',on?'Звук вкл.':'Звук выкл.');$('sound').setAttribute('aria-pressed',String(on))};
$('limit').textContent=first?'0,24 км/ч':'0,25 км/ч';
$('nominal').checked=false;
$('nominal').onchange=()=>{
 run.nominal=$('nominal').checked;speed=1;show('speed','×1');
 reference=crossingFilm(first,run.nominal);
 if(film.angle)return experiment(film.angle);
 film=reference;linked=run.duration===0&&auto;panel();
};
let last=0;
function frame(now){
  const dt=last?Math.min(.18,(now-last)/1000):0;last=now;
  if(!pause&&!document.hidden&&run.phase!=='done'&&(auto||cmd||run.v||run.omega||run.phase==='balance'||run.phase==='pivot')){
    if(film.angle){
      const index=cacheFrame();
      trialTime=Math.min(film.final.duration,trialTime+dt*speed);
      const next=Math.min(film.last,Math.floor(trialTime*film.fps+1e-8));
      if(next!==index||next===film.last)film.seek(run,next);
      if(next===film.last)pause=true;
    }else{
      if(dt>0){if(auto)watched=true;else if(cmd)drove=true}
      run.advance(dt*speed,auto?'auto':cmd);
      peak=Math.max(peak,run.swing);
      if(run.phase==='done'&&loggable){
        loggable=false;
        recordPass(year,'curb',drove?(watched?'mixed':'manual'):'auto',
          'Бордюр 12 см · поворот до '+Math.round(peak)+'° · '+seconds(run.duration)+' с');
      }
    }
    paint();
  }
  sound.update({speed:Math.abs(run.v)*unit/(run.nominal?run.cfg.nominalSpeed:.56),tool:run.tool,impact:run.impact,load:Math.abs(run.pitch)*2,paused:pause||document.hidden||run.phase==='done'});
  run.impact=0;run.tool=0;
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{last=0;stop()});
const angle=Number(params.get('angle')),at=params.get('at');
if(trialAngles.includes(angle))experiment(angle);
else if(at==='balance'){
  const manual=!auto;
  seek(reference.cues.balance);
  if(manual)auto=linked=pause=false;
}
resize();$('loading').remove();new ResizeObserver(resize).observe(stage);
window.curbLab={run,paint,model,soft};
requestAnimationFrame(frame);
