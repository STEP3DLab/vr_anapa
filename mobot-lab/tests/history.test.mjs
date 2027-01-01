import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ru=read('history.html'),en=read('history-en.html');
const expected=['sep1986','dec1986','work1987','tass1987','later1997','museum2011','museum2015','undated-photo'];
test('Both history languages use identical event IDs; they distinguish event dates from publication dates',()=>{
 for(const html of [ru,en]) {
  assert.deepEqual([...html.matchAll(/<li id="([^"]+)"/g)].map(m=>m[1]),expected);
  assert.match(html,/ISBN 978-5-6050640-0-8/);
  assert.match(html,/\b2023\b/);
  assert.match(html,/245–246/);
  assert.match(html,/244–245/);
  assert.match(html,/\.pdf#page=244/);
  assert.match(html,/history(?:-en)?\.html" hreflang=/);
  assert.match(html,/\/\?compare=1/);
  assert.match(html,/\.\/variants-audit\.html#babanin-1986-visit/);
  assert.match(html,/\.\/variants-audit\.html#kuzin-photo-60933/);
  assert.equal((html.match(/<img /g)||[]).length,2);
  assert.match(html,/1986-v31\.webp/);
  assert.match(html,/1987-v44\.webp/);
  assert.doesNotMatch(html,/<iframe|<video|<img src="https:/);
 }
 assert.match(ru,/10 декабря 1986/);
 assert.match(ru,/На этих страницах нет снимка машины/);
 assert.match(ru,/Не привязываем кадр к 10 декабря 1986 года/);
 assert.match(ru,/не меняет геометрию v31\/v44/);
 assert.match(en,/10 December 1986/);
 assert.match(en,/neither page shows the robot/);
 assert.match(en,/There is no basis to link it to 10 December 1986/);
 assert.match(en,/does not change v31\/v44 geometry/);
});
test('History is reachable from the main exhibition and both presentation languages without changing their print cards',()=>{
 assert.match(read('index.html'),/href=".\/history\.html">Хронология событий/);
 assert.match(read('showcase.html'),/class="screen-entry"[^\n]*href=".\/history\.html"/);
 assert.match(read('en.html'),/href=".\/history-en\.html"/);
 assert.match(read('offline-worker.js'),/'history.html','history-en.html'/);
 assert.match(read('variants-audit.html'),/href=".\/history\.html#dec1986"/);
});

test('Earlier TASS report is identified in both languages, not treated as another independent source',()=>{
 for(const html of [ru,en]) {
   const h01=html.split('id="tass1987"')[1].split('</li>')[0];
   assert.match(h01,/5e686c5c-2a21-42aa-8253-75ed2654fe06\/2/);
   assert.match(h01,/145_ocr\.pdf#page=1/);
   assert.match(h01,/\.\/variants-audit\.html#source-H01/);
   assert.doesNotMatch(h01,/<img|<iframe/);
 }
 assert.match(ru,/2 и 19 июня 1987/);
 assert.match(ru,/не два независимых свидетельства/);
 assert.match(ru,/Полные сканы не просмотрены/);
 assert.match(en,/2 and 19 June 1987/);
 assert.match(en,/not independent witnesses/);
 assert.match(en,/Full page scans have not been inspected/);
});

test('Museum preparation in spring 2011 is not an individual repaint record or a factory colour identification',()=>{
 for(const html of [ru,en]) {
   const museum=html.split('<li id="museum2011"')[1].split('</li>')[0];
   assert.match(museum,/https:\/\/lplaces\.com\/en\/technique\/robot/);
   assert.match(museum,/https:\/\/chornobyl\.in\.ua\/chernobyl-robot\.html/);
   assert.match(museum,/\.\/archive-search(?:-en)?\.html#checked-museum2011/);
   assert.match(museum,/\.\/variants-audit\.html#source-M01/);
   assert.doesNotMatch(museum,/<img|<iframe|<video/);
 }
 assert.match(ru,/Весна 2011/);
 assert.match(ru,/не акт реставрации отдельной машины/);
 assert.match(ru,/его заводской цвет не установлены/);
 assert.match(en,/Spring 2011/);
 assert.match(en,/not an individual restoration log/);
 assert.match(en,/its factory colour remain unverified/);
});
