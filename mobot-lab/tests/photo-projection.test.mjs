import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {machines} from '../catalog.js';
import {registrations} from '../registrations.js';
import {photoProjections, createPhotoCamera} from '../photo-projection.js';
import {frameArchive} from '../../research/mobot/1986/v7/archive-camera.mjs';
import {deckCamera} from '../../research/mobot/1987/night-20261118/deck-camera.js';

globalThis.document = {createElement: () => ({getContext: () => null})};
const repo = path => new URL('../../' + path, import.meta.url);
const json = path => JSON.parse(readFileSync(repo(path), 'utf8'));
const archive = json('research/mobot/1986/v7/registration/registration.json');
const landmarks = json('research/mobot/1986/v7/landmarks.json');
const deckViews = json('research/mobot/1987/night-20261118/hood-views.json');
const deckIds = {'1987-before-dispatch': 'SKTB2', '1987-snow-side': 'SKTB4'};
const close = (actual, expected, tolerance = 1e-8) =>
  assert(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected} within ${tolerance}`);
const closePoint = (actual, expected, tolerance) => actual.forEach((v, i) => close(v, expected[i], tolerance));

function project(point, camera, [width, height]) {
  const p = point.clone().project(camera);
  return [(1 + p.x) * width / 2, (1 - p.y) * height / 2];
}

function sourceCamera(key) {
  if (deckIds[key]) return deckCamera(deckViews[deckIds[key]]);
  const figure = key.slice(5), size = landmarks[figure].size;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 80);
  frameArchive(camera, new T.Vector3(), archive.views[figure].camera, size, size[0] / size[1]);
  return camera;
}

function webpSize(key) {
  const bytes = readFileSync(new URL(`../media/${key}.webp`, import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  for (let offset = 12; offset + 8 < bytes.length;) {
    const kind = bytes.toString('ascii', offset, offset + 4), start = offset + 8;
    if (kind === 'VP8 ') return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
    if (kind === 'VP8X') return [bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1];
    if (kind === 'VP8L') {
      const bits = bytes.readUInt32LE(start + 1);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    const length = bytes.readUInt32LE(offset + 4);
    offset = start + length + length % 2;
  }
  assert.fail('No WebP dimensions for ' + key);
}

test('Only the four whole-machine registrations expose immutable fixed-camera metadata', () => {
  assert.deepEqual(Object.keys(photoProjections), [
    '1986-fig6', '1986-fig9', '1987-before-dispatch', '1987-snow-side'
  ]);
  for (const [key, p] of Object.entries(photoProjections)) {
    assert.equal(p.year, Number(key.slice(0, 4)));
    assert(p.method.endsWith('weak-perspective'));
    assert(p.source.every(path => existsSync(repo(path))));
    assert(Object.isFrozen(p.cameraParams));
    assert(Object.isFrozen(p.sourceSize));
    if (p.year === 1986) {
      const figure = key.slice(5);
      assert.deepEqual(p.cameraParams, archive.views[figure].camera);
      assert.deepEqual(p.sourceSize, landmarks[figure].size);
    } else {
      const view = deckViews[deckIds[key]];
      for (const property of ['deckOrigin', 'longitudinal', 'transverse'])
        assert.deepEqual(p.cameraParams[property], view[property]);
      assert.deepEqual(p.sourceSize, [1000, view.imageHeight]);
      assert.deepEqual(p.cameraParams.deckCorner, [.855, .663 + .047 / 2, -.675]);
    }
  }
  for (const key of ['1987-front', '1987-breaker', 'unknown', 'constructor', undefined])
    assert.equal(createPhotoCamera(key), null);
});

for (const [key, p] of Object.entries(photoProjections)) {
  test(`${key}: full-frame projection agrees with the original research camera`, () => {
    const camera = createPhotoCamera(key), reference = sourceCamera(key);
    assert(camera.isOrthographicCamera);
    close((camera.right - camera.left) / (camera.top - camera.bottom), p.sourceSize[0] / p.sourceSize[1]);
    // Exercise origin, height, both planar axes and positions outside the model;
    // reproducing only the viewing direction would fail these comparisons.
    for (const point of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [-1.7, .4, -.8], [2.1, 2.5, 1.2]]) {
      const world = new T.Vector3(...point);
      closePoint(project(world, camera, p.sourceSize), project(world, reference, p.sourceSize));
    }
    if (p.year === 1986) {
      closePoint(project(new T.Vector3(), camera, p.sourceSize), [p.cameraParams.cx, p.cameraParams.cy]);
    } else {
      // The source deck axes are measured pixel vectors, so this also checks
      // the recovered 3D camera independently of the original camera function.
      const corner = new T.Vector3(...p.cameraParams.deckCorner);
      closePoint(project(corner, camera, p.sourceSize), p.cameraParams.deckOrigin);
      for (const [axis, observed] of [[new T.Vector3(1, 0, 0), p.cameraParams.longitudinal], [new T.Vector3(0, 0, 1), p.cameraParams.transverse]]) {
        const shifted = project(corner.clone().add(axis), camera, p.sourceSize);
        closePoint(shifted.map((v, i) => v - p.cameraParams.deckOrigin[i]), observed);
      }
    }
    const snapshot = camera.matrixWorld.toArray();
    const other = createPhotoCamera(key);
    assert.notEqual(camera, other);
    other.position.set(100, 100, 100); other.updateMatrixWorld();
    assert.deepEqual(camera.matrixWorld.toArray(), snapshot);
    closePoint(createPhotoCamera(key).matrixWorld.toArray(), snapshot);
  });

  test(`${key}: WebP resizing preserves every projected point with explicit aspect rounding`, () => {
    const {overlay} = registrations[key], [width, height] = p.sourceSize;
    assert.deepEqual(p.webpSize, webpSize(key));
    assert.deepEqual(p.webpSize, [overlay.width, overlay.height]);
    const sx = overlay.width / width, sy = overlay.height / height;
    // Integer output dimensions round the two scale factors differently.
    // This is under 0.1%, and is applied equally to photo, marks and 3D canvas.
    assert.notEqual(sx, sy);
    assert(Math.abs(sx / sy - 1) < .001);
    const camera = createPhotoCamera(key), world = new T.Vector3(.43, .91, -.27);
    const source = project(world, camera, p.sourceSize);
    closePoint(project(world, camera, p.webpSize), [source[0] * sx, source[1] * sy]);
    closePoint(project(world, camera, [width * .37, height * .37]), source.map(v => v * .37));
    for (const point of overlay.points) {
      const sourcePoint = [point.x / sx, point.y / sy];
      closePoint([sourcePoint[0] * sx, sourcePoint[1] * sy], [point.x, point.y]);
    }
  });
}

function registeredModel(year, key) {
  assert.equal(machines[year].code, year === 1986 ? 'v7' : 'v23');
  const model = machines[year].create(T);
  if (year === 1987) model.mechanisms.setWorkTool(registrations[key].tool);
  machines[year].pose(model, registrations[key].pose);
  model.root.updateMatrixWorld(true);
  return model;
}

function publishedPoint(key, label) {
  const point = registrations[key].overlay.points.find(p => p.kind === 'model' && p.label === label);
  assert(point, 'Missing model landmark: ' + label);
  return [point.x, point.y];
}

for (const key of ['1986-fig6', '1986-fig9']) {
  test(`${key}: the accepted v7 hanger lands on its published current-model marker`, () => {
    const model = registeredModel(1986, key), p = photoProjections[key];
    // This is the physical upper-traverse centre used by final-hanger.mjs.
    const hanger = model.sections['Открытая рамка грейфера'].localToWorld(new T.Vector3(0, -.286, 0));
    const camera = createPhotoCamera(key);
    closePoint(project(hanger, camera, p.sourceSize), project(hanger, sourceCamera(key), p.sourceSize));
    // Published source coordinates are rounded to 0.01 px before WebP resizing.
    closePoint(project(hanger, camera, p.webpSize), publishedPoint(key, 'Траверса грейфера'), .01);
  });
}

function hoodUpperAt(model, camera, view, sourceSize, column) {
  const hood = model.meshes.find(o => o.name.startsWith('Кожух с плоской'));
  const positions = hood.geometry.getAttribute('position');
  const vertices = Array.from({length: positions.count}, (_, i) => new T.Vector3().fromBufferAttribute(positions, i));
  const zNear = Math.min(...vertices.map(v => v.z));
  const points = vertices.filter(v => view.part === 'silhouette' || v.z < zNear + 1e-5)
    .map(v => project(hood.localToWorld(v), camera, sourceSize)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const edge = [];
  for (const p of points) {
    if (edge.length && edge.at(-1)[0] === p[0]) continue;
    while (edge.length >= 2) {
      const [a, b] = edge.slice(-2);
      if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
      edge.pop();
    }
    edge.push(p);
  }
  const index = edge.findIndex(p => p[0] >= column);
  assert(index > 0, 'The measured column must intersect the projected hood');
  const [a, b] = edge.slice(index - 1, index + 1);
  return [column, a[1] + (b[1] - a[1]) * (column - a[0]) / (b[0] - a[0])];
}

for (const [key, column] of [['1987-before-dispatch', 213], ['1987-snow-side', 185]]) {
  test(`${key}: current v23 head pin, hood edge and bucket corner agree with their markers`, () => {
    const model = registeredModel(1987, key), m = model.mechanisms, p = photoProjections[key];
    const camera = createPhotoCamera(key), reference = sourceCamera(key);
    const half = m.distalPin.geometry.parameters.height / 2;
    const head = [-half, half].map(y => m.distalPin.localToWorld(new T.Vector3(0, y, 0)))
      .sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position))[0];
    const cheek = m.scoopShell.children.find(o => o.geometry?.type === 'ExtrudeGeometry' && o.position.z < 0);
    const positions = cheek.geometry.getAttribute('position');
    const vertices = Array.from({length: positions.count}, (_, i) => new T.Vector3().fromBufferAttribute(positions, i));
    const faceZ = Math.min(...vertices.map(v => v.z));
    const rearUpper = vertices.find(v => Math.hypot(v.x - .075, v.y - .23, v.z - faceZ) < 1e-6);
    assert(rearUpper, 'The measured rear upper corner must exist on the rendered cheek');
    const bucket = cheek.localToWorld(rearUpper.clone());
    for (const [label, world] of [['Палец оголовка', head], ['Задний угол боковины ковша', bucket]]) {
      closePoint(project(world, camera, p.sourceSize), project(world, reference, p.sourceSize));
      closePoint(project(world, camera, p.webpSize), publishedPoint(key, label), .01);
    }
    const hood = hoodUpperAt(model, camera, deckViews[deckIds[key]], p.sourceSize, column);
    const referenceHood = hoodUpperAt(model, reference, deckViews[deckIds[key]], p.sourceSize, column);
    closePoint(hood, referenceHood);
    const [sx, sy] = p.webpSize.map((v, i) => v / p.sourceSize[i]);
    closePoint([hood[0] * sx, hood[1] * sy], publishedPoint(key, 'Верх кожуха'), .01);
  });
}
