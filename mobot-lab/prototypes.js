import * as T from './engine/three.module.min.js';
import {machines,demonstrations} from './catalog.js';
import {readScene,sceneURL} from './scene-link.js';
import {createViewer} from './viewer.js';
import {makeMobot1986V8Lab} from './models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot as make1987Lab} from './models/mobot-engineering-v25-jaw-edge-lab-model.js';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const year=params.get('model')==='1987'?1987:1986;
const def=machines[year], trialCode=year===1986?'v8-lab':'v24b-lab';
const models=new Map(),surface=$('prototypeScene'),status=$('viewStatus'),previews=$('staticPreviews');
const activeControls=['versionControls','views','motion','hint','keyboardHelp','shareScene'];
const initial=readScene(params,def,[],[]);
let tool=year===1987?initial.tool:'gripper';
const defaultPose=()=>year===1987?demonstrations[tool].start:def.initial;
let pose=initial.pose?Object.fromEntries(Object.entries(initial.pose).map(([k,v])=>[k,Math.round(v)])):{...defaultPose()};
let active,viewer,variant=params.get('version')==='baseline'?'baseline':year===1987&&params.get('version')==='jaw'?'jaw':'trial',copyAttempt=0,contextPreview;
const ranges=new Map();
const make=key=>{
 if(!models.has(key))models.set(key,key==='baseline'?def.create(T):year===1986?makeMobot1986V8Lab(T):make1987Lab(T,'mobile',{jawEdgeTrial:key==='jaw'}));
 return models.get(key);
};
const jawNode=()=>year===1987&&tool==='gripper'?active.mechanisms.fingerHead:null;
const frame=(view,options={},detail=false)=>viewer.frame(view,{...options,node:detail?jawNode():null});
const followJaw=()=>{const view=viewer.capture();if(view.detail&&jawNode())frame(view.view||null,{...view,center:undefined,span:undefined},true)};
const apply=()=>{if(year===1987)active.mechanisms.setWorkTool(tool);def.pose(active,pose);viewer?.draw()};
function paint(key){
 const view=viewer&&active?viewer.capture():null;
 variant=key;active=make(key);apply();viewer.select(active,def);
 if(view)frame(view.view||null,view,view.detail);
 const code=key==='jaw'?'v25-lab':key==='trial'?trialCode:def.code;
 surface.dataset.variant=code;
 $('modelTitle').textContent=def.title+' · '+code;
 $('variantDetail').textContent=key==='baseline'?'Базовая модель для сравнения в той же позе.':key==='jaw'?'Опытный схват: выемки на внутренних кромках губок. Профиль приблизительный.':year===1986?'Опытный удлинённый подвес грейфера.':'Опытные приводы: корпус и шток сохраняют свою длину.';
 $('trial').setAttribute('aria-pressed',String(key==='trial'));$('baseline').setAttribute('aria-pressed',String(key==='baseline'));$('jaw').setAttribute('aria-pressed',String(key==='jaw'));
 if(!contextPreview)status.textContent='Открыта '+code+'. Поза и ракурс сохраняются при смене версии.';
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
 if(initial.camera||params.get('focus')==='jaw')frame(initial.camera?.view||'iso',initial.camera??{},params.get('focus')==='jaw');
 for(const [key,label,min,max] of def.joints){
  const row=document.createElement('label'),text=document.createElement('span'),value=document.createElement('output'),input=document.createElement('input');
  text.textContent=label;input.type='range';input.min=min;input.max=max;input.step=1;input.value=pose[key];input.setAttribute('aria-label',label);
  value.value=input.value;input.oninput=()=>{pose[key]=Number(input.value);value.value=input.value;apply();followJaw()};
  row.append(text,value,input);$('sliders').append(row);ranges.set(key,[input,value]);
 }
 function reset(next){
  pose={...next};for(const [key,[input,value]] of ranges){input.value=pose[key];value.value=pose[key]}apply()
 }
 $('toolLabel').hidden=year!==1987;
 $('tool').value=tool;
 const jawView=$('jawView');
 const syncJawView=()=>{const visible=year===1987&&tool==='gripper';if(!visible&&document.activeElement===jawView)$('tool').focus();jawView.hidden=!visible};
 syncJawView();jawView.onclick=()=>{if(jawNode())frame('iso',{},true)};
 $('tool').onchange=e=>{
  const old=viewer.capture();tool=e.target.value;reset(demonstrations[tool].start);
  if(old.detail&&!jawNode())frame('iso');syncJawView();
 };
 $('reset').onclick=()=>reset(defaultPose());
 if(year===1987)$('trial').textContent='Опытная · приводы';
 $('trial').onclick=()=>paint('trial');$('baseline').onclick=()=>paint('baseline');
 $('jaw').hidden=year!==1987;$('jaw').onclick=()=>paint('jaw');
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>viewer.frame(button.dataset.view);
 $('copyScene').onclick=async()=>{
  if(!viewer)return;
  const attempt=++copyAttempt;
  const camera=viewer.capture();
  const url=new URL(sceneURL(location.href,{year,def,mode:'drive',pose,tool,camera}));
  if(camera.detail&&jawNode())url.searchParams.set('focus','jaw');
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
