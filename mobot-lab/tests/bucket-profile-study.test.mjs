import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {input,bound,run} from '../research/bucket-profile-study.mjs';
const expected=JSON.parse(readFileSync(new URL('../research/bucket-profile-study-results.json',import.meta.url),'utf8'));
test('fixed-camera planar rigid rotations cannot close the observed endpoint separation',()=>{for(const v of input){const r=bound(v);assert(r.observed<r.interval[0]);assert(r.ratio[0]>0&&r.ratio[1]<1);assert.equal(r.lowConfidence,v.id==='SKTB4')}});
test('joint profile sensitivity grid reproduces stored results; diagnostic only',()=>{const actual=run(input);const compare=(a,b)=>{if(typeof a==='number'){assert(Math.abs(a-b)<1e-7);return}if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return}assert.equal(a,b)};compare(actual,expected);assert(actual.final.score<actual.previous.score);assert(actual.final.k<1);});
