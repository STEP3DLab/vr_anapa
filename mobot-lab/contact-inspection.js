import {createViewer} from './viewer.js';
import {createLoaderContactScene} from './contact-scene.js';
import {escapeHTML as h} from './archive.js';
import {setupLinkSharing} from './presentation.js';

// Reproducible example from the independent 30.11.2026 loader audit.
// This is a pose of the conditional digital model, not a recorded operation.
export const loaderContactExample=Object.freeze({yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0});

export function openContactInspection({model,tool,definition,report,pose,openModal,onModalCleanup,getLink,closed}) {
  if(report?.status!=='confirmed'||!report.witness)return false;
  const witness=report.witness;
  const snapshot=createLoaderContactScene(model,tool,witness);
  if(!snapshot)return false;
  const cylinderLabel=witness.cylinder.endsWith('housing')?'Корпус привода погрузчика':'Внутренний цилиндр привода погрузчика';
  const source='./photo-observations.html?detail=front_external_unit&photo=';
  const angles=definition.joints.filter(([key])=>key!=='track').map(([key,label])=>'<div><dt>'+h(label)+'</dt><dd>'+h(String(pose[key]))+'°</dd></div>').join('');
  openModal('ОСМОТР ПЕРЕСЕЧЕНИЯ · 1987 · '+definition.code,
    '<h2>Где пересекаются детали</h2><p class="contact-lead">В этой позе найдена точка поверхности рабочего органа внутри условного цилиндрического узла погрузчика.</p>'+
    '<div class="contact-layout"><section class="contact-visual" aria-label="Трёхмерный осмотр пересечения">'+
      '<div class="contact-scene"><div id="contactSurface" class="contact-surface"></div><span id="contactPoint" class="contact-point" hidden aria-hidden="true"><span>Точка пересечения</span></span><span class="contact-scene-label" id="contactSceneLabel">Выделенная пара</span></div>'+
      '<div class="contact-controls" role="group" aria-label="Область осмотра"><button id="contactPair" aria-pressed="true">Пара деталей</button><button id="contactContext" aria-pressed="false">Вся машина</button><button id="contactFit" aria-label="Вписать пересечение">Вписать</button></div>'+
      '<p id="contactHelp" class="contact-help">Перетащите для вращения. Колесо или жест двумя пальцами — масштаб. Стрелки — поворот, + и − — масштаб, Home — общий вид.</p><p id="contactStatus" class="contact-status" role="status"></p>'+
    '</section><section class="contact-explanation" aria-label="Найденная пара">'+
      '<ul class="contact-legend"><li><span class="contact-swatch tool" aria-hidden="true"></span><span><strong>Рабочий орган</strong>'+h(witness.targetLabel)+'</span></li><li><span class="contact-swatch loader" aria-hidden="true"></span><span><strong>Погрузчик</strong>'+h(cylinderLabel)+'<small>Условная геометрия реконструкции</small></span></li></ul>'+
      '<p>Метка показывает найденную точку даже за непрозрачной деталью. Это первая подтверждённая пара; другие пересечения в этой позе могут оставаться вне осмотра.</p>'+
      '<p class="contact-caution">Результат относится к цифровой модели. По нему нельзя заключить, что детали исторической машины сталкивались.</p>'+
      '<h3>Сопоставить с архивом</h3><p>На двух снимках различимы светлые наружные корпуса. Их назначение, оси и скрытые крепления остаются неустановленными.</p>'+
      '<div class="contact-sources"><a href="'+source+'1987-before-dispatch" target="_blank" rel="noopener">Перед отправкой · деталь на фото</a><a href="'+source+'1987-snow-side" target="_blank" rel="noopener">На снегу · деталь на фото</a></div>'+
    '</section></div>'+
    '<details class="contact-details"><summary>Поза и границы проверки</summary><dl class="contact-angles">'+angles+'</dl><p>Проверена текущая поза: поверхность выбранного рабочего органа относительно четырёх условных цилиндрических частей приводов погрузчика. Обратное вложение объёмов, все остальные пары и непрерывная траектория не проверены. Масштаб не привязан к обмеру оригинала.</p></details>'+
    '<details class="contact-details"><summary>Ссылка на эту проверку</summary><p>Ссылка сохраняет версию, инструмент и позу, затем заново проверяет пересечение. Осмотр откроется, если точка подтверждена.</p><label class="select-title" for="contactURL">Адрес проверки</label><input id="contactURL" class="url-field" type="url" readonly><button id="contactCopy" class="modal-action">Скопировать ссылку</button><p id="contactCopyStatus" role="status"></p></details>',
    'Осмотр пересечения деталей');
  const $=id=>document.getElementById(id),dialog=$('dialog'),surface=$('contactSurface'),point=$('contactPoint');
  dialog.classList.add('contact-dialog');
  let viewer=null,context=false,disposed=false,graphicsLost=false;
  function markPoint() {
    if(disposed||graphicsLost){point.hidden=true;return;}
    const position=viewer?.project(snapshot.pointAnchor);
    point.hidden=!position;
    if(position){point.style.left=position[0]+'%';point.style.top=position[1]+'%';}
  }
  function fit() {
    if(context)viewer?.frame('iso');
    else viewer?.frame('iso',{bounds:snapshot.pairBounds,zoom:1.1});
    markPoint();
  }
  function setContext(value) {
    context=value;snapshot.setContext(context);
    $('contactPair').setAttribute('aria-pressed',String(!context));
    $('contactContext').setAttribute('aria-pressed',String(context));
    $('contactSceneLabel').textContent=context?'Пара в составе машины':'Выделенная пара';
    fit();
  }
  function fail() {
    graphicsLost=true;
    point.hidden=true;
    $('contactStatus').textContent='3D-осмотр временно недоступен. Закройте окно и повторите осмотр. Описание найденной пары сохранено.';
  }
  try {
    viewer=createViewer(surface,{
      get:()=>({root:snapshot.root,year:1987,name:'Осмотр пересечения',ground:snapshot.groundY}),
      drawn(){if(graphicsLost){graphicsLost=false;$('contactStatus').textContent='';}markPoint();},
      cameraChanged:markPoint,viewChanged:markPoint,contextLost:fail,picked(){},ended(){}
    },{xr:false});
    viewer.select(snapshot,{side:definition.side,ground:definition.ground,groups:()=>({})});
    const canvas=surface.querySelector('canvas');
    canvas.setAttribute('aria-label','Вращаемая пара пересекающихся деталей');
    canvas.setAttribute('aria-describedby','contactHelp');
    setContext(false);
  } catch(error) {
    viewer?.dispose();viewer=null;fail();
    for(const id of ['contactPair','contactContext','contactFit'])$(id).disabled=true;
  }
  $('contactPair').onclick=()=>setContext(false);
  $('contactContext').onclick=()=>setContext(true);
  $('contactFit').onclick=fit;
  setupLinkSharing(getLink(),{input:$('contactURL'),copy:$('contactCopy'),status:$('contactCopyStatus')});
  onModalCleanup(()=>{
    if(disposed)return;disposed=true;
    // Geometry is shared with the accepted exhibit; only snapshot-owned
    // materials and the witness marker are disposed by snapshot.dispose().
    viewer?.dispose();snapshot.dispose();dialog.classList.remove('contact-dialog');closed?.();
  });
  return true;
}
