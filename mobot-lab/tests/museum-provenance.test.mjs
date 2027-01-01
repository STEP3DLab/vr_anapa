import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../variants-audit.html',import.meta.url),'utf8');
test('Museum lead is separated from working machine evidence and qualified',()=>{
 const block=html.match(/<li id="museum-industrial-culture">[\s\S]*?<\/li>/)?.[0];
 assert.ok(block);
 assert.ok(html.indexOf(block)>html.indexOf('<details id="source-periods">'));
 for(const phrase of ['13 августа 2015','2 июля 2020','museum-ic.ru/about','по сообщению журналиста','не подтверждены','не являются независимыми фотографиями']) assert.ok(block.includes(phrase),phrase);
 assert.ok(html.includes('Геометрия и баллы не изменены.'));
 assert.ok(html.includes('v29a · 70,40'));
 assert.ok(html.includes('v41 · 70,41'));
});

test('Dated museum exhibit M09 retains the uncertainty and both public card links',()=>{
 const record=html.match(/<li data-source-group="M09"[^>]*>[\s\S]*?<\/li>/)?.[0];
 assert.ok(record);
 for(const v of ['ЦФт-006440','ЦФт-006441','28.11.2015','name=6441','name=6442','вероятный Ч-ХВ-2','не два независимых исторических свидетельства','права использования не установлены','Новых баллов не начислено']) assert(record.includes(v),v);
 assert.doesNotMatch(record,/<img|<iframe/);
});
