import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const html = fs.readFileSync(new URL('../variants-audit.html', import.meta.url), 'utf8');
const script = html.match(/<script id="va-directory-script">([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'archive directory script exists');

function fixture(hash, open = false) {
  const listeners = { win: {}, nav: {}, input: {}, clear: {} };
  const queue = [], scrolls = [];
  const detail = {tagName: 'DETAILS', open, parentElement: null};
  const li = {tagName: 'LI', querySelector: () => null, parentElement: detail,
    scrollIntoView: () => scrolls.push('museum-chornobyl')};
  const nested = {tagName: 'DETAILS', open: false, parentElement: detail};
  const inner = {tagName: 'LI', parentElement: nested, scrollIntoView: () => scrolls.push('nested')};
  const regular = {tagName: 'SECTION', parentElement: null, scrollIntoView: () => scrolls.push('regular'),
    querySelector: () => null};
  const query = {value: '', addEventListener: (key, fn) => listeners.input[key] = fn, focus: () => {}};
  const clear = {addEventListener: (key, fn) => listeners.clear[key] = fn};
  const controls = {hidden: true}, count = {};
  const nav = {addEventListener: (key, fn) => listeners.nav[key] = fn};
  const ids = {'va-links': nav, 'va-search-controls': controls, 'va-query': query, 'va-clear': clear,
    'va-count': count, 'museum-chornobyl': li, nested: inner, regular};
  const links = [{hash: '#museum-chornobyl', textContent: 'Музей'}, {hash: '#regular', textContent: 'Раздел'}];
  const location = {hash};
  vm.runInNewContext(script, {location, document: {getElementById: id => ids[id],
    querySelectorAll: () => links}, window: {addEventListener: (key, fn) => listeners.win[key] = fn},
    requestAnimationFrame: fn => queue.push(fn)});
  return {detail, nested, location, scrolls, listeners, controls, count, links, query,
    flush: () => {while (queue.length) queue.shift()();},
    click: (extra = {}) => listeners.nav.click({button: 0, target: {closest: () => links[0]}, ...extra})};
}

test('Archive fragment opens its collapsed disclosure on direct navigation', () => {
  const f = fixture('#museum-chornobyl'); f.flush();
  assert.equal(f.detail.open, true); assert.deepEqual(f.scrolls, ['museum-chornobyl']);
});
test('Archive fragment restores a disclosure after pageshow and reload', () => {
  const f = fixture('#museum-chornobyl', true); f.detail.open = false;
  f.listeners.win.pageshow(); f.flush();
  assert.equal(f.detail.open, true); assert.deepEqual(f.scrolls, ['museum-chornobyl']);
});
test('Archive fragment follows hash changes without opening unrelated disclosures', () => {
  const f = fixture('#regular'); f.flush();
  assert.equal(f.detail.open, false); assert.deepEqual(f.scrolls, []);
  f.location.hash = '#museum-chornobyl'; f.listeners.win.hashchange(); f.flush();
  assert.equal(f.detail.open, true);
});
test('Clicking the same directory link reopens the section without a hash change', () => {
  const f = fixture('#museum-chornobyl', true); f.detail.open = false;
  f.click(); f.flush(); assert.equal(f.detail.open, true);
});
test('Modified directory clicks preserve the browser navigation behavior', () => {
  const f = fixture('#museum-chornobyl', true); f.detail.open = false;
  f.click({ctrlKey: true}); f.flush(); assert.equal(f.detail.open, false);
});
test('Nested fragment opens every ancestor disclosure', () => {
  const f = fixture('#nested'); f.flush();
  assert.equal(f.detail.open, true); assert.equal(f.nested.open, true);
  assert.deepEqual(f.scrolls, ['nested']);
});
test('Empty, unknown and malformed fragments do not interfere with the archive', () => {
  for (const hash of ['', '#missing', '#%zz']) {
    const f = fixture(hash); f.flush();
    assert.equal(f.detail.open, false); assert.deepEqual(f.scrolls, []);
    assert.equal(f.controls.hidden, false);
  }
});
test('Archive search and reset continue to work with fragment navigation', () => {
  const f = fixture('#regular'); f.query.value = 'музей'; f.listeners.input.input();
  assert.equal(f.links[0].hidden, false); assert.equal(f.links[1].hidden, true);
  f.listeners.clear.click(); assert.equal(f.links[1].hidden, false);
});
