import * as T from './engine/three.module.min.js';
import {createOperatorState,keyCommands} from './operator-controls.js';
import {createRoom} from './operator-room.js';
import {createYard} from './operator-yard.js';
import {setupOffline} from './offline-save.js';

const $=id=>document.getElementById(id);
setupOffline();
function announce(text){$('notice').hidden=!text;$('notice').textContent=text}

function start() {
  const params=new URLSearchParams(location.search);
  const controls=createOperatorState(params.get('model')==='1987'?1987:1986);
  const state=controls.state;
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas=renderer.domElement,stage=$('stage');
  canvas.tabIndex=0;canvas.setAttribute('role','group');canvas.setAttribute('aria-label','Пост с тремя работающими телевизорами и кнопками');
  stage.append(canvas);
  const yards=new Map();
  function getYard(){
    if(!yards.has(state.year))yards.set(state.year,createYard(state.definition,state.year));
    return yards.get(state.year);
  }
  let yard=getYard(),room=createRoom(yard.targets.map(t=>t.texture));
  const camera=new T.PerspectiveCamera(41,1,.03,45);
  const ray=new T.Raycaster(),handDirection=new T.Vector3(),handOrigin=new T.Vector3(),pointer=new T.Vector2();
  const hover=new Map(),handObjects=[];
  let session=null,entering=false,needsSeat=false,dirty=true,feedDirty=true,focused='desk',last=0,lastFeed=-Infinity;
  let suspended=false,stickArmed=false,elapsed=0;

  function resize(){
    if(session)return;
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    const z=1.30+Math.max(0,1.56-camera.aspect)*1.28;
    camera.position.set(.145,1.65,z);
    camera.lookAt(0,focused==='desk'?1.12:1.31,-.66);camera.updateProjectionMatrix();camera.updateMatrixWorld();dirty=true;
  }
  new ResizeObserver(resize).observe(stage);
  function status(){
    const [key]=state.joints[state.jointIndex];
    const angle=Math.round(state.pose[key])+'°';
    if($('angle').textContent!==angle)$('angle').textContent=angle;
    const active=['forward','reverse','left','right','more','less'].filter(controls.active);
    const names={forward:'Ход вперёд',reverse:'Задний ход',left:'Поворот влево',right:'Поворот вправо',more:'Движение механизма',less:'Движение механизма'};
    const message=state.limit||names[active[0]]||'Готов к управлению';
    if($('stateLine').textContent!==message)$('stateLine').textContent=message;
    for(const b of document.querySelectorAll('[data-command]'))b.dataset.held=String(controls.active(b.dataset.command));
    room.update(state,controls.active,new Set(hover.values()));dirty=true;
  }
  function setView(view){
    focused=view;room.focus(view);
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
    resize();dirty=true;
  }
  function setJoint(index){controls.chooseJoint(index);$('joint').selectedIndex=state.jointIndex;status()}
  function stop(){
    controls.stop();stickArmed=false;hover.clear();last=0;elapsed=0;status();
  }
  function switchYear(year){
    stop();controls.selectYear(year);yard=getYard();room.setYear(year);room.bindTextures(yard.targets);setView('desk');
    $('year').value=year;$('joint').replaceChildren(...state.joints.map(([,title])=>new Option(title)));
    $('joint').selectedIndex=state.jointIndex;
    $('stationTitle').textContent=state.definition.short+' / '+year+' · '+state.definition.code;
    $('historicLimit').textContent=year===1986?'У Ч-ХВ можно поворачивать стойку и работать грейфером и ковшом. Положение верхней стрелы зафиксировано. Две архивные позы доступны в лаборатории, промежуточный ход привода пока неизвестен.':'У Ч-ХВ-2 отдельно управляются стрела, головка, захват, подъём рычагов и наклон ковша. Ход в тренажёре ограничен, точные углы и оси погрузчика по снимкам неизвестны.';
    const url=new URL(location.href);url.searchParams.set('model',year);history.replaceState(null,'',url);
    document.querySelector('.back').href='./?model='+year+'&version=support-frames#modelView';
    yard.sync(state);feedDirty=true;status();
  }
  function advance(dt){
    if(controls.advance(dt,yard.allowPose,yard.allowTravel)){feedDirty=true;status()}
  }
  function press(src,command){
    if(!command||suspended)return;
    if(command==='year'){switchYear(state.year===1986?1987:1986);return}
    if(command==='exit'){if(session)session.end().catch(()=>announce('Не удалось завершить VR-сеанс.'));else setView('desk');return}
    if(command==='desk'||command.startsWith('screen')){setView(command==='desk'?'desk':command.slice(-1));return}
    if(command==='stop')stickArmed=false;
    controls.press(src,command);
    if(command==='reset'){yard.sync(state);feedDirty=true;stickArmed=false}
    if(command==='next'||command==='previous'||command==='reset')$('joint').selectedIndex=state.jointIndex;
    // Give a short tap, keyboard activation and a quick trigger pull a visible mechanical step.
    if(controls.active(command))advance(.08);
    status();
  }
  function release(src){controls.release(src);status()}
  document.querySelectorAll('[data-command]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);press('p'+e.pointerId,b.dataset.command);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>release('p'+e.pointerId));
    b.addEventListener('click',e=>{if(e.detail===0){press('accessible',b.dataset.command);release('accessible')}});
  });
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
  $('year').onchange=e=>switchYear(Number(e.target.value));
  $('joint').onchange=e=>setJoint(e.target.selectedIndex);
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    if(e.code==='Space'&&e.target.closest?.('button,a,summary')&&!['forward','reverse','left','right','more','less'].some(controls.active))return;
    const id=keyCommands[e.code];if(!id)return;e.preventDefault();if(!e.repeat)press('k'+e.code,id);
  });
  window.addEventListener('keyup',e=>{if(keyCommands[e.code])release('k'+e.code)});
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else {feedDirty=true;dirty=true}});
  function fromMouse(e){
    const b=canvas.getBoundingClientRect();
    pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pointer,camera);return room.hit(ray)?.object.userData.action;
  }
  function over(id,action){
    if(hover.get(id)===action)return;
    if(action)hover.set(id,action);else hover.delete(id);status();
  }
  canvas.addEventListener('pointermove',e=>{const id=fromMouse(e);canvas.style.cursor=id?'pointer':'default';over('mouse',id)});
  canvas.addEventListener('pointerleave',()=>over('mouse',null));
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const id=fromMouse(e);
    if(id){canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});press('p'+e.pointerId,id)}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>release('p'+e.pointerId));
  function handHit(hand){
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
    hand.addEventListener('selectend',()=>release(source));
    hand.addEventListener('squeezestart',()=>{if(session){stop();needsSeat=true}});
    hand.addEventListener('disconnected',()=>{hover.delete(source);release(source);controls.release('stick-x');controls.release('stick-y');stickArmed=false});
  }
  function seat(frame){
    const pose=frame?.getViewerPose(renderer.xr.getReferenceSpace());
    if(!pose)return;
    const transform=pose.transform;
    const q=new T.Quaternion().copy(transform.orientation),dir=new T.Vector3(0,0,-1).applyQuaternion(q);
    room.station.rotation.y=Math.atan2(-dir.x,-dir.z);
    const offset=new T.Vector3(0,1.49,.50).applyQuaternion(room.station.quaternion);
    room.station.position.copy(transform.position).sub(offset);
    room.station.updateMatrixWorld(true);needsSeat=false;
  }
  function stick(){
    const left=Array.from(session.inputSources).find(s=>s.handedness==='left'&&s.gamepad?.mapping==='xr-standard');
    const a=left?.gamepad.axes??[],x=a.at(-2)??0,y=a.at(-1)??0;
    const wasMoving=['left','right','forward','reverse'].some(controls.active);
    controls.release('stick-x');controls.release('stick-y');
    if(Math.abs(x)<.22&&Math.abs(y)<.22)stickArmed=true;
    if(!stickArmed)return;
    if(Math.abs(x)>.28)controls.press('stick-x',x<0?'left':'right');
    if(Math.abs(y)>.28)controls.press('stick-y',y<0?'forward':'reverse');
    if(wasMoving&&!['left','right','forward','reverse'].some(controls.active))status();
  }
  function ended(){
    room.guide.visible=false;stop();session=null;suspended=false;room.station.position.set(0,0,0);room.station.rotation.set(0,0,0);
    room.station.updateMatrixWorld(true);renderer.xr.enabled=false;$('enterVR').disabled=false;
    setView('desk');resize();last=0;feedDirty=true;
  }
  $('enterVR').onclick=async()=>{
    if(entering||session)return;
    if(!$('enterVR').dataset.supported){announce('Войдите с этой страницы в браузере VR-гарнитуры с WebXR. На телефоне и компьютере работает экранный пульт.');return}
    entering=true;$('enterVR').disabled=true;announce('');
    try{
      session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});
      session.addEventListener('end',ended,{once:true});
      session.addEventListener('visibilitychange',()=>{suspended=session?.visibilityState!=='visible';if(suspended)stop()});
      let space='local-floor';try{await session.requestReferenceSpace(space)}catch{space='local'}
      room.guide.visible=true;stop();needsSeat=true;setView('desk');renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType(space);
      await renderer.xr.setSession(session);
    }catch{
      if(session)await session.end().catch(()=>{});else ended();
      announce('VR-сеанс не запустился. Проверьте подключение гарнитуры и попробуйте ещё раз.');
    }finally{entering=false;if(!session)$('enterVR').disabled=false}
  };
  const vr=$('enterVR');
  async function checkVR(){
    let supported=false;try{supported=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')}catch{}
    if(supported)vr.dataset.supported='true';else delete vr.dataset.supported;
    vr.textContent=supported?'Войти в VR':'Как войти в VR';vr.disabled=!!session||entering;
  }
  checkVR();navigator.xr?.addEventListener('devicechange',checkVR);
  renderer.setAnimationLoop((now,frame)=>{
    if(document.hidden&&!session)return;
    const dt=last?Math.max(0,(now-last)/1000):0;last=now;
    if(session&&frame){
      if(needsSeat)seat(frame);
      if(!suspended)stick();
      for(const {hand,source,beam,spot} of handObjects){
        if(!hand.visible)continue;const hit=handHit(hand);over(source,hit?.object.userData.action);
        beam.scale.z=hit?.distance??1.9;spot.visible=!!hit;spot.position.z=-beam.scale.z;
      }
    }
    if(!suspended){
      elapsed+=Math.min(dt,.12);
      if(elapsed>=1/30){advance(elapsed);elapsed=0}
    }
    if(feedDirty&&now-lastFeed>=50){yard.sync(state);yard.drawFeeds(renderer);lastFeed=now;feedDirty=false;dirty=true}
    if(dirty||frame){renderer.render(room.scene,camera);dirty=false}
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();suspended=true;announce('Графический контекст потерян. Ожидается восстановление изображения.');});
  canvas.addEventListener('webglcontextrestored',()=>{suspended=false;feedDirty=true;dirty=true;announce('')});
  switchYear(state.year);resize();$('loading').hidden=true;
}
try{start()}catch(error){
  console.error(error);$('loading').textContent='Для живых камер нужен WebGL 2. Проверьте аппаратное ускорение браузера.';
  for(const b of document.querySelectorAll('.panel button,.panel select,.views button,#enterVR'))b.disabled=true;
}
