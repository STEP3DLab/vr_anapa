import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {separatePose} from '../research/suspension-pose-separation.mjs';
test('fixed chassis photographs reject pose-only alignment of the three suspension landmarks',()=>{
  const fit=separatePose();
  const recorded=JSON.parse(readFileSync(new URL('../research/suspension-pose-separation.json',import.meta.url),'utf8'));
  assert.deepEqual(fit,recorded);
  assert.ok(Object.values(fit).every(f=>f.compatibleAll===0&&f.wideCompatibleAll===0));
  assert.ok(fit.F6.bestWithPinInReadingBand.traverse<fit.F6.baseline.traverse);
  assert.ok(fit.F6.bestWithPinInReadingBand.traverse>fit.F6.readingBandsPx.top);
  assert.ok(fit.F9.pinFit.pivot>fit.F9.readingBandsPx.pin);
  assert.ok(fit.F9.widePinFit.pivot<fit.F9.readingBandsPx.pin);
  for(const frame of Object.values(fit)){
    assert.ok(frame.jointFit.worstRatio>1);
    assert.ok(frame.jointFit.worstRatio<=frame.baseline.worstRatio);
    assert.ok(frame.wideJointFit.worstRatio>1);
    assert.ok(frame.wideJointFit.worstRatio<=frame.jointFit.worstRatio);
  }
  assert.equal(fit.M02.jointFit.worstRatio,5.44);
  assert.equal(fit.M02.wideJointFit.worstRatio,4.97);
  assert.equal(fit.F9.jointFit.worstRatio,fit.F9.wideJointFit.worstRatio);
});
