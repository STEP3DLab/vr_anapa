import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Exhibition card renders the same latest versions as the home page and opens the latest pair',()=>{
 const card=read('showcase.html'), home=read('index.html'), worker=read('offline-worker.js');
 for(const file of ['media/posters/1986-v31.webp','media/posters/1987-v44.webp']){
   assert.ok(card.includes('src="./'+file+'"'));
   assert.ok(home.includes('src="./'+file+'"'));
   assert.ok(worker.includes("'"+file+"'"));
 }
 assert.match(card,/Ч-ХВ, 1986 · v31/);
 assert.match(card,/Ч-ХВ-2, 1987 · v44/);
 assert.equal((card.match(/href="\.\/\?compare=1"/g)||[]).length,2);
 assert.ok(!card.includes('pair=archive-audit'));
 assert.match(card,/Архивная карточка \(PDF, A4\)/);
 assert.ok(card.includes('href="./likeness.html"'));
});
test('Release and README mark early material as historical, retaining original year and score context',()=>{
 const release=read('release.html'), docs=read('README.md');
 assert.ok(release.includes('материалы выпуска 6 декабря'));
 assert.ok(release.includes('70,40 из 100'));
 assert.ok(docs.includes('Сохранённая документация выпуска 09.12.2026'));
 assert.ok(docs.includes('не точность обмеров'));
 assert.ok(docs.includes('?compare=1)'));
});
