import {createScoopFaceStudy} from './models/scoop-face-study.js';
import * as T from './engine/three.module.min.js';
import {createViewer} from './viewer.js';
import {modelDefinition} from './variants.js';
import {craneStudy,loaderStudy} from './models/motion-study.js';
import {exportModel} from './export-model.js';
import {setupOffline} from './offline-save.js';

const get=id=>document.getElementById(id);
const params=new URL(location.href).searchParams;
const year=params.get('model')==='1986'?1986:1987;
document.querySelector('[data-year="'+year+'"]').setAttribute('aria-current','page');
const loader=year===1987, edition=modelDefinition(year,'lift-surfaces');
get('suspension-pose').hidden=loader;get('later-loader').hidden=!loader;get('museum-loader').hidden=!loader;get('chornobyl-display-2021').hidden=!loader;get('open-grapple-photos').hidden=!loader;get('scoop-photo-note').hidden=!loader;get('scoopFaceControls').hidden=!loader;
const label=loader?'Ковш Ч-ХВ-2':'Стрела и подвес Ч-ХВ';
get('subject').textContent=label;
get('newStudyLink').href='./variants-audit.html#'+(loader?'winter-p031':'mast-casing');
if(!loader)get('newStudyLink').href='#suspension-pose';
get('newStudyLink').textContent=loader?'Где проходит нож ковша на зимнем кадре':'Проверка позы подвеса по трём кадрам';
get('before').textContent=loader?'До · v38':'До · v26a';
get('after').textContent=loader?'Опыт · две оси':'Опыт · наклон стойки';
get('travelLabel').hidden=get('travel').hidden=!loader;
if(!loader)get('keyboardHelp').textContent='Клавишей Tab выберите кнопку, клавишей Enter смените позу.';
const read=async name=>{
  const response=await fetch('./research/'+name+'.json');
  if(!response.ok)throw Error('Не удалось загрузить замеры');
  return response.json();
};
async function showSuspensionLimit(){
  const data=await read('suspension-pose-separation');
  if(!data.F6?.jointFit||!data.M02?.jointFit||!data.F9?.jointFit)return;
  const normal=get('fitNormal'),wide=get('fitWide');
  const fmt=n=>n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+'×';
  function show(expanded){
    normal.setAttribute('aria-pressed',String(!expanded));wide.setAttribute('aria-pressed',String(expanded));
    const rows=[];
    for(const [frame,title] of [['F6','Рис. 6'],['M02','Ангар'],['F9','Рис. 9']]){
      const record=data[frame], fit=expanded?record.wideJointFit:record.jointFit;
      const {pin,top,crossbar}=record.readingBandsPx;
      const limit=[['палец',fit.pivot/pin],['траверса',fit.traverse/top],
        ['поперечина',Math.abs(fit.crossbar)/crossbar]].sort((a,b)=>b[1]-a[1])[0][0];
      const row=document.createElement('tr'), heading=document.createElement('th');
      heading.scope='row';heading.textContent=title;row.append(heading);
      const base=document.createElement('td');base.textContent=fmt(record.baseline.worstRatio);row.append(base);
      const best=document.createElement('td'),ratio=document.createElement('strong'),label=document.createElement('small');
      ratio.textContent=fmt(fit.worstRatio);label.textContent=limit;best.append(ratio,label);row.append(best);
      rows.push(row);
    }
    get('fitRows').replaceChildren(...rows);
    get('fitSummary').textContent=(expanded?'Даже в расширенном диапазоне':'В диапазоне 0…32°')+
      ' ни на одном кадре все три точки не попадают в допуск одновременно.';
  }
  normal.onclick=()=>show(false);wide.onclick=()=>show(true);
  show(false);get('suspensionLimit').hidden=false;
}
async function start(){
  const [data,marks,results]=await Promise.all(['motion-fit','motion-marks','motion-check'].map(read));
  const pair=[false,true].map(trial=>loader?loaderStudy(T,data,marks,trial):craneStudy(T,trial?results.crane.angleDegrees:0));
  let active=params.get('face')==='photo'&&loader?0:1, station=loader?0:'F6';
  const faces=loader?pair.map(({model})=>createScoopFaceStudy(T,model)):[];
  let faceOn=loader&&params.get('face')==='photo';
  const viewer=createViewer(get('surface'),{drawn(){},viewChanged(){},picked(){},ended(){},
    contextLost(){get('condition').textContent='Графический контекст потерян. Перезагрузите страницу.';}});
  function faceView(){
    const {cheek}=faces[active], bounds=new T.Box3().setFromObject(cheek);
    bounds.expandByScalar(.13);
    const direction=new T.Vector3(-.14,.09,-1).applyQuaternion(cheek.getWorldQuaternion(new T.Quaternion())).toArray();
    viewer.frame('iso',{bounds,direction,zoom:1.22});
  }
  function applyFace(){
    for(const face of faces)face.set(faceOn);
    get('scoopFace').setAttribute('aria-pressed',String(faceOn));
    if(faceOn)faceView();else viewer.draw();
  }
  if(loader){get('scoopFaceControls').disabled=false;get('scoopFace').onclick=()=>{faceOn=!faceOn;applyFace();};}
  function pose(){
    if(loader)station=Number(get('travel').value);
    pair[active].pose(loader?station/100:station);
    for(const button of get('stops').children)button.setAttribute('aria-pressed',String(button.dataset.station===String(station)));
    get('value').value=station+'%';
    get('condition').textContent=loader?(station===0?'Положение перед отправкой, снимок СКТБ № 2.':
      station===100?'Поднятый ковш в помещении, страница 14 альбома Батанова.':'Расчётная поза. Верхняя стрела разворачивается к корме. Очерёдность её разворота и подъёма ковша неизвестна.')+
      ' Зимняя поза остаётся за пределами подтверждённого участка.':
      ({F6:'Рис. 6 · низкая стрела.',M02:'Рис. 3 · ангар, гружёный ковш.',F9:'Рис. 9 · высокая стрела, контрольный кадр.'}[station])+
      (active?' Наклон стойки улучшает ангарный ракурс и ухудшает положение пальца на рис. 9.':' Архивная поза исследовательской версии v26a.');
    viewer.draw();
  }
  function select(index,keepCamera=true){
    const view=keepCamera?viewer.capture():null;
    active=index;
    viewer.select(pair[index].model,edition);
    if(view)viewer.frame(view.view,view);
    get('before').setAttribute('aria-pressed',String(index===0));get('after').setAttribute('aria-pressed',String(index===1));
    pose();if(faceOn)faceView();
  }
  const stops=loader?[[0,'СКТБ № 2'],[50,'Середина'],[100,'Стр. 14']]:[['F6','Рис. 6'],['M02','Ангар'],['F9','Рис. 9']];
  for(const [value,name] of stops){
    const button=document.createElement('button');button.textContent=name;button.dataset.station=value;
    button.onclick=()=>{station=value;if(loader)get('travel').value=value;pose();};get('stops').append(button);
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewer.frame(b.dataset.view));
  get('minus').onclick=()=>viewer.zoom(1/1.15);get('plus').onclick=()=>viewer.zoom(1.15);
  get('before').onclick=()=>select(0);get('after').onclick=()=>select(1);
  get('travel').oninput=pose;
  const save=get('export');save.onclick=async()=>{
    save.disabled=true;get('exportState').textContent='Подготовка GLB…';
    const code=active?(loader?'v38-two-axis-trial':'v26a-mast-trial'):edition.code;
    const snapshotStation=station;
    try{
      const bytes=await exportModel(pair[active].model.root,{year,code,version:active?'motion-study':'lift-surfaces',
        studyPose:snapshotStation,scoopFacePhoto:faceOn,sourceFrames:loader?'S04 / P014':'F6 / M02 / F9',physicalTravelVerified:false});
      const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      const a=document.createElement('a');a.href=url;a.download='mobot-'+year+'-'+code+'-'+snapshotStation+'.glb';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);get('exportState').textContent='Снимок позы готов.';
    }catch{get('exportState').textContent='Не удалось сформировать GLB.';}finally{save.disabled=false;}
  };
  select(active,false);if(loader)applyFace();get('poses').disabled=save.disabled=false;
}
setupOffline();
if(!loader)showSuspensionLimit().catch(()=>{});
start().catch(e=>{get('condition').textContent='Стенд не загрузился. Проверьте автономную копию или соединение.';console.error(e);});
