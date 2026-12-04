import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studyMastWidth} from '../research/mast-width-study.mjs';
const read=s=>readFileSync(new URL('../'+s,import.meta.url),'utf8');

test('Mast projection study selects only on fig6 and keeps the holdout edge failure visible',()=>{
 const a=studyMastWidth(),saved=JSON.parse(read('research/mast-width-evidence.json'));
 assert.deepEqual(a,saved);
 assert.equal(a.trialTopScale,1.35);
 assert.equal(a.trialIsNotAdopted,true);
 assert.deepEqual(a.views.fig9.meanEdgeError,[71.67,71.67]);
 assert.equal(a.views.fig9.lowerWidth[0],a.views.fig9.lowerWidth[1]);
 assert.deepEqual(a.views.fig9.sensitivity.edgeImprovement,[0,0]);
 assert.match(read('geometry-audit.html'),/71,7 → 71,7 px/);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
 assert.match(read('offline-worker.js'),/'research\/mast-width-evidence.json'/);
});
