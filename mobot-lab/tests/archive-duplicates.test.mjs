import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('archive-duplicates.html');
const groups=read('data/archive-frame-groups-20270101.csv').trim().split(/\r?\n/);
const review=read('data/archive-duplicate-review-20270101.csv').trim().split(/\r?\n/);
test('Duplicate audit groups only repeated whole images and leaves nonidentical angles separate',()=>{
 const rows=[...html.matchAll(/<tr data-group="(D\d+)" data-count="(\d+)"/g)];
 assert.equal(rows.length,20);assert.equal(rows.reduce((sum,r)=>sum+Number(r[2]),0),43);
 assert.equal(groups.length,44);
 const ids=groups.slice(1).map(line=>line.split(';')[2]);
 assert.equal(new Set(ids).size,43);
 assert(!ids.includes('K02')&&!ids.includes('M07')&&!ids.includes('S11')&&!ids.includes('T02'));
 assert.match(html,/Точных совпадений байтов между 79 файлами нет/);
 assert.match(html,/не количество независимых первоисточников и не баллы/);
 assert.match(html,/РНЦ «Курчатовский институт»/);
 assert.match(html,/водяной знак приписывает авторство МГТУ/);
 assert.doesNotMatch(html,/<img|<iframe|<form|<video/i);
});
test('Complete reviewed pair export distinguishes crops, collages, different photos and unconfirmed pairs',()=>{
 assert.equal(review.length,59);
 const rows=review.slice(1);
 assert.equal(rows.filter(r=>r.includes('Повтор кадра / выкадровка')).length,26);
 assert.equal(rows.filter(r=>r.includes('Одна половина коллажа')).length,3);
 assert.equal(rows.filter(r=>r.includes('Разные кадры')).length,1);
 assert.equal(rows.filter(r=>r.includes('Повтор не подтверждён визуально')).length,28);
 assert.match(html,/Все 3 081 пары вручную не просмотрены/);
});
test('Links, both export files and offline route remain discoverable',()=>{
 for(const p of ['archive-search.html','variants-audit.html'])assert.match(read(p),/href=".\/archive-duplicates.html"/);
 for(const p of ['archive-duplicates.html','data/archive-frame-groups-20270101.csv','data/archive-duplicate-review-20270101.csv'])assert(read('offline-worker.js').includes("'"+p+"'"));
 assert.match(html,/@page\{size:A4 portrait/);
});
