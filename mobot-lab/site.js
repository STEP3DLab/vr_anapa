import {search} from './directory.js';

const find=s=>document.querySelector(s);
const mount=find('.rgsu-masthead');
const stage=find('.layout .heading .actions');
const opener=document.createElement('button');
opener.type='button';
opener.className='directory-toggle';
opener.setAttribute('aria-label','Поиск по разделам');
opener.setAttribute('aria-haspopup','dialog');
opener.title='Найти раздел · Ctrl K';
opener.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span>Найти раздел</span><kbd>Ctrl K</kbd>';
if(mount)mount.firstElementChild.after(opener);
else if(stage)stage.prepend(opener);
else {
  const host=find('.mast>div')||find('header nav')||find('header>div')||find('header');
  if(find('.sheet'))find('.sheet').before(opener);
  else if(host)host.append(opener);
  else document.body.prepend(opener);
}

const dialog=document.createElement('dialog');
dialog.id='directory';
dialog.setAttribute('aria-label','Разделы лаборатории');
dialog.innerHTML=`
 <div class="dir-query">
   <input type="search" placeholder="Найти раздел или действие" aria-label="Поиск по разделам" autocomplete="off" autofocus>
   <button type="button" aria-label="Закрыть поиск">✕</button>
 </div>
 <div class="dir-model">Машина для симулятора
   <div role="group" aria-label="Год машины">
     <button type="button" data-choice="1986">1986</button>
     <button type="button" data-choice="1987">1987</button>
   </div>
 </div>
 <div class="dir-list"></div>
 <div class="dir-status" role="status"></div>`;
document.body.append(dialog);
const input=dialog.querySelector('input'),list=dialog.querySelector('.dir-list');
let year;
function render(){
  const groups=search(year,input.value);
  for(const btn of dialog.querySelectorAll('[data-choice]'))btn.setAttribute('aria-pressed',String(btn.dataset.choice===year));
  list.innerHTML=groups.map(([group,items])=>'<h2>'+group+'</h2>'+items.map(([name,url,note])=>
    '<a href="'+url+'"><strong>'+name+'</strong><span>'+note+'</span></a>').join('')).join('');
  list.scrollTop=0;
  dialog.querySelector('.dir-status').textContent=groups.length?
    'Найдено '+list.querySelectorAll('a').length+'  ·  Enter открывает первый результат':
    'Попробуйте «ковш», «архив» или «камера».';
}
function openDirectory(){
  if(document.querySelector('dialog[open]'))return;
  year=selectedYear()||new URLSearchParams(location.search).get('model');
  if(year!=='1987')year='1986';
  input.value='';render();dialog.showModal();input.focus();
}
function selectedYear(){
  const el=find('[data-year][aria-pressed=true], [data-machine][aria-pressed=true], [data-ops-year][aria-pressed=true]');
  if(!el)return;
  return el.dataset.year||el.dataset.machine||el.dataset.opsYear;
}
opener.onclick=openDirectory;
input.oninput=render;
dialog.addEventListener('click',e=>{
  if(e.target.dataset.choice){year=e.target.dataset.choice;render();return}
  if(e.target.closest('a,.dir-query button'))dialog.close();
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }
});
window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){
    e.preventDefault();e.stopPropagation();
    if(dialog.open)dialog.close();else openDirectory();
    return;
  }
  if(!dialog.open)return;
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();dialog.close()}
  if(e.key==='Enter'&&e.target===input){e.preventDefault();list.querySelector('a')?.click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    const items=[input,...list.querySelectorAll('a')];
    const pos=items.indexOf(e.target);
    items[(Math.max(0,pos)+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  }
},true);

// A direct link to the history should expose the list even when it is folded.
const historyTitle=find('.release-shortcuts > summary#versions');
if(historyTitle){
  const showHistory=()=>{if(location.hash==='#versions')historyTitle.parentElement.open=true};
  addEventListener('hashchange',showHistory);
  find('.agent-nav a[href="#versions"]')?.addEventListener('click',()=>{historyTitle.parentElement.open=true});
  showHistory();
}
