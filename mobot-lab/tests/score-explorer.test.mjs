import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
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
function setup(href='https://example.test/mobot-lab/variants-audit.html?v=abc#score-explorer', clipboard=null){
 const event={},controls={}, downloads=[],clips=[],blobs=[];
 function control(id,value=''){return {value,hidden:true,disabled:false,focus(){this.focused=true},select(){this.selected=true},addEventListener:(n,f)=>event[id+':'+n]=f};}
 for(const [id,value] of Object.entries({'controls':'','year':'all','band':'attention','query':'','count':'','reset':'','actions':'','export':'','sheet':'','share':'','action-status':'','fallback':'','link-field':''})){
  controls['se-'+id]=control(id,value);
 }
 function decode(t){return t.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');}
 const rows=display.map(r=>{
  const pattern=new RegExp('<li class="se-row" data-year="'+r.year+'" data-row="'+r.row+'"[^>]*>(.*?)</li>','s');
  const card=section.match(pattern)[1];
  return {dataset:{year:r.year,band:r.band,score:String(r.score),row:r.row},textContent:r.text,hidden:false,querySelector:sel=>({textContent:decode(card.match(new RegExp('class="'+sel.slice(1)+'">(.*?)</span>','s'))[1])})};
 });
 class TestURL extends URL{
  static createObjectURL(blob){blobs.push(blob);return 'blob:selection'}
  static revokeObjectURL(){}
 }
 const script=html.match(/<script id="se-script">([\s\S]*?)<\/script>/)[1];
 vm.runInNewContext(script,{URL:TestURL,location:{href},navigator:clipboard?{clipboard:{writeText:async v=>{clips.push(v);return clipboard(v)}}}:{},Blob,setTimeout(){},
  document:{getElementById:id=>controls[id],querySelectorAll:()=>rows,body:{append(){}},createElement(){return {click(){downloads.push(this.download)},remove(){}}}}});
 return {event,controls,visible:()=>rows.filter(r=>!r.hidden),clips,downloads,blobs};
}
test('Filtering historical scores combines model, score band and search; clear restores all rows',()=>{
 const {event,controls,visible}=setup();
 assert.equal(visible().length,23);
 controls['se-year'].value='1986';event['year:change']();assert.equal(visible().length,11);
 controls['se-band'].value='unknown';event['band:change']();assert.equal(visible().length,4);
 controls['se-query'].value='ОСВЕЩЕНИЯ';event['query:input']();assert.equal(visible().length,1);
 controls['se-query'].value='нет такой строки';event['query:input']();assert.equal(visible().length,0);assert.match(controls['se-count'].textContent,/Нет совпадений/);assert(controls['se-export'].disabled);assert(controls['se-sheet'].disabled);
 event['reset:click']();assert.equal(visible().length,127);assert.ok(controls['se-query'].focused);assert(!controls['se-export'].disabled);assert(!controls['se-sheet'].disabled);
});
test('Shareable score filters reopen exactly, preserve the release query and allow manual copy offline',async()=>{
 const a=setup('https://example.test/mobot-lab/variants-audit.html?v=abc&scoreYear=1986&scoreBand=unknown&scoreQ='+encodeURIComponent('освещения')+'#score-explorer');
 assert.equal(a.visible().length,1);
 await a.event['share:click']();
 assert.equal(a.controls['se-fallback'].hidden,false);assert(a.controls['se-link-field'].selected);
 const url=new URL(a.controls['se-link-field'].value);
 assert.equal(url.searchParams.get('v'),'abc');assert.equal(url.searchParams.get('scoreYear'),'1986');assert.equal(url.searchParams.get('scoreBand'),'unknown');assert.equal(url.searchParams.get('scoreQ'),'освещения');assert.equal(url.hash,'#score-explorer');
 assert.equal(setup(url.href).visible().length,1);
 assert.equal(setup('https://example.test/mobot-lab/variants-audit.html?scoreYear=invalid&scoreBand=invalid#score-explorer').visible().length,23);
 const b=setup(undefined,async()=>{});
 await b.event['share:click']();assert.equal(b.clips.length,1);assert.match(b.controls['se-action-status'].textContent,/скопирована/);assert(b.controls['se-fallback'].hidden);
});
test('The reduced CSV exports exactly the visible historical rows, preserving null and component scores',async()=>{
 const a=setup('https://example.test/mobot-lab/variants-audit.html?scoreYear=1986&scoreBand=unknown&scoreQ='+encodeURIComponent('освещения')+'#score-explorer');
 a.event['export:click']();
 assert.deepEqual(a.downloads,['mobot-historical-audit-selection-1.csv']);
 const bytes=Buffer.from(await a.blobs[0].arrayBuffer());assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);
 const selected=parseCSV(bytes.toString('utf8').replace(/^\uFEFF/,''));
 assert.equal(selected.length,1);assert.equal(selected[0]['Строка машины'],'61');assert.equal(selected[0]['Версия исторического аудита'],'v29a');assert.equal(selected[0]['Итого /100'],'н/о');
 a.event['reset:click']();a.event['export:click']();
 const all=parseCSV((await a.blobs[1].text()).replace(/^\uFEFF/,''));
 assert.equal(all.length,127);
 for(const r of all){
  const o=originals.find(x=>x['Год']===r['Год']&&x['Строка машины']===r['Строка машины']);
  assert.ok(o);assert.equal(r['Итого /100'],o['После /100']);
  if(r['Итого /100']!=='н/о'){
   assert.equal(r['Контур /40'],o['После контур /40']);
   assert.equal(r['Пропорции /30'],o['После пропорции /30']);
   assert.equal(r['Детали /30'],o['После детали /30']);
  }else assert.deepEqual([r['Контур /40'],r['Пропорции /30'],r['Детали /30']],['н/о','н/о','н/о']);
 }
});

test('The printable sheet contains precisely the filtered rows, preserves all scores and provides a blank notes column',async()=>{
 const a=setup('https://example.test/mobot-lab/variants-audit.html?scoreYear=1986&scoreBand=unknown&scoreQ='+encodeURIComponent('освещения')+'#score-explorer');
 a.event['sheet:click']();
 assert.deepEqual(a.downloads,['mobot-expert-review-1.html']);
 let report=await a.blobs[0].text();
 assert.match(report,/data-year="1986" data-row="61"/);
 assert.equal((report.match(/<tr data-year=/g)||[]).length,1);
 assert.equal((report.match(/>н\/о</g)||[]).length,4);
 assert.match(report,/Новый источник \/ замечание/);assert.match(report,/@page\{size:A4 landscape/);
 assert.match(report,/не оценки последних v31 \/ v44/);
 assert.match(report,/scoreYear=1986&amp;scoreBand=unknown&amp;scoreQ=/);
 assert.doesNotMatch(report,/<script|<img|<iframe|<link rel=/);
 if(process.env.MOBOT_CAPTURE_REPORT)writeFileSync(process.env.MOBOT_CAPTURE_REPORT,report);
 a.event['reset:click']();a.event['sheet:click']();
 report=await a.blobs[1].text();
 assert.equal((report.match(/<tr data-year=/g)||[]).length,127);
 for(const o of originals){
  const row=report.match(new RegExp('<tr data-year="'+o['Год']+'" data-row="'+o['Строка машины']+'">(.*?)</tr>','s'))?.[1];
  assert.ok(row);
  const found=[...row.matchAll(/<td class="num">(?:<strong>)?([^<]+)(?:<\/strong>)?<\/td>/g)].map(m=>m[1]);
  assert.deepEqual(found,['После контур /40','После пропорции /30','После детали /30','После /100'].map(k=>o[k]||'н/о'));
  assert.match(row,/<td class="notes"><\/td>/);
 }
 if(process.env.MOBOT_CAPTURE_ALL_REPORT)writeFileSync(process.env.MOBOT_CAPTURE_ALL_REPORT,report);
 a.controls['se-query'].value='<script>alert(1)</script>';a.event['query:input']();
 assert.equal(a.visible().length,0);a.event['sheet:click']();assert.equal(a.downloads.length,2);
});
