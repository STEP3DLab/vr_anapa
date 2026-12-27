import {icon} from './icons.js';
import {evidence} from './evidence.js';
import {registrations,landmarkDifferences} from './registrations.js';
import {photoKey} from './scene-link.js';
import {photoProjections} from './photo-projection.js';

export const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h = escapeHTML;
const $ = id => document.getElementById(id);
const external = (url,label) => '<a href="'+h(url)+'" target="_blank" rel="noopener">'+h(label)+' ↗</a>';

function overlaySVG(overlay) {
  const {width,height,points,lines=[]} = overlay;
  const size = Math.max(width,height)/145;
  const paths = lines.map(line => '<polyline class="'+(line.kind==='model'?'projected':'picked')+'" points="'+
    line.points.map(p=>p.join(',')).join(' ')+'"><title>'+h(line.label)+'</title></polyline>').join('');
  const dots = points.map(p => {
    const title = '<title>'+h(p.label)+'</title>';
    if (p.kind==='model') return '<path class="projected" d="M '+(p.x-size)+' '+p.y+' h '+2*size+' M '+p.x+' '+(p.y-size)+' v '+2*size+'">'+title+'</path>';
    return '<circle class="picked" cx="'+p.x+'" cy="'+p.y+'" r="'+size*.82+'">'+title+'</circle>';
  }).join('');
  return '<svg class="registration" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Архивные ориентиры и проекция модели">'+paths+dots+'</svg>';
}
function photoImage(photo, marked, enlarged) {
  const reg = registrations[photoKey(photo)];
  return '<div class="photo-frame'+(enlarged?' enlarged':'')+'"><img src="'+h(photo.file)+'" alt="'+h(photo.title)+'">'+
    (marked && reg?.overlay ? overlaySVG(reg.overlay) : '')+'</div>';
}
const legend = '<div class="legend"><span><b class="photo-dot">○</b> Точка на снимке</span><span><b class="model-cross">+</b> Проекция архивной позы</span></div>';

function measurements(overlay) {
  const diffs=landmarkDifferences(overlay);
  const num=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:1,minimumFractionDigits:1});
  if(!diffs.length)return '';
  return '<details class="measurements"><summary>Расхождения по ориентирам ('+diffs.length+')</summary>'+
    '<table><caption>Расстояние между отметкой на снимке и проекцией той же точки. Ширина кадра '+overlay.width+' пикс.</caption>'+
    '<thead><tr><th scope="col">Ориентир</th><th scope="col">Пикс.</th><th scope="col">% ширины</th></tr></thead><tbody>'+
    diffs.map(d=>'<tr><th scope="row">'+h(d.label)+'</th><td>'+num(d.pixels)+'</td><td>'+num(d.percentWidth)+'</td></tr>').join('')+
    '</tbody></table></details>';
}

// The registration SVG and the image use the same object-fit area. Zoom their
// common parent so the landmarks stay aligned during pinch and pan.
function inspectPhoto(initial, step) {
  const view=$('archiveViewport'), frame=view.querySelector('.photo-frame'), image=frame.querySelector('img');
  const pointers=new Map(), limit=(n,max)=>Math.max(-max,Math.min(max,n));
  let {scale=1,x=0,y=0}=initial, swipe, pinch, observer;
  const draw=()=>{
    if(!view.isConnected)return;
    const w=view.clientWidth, h=view.clientHeight;
    if(image.naturalWidth){
      const fit=Math.min(w/image.naturalWidth,h/image.naturalHeight)*scale;
      x=limit(x,Math.max(0,(image.naturalWidth*fit-w)/2));
      y=limit(y,Math.max(0,(image.naturalHeight*fit-h)/2));
    }
    frame.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    view.classList.toggle('zoomed',scale>1);
    $('archiveFit').textContent=Math.round(scale*100)+'%';
    $('archiveMinus').disabled=scale<=1;
    $('archivePlus').disabled=scale>=5;
  };
  function zoom(next,px,py,dx=0,dy=0){
    const bounds=view.getBoundingClientRect();
    const cx=px==null?0:px-bounds.left-bounds.width/2;
    const cy=py==null?0:py-bounds.top-bounds.height/2;
    next=Math.min(5,Math.max(1,next));
    x=next===1?0:cx+(x-cx)*next/scale+dx;
    y=next===1?0:cy+(y-cy)*next/scale+dy;
    scale=next;
    draw();
  }
  $('archiveFit').onclick=()=>zoom(1);
  $('archiveMinus').onclick=()=>zoom(scale/1.5);
  $('archivePlus').onclick=()=>zoom(scale*1.5);
  image.draggable=false;
  image.onload=draw;
  view.ondblclick=e=>zoom(scale>1?1:2.5,e.clientX,e.clientY);
  view.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||scale===1&&e.deltaY>0)return;
    e.preventDefault();
    zoom(scale*Math.exp(-e.deltaY*.002),e.clientX,e.clientY);
  };
  const pair=()=>{
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  view.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return;
    view.setPointerCapture(e.pointerId);
    const point={x:e.clientX,y:e.clientY};
    pointers.set(e.pointerId,point);
    swipe=scale===1&&pointers.size===1?point:null;
    if(pointers.size===2)pinch=pair();
  };
  view.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){
      const p=pair();
      zoom(scale*p.d/pinch.d,pinch.x,pinch.y,p.x-pinch.x,p.y-pinch.y);
      pinch=p;
    }else if(scale>1){
      x+=e.clientX-prev.x;y+=e.clientY-prev.y;draw();
    }
  };
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(swipe&&e.type==='pointerup'){
      const dx=e.clientX-swipe.x;
      if(Math.abs(dx)>Math.max(38,view.clientWidth*.1)&&Math.abs(dx)>Math.abs(e.clientY-swipe.y)*1.6)step(dx<0?1:-1);
    }
    swipe=null;
  };
  view.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const keys={'+':scale*1.5,'=':scale*1.5,'-':scale/1.5,'0':1};
    const pan={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
    if(keys[e.key])zoom(keys[e.key]);
    else if(scale>1&&pan[e.key]){
      x+=pan[e.key][0];y+=pan[e.key][1];draw();
    }else return;
    e.preventDefault();
  };
  if('ResizeObserver' in window){
    observer=new ResizeObserver(draw);observer.observe(view);
  }
  draw();
  return {state:()=>({scale,x,y}),dispose:()=>{observer?.disconnect();image.onload=null}};
}

export function createArchive({openModal, closeModal, compare, overlay}) {
  let filter = 'all', expanded = false, gallery = null;
  const dialog = $('dialog'), announcement = $('galleryAnnouncement');
  const archive = Object.entries(evidence);
  const mountThumb = img => { img.src=img.dataset.thumb; delete img.dataset.thumb; };
  const thumbs = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    for (const entry of entries) if (entry.isIntersecting) {
      mountThumb(entry.target); thumbs.unobserve(entry.target);
    }
  },{rootMargin:'300px 0px'}) : null;
  // Preserve the model's original index when a result set spans two years.
  const entries=archive.flatMap(([year,data]) => data.photos.map((photo,index)=>({
    year:Number(year),photo,index,matched:Boolean(registrations[photoKey(photo)])
  })));
  const normalize=s=>s.toLowerCase().replaceAll('ё','е').replaceAll('3д','3d')
    .replace(/[^a-zа-я0-9]+/g,' ').replace(/ч *(?:хв|вх)(?: *(2)(?= |$))?/g,'чхв$1').trim();
  const search=$('photoQuery');
  search.placeholder='Найти по названию или описанию';
  search.insertAdjacentHTML('afterend',
    '<button id="alignedOnly" type="button" aria-pressed="false">Только с 3D</button>');
  $('archiveCards').insertAdjacentHTML('afterend',
    '<div id="archiveEmpty" hidden><span>Измените запрос или выберите другой год.</span>'+
    '<button type="button" class="secondary">Сбросить фильтры</button></div>');
  const aligned=$('alignedOnly');
  let results=[], inspector;
  function renderCards() {
    const words=normalize(search.value).split(/\s+/);
    const only3D=aligned.getAttribute('aria-pressed')==='true';
    const pool=entries.filter(item=>filter==='all'||String(item.year)===filter);
    results=pool.filter(({photo,year,matched})=>{
      if(only3D&&!matched)return false;
      const model=year===1986?'Ч-ХВ':'Ч-ХВ-2';
      const text=normalize([year,'Мобот',model,photo.title,photo.note,matched?'3d сверка':'архивный кадр'].join(' '));
      return words.every(w=>text.includes(w));
    });
    const collapsible=filter==='all'&&!words[0]&&!only3D;
    const shown=collapsible&&!expanded?results.filter(item=>item.index<2):results;
    $('photoCount').textContent=shown.length?shown.length+' из '+pool.length:'Ничего не найдено';
    $('archiveEmpty').hidden=shown.length>0;
    thumbs?.disconnect();
    $('archiveCards').innerHTML = shown.map(({year,photo,index,matched})=>
      '<button class="photo-card" data-gallery="'+year+'" data-index="'+index+'"><span class="archive-thumb"><img loading="lazy" data-thumb="'+h(photo.file)+'" alt=""><span>'+icon('expand')+'</span></span>'+
      '<span class="photo-card-copy"><small>'+year+(matched?' / '+(year===1986?'Ч-ХВ':'Ч-ХВ-2'):'')+'</small><strong>'+h(photo.title)+'</strong>'+
      '<span class="archive-badge'+(matched?' has-match':'')+'">'+(matched?'Есть 3D-сверка':'Архивный кадр')+'</span></span></button>'
    ).join('');
    $('archiveCards').querySelectorAll('img[data-thumb]').forEach(img=>{if(thumbs)thumbs.observe(img);else mountThumb(img);});
    $('expandArchive').hidden=!collapsible||pool.length<=4;
    $('expandArchive').textContent=expanded?'Свернуть архив':'Все снимки ('+pool.length+')';
    $('expandArchive').setAttribute('aria-expanded',String(expanded));
  }
  aligned.onclick=()=>{
    aligned.setAttribute('aria-pressed',String(aligned.getAttribute('aria-pressed')!=='true'));
    renderCards();
  };
  $('archiveEmpty').querySelector('button').onclick=()=>{
    search.value='';
    aligned.setAttribute('aria-pressed','false');
    $('archiveFilter').querySelector('[data-filter="all"]').click();
    search.focus();
  };
  document.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{
    filter=button.dataset.filter; expanded=false;
    document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    renderCards();
  });
  $('photoQuery').oninput=renderCards;
  $('expandArchive').onclick=()=>{expanded=!expanded;renderCards();if(!expanded)$('archiveTitle').scrollIntoView({block:'start'})};
  $('archiveCards').addEventListener('click',e=>{
    const button=e.target.closest('[data-gallery]');
    if(button) openPhoto(Number(button.dataset.gallery),Number(button.dataset.index),false,results);
  });

  function openPhoto(year,index,showMarks=false,sequence=entries.filter(item=>item.year===year)){
    const pos=sequence.findIndex(item=>item.year===year&&item.index===index);
    if(pos<0)return;
    const photo=sequence[pos].photo,reg=registrations[photoKey(photo)];
    const marked=Boolean(showMarks&&reg?.overlay);
    const same=dialog.open&&gallery?.year===year&&gallery.index===index;
    const stepped=dialog.open&&gallery&&!same;
    const previous=same&&inspector?inspector.state():{};
    inspector?.dispose();
    gallery={year,index};
    const navDisabled=sequence.length===1?' disabled':'';
    openModal('ФОТОАРХИВ  /  '+year,
      '<article class="archive-viewer"><h2>'+h(photo.title)+'</h2>'+
      '<div class="archive-stage" id="archiveViewport" role="group" tabindex="0" title="Двойной щелчок меняет масштаб" aria-label="Снимок. Плюс и минус изменяют масштаб, ноль возвращает вид, стрелки перемещают увеличенный кадр.">'+
      photoImage(photo,marked,true)+'</div>'+
      '<div class="gallery-foot">'+
        '<div class="gallery-nav"><button class="icon" id="prevPhoto" aria-label="Предыдущий снимок"'+navDisabled+'>'+icon('left')+'</button><span>'+(pos+1)+' / '+sequence.length+'</span><button class="icon" id="nextPhoto" aria-label="Следующий снимок"'+navDisabled+'>'+icon('right')+'</button></div>'+
        '<div class="archive-scale"><button id="archiveMinus" aria-label="Уменьшить снимок">'+icon('minus')+'</button><button id="archiveFit" title="Вписать снимок" aria-label="Вписать снимок">100%</button><button id="archivePlus" aria-label="Увеличить снимок">'+icon('plus')+'</button></div>'+
      '</div>'+(marked?legend:'')+
      '<div class="photo-actions">'+(reg?'<button id="galleryCompare" class="modal-action">'+icon('box')+'Сверить с 3D</button>':'')+
      (reg?.overlay?'<button id="galleryMarks" class="secondary" aria-pressed="'+marked+'">'+(marked?'Скрыть разметку':'Показать разметку')+'</button>':'')+'</div>'+
      '<p>'+h(photo.note)+'</p>'+
      '<div class="source-links">'+external(photo.original,'Оригинал')+' '+external(photo.source,'Источник')+'</div>'+
      (marked?'<p class="evidence-note">'+h(reg.note)+'</p>'+measurements(reg.overlay):'')+'</article>', photo.title);
    if(!same)dialog.scrollTop=0;
    if(stepped)announcement.textContent='Снимок '+(pos+1)+' из '+sequence.length+': '+photo.title;
    const step=(delta,focus='archiveViewport')=>{
      if(sequence.length<2)return;
      const next=sequence[(pos+delta+sequence.length)%sequence.length];
      openPhoto(next.year,next.index,showMarks,sequence);
      $(focus).focus({preventScroll:true});
    };
    inspector=inspectPhoto(previous,step);
    $('prevPhoto').onclick=()=>step(-1,'prevPhoto');
    $('nextPhoto').onclick=()=>step(1,'nextPhoto');
    if($('galleryMarks'))$('galleryMarks').onclick=()=>{
      openPhoto(year,index,!marked,sequence);$('galleryMarks').focus({preventScroll:true});
    };
    if($('galleryCompare'))$('galleryCompare').onclick=()=>{closeModal();compare(year,index,marked)};
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open&&$('nextPhoto'))return;
    inspector?.dispose();inspector=null;gallery=null;announcement.textContent='';
  });
  dialog.addEventListener('keydown',e=>{
    if (!gallery || !dialog.open || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target={ArrowLeft:'prevPhoto',ArrowRight:'nextPhoto'}[e.key];
    const button = target && $(target);
    if (button) { e.preventDefault(); button.click(); }
  });

  function renderComparison({year,index,marks,live,select,toggle,restore}) {
    const photos=evidence[year].photos, photo=photos[index], reg=registrations[photoKey(photo)];
    const matches=photos.map((p,i)=>({p,i})).filter(({p})=>registrations[photoKey(p)]);
    const panel=$('panel-photo');
    panel.innerHTML='<label class="select-title" for="photoSelect">Архивный ракурс</label><select id="photoSelect">'+
      matches.map(({p,i})=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+h(p.title)+'</option>').join('')+'</select>'+
      '<button class="photo-zoom" id="photoEnlarge" aria-label="Увеличить архивный снимок">'+photoImage(photo,marks,false)+'<span>'+icon('expand')+'</span></button>'+
      (reg?.overlay?'<label class="overlay-toggle"><input id="overlayToggle" type="checkbox"'+(marks?' checked':'')+'>Разметка на снимке</label>':'')+
      (marks&&reg?.overlay?legend:'')+'<p class="match-note">'+h(reg?.note || photo.note)+'</p>'+
      (live&&overlay&&photoProjections[photoKey(photo)]?'<button class="modal-action projection-open" id="openPhotoOverlay">Наложить 3D на фото</button>':'')+
      '<div class="match-actions"><button class="secondary" id="restorePhoto"'+(live&&reg?'':' disabled')+'>'+icon('reset')+'Вернуть позу по снимку</button>'+external(photo.source,'Источник')+'</div>';
    $('photoSelect').onchange=e=>select(Number(e.target.value));
    $('photoEnlarge').onclick=()=>openPhoto(year,index,marks);
    if ($('overlayToggle')) $('overlayToggle').onchange=e=>toggle(e.target.checked);
    $('restorePhoto').onclick=()=>restore();
    if($('openPhotoOverlay'))$('openPhotoOverlay').onclick=()=>overlay();
  }
  renderCards();
  if ($('archiveCards').childElementCount) {
    for (const id of ['archiveFilter','archiveGuide','archiveSearch']) {
      const control=$(id);
      if (control) control.hidden=false;
    }
    const fallback=$('archiveFallback');
    if (fallback) fallback.hidden=true;
  }
  return {renderComparison,openPhoto};
}
