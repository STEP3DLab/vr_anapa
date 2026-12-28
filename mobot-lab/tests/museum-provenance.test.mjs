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
