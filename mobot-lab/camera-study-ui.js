import {installExhibitHeadlights} from './models/exhibit-headlights.js';
import * as T from './engine/three.module.min.js';
import {createViewer} from './viewer.js';
import {cameraStudy,ktpCode} from './models/ktp63-study.js';
import {mountSlot,mountVersion,photographCameraPose1987,photoPitch1987Degrees} from './models/camera-mount-study.js';
import {exportModel} from './export-model.js';
import {setupCameraEvidence} from './camera-evidence-panel.js';
import {setupOffline} from './offline-save.js';
const id=name=>document.getElementById(name);
const params=new URL(location.href).searchParams;
const year=params.get('model')==='1987'?1987:1986;
document.querySelector('[data-year="'+year+'"]').setAttribute('aria-current','page');
const subject=year===1986?'Ч-ХВ · 1986':'Ч-ХВ-2 · 1987';
const names=year===1986?['Верхняя','У ковша']:['На первом борту','На втором борту'];
id('camera1').textContent=names[0];id('camera2').textContent=names[1];
const live=id('cameraLive'),fallback=id('cameraFallback'),fallbackStatus=id('cameraFallbackStatus');
function showFallback(message) {
  if(fallback)fallback.hidden=false;
  if(fallbackStatus)fallbackStatus.textContent=message;
}
try {
  setupOffline();
  setupCameraEvidence(params);
  if(live)live.hidden=false;
  const pair=[0,1,2].map(n=>cameraStudy(T,year,n>0,n>0 && year===1986,n===2));
  for(const {model} of pair)installExhibitHeadlights(T,model,year);
  const previous=params.get('view')==='boom'||params.get('legacy')==='1';
  let trial=2,slot=previous?0:mountSlot(year),view='optics',boom=0;
  let photo=year===1987&&params.get('pose')==='photo';
  const visiblePitch=year===1987?photographCameraPose1987(T,pair[2].stations[mountSlot(year)],pair[2].views[mountSlot(year)]):null;
  visiblePitch?.(photo);
  const boomInput=id('boomAngle');
  const viewer=createViewer(id('surface'),{drawn(){},viewChanged(){},picked(){},
    contextLost(){id('condition').textContent='Потерян графический контекст. Если не восстановится, перезагрузите страницу.';showFallback('3D временно недоступно. Ниже можно рассмотреть опоры на архивных снимках.');}},{xr:false});
  function frame(mode) {
    view=mode;
    const item=pair[trial],anchor=item.stations[slot];
    if(mode==='whole') viewer.frame('iso');
    else if(mode==='boom' && year===1986) {
      const point=pair[1].boomJoint.lower.getWorldPosition(new T.Vector3());
      const bounds=new T.Box3(point.clone().add(new T.Vector3(-.95,-.13,-.56)),
        point.clone().add(new T.Vector3(.13,1.04,.13)));
      viewer.frame('iso',{direction:[.14,.15,1],bounds});
    } else if(mode==='mount') {
      const m=pair[2].mount;
      const b=new T.Box3().setFromObject(m).union(new T.Box3().setFromObject(pair[1].views[slot]));
      if(year===1986){
        const base=pair[2].stations[slot].parent.getObjectByName('Полка под щеками камеры');
        b.union(new T.Box3().setFromObject(base));
      }
      viewer.frame('iso',{direction:year===1986?[-.42,.08,1]:[-.22,.06,1],bounds:b.expandByScalar(.045),zoom:1.12});
    } else {
      item.model.root.updateMatrixWorld(true);
      const forward=year===1986?1:-1;
      const angle=(mode==='optics'?forward:-forward);
      const direction=new T.Vector3(.86*angle,.28,.6).applyQuaternion(anchor.getWorldQuaternion(new T.Quaternion())).normalize().toArray();
      const bounds=new T.Box3().setFromObject(pair[0].views[slot]).union(new T.Box3().setFromObject(pair[1].views[slot]));
      bounds.expandByScalar(.08);
      viewer.frame('iso',{direction,bounds,zoom:1.2});
    }
    id('camera1').setAttribute('aria-pressed',String(slot===0));
    id('camera2').setAttribute('aria-pressed',String(slot===1));
  }
  function select(next) {
    const capture=viewer.capture();
    trial=next;if(trial && year===1986)pair[trial].model.setPose({boom});viewer.select(pair[trial].model,pair[trial].definition);
    if(capture.view===null) viewer.frame(view==='whole'?'iso':null,capture);
    else frame(view);
    id('before').setAttribute('aria-pressed',String(trial===0));
    id('after').setAttribute('aria-pressed',String(trial===1));
    id('withMount').setAttribute('aria-pressed',String(trial===2));
    id('subject').textContent=subject+' / '+(trial===2?mountVersion(year):trial===1?ktpCode(year):pair[0].definition.code);
    id('export').disabled=!trial;
    id('photoPitchControls').disabled=trial!==2;
    boomInput.disabled=trial===0;
    id('boomValue').textContent=(trial?boom:0)+'°';
    id('condition').textContent=trial===2?'Рабочая версия: уточнена видимая опора. Тип установки не подтверждён.':trial===1
      ? (year===1986?'Рабочая версия: КТП-63 и демонстрационный подъём стрелы.':'Рабочая версия с корпусами КТП-63.')
      : 'Исходная модель для сравнения.';
  }
  id('before').onclick=()=>select(0);id('after').onclick=()=>select(1);id('withMount').onclick=()=>select(2);
  id('mountView').onclick=()=>{slot=mountSlot(year);frame('mount');};
  for(const key of ['whole','optics','backplate'])id(key).onclick=()=>frame(key);
  id('camera1').onclick=()=>{slot=0;frame(['whole','mount'].includes(view)?'optics':view);};
  id('camera2').onclick=()=>{slot=1;frame(['whole','mount'].includes(view)?'optics':view);};
  if(year===1986){
    id('boomControls').hidden=false;id('boomControls').disabled=false;
    id('boomView').onclick=()=>frame('boom');
    boomInput.oninput=()=>{
      boom=Number(boomInput.value);pair[trial].model.setPose({boom});viewer.draw();
      id('boomValue').textContent=boom+'°';
    };
  }
  if(year===1987){
    id('photoPitchControls').hidden=false;
    id('photoPitch').setAttribute('aria-pressed',String(photo));
    id('photoPitch').onclick=()=>{
      photo=!photo;visiblePitch(photo);
      id('photoPitch').setAttribute('aria-pressed',String(photo));
      slot=mountSlot(year);frame('mount');
    };
  }
  let light=false;
  id('cameraLights').onclick=()=>{
    light=!light;viewer.headlights(light);
    id('cameraLights').setAttribute('aria-pressed',String(light));
    id('cameraLights').textContent=light?'Фары включены':'Включить фары';
  };
  id('minus').onclick=()=>viewer.zoom(1/1.15);id('plus').onclick=()=>viewer.zoom(1.15);
  const exportButton=id('export');
  exportButton.onclick=async()=>{
    exportButton.disabled=true;id('exportState').textContent='Подготовка GLB…';
    try{
      const pitched=trial===2&&photo;
      const code=(trial===2?mountVersion(year):ktpCode(year))+(year===1986?'-boom':pitched?'-photo28':'');
      const bytes=await exportModel(pair[trial].model.root,{year,code,version:trial===2?'ktp63-mount-study':'ktp63-study',cameraInstallationVerified:false,...(trial===2?{cameraMountVerified:false}:{}),...(pitched?{illustrativeCameraPitchDegrees:photoPitch1987Degrees,historicalCameraPitchVerified:false}:{}),...(year===1986?{boomDegrees:boom,historicalDriveVerified:false}:{})});
      const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      const a=document.createElement('a');a.href=url;a.download='mobot-'+year+'-'+code+'.glb';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      id('exportState').textContent='Модель КТП-63 готова.';
    }catch(e){id('exportState').textContent='Не удалось сформировать GLB.';console.error(e);}
    finally{exportButton.disabled=!trial;}
  };
  select(previous?1:2);frame(year===1986&&params.get('view')==='boom'?'boom':previous?'optics':'mount');
  for(const key of ['whole','optics','backplate','minus','plus','controls','stations','export','mountView','cameraLights'])id(key).disabled=false;
  if(fallback)fallback.hidden=true;
  id('surface').querySelector('canvas')?.addEventListener('webglcontextrestored',()=>{
    if(fallback)fallback.hidden=true;
    id('condition').textContent='3D снова доступно.';
  });
} catch(e) {
  console.error(e);
  if(live)live.hidden=true;
  showFallback('3D не запустилось. Здесь крупным планом показаны опоры обеих машин.');
  id('condition').textContent='Не удалось запустить 3D-просмотр. Проверьте автономную копию или перезагрузите страницу.';
}
