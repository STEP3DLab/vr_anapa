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
