import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const script=new URL('../research/bucket-factorial.mjs',import.meta.url);
const result=new URL('../research/bucket-factorial-results.json',import.meta.url);
test('Bucket factors reproduce: moving the axis exposes the model shaft, not a real-world limit',()=>{
  const full=JSON.parse(readFileSync(result,'utf8'));
  const current=JSON.parse(execFileSync(process.execPath,[fileURLToPath(script)],{encoding:'utf8'}));
  const {grid,...controls}=full;
  assert.deepEqual(current,controls);
  const arm=key=>current.factors[key].motion['breaker-arm'];
  assert.deepEqual(['v23','profile-only','axis-only','v26'].map(k=>arm(k).firstSample),[7,6,6,5]);
  assert.deepEqual(['v23','profile-only','axis-only','v26'].map(k=>arm(k).contactPairsAcrossSamples),[28,35,54,63]);
  assert.equal(arm('axis-only').byPart['Общая ось наклона · схема C'],16);
  assert.equal(arm('v26').byPart['Общая ось наклона · схема C'],16);
  assert.equal(grid.variants,280);assert.equal(grid.photographicallyEligible,111);
  assert.equal(grid.noEarlierThanV23OnCoarseMotion,9);assert.equal(grid.passedAlsoGroundVsV26,0);
  assert.equal(Math.min(...grid.shortlist.map(row=>row.ground.below)),371);
  assert.equal(Math.max(...grid.shortlist.map(row=>row.ground.below)),438);
});

test('The published example uses integer controls and reproduces a real model difference',async()=>{
  const {measureVariant,referenceVariants}=await import('../research/raised-sequence.mjs');
  const pose={yaw:0,arm:6,wrist:96,claw:3,bucket:15,tip:6,track:0};
  const states=make=>measureVariant(make,{steps:1,start:pose,end:pose,tools:['breaker-arm']}).rows
    .filter(row=>row.pair==='head/working').map(row=>row.state);
  assert(states(referenceVariants[0][1]).every(s=>s==='clear-in-checked-scope'));
  assert(states(referenceVariants[3][1]).every(s=>s==='surface-witness'));
});
