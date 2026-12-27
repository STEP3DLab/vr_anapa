import {openModal,onModalCleanup} from './presentation.js';
import {escapeHTML as h} from './archive.js';
import {icon} from './icons.js';

const $=id=>document.getElementById(id);
const prefix='mobot-lab:'+new URL('.',location.href).pathname;
const key=prefix+'views:v1',lightKey=prefix+'studio';
const limit=24;

function load(){
  const data=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(data))throw Error('Unreadable views');
  return data.filter(v=>typeof v?.name==='string' && typeof v.query==='string' &&
    /^\?model=198[67](?:&|$)/.test(v.query) && typeof v.thumbnail==='string' &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.thumbnail));
}
function snapshot(viewer,light){
  const source=$('surface').querySelector('canvas'),canvas=document.createElement('canvas');
  canvas.width=source.width;canvas.height=source.height;
  const c=canvas.getContext('2d');
  if(!c||!canvas.width||!canvas.height)return;
  const w=canvas.width,ht=canvas.height;
  c.save();
  c.scale(w,ht);
  const bg=c.createRadialGradient(.5,.4,0,.5,.4,.73);
  bg.addColorStop(0,light?'#ffffff':'#42586d');
  bg.addColorStop(1,light?'#c5d3e2':'#142940');
  c.fillStyle=bg;c.fillRect(0,0,1,1);c.restore();
  if(viewer.copyFrame(c,0,0,w,ht))return canvas;
}
function thumbnail(canvas){
  const small=document.createElement('canvas');
  small.width=192;small.height=Math.min(192,Math.round(canvas.height*192/canvas.width));
  small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);
  return small.toDataURL('image/jpeg',.78);
}
function download(canvas,scene,status){
  canvas.toBlob(blob=>{
    if(!blob){status.textContent='Не удалось создать PNG.';return}
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='Mobot-'+scene.year+'-'+scene.version+'.png';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },'image/png');
}

export function setupViewLibrary({viewer,stopDemo,getScene}){
  let light=false;
  const lamp=$('stageLight');
  function setLight(on){
    light=on;
    viewer.setStudio(light);
    $('stage').classList.toggle('studio',light);
    lamp.setAttribute('aria-pressed',String(light));
    lamp.title=light?'Тёмный фон':'Светлый фон';
    lamp.innerHTML=icon(light?'moon':'sun');
    try{localStorage.setItem(lightKey,light?'1':'0')}catch{}
  }
  try{setLight(localStorage.getItem(lightKey)==='1')}catch{setLight(false)}
  lamp.hidden=false;lamp.onclick=()=>setLight(!light);

  function open(){
    stopDemo();
    const scene=getScene(),query=new URL(scene.url).search;
    const canvas=snapshot(viewer,light);
    const title=scene.title+' · '+scene.version;
    openModal('Мои ракурсы',`
      <section class="view-library">
        <h2>Сохранить ракурс</h2>
        <div class="view-preview">
          <div id="viewPreview"></div>
          <form id="viewForm">
            <label for="viewName">Название</label>
            <input id="viewName" maxlength="64" autocomplete="off" value="${h(title)}">
            <div class="view-buttons">
              <button id="saveView" type="submit" class="major">Сохранить</button>
              <button id="saveFrame" type="button" class="secondary">${icon('download')}PNG</button>
            </div>
          </form>
        </div>
        <p>Поза, ракурс и версия модели останутся в этом браузере. На снимке PNG будет только 3D-сцена.</p>
        <div id="viewFeedback" role="status"></div>
        <ul id="savedViews" aria-label="Сохранённые ракурсы"></ul>
      </section>`);
    const status=$('viewFeedback'),list=$('savedViews'),name=$('viewName');
    const storageError=()=>{
      status.textContent='Сохранение недоступно. Проверьте разрешение на хранение данных или свободное место в браузере.';
    };
    const sync=()=>{
      let entries;
      try{entries=load()}catch{storageError();$('saveView').disabled=true;return}
      list.replaceChildren();
      for(const entry of entries){
        const li=document.createElement('li');
        // Restore only the query. A stored string can never change origin or path.
        const url=new URL(location.href);url.search=entry.query;url.hash='modelView';
        li.innerHTML=`<a><img alt=""><span></span></a><button type="button" class="icon">${icon('x')}</button>`;
        const anchor=li.querySelector('a'),remove=li.querySelector('button');
        anchor.href=url.href;
        anchor.querySelector('img').src=entry.thumbnail;
        anchor.querySelector('span').textContent=entry.name;
        anchor.onclick=e=>{
          if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
          e.preventDefault();
          setLight(entry.light===true);
          // If only the hash differs the browser would skip reloading the pose.
          if(location.search===url.search){history.replaceState(null,'',url);location.reload()}
          else location.assign(url.href);
        };
        remove.title='Удалить ракурс «'+entry.name+'»';remove.setAttribute('aria-label',remove.title);
        remove.onclick=()=>{
          if(!confirm(remove.title+'?'))return;
          try{
            const remaining=load().filter(v=>v.query!==entry.query);
            localStorage.setItem(key,JSON.stringify(remaining));
            sync();status.textContent='Ракурс удалён.';name.focus();
          }catch{storageError()}
        };
        list.append(li);
      }
    };
    if(canvas){
      $('viewPreview').append(canvas);
      $('saveFrame').onclick=()=>download(canvas,scene,status);
    }else{
      $('saveView').disabled=$('saveFrame').disabled=true;
      status.textContent='Кадр недоступен. Перезагрузите страницу для восстановления 3D.';
    }
    name.onfocus=()=>name.select();
    $('viewForm').onsubmit=e=>{
      e.preventDefault();
      if(!canvas)return;
      try{
        const all=load(),rest=all.filter(v=>v.query!==query);
        if(rest.length>=limit){status.textContent='Уже сохранено '+limit+' ракурса. Удалите один, чтобы добавить новый.';return}
        const entry={name:name.value.trim()||title,query,light,thumbnail:thumbnail(canvas)};
        localStorage.setItem(key,JSON.stringify([entry,...rest]));
        sync();status.textContent=all.length===rest.length?'Ракурс сохранён.':'Ракурс обновлён.';
      }catch{storageError()}
    };
    sync();
    const watch=e=>{if(e.key===key)sync()};
    window.addEventListener('storage',watch);
    onModalCleanup(()=>window.removeEventListener('storage',watch));
  }
  for(const id of ['myViews','footerViews']){$(id).hidden=false;$(id).onclick=open}
}
