import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/photo-observations.json'), 'utf8'));
const base = 'https://step3dlab.github.io/vr_anapa/mobot-lab/';
const registrations = await import('../registrations.js');

test('Архивные области привязаны к точным исходным фотографиям и остаются внутри кадра', () => {
  assert.equal(data.photos.length, 2);
  assert.equal(new Set(data.photos.map(photo => photo.id)).size, data.photos.length);
  for (const photo of data.photos) {
    const original = fs.readFileSync(path.resolve(root, photo.original));
    const localCopy = fs.readFileSync(path.resolve(root, photo.fullImage));
    const blob = createHash('sha1').update(`blob ${original.length}\0`).update(original).digest('hex');
    assert.equal(blob, photo.originalBlob, `${photo.id}: смена оригинала требует проверки координат`);
    assert.deepEqual(localCopy, original, `${photo.id}: локальная копия сохраняет точные байты оригинала`);
    const localURL = new URL(photo.fullImage, base);
    assert.equal(localURL.origin, new URL(base).origin);
    assert.ok(localURL.pathname.startsWith(new URL(base).pathname + 'media/observations/'), `${photo.id}: оригинал для просмотра внутри автономного сайта`);
    assert.ok(fs.existsSync(path.resolve(root, photo.image)), `${photo.id}: есть обзорное изображение`);
    assert.equal(photo.observations.length, 4);
    assert.equal(new Set(photo.observations.map(item => item.id)).size, photo.observations.length);
    for (const item of photo.observations) {
      const [left, top, right, bottom] = item.region;
      assert.ok(item.region.every(Number.isFinite));
      assert.ok(0 <= left && left < right && right <= photo.width, `${photo.id}/${item.id}: горизонтальные границы`);
      assert.ok(0 <= top && top < bottom && bottom <= photo.height, `${photo.id}/${item.id}: вертикальные границы`);
      assert.ok(item.visible.trim().length > 20 && item.unknown.trim().length > 20, `${photo.id}/${item.id}: наблюдение и ограничение`);
    }
  }
});

test('Каждый переход в 3D открывает существующую регистрацию именно выбранного кадра', () => {
  for (const photo of data.photos) {
    const url = new URL(photo.comparison, base);
    assert.equal(url.origin, new URL(base).origin);
    assert.equal(url.pathname, new URL(base).pathname);
    assert.equal(url.searchParams.get('model'), '1987');
    assert.equal(url.searchParams.get('mode'), 'photo');
    assert.equal(url.searchParams.get('photo'), photo.id);
    assert.equal(url.searchParams.get('marks'), '1');
    assert.ok(registrations.registrations[photo.id], `${photo.id}: существующий архивный ракурс`);
    assert.match(new URL(photo.source).hostname, /(^|\.)sktbpr\.ru$/);
  }
});
