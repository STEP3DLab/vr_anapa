import {registrations,landmarkDifferences} from './registrations.js';
import {photoProjections} from './photo-projection.js';
import {photoProjectionNotes} from './photo-projection-notes.js';
import {createPhotoOverlayRenderer} from './photo-overlay-renderer.js';
import {normalizePhotoOverlay} from './scene-link.js';
import {escapeHTML as h} from './archive.js';
import {setupLinkSharing} from './presentation.js';

const roleLabels={fit:'Подбор ракурса',pose:'Подбор позы',shape:'Выбор формы',check:'Проверка в этом ракурсе'};
const number=n=>n.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});

export function openPhotoOverlay({key,photo,initial,openModal,onModalCleanup,onChange,getLink,closed}) {
  const projection=photoProjections[key],registration=registrations[key],notes=photoProjectionNotes[key];
  if(!projection||!registration?.overlay||!notes)return false;
  const [width,height]=projection.sourceSize,overlay=registration.overlay;
  const differences=landmarkDifferences(overlay);
  let state=normalizePhotoOverlay(initial),renderer,observer,disposed=false,imageReady=false,graphicsReady=false,imageError=false,graphicsError=false;
  if(state.point!==null&&state.point>=differences.length)state.point=null;
  const code=projection.year===1986?'v7':'v23';
  openModal('НАЛОЖЕНИЕ ПО АРХИВНОМУ КАДРУ · '+projection.year+' · '+code,
    '<h2>Модель поверх фотографии</h2><p class="projection-caption">'+h(photo.title)+' · принятая '+code+'</p>'+
    '<div class="projection-layout"><section class="projection-visual" aria-label="Фотография и проекция модели">'+
      '<div class="projection-stage" id="projectionStage"><div class="projection-clip" id="projectionClip"><div class="projection-plane" id="projectionPlane">'+
        '<img id="projectionPhoto" src="'+h(photo.file)+'" alt="'+h(photo.title)+'"><div id="projectionModel"></div>'+projectionSVG(overlay)+
      '</div></div><span class="projection-view-label" id="projectionViewLabel">Совмещение</span></div>'+
      '<p class="projection-key"><span><b class="projection-blue"></b>Голубая поверхность — 3D-модель</span><span>Фото и модель кадрируются вместе</span></p><p id="projectionStatus" role="status"></p>'+
    '</section><section class="projection-controls" aria-label="Настройки наложения">'+
      '<div class="projection-layers" role="group" aria-label="Показать слои"><button data-projection-layer="photo">Фото</button><button data-projection-layer="blend">Наложение</button><button data-projection-layer="model">Модель</button></div>'+
      '<label class="projection-range-label" for="projectionOpacity">Видимость 3D <output id="projectionValue" for="projectionOpacity"></output></label><input id="projectionOpacity" type="range" min="0" max="100" step="1">'+
      '<label class="select-title" for="projectionPoint">Крупный план ориентира</label><select id="projectionPoint"><option value="all">Весь кадр</option>'+differences.map((d,i)=>'<option value="'+i+'">'+h(d.label)+'</option>').join('')+'</select>'+
      '<button id="projectionFull" class="secondary">Вернуть весь кадр</button><label class="projection-marks"><input id="projectionPoints" type="checkbox"> Показать ориентиры</label>'+
      '<p class="projection-point-key" id="projectionPointKey" hidden>Круг — отметка на фото. Крест — проекция модели. Пунктир соединяет пару.</p>'+
      '<div id="projectionDetail" class="projection-detail" aria-live="polite"><h3 id="projectionDetailTitle"></h3><span id="projectionRole" class="projection-role"></span><p id="projectionDetailNote"></p><p id="projectionDistance"></p></div>'+
    '</section></div>'+
    '<div class="projection-evidence"><p>'+h(notes.basis)+'</p><p>'+h(notes.caution)+'</p><p>Камера и поза взяты из сохранённого исследования. При изменении размера окна или выборе крупного плана они остаются прежними. Расхождение на снимке не переводится в миллиметры.</p></div>'+
    '<details class="projection-details"><summary>Источники и метод совмещения</summary><div class="projection-sources">'+notes.sources.map(source=>'<a href="'+h(source.href)+'" target="_blank" rel="noopener">'+h(source.label)+'</a>').join('')+'<a href="'+h(photo.original)+'" target="_blank" rel="noopener">Полный архивный кадр</a></div></details>'+
    '<details class="projection-details"><summary>Ссылка на это наложение</summary><p>Сохраняет снимок, слой, видимость модели, ориентир и разметку. Исходная геометрия и параметры камеры остаются прежними.</p><label class="select-title" for="projectionURL">Адрес наложения</label><input id="projectionURL" class="url-field" type="url" readonly><button id="projectionCopy" class="modal-action">Скопировать ссылку</button><p id="projectionCopyStatus" role="status"></p></details>',
    'Наложение модели на архивную фотографию');
  const $=id=>document.getElementById(id),dialog=$('dialog'),stage=$('projectionStage'),clip=$('projectionClip'),plane=$('projectionPlane');
  dialog.classList.add('projection-dialog');
  function selectedBox() {
    if(state.point===null)return {x:0,y:0,width,height};
    const label=differences[state.point].label;
    const points=overlay.points.filter(p=>p.label===label).map(p=>({x:p.x*width/overlay.width,y:p.y*height/overlay.height}));
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const w=Math.min(width,Math.max(width*.3,(x1-x0)*1.8+width*.08));
    const ht=Math.min(height,Math.max(height*.26,(y1-y0)*1.8+height*.08));
    return {x:Math.max(0,Math.min(width-w,(x0+x1-w)/2)),y:Math.max(0,Math.min(height-ht,(y0+y1-ht)/2)),width:w,height:ht};
  }
  function layout() {
    if(disposed)return;
    const box=selectedBox();
    stage.style.setProperty('--projection-aspect',String(box.width/box.height));
    const scale=Math.min(stage.clientWidth/box.width,stage.clientHeight/box.height);
    if(!Number.isFinite(scale)||scale<=0)return;
    Object.assign(clip.style,{width:box.width*scale+'px',height:box.height*scale+'px',left:(stage.clientWidth-box.width*scale)/2+'px',top:(stage.clientHeight-box.height*scale)/2+'px'});
    Object.assign(plane.style,{width:width*scale+'px',height:height*scale+'px',left:-box.x*scale+'px',top:-box.y*scale+'px'});
  }
  function status() {
    if(disposed)return;
    $('projectionStatus').textContent=imageError?'Архивный снимок не загрузился. Повторно откройте наложение или полный кадр в источниках.':
      graphicsError?'3D-слой временно недоступен. Закройте окно и повторите попытку.':
      !imageReady?'Архивный снимок загружается…':!graphicsReady?'3D-слой загружается…':'';
  }
  function update() {
    if(disposed)return;
    $('projectionPhoto').style.visibility=state.layer==='model'?'hidden':'visible';
    $('projectionModel').style.opacity=state.layer==='photo'?'0':state.layer==='model'?'1':String(state.opacity/100);
    $('projectionViewLabel').textContent={photo:'Архивный снимок',blend:'Фото + проекция '+code,model:'Проекция '+code}[state.layer];
    for(const button of dialog.querySelectorAll('[data-projection-layer]'))button.setAttribute('aria-pressed',String(button.dataset.projectionLayer===state.layer));
    $('projectionOpacity').value=String(state.opacity);$('projectionValue').value=state.opacity+'%';
    $('projectionOpacity').setAttribute('aria-valuetext',state.opacity+'% видимости модели');
    $('projectionOpacity').disabled=state.layer!=='blend';
    $('projectionPoint').value=state.point===null?'all':String(state.point);
    $('projectionPoints').checked=state.marks;$('projectionPoints').disabled=state.layer!=='blend';
    $('projectionMarks').toggleAttribute('hidden',!(state.marks&&state.layer==='blend'));
    $('projectionPointKey').hidden=!(state.marks&&state.layer==='blend');
    for(const group of $('projectionMarks').querySelectorAll('[data-landmark]'))group.style.opacity=state.point===null||Number(group.dataset.landmark)===state.point?'1':'.2';
    const difference=state.point===null?null:differences[state.point],role=difference&&notes.roles[difference.label];
    $('projectionDetailTitle').textContent=difference?.label||'Как читать совмещение';
    $('projectionRole').hidden=!role;$('projectionRole').textContent=role?roleLabels[role.role]:'';
    $('projectionDetailNote').textContent=role?.note||'Меняйте видимость модели или переключайте слои. Выберите ориентир, чтобы рассмотреть обе отметки крупным планом и узнать, как эту точку использовали в исследовании.';
    $('projectionDistance').hidden=!difference;
    $('projectionDistance').textContent=difference?'Расхождение отметок: '+number(difference.pixels)+' px · '+number(difference.percentWidth)+'% ширины копии кадра.':'';
    layout();onChange?.({...state});
    setupLinkSharing(getLink(),{input:$('projectionURL'),copy:$('projectionCopy'),status:$('projectionCopyStatus')});
    $('projectionCopyStatus').textContent='';
  }
  const image=$('projectionPhoto');
  image.onload=()=>{imageError=false;imageReady=true;status()};
  image.onerror=()=>{imageError=true;status()};
  imageReady=image.complete&&image.naturalWidth>0;
  try {
    renderer=createPhotoOverlayRenderer($('projectionModel'),key,{onState(event){
      graphicsReady=event.status==='ready';graphicsError=event.status==='lost';status();
    }});
  } catch(error) {
    graphicsReady=false;graphicsError=true;status();
  }
  for(const button of dialog.querySelectorAll('[data-projection-layer]'))button.onclick=()=>{state.layer=button.dataset.projectionLayer;update()};
  $('projectionOpacity').oninput=event=>{state.opacity=Number(event.target.value);update()};
  $('projectionPoint').onchange=event=>{state.point=event.target.value==='all'?null:Number(event.target.value);if(state.point!==null){state.marks=true;state.layer='blend';}update()};
  $('projectionPoints').onchange=event=>{state.marks=event.target.checked;update()};
  $('projectionFull').onclick=()=>{state.point=null;update()};
  observer=new ResizeObserver(layout);observer.observe(stage);update();
  if(renderer)status();
  onModalCleanup(()=>{
    disposed=true;observer.disconnect();image.onload=null;image.onerror=null;renderer?.dispose();dialog.classList.remove('projection-dialog');closed?.();
  });
  return true;
}

function projectionSVG(overlay) {
  const {width,height}=overlay,size=Math.max(width,height)/135;
  const differences=landmarkDifferences(overlay);
  return '<svg id="projectionMarks" class="projection-marks-svg" viewBox="0 0 '+width+' '+height+'" preserveAspectRatio="none" role="img" aria-label="Отметки фотографии и проекции модели" hidden>'+differences.map((difference,i)=>{
    const photo=overlay.points.find(p=>p.label===difference.label&&p.kind==='photo');
    const model=overlay.points.find(p=>p.label===difference.label&&p.kind==='model');
    return '<g data-landmark="'+i+'"><title>'+h(difference.label)+'</title><path class="projection-gap" d="M '+photo.x+' '+photo.y+' L '+model.x+' '+model.y+'"/><circle class="projection-picked" cx="'+photo.x+'" cy="'+photo.y+'" r="'+size*.75+'"/><path class="projection-cross" d="M '+(model.x-size)+' '+model.y+' h '+size*2+' M '+model.x+' '+(model.y-size)+' v '+size*2+'"/></g>';
  }).join('')+'</svg>';
}
