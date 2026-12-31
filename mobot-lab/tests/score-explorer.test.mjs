import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../variants-audit.html',import.meta.url),'utf8');
const csv=readFileSync(new URL('../data/archive-audit-revision.csv',import.meta.url),'utf8').replace(/^\uFEFF/,'');
function parseCSV(text){
 let field='', row=[], rows=[], quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(ch===';'&&!quoted){row.push(field);field='';}
  else if(ch==='\n'&&!quoted){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}
  else field+=ch;
 }
 if(row.length||field){row.push(field);rows.push(row);}
 const keys=rows.shift();return rows.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]])));
}
const originals=parseCSV(csv);
const section=html.split('<details id="score-explorer">')[1].split('</details>')[0];
const display=[...section.matchAll(/<li class="se-row" data-year="(\d+)" data-row="(\d+)" data-score="(-?\d+)" data-band="([^"]+)">(.*?)<\/li>/gs)].map(m=>({year:m[1],row:m[2],score:Number(m[3]),band:m[4],text:m[5].replace(/<[^>]+>/g,' ')}));
test('The explorer includes all 127 original historical scores exactly, without treating missing values as zero',()=>{
 assert.equal(originals.length,127);assert.equal(display.length,127);
 assert.equal(new Set(display.map(r=>r.year+':'+r.row)).size,127);
 for(const r of display){
  const o=originals.find(o=>o['Год']===r.year&&o['Строка машины']===r.row);assert.ok(o);
  assert.equal(r.score,o['После /100']==='н/о'?-1:Number(o['После /100']));
  if(r.score<0)assert.equal(r.band,'unknown');
  else{
   const nums=['После контур /40','После пропорции /30','После детали /30'].map(k=>Number(o[k]));
   assert.equal(r.score,nums.reduce((a,b)=>a+b,0));
   assert.match(r.text,new RegExp('Контур '+nums[0]+'/40 · пропорции '+nums[1]+'/30 · детали '+nums[2]+'/30'));
  }
 }
 assert.equal(display.filter(r=>r.band==='unknown').length,7);
 assert.equal(display.filter(r=>r.band==='low').length,16);
 assert.match(section,/не итоговая визуальная шкала выпуска 200/);
});
test('Filtering historical scores combines model, score band and search; clear restores all rows',()=>{
 const script=html.match(/<script id="se-script">([\s\S]*?)<\/script>/)[1];
 const event={};
 function control(id,value=''){return {value,hidden:true,focus(){this.focused=true},addEventListener:(n,f)=>event[id+':'+n]=f};}
 const controls={'se-controls':control('controls'),'se-year':control('year','all'),'se-band':control('band','attention'),'se-query':control('query'),'se-count':control('count'),'se-reset':control('reset')};
 const rows=display.map(r=>({dataset:{year:r.year,band:r.band},textContent:r.text,hidden:false}));
 vm.runInNewContext(script,{document:{getElementById:id=>controls[id],querySelectorAll:()=>rows}});
 function visible(){return rows.filter(r=>!r.hidden)}
 assert.equal(visible().length,23);
 controls['se-year'].value='1986';event['year:change']();assert.equal(visible().length,11);
 controls['se-band'].value='unknown';event['band:change']();assert.equal(visible().length,4);
 controls['se-query'].value='ОСВЕЩЕНИЯ';event['query:input']();assert.equal(visible().length,1);
 controls['se-query'].value='нет такой строки';event['query:input']();assert.equal(visible().length,0);assert.match(controls['se-count'].textContent,/Нет совпадений/);
 event['reset:click']();assert.equal(visible().length,127);assert.ok(controls['se-query'].focused);
});
