import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base=new URL('../',import.meta.url);
const html=readFileSync(new URL('evidence-gaps.html',base),'utf8');
const archive=readFileSync(new URL('variants-audit.html',base),'utf8');
const worker=readFileSync(new URL('offline-worker.js',base),'utf8');
const csv=readFileSync(new URL('data/archive-audit-revision.csv',base),'utf8').replace(/^\uFEFF/,'');
function parseCSV(text){
 let field='',row=[],rows=[],quoted=false;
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
const raw=parseCSV(csv);
const target=raw.filter(r=>!/^\d+$/.test(r['После /100'])||Number(r['После /100'])<60);
const cards=[...html.matchAll(/<article class="card" id="gap-([^"]+)" data-year="([^"]+)" data-count="([^"]+)">([\s\S]*?)<\/article>/g)];
const decode=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#x27;/g,"'");
const cardsRows=cards.flatMap(c=>[...c[4].matchAll(/<li data-row="([^"]+)" data-score="([^"]+)"><a href="([^"]+)">/g)].map(m=>({year:c[2],row:m[1],score:m[2],url:decode(m[3]),gap:decode(c[4].match(/<span class="gap-text">([\s\S]*?)<\/span>/)[1])})));
test('The evidence queue groups exactly the 23 historical low and unscored rows by their original gaps',()=>{
 assert.equal(raw.length,127);
 assert.equal(target.length,23);
 assert.equal(cards.length,14);
 assert.equal(cardsRows.length,23);
 assert.equal(new Set(cardsRows.map(r=>r.year+':'+r.row)).size,23);
 assert.equal(cardsRows.filter(r=>r.score==='н/о').length,7);
 assert.equal(cardsRows.filter(r=>r.year==='1986').length,11);
 assert.equal(cardsRows.filter(r=>r.year==='1987').length,12);
 for(const r of cardsRows){
  const origin=target.find(t=>t['Год']===r.year&&t['Строка машины']===r.row);
  assert.ok(origin);
  assert.equal(r.score,origin['После /100']);
  assert.equal(r.gap,origin['Что остаётся допущением или какой кадр нужен']);
 }
 for(const c of cards){
  assert.equal(Number(c[3]),[...c[4].matchAll(/<li data-row=/g)].length);
 }
});
test('Every checklist row links to exactly its historical filtered score and never claims present-day defects',()=>{
 const norm=v=>String(v).toLowerCase().replace(/ё/g,'е').replace(/[‐‑‒–—−]/g,'-').trim();
 const actual=[...archive.matchAll(/<li class="se-row" data-year="([^"]+)" data-row="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)]
  .map(m=>({year:m[1],row:m[2],search:norm(decode(m[3].replace(/<[^>]*>/g,'')))}));
 assert.equal(actual.length,127);
 for(const r of cardsRows){
  const u=new URL(r.url,'https://example.test/mobot-lab/');
  assert.equal(u.hash,'#score-explorer');assert.equal(u.searchParams.get('scoreYear'),r.year);assert.equal(u.searchParams.get('scoreBand'),'all');
  const terms=norm(u.searchParams.get('scoreQ')).split(/\s+/);
  const found=actual.filter(a=>a.year===r.year&&terms.every(t=>a.search.includes(t)));
  assert.deepEqual(found.map(a=>a.row),[r.row]);
 }
 assert.match(html,/не список дефектов актуальных v31\/v44/);
 assert.match(html,/Новых баллов не начислено/);
 assert.match(html,/не является весом вклада в сходство/);
 assert.doesNotMatch(html,/<img|<video|<iframe/);
 assert.match(archive,/href="\.\/evidence-gaps.html"/);
 assert.match(worker,/'evidence-gaps.html'/);
 assert.match(html,/@page\{size:A4 portrait/);
});
