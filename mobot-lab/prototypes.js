import * as T from './engine/three.module.min.js';
import {machines,demonstrations,workshopLoaderPose} from './catalog.js';
import {readScene,sceneURL,photographedBoomPose} from './scene-link.js';
import {createViewer} from './viewer.js';
import {getVariant} from './variants.js';
import {rearRightCover} from './models/mobot-ch-hv-1986-v9-cover-lab-model.js';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const year=params.get('model')==='1987'?1987:1986;
const def=machines[year];
const models=new Map(),surface=$('prototypeScene'),status=$('viewStatus'),previews=$('staticPreviews');
const activeControls=['versionControls','views','motion','hint','keyboardHelp','shareScene'];
const initial=readScene(params,def,[],[]);
let tool=year===1987?initial.tool:'gripper';
const defaultPose=revision=>year===1986?def.initial:
 ['workshop','profile','profile-docking','cheek-profile','exterior','plate-edges','photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(revision)&&tool==='breaker-loader'?workshopLoaderPose:demonstrations[tool].start;
let pose={...(initial.pose??defaultPose(initial.version))};
let active,viewer,variant=params.get('version')==='baseline'?'baseline':initial.version==='baseline'?'trial':initial.version,copyAttempt=0,contextPreview;
const ranges=new Map();
const jointStep=key=>year===1987&&variant==='bucket'&&['bucket','tip'].includes(key) ? .25 : 1;
const syncRanges=()=>{for(const [key,[input,value]] of ranges){input.disabled=key==='boom' && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(variant);input.step=jointStep(key);input.value=pose[key];value.value=input.value}};
const make=key=>{
 if(!models.has(key))models.set(key,getVariant(year,key).create(T));
 return models.get(key);
};
const jawNode=()=>year===1987&&(tool==='gripper'||(tool==='breaker-loader'&&active?.mechanisms.loaderCarriesBucketAndGrab))?active.mechanisms.fingerHead:null;
const bucketNode=()=>year===1987&&(tool!=='breaker-loader'||active?.mechanisms.loaderCarriesBucketAndGrab)?active.mechanisms.scoopShell:null;
function syncToolViews(){
 const jaw=$('jawView');
 if(!jawNode()&&document.activeElement===jaw)$('tool').focus();
 jaw.hidden=!jawNode();$('bucketView').hidden=!bucketNode();
}
const details=year===1986?{
 sleeveRim:()=>active.root.getObjectByName('Нижняя закраина шейки подвеса'), strap:()=>active.root.getObjectByName('Нижняя планка за стойкой'), casing:()=>active.root.getObjectByName('Наружный ступенчатый корпус за стойкой'), boom:()=>active.mechanisms.boom, cover:()=>rearRightCover(active), bucket:()=>active.mechanisms.scoop, grapple:()=>active.mechanisms.grab,
 rim:()=>active.sections['Борт 1'], camera:()=>active.sections['Верхний цилиндрический корпус камеры'],
 hood:()=>active.root.getObjectByName('Арочный кожух'), mast:()=>active.sections['Высокая решётчатая стойка'], equipment:()=>active.sections['Оборудование на конце у ковша']
}:{
 rearCap:()=>active.root.getObjectByName('Светлая круглая крышка заднего колеса'), flange:()=>active.mechanisms.bucketLift.children.find(o=>o.name==='Круглая накладка бокового рычага' && o.position.z<0), shoe:()=>active.parts.tracks.getObjectByName('Закруглённые наружные торцы поперечных рёбер'), drive:()=>active.mechanisms.bucketLift.getObjectByName('Наружный корпус привода наклона ковша'),
 turret:()=>active.parts.turret.getObjectByName('Трапециевидная щека стойки со сквозным окном')||active.parts.turret,
 jaw:jawNode, bucket:bucketNode, loader:()=>active.mechanisms.bucketLift, receiver:()=>active.parts.turret.getObjectByName('Стыковочная воронка с опорами')
};
let detailKind=Object.hasOwn(details,params.get('focus'))?params.get('focus'):(year===1986?'cover':'jaw');
const detailNode=()=>details[detailKind]();
const archiveVersion=year===1986?'front-equipment':'docking';
const workshopVersion='workshop';
const frame=(view,options={},detail=false)=>viewer.frame(view,{...options,node:detail?detailNode():null});
const followJaw=()=>{const view=viewer.capture();if(view.detail&&detailNode())frame(view.view||null,{...view,center:undefined,span:undefined},true)};
const apply=()=>{if(year===1987)active.mechanisms.setWorkTool(tool);def.pose(active,pose);viewer?.draw()};
function paint(key){
 const view=viewer&&active?viewer.capture():null;
 const previousBoom=pose.boom;
 variant=key;active=make(key);pose=photographedBoomPose(year,variant,pose);syncRanges();apply();viewer.select(active,def);syncToolViews();
 if(view)frame(view.view||null,view,view.detail);
 const revision=getVariant(year,key),code=revision.code;
 surface.dataset.variant=code;
 $('modelTitle').textContent=def.title+' · '+code;
 $('variantDetail').textContent=revision.description;
 $('trial').setAttribute('aria-pressed',String(key==='trial'));$('baseline').setAttribute('aria-pressed',String(key==='baseline'));$('jaw').setAttribute('aria-pressed',String(key==='jaw'));$('jawOnly').setAttribute('aria-pressed',String(key==='jaw-only'));$('cover').setAttribute('aria-pressed',String(key==='cover'));$('coverOnly').setAttribute('aria-pressed',String(key==='cover-only'));$('bucket').setAttribute('aria-pressed',String(key==='bucket'));
 $('jawMarks').setAttribute('aria-pressed',String(key==='jaw-marks'));
 $('hoodSilhouette').setAttribute('aria-pressed',String(key==='hood-silhouette'));
 $('cameraCheek').setAttribute('aria-pressed',String(key==='camera-cheek'));
 $('coverRing').setAttribute('aria-pressed',String(key==='cover-ring'));
 $('rimTone').setAttribute('aria-pressed',String(key==='rim-tone'));
 $('archiveVersion').setAttribute('aria-pressed',String(key==='archive-audit'));
 $('jointVersion').setAttribute('aria-pressed',String(key==='joint-marks'));
 $('hardwareVersion').setAttribute('aria-pressed',String(key==='outer-hardware'));
  $('liftVersion').setAttribute('aria-pressed',String(key==='lift-surfaces'));
 $('supportsVersion').setAttribute('aria-pressed',String(key==='support-frames'));
 $('facesVersion').setAttribute('aria-pressed',String(key==='outer-faces'));
 $('foldsVersion').setAttribute('aria-pressed',String(key==='folds-frame'));
 $('detailsVersion').setAttribute('aria-pressed',String(key==='photo-details'));
 $('edgesVersion').setAttribute('aria-pressed',String(key==='plate-edges'));
 $('exteriorVersion').setAttribute('aria-pressed',String(key==='exterior'));
 $('cheekVersion').setAttribute('aria-pressed',String(key==='cheek-profile'));
 $('profileVersion').setAttribute('aria-pressed',String(key==='profile'));
 $('profileDocking').setAttribute('aria-pressed',String(key==='profile-docking'));
 $('workshopVersion').setAttribute('aria-pressed',String(key===workshopVersion));
 $('archiveVersion').setAttribute('aria-pressed',String(key===archiveVersion));
 if(!contextPreview)status.textContent='Открыта '+code+'. '+(year===1986&&previousBoom!==pose.boom?'Стрела в положении по снимку ('+pose.boom+'°). Ракурс сохранён.':'Поза и ракурс сохраняются при смене версии.');
}
const selectYear=document.querySelector('[data-year="'+year+'"]');selectYear.setAttribute('aria-current','page');
$('openInLab').onclick=()=>{$('openInLab').href=sceneURL(new URL('./',location.href),{year,def,version:variant,mode:'drive',pose,tool,camera:viewer?.capture()})};
function showFallback(message){
 viewer?.dispose();viewer=null;
 delete surface.dataset.variant;
 surface.replaceChildren();surface.hidden=true;previews.hidden=false;
 $('modelTitle').textContent=def.title+' · '+year+' год';
 $('variantDetail').textContent='3D недоступно. Ниже статичные кадры обеих базовых моделей.';
 for(const id of activeControls)$(id).hidden=true;
 status.textContent=message;
}
try{
 const ref=make(variant);def.pose(ref,pose);
 surface.hidden=false;previews.hidden=true;
 surface.replaceChildren();
 viewer=createViewer(surface,{
  drawn(){
   if(!contextPreview)return;
   contextPreview.remove();contextPreview=null;
   status.textContent='3D снова доступно. Выбранная версия, поза и ракурс сохранены.';
  },viewChanged(){},picked(){},ended(){},
  get:()=>({root:active.root,year,name:def.title,ground:def.ground}),
  contextLost(){
   if(!contextPreview){
    contextPreview=previews.querySelector('img[src$="/'+year+'-overview.webp"]').cloneNode(false);
    contextPreview.className='context-preview';
    surface.append(contextPreview);
   }
   status.textContent='3D временно недоступно. Показан обзорный кадр базовой модели; это не текущая поза.';
  }
 },{xr:false});
 paint(variant);
 if(initial.camera||params.get('focus')===detailKind){
  const view=detailKind==='equipment'?'front':year===1986?'side':'iso';
  const zoom=({grapple:.84,rim:1.08,hood:1.08,equipment:1,receiver:1})[detailKind]??(year===1986?1.65:1);
  frame(initial.camera?.view||view,initial.camera??{zoom},params.get('focus')===detailKind&&!!detailNode());
 }
 for(const [key,label,min,max] of def.joints){
  const row=document.createElement('label'),text=document.createElement('span'),value=document.createElement('output'),input=document.createElement('input');
  text.textContent=label;input.type='range';input.min=min;input.max=max;input.step=jointStep(key);input.value=pose[key];input.setAttribute('aria-label',label);
  value.value=input.value;input.oninput=()=>{pose[key]=Number(input.value);value.value=input.value;apply();followJaw()};
  row.append(text,value,input);$('sliders').append(row);ranges.set(key,[input,value]);
 }
 syncRanges();
 function reset(next){
  pose=photographedBoomPose(year,variant,{...next});syncRanges();apply()
 }
 $('toolLabel').hidden=year!==1987;
 $('tool').value=tool;
 const jawView=$('jawView');
 jawView.onclick=()=>{detailKind='jaw';if(jawNode())frame('iso',{},true)};$('bucketView').onclick=()=>{detailKind='bucket';if(bucketNode())frame('side',{},true)};
 $('tool').onchange=e=>{
  const old=viewer.capture();tool=e.target.value;reset(defaultPose(variant));
  if(old.detail&&!detailNode())frame('iso');syncToolViews();
 };
 $('reset').onclick=()=>{reset(defaultPose(variant));followJaw()};
 if(year===1987)$('trial').textContent='Опытная · приводы';
 $('trial').onclick=()=>paint('trial');$('baseline').onclick=()=>paint('baseline');
 $('jaw').hidden=year!==1987;$('jaw').onclick=()=>paint('jaw');
 $('jawOnly').hidden=year!==1987;$('jawOnly').onclick=()=>paint('jaw-only');$('bucket').hidden=year!==1987;$('bucket').onclick=()=>paint('bucket');
 $('cover').hidden=year!==1986;$('cover').onclick=()=>paint('cover');
 $('coverOnly').hidden=year!==1986;$('coverOnly').onclick=()=>paint('cover-only');
 $('jawMarks').hidden=year!==1986;$('jawMarks').onclick=()=>{paint('jaw-marks');detailKind='grapple';frame('side',{zoom:.84},true)};
 $('archiveVersion').textContent=getVariant(year,'archive-audit').label;
 $('jointVersion').textContent=getVariant(year,'joint-marks').label;
 $('hardwareVersion').textContent=getVariant(year,'outer-hardware').label;
 $('liftVersion').textContent=getVariant(year,'lift-surfaces').label;
 $('supportsVersion').textContent=getVariant(year,'support-frames').label;
 $('facesVersion').textContent=getVariant(year,'outer-faces').label;
 $('foldsVersion').textContent=getVariant(year,'folds-frame').label;
 $('detailsVersion').textContent=getVariant(year,'photo-details').label;
 $('edgesVersion').textContent=getVariant(year,'plate-edges').label;
 $('exteriorVersion').textContent=getVariant(year,'exterior').label;
 $('profileVersion').textContent=getVariant(year,'profile').label;
 $('cheekVersion').hidden=year!==1987;
 $('profileDocking').hidden=year!==1987;
 for (const [id,key,focus] of [['archiveVersion','archive-audit',year===1986?'sleeveRim':'rearCap'],['jointVersion','joint-marks',year===1986?'strap':'flange'],['hardwareVersion','outer-hardware',year===1986?'casing':'shoe'],['liftVersion','lift-surfaces',year===1986?'boom':'drive'],['supportsVersion','support-frames',year===1986?'rim':'loader'],['facesVersion','outer-faces',year===1986?'cover':'bucket'],['foldsVersion','folds-frame',year===1986?'grapple':'turret'],['detailsVersion','photo-details',year===1986?'grapple':'jaw'],['edgesVersion','plate-edges',year===1986?'bucket':'jaw'],['exteriorVersion','exterior',year===1986?'grapple':'bucket'],['cheekVersion','cheek-profile','bucket'],['profileVersion','profile',year===1986?'grapple':'bucket'],['profileDocking','profile-docking','receiver']]){
  $(id).onclick=()=>{
   if(year===1987){tool='gripper';$('tool').value=tool;pose={...defaultPose(key)};}
   paint(key);detailKind=focus;frame('side',{},true);
  };
 }
 $('workshopVersion').textContent=getVariant(year,workshopVersion).label;
 $('workshopVersion').onclick=()=>{
  if(year===1987){tool='breaker-loader';$('tool').value=tool;pose={...workshopLoaderPose};}
  paint(workshopVersion);detailKind=year===1986?'mast':'loader';frame('side',{},true);
 };
 $('archiveVersion').textContent=getVariant(year,archiveVersion).label;
 $('archiveVersion').onclick=()=>{
  if(year===1987){tool='gripper';$('tool').value=tool;}
  paint(archiveVersion);
  detailKind=year===1986?'equipment':'receiver';
  frame(year===1986?'front':'iso',{},true);
 };
 $('hoodSilhouette').hidden=year!==1986;$('hoodSilhouette').onclick=()=>paint('hood-silhouette');
 $('cameraCheek').hidden=year!==1986;$('cameraCheek').onclick=()=>paint('camera-cheek');
 $('coverRing').hidden=year!==1986;$('coverRing').onclick=()=>paint('cover-ring');
 $('rimTone').hidden=year!==1986;$('rimTone').onclick=()=>paint('rim-tone');
 $('coverView').hidden=year!==1986;$('coverView').onclick=()=>{detailKind='cover';frame('side',{zoom:1.65},true)};
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>viewer.frame(button.dataset.view);
 $('copyScene').onclick=async()=>{
  if(!viewer)return;
  const attempt=++copyAttempt;
  const camera=viewer.capture();
  const url=new URL(sceneURL(location.href,{year,def,mode:'drive',pose,tool,camera}));
  if(camera.detail&&detailNode())url.searchParams.set('focus',detailKind);
  if(variant!=='trial')url.searchParams.set('version',variant);
  const field=$('sceneLink');
  field.value=url.href;
  $('sceneLinkLabel').hidden=false;
  try{
   await navigator.clipboard.writeText(field.value);
   if(attempt===copyAttempt)$('shareStatus').textContent='Ссылка скопирована. Она сохраняет версию, положение узлов и ракурс.';
  }catch{
   if(attempt===copyAttempt){$('shareStatus').textContent='Автокопирование недоступно. Скопируйте ссылку из поля.';field.focus();field.select()}
  }
 };
 for(const id of activeControls)$(id).hidden=false;
}catch(error){
 showFallback('Интерактивный прототип не открылся.');console.error(error);
}
