import * as T from './engine/three.module.min.js';
import {stopDrill} from './precision.js';
import {createOperatorState,keyCommands,metresPerUnit} from './operator-controls.js';
import {modelDefinition} from './editions.js';
import {createRoom} from './operator-room.js';
import {createYard} from './operator-yard.js?v=215';
import {specificationsHTML} from './technical-specs.js';
import {setupOffline} from './offline-save.js';

const $=id=>document.getElementById(id);
setupOffline();
const meterLine=document.createElement('span');meterLine.id='doseLive';meterLine.style.cssText='display:block;color:inherit;font-weight:600;font-variant-numeric:tabular-nums';
$('stateLine').after(meterLine);
function showSpecs(year){
  $('specsYear').textContent='· '+year;
  $('specsBody').innerHTML=specificationsHTML(year);
}
showSpecs(new URLSearchParams(location.search).get('model')==='1987'?1987:1986);
function openSpecs(){if(location.hash==='#specs')$('specs').open=true}
openSpecs();window.addEventListener('hashchange',openSpecs);
function announce(text){$('notice').hidden=!text;$('notice').textContent=text}
function stills(active,year){
  $('operatorVisual').hidden=active;$('operatorPanel').hidden=active;
  if(active){
    $('stillHeading').textContent='Стоп-кадры · '+(year===1987?'Ч-ХВ-2, 1987':'Ч-ХВ, 1986');
    $('stillOff').src='./media/modes/'+year+'-dusk-off.webp';
    $('stillOn').src='./media/modes/'+year+'-dusk-on.webp';
  }
  $('operatorFallback').hidden=!active;
  $('startupFallback').hidden=true;
}
$('retryOperator').onclick=()=>location.reload();

function start() {
  const params=new URLSearchParams(location.search);
  if(params.get('practice')==='stop'){ const clean=new URL(location.href);clean.searchParams.delete('practice');history.replaceState(null,'',clean); }
  const early=modelDefinition(1986),modern=modelDefinition(1987);
  const controls=createOperatorState(params.get('model')==='1987'?1987:1986,modern,early);
  const state=controls.state,headlightsByYear=new Map([[controls.state.year,params.get('lamps')==='on']]);
  let dusk=params.get('light')==='dusk';
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas=renderer.domElement,stage=$('stage');
  canvas.tabIndex=0;canvas.setAttribute('role','group');canvas.setAttribute('aria-label','Пост с тремя работающими телевизорами и кнопками');
  stage.append(canvas);
  const yards=new Map();
  function getYard(){
    if(!yards.has(state.year))yards.set(state.year,createYard(state.definition,state.year,()=>{feedDirty=true}));
    return yards.get(state.year);
  }
  let yard=getYard(),room=createRoom(yard.targets.map(t=>t.texture));
  const camera=new T.PerspectiveCamera(41,1,.03,45);
  const feedNames=['drive','tool','overview'];
  const feedLabels=['Ходовая камера','Камера захвата','Общий вид'];
  const feedScene=new T.Scene();feedScene.background=new T.Color(0x19221f);
  const feedCamera=new T.OrthographicCamera(-1,1,1,-1,.01,10);feedCamera.position.z=2;
  const feedMaterial=new T.MeshBasicMaterial({map:yard.targets[2].texture,toneMapped:false,depthTest:false});
  const feedImage=new T.Mesh(new T.PlaneGeometry(2,2),feedMaterial);
  feedScene.add(feedImage);
  let direct=feedNames.includes(params.get('feed')),panelZoom=false;
  const ray=new T.Raycaster(),handDirection=new T.Vector3(),handOrigin=new T.Vector3(),pointer=new T.Vector2();
  const hover=new Map(),handObjects=[];
  let session=null,entering=false,needsSeat=false,dirty=true,feedDirty=true,focused='desk',lastFeed=-Infinity;
  let suspended=false,stickArmed=false,mechanismArmed=false,trackingLost=false,lastInputTime=performance.now(),tapTimer=0;

  function resize(){
    if(session||renderer.xr.isPresenting)return;
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    const fit=camera.aspect/(4/3);
    feedImage.scale.set(Math.min(1,1/fit),Math.min(1,fit),1);
    room.frame(camera,panelZoom?'panel':focused);
    dirty=true;
  }
  new ResizeObserver(resize).observe(stage);
  const practice=stopDrill();
  const drills=$('brakeTest');
  const toMM=n=>Math.round(n*1000);
  function instruments(){
    const x=state.x*metresPerUnit,z=-state.z*metresPerUnit;
    const bearing=Math.round(Math.atan2(Math.sin(state.heading),Math.cos(state.heading))*180/Math.PI);
    const moving=controls.moving()||['forward','reverse','left','right'].some(controls.active);
    const prev=practice.phase;
    practice.check(x,z,state.heading,!moving,state.limit==='Препятствие');
    if(practice.phase===3&&prev!==3){drills.textContent='Повторить';drills.setAttribute('aria-pressed','false')}
    const caption=practice.message(x,z,state.heading,moving);
    const note=$('brakeCue');
    if(note.textContent!==caption)note.textContent=caption;
    note.hidden=!caption;
    const coords='Курс '+bearing+'°  ·  Вперёд '+toMM(z)+' мм  ·  Вправо '+toMM(x)+' мм';
    if($('yardPosition').textContent!==coords)$('yardPosition').textContent=coords;
    const [,title,lo,hi]=state.joints[state.jointIndex];
    const value=state.pose[state.joints[state.jointIndex][0]];
    $('stroke').value=Math.max(0,Math.min(1,(value-lo)/(hi-lo)));
    $('stroke').setAttribute('aria-valuetext',title+' '+Math.round(value)+'°');
    const span='Диапазон от '+lo+'° до '+hi+'°';
    if($('limits').textContent!==span)$('limits').textContent=span;
  }
  function endDrill(){
    practice.reset();drills.textContent='Начать с нуля';drills.setAttribute('aria-pressed','false');
  }
  drills.onclick=()=>{
    if(practice.phase===1||practice.phase===2){endDrill();stop();return}
    press('exercise','reset');practice.start();
    drills.textContent='Выйти';drills.setAttribute('aria-pressed','true');
    direct=true;setView('2');status();
  };
  function status(){
    instruments();
    const [key]=state.joints[state.jointIndex];
    const angle=Math.round(state.pose[key])+'°';
    if($('angle').textContent!==angle)$('angle').textContent=angle;
    const active=['forward','reverse','left','right','more','less'].filter(controls.active);
    const names={forward:'Ход вперёд',reverse:'Задний ход',left:'Поворот влево',right:'Поворот вправо',more:'Движение механизма',less:'Движение механизма'};
    const contact=state.limit==='Препятствие'?yard.travelContact:state.limit==='Граница рабочей позы'?yard.poseContact:'';
    const message=contact?'Упор · '+contact:state.limit||names[active[0]]||(controls.moving()?'Торможение':'Готов к управлению');
    const speed=(Math.abs(state.speed)*60).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1})+' м/мин';
    if($('speed').value!==speed)$('speed').value=speed;
    if($('rate').textContent!=='Темп ×'+state.rate){
      $('rate').textContent='Темп ×'+state.rate;$('rate').setAttribute('aria-pressed',String(state.rate===4));
    }
    if($('stateLine').textContent!==message)$('stateLine').textContent=message;
    for(const b of document.querySelectorAll('[data-command]'))b.dataset.held=String(controls.active(b.dataset.command));
    state.dusk=dusk;room.update(state,controls.active,new Set(hover.values()),contact);dirty=true;
  }
  function syncHeadlights(){
    const on=headlightsByYear.get(state.year)===true;
    state.headlights=on;yard.headlights(on);
    $('operatorHeadlights').setAttribute('aria-pressed',String(on));
    $('operatorHeadlights').textContent=on?'Фары включены':'Включить фары';
  }
  function toggleOperatorHeadlights(){
    headlightsByYear.set(state.year,headlightsByYear.get(state.year)!==true);
    syncHeadlights();feedDirty=true;status();syncViewUrl();refreshShare();
  }
  $('operatorHeadlights').onclick=toggleOperatorHeadlights;
  function syncDusk(){
    yard.setDusk(dusk);
    $('operatorDusk').setAttribute('aria-pressed',String(dusk));
  }
  function toggleDusk(){
    dusk=!dusk;syncDusk();feedDirty=true;status();
    syncViewUrl();refreshShare();
  }
  $('operatorDusk').onclick=toggleDusk;
  function setView(view){
    panelZoom=false;
    $('consoleClose').setAttribute('aria-pressed','false');
    if(view==='desk')direct=false;
    focused=view;room.focus(view);
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
    $('directFeed').setAttribute('aria-pressed',String(direct));
    stage.classList.toggle('direct-feed',direct);
    canvas.setAttribute('aria-label',direct?'Живое изображение: '+feedLabels[Number(view)]:'Пост с тремя работающими телевизорами и кнопками');
    if(direct)feedMaterial.map=yard.targets[Number(view)].texture;
    resize();dirty=true;syncViewUrl();refreshShare();
  }
  function showPanel(){
    const close=!panelZoom;
    setView('desk');
    if(!close)return;
    panelZoom=true;
    $('consoleClose').setAttribute('aria-pressed','true');
    document.querySelector('[data-view=desk]').setAttribute('aria-pressed','false');
    canvas.setAttribute('aria-label','Рычаги и переключатели пульта. Кнопка «Весь пост» возвращает телевизоры.');
    resize();syncViewUrl();refreshShare();
  }
  $('consoleClose').onclick=showPanel;
  $('directFeed').onclick=()=>{
    direct=!direct;
    over('mouse',null);
    setView(direct&&focused==='desk'?'2':focused);
  };
  let shareVersion=0;
  const shareBox=$('operatorShare'),shareUrl=$('operatorShareUrl'),shareStatus=$('operatorShareStatus');
  function shareLink(){
    const url=new URL(location.pathname,location.origin);
    url.searchParams.set('model',state.year);
    if(panelZoom)url.searchParams.set('view','panel');
    if(focused!=='desk')url.searchParams.set(direct?'feed':'view',feedNames[Number(focused)]);
    if(dusk)url.searchParams.set('light','dusk');
    if(state.headlights)url.searchParams.set('lamps','on');
    return url.href;
  }
  function syncViewUrl(){
    const url=new URL(location.href),desired=new URL(shareLink());
    for(const key of ['model','view','feed','light','lamps']){
      if(desired.searchParams.has(key))url.searchParams.set(key,desired.searchParams.get(key));
      else url.searchParams.delete(key);
    }
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  function refreshShare(){
    if(shareBox.hidden)return;
    shareVersion++;shareUrl.value=shareLink();
    shareStatus.textContent='Вид изменился. Нажмите «Ссылка на вид», чтобы скопировать новую ссылку.';
  }
  $('shareOperator').onclick=async()=>{
    const version=++shareVersion,link=shareLink();
    shareBox.hidden=false;shareUrl.value=link;
    $('shareOperator').setAttribute('aria-expanded','true');
    shareStatus.textContent='';
    try{
      await navigator.clipboard.writeText(link);
      if(version===shareVersion)shareStatus.textContent='Ссылка скопирована.';
    }catch{
      if(version!==shareVersion)return;
      shareUrl.focus();shareUrl.select();
      shareStatus.textContent='Не удалось скопировать автоматически. Скопируйте выделенную ссылку.';
    }
  };
  function setJoint(index){controls.chooseJoint(index);$('joint').selectedIndex=state.jointIndex;status()}
  function stop(){
    clearTimeout(tapTimer);controls.stop();stickArmed=false;mechanismArmed=false;hover.clear();lastInputTime=performance.now();status();
  }
  function switchYear(year,retainFeed=direct&&focused!=='desk'?focused:null){
    endDrill();stop();controls.selectYear(year);yard=getYard();room.setYear(year);
    // Bind the screen texture after selection; the yard renders the active model below.
    setView(retainFeed??'desk');
    showSpecs(year);$('year').value=year;$('joint').replaceChildren(...state.joints.map(([,title])=>new Option(title)));
    $('joint').selectedIndex=state.jointIndex;
    $('stationTitle').textContent=state.definition.short+' / '+year+' · '+state.definition.code;
    $('historicLimit').textContent=year===1986?'У Ч-ХВ можно поворачивать стойку, поднимать стрелу, работать грейфером и ковшом. Подъём стрелы 0–32° реализован отдельной учебной схемой; исторические ось и привод не подтверждены архивом.':'В тренажёре используется реконструкция '+state.definition.code+' по архивным снимкам. У Ч-ХВ-2 отдельно управляются стрела, головка, захват, подъём рычагов и наклон ковша. Для проверки обеих осей погрузчика нужен боковой чертёж или два кадра с одного борта, в нижней и поднятой позах, с видимыми пальцами рычага и ковша.';
    const [labLink,modelLink]=document.querySelectorAll('.labLinks .back');
    $('toTraining').href='./?model='+year+'&v=215#modes';
    labLink.href='./?model='+year+'#modelView';
    if(modelLink){
      modelLink.href='./1987.html?model='+year;
      modelLink.textContent=state.definition.short+' · 3D ↗';
    }
    // Bind the new feeds only after all three have been painted. In a headset
    // or a cold offline load the next animation frame can be late.
    syncDusk();syncHeadlights();yard.sync(state);yard.drawFeeds(renderer);room.bindTextures(yard.targets);room.focus(focused);
    lastFeed=performance.now();feedDirty=false;status();syncViewUrl();refreshShare();
  }
  function advance(dt){
    if(controls.advance(dt,yard.allowPose,yard.allowTravel)){feedDirty=true;status()}
  }
  function tickInput(){
    const now=performance.now(),dt=(now-lastInputTime)/1000;lastInputTime=now;
    if(!suspended&&!trackingLost&&dt>0)advance(session?Math.min(dt,.10):dt);
  }
  function press(src,command){
    if(!command||suspended||trackingLost)return;
    if(command.startsWith('joint/')){
      const [,key,action]=command.split('/');
      const index=state.joints.findIndex(j=>j[0]===key);
      if(index<0)return;
      if(index!==state.jointIndex){mechanismArmed=false;setJoint(index)}
      command=action;
    }
    if(command==='headlights'){toggleOperatorHeadlights();return}
    if(command==='dusk'){toggleDusk();return}
    if(command==='year'){switchYear(state.year===1986?1987:1986);return}
    if(command==='exit'){if(session)session.end().catch(()=>announce('Не удалось завершить VR-сеанс.'));else setView('desk');return}
    if(command==='desk'||command.startsWith('screen')){setView(command==='desk'?'desk':command.slice(-1));return}
    if(command==='stop'||command==='rate'||command==='reset'){stickArmed=false;mechanismArmed=false;clearTimeout(tapTimer)}
    if(command==='next'||command==='previous'){mechanismArmed=false;controls.release('stick-joint',false)}
    tickInput();
    controls.press(src,command);
    if(command==='reset'){endDrill();yard.sync(state);feedDirty=true;stickArmed=false}
    if(command==='next'||command==='previous'||command==='reset')$('joint').selectedIndex=state.jointIndex;
    status();
  }
  function release(src,allowJog=true){tickInput();controls.release(src,allowJog);status()}
  document.querySelectorAll('[data-command]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);press('p'+e.pointerId,b.dataset.command);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>release('p'+e.pointerId,type==='pointerup'));
    b.addEventListener('click',e=>{if(e.detail===0){
      clearTimeout(tapTimer);release('accessible');press('accessible',b.dataset.command);
      tapTimer=setTimeout(()=>release('accessible'),160);
    }});
  });
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
  $('year').onchange=e=>switchYear(Number(e.target.value));
  $('joint').onchange=e=>setJoint(e.target.selectedIndex);
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(keyCommands[e.code]==='stop'&&(controls.moving()||['forward','reverse','left','right','more','less'].some(controls.active))){
      e.preventDefault();if(!e.repeat)press('k'+e.code,'stop');return;
    }
    if(e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    if(e.code==='Space'&&e.target.closest?.('button,a,summary')&&!['forward','reverse','left','right','more','less'].some(controls.active))return;
    const id=keyCommands[e.code];if(!id)return;e.preventDefault();if(!e.repeat)press('k'+e.code,id);
  });
  window.addEventListener('keyup',e=>{if(keyCommands[e.code])release('k'+e.code)});
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else {feedDirty=true;dirty=true}});
  function fromMouse(e){
    if(direct)return;
    const b=canvas.getBoundingClientRect();
    pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pointer,camera);return room.hit(ray)?.object.userData.action;
  }
  function over(id,action){
    if(hover.get(id)===action)return;
    if(action)hover.set(id,action);else hover.delete(id);status();
  }
  canvas.addEventListener('pointermove',e=>{const id=fromMouse(e);canvas.style.cursor=id?'pointer':'default';canvas.title=room.tooltip(id);over('mouse',id)});
  canvas.addEventListener('pointerleave',()=>over('mouse',null));
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const id=fromMouse(e);
    if(id){canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});press('p'+e.pointerId,id)}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>release('p'+e.pointerId,type==='pointerup'));
  function handHit(hand){
    if(!hand.visible)return null;
    hand.getWorldPosition(handOrigin);hand.getWorldDirection(handDirection).negate();
    ray.set(handOrigin,handDirection);return room.hit(ray);
  }
  for(let i=0;i<2;i++){
    const hand=renderer.xr.getController(i),source='hand'+i;room.scene.add(hand);
    const beam=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),
      new T.LineBasicMaterial({color:0xd8e997,transparent:true,opacity:.85}));
    const spot=new T.Mesh(new T.SphereGeometry(.010,8,6),new T.MeshBasicMaterial({color:0xf8d57f}));
    hand.add(beam,spot);handObjects.push({hand,source,beam,spot});
    hand.addEventListener('selectstart',()=>{if(session)press(source,handHit(hand)?.object.userData.action)});
    hand.addEventListener('selectend',()=>release(source,!suspended&&!trackingLost));
    hand.addEventListener('squeezestart',()=>{if(session){stop();needsSeat=true}});
    hand.addEventListener('disconnected',()=>{spot.visible=false;stop()});
  }
  function seat(frame){
    const pose=frame?.getViewerPose(renderer.xr.getReferenceSpace());
    if(!pose)return;
    const transform=pose.transform;
    const q=new T.Quaternion().copy(transform.orientation),dir=new T.Vector3(0,0,-1).applyQuaternion(q);
    room.station.rotation.y=Math.atan2(-dir.x,-dir.z);
    const offset=new T.Vector3(.025,1.295,1.165).applyQuaternion(room.station.quaternion);
    room.station.position.copy(transform.position).sub(offset);
    room.station.updateMatrixWorld(true);needsSeat=false;
  }
  function stick(){
    const sources=Array.from(session.inputSources??[]);
    const left=sources.find(s=>s.handedness==='left'&&s.gamepad?.mapping==='xr-standard');
    const right=sources.find(s=>s.handedness==='right'&&s.gamepad?.mapping==='xr-standard');
    const a=left?.gamepad.axes??[],x=a.at(-2)??0,y=a.at(-1)??0;
    const wasMoving=['left','right','forward','reverse'].some(controls.active);
    controls.release('stick-x');controls.release('stick-y');
    if(!left)stickArmed=false;else if(Math.abs(x)<.22&&Math.abs(y)<.22)stickArmed=true;
    if(stickArmed){
      if(Math.abs(x)>.28)controls.press('stick-x',x<0?'left':'right',(Math.abs(x)-.28)/.72);
      if(Math.abs(y)>.28)controls.press('stick-y',y<0?'forward':'reverse',(Math.abs(y)-.28)/.72);
    }
    const b=right?.gamepad.axes??[],jointY=b.at(-1)??0;
    controls.release('stick-joint',false);
    if(!right)mechanismArmed=false;else if(Math.abs(jointY)<.22)mechanismArmed=true;
    if(mechanismArmed&&Math.abs(jointY)>.28)controls.press('stick-joint',jointY<0?'more':'less',(Math.abs(jointY)-.28)/.72);
    if(wasMoving&&!['left','right','forward','reverse'].some(controls.active))status();
  }
  function ended(){
    room.guide.visible=false;stop();session=null;suspended=false;trackingLost=false;needsSeat=false;room.station.position.set(0,0,0);room.station.rotation.set(0,0,0);
    room.station.updateMatrixWorld(true);renderer.xr.enabled=false;$('enterVR').disabled=false;
    setView('desk');requestAnimationFrame(resize);lastInputTime=performance.now();feedDirty=true;
  }
  $('enterVR').onclick=async()=>{
    if(entering||session)return;
    if(!$('enterVR').dataset.supported){announce('Войдите с этой страницы в браузере VR-гарнитуры с WebXR. На телефоне и компьютере работает экранный пульт.');return}
    entering=true;$('enterVR').disabled=true;announce('');
    try{
      const next=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});
      session=next;suspended=false;trackingLost=false;
      next.addEventListener('end',()=>{if(session===next)ended()},{once:true});
      next.addEventListener('visibilitychange',()=>{if(session!==next)return;suspended=next.visibilityState!=='visible';if(suspended)stop();else{lastInputTime=performance.now();feedDirty=true;dirty=true}});
      let space='local-floor';try{await next.requestReferenceSpace(space)}catch{space='local'}
      if(session!==next)return;
      room.guide.visible=true;stop();needsSeat=true;setView('desk');renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType(space);
      renderer.xr.setFramebufferScaleFactor?.(.85);
      await renderer.xr.setSession(next);
    }catch{
      if(session){const failed=session;await failed.end().catch(()=>{});if(session===failed)ended()}else ended();
      announce('VR-сеанс не запустился. Проверьте подключение гарнитуры и попробуйте ещё раз.');
    }finally{entering=false;if(!session)$('enterVR').disabled=false}
  };
  const vr=$('enterVR');let vrCheck=0;
  async function checkVR(){
    const check=++vrCheck;
    let supported=false;try{supported=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')}catch{}
    if(check!==vrCheck)return;
    if(supported)vr.dataset.supported='true';else delete vr.dataset.supported;
    vr.textContent=supported?'Войти в VR':'Как войти в VR';vr.disabled=!!session||entering;
  }
  checkVR();navigator.xr?.addEventListener('devicechange',checkVR);
  renderer.setAnimationLoop((now,frame)=>{
    if(document.hidden&&!session)return;

    if(session&&frame){
      const reference=renderer.xr.getReferenceSpace();
      const tracked=!!(reference&&frame.getViewerPose(reference));
      if(!tracked){if(!trackingLost){trackingLost=true;stop()}return}
      if(trackingLost){trackingLost=false;lastInputTime=performance.now();needsSeat=true}
      if(needsSeat)seat(frame);
      if(!suspended)stick();
      for(const {hand,source,beam,spot} of handObjects){
        if(!hand.visible){spot.visible=false;over(source,null);continue}const hit=handHit(hand);over(source,hit?.object.userData.action);
        beam.scale.z=hit?.distance??1.9;spot.visible=!!hit;spot.position.z=-beam.scale.z;
      }
    }
    tickInput();
    if(feedDirty&&now-lastFeed>=(session?66:50)){yard.sync(state);yard.drawFeeds(renderer);lastFeed=now;feedDirty=false;dirty=true}
    if(dirty||frame){
      if(direct&&!session)renderer.render(feedScene,feedCamera);
      else renderer.render(room.scene,camera);
      dirty=false;
    }
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();suspended=true;if(!session)stills(true,state.year);announce('Живое изображение пропало. Ожидаем восстановления 3D.');});
  canvas.addEventListener('webglcontextrestored',()=>{suspended=false;stills(false,state.year);resize();feedDirty=true;dirty=true;announce('')});
  const requestedFeed=feedNames.indexOf(direct?params.get('feed'):params.get('view'));
  switchYear(state.year,requestedFeed<0?null:String(requestedFeed));
  stills(false,state.year);if(params.get('practice')==='stop')drills.click();if(params.get('view')==='panel'&&!direct)showPanel();resize();
}
try{start()}catch(error){
  console.error(error);stills(true,new URLSearchParams(location.search).get('model')==='1987'?1987:1986);
  announce('Живые камеры не запустились. Для управления нужен браузер с WebGL 2.');
  for(const b of document.querySelectorAll('.panel button,.panel select,.views button,#enterVR'))b.disabled=true;
}
