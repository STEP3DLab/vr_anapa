import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {test} from 'node:test';
const get=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Parts register covers both baselines and calculates every displayed rating',()=>{
  const page=get('parts-audit.html');
  const all=[...page.matchAll(/<article class="part [^"]+">.*?<\/article>/g)];
  assert.equal(all.length,125);
  assert.equal(all.filter(x=>x[0].includes('>Н/о</p>')).length,6);
  for(const [s] of all){
    if(s.includes('>Н/о</p>'))continue;
    const m=s.match(/Контур (\d+)\/40 · Пропорции (\d+)\/30 · Детали (\d+)\/30/);
    assert(m);
    const n=m.slice(1).map(Number);
    assert(n[0]<=40&&n[1]<=30&&n[2]<=30);
    assert.equal(Number(s.match(/class="score">(\d+)<small>/)[1]),n.reduce((a,b)=>a+b,0));
  }
  assert.equal(get('data/parts-audit.csv').trimEnd().split(/\r?\n/).length,126);
  for(const path of ['parts-audit.html','parts-audit.css','data/parts-audit.csv']){
    assert(get('offline-worker.js').includes("'"+path+"'"));
  }
  assert(get('release.html').includes('href="./parts-audit.html"'));
  for(const [,target] of page.matchAll(/href="\.\/([^"?#]+)"/g)){
    assert(existsSync(new URL('../'+target,import.meta.url)),target);
  }
});
