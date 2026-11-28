import * as T from './engine/three.module.min.js';
import {machines,demonstrations} from './catalog.js';
import {createViewer} from './viewer.js';
import {makeMobot1986V8Lab} from './models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot as make1987Lab} from './models/mobot-engineering-v24b-actuator-lab-model.js';
const $=id=>document.getElementById(id);
const year=new URLSearchParams(location.search).get('model')==='1987'?1987:1986;
const def=machines[year], trialCode=year===1986?'v8-lab':'v24b-lab';
const models=new Map(),surface=$('prototypeScene'),status=$('viewStatus');
let active,viewer,tool='gripper',pose={...def.initial};
const ranges=new Map();
const make=key=>{
 if(!models.has(key))models.set(key,key==='baseline'?def.create(T):year===1986?makeMobot1986V8Lab(T):make1987Lab(T,'mobile'));
 return models.get(key);
};
const apply=()=>{if(year===1987)active.mechanisms.setWorkTool(tool);def.pose(active,pose);viewer?.draw()};
function paint(key){
 const view=viewer&&active?viewer.capture():null;
 active=make(key);apply();viewer.select(active,def);
 if(view)viewer.frame(view.view||null,view);
 const code=key==='trial'?trialCode:def.code;
 surface.dataset.variant=code;
 $('modelTitle').textContent=def.title+' · '+code;
 $('variantDetail').textContent=key==='baseline'?'Базовая модель для сравнения в той же позе.':year===1986?'Опытный удлинённый подвес грейфера.':'Опытные приводы: корпус и шток сохраняют свою длину.';
 $('trial').setAttribute('aria-pressed',String(key==='trial'));$('baseline').setAttribute('aria-pressed',String(key==='baseline'));
 status.textContent='Открыта '+code+'. Поза и ракурс сохраняются при смене версии.';
}
const selectYear=document.querySelector('[data-year="'+year+'"]');selectYear.setAttribute('aria-current','page');
try{
 const ref=make('trial');def.pose(ref,pose);
 surface.replaceChildren();
 viewer=createViewer(surface,{
  drawn(){},viewChanged(){},picked(){},ended(){},
  get:()=>({root:active.root,year,name:def.title,ground:def.ground}),
  contextLost(){status.textContent='Временно недоступно 3D. Обновите страницу.'}
 },{xr:false});
 paint('trial');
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
 $('tool').onchange=e=>{tool=e.target.value;reset(demonstrations[tool].start)};
 $('reset').onclick=()=>reset(year===1987?demonstrations[tool].start:def.initial);
 $('trial').onclick=()=>paint('trial');$('baseline').onclick=()=>paint('baseline');
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>viewer.frame(button.dataset.view);
 for(const id of ['versionControls','views','motion'])$(id).hidden=false;
}catch(error){
 viewer?.dispose();surface.replaceChildren(Object.assign(document.createElement('img'),{src:'./media/'+year+'-overview.webp',alt:'Резервный кадр базовой модели '+year+' года'}));
 status.textContent='Интерактивный прототип не открылся. Показан базовый резервный кадр.';console.error(error);
}
