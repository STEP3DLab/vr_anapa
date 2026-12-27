import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Current visual rating is distinguished from historical detail scoring',()=>{
 const audit=read('variants-audit.html'), visual=read('likeness.html'), home=read('index.html');
 const banner=audit.match(/<aside class="va-current"[\s\S]*?<\/aside>/)?.[0];
 assert.ok(banner); assert.ok(audit.indexOf(banner)<audit.indexOf('<section id="archive-audit">'));
 for(const fragment of ['выпуск 200','95/100','не точность обмеров','40 баллов','нельзя напрямую сравнивать','href="./likeness.html"']) assert.ok(banner.includes(fragment),fragment);
 assert.ok(visual.includes('href="./variants-audit.html#archive-audit"'));
 assert.ok(visual.includes('Баллы этих шкал не сопоставимы напрямую'));
 assert.ok(home.includes('href="./likeness.html">Актуальная визуальная сверка'));
 assert.ok(home.includes('href="./variants-audit.html#confidence">История оценок деталей'));
 assert.ok(audit.includes('id="confidence"'));
 const scores=[...visual.matchAll(/after:\[([^\]]+)\]/g)].map(m=>m[1].split(',').map(Number).reduce((a,b)=>a+b,0));
 assert.deepEqual(scores,[95,95]);
 assert.equal((banner.match(/95\/100/g)||[]).length,scores.length);
});
test('Offline release metadata and retained historical and visual pages match',()=>{
 const worker=read('offline-worker.js');
 const release=worker.match(/const release=(\d+);/)[1];
 for(const f of ['index.html','1987.html']) assert.ok(read(f).includes('name="mobot-release" content="'+release+'"'));
 for(const f of ['variants-audit.html','likeness.html','likeness-199.html','likeness-198.html']) assert.ok(worker.includes("'"+f+"'"));
});
