import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {destinations, search} from '../directory.js';

const root = new URL('../', import.meta.url);
const home = readFileSync(new URL('index.html', root), 'utf8');
test('Directory targets exist and respect the selected robot', () => {
  for (const year of ['1986','1987']) {
    for (const [,items] of destinations(year)) {
      for (const [,href] of items) {
        const url = new URL(href, root);
        assert.ok(existsSync(url), href);
        if (url.hash) assert.ok(home.includes('id="'+url.hash.slice(1)+'"'), href);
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
