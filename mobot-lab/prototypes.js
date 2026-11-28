import * as T from './engine/three.module.min.js';
import {machines,demonstrations} from './catalog.js';
import {readScene,sceneURL} from './scene-link.js';
import {createViewer} from './viewer.js';
import {makeMobot1986V8Lab} from './models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot as make1987Lab} from './models/mobot-engineering-v24b-actuator-lab-model.js';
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
let active,viewer,variant=params.get('version')==='baseline'?'baseline':'trial',copyAttempt=0,contextPreview;
const ranges=new Map();
const make=key=>{
 if(!models.has(key))models.set(key,key==='baseline'?def.create(T):year===1986?makeMobot1986V8Lab(T):make1987Lab(T,'mobile'));
 return models.get(key);
};
const apply=()=>{if(year===1987)active.mechanisms.setWorkTool(tool);def.pose(active,pose);viewer?.draw()};
function paint(key){
 const view=viewer&&active?viewer.capture():null;
 variant=key;active=make(key);apply();viewer.select(active,def);
 if(view)viewer.frame(view.view||null,view);
 const code=key==='trial'?trialCode:def.code;
 surface.dataset.variant=code;
 $('modelTitle').textContent=def.title+' · '+code;
 $('variantDetail').textContent=key==='baseline'?'Базовая модель для сравнения в той же позе.':year===1986?'Опытный удлинённый подвес грейфера.':'Опытные приводы: корпус и шток сохраняют свою длину.';
 $('trial').setAttribute('aria-pressed',String(key==='trial'));$('baseline').setAttribute('aria-pressed',String(key==='baseline'));
 if(!contextPreview)status.textContent='Открыта '+code+'. Поза и ракурс сохраняются при смене версии.';
}
const selectYear=document.querySelector('[data-year="'+year+'"]');selectYear.setAttribute('aria-current','page');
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
 if(initial.camera)viewer.frame(initial.camera.view,initial.camera);
 for(const [key,label,min,max] of def.joints){
  const row=document.createElement('label'),text=document.createElement('span'),value=document.createElement('output'),input=document.createElement('input');
  text.textContent=label;input.type='range';input.min=min;input.max=max;input.step=1;input.value=pose[key];input.setAttribute('aria-label',label);
  value.value=input.value;input.oninput=()=>{pose[key]=Number(input.value);value.value=input.value;apply()};
  row.append(text,value,input);$('sliders').append(row);ranges.set(key,[input,value]);
 }
 function reset(next){
  pose={...next};for(const [key,[input,value]] of ranges){input.value=pose[key];value.value=pose[key]}apply()
 }
 $('toolLabel').hidden=year!==1987;
 $('tool').value=tool;
 $('tool').onchange=e=>{tool=e.target.value;reset(demonstrations[tool].start)};
 $('reset').onclick=()=>reset(defaultPose());
 $('trial').onclick=()=>paint('trial');$('baseline').onclick=()=>paint('baseline');
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>viewer.frame(button.dataset.view);
 $('copyScene').onclick=async()=>{
  if(!viewer)return;
  const attempt=++copyAttempt;
  const url=new URL(sceneURL(location.href,{year,def,mode:'drive',pose,tool,camera:viewer.capture()}));
  if(variant==='baseline')url.searchParams.set('version',variant);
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
