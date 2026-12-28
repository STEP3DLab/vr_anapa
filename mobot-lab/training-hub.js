import {modes,results,clearPasses} from './training-log.js';
const $=id=>document.getElementById(id);
const labels={clear:'Расчистка',survey:'Разведка',curb:'Бордюр'};
const targets={
 clear:['Груз 64 кг','9 фрагментов','Работа ковшом'],
 survey:['Точка А','Точка Б','Возврат на базу'],
 curb:['Наезд','Поворот стрелы','Перенос веса']
};
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
function display(year,task){
 const base='./1987.html?model='+year+'&view=desk&task='+task+'&v=215';
 $('missionPreview').src='./media/modes/'+task+year+'.webp';
 $('missionPreview').alt=$('missionTitle').textContent+' · '+year;
 $('objectives').replaceChildren(...targets[task].map(text=>el('span',text)));
 $('opsLink').href='./operations.html?model='+year+'&v=215';
 const watch=document.querySelector('#modes [data-run]');
 const extra=$('secondRun');
 if(task==='curb'){
   extra.href='./curb.html?model='+year+'&auto=1&angle=106&v=215';
   extra.textContent='Сравнить при 106°';
 }else{
   watch.href=base+'&auto=1';watch.textContent='Автопоказ';
   extra.href=base+'&auto=1&post=1';extra.textContent='Вид с пульта';
   document.querySelector('#modes [data-drive]').href=base;
 }
 const list=$('passRows');list.replaceChildren();
 let total=0,seen=0;
 for(const [id,title] of Object.entries(labels)){
  const rows=results(year,id);
  if(rows.some(r=>r.mode==='manual'))total++;
  if(rows.length)seen++;
  const wrap=document.createElement('div');wrap.append(el('strong',title));
  if(!rows.length)wrap.append(el('p','Заездов пока нет'));
  for(const row of rows){
   const line=document.createElement('p');
   line.append(el('b',modes[row.mode]),el('span',row.summary));
   wrap.append(line);
  }
  list.append(wrap)
 }
 $('journalTitle').textContent='Журнал · '+year+'   /   Самостоятельно пройдено '+total+' из 3';
 $('clearJournal').hidden=!seen;
}
export function attachHub(getState){
 const render=()=>display(...getState());
 $('clearJournal').onclick=()=>{
   const [year]=getState();
   if(confirm('Удалить результаты '+year+' года только на этом устройстве?')){
      clearPasses(year);render();
   }
 };
 window.addEventListener('pageshow',render);
 window.addEventListener('storage',render);
 render();return render
}
