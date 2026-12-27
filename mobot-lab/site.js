import {destinations,search} from './directory.js?v=202';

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


// Keep the page in place when navigating from the search dialog.
const footer=find('.lab-footer');
if(footer){
  for(const link of footer.querySelectorAll('a[href^="#"]')){
    const panel=document.getElementById(link.hash.slice(1));
    if(panel?.classList.contains('footer-panel'))link.setAttribute('aria-controls',panel.id);
  }
  dialog.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(link?.hash && link.getAttribute('href').startsWith('./#'))link.setAttribute('href',link.hash);
  });
}

// On small screens the model already has its own sticky controls. Pin the
// section links only after leaving the workbench, so the two never overlap.
if(footer && 'IntersectionObserver' in window){
  const header=find('.rgsu-header');
  const pin=new IntersectionObserver(([entry])=>{
    header.classList.toggle('past-lab',entry.boundingClientRect.bottom<=100);
  },{rootMargin:"-100px 0px 0px"});
  pin.observe(find('#lab'));
}
if(stage){
  const home=find('header a.brand');
  const model=new URLSearchParams(location.search).get('model');
  if(home&&['1986','1987'].includes(model))home.href='./?model='+model+'#modelView';
}

// Use the search directory for study pages too. Move the extra link row
// out of the reading area without recreating the live operator link.
if(document.body.matches('.rgsu-pages')&&!footer){
  const main=find('main');
  if(main){
    const map=document.createElement('nav');
    map.className='study-map';
    map.setAttribute('aria-label','Разделы проекта');
    main.after(map);
    const groups=document.createElement('div');
    groups.className='footer-map';
    map.append(groups);
    const crumbs=find('.rgsu-breadcrumbs');
    if(crumbs?.querySelectorAll('a').length>1)map.append(crumbs);
    const refresh=()=>{
      const year=selectedYear()||new URLSearchParams(location.search).get('model');
      const items=destinations(year==='1987'?'1987':'1986');
      groups.innerHTML=items.map(([name,links])=>'<section><h3>'+name+'</h3>'+
        links.map(([title,url])=>'<a href="'+url+'">'+title+'</a>').join('')+'</section>').join('');
    };
    refresh();
    for(const choice of document.querySelectorAll('[data-ops-year]')){
      new MutationObserver(refresh).observe(choice,{attributes:true,attributeFilter:['aria-pressed']});
    }
  }
}
