import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {destinations, search} from '../directory.js';

const root = new URL('../', import.meta.url);
test('Directory targets exist and respect the selected robot', () => {
  for (const year of ['1986','1987']) {
    for (const [,items] of destinations(year)) {
      for (const [,href] of items) {
        const url = new URL(href, root);
        assert.ok(existsSync(url), href);
        if (url.hash) {
          const page = new URL(url.href); page.hash=''; page.search='';
          const html = readFileSync(page.pathname.endsWith('/') ? new URL('index.html', page) : page, 'utf8');
          assert.ok(html.includes('id="'+url.hash.slice(1)+'"'), href);
        }
        if (/\/(1987|operator)\.html$/.test(url.pathname)) assert.equal(url.searchParams.get('model'),year);
      }
    }
  }
});
test('Russian queries, equipment codes and empty results', () => {
  for (const term of ['камера','КТП‑63','ковш','кабель','рентген','обломки','пульт авто']) {
    assert.ok(search('1987',term).length, term);
  }
  assert.deepEqual(search('1986','нетрезультатов'),[]);
  assert.deepEqual(search('1986','  '),destinations('1986'));
});

test('Both robots: aliases and direct links to latest comparison, archival register and offline fallback', () => {
  for (const year of ['1986','1987']) {
    for (const [query,target] of [['МОБОТ','Главная'],['ЧХВ','Главная'],['Ч-ХВ','Главная'],['схват','Грейфер и опора'],['КТП63','Камеры КТП-63'],['операторская','Пост оператора'],['фотосверка','Фото и 3D'],['Батанов','Архив Батанова'],['Ботанов','Архив Батанова'],['офлайн','5 ракурсов без 3D'],['сходство','Сходство с оригиналами'],['оценка сходства','Сходство с оригиналами'],['контрольные точки','Сходство с оригиналами'],['баллы','Сходство с оригиналами'],['проценты','Сходство с оригиналами']]) {
      assert.ok(search(year,query).flatMap(x=>x[1]).some(row=>row[0]===target), year+' '+query);
    }
  }
});

test('Explicit machine or year takes precedence over previously selected robot', () => {
  for (const selected of ['1986','1987']) {
    for (const [query,expected] of [['ЧХВ','1986'],['Ч-ХВ','1986'],['ЧВХ','1986'],['Мобот Ч-ХВ','1986'],['1986','1986'],['ЧХВ2','1987'],['Ч-ХВ-2','1987'],['ЧВХ2','1987'],['ЧВХ-2','1987'],['Мобот Ч-ХВ-2','1987'],['1987','1987']]) {
      const first=search(selected,query).flatMap(x=>x[1])[0];
      const url=new URL(first[1],root);
      assert.equal(url.searchParams.get('model'),expected,query+' '+selected);
      assert.equal(url.hash,'#modelView');
      assert.equal(url.searchParams.has('version'),false,'Always use the current version');
    }
  }
});
