import * as T from './engine/three.module.min.js';
import {createViewer} from './viewer.js';
import {createOperationScene} from './operations-scene.js';

const $=id=>document.getElementById(id);
const h=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const parameters=new URLSearchParams(location.search);
let year=parameters.get('model')==='1987'?1987:1986,stage=0,progress=0;
let data,scene,viewer,playing=false,animation=0,started=0,lastDraw=0,lastSave=0;
let showingArchive=parameters.get('archive')==='1',labels=parameters.get('labels')!=='0',angle='iso';
let speed=[.5,1,2].includes(+parameters.get('speed'))?+parameters.get('speed'):1;
function duration(){return 6500/speed}
function layout(){
  $('opsStage').classList.toggle('split',showingArchive);
  $('opsLabels').hidden=!labels;
  $('opsLabelsToggle').setAttribute('aria-pressed',String(labels));
  $('opsStillToggle').setAttribute('aria-pressed',String(showingArchive));
  $('opsStill').hidden=!showingArchive;
  $('opsTempo').value=String(speed);
}
const scenes=new Map(),envelopes=new Map(),saved=new Map();
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const references={
  1986:[
    ['archive/1986-transport.webp','Транспортно-посадочный модуль · рис. 8 публикации 2019 года.'],
    ['archive/1986-transport.webp','Внешняя рама транспортного модуля. Точный зацеп на этом кадре не виден.'],
    ['archive/1986-transport.webp','Архивный вид модуля. Движения ковша пояснены Александром Батановым отдельно.'],
    ['archive/1986-transport.webp','Транспортно-посадочный модуль, применявшийся при доставке вертолётом.'],
    ['archive/1986-operator.webp','Архивный пост оператора · рис. 7 публикации 2019 года.'],
    ['1986-fig9.webp','Ч-ХВ с грейфером и фронтальным ковшом · рис. 9 публикации 2019 года.']
  ],
  1987:[
    ['archive/1987-demonstration.webp','Архивная демонстрация модернизированной машины.'],
    ['1987-before-dispatch.webp','Архивный вид Ч-ХВ-2. Устройство стыковки этим кадром не устанавливается.'],
    ['1987-snow-side.webp','Ч-ХВ-2 на заснеженной площадке: вид сбоку.'],
    ['1987-snow-side.webp','Архивный вид машины. Условные точки в 3D обозначают места замеров без значений дозы.'],
    ['1987-front.webp','Двупалый схват модернизированной машины.'],
    ['archive/1987-pair.webp','Две машины Ч-ХВ-2: архивный кадр, без реконструкции планировки кровли.']
  ]
};
function qualification() {
  if(year===1986&&stage===2)return 'Крюк и зацеп обозначены схематически. Их точная форма и контакт с кромкой ещё не восстановлены.';
  if(year===1987&&stage===1)return 'Жёлтый знак обозначает функцию стыковки. Конструкция замка и схема строповки не моделируются.';
  if((year===1986&&stage===4)||(year===1987&&stage===3))return 'Метка показывает место замера на кровле. Крепление датчика, опущенное рабочее звено и точная высота датчика ещё не восстановлены; значения дозы не задаются.';
  if(year===1986&&stage===5)return 'Фигуры обозначают участников ручной расчистки. Их положение относительно робота и планировка участка условны.';
  return 'Положение окружения, расстояния и темп движения заданы для объяснения операции.';
}
function route(){return data.routes[String(year)];}
function status(text){$('opsStatus').textContent=text;}
function url(base=location.href) {
  const result=new URL(base);result.search='';if(result.hash!=='#chronology')result.hash='';
  result.searchParams.set('model',year);result.searchParams.set('step',route().stages[stage].id);
  if(showingArchive)result.searchParams.set('archive',1);
  if(!labels)result.searchParams.set('labels',0);
  if(speed!==1)result.searchParams.set('speed',speed);
  result.searchParams.set('v','215');
  if(progress)result.searchParams.set('p',Math.round(progress*1000));
  return result.href;
}
function saveURL(){if(data)history.replaceState(null,'',url());}
function updateLabels() {
  if(!scene||!viewer)return;
  for(const button of $('opsLabels').children) {
    const anchor=scene.anchors()[Number(button.dataset.anchor)],point=anchor&&viewer.project(anchor.node);
    button.hidden=!point;
    if(point){button.style.left=Math.max(17,Math.min(83,point[0]))+'%';button.style.top=Math.max(10,Math.min(86,point[1]))+'%';}
  }
}
function makeLabels() {
  $('opsLabels').replaceChildren(...scene.anchors().map((anchor,index)=>{
    const button=document.createElement('button');button.type='button';button.textContent=anchor.label;button.dataset.anchor=index;
    button.title='Рассмотреть: '+anchor.label;
    button.onclick=()=>{pause();viewer?.frame('iso',{node:anchor.node});status(anchor.label+'. Нажмите «Вписать сцену», чтобы вернуться к общему виду.');};
    return button;
  }));
  updateLabels();
}
function envelope() {
  const key=year+':'+stage;
  if(!envelopes.has(key)) {
    const bounds=new T.Box3();
    for(const p of [0,.5,1]) {
      scene.setStage(stage,p);
      scene.root.traverseVisible(node=>{if(node.isMesh)bounds.expandByObject(node,true);});
    }
    scene.setStage(stage,progress);envelopes.set(key,bounds.expandByScalar(.08));
  }
  return envelopes.get(key);
}
function fit(view=angle) {angle=view;viewer?.frame(view,{bounds:envelope()});}
function applyProgress(value,{save=true}={}) {
  progress=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
  scene?.setStage(stage,progress);viewer?.draw();
  $('opsProgress').value=Math.round(progress*1000);$('opsPercent').value=Math.round(progress*100)+'%';
  $('opsProgress').setAttribute('aria-valuetext',Math.round(progress*100)+'% · '+route().stages[stage].title);
  if(save)saveURL();
}
function pause() {
  playing=false;cancelAnimationFrame(animation);animation=0;
  $('opsPlay').setAttribute('aria-pressed','false');$('opsPlay').textContent='Смотреть последовательность';
  saveURL();
}
function makeSteps() {
  $('opsSteps').replaceChildren(...route().stages.map((item,index)=>{
    const li=document.createElement('li'),button=document.createElement('button');button.type='button';
    button.innerHTML='<span>'+String(index+1).padStart(2,'0')+'</span>'+h(item.title);
    button.dataset.step=index;button.onclick=()=>{pause();selectStage(index);};li.append(button);return li;
  }));
}
function selectStage(index,value=0,{announce=true}={}) {
  stage=Math.max(0,Math.min(5,Math.floor(index)));const item=route().stages[stage];
  for(const button of $('opsSteps').querySelectorAll('button')) {
    if(Number(button.dataset.step)===stage)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  }
  $('opsNumber').textContent='ЭТАП '+(stage+1)+' / 6';$('opsCount').textContent='Этап '+(stage+1)+' из 6';
  $('opsTitle').textContent=item.title;$('opsDescription').textContent=item.text;$('opsObservation').textContent=item.observation;
  $('opsSceneTitle').textContent=(year===1986?'Ч-ХВ':'Ч-ХВ-2')+' · '+year;
  $('opsQualification').textContent=qualification();
  $('opsPrevious').disabled=stage===0;$('opsNext').disabled=stage===5;
  const [photo,caption]=references[year][stage];$('opsPhoto').src='./media/'+photo;$('opsPhoto').alt=caption;
  $('opsPhotoLink').href='./media/'+photo;$('opsPhotoLink').target='_blank';$('opsPhotoLink').rel='noopener';
  $('opsPhotoCaption').textContent=caption;
  const still=$('opsStill');
  still.querySelector('img').src=$('opsPhoto').src;
  still.querySelector('img').alt=caption;
  still.querySelector('figcaption').textContent=caption;
  const measure=year===1986?stage===4:stage===3;
  const task=measure?'survey':'clear';
  const base='./1987.html?model='+year+'&v=215&view=desk&task='+task;
  $('opsDrive').href=base;
  $('relatedTask').textContent=measure?'Пройти разведку →':(stage>=4?'Попробовать расчистку →':'Рассмотреть машину в 3D →');
  $('relatedTask').href=measure||stage>=4?base:'./1987.html?model='+year+'&v=215';
  $('opsSources').innerHTML=item.sources.map(id=>{
    const source=data.sources.find(s=>s.id===id),title=source.url?'<a target="_blank" rel="noopener" href="'+h(source.url)+'">'+h(source.title)+'</a>':h(source.title);
    return '<p><strong>'+title+'</strong><br>'+h(source.kind)+(source.date?' · '+h(source.date.split('-').reverse().join('.')):'')+'<br>'+h(source.scope)+'</p>';
  }).join('');
  $('opsStation').href='./operator.html?model='+year;
  $('opsModelLink').href='./?model='+year;
  applyProgress(value,{save:false});makeLabels();fit();saveURL();
  if(announce)status(item.title+'. Этап '+(stage+1)+' из 6.');
}
function selectYear(next,{first=false}={}) {
  if(!first)saved.set(year,{stage,progress});pause();year=next;
  if(!scenes.has(year))scenes.set(year,createOperationScene(year));scene=scenes.get(year);
  $('routeTitle').textContent=route().title;
  $('opsDrive').href='./1987.html?model='+year+'&view=desk&task=clear';
  for(const button of document.querySelectorAll('[data-ops-year]'))button.setAttribute('aria-pressed',String(Number(button.dataset.opsYear)===year));
  makeSteps();
  const previous=saved.get(year);let index=previous?.stage??0,value=previous?.progress??0;
  if(first){index=Math.max(0,route().stages.findIndex(s=>s.id===parameters.get('step')));const p=Number(parameters.get('p'));value=Number.isFinite(p)?Math.max(0,Math.min(1000,p))/1000:0;}
  scene.setStage(index,value);viewer?.select(scene,scene.viewerDefinition);selectStage(index,value,{announce:!first});
}
function play() {
  if(!viewer)return;
  if(playing){pause();saveURL();status('Показ приостановлен.');return;}
  if(stage===5&&progress>=1)selectStage(0);
  else if(progress>=1)selectStage(Math.min(5,stage+1));
  playing=true;started=performance.now()-progress*duration();lastDraw=0;lastSave=0;
  $('opsPlay').setAttribute('aria-pressed','true');$('opsPlay').textContent='Приостановить';
  const tick=now=>{
    if(!playing)return;
    const p=Math.min(1,(now-started)/duration());
    if(now-lastDraw>(viewer.mode==='cpu'?120:40)||p===1){applyProgress(reduced?(p===1?1:0):p,{save:false});lastDraw=now;}
    if(now-lastSave>800){saveURL();lastSave=now;}
    if(p>=1) {
      if(stage===5){pause();saveURL();status('Последовательность завершена. Все шесть этапов доступны отдельно.');return;}
      selectStage(stage+1,0);started=now;
    }
    animation=requestAnimationFrame(tick);
  };
  animation=requestAnimationFrame(tick);
}
async function start() {
  const response=await fetch('./data/operations.json');if(!response.ok)throw Error('Материалы недоступны');data=await response.json();
  try {viewer=createViewer($('opsSurface'),{
    get:()=>({root:scene?.root}),drawn(){updateLabels();},picked(){},
    contextLost(){pause();$('opsFallback').hidden=false;status('3D временно недоступно. Можно продолжить по описаниям и фотографиям.');},
    cameraChanged(){updateLabels();},viewChanged(view){for(const button of document.querySelectorAll('[data-ops-view]'))button.setAttribute('aria-pressed',String(button.dataset.opsView===view));}
  },{xr:false});}catch{$('opsFallback').hidden=false;}
  layout();selectYear(year,{first:true});
  $('opsLabelsToggle').onclick=()=>{labels=!labels;layout();saveURL()};
  $('opsStillToggle').onclick=()=>{showingArchive=!showingArchive;layout();saveURL();updateLabels()};
  $('opsStill').querySelector('button').onclick=()=>{$('opsStillToggle').click();$('opsStillToggle').focus({preventScroll:true})};
  $('opsTempo').onchange=()=>{
    speed=Number($('opsTempo').value);
    if(playing)started=performance.now()-progress*duration();
    saveURL();
  };
  if(!viewer)for(const button of [...document.querySelectorAll('[data-ops-view]'),$('opsFit'),$('opsPlay'),$('opsReset')])button.disabled=true;
  $('opsProgress').disabled=!viewer;
  if(matchMedia('(pointer:coarse)').matches)$('hint').textContent='Один палец — вращение · два — масштаб';
  for(const button of document.querySelectorAll('[data-ops-year]'))button.onclick=()=>{if(Number(button.dataset.opsYear)!==year)selectYear(Number(button.dataset.opsYear));};
  for(const button of document.querySelectorAll('[data-ops-view]'))button.onclick=()=>fit(button.dataset.opsView);
  $('opsPrevious').onclick=()=>{pause();selectStage(stage-1);};$('opsNext').onclick=()=>{pause();selectStage(stage+1);};
  $('opsProgress').oninput=e=>{pause();applyProgress(Number(e.target.value)/1000);};
  $('opsFit').onclick=()=>fit('iso');$('opsPlay').onclick=play;
  $('opsReset').onclick=()=>{pause();applyProgress(0);fit();status('Этап возвращён в начало.');};
  $('opsShare').onclick=async()=>{
    const address=url('https://step3dlab.github.io/vr_anapa/mobot-lab/operations.html');
    try{await navigator.clipboard.writeText(address);status('Ссылка на выбранную машину, этап и положение скопирована.');}
    catch{status('Ссылка на сцену: '+address);}
  };
  if(parameters.get('play')==='1'&&!reduced)play();
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();saveURL();}});
  window.addEventListener('pagehide',event=>{pause();if(!event.persisted)viewer?.dispose();});
}
start().catch(error=>{pause();$('opsTitle').textContent='Материалы пока не загрузились';$('opsDescription').textContent='Обновите страницу или откройте фотоархив по ссылке вверху.';status(error.message);});
