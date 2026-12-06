import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {raisedBucketCheck} from '../research/batanov-raised-check.mjs';

const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
test('The raised bucket is a held-out control with both improvements and remaining errors', () => {
  const outcome = raisedBucketCheck();
  assert.deepEqual(outcome, JSON.parse(read('research/batanov-raised-results.json')));
  assert.equal(outcome.wheelErrorsPx.length, 7);
  assert.equal(outcome.wheelRmsPx, 4.58);
  const old = outcome.models['v37-lab'], latest = outcome.models['v38-lab'];
  assert(latest.housing.lengthErrorPx < old.housing.lengthErrorPx);
  assert(latest.housing.endErrorPx > 25);
  assert(latest.housing.roofCentreErrorPx > old.housing.roofCentreErrorPx);
  assert.deepEqual(latest.flange, old.flange);
  assert(latest.flange.errorPx > 160);
  assert.deepEqual(latest.lip, old.lip);
});
test('The two bright faces fall within the edge-reading bounds in two distinct exposures', () => {
  const model = modelDefinition(1986, 'lift-surfaces').create(T);
  const faces = model.sections['Оборудование на конце у ковша'].children
    .filter(child => child.name === 'Светлый круглый диск, назначение C');
  assert.equal(faces.length, 2);
  const [left, right] = faces;
  const diameter = left.geometry.parameters.radiusTop * left.scale.x * 2;
  const fraction = diameter / left.position.distanceTo(right.position);
  assert.equal(Number(fraction.toFixed(3)), .437);
  const frames = JSON.parse(read('research/batanov-front-marks.json')).sources;
  for (const frame of Object.values(frames)) {
    const limits = Array.from({length:16}, (_, combination) => {
      const [a,b,c,d] = frame.edgesX.map((x, i) =>
        x + ((combination & (1<<i)) ? 1 : -1)*frame.edgeTolerancePx);
      return Math.sqrt(1 - (d-a)*(c-b)/((c-a)*(d-b)));
    });
    assert(Math.min(...limits) <= fraction && fraction <= Math.max(...limits));
  }
  assert.notEqual(frames['C3-3'].sha256, frames['C3-4'].sha256);
});
test('The public inventory exposes one text record per supplied file and keeps private Drive links out', () => {
  const content = read('data/batanov-file-review.csv');
  const rows = content.trim().split(/\r?\n/).slice(1);
  const keys = rows.map(row => row.split(',')[0]);
  assert.equal(new Set(keys).size, 96);
  assert.equal(rows.length, 96);
  for (let page=1; page<=77; page++) assert(keys.includes('P'+String(page).padStart(3,'0')));
  assert.equal(rows.filter(row => /,[0-9a-f]{64},\d+,\d+$/.test(row)).length, 96);
  assert.doesNotMatch(content, /drive\.google\.com|googleusercontent\.com/i);
});
