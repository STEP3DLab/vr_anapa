import {attachHub} from './training-hub.js';
import {installExhibitHeadlights,exhibitHeadlights} from './models/exhibit-headlights.js';
import * as T from './engine/three.module.min.js';
import {insertIcons,icon} from './icons.js';
import {machines,demonstrations,workshopLoaderPose} from './catalog.js';
import {inspections as records} from './inspection.js';
import {specifications} from './technical-specs.js';
import {registrations,loadedScoop1986,landmarkDifferences} from './registrations.js';
import {evidence} from './evidence.js';
import {createViewer} from './viewer.js';
import {photoKey,readScene,photographedBoomPose,sceneURL,comparisonURL,normalizePhotoOverlay,CURRENT_EDITION,currentVersion,resolveSceneVersion,tools as workTools} from './scene-link.js';
import {createArchive,escapeHTML as h} from './archive.js';
import {openModal,closeModal,setupPresentation,onModalCleanup} from './presentation.js';
import {createIsolation} from './isolation.js';
import {createExplosion} from './explosion.js';
import {openDual} from './dual.js';
import {researchPassport,setupResearch} from './research-ui.js';
import {assessPose,assess1986Pose} from './pose-check.js';
import {createMechanicalGuard,limitManualJoint} from './motion-guard.js';
import {variants,getVariant,modelDefinition,modelPoster} from './editions.js';
import {cyclesFor,sampleCycle,phaseProgress} from './cycles.js';
import {exportSnapshot,encodeSnapshot} from './export-model.js';
import {openContactInspection,loaderContactExample} from './contact-inspection.js';
import {openPhotoOverlay as showPhotoOverlay} from './photo-overlay.js';
import {openTour} from './tour.js';
import {setupViewLibrary} from './view-library.js';
import {setupLabNavigation} from './lab-navigation.js';

// Winter v43/v44 rebuild the yoke and carry additional untagged meshes
// under the actuator groups. Keep their static study definitions intact.
const inspections={...records,1987:records[1987].map(record=>{
  if(!['turret','arm','loader'].includes(record.id))return record;
  const tower=m=>m.parts.turret.getObjectByName('Узел опоры');
  return {...record,
    anchor:m=>(record.id==='turret'&&tower(m)?.getObjectByName('Основание стойки'))||record.anchor(m),
    selection:m=>{
      const original=record.selection(m),base=tower(m);
      if(!base)return original;
      const k=m.mechanisms;
      const extra=record.id==='turret'?[base]:record.id==='arm'?
        k.arm.children.filter(n=>n!==k.gripper):[k.bucketLift];
      return [...original,...extra];
    }
  };
})};

insertIcons();
const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
const tell=text=>{$('status').textContent=text};
const params=new URLSearchParams(location.search);
const canonical='https://step3dlab.github.io/vr_anapa/mobot-lab/';
const cache=new Map(), saved=new Map(), beforePhoto=new Map();
let year=Number(params.get('model'))===1987?1987:1986;
let model,def,pose,tool='gripper',joint=0,viewer=null,mode='drive',version='baseline';
let partId,photoIndex=0,marks=false,demoId=0,ready=false,auditTimer=0;
let isolation=null,isolated=false,explosion=null;
let dual=false,dualStudy=false,dualCameras=null,contactOpen=false,photoOverlay=null;
let stoppedJoint=null,manualGuard=null;
let cycle,cycleTime=0,cycleManual=true,cyclePhase=-1;
const cycleEnvelopes=new Map();
const archive=createArchive({openModal,closeModal,compare:compareFromGallery,overlay:openPhotoOverlay});
const part=()=>inspections[year].find(p=>p.id===partId);
const photo=()=>evidence[year].photos[photoIndex];
const unit=k=>k==='track'?'%':'°';
const hasMotionGuard=id=>id===currentVersion(year)||['v30','v43'].includes(id)||id==='joint-marks'||id==='archive-audit'||id==='boom-demo';
function canUse(key) {
  if(year===1986 && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','yoke-trial'].includes(version) && key==='boom')return false;
  return year!==1987 || key!=='claw' || tool==='gripper' ||
    (tool==='breaker-loader' && !!model?.mechanisms.loaderCarriesBucketAndGrab);
}

function link(base=canonical,showDual=dual) {
  return sceneURL(base,{year,def,version,mode,photo:photo(),part:partId,pose,tool,camera:viewer?.capture(),marks,isolated,explosion:explosion?.amount||0,dual:showDual,dualStudy,dualCameras,contact:contactOpen,photoOverlay,cycle:cycle?.id});
}
let urlTimer=0, initialising=true, lastSceneSearch=location.search;
function storeView() {
  if(initialising) return;
  clearTimeout(urlTimer);
  urlTimer=setTimeout(()=>{
    const url=new URL(link(location.href));url.hash=location.hash;
    if(mission!=='clear')url.searchParams.set('task',mission);else url.searchParams.delete('task');
    history.replaceState(null,'',url);
    lastSceneSearch=url.search;
  },180);
}
function setTool(value) {
  if(year!==1987) return;
  const changed=tool!==value;
  tool=value;
  const select=$('tool'),loaderScope=$('loaderOnlyScope');
  select.value=tool;model?.mechanisms.setWorkTool(tool);
  const limited=tool==='breaker-loader'&&!!model&&!model.mechanisms.loaderCarriesBucketAndGrab;
  const combined=!!model?.mechanisms.loaderCarriesBucketAndGrab;
  $('legacyLoaderExplanation').hidden=combined;$('workshopLoaderExplanation').hidden=!combined;
  loaderScope.hidden=!limited;
  if(limited)select.setAttribute('aria-describedby',loaderScope.id);
  else select.removeAttribute('aria-describedby');
  const claw=$('j-claw');if(claw)claw.disabled=!viewer||!canUse('claw');
  if(!canUse(def.joints[joint][0])) joint=0;
  if(changed){manualGuard=null;makeCycles()}
}
function chooseTool(value) {
  if(!workTools.includes(value)||year!==1987)return;
  stopDemo();setTool(value);
  pose={...(value==='breaker-loader'&&['v44','v43','workshop','profile','profile-docking','cheek-profile','exterior','plate-edges','photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(version)?workshopLoaderPose:demonstrations[value].start)};makeCycles();apply();storeView();
  if(value==='breaker-loader' && model?.mechanisms.loaderCarriesBucketAndGrab)tell('Молоток установлен вдоль наружной щеки ковша. Грейфер остаётся на стреле, как на стендовом снимке ТАСС.');
  else tell(value==='breaker-loader'?'Молоток установлен на поднятый погрузчик. Форма крепления восстановлена приближённо.':'');
}
// Temporary reference for each rig. This captures a pose, never an animation path.
const references=new Map(), beforeRegistration=new Map();
const rigKey=()=>[year,version,tool].join('/');
$('extra').insertAdjacentHTML('afterend',
  '<div class="pose-reference"><button type="button" id="keepPose">Запомнить позу</button>'+
  '<button type="button" id="restorePose" disabled>Вернуть</button>'+
  '<button type="button" id="forgetPose" aria-label="Убрать сравнение поз" title="Убрать сравнение поз" hidden>×</button>'+
  '<span id="poseCaption" hidden></span></div>');
$('keepPose').onclick=()=>{
  stopDemo();references.set(rigKey(),{...pose});sync();storeView();
};
$('restorePose').onclick=()=>{
  const ref=references.get(rigKey());if(!ref)return;
  markManualPose();pose={...ref};apply();storeView();tell('Восстановлена поза для выбранной комплектации.');
};
$('forgetPose').onclick=()=>{
  references.delete(rigKey());sync();$('keepPose').focus({preventScroll:true});
};
function sync() {
  const ref=references.get(rigKey());
  $('keepPose').disabled=!viewer;
  $('restorePose').disabled=!ref;
  $('keepPose').textContent=ref?'Обновить позу':'Запомнить позу';
  $('forgetPose').hidden=$('poseCaption').hidden=!ref;
  if(ref)$('poseCaption').textContent='Δ от сохранённой позы · '+def.code+' · до закрытия страницы';

  for(const [key,,min,max] of def.joints) {
    const input=$('j-'+key);if(!input)continue;
    const fine=version==='bucket'&&['bucket','tip'].includes(key);
    const value=hasMotionGuard(version)&&key!=='track'?Math.round(pose[key]*100)/100:fine?Math.round(pose[key]*4)/4:Math.round(pose[key]),formatted=value+unit(key);
    input.value=String(value);input.style.setProperty('--pct',((value-min)/(max-min)*100)+'%');
    $('o-'+key).value=formatted;
    const delta=$('diff-'+key),diff=ref?Math.round((pose[key]-ref[key])*100)/100:0;
    delta.hidden=!diff;
    delta.textContent=diff?'Δ '+(diff>0?'+':'')+diff+unit(key):'';
    input.setAttribute('aria-valuetext',formatted+(diff?' · '+delta.textContent:''));
    const controls=input.parentElement.querySelectorAll('button');
    controls[0].disabled=input.disabled||pose[key]<=min;
    controls[1].disabled=input.disabled||pose[key]>=max;
  }
}
function inspectPose() {
  clearTimeout(auditTimer);
  if(!model||mode!=='drive'||demoId||viewer?.xr?.active) return;
  const assessment=year===1987?assessPose(model,tool):assess1986Pose(model);
  const notes=assessment.messages;
  $('poseNotice').textContent=notes.join(' ');
  $('poseNotice').hidden=!notes.length;
  $('inspectContact').hidden=year!==1987||assessment.report.loaderContacts?.status!=='confirmed';
  return assessment;
}
function inspectContact() {
  if(!viewer||!model||year!==1987||mode!=='drive'||viewer.xr?.active)return;
  stopDemo();
  const assessment=inspectPose();
  const opened=openContactInspection({model,tool,definition:def,report:assessment?.report.loaderContacts,pose:{...pose},openModal,onModalCleanup,
    getLink:()=>{const url=new URL(link(canonical,false));url.searchParams.set('contact','loader');return url.href},
    closed(){contactOpen=false;storeView()}
  });
  contactOpen=opened;storeView();
  if(!opened)tell('В текущей позе точка пересечения с приводом погрузчика не подтверждена.');
}
function openContactExample() {
  if(!viewer||year!==1987||mode!=='drive')return;
  if(['v43','v44'].includes(version))selectVersion('archive-audit');
  stopDemo();setTool('gripper');markManualPose();pose={...loaderContactExample};apply();
  viewer.frame('iso');storeView();inspectPose();
  tell('Открыта контрольная поза из исследования приводов. Можно осмотреть найденное пересечение.');
  $('inspectContact').focus({preventScroll:true});
}
function apply() {
  if(stoppedJoint)tell('');
  stoppedJoint=null;
  pose=photographedBoomPose(year,version,pose);
  // Both the warning and the inspectable witness belong to the old pose
  // until the assessment of the new pose has finished.
  $('poseNotice').hidden=true;
  $('inspectContact').hidden=true;
  const wasExploded=explosion?.active;
  if(wasExploded)explosion.restore();
  if(model){def.pose(model,pose);viewer.draw()}
  if(wasExploded){syncExplosionUI();refitInspection();}
  sync();clearTimeout(auditTimer);
  if(!demoId&&mode==='drive') auditTimer=setTimeout(inspectPose,140);
}
function moveJoint(key,requested) {
  // Archive geometry stays unchanged. The first manual lift switches to the
  // separately identified, connected training mechanism, including in XR.
  if(year===1986&&version==='archive-audit'&&key==='boom'&&mode!=='photo'){
    const hadFocus=document.activeElement?.id==='j-boom';
    selectVersion('boom-demo');
    joint=def.joints.findIndex(([k])=>k==='boom');
    if(hadFocus)$('j-boom')?.focus({preventScroll:true});
  }
  markManualPose();
  let value=requested,reason='';
  if(model&&hasMotionGuard(version)&&(mode==='drive'||viewer?.xr?.active)&&key!=='track'){
    if(manualGuard?.model!==model||manualGuard.tool!==tool)
      manualGuard={model,tool,guard:createMechanicalGuard(model,year,tool,model.groundY??def.ground)};
    ({value,reason}=limitManualJoint(def,model,manualGuard.guard,pose,key,requested));
  }else if(model?.mechanisms.bucketGround&&(key==='bucket'||key==='tip')){
    value=model.mechanisms.bucketGround.limit(pose,key,requested);
    if(value!==requested)reason='плоскость опоры';
  }
  pose[key]=value;
  apply();
  if(reason){
    stoppedJoint={key,reason};
    tell(reason==='плоскость опоры'?'Рабочий орган достиг плоскости опоры модели. Поднимите погрузчик или измените наклон.':'Движение остановлено у соседней детали. Измените положение другого узла или отведите механизм назад.');
  }
  storeView();
}
function stopDemo() {
  if(demoId)cancelAnimationFrame(demoId);
  demoId=0;press($('demo'),false);
  $('demo').innerHTML=icon('play')+'<span>'+(cycleManual?'Демонстрация движения':cycleTime>=1?'Повторить цикл':'Продолжить цикл')+'</span>';
}
function updateCycle(progress) {
  const sample=sampleCycle(cycle,progress);cycleTime=sample.progress;
  $('cycleProgress').value=String(Math.round(cycleTime*1000));
  const percent=Math.round(cycleTime*100)+'%';$('cyclePercent').value=percent;
  $('cycleProgress').setAttribute('aria-valuetext',percent+' · '+sample.stage.title);
  if(cyclePhase!==sample.index) {
    cyclePhase=sample.index;
    $('cycleDescription').textContent=sample.stage.description;
    for(const button of $('cyclePhases').children) {
      if(Number(button.dataset.phase)===sample.index)button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
  }
  return sample;
}
function markManualPose() {
  cycleManual=true;cycleTime=0;cyclePhase=-1;
  $('cycleProgress').value='0';$('cyclePercent').value='0%';
  $('cycleProgress').setAttribute('aria-valuetext','Ручная поза. Выберите этап или запустите цикл.');
  $('cycleDescription').textContent='Выберите этап или запустите весь цикл. Показ начнётся с его исходной позы.';
  for(const button of $('cyclePhases').children)button.removeAttribute('aria-current');
  stopDemo();
}
function fitCycle() {
  if(!model||!viewer||viewer.xr?.active)return;
  const key=year+':'+version+':'+tool+':'+cycle.id;
  if(!cycleEnvelopes.has(key)) {
    const bounds=new T.Box3();
    try {
      for(let i=0;i<=48;i++) {
        def.pose(model,sampleCycle(cycle,i/48).pose);model.root.updateMatrixWorld(true);
        model.root.traverseVisible(node=>{if(node.isMesh)bounds.expandByObject(node,true)});
      }
      cycleEnvelopes.set(key,bounds.expandByScalar(.05));
    } finally {def.pose(model,pose);}
  }
  const view=viewer.capture();
  viewer.frame(view.view,{...view,center:undefined,span:undefined,zoom:1,bounds:cycleEnvelopes.get(key)});
}
function seekCycle(progress) {
  stopDemo();cycleManual=false;
  pose=updateCycle(progress).pose;apply();fitCycle();storeView();stopDemo();
}
function makeCycles(preferred=null) {
  const items=cyclesFor(year,tool,['v43','v44'].includes(version)?'archive-audit':version),selector=$('cycleSelect');
  selector.replaceChildren(...items.map(item=>new Option(item.title,item.id)));
  cycle=items.find(item=>item.id===preferred)||items[0];
  selector.value=cycle.id;
  function choices() {
    $('cyclePhases').replaceChildren(...cycle.stages.map((stage,index)=>{
      const button=document.createElement('button');button.type='button';button.textContent=stage.title;
      button.dataset.phase=index;button.title=stage.description;button.disabled=!viewer;
      button.onclick=()=>seekCycle(phaseProgress(cycle,index));return button;
    }));
    markManualPose();
  }
  selector.onchange=()=>{cycle=items.find(item=>item.id===selector.value);choices();seekCycle(0)};
  selector.disabled=!viewer;$('cycleProgress').disabled=!viewer;$('cycleSpeed').disabled=!viewer;
  $('cycleFit').disabled=!viewer;
  choices();
}
function reset() {
  stopDemo();pose={...def.initial};if(year===1987)setTool('gripper');
  makeCycles();apply();storeView();tell('Механизмы в исходном положении.');
}
function demo() {
  if(!model)return;
  if(demoId){stopDemo();inspectPose();storeView();return}
  if(cycleManual||cycleTime>=1)cycleTime=0;
  cycleManual=false;$('cycleControls').open=true;
  const duration=cycle.seconds*1000/Number($('cycleSpeed').value);
  const start=performance.now()-cycleTime*duration;let last=-Infinity;
  $('poseNotice').hidden=true;press($('demo'),true);
  $('demo').innerHTML=icon('pause')+'<span>Приостановить цикл</span>';tell('');
  const tick=now=>{
    const t=Math.min(1,(now-start)/duration);
    if(now-last>(viewer.mode==='cpu'?95:32)||t===1){
      pose=updateCycle(t).pose;
      apply();last=now;
    }
    if(t<1)demoId=requestAnimationFrame(tick);
    else{stopDemo();inspectPose();storeView();tell('Учебный цикл завершён. Можно повторить его или выбрать отдельный этап.')}
  };
  pose=updateCycle(cycleTime).pose;demoId=requestAnimationFrame(tick);apply();fitCycle();
}
function makeJoints() {
  $('joints').replaceChildren();$('moreJoints').replaceChildren();
  def.joints.forEach(([key,name,min,max],i)=>{
    const el=document.createElement('div');el.className='joint';
    if(key==='boom' && ['plate-edges','heel-trial','photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(version))name='Стрела · условный угол';
    if(key==='boom' && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','yoke-trial'].includes(version))name='Положение стрелы по снимку';
    if(key==='boom'&&['archive-audit','boom-demo','v30','v31'].includes(version))name='Подъём стрелы · учебный';
    el.innerHTML='<div class="joint-line"><label for="j-'+key+'">'+name+'</label><output id="o-'+key+'" class="range-value" for="j-'+key+'"></output></div>'+
      '<input type="range" id="j-'+key+'" min="'+min+'" max="'+max+'" step="'+(hasMotionGuard(version)&&key!=='track'?'.5':version==='bucket'&&['bucket','tip'].includes(key)?'.25':'1')+'">';
    const input=el.querySelector('input');input.disabled=!viewer||!canUse(key);
    input.oninput=()=>{joint=i;moveJoint(key,Number(input.value))};
    const strip=document.createElement('div');strip.className='trim-joint';
    const delta=document.createElement('span');delta.id='diff-'+key;delta.className='trim-diff';
    el.querySelector('output').before(delta);
    el.append(strip);
    for(const dir of [-1,1]){
      const button=document.createElement('button');button.type='button';
      button.setAttribute('aria-controls',input.id);
      button.title=name+' · '+(dir<0?'уменьшить':'увеличить')+' на '+Number(input.step)+unit(key);
      button.setAttribute('aria-label',button.title);
      button.textContent=dir<0?'−':'+';
      button.onclick=()=>{
        if(input.disabled)return;
        joint=i;
        moveJoint(key,T.MathUtils.clamp(Math.round((pose[key]+dir*Number(input.step))*100)/100,min,max));
      };
      strip.append(button);
      if(dir<0)strip.append(input);
    }
    const primary=model?.mechanisms.bucketGround ? ['yaw','bucket','tip'].includes(key) : i<3;
    (primary?$('joints'):$('moreJoints')).append(el);
  });
  sync();
}
function labelView(live) {
  const shownCode=live?def.code:modelPoster(year,def.code).code;
  const amount=live?explosion?.amount||0:0;
  $('sceneId').textContent=def.short+' / '+year+' · '+shownCode+(amount?' · разнесено '+amount+'%':'');
  $('renderMode').textContent=live?(amount?'СХЕМА УЗЛОВ':version==='baseline'?'3D-РЕКОНСТРУКЦИЯ':'ОПЫТНАЯ 3D-ВЕРСИЯ'):'ОБЗОРНЫЙ ВИД';
}
function syncExplosionUI() {
  const amount=explosion?.amount||0,button=$('explodeButton'),controls=$('explosionControls');
  if(!amount&&controls.contains(document.activeElement))button.focus({preventScroll:true});
  button.disabled=!viewer;button.innerHTML=icon('box')+(amount?'Собрать машину':'Разнести узлы');press(button,amount>0);
  controls.hidden=!amount;$('explosionRange').disabled=!viewer;
  $('explosionRange').value=String(amount);$('explosionValue').value=amount+'%';
  $('explosionRange').setAttribute('aria-valuetext',amount+'% · '+(amount?'схематическое разнесение узлов':'машина собрана'));
  $('workbench').dataset.exploded=String(amount>0);
  $('exportModel').innerHTML=icon('download')+(amount?'Скачать схему · GLB':'Скачать 3D · GLB');
  $('exportModel').title=amount?'Видимые узлы в разнесённом виде. Расстояния схемы условны.':'Видимые узлы в текущей позе. Масштаб модели условный.';
  if(def)labelView(ready);
}
function refitInspection() {
  if(!viewer||viewer.xr?.active)return;
  const view=viewer.capture();
  viewer.frame(view.view,{...view,center:undefined,span:undefined,node:null,zoom:1});
}
function setExplosion(amount,{fit=true,announce=true}={}) {
  if(!model||!viewer||mode!=='parts')return;
  stopDemo();explosion.set(amount);syncExplosionUI();
  if(fit)refitInspection();
  viewer.draw();markers();storeView();
  if(announce)tell(explosion.active?'Узлы разнесены для осмотра. Это условная схема расположения.':'Машина собрана. Поза механизмов и выбранный инструмент сохранены.');
}
const tasks={
  clear:['Расчистка кровли ЧАЭС','Перенесите обломок на площадку и расчистите полосу ковшом.'],
  survey:['Радиационная разведка','Проведите робота по маршруту и следите за показаниями дозиметра.'],
  curb:['Переезд через бордюр','Заедьте на бетонный бордюр и поверните стрелу к носу машины. Следите за центром тяжести. Когда передние траки опустятся на кровлю, продолжайте движение.']
};
let mission=Object.hasOwn(tasks,params.get('task'))?params.get('task'):'clear';
const curbLink=auto=>'./curb.html?model='+year+'&auto='+auto+'&v=215';
const refreshHub=attachHub(()=>[year,mission]);
function updateMission(){
  const target='./1987.html?model='+year+'&view=desk&v=215&task='+mission;
  $('missionRobot').textContent=year===1986?'Ч-ХВ':'Ч-ХВ-2';
  $('scenarioYear').textContent=year;
  const [title,note]=tasks[mission];
  if($('missionTitle').textContent!==title)$('missionTitle').textContent=title;
  $('missionNote').textContent=note;
  for(const button of all('[data-task-choice]'))press(button,button.dataset.taskChoice===mission);
  const curb=mission==='curb', demo=document.querySelector('#modes [data-run]');
  document.querySelector('[data-drive]').href=curb?curbLink(0):target;
  demo.href=curb?curbLink(1):target+'&auto=1&post=1';
  demo.textContent=curb?'Смотреть переезд':'Смотреть с пульта';
  refreshHub();
}
document.querySelector('.missions').hidden=false;
for(const button of all('[data-task-choice]'))button.onclick=()=>{
  mission=button.dataset.taskChoice;
  updateMission();
  storeView();
};
function showVersion() {
  const simulator='./1987.html?model='+year+'&view=desk&v=215&task=';
  updateMission();
  document.querySelector('.sim-go').href=simulator+'clear&auto=1';
  for(const link of all('[data-manual]'))link.href=simulator+'clear';
  document.querySelector('[data-wire]').href=simulator+'clear&auto=1&camera=wire';
  document.querySelector('[data-survey]').href=simulator+'survey';
  document.querySelector('[data-curb]').href=curbLink(1);
  for(const link of document.querySelectorAll('[data-viewer-entry]'))link.href='./1987.html?model='+year;
  for(const link of document.querySelectorAll('[data-desk-entry]'))link.href='./1987.html?view=desk&near=1&model='+year;
  for(const link of document.querySelectorAll('[data-photo-entry]'))link.href='./1987.html?view=compare&model='+year;
  for(const link of document.querySelectorAll('[data-operator-entry]'))link.href='./operator.html?model='+year+'&v=215';
  const selector=$('versionSelect');
  const editions=variants[year];
  selector.replaceChildren(...editions.map(item=>new Option(item.id===currentVersion(year)?'Актуальная · '+item.code:item.label,item.id)));
  selector.value=version;selector.disabled=!viewer;
  $('editionCode').textContent=def.code;
  $('versionNote').textContent=mode==='photo'?'Фотосверка привязана к базовой '+machines[year].code+'. Выберите любую другую версию в списке — автоматически откроется режим управления.':def.revision.description;
  if(mode!=='photo'&&version===currentVersion(year)){
    const link=document.createElement('a');
    link.href='./1987.html?view=compare&model='+year;
    link.textContent='Сравнить с фотографиями';
    $('versionNote').append(' ',link);
  }
  if(year===1986 && mode!=='photo' && ['plate-edges','heel-trial','photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(version)){
    const note=$('versionNote'), link=document.createElement('a');
    note.append(version==='archive-audit'?' Ползунок подъёма открывает отдельную учебную кинематическую схему с подвижным приводом. ':version!=='heel-trial'?' При подъёме пояса стрелы пересекают стойку. ':' ');
    link.href='./variants-audit.html#boom-lift';link.textContent='Что видно на архивных снимках';note.append(link);
    if(version!=='heel-trial'){
      const trial=document.createElement('a');trial.href=version==='archive-audit'?'./?model=1986&version=boom-demo#modelView':'./?model=1986&version=heel-trial';
      trial.textContent=version==='archive-audit'?'Открыть подвижную стрелу':'Проверить зазор в v21-exp';note.append(' · ',trial);
    }
  }
  if(mode!=='photo' && ['plate-edges','heel-trial'].includes(version)){
    const current=document.createElement('a');
    current.href='./?model='+year+'&version=photo-details';
    current.textContent=year===1986?'Открыть v22 и три архивные позы':'Открыть v34 и зимний вид';
    $('versionNote').append(' · ',current);
  }
  if(mode!=='photo' && (version==='baseline' || def.revision.rating || version==='lift-surfaces-snow')){
    const link=document.createElement('a');
    if(version==='baseline'){
      const latest=getVariant(year,currentVersion(year));
      link.href='./?model='+year+'&version='+latest.id+'#modelView';
      link.textContent='Открыть актуальную '+latest.code;
    }else{
      link.href='./variants-audit.html#'+(['joint-marks','archive-audit','outer-hardware'].includes(version)?version:'lift-surfaces');
      const rating=def.revision.rating;
      link.textContent=rating
        ? 'Сходство '+(rating.sum/rating.scored).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+'/100 · оценено '+rating.scored+' из '+rating.total
        : 'Сверка по зимнему кадру';
    }
    $('versionNote').append(' ',link);
  }
  const frameChoices=$('archivePoseChoices');
  frameChoices.replaceChildren();
  if(mode==='photo'&&viewer){
    frameChoices.hidden=false;
    const button=document.createElement('button');button.type='button';button.className='text-btn';
    button.textContent='Управлять '+def.code;button.onclick=()=>setMode('drive',{restoreVersion:false});
    frameChoices.append(button);
  }else{
  frameChoices.hidden=mode!=='drive'||!viewer||!['plate-edges','heel-trial','yoke-trial','photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(version);
  if(!frameChoices.hidden){
    const frames=year===1986
      ? [['1986-fig6','Рис. 6 · над кожухом'],['1986-fig9','Рис. 9 · стрела поднята']]
      : [['1987-before-dispatch','СКТБ № 2 · перед отправкой'],['1987-snow-side','СКТБ № 4 · на снегу']];
    if(year===1986 && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(version))frames.push(['M02','Рис. 3 · поднят ковш с грунтом']);
    for(const [key,label] of frames){
      const button=document.createElement('button');
      button.type='button';button.className='text-btn';button.textContent=label;
      button.onclick=()=>{
        if(year===1987 && ['photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(version))
          selectVersion(pairedPhotoRevision(version, key === '1987-snow-side'));
        applyPhoto(key==='M02'?loadedScoop1986:registrations[key]);
        tell('Поза и направление камеры по снимку. Углы модели приблизительны.');
      };
      frameChoices.append(button);
    }
  }
  }
  const info=$('versionNote').closest('details');
  if(info&&info.dataset.edition!==def.code){
    info.dataset.edition=def.code;
    info.open=mode==='photo'||version!==currentVersion(year);
  }
  $('versionRow').hidden=false;$('versionRow').dataset.experimental=String(version!=='baseline');
}
let snowReturnEdition='lift-surfaces';
function pairedPhotoRevision(current, snow) {
  if(current==='lift-surfaces-snow' && !snow)return snowReturnEdition;
  if(['joint-marks','archive-audit','outer-hardware'].includes(current))return snow?'lift-surfaces-snow':current;
  const pair = [['lift-surfaces','lift-surfaces-snow'],['support-frames','supports-snow'],['outer-faces','faces-snow'],['folds-frame','frame-snow'],['photo-details','snow-details']].find(versions => versions.includes(current));
  return pair[Number(snow)];
}
let headlightsOn=false;
function syncHeadlightControl(){
  const button=$('labHeadlights');
  button.disabled=!model||!exhibitHeadlights(model.root)?.lamps.length;
  button.setAttribute('aria-pressed',String(headlightsOn));
  const text=button.querySelector('span');
  text.textContent=headlightsOn?'Фары включены':'Включить фары';
  const note=$('labHeadlightNote');
  if(!viewer){note.textContent='Для включения нужен 3D-просмотр.';return;}
  note.textContent=viewer.mode==='cpu'?'Без WebGL видна только подсветка стёкол.':'Дальность света условная.';
  viewer.headlights(headlightsOn);
}
$('labHeadlights').onclick=()=>{headlightsOn=!headlightsOn;syncHeadlightControl();};
function setYear(next,{revision}={}) {
  clearHighlight();
  stopDemo();clearTimeout(auditTimer);
  const wasExploded=explosion?.active;
  explosion?.restore();
  isolation?.restore();isolated=false;
  if(wasExploded)refitInspection();
  if(def)saved.set(year,{pose:{...pose},tool,partId,photoIndex,marks,version,cycle:cycle?.id,
    camera:mode==='photo'||viewer?.xr?.active?saved.get(year)?.camera:viewer?.capture()});
  year=next;joint=0;ready=false;
  const prev=saved.get(year);
  version=getVariant(year,revision??prev?.version??currentVersion(year)).id;def=modelDefinition(year,version);
  pose=photographedBoomPose(year,version,{...(prev?.pose||def.initial)});tool=prev?.tool||'gripper';
  partId=prev?.partId||inspections[year][0].id;photoIndex=prev?.photoIndex??0;marks=prev?.marks??false;
  const poster=modelPoster(year,def.code);
  $('poster').src=poster.src;$('poster').alt='Обзорный кадр '+def.title+' · '+poster.code;
  $('poster').hidden=!!viewer?.xr?.active;
  $('modelTitle').textContent=def.title;labelView(false);
  all('[data-year]').forEach(b=>press(b,Number(b.dataset.year)===year));
  for(const note of all('[data-motion-scope]'))note.hidden=(note.dataset.motionScope==='swept')!==(hasMotionGuard(version));
  $('toolRow').hidden=year!==1987;$('poseScope').hidden=false;$('poseScope1986').hidden=year!==1986;$('poseScope1987').hidden=year!==1987;$('poseScope').open=false;$('extra').open=false;$('poseNotice').hidden=true;$('inspectContact').hidden=true;$('contactExample').disabled=!viewer;tell('');
  const key=year+':'+version;
  if(viewer){
    if(!cache.has(key)){
      const interactive=def.create(T);
      installExhibitHeadlights(T,interactive,year,version);
      cache.set(key,interactive);
    }
    model=cache.get(key);
  }
  else model=null;
  isolation=model?createIsolation(model.root):null;
  makeJoints();makeCycles(prev?.cycle);showVersion();if(year===1987)setTool(tool);
  if(model){def.pose(model,pose);viewer.select(model,def)}
  syncHeadlightControl();
  explosion=model?createExplosion(model,inspections[year],def):null;syncExplosionUI();
  return prev?.camera;
}
function selectVersion(revision) {
  if(!viewer||!variants[year].some(item=>item.id===revision))return;
  // A deliberate model choice leaves registered-photo mode; do not silently
  // replace it with the baseline or the version saved before photo mode.
  if(mode==='photo')setMode('drive',{restoreVersion:false});
  if(revision===version)return;
  if(revision==='lift-surfaces-snow')snowReturnEdition=['joint-marks','archive-audit','outer-hardware'].includes(version)?version:'lift-surfaces';
  const wasIsolated=isolated;
  const amount=explosion?.amount||0,explodedCamera=amount?viewer?.capture():null;
  const previousBoom=pose.boom;
  const camera=setYear(year,{revision});
  setMode(mode,{match:false});
  if(amount)setExplosion(amount,{fit:false,announce:false});
  if(wasIsolated&&mode==='parts')toggleIsolation(true);
  const retained=explodedCamera||camera;
  if(retained&&viewer)viewer.frame(retained.view,{...retained,node:mode==='parts'&&retained.detail?part().anchor(model):null});
  const poseNotice=year===1986 && previousBoom!==pose.boom ? 'Стрела в положении по снимку ('+pose.boom+'°). Ракурс сохранён.' : 'Поза и ракурс сохранены.';
  storeView();tell('Открыта '+def.code+'. '+poseNotice+' '+def.revision.description);
}
function selectYear(next) {
  if(next===year)return;
  const goingTo=mode;
  if(goingTo==='photo')setMode('drive');
  const camera=setYear(next);
  setMode(goingTo,{match:goingTo==='photo'&&!viewer?.xr?.active});
  if(camera&&viewer&&mode!=='photo'&&!viewer.xr?.active){
    viewer.frame(camera.view,{...camera,node:mode==='parts'&&camera.detail?part().anchor(model):null});
  }
  storeView();
}
function retainMarkerFocus(button) {
  if(button!==document.activeElement)return;
  [...$('partChoices').children].find(choice=>choice.dataset.part===button.dataset.part)?.focus({preventScroll:true});
}
function markerVisibility() {
  const pins=$('markers');
  const hide=mode!=='parts'||!ready;
  if(hide&&mode==='parts'&&pins.contains(document.activeElement))retainMarkerFocus(document.activeElement);
  pins.hidden=hide;
}
function markers() {
  const pins=$('markers');markerVisibility();
  if(pins.hidden)return;
  for(const button of pins.children) {
    if(isolated&&button.dataset.part!==partId){button.hidden=true;continue;}
    const info=inspections[year].find(p=>p.id===button.dataset.part);
    const xy=info && viewer.project(info.anchor(model));
    if(!xy)retainMarkerFocus(button);
    button.hidden=!xy;
    if(xy){button.style.left=xy[0]+'%';button.style.top=xy[1]+'%'}
  }
}
// Do not change materials shared with other assemblies, XR or GLB exports.
const paintBackup=new Map(),accentCache=new WeakMap();
let useAccent=true;
function clearHighlight(){
  for(const [mesh,material] of paintBackup)mesh.material=material;
  paintBackup.clear();
}
function highlightPart(){
  clearHighlight();
  if(!model||!viewer||mode!=='parts'||!useAccent||isolated||viewer.xr?.active)return;
  const nodes=part().selection(model);
  for(const node of Array.isArray(nodes)?nodes:[nodes])node?.traverseVisible(mesh=>{
    const original=mesh.material;
    if(!mesh.isMesh||!original?.color||paintBackup.has(mesh))return;
    if(!accentCache.has(original)){
      const tint=original.clone();
      tint.color.lerp(new T.Color(0xfaa327),.82);
      tint.emissive?.setHex(0x291000);
      accentCache.set(original,tint);
    }
    paintBackup.set(mesh,original);mesh.material=accentCache.get(original);
  });
}
function toggleIsolation(on=!isolated) {
  if(!model||!isolation||mode!=='parts')return;
  if(on) isolated=isolation.apply(part().selection(model));
  else {isolation.restore();isolated=false;}
  const button=$('isolatePart');
  if(button){press(button,isolated);button.textContent=isolated?'Показать всю машину':'Только этот узел';}
  highlightPart();$('accentPart').disabled=isolated;
  viewer.frame(part().view);markers();storeView();
  tell(isolated?(explosion?.active?'Показан выбранный узел в разнесённом виде.':'Показан выбранный узел. Его положение и связи с моделью сохранены.'):'Показана вся машина.');
}
function showPart(id) {
  const item=inspections[year].find(p=>p.id===id);
  if(!item)return;
  const hadDetail=viewer?.capture().detail;
  partId=id;
  if(isolated)isolated=isolation.apply(item.selection(model));
  for(const b of all('[data-part]'))press(b,b.dataset.part===id);
  $('partDetail').innerHTML='<h4>'+h(item.title)+'</h4><p>'+h(item.description)+'</p><p class="evidence-note">'+h(item.confidence)+'</p>'+
    '<div class="part-actions"><button id="closeup" class="secondary"'+(viewer?'':' disabled')+'>'+icon('focus')+'Крупный план</button>'+
    '<button id="isolatePart" class="secondary" aria-pressed="'+isolated+'"'+(viewer?'':' disabled')+'>'+(isolated?'Показать всю машину':'Только этот узел')+'</button>'+
    '<a href="'+h(item.source)+'" target="_blank" rel="noopener">Источник ↗</a></div>'+
    (item.joint&&canUse(item.joint)?'<button class="text-btn move-part" id="movePart">'+icon('sliders')+'Управлять узлом</button>':'');
  // Changing camera is not a change of part. Keep the focused button in place.
  $('closeup').onclick=()=>{
    if(!viewer)return;
    viewer.frame(item.view,{node:item.anchor(model)});
    markers();storeView();
  };
  $('isolatePart').onclick=()=>toggleIsolation();
  if($('movePart'))$('movePart').onclick=()=>{setMode('drive');focusJoint(item.joint,{reveal:true})};
  highlightPart();viewer?.draw();
  const items=inspections[year];
  $('partPosition').textContent=(items.indexOf(item)+1)+' / '+items.length+' · '+item.title;
  if(isolated)viewer.frame(item.view);else if(hadDetail) viewer.frame(item.view,{node:item.anchor(model)});
  markers();storeView();
}
const carousel=document.createElement('div');
carousel.className='part-strip';carousel.hidden=true;
carousel.innerHTML='<button type="button" aria-label="Предыдущий узел">‹</button>'+
  '<span id="partPosition" aria-live="polite"></span>'+
  '<button type="button" aria-label="Следующий узел">›</button>'+
  '<button type="button" id="accentPart" aria-pressed="true" title="Подсветить выбранный узел в сборке">Подсветка</button>';
$('stage').after(carousel);
function partsPanel() {
  carousel.hidden=!viewer;
  const [back,next,accent]=carousel.querySelectorAll('button');
  const step=dir=>{
    const list=inspections[year];
    showPart(list[(list.indexOf(part())+dir+list.length)%list.length].id);
  };
  back.onclick=()=>step(-1);next.onclick=()=>step(1);
  accent.disabled=isolated;
  accent.onclick=()=>{
    useAccent=!useAccent;press(accent,useAccent);highlightPart();viewer.draw();
  };
  const choices=$('partChoices'),pins=$('markers'),items=inspections[year];
  choices.replaceChildren();pins.replaceChildren();
  items.forEach((item,i)=>{
    const choice=document.createElement('button');
    choice.dataset.part=item.id;choice.innerHTML='<span>'+String(i+1).padStart(2,'0')+'</span>'+h(item.title);
    choice.onclick=()=>showPart(item.id);choices.append(choice);
    const pin=document.createElement('button');pin.dataset.part=item.id;pin.className='pin';
    pin.textContent=i+1;pin.setAttribute('aria-label',item.title+' на модели');pin.title=item.title;
    pin.onclick=()=>showPart(item.id);pins.append(pin);
  });
  showPart(partId);
}
function applyPhoto(reg=registrations[photoKey(photo())]) {
  if(!reg||!model)return;
  markManualPose();if(year===1987)setTool(reg.tool);
  pose={...def.initial,...reg.pose};apply();
  viewer.frame(reg.direction?null:reg.view,{direction:reg.direction,up:reg.up});
  storeView();
}
// All measurements refer to named pairs in the registered still, not to
// the orbit camera. Unpaired outlines remain available without a score.
function photoInspection(){
  const select=$('photoSelect'), step=document.createElement('div');
  step.className='photo-step';
  step.innerHTML='<button type="button" aria-label="Предыдущий снимок">‹</button>'+
    '<button type="button" aria-label="Следующий снимок">›</button>';
  select.before(step);step.firstChild.after(select);
  step.querySelectorAll('button').forEach((button,index)=>{
    button.onclick=()=>{
      const count=select.options.length;
      select.selectedIndex=(select.selectedIndex+(index?1:-1)+count)%count;
      select.dispatchEvent(new Event('change'));
      document.querySelectorAll('.photo-step button')[index].focus({preventScroll:true});
    };
  });
  const overlay=registrations[photoKey(photo())]?.overlay;
  if(!overlay)return;
  const diffs=landmarkDifferences(overlay).sort((a,b)=>b.pixels-a.pixels);
  const lens=document.createElement('details');lens.className='photo-lens';
  if(!diffs.length){
    lens.innerHTML='<summary>Что можно сравнить</summary><p>Разметка содержит контур и отдельные точки без парной проекции. Для них расстояние не вычисляется.</p>';
    $('overlayToggle').closest('label').after(lens);return;
  }
  lens.innerHTML='<summary>Расхождения по точкам · '+diffs.length+'</summary>'+
    '<label for="landmarkPoint">Ориентир на снимке</label><select id="landmarkPoint">'+
    diffs.map((d,i)=>'<option value="'+i+'">'+h(d.label)+'</option>').join('')+
    '</select><div class="detail-loupe"></div><strong role="status"></strong>'+
    '<p>Жёлтый круг — точка на фото. Голубой крест — проекция '+h(def.code)+' в зафиксированной позе. Доля от ширины кадра относится к этой паре точек.</p>';
  $('overlayToggle').closest('label').after(lens);
  const picker=lens.querySelector('select'),readout=lens.querySelector('strong');
  function markPoint(){
    const d=diffs[picker.selectedIndex],pair=overlay.points.filter(p=>p.label===d.label);
    const a=pair.find(p=>p.kind==='photo'),b=pair.find(p=>p.kind==='model');
    const {width:w,height:t}=overlay;
    const span=Math.max(Math.min(w,t)*.32,d.pixels*2.7),high=.6*span;
    const x=T.MathUtils.clamp((a.x+b.x-span)/2,0,w-span),y=T.MathUtils.clamp((a.y+b.y-high)/2,0,t-high);
    const radius=span*.03,stroke=span*.009;
    const format=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2});
    const svg='<svg role="img" aria-label="Фрагмент снимка и проекции. '+h(d.label)+'" viewBox="'+[x,y,span,high].join(' ')+'">'+
      '<image href="'+h(photo().file)+'" width="'+w+'" height="'+t+'" preserveAspectRatio="none"/>'+
      '<g fill="none" stroke-width="'+stroke+'">'+
      '<path stroke="white" stroke-dasharray="'+(2*stroke)+'" d="M'+a.x+' '+a.y+' L'+b.x+' '+b.y+'"/>'+
      '<circle stroke="#ffce39" cx="'+a.x+'" cy="'+a.y+'" r="'+radius+'"/>'+
      '<path stroke="#38e6ff" d="M'+(b.x-radius)+' '+b.y+'h'+2*radius+' M'+b.x+' '+(b.y-radius)+'v'+2*radius+'"/></g></svg>';
    lens.querySelector('.detail-loupe').innerHTML=svg;
    readout.textContent=format(d.pixels)+' пикс. · '+format(d.percentWidth)+' % ширины';
  }
  picker.onchange=markPoint;
  lens.ontoggle=()=>{if(lens.open)markPoint()};
}
function photoPanel() {
  archive.renderComparison({year,index:photoIndex,marks,live:!!viewer,
    select:index=>{photoIndex=index;applyPhoto();photoPanel();$('photoSelect').focus({preventScroll:true});storeView()},
    toggle:enabled=>{marks=enabled;photoPanel();$('overlayToggle').focus({preventScroll:true});storeView()},
    restore:()=>{applyPhoto();tell('Положение механизмов и ракурс восстановлены по выбранному снимку.')}
  });
  photoInspection();
}
function openPhotoOverlay(state) {
  if(!viewer||!model||mode!=='photo'||viewer.xr?.active)return;
  stopDemo();photoOverlay=normalizePhotoOverlay(state);
  const opened=showPhotoOverlay({key:photoKey(photo()),photo:photo(),initial:photoOverlay,openModal,onModalCleanup,
    onChange(next){photoOverlay=next;storeView()},getLink:()=>link(canonical,false),
    closed(){photoOverlay=null;storeView()}
  });
  if(!opened){photoOverlay=null;tell('Для этого снимка сохранено только локальное совмещение рабочего органа. Камера всей машины не установлена.');}
  storeView();
}
function setMode(next,{match=next==='photo',restoreVersion=true}={}) {
  const previous=mode;
  if(next!=='parts'){
    carousel.hidden=true;
    if(paintBackup.size){clearHighlight();viewer?.draw()}
  }
  const wasExploded=next!=='parts'&&explosion?.active;
  if(wasExploded)explosion.restore();
  if(wasExploded)refitInspection();
  if(previous!=='photo'&&next==='photo'&&viewer&&!viewer.xr?.active){
    const camera=viewer.capture();
    saved.set(year,{...saved.get(year),camera});
    if(!initialising)beforeRegistration.set(year,{pose:{...pose},tool,camera,cycle:cycle?.id});
  }
  if(previous!=='photo'&&next==='photo')beforePhoto.set(year,version);
  const restoredBaseline=next==='photo'&&version!=='baseline';
  if(restoredBaseline){beforePhoto.set(year,version);setYear(year,{revision:'baseline'});}
  if(previous==='photo'&&next!=='photo'&&version==='baseline'){
    const revision=restoreVersion?(beforePhoto.get(year)??'baseline'):'baseline';
    beforePhoto.delete(year);
    if(revision!=='baseline')setYear(year,{revision});
    const prior=beforeRegistration.get(year);beforeRegistration.delete(year);
    if(restoreVersion&&prior&&viewer){
      pose=prior.pose;setTool(prior.tool);makeCycles(prior.cycle);
      apply();
      if(!prior.camera.detail)viewer.frame(prior.camera.view,prior.camera);else viewer.frame('iso');
    }
  }
  mode=next;$('workbench').dataset.mode=mode;stopDemo();tell('');showVersion();
  if(next!=='parts'&&isolated){isolation.restore();isolated=false;viewer?.frame('iso');}
  if(previous==='parts'&&next!=='parts'&&viewer?.capture().detail)viewer.frame('iso');
  syncExplosionUI();
  for(const b of all('.mode-tabs [role=tab][data-mode]')){
    const on=b.dataset.mode===mode;
    b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;$('panel-'+b.dataset.mode).hidden=!on;
  }
  markerVisibility();
  if(mode==='parts')partsPanel();
  if(mode==='photo'){if(match)applyPhoto();photoPanel()}
  if(mode==='drive')inspectPose();
  if(restoredBaseline)tell('Для фотосверки открыта базовая '+def.code+'. Исследовательская поза снимка относится к этой версии.');
  storeView();
}
function compareFromGallery(y,i,marked) {
  if(y!==year){
    if(mode==='photo')setMode('drive');
    setYear(y);
  }
  photoIndex=i;marks=marked;setMode('photo');$('workbench').scrollIntoView({block:'start'});
  $('tab-photo').focus({preventScroll:true});
}
function focusJoint(key,{reveal=false}={}) {
  const i=def.joints.findIndex(([k])=>k===key);if(i<0||!canUse(key))return;
  const input=$('j-'+key);if(!input||input.disabled)return;
  joint=i;if($('extra').contains(input))$('extra').open=true;
  input.focus({preventScroll:true});
  if(reveal) input.closest('.joint')?.scrollIntoView({block:'nearest',behavior:'instant'});
}
const getState=()=>{
  const [key,name]=def.joints[joint];
  return {root:model?.root,name:def.title,year,ground:model?.groundY??def.ground,jointName:key==='boom'&&['archive-audit','boom-demo','v30','v31'].includes(version)?'Подъём стрелы · учебный':name,
    value:Math.round(pose[key]*10)/10+unit(key)+(stoppedJoint?.key===key?(stoppedJoint.reason==='плоскость опоры'?' · опора':' · контакт'):''),toolName:$('tool').selectedOptions[0]?.textContent||''};
};
const callbacks={
  get:getState,switchModel:()=>selectYear(year===1986?1987:1986),
  nextJoint(){do{joint=(joint+1)%def.joints.length}while(!canUse(def.joints[joint][0]))},
  change(dir){const [key,,min,max]=def.joints[joint];if(canUse(key))moveJoint(key,T.MathUtils.clamp(Math.round(pose[key]+dir*Math.max(1,(max-min)/12)),min,max))},
  nextTool(){chooseTool(workTools[(workTools.indexOf(tool)+1)%workTools.length])},
  reset,ended(){if(mode==='parts'){highlightPart();viewer?.draw()}if(mode==='photo')photoPanel();tell('Просмотр в VR завершён.');storeView()},
  viewChanged(view){all('[data-view]').forEach(b=>press(b,b.dataset.view===view));storeView()},
  picked(key) {
    const map={body:'body',mast:'mast',turret:'turret',yaw:year===1986?'mast':'turret',boom:'boom',arm:'arm',grab:'grab',claw:'tool',tool:'tool',wrist:'tool',loader:'loader',bucket:'loader',tip:'loader',camera:'camera',track:'track'};
    if(mode==='drive'&&def.joints.some(([k])=>k===key)&&canUse(key)){
      focusJoint(key);tell('Выбран механизм «'+def.joints[joint][1]+'».');return;
    }
    if(map[key]){partId=map[key];setMode('parts')}
  },
  contextLost(){
    ready=false;stopDemo();markerVisibility();
    $('poster').hidden=false;labelView(false);
    $('graphicsStatus').textContent='3D временно недоступно. Пока можно смотреть обзорный вид, узлы и фотоархив.';
  },
  drawn(){
    if(!ready){
      $('poster').hidden=true;labelView(true);ready=true;
      if($('graphicsStatus').textContent.startsWith('3D временно')){
        $('graphicsStatus').textContent='3D снова доступно.';
      }
    }
    if(mode==='parts')markers();
  }
};
try {viewer=createViewer($('surface'),callbacks,{overviewFill:1.63})} catch(e) {console.error('Просмотрщик',e)}
setYear(year,{revision:resolveSceneVersion(params,year)});
const initial=readScene(params,def,evidence[year].photos,inspections[year]);
partId=initial.part;photoIndex=initial.photo;marks=initial.marks;
if(!registrations[photoKey(photo())]&&initial.mode==='photo')photoIndex=0;
setMode(initial.mode);
const requestedCycle=!initial.dual&&!initial.contact&&viewer&&initial.cycle&&
  cyclesFor(year,year===1987?initial.tool:'gripper',['v43','v44'].includes(version)?'archive-audit':version).some(item=>item.id===initial.cycle);
if(initial.pose||requestedCycle)setTool(initial.tool);
else if(year===1987&&initial.mode==='drive'&&params.has('tool'))chooseTool(initial.tool);
if(requestedCycle){
  makeCycles(initial.cycle);
  if(!initial.pose){$('cycleControls').open=true;seekCycle(0);}
}
if(initial.pose){pose={...initial.pose};apply()}
if(initial.explosion)setExplosion(initial.explosion,{fit:!initial.camera,announce:false});
if(initial.isolated)toggleIsolation(true);
if(initial.camera && viewer){
  const c=initial.camera;viewer.frame(c.view,{...c,node:c.detail?part().anchor(model):null});
}
initialising=false;
labelView(ready);
if(!viewer){
  $('hint').textContent='Доступны обзорные виды, описания узлов и фотоархив.';
  for(const b of [...all('[data-view]'),$('demo'),$('reset'),$('in'),$('out'),$('fit'),$('tool')])b.disabled=true;
} else {
  $('keyboardHelp').hidden=false;
  if(matchMedia('(pointer:coarse)').matches) $('hint').textContent='Один палец — вращение, два — масштаб';
}

all('[data-year]').forEach(b=>b.onclick=()=>selectYear(+b.dataset.year));
all('.mode-tabs [role=tab][data-mode]').forEach((b,i,buttons)=>{
  b.onclick=()=>{if(mode!==b.dataset.mode)setMode(b.dataset.mode)};
  b.onkeydown=e=>{
    if(e.target!==b||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey) return;
    const destination={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key];
    if(destination===undefined)return;e.preventDefault();buttons[destination].focus();buttons[destination].click();
  };
});
all('[data-view]').forEach(b=>b.onclick=()=>viewer?.frame(b.dataset.view));
$('in').onclick=()=>{viewer?.zoom(1.22);storeView()};$('out').onclick=()=>{viewer?.zoom(1/1.22);storeView()};
$('surface').addEventListener('wheel',storeView,{passive:true});
$('surface').addEventListener('pointerup',storeView);
$('surface').addEventListener('keydown',storeView);
$('fit').onclick=()=>viewer?.frame('iso');$('demo').onclick=demo;$('reset').onclick=reset;
$('inspectContact').onclick=inspectContact;$('contactExample').onclick=openContactExample;
$('tool').onchange=e=>chooseTool(e.target.value);
$('versionSelect').onchange=e=>selectVersion(e.target.value);
$('cycleProgress').oninput=e=>seekCycle(Number(e.target.value)/1000);
$('cycleSpeed').onchange=()=>{if(demoId){stopDemo();demo()}};
$('cycleFit').onclick=()=>{fitCycle();storeView()};
$('explodeButton').onclick=()=>setExplosion(explosion?.active?0:65);
$('explosionRange').oninput=e=>setExplosion(Number(e.target.value),{announce:false});
let exporting=false;
const exportButton=$('exportModel');
function exportStatus(message){
  tell(message);
  $('fileStatus').textContent=message;
}
exportButton.hidden=!viewer;
exportButton.onclick=async()=>{
  if(!model||exporting||viewer.xr?.active)return;
  // Native disabled drops keyboard focus during the asynchronous export.
  // The guard above blocks repeats while aria-disabled keeps focus intact.
  stopDemo();exporting=true;exportButton.setAttribute('aria-disabled','true');
  const metadata={year,code:def.code,version,tool,exhibitLight:headlightsOn,pose:{...pose},isolated,part:isolated?partId:null,explosion:explosion?.amount||0,sceneURL:link()};
  exportStatus('Готовится GLB: '+def.title+' · '+def.code+(isolated?' · выбранный узел':'')+'…');
  try {
    let snapshot;
    clearHighlight();
    try {snapshot=exportSnapshot(model.root,metadata)}
    finally {highlightPart()}
    if(year===1987&&version==='v44'&&model.root.userData.metersPerUnit){
      snapshot.children[0].scale.multiplyScalar(model.root.userData.metersPerUnit);
      snapshot.userData.reconstruction.coordinateUnits='Estimated metres from P015. Posture on source card unknown.';
    }
    const data=await encodeSnapshot(snapshot);
    const blob=new Blob([data],{type:'model/gltf-binary'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download='Mobot-'+metadata.year+'-'+metadata.code+(metadata.explosion?'-exploded':'')+(metadata.isolated?'-'+metadata.part:'')+'.glb';
    document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    exportStatus('Скачан GLB · '+metadata.year+' · '+metadata.code+(metadata.explosion?'. Сохранён разнесённый вид; расстояния схемы условны.':'. Сохранены видимые узлы и текущая поза. Масштаб условный.'));
  } catch(error) {console.error('Экспорт GLB',error);exportStatus('GLB не удалось подготовить. Повторите скачивание.');}
  finally {exporting=false;exportButton.removeAttribute('aria-disabled');}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&demoId){stopDemo();storeView()}});
function openPassport(requestedYear=year) {
  const data=evidence[requestedYear],definition=machines[requestedYear];
  const trialNote=requestedYear===year&&version!=='baseline'?'<p class="evidence-note">На экране опытная '+h(def.code)+'. '+h(def.revision.description)+' Ниже приведён паспорт базовой '+definition.code+'.</p>':'';
  openModal('ПАСПОРТ РЕКОНСТРУКЦИИ  /  '+requestedYear+' · '+definition.code,'<h2>'+h(definition.title)+'</h2>'+trialNote+'<dl class="facts">'+
    data.facts.map(f=>'<div><dt>'+h(f.label)+'</dt><dd>'+h(f.value)+'</dd></div>').join('')+'</dl><h3>Границы реконструкции</h3><p>'+h(data.note)+'</p>'+
    researchPassport(requestedYear)+
    '<div class="source-links"><a href="'+h(data.reference)+'" target="_blank" rel="noopener">Публикация разработчиков</a> <a href="'+definition.original+'" target="_blank" rel="noopener">Инженерная версия '+definition.code+'</a></div>',definition.title);
}
$('passport').hidden=false;
$('passport').onclick=()=>openPassport();
const studyEditions=new Map([
  [CURRENT_EDITION,{button:'compareModels',1986:currentVersion(1986),1987:currentVersion(1987)}],
  ['v30-v43',{button:'compareModels',1986:'v30',1987:'v43'}],
  [true,{button:'compareStudy',1986:'workshop',1987:'workshop'}],
  ['profile',{button:'compareProfile',1986:'profile',1987:'profile'}],
  ['contour',{button:'compareContour',1986:'profile',1987:'cheek-profile'}],
  ['exterior',{button:'compareExterior',1986:'exterior',1987:'exterior'}],
  ['boom-lift',{button:'compareHeel',1986:'heel-trial',1987:'plate-edges'}],
  ['archive-audit',{button:'compareArchive',1986:'archive-audit',1987:'archive-audit'}],
  ['joint-marks',{button:'compareJoints',1986:'joint-marks',1987:'joint-marks'}],
  ['outer-hardware',{button:'compareHardware',1986:'outer-hardware',1987:'outer-hardware'}],
  ['lift-surfaces',{button:'compareLiftSurfaces',1986:'lift-surfaces',1987:'lift-surfaces'}],
  ['support-frames',{button:'compareSupports',1986:'support-frames',1987:'support-frames'}],
  ['outer-faces',{button:'compareFaces',1986:'outer-faces',1987:'outer-faces'}],
  ['folds-frame',{button:'compareFolds',1986:'folds-frame',1987:'folds-frame'}],
  ['photo-details',{button:'comparePhotoDetails',1986:'photo-details',1987:'photo-details'}],
  ['plate-edges',{button:'compareEdges',1986:'plate-edges',1987:'plate-edges'}]
]);
function comparisonStudy(){
  const views=all('#dialog [data-dual-view]'),toggle=document.createElement('button');
  if(!views.length)return;
  toggle.type='button';toggle.className='text-btn';toggle.id='dualSequence';
  views.at(-1).after(toggle);
  let timer=0,position=0;
  function stop(){
    clearTimeout(timer);timer=0;press(toggle,false);toggle.textContent='Автообзор';
  }
  function advance(){
    if(document.hidden||position===views.length){stop();return}
    const view=views[position++];
    if(!view.disabled)view.click();
    toggle.textContent='Стоп · '+position+' / '+views.length;
    timer=setTimeout(advance,4200);
  }
  stop();
  toggle.onclick=()=>{
    if(timer){stop();return}
    position=0;press(toggle,true);advance();
  };
  const cancel=e=>{if(timer&&!toggle.contains(e.target))stop()};
  const dialog=$('dialog');
  dialog.addEventListener('pointerdown',cancel,true);
  dialog.addEventListener('keydown',cancel,true);
  dialog.addEventListener('wheel',cancel,{passive:true,capture:true});
  onModalCleanup(()=>{
    stop();
    dialog.removeEventListener('pointerdown',cancel,true);
    dialog.removeEventListener('keydown',cancel,true);
    dialog.removeEventListener('wheel',cancel,true);
  });
  const report=document.createElement('details');
  report.className='dual-data';
  const years=[1986,1987];
  const pairs=[['Масса','Масса','Масса'],['Скорость','Скорость перемещения','Скорость перемещения'],
    ['Манипулятор','Грузоподъёмность манипулятора','Грузоподъёмность схвата'],
    ['Кабель','Кабель на борту и вставка','Рабочая длина кабеля'],
    ['Управление','Наблюдение и управление','Привод и управление']];
  const specs=(y,key)=>{
    const data=specifications[y],row=data.rows.find(r=>r[0]===key);
    if(!row)return 'Нет данных';
    const [,value,index]=row,[source,url]=data.sources[index];
    return '<a target="_blank" rel="noopener" title="'+h(source)+'" href="'+h(url)+'">'+h(value)+' ↗</a>';
  };
  report.innerHTML='<summary>Характеристики обеих машин</summary>'+
    '<table><thead><tr><th>Параметр</th><th>Ч-ХВ · 1986</th><th>Ч-ХВ-2 · 1987</th></tr></thead>'+
    '<tbody>'+pairs.map(([label,...keys])=>'<tr><th scope="row">'+label+'</th>'+
      years.map((y,i)=>'<td data-machine="'+y+'">'+specs(y,keys[i])+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
    '<p>Значения ведут к источникам. Для манипулятора Ч-ХВ указана масса груза, для схвата Ч-ХВ-2 — сила при разных положениях. Эти числа нельзя сопоставлять напрямую.</p>';
  dialog.querySelector('.dual-grid').after(report);
}
function compareModels(study=CURRENT_EDITION,cameras=null) {
  const edition=studyEditions.get(study);
  stopDemo();
  const definitions=edition?Object.fromEntries([1986,1987].map(next=>[next,modelDefinition(next,edition[next])])):machines;
  openDual({openModal,onModalCleanup,definitions,study,cameras,getLink:views=>comparisonURL(canonical,study,views),
    onSnapshot(views){dualCameras=views;storeView();},
    closed(){dual=false;dualStudy=false;dualCameras=null;storeView();},
    select(next,comparisonPose){
      closeModal();setMode('drive');selectYear(next);
      if(edition){
        selectVersion(edition[next]);
        if(next===1987)setTool(study===true?'breaker-loader':'gripper');
        if(comparisonPose){markManualPose();pose={...comparisonPose};apply();}
        storeView();
      }
      if(study==='baseline')selectVersion('baseline');
      $('workbench').scrollIntoView({block:'start'});
      $('tab-drive').focus({preventScroll:true});
    }
  });
  comparisonStudy();
  dual=true;dualStudy=study;dualCameras=cameras;storeView();
}
for(const [pair,edition] of studyEditions){
  if(pair==='v30-v43')continue;
  const anchor=$(edition.button);
  anchor.hidden=false;
  anchor.onclick=event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();compareModels(pair);
  };
}
setupResearch({openModal,openPassport,selectModel:next=>{setMode('drive');selectYear(next);}});
$('about').onclick=()=>openModal('О ПРОЕКТЕ','<h2>Две машины для работ на ЧАЭС</h2><p>В 1986 году в МВТУ им. Н. Э. Баумана создали «Мобот-Ч-ХВ» для расчистки кровли. В 1987 году работы продолжили модернизированные комплексы «Мобот-Ч-ХВ-2» со сменным оснащением.</p><p>Технопарк РГСУ объединил исследовательские модели 1986 и 1987 годов. В разделе «Сверка» архивный снимок задаёт позу и ракурс, а разметка связывает модель с видимыми деталями. Углы движения и масштаб сцены условны.</p><p><a href="https://sktbpr.ru/node/23" target="_blank" rel="noopener">История комплексов в архиве СКТБ ПР ↗</a></p>');
if(viewer){
  setupViewLibrary({viewer,stopDemo,getScene:()=>({year,version,url:link(canonical,false),title:$('modelTitle').textContent})});
  for(const id of ['openTour','footerTour']){
    $(id).hidden=false;
    $(id).onclick=()=>{stopDemo();openTour(year)};
  }
}
const presentation=setupPresentation({getLink:()=>link(canonical,false),getState});
let vrSupported=false,busy=false,vrCheck=0;
function showVRAvailability(supported) {
  vrSupported=supported;
  $('vrLabel').textContent=supported?'Войти в VR':'Как открыть в VR';
}
async function checkVR() {
  const check=++vrCheck;
  let supported=false;
  try{supported=!!viewer?.xr&&!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')}catch{}
  if(check===vrCheck)showVRAvailability(supported);
}
checkVR();navigator.xr?.addEventListener('devicechange',checkVR);
$('vr').onclick=async()=>{
  if(busy)return;
  if(!vrSupported){presentation.vrHelp('На этом устройстве не обнаружен доступный режим VR. Обе модели можно изучать на этой странице без шлема.');return}
  stopDemo();if(explosion?.active)setExplosion(0,{announce:false});if(isolated)toggleIsolation(false);
  clearHighlight();busy=true;let session;
  try {
    session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});
    await viewer.xr.start(session);
  } catch(e) {
    if(session)await session.end().catch(()=>{});
    presentation.vrHelp(e.name==='NotAllowedError'?'Для запуска разрешите сеанс VR в браузере шлема.':'Сеанс не начался. Проверьте подключение шлема и повторите запуск.');
  } finally {busy=false;if(!viewer.xr?.active){highlightPart();viewer.draw()}}
};
if('IntersectionObserver' in window) {
  const navigation=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      for(const anchor of document.querySelectorAll('.bar nav a')){
        const active=(anchor.dataset.section||anchor.hash.slice(1))===entry.target.id;
        anchor.classList.toggle('active',active);
        if(active)anchor.setAttribute('aria-current','location');
        else anchor.removeAttribute('aria-current');
      }
    }
  },{rootMargin:'-10% 0px -65% 0px',threshold:0});
  for(const id of ['lab','modes','archive','research'])navigation.observe($(id));
}
setupLabNavigation({reconcileSceneAddress(){
  // In-page history changes the destination, not the live reconstruction.
  // Keep its latest saved parameters when Back reaches an older fragment entry.
  if(location.search===lastSceneSearch)return;
  const url=new URL(location.href);url.search=lastSceneSearch;
  history.replaceState(null,'',url);
}});
if(initial.dual){
  $(studyEditions.get(initial.dualStudy)?.button||'compareModels').focus({preventScroll:true});
  compareModels(initial.dualStudy,initial.dualCameras);
} else if(initial.contact){
  inspectPose();$('inspectContact').focus({preventScroll:true});inspectContact();
} else if(initial.photoOverlay){
  $('openPhotoOverlay')?.focus({preventScroll:true});openPhotoOverlay(initial.photoOverlay);
} else if(viewer&&params.get('tour')==='1'){
  $('openTour').focus({preventScroll:true});
  $('openTour').click();
}
