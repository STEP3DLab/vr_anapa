import * as T from './engine/three.module.min.js';
import {machines, demonstrations, workshopLoaderPose} from './catalog.js';
import {modelPoster} from './editions.js';
import {createViewer} from './viewer.js';
import {escapeHTML as h} from './archive.js';
import {orientComparisonCamera,CURRENT_EDITION} from './scene-link.js';
import {setupLinkSharing,putQR} from './presentation.js';

function comparisonImage(years,viewers,staticPanes,definitions,sharedScale) {
  const views=years.map(year=>{
    const panel=document.getElementById('dual-'+year);
    const still=staticPanes.get(year);
    return {year,width:panel.clientWidth,height:panel.clientHeight,view:still?null:viewers.get(year),still};
  });
  if(views.some(v=>!v.width||!v.height||(!v.view&&!readyStill(v.still))))return null;
  const width=1640,padding=48,gap=24,top=139,panelWidth=(width-2*padding-gap)/2;
  const factor=Math.min(panelWidth/Math.max(...views.map(v=>v.width)),650/Math.max(...views.map(v=>v.height)));
  const panelHeight=Math.ceil(factor*Math.max(...views.map(v=>v.height)));
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=top+panelHeight+92;
  const c=canvas.getContext('2d');if(!c)return null;
  c.fillStyle='#f7f9fe';c.fillRect(0,0,width,canvas.height);
  c.fillStyle='#10274c';c.font='bold 38px system-ui,sans-serif';
  c.fillText('Два «Мобота»: сравнение 3D-реконструкций',padding,62);
  for(const [i,v] of views.entries()){
    const x=padding+i*(panelWidth+gap);
    c.fillStyle='#153568';c.font='bold 25px system-ui,sans-serif';
    const name=v.year===1986?'Ч-ХВ':'Ч-ХВ-2';
    c.fillText(name+' · '+v.year+' · '+definitions[v.year].code,x,116,panelWidth);
    const bg=c.createLinearGradient(0,top,0,top+panelHeight);
    bg.addColorStop(0,'#1d416f');bg.addColorStop(1,'#0c1b38');
    c.fillStyle=bg;c.fillRect(x,top,panelWidth,panelHeight);
    const w=v.width*factor,h=v.height*factor;
    if(v.still){
      const img=v.still.img;
      const fit=Math.min(panelWidth/img.naturalWidth,panelHeight/img.naturalHeight);
      const iw=img.naturalWidth*fit,ih=img.naturalHeight*fit;
      c.drawImage(img,x+(panelWidth-iw)/2,top+(panelHeight-ih)/2,iw,ih);
    }else if(!v.view.copyFrame(c,x+(panelWidth-w)/2,top+(panelHeight-h)/2,w,h))return null;
    if(staticPanes.size){
      const note=v.still?v.still.caption.textContent:'Интерактивная 3D-модель';
      c.font='bold 17px system-ui,sans-serif';
      c.fillStyle='#10274c';c.fillRect(x+12,top+12,Math.min(c.measureText(note).width+22,panelWidth-24),29);
      c.fillStyle='#ffffff';c.fillText(note,x+23,top+33,panelWidth-43);
    }
  }
  c.fillStyle='#284260';c.font='20px system-ui,sans-serif';
  c.fillText(staticPanes.size?'Есть стоп-кадры. На этом изображении общий масштаб не применяется.':sharedScale?'Один масштаб цифровых моделей. Размеры оригиналов не подтверждены.':'Каждая 3D-модель вписана в своё окно. Масштаб изображений может различаться.',padding,top+panelHeight+39,width-2*padding);
  c.font='17px system-ui,sans-serif';
  c.fillText('Оригиналы: МВТУ им. Н. Э. Баумана · 3D: Технопарк РГСУ · step3dlab.github.io/vr_anapa/mobot-lab/',padding,top+panelHeight+67,width-2*padding);
  return canvas;
}

const readyStill=entry=>!!(entry?.img.complete&&entry.img.naturalWidth>0&&entry.img.naturalHeight>0);

// Both panes reuse the main laboratory's selected factories and keep independent poses.
export function openDual({openModal, onModalCleanup, select, getLink, cameras, onSnapshot, closed, definitions=machines, study=false}) {
  const years=[1986,1987], viewers=new Map(), models=new Map(), poses=new Map(), contextFallbacks=new Map();
  let syncing=false, disposed=false, animation=0;
  const staticPanes=new Map();
  const current=study===CURRENT_EDITION||study==='v30-v43';
  const fieldPair=current||['profile','contour','exterior','plate-edges','photo-details','folds-frame','boom-lift','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit'].includes(study);
  const exhibit=current||study==='archive-audit';
  // These exact versions were rendered for the five-view offline exhibit.
  const stillCodes=study===CURRENT_EDITION?{1986:'v31',1987:'v44'}:current?{1986:'v30',1987:'v43'}:{1986:'v29a',1987:'v41'};
  const title=exhibit?'Два «Мобота» рядом':study?'Две опытные версии рядом':'Два робота рядом';
  const guides={
    iso:'Сравните силуэт первой машины с решётчатой стрелой и второй с широким передним ковшом.',
    side:'Сравните профиль стрелы, её опору и положение рабочего органа. Ковши направлены вправо на обеих моделях.',
    opposite:'Обратный борт обеих машин. Сравните катки и подвод кабеля. Ковши теперь направлены влево.',
    front:'Сравните форму передних ковшей. Для сравнения ширины цифровых моделей включите один масштаб.',
    top:'Сравните, где на моделях размещены телекамеры. Конструкция креплений восстановлена по снимкам.'
  };
  const views=exhibit?[['iso','Общий вид'],['side','Стрела · сбоку'],['opposite','Другой борт'],['front','Ковш · спереди'],['top','Камеры · сверху']]:[['iso','Общий'],['side','Сбоку'],['front','Спереди'],['top','Сверху']];
  const initialPreset=cameras?(exhibit&&Object.hasOwn(guides,cameras.preset)?cameras.preset:'saved'):'iso';
  openModal(study?'ОПЫТНЫЕ ВЕРСИИ':'ДВЕ МАШИНЫ', '<h2>'+title+'</h2>'+(exhibit?'<p class="dual-exhibit-intro">Ч-ХВ, 1986 и Ч-ХВ-2, 1987. Выберите узел, чтобы увидеть обе машины с одной стороны.</p>':fieldPair?'<p>'+(study==='archive-audit'?'Сравните закраины подвеса Ч-ХВ и колёса цеховой машины Ч-ХВ-2. ':study==='joint-marks'?'У Ч-ХВ видны стержень и нижняя планка за стойкой. На ближнем рычаге Ч-ХВ-2 можно рассмотреть шесть светлых отметок. ':study==='outer-hardware'?'У Ч-ХВ виден наружный корпус за стойкой в двух позах с опущенной стрелой. У Ч-ХВ-2 можно рассмотреть наружные торцы рёбер ближней гусеницы. ':study==='lift-surfaces'?'Ч-ХВ показывает рельеф двух полос над стрелой. У Ч-ХВ-2 видны гильза привода у ковша, верхняя крышка и наружный провод. ':study==='support-frames'?'Ч-ХВ v25a показывает диски правых катков и петлю у оголовка. У Ч-ХВ-2 v37 уточнены ближний рычаг ковша и опорные полки. ':study==='outer-faces'?'У Ч-ХВ v24 видна задняя крышка ходовой, у Ч-ХВ-2 v36 — наружный торец цапфы ковша. ':study==='folds-frame'?'На Ч-ХВ v23a сверены сгибы листов грейфера и ширина втулки. На Ч-ХВ-2 v35 видны четыре головки на полке стойки и закругление окна. ':study==='photo-details'?'Ч-ХВ v22 — 70,26 из 100 по 57 позициям. Ч-ХВ-2 v34 — 70,29 из 100 по 63 позициям. Сравните рёбра закрытого грейфера, скос губок и рисунок на верхней крышке. ':study==='boom-lift'?'Слева опыт зазора пяты v21-exp. Движение стрелы условно. Справа полевая комплектация v33. ':study==='plate-edges'?'Ч-ХВ v20 · 70,26 % по 57 из 61 позиции. Ч-ХВ-2 v33 · 70,25 % по 63 из 66. Сравните верх боковины ковша первой машины и нижний скос губки второй. ':'У Ч-ХВ показаны подвес и концевые щёки стрелы. Ч-ХВ-2 представлен с грейфером и ковшом в комплектации перед отправкой. ')+'<a href="./variants-audit.html#'+study+'">Рендеры до и после, источники и оценки</a>.</p>':study?'<p>У Ч-ХВ видны высокая стойка и бортовой привод погрузчика. У Ч-ХВ-2 молоток закреплён вдоль щеки ковша, грейфер остаётся на стреле.</p>':'')+(exhibit?'':'<p>Поверните любую модель. При связанных ракурсах вторая повторит направление осмотра.</p>')+
    '<div class="dual-toolbar"><label><input id="dualSync" type="checkbox" checked> Связать ракурсы</label>'+(exhibit?'<label><input id="dualScale" type="checkbox" aria-describedby="dualScaleNote"> Один масштаб</label>':'')+'<div role="group" aria-label="Общий ракурс">'+
    views.map(([key,label])=>'<button class="text-btn" data-dual-view="'+key+'"'+(exhibit?' aria-pressed="'+(key===initialPreset)+'"':'')+'>'+label+'</button>').join('')+'</div></div>'+
    (exhibit?'<p id="dualGuide" class="dual-guide" role="status">'+(cameras?'Открыты сохранённые ракурсы. Выберите узел, чтобы сменить вид.':guides.iso)+'</p>':'')+
    '<p id="dualKeyboard" class="evidence-note'+(exhibit?' dual-keyboard-compact':'')+'">С клавиатуры: Tab выбирает модель, стрелки поворачивают её, + и − меняют масштаб, Home возвращает общий вид.</p>'+
    '<div class="dual-grid">'+years.map(year=>'<article class="dual-card"><div class="dual-heading"><div><span class="mini">'+year+' · '+h(definitions[year].code)+'</span><h3>'+h(definitions[year].title)+'</h3></div></div>'+
      '<div id="dual-'+year+'" class="dual-surface" aria-label="Модель '+year+' года"></div><button class="secondary" data-dual-open="'+year+'">Управлять этой машиной</button></article>').join('')+'</div>'+
    '<div class="dual-actions"><button class="secondary" id="dualMotion" aria-pressed="false">Движение обоих роботов</button>'+(exhibit?'<button class="secondary" id="dualPNG" type="button" disabled>Скачать кадр PNG</button>':'')+'<p id="dualStatus" role="status"></p></div>'+
    (current?'<p class="evidence-note dual-exhibit-links"><a href="./1987.html?view=compare&amp;model=1986">Ч-ХВ · фото и 3D</a> · <a href="./1987.html?view=compare&amp;model=1987">Ч-ХВ-2 · фото и 3D</a> · <a href="./?compare=1&amp;pair=archive-audit">Ранние версии v29a и v41</a> · <a href="./joint-audit.html">Грейфер и опора крупным планом</a></p>':exhibit?'<p class="evidence-note dual-exhibit-links"><a href="./variants-audit.html#archive-audit">Архивная сверка и оценки</a> · <a href="./joint-audit.html">Грейфер и опора крупным планом</a> · <a href="./showcase.html">Карточка показа без 3D</a></p>':'')+
    '<p class="evidence-note" id="dualScaleNote">'+(exhibit?'Каждая машина вписана в своё окно. Для сравнения размеров цифровых моделей включите один масштаб. Это не обмер оригиналов.':'Каждая машина вписана в своё окно. Размеры на экране не задают общий физический масштаб.')+'</p>'+
    '<details class="dual-sharing" id="dualShare"><summary>Ссылка на два робота</summary><div class="transfer"><canvas id="dualQR" aria-label="QR-код для открытия двух роботов"></canvas><div><strong>Обе машины на одном экране</strong><p id="dualShareHelp">По умолчанию обе модели откроются в общем виде. Чтобы показать выбранную деталь, сохраните текущие углы и масштаб. Положение механизмов в ссылку не входит.</p></div></div>'+
    '<button id="dualSnapshot" class="secondary" type="button" hidden>Сохранить ракурсы в ссылке</button><p id="dualSnapshotStatus" class="evidence-note" role="status"></p><label class="select-title" for="dualURL">Адрес двух моделей</label><input id="dualURL" class="url-field" type="url" readonly><button id="dualCopy" class="modal-action">Скопировать ссылку</button><p id="dualCopyStatus" role="status"></p></details>', title);
  const dialog=document.getElementById('dialog');dialog.classList.add('dual-dialog');dialog.classList.toggle('profile-pair',fieldPair);dialog.classList.toggle('dual-exhibit',exhibit);
  const status=document.getElementById('dualStatus'), motion=document.getElementById('dualMotion');
  const sharing=document.getElementById('dualShare'), qr=document.getElementById('dualQR');
  const copyStatus=document.getElementById('dualCopyStatus'), sync=document.getElementById('dualSync');
  const scale=document.getElementById('dualScale'), scaleNote=document.getElementById('dualScaleNote');
  let scaleFrame=0;
  const snapshot=document.getElementById('dualSnapshot'), snapshotStatus=document.getElementById('dualSnapshotStatus');
  const png=document.getElementById('dualPNG'), shareHelp=document.getElementById('dualShareHelp');
  let shareLink, drawnLink, pngExport=0, pngBusy=false, selectedPreset=initialPreset;
  if(cameras)sync.checked=cameras.sync;
  function renderQR(){
    if(!sharing.open||disposed||!shareLink||drawnLink===shareLink)return;
    drawnLink=shareLink;putQR(shareLink,qr);
  }
  function share(views){
    shareLink=getLink?.(views);
    sharing.hidden=!shareLink;
    if(!shareLink)return;
    copyStatus.textContent='';
    setupLinkSharing(shareLink,{input:document.getElementById('dualURL'),copy:document.getElementById('dualCopy'),status:copyStatus});
    renderQR();
  }
  if(cameras)snapshotStatus.textContent=cameras.fixedView?'Ссылка открывает выбранный вид без сохранения масштаба.':'Ссылка содержит сохранённые ракурсы.';
  share(cameras);
  sharing.addEventListener('toggle',renderQR);
  function stop() {
    cancelAnimationFrame(animation);animation=0;
    motion.textContent='Движение обоих роботов';motion.setAttribute('aria-pressed','false');
  }
  const livePair=()=>viewers.size===2&&contextFallbacks.size===0;
  const canShareFixed=()=>exhibit&&staticPanes.size>0&&Object.hasOwn(guides,selectedPreset);
  function updateActions(){
    const ready=livePair(), fixed=canShareFixed();
    motion.disabled=!ready;
    snapshot.disabled=!ready&&!fixed;
    snapshot.hidden=viewers.size!==2&&!(exhibit&&staticPanes.size>0);
    snapshot.textContent=fixed?'Сохранить выбранный вид':'Сохранить ракурсы в ссылке';
    shareHelp.textContent=exhibit&&staticPanes.size
      ?'Выберите один из пяти видов и сохраните его в ссылке. Масштаб и положение механизмов не сохраняются.'
      :'По умолчанию обе модели откроются в общем виде. Чтобы показать выбранную деталь, сохраните текущие углы и масштаб. Положение механизмов в ссылку не входит.';
    if(png)png.disabled=pngBusy||!years.every(year=>staticPanes.has(year)
      ?readyStill(staticPanes.get(year)):viewers.has(year));
  }
  function describeComparison(){
    const guide=document.getElementById('dualGuide');
    if(staticPanes.size){
      const stillGuide=selectedPreset==='front'?'Сравните форму передних ковшей.':guides[selectedPreset];
      const fallback=cameras&&['saved',null].includes(selectedPreset)?'Сохранённый ракурс недоступен для стоп-кадра. Показан общий вид.':'Для стоп-кадров доступно пять фиксированных ракурсов.';
      if(guide)guide.textContent=(stillGuide||fallback)+' Стоп-кадры не в одном масштабе. '+(viewers.size?'Настройки 3D сохранятся.':'Выберите ракурс выше.');
      if(scale)scaleNote.textContent='Один масштаб применяется только к 3D, не к стоп-кадрам.';
      return;
    }
    if(guide)guide.textContent=viewers.size===0?'3D недоступно. Ниже показаны кадры текущих реконструкций.':
      selectedPreset==='saved'?'Открыты сохранённые ракурсы. Выберите узел, чтобы сменить вид.':
      presetsGuide(selectedPreset);
    if(scale)scaleNote.textContent=scale.checked?
      'В обоих окнах одна единица цифровой модели занимает одинаковое число пикселей. Размеры оригиналов не подтверждены. Для ручного приближения выключите этот режим.':
      'Каждая машина вписана в своё окно. Для сравнения размеров цифровых моделей включите один масштаб. Это не обмер оригиналов.';
  }
  function presetsGuide(key){
    return key?guides[key]:'Свободный ракурс. Чтобы сравнить одинаковые стороны, выберите один из видов.';
  }
  function paintStatic(year){
    const entry=staticPanes.get(year);if(!entry)return;
    const {img,caption,def}=entry, ordinary=modelPoster(year,def.code);
    const unavailable=()=>{
      img.onerror=null;img.remove();
      caption.textContent='Для '+def.code+' нет стоп-кадра. Для этой версии нужен 3D.';
      caption.classList.add('dual-unrendered');
      updateActions();
    };
    // Do not place a different reconstruction beneath the requested revision's heading.
    if(ordinary.code!==def.code){unavailable();return;}
    if(!img.parentNode&&caption.parentNode)caption.before(img);
    caption.classList.remove('dual-unrendered');
    const key=Object.hasOwn(guides,selectedPreset)?selectedPreset:'iso';
    const code=ordinary.code.replace('-lab',''), fixed=exhibit&&code===stillCodes[year];
    const label=fixed?views.find(([id])=>id===key)[1]:(def.code==='v21-exp'?'Опытная реконструкция · v21-exp':'Обзорный кадр');
    img.alt=label+': '+def.title+' · '+ordinary.code;
    caption.textContent=fixed?'Стоп-кадр · '+label:label;
    const src=fixed?'./media/five-views/'+year+'-'+code+'-'+key+'.webp':ordinary.src;
    img.onerror=fixed?()=>{img.onerror=unavailable;img.alt='Обзорный кадр: '+def.title+' · '+ordinary.code;caption.textContent='Обзорный кадр';img.src=ordinary.src;updateActions();}:unavailable;
    if(img.getAttribute('src')!==src)img.src=src;
    updateActions();
  }
  function addStatic(year,def){
    const panel=document.createElement('div'),caption=document.createElement('span');
    panel.className='dual-context-poster';
    const img=document.createElement('img');
    img.addEventListener('load',()=>{if(!disposed)updateActions();});
    img.addEventListener('error',()=>{if(!disposed)updateActions();});
    panel.append(img,caption);
    staticPanes.set(year,{img,caption,def});
    paintStatic(year);
    return panel;
  }
  function showContextFallback(year,surface,def){
    if(disposed||contextFallbacks.has(year))return;
    const canvas=surface.querySelector('canvas');
    if([canvas,motion,png,snapshot].includes(document.activeElement))sync.focus({preventScroll:true});
    const panel=addStatic(year,def);
    contextFallbacks.set(year,panel);surface.classList.add('context-paused');surface.append(panel);
    canvas.tabIndex=-1;canvas.setAttribute('aria-hidden','true');
    stop();pngExport++;pngBusy=false;updateActions();describeComparison();
    status.textContent=contextFallbacks.size===2?
      'Оба 3D-вида временно недоступны. Показаны стоп-кадры.':
      'Один 3D-вид временно недоступен. Вместо него показан стоп-кадр.';
  }
  function clearContextFallback(year,surface){
    const panel=contextFallbacks.get(year);
    if(!panel||disposed)return;
    contextFallbacks.delete(year);staticPanes.delete(year);panel.remove();surface.classList.remove('context-paused');
    const canvas=surface.querySelector('canvas');
    canvas.tabIndex=0;canvas.removeAttribute('aria-hidden');updateActions();describeComparison();
    status.textContent=staticPanes.size?
      'Один 3D-вид восстановлен. Второй пока показан стоп-кадром.':
      '3D снова доступно. Можно продолжить сравнение.';
    applyScale();
  }
  function applyScale() {
    if(!scale?.checked||viewers.size!==2||scaleFrame)return;
    scaleFrame=requestAnimationFrame(()=>{
      scaleFrame=0;
      if(disposed||!scale.checked||viewers.size!==2)return;
      const px=Math.min(...Array.from(viewers.values(),view=>view.fittedScale()));
      if(Number.isFinite(px)&&px>0)for(const view of viewers.values())view.setMatchedScale(px);
    });
  }
  function follow(year,state) {
    if(disposed||syncing||!document.getElementById('dualSync')?.checked)return;
    const other=year===1986?1987:1986, target=viewers.get(other);
    if(!target)return;
    syncing=true;
    // The accepted scenes have opposite longitudinal orientations.
    target.frame(null,orientComparisonCamera(state,machines[year].side,machines[other].side));
    syncing=false;applyScale();
  }
  for(const year of years) {
    const surface=document.getElementById('dual-'+year), def=definitions[year];
    const accessibleName=def.title+', '+year+' год';
    let view;
    try {
      const model=def.create(T), combined=study===true&&year===1987;
      if(combined)model.mechanisms.setWorkTool('breaker-loader');
      const pose={...(combined?workshopLoaderPose:def.initial)};
      def.pose(model,pose);poses.set(year,pose);models.set(year,model);
      view=createViewer(surface,{
        get:()=>({root:model.root,year,name:def.title,ground:def.ground}),
        contextLost(){showContextFallback(year,surface,def);},
        drawn(){clearContextFallback(year,surface);}, ended(){}, picked(){}, viewChanged(key){
          if(exhibit&&!syncing&&key===null){
            setPreset(null);
            if(scale?.checked){
              const state=view.capture();
              syncing=true;
              try{view.frame(null,{direction:state.direction,up:state.up});}finally{syncing=false;}
            }
          }
          applyScale();
        }, cameraChanged:state=>follow(year,state)
      },{xr:false});
      const canvas=surface.querySelector('canvas');
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label','3D-модель: '+accessibleName);
      canvas.setAttribute('aria-describedby','dualKeyboard');
      viewers.set(year,view);syncing=true;view.select(model,def);
      if(cameras?.[year])view.frame(null,cameras[year]);
      else if(exhibit&&cameras?.fixedView)framePreset(year,view,selectedPreset);
      syncing=false;
    } catch(error) {
      view?.dispose({models:true});viewers.delete(year);models.delete(year);
      surface.replaceChildren(addStatic(year,def));
      status.textContent='3D недоступно. Вместо него показаны подписанные стоп-кадры.';
    } finally {syncing=false;}
  }
  const guide=document.getElementById('dualGuide');
  function framePreset(year,view,key){
    if(key==='opposite')view.frame(key,{direction:[0,.007,-definitions[year].side]});
    else view.frame(key);
  }
  function setPreset(key){
    if(!guide)return;
    selectedPreset=key;
    for(const b of dialog.querySelectorAll('[data-dual-view]'))b.setAttribute('aria-pressed',String(b.dataset.dualView===key));
    for(const year of staticPanes.keys())paintStatic(year);
    updateActions();describeComparison();
  }
  for(const button of dialog.querySelectorAll('[data-dual-view]')){
    if(exhibit)button.disabled=viewers.size===0&&staticPanes.size!==2;
    button.onclick=()=>{
      const key=button.dataset.dualView;
      syncing=true;try{for(const [year,view] of viewers)framePreset(year,view,key);}
      finally{syncing=false;}
      setPreset(key);
    };
  }
  if(scale){
    scale.disabled=viewers.size!==2;
    const refreshScale=()=>{
      describeComparison();
      document.getElementById('dualKeyboard').textContent=scale.checked
        ?'С клавиатуры: Tab выбирает модель, стрелки поворачивают её, Home возвращает общий вид. Масштаб подбирается автоматически.'
        :'С клавиатуры: Tab выбирает модель, стрелки поворачивают её, + и − меняют масштаб, Home возвращает общий вид.';
      if(scale.checked)applyScale();
      else for(const view of viewers.values())view.setMatchedScale(null);
    };
    scale.addEventListener('change',refreshScale);
    if(cameras?.sharedScale&&!scale.disabled){scale.checked=true;refreshScale();}
  }
  if(staticPanes.size||cameras?.fixedView)describeComparison();
  document.getElementById('dualSync').onchange=e=>{if(e.target.checked&&viewers.has(1986))follow(1986,viewers.get(1986).capture());};
  for(const button of dialog.querySelectorAll('[data-dual-open]')){
    const year=+button.dataset.dualOpen;
    button.setAttribute('aria-label','Управлять этой машиной: '+machines[year].title+', '+year+' год');
    button.onclick=()=>select(year,poses.get(year));
  }
  snapshot.onclick=()=>{
    if(snapshot.disabled)return;
    if(!livePair()&&canShareFixed()){
      const views={preset:selectedPreset,fixedView:true,sync:true};
      share(views);onSnapshot?.(views);
      snapshotStatus.textContent='Вид сохранён. Можно скопировать ссылку или отсканировать QR-код.';
      return;
    }
    const views={sync:sync.checked,...(scale?.checked?{sharedScale:true}:{}),...(exhibit&&Object.hasOwn(guides,selectedPreset)?{preset:selectedPreset}:{}),1986:viewers.get(1986).capture(),1987:viewers.get(1987).capture()};
    if(views.sharedScale)for(const year of years)views[year].zoom=1;
    share(views);onSnapshot?.(views);
    snapshotStatus.textContent='Ракурсы сохранены. Можно скопировать ссылку или отсканировать QR-код.';
  };
  if(png){
    png.onclick=()=>{
      if(png.disabled)return;
      const token=++pngExport;
      const valid=()=>!disposed&&token===pngExport;
      pngBusy=true;updateActions();applyScale();
      const failed=()=>{
        if(valid()){pngBusy=false;updateActions();status.textContent='Не удалось сохранить кадр. Попробуйте снова или откройте карточку показа без 3D.';}
      };
      requestAnimationFrame(()=>{
        if(!valid())return;
        try{
          const image=comparisonImage(years,viewers,staticPanes,definitions,!!scale.checked);
          if(!image){failed();return;}
          image.toBlob(blob=>{
            if(!valid())return;
            if(!blob){failed();return;}
            const link=document.createElement('a');
            const url=URL.createObjectURL(blob);
            link.href=url;link.download='mobot-1986-1987.png';link.hidden=true;
            document.body.append(link);link.click();link.remove();
            setTimeout(()=>URL.revokeObjectURL(url),30000);
            pngBusy=false;updateActions();status.textContent='Кадр PNG готов.';
          },'image/png');
        }catch{failed();}
      });
    };
  }
  updateActions();
  motion.onclick=()=>{
    if(motion.disabled)return;
    if(animation){stop();return;}
    const start=performance.now();let last=-Infinity;
    motion.textContent='Остановить движение';motion.setAttribute('aria-pressed','true');
    const tick=now=>{
      if(disposed)return;
      const t=Math.min(1,(now-start)/7400),mix=(1-Math.cos(2*Math.PI*t))/2;
      if(now-last>50||t===1){
        for(const year of years){
          const def=definitions[year];
          const path=year===1986?{start:def.initial,end:def.demo}:current?
            {start:def.initial,end:{...def.initial,yaw:-120,arm:-12,wrist:82,claw:18,bucket:19,tip:3,track:75}}:study===true?
            {start:workshopLoaderPose,end:demonstrations.gripper.end}:demonstrations.gripper;
          const pose=Object.fromEntries(Object.entries(path.end).map(([key,value])=>[key,path.start[key]+(value-path.start[key])*mix]));
          if(year===1986 && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit'].includes(study))pose.boom=path.start.boom;
          def.pose(models.get(year),pose);poses.set(year,pose);viewers.get(year).draw();
        }
        last=now;
      }
      if(t<1)animation=requestAnimationFrame(tick);else stop();
    };
    animation=requestAnimationFrame(tick);
  };
  onModalCleanup(()=>{
    disposed=true;stop();cancelAnimationFrame(scaleFrame);for(const view of viewers.values())view.dispose({models:true});
    viewers.clear();models.clear();contextFallbacks.clear();staticPanes.clear();dialog.classList.remove('dual-dialog','profile-pair','dual-exhibit');
    closed?.();
  });
}
