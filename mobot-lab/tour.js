import * as T from './engine/three.module.min.js';
import {modelDefinition} from './editions.js';
import {evidence} from './evidence.js';
import {createViewer} from './viewer.js';
import {openModal, closeModal, onModalCleanup} from './presentation.js';
import {icon} from './icons.js';

// Indices point into each year's photographic record. The control sweeps
// a demonstration range, never a claim about a factory travel limit.
const stops={
  1986:[
    ['Два способа расчистки','На одном конце шасси стоит широкий ковш, над другим висит грейфер. Поверните модель и посмотрите, как решётчатая стрела связывает их с поворотной стойкой.',0],
    ['Верхняя телекамера','Оператор видел кровлю через две телекамеры. У верхней камеры наклоняется цилиндрический корпус, а вилка остаётся на месте. Геометрия скрытых креплений приблизительна.',0,['Наклон камеры','tvTilt',-34,-8]],
    ['Грейфер','Две ковшевые челюсти смыкаются под обломком. На снимке стрела уже развёрнута к ковшу. Сравните положение подвеса с исходным видом.',1,['Раскрытие грейфера','grab',0,26]],
    ['Фронтальный ковш','Материал можно собрать по всей ширине кромки. Поднимите ковш и проследите за боковыми тягами. Они соединяют ковш с рамой погрузчика.',1,['Подъём погрузчика','loader',0,11]],
    ['Гусеничный ход','На ближнем борту видны семь нижних катков. Крайние колёса приподняты. Передвиньте ползунок и проследите за движением ленты.',0,['Ход гусениц','track',0,100]],
    ['Знак МВТУ','На тёмном кожухе виден светлый знак. В годы создания «Мобота» вуз назывался МВТУ им. Н. Э. Баумана. Контуры эмблемы восстановлены по фотографиям.',0]
  ],
  1987:[
    ['Работа на снегу','На кровле третьего блока Ч-ХВ-2 убирал снег и обломки. Посмотрите на низкую поворотную опору и сравните её с высокой стойкой первой машины.',2],
    ['Телевизионный обзор','На опоре различимы наклонные корпуса. Точное число и тип камер этой модификации не установлены. В 1987 году к видеосвязи добавили акустическую связь.',1],
    ['Двупалый схват','Два пальца удерживали отдельные предметы. Для разрушения материала вместо схвата можно было поставить отбойный молоток.',1,['Раскрытие схвата','claw',-1,21]],
    ['Погрузчик','При модернизации увеличили грузоподъёмность и рабочую зону. Поднимите ковш и посмотрите, вокруг какой оси поворачиваются боковые рычаги.',0,['Подъём погрузчика','bucket',1.88,14]],
    ['Ходовая часть','Обратите внимание на форму боковой рамы и расположение катков. Переключитесь на Ч-ХВ, чтобы увидеть тот же узел первой машины.',2,['Ход гусениц','track',0,100]],
    ['Эмблема на кожухе','На зимнем снимке виден знак МВТУ. Сравните его положение относительно дуги кожуха и верхней ветви гусеницы. Мелкие линии знака в модели условны.',2]
  ]
};

function focus(viewer, model, year, step){
  const k=model.mechanisms, first=year===1986, side=first?1:-1;
  if(step===0)return viewer.frame('iso',{zoom:1.04});
  if(step===5){
    const bounds=new T.Box3();
    model.root.traverseVisible(o=>{
      if(o.userData.badge==='МВТУ' && o.getWorldPosition(new T.Vector3()).z*side>.3)bounds.expandByObject(o);
    });
    if(!bounds.isEmpty())return viewer.frame('side',{bounds,zoom:first?3.5:4});
    return viewer.frame('side');
  }
  const [node,direction,zoom]=[
    null,
    first?[k.television,[.25,.014,1],1.03]:
      [k.cameras.children.find(o=>o.isGroup&&o.position.z<0),[-.34,.16,-1],1.02],
    [first?k.grab:k.fingerHead,[-.5*side,.15,side],1],
    [first?k.scoop:k.bucketTilt,[side,.45,side*.67],.9],
    [first?model.sections['Борт 1']:model.parts.tracks.children.find(o=>o.position.z<0),[0,.13,side],.93]
  ][step];
  viewer.frame(null,{node,direction,zoom});
}

export function openTour(startYear) {
  const $=id=>document.getElementById(id);
  const years=[startYear,startYear===1986?1987:1986];
  let year=startYear,step=0,playing=false,timer,motion,model,def,viewer,lost=false;
  const models=new Map();
  openModal('Как устроен «Мобот»',`
    <div class="tour-layout">
      <div class="tour-stage">
        <div id="tourSurface"></div>
        <figure id="tourPhoto" hidden><img alt=""><figcaption></figcaption></figure>
        <div class="tour-source">
          <button id="tour3d" aria-pressed="true">3D</button>
          <button id="tourArchive" aria-pressed="false">Фото</button>
        </div>
        <button id="tourFit" class="icon glass-btn" title="Вернуть ракурс" aria-label="Вернуть ракурс">${icon('focus')}</button>
      </div>
      <section class="tour-story" aria-label="Экскурсия по узлам">
        <div class="tour-years" role="group" aria-label="Смотреть тот же узел на другой машине">
          <button id="tour1986">Ч-ХВ · 1986</button><button id="tour1987">Ч-ХВ-2 · 1987</button>
        </div>
        <div id="tourStops" role="group" aria-label="Перейти к узлу"></div>
        <div aria-live="polite" aria-atomic="true">
          <small id="tourNumber"></small>
          <h2 id="tourName"></h2><p id="tourText"></p>
        </div>
        <label id="tourControl" for="tourRange" hidden><span></span><input id="tourRange" type="range" min="0" max="100" step="1" value="0"></label>
        <div class="tour-nav">
          <button id="tourPlay" class="secondary"></button>
          <button id="tourPrev" class="secondary" aria-label="Назад">${icon('left')}</button>
          <button id="tourNext" class="major"></button>
        </div>
      </section>
    </div>`,'Экскурсия по устройству роботов');
  const dialog=$('dialog'),surface=$('tourSurface'),photo=$('tourPhoto');
  dialog.classList.add('tour-dialog');
  const events=new AbortController();
  onModalCleanup(()=>{
    clearTimeout(timer);cancelAnimationFrame(motion);
    events.abort();
    dialog.classList.remove('tour-dialog');
    viewer?.dispose({models:true});
    models.clear();
  });
  const button=(id,fn)=>{$(id).onclick=()=>{play(false);fn()}};
  const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  const finished=()=>step===stops[year].length-1&&year===years[1];
  function showPhoto(on){
    photo.hidden=!on;
    surface.style.visibility=on?'hidden':'visible';
    $('tourFit').hidden=on;
    $('tourControl').hidden=on||!stops[year][step][3];
    pressed('tourArchive',on);pressed('tour3d',!on);
  }
  function setProgress(percent){
    const [,key,a,b]=stops[year][step][3];
    $('tourRange').value=percent;
    def.pose(model,{...def.initial,[key]:a+(b-a)*percent/100});
    viewer.draw();
  }
  function showMovement(){
    if($('tourControl').hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const start=performance.now()+800,initial=Number($('tourRange').value);
    let last=start;
    function tick(now){
      if(!playing||lost||document.hidden)return;
      const t=Math.max(0,Math.min(1,(now-start)/6500));
      if(t===1||now-last>(viewer.mode==='cpu'?120:40)){
        const weight=(1-Math.cos(t*Math.PI*2))/2;
        setProgress(initial+(initial>50?-initial:100-initial)*weight);
        last=now;
      }
      if(t<1)motion=requestAnimationFrame(tick);
    }
    motion=requestAnimationFrame(tick);
  }
  function play(active){
    clearTimeout(timer);cancelAnimationFrame(motion);
    playing=active;
    $('tourPlay').innerHTML=active?icon('pause')+'Пауза':icon('play')+'Автопоказ';
    pressed('tourPlay',active);
    if(active){
      showMovement();
      timer=setTimeout(()=>{if(finished())play(false);else advance(1)},10000);
    }
  }
  function advance(dir){
    if(dir===1&&finished())return closeModal();
    const next=step+dir;
    if(next<0&&year===years[0])return;
    if(next<0||next>=stops[year].length){
      year=year===1986?1987:1986;
      step=next<0?stops[year].length-1:0;
    }else step=next;
    render();
  }
  function render(){
    const items=stops[year], [title,description,index,control]=items[step];
    const current=evidence[year].photos[index];
    $('tourNumber').textContent='Шаг '+(step+1)+' из '+items.length;
    $('tourName').textContent=title;
    $('tourText').textContent=description;
    $('tourPrev').disabled=step===0&&year===years[0];
    $('tourNext').innerHTML=finished()?'Завершить':(step===items.length-1?years[1]+' г.':'Далее')+icon('right');
    for(const y of years)pressed('tour'+y,year===y);
    [...$('tourStops').children].forEach((b,i)=>{
      b.title=items[i][0];b.setAttribute('aria-label',(i+1)+'. '+b.title);
      b.setAttribute('aria-current',step===i?'step':'false');
    });
    const img=photo.querySelector('img');
    img.src=current.file;img.alt=current.title;
    photo.querySelector('figcaption').textContent=current.title+' · '+year;
    if(control){
      $('tourControl').querySelector('span').textContent=control[0];
      $('tourRange').value=0;
    }
    showPhoto(lost);
    if(!lost){
      if(!models.has(year)){
        const definition=modelDefinition(year);
        models.set(year,{model:definition.create(T),def:definition});
      }
      const entry=models.get(year),changed=model!==entry.model;
      ({model,def}=entry);
      def.pose(model,def.initial);
      if(changed)viewer.select(model,def);
      focus(viewer,model,year,step);
    }
    play(playing);
  }
  function fallback(){
    lost=true;
    $('tour3d').disabled=true;
    $('tour3d').title='3D недоступно';
    showPhoto(true);
  }
  try{
    viewer=createViewer(surface,{picked(){},drawn(){},viewChanged(){},contextLost:fallback},{xr:false,mobileFill:1.43});
    surface.querySelector('canvas').setAttribute('aria-label','3D-модель узла. Стрелки вращают модель, плюс и минус меняют масштаб.');
  }catch{fallback()}
  stops[year].forEach((_,i)=>{
    const b=document.createElement('button');
    b.onclick=()=>{play(false);step=i;render()};
    $('tourStops').append(b);
  });
  for(const y of years)button('tour'+y,()=>{year=y;render()});
  button('tourPrev',()=>advance(-1));
  button('tourNext',()=>advance(1));
  button('tourArchive',()=>showPhoto(true));
  button('tour3d',()=>showPhoto(false));
  button('tourFit',()=>focus(viewer,model,year,step));
  $('tourPlay').onclick=()=>{
    if(!playing&&finished()){year=startYear;step=0;render()}
    play(!playing);
  };
  $('tourRange').oninput=e=>{
    play(false);
    setProgress(Number(e.target.value));
  };
  const options={signal:events.signal};
  for(const event of ['pointerdown','wheel','keydown'])surface.addEventListener(event,()=>play(false),options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)},options);
  dialog.addEventListener('keydown',e=>{
    if(e.target.matches('canvas,input')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();play(false);advance(e.key==='ArrowRight'?1:-1);
    }
  },options);
  render();
}
