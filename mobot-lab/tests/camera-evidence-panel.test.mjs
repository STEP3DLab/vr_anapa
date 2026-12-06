import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cameraEvidence,projectedAngle} from '../camera-evidence-panel.js';

test('camera overlay marks lie within the published crops and match the stated photo angles',()=>{
  const off=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
  for(const f of Object.values(cameraEvidence)){
    assert.ok(readFileSync(new URL('../'+f.file,import.meta.url)).length>0);
    assert.ok(off.includes(f.file.slice(2)));
    const [x,y,w,h]=f.close;
    for(const [x1,y1,x2,y2] of f.points){
      assert.ok([x1,x2].every(a=>a>=x&&a<=x+w));
      assert.ok([y1,y2].every(a=>a>=y&&a<=y+h));
    }
  }
  assert.deepEqual(cameraEvidence.dispatch.points.map(p=>Math.round(projectedAngle(p))),[28,29]);
  assert.equal(Math.round(projectedAngle(cameraEvidence.snow.points[0])),25);
});
