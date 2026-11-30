import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {robustness} from '../research/parameter-study-robustness.mjs';
test('The additional visible tip is scored only on SKTB2 and robustness results are reproducible',()=>{const actual=robustness(),expected=JSON.parse(readFileSync(new URL('../research/parameter-study-robustness-results.json',import.meta.url),'utf8'));const compare=(a,b)=>{if(typeof a==='number'){assert(Math.abs(a-b)<1e-7);return}if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return}assert.equal(a,b)};compare(actual,expected);assert.equal(actual.sharedShift.frames[0].includeTip,true);assert.equal(actual.sharedShift.frames[1].includeTip,false);assert(actual.sharedShift.score<=actual.poseOnly.score);});
