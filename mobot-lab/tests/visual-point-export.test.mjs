import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const {points,front}=await import('data:text/javascript;base64,'+Buffer.from(read('likeness-200.js')).toString('base64'));
const csv=read('data/visual-points-199-200.csv');
function parseCsvRow(line) {
  const fields=[]; let field='',quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){
      if(quoted&&line[i+1]==='"'){field+='"';i++;}
      else quoted=!quoted;
    } else if(c===';'&&!quoted){fields.push(field);field='';}
    else field+=c;
  }
  assert(!quoted);fields.push(field);return fields;
}
const lines=csv.replace(/^\ufeff/,'').trimEnd().split('\r\n');
const fields=parseCsvRow(lines.shift());
const all=lines.map(parseCsvRow);
const groups={
 'profile-1986':{data:points[1986],year:1986,kind:'point',image:'1986-fig6.webp'},
 'profile-1987':{data:points[1987],year:1987,kind:'point',image:'1987-snow-side.webp'},
 'front-centres-1987':{data:front.points,year:1987,kind:'point',image:'1987-front.webp'},
 'front-heights-1987':{data:front.heights,year:1987,kind:'height',image:'1987-front.webp'}
};
const err=(g,p,k)=>g.kind==='point'?Math.hypot(p.photo[0]-p[k][0],p.photo[1]-p[k][1]):Math.abs(p.photo-p[k]);
const number=s=>Number(s.replace(',','.'));
const fmt=x=>x.toFixed(2).replace('.',',');
test('All 18 published observations preserve the 199/200 original annotations and separate units',()=>{
  assert(csv.startsWith('\ufeff'));
  assert.equal(all.length,18);
  assert.equal(fields.length,21);
  assert.equal(new Set(all.map(row=>row[2])).size,18);
  for(const [id,g] of Object.entries(groups)){
    const rows=all.filter(r=>r[1]===id);
    assert.equal(rows.length,g.data.length);
    rows.forEach((row,index)=>{
      const p=g.data[index];
      assert.equal(row.length,fields.length);
      assert.equal(+row[0],g.year);
      assert.equal(row[3],p.label);
      assert(row[5].endsWith('/'+g.image));
      assert.equal(row[6],'800');
      for(const [k,i] of [['photo',8],['prev',11],['next',14]]){
        if(g.kind==='point')assert.deepEqual(row.slice(i,i+3),[...p[k].map(String),'']);
        else assert.deepEqual(row.slice(i,i+3),['','',String(p[k])]);
      }
      const before=err(g,p,'prev'),after=err(g,p,'next');
      for(const [actual,expected] of [[row[17],before],[row[18],after],[row[19],after-before]])assert(Math.abs(number(actual)-expected)<0.000501);
      assert.match(row[20],/не метрологическая и не независимая/);
    });
  }
});
test('The on-page summary independently reproduces means, RMS and maxima for four distinct groups',()=>{
 const html=read('likeness.html');
 for(const [id,g] of Object.entries(groups)){
   const row=html.match(new RegExp('<tr data-metric-group="'+id+'">(.+?)</tr>'))?.[1];
   assert(row,id);
   const metrics=k=>{const a=g.data.map(p=>err(g,p,k));return [a.reduce((x,y)=>x+y,0)/a.length,Math.sqrt(a.reduce((x,y)=>x+y*y,0)/a.length),Math.max(...a)]};
   const prior=metrics('prev'),current=metrics('next');
   const expected=prior.map((x,i)=>fmt(x)+' → <b>'+fmt(current[i])+'</b>');
   for(const s of expected)assert(row.includes(s),id+' '+s);
 }
 assert.match(html,/Группы не объединяются в один балл/);
 assert.match(html,/повторный расчёт/i);
 assert(html.includes('href="./data/visual-points-199-200.csv" download'));
 assert.match(html,/id="point-metrics"/);
});
test('Offline users can retain the small CSV and get the revised explanation',()=>{
 const worker=read('offline-worker.js');
 assert(worker.includes("'data/visual-points-199-200.csv'"));
 const refresh=worker.match(/const refreshed=\[([^\]]+)\]/)?.[1];
 assert(refresh?.includes("'likeness.html'"));
});

test('All 18 residual bars are ranked within their own group, reproduce exact errors and share the 0–30 px scale',()=>{
 const html=read('likeness.html');
 const region=html.match(/<div class="residuals" id="point-residuals"[\s\S]*?<\/div><p>Это карта остаточных расхождений/)?.[0];
 assert(region,'static residual chart');
 const entries=[...region.matchAll(/<article class="residual-card" data-residual-group="([^"]+)">([\s\S]*?)<\/article>/g)];
 assert.equal(entries.length,4);
 assert.equal(new Set(entries.map(c=>c[1])).size,4);
 for(const [,id,card] of entries){
   const g=groups[id];assert(g,id);
   const expected=g.data.map((p,index)=>({id:id+'-'+String(index+1).padStart(2,'0'),p,a:err(g,p,'prev'),b:err(g,p,'next')})).sort((a,b)=>b.b-a.b);
   const rows=[...card.matchAll(/<li data-observation="([^"]+)"><div class="residual-values"><span>([^<]+)<\/span><span class="numbers">([^<]+) → <b>([^<]+)<\/b><\/span><\/div><div class="residual-bars" aria-hidden="true"><i><em style="width:([\d.]+)%"><\/em><\/i><i><em style="width:([\d.]+)%"><\/em><\/i><\/div><\/li>/g)];
   assert.equal(rows.length,expected.length,id);
   rows.forEach((row,i)=>{
     const v=expected[i];
     assert.equal(row[1],v.id);
     assert.equal(row[2],v.p.label);
     assert.equal(row[3],fmt(v.a));
     assert.equal(row[4],fmt(v.b));
     assert(Math.abs(+row[5]-v.a*100/30)<0.000501);
     assert(Math.abs(+row[6]-v.b*100/30)<0.000501);
   });
   assert(card.includes('href="#'+(id.startsWith('front-')?'cameras':'robot-'+g.year)+'"'));
 }
 assert.equal((region.match(/data-observation=/g)||[]).length,18);
 assert.match(html,/Одна шкала от 0 до 30 пикс/);
 assert.match(html,/не новые измерения/);
 assert.match(html,/#point-metrics','#point-residuals/);
});
