import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('Both archival views retain the detected repeats, nearby sensitivity and clean controls',()=>{
 const d=JSON.parse(read('research/boom-periodic-evidence.json'));
 assert.equal(d.curveSamplePx,.5);
 const peaks=Object.values(d.frames).map(f=>f.rows.map(r=>r.samples.map(s=>s.firstPeakPx)));
 assert.deepEqual(peaks,[[[3,3,3],[2.75,2.75,2.75]],[[4.25,4.25,4.25],[4.5,4.5,4.75]]]);
 for(const f of Object.values(d.frames))for(const r of f.rows){
  assert.equal(r.controlOutsideBothTraces.firstPeakPx,null);
  assert.equal(r.samples.length,3);
  for(const s of r.samples){
    assert(s.correlation>=.4);
    assert.equal(s.curve.length,41);
  }
 }
 assert.match(read('geometry-audit.html'),/не добавлять условную пружину или кабель в 3D/i);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
 assert.match(read('offline-worker.js'),/'research\/boom-periodic-evidence.json'/);
});
