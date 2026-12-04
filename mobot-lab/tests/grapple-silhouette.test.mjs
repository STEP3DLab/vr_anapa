import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Grapple scope and accepted scale cells agree with the two fixed archival views',()=>{
 const d=JSON.parse(read('research/grapple-silhouette-evidence.json'));
 const [a,b]=Object.values(d.frames);
 assert.equal(d.scaleGrid.length,33);
 assert.equal(d.twoViewTrials,33**2*360*33*2);
 for(const f of [a,b]){
  assert.equal(f.mask.length,33);
  assert(f.mask.every(row=>/^[01]{33}$/.test(row)));
  assert.equal(f.mask.join('').replaceAll('0','').length,f.compatibleScales);
 }
 assert.deepEqual([a.compatibleScales,b.compatibleScales],[401,440]);
 assert.equal([...a.mask.join('')].filter((v,i)=>v==='1'&&b.mask.join('')[i]==='1').length,d.shared);
 assert.deepEqual(d.edgeSensitivity.map(t=>t.shared),[0,0,3,18]);
 assert.match(read('geometry-audit.html'),/id="grapple-silhouette"/);
 assert.match(read('offline-worker.js'),/'research\/grapple-silhouette-evidence.json'/);
 assert.doesNotThrow(()=>new Function(read('offline-worker.js')));
});
