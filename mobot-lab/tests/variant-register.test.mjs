import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const file=p=>new URL('../'+p,import.meta.url),get=p=>readFileSync(file(p),'utf8');
test('All 127 items and 2662 applicable version-ratings are visible and downloadable offline',()=>{
 const page=get('variants-audit.html');
 assert.equal([...page.matchAll(/class="va-part"/g)].length,127);
 const td=[...page.matchAll(/data-version="([^"]+)" data-score="([^"]+)"/g)];
 assert.equal(td.length,2662);
 assert.equal(td.filter(r=>r[2]==='н/о').length,154);
 assert(td.every(r=>r[2]==='н/о'||(/^\d+$/.test(r[2])&&+r[2]<=100)));
 assert.equal(get('data/variant-rating.csv').trimEnd().split(/\r?\n/).length,128);
 for(const file of ['variants-audit.html','variants-audit.css','data/variant-rating.csv','research/variant-register-evidence.json']) assert(get('offline-worker.js').includes("'"+file+"'"));
});
test('Version contact and hanger results reproduce with the same settings',()=>{
 const actual=JSON.parse(execFileSync(process.execPath,[fileURLToPath(file('research/variant-register-evidence.mjs'))],{encoding:'utf8'}));
 assert.deepEqual(actual,JSON.parse(get('research/variant-register-evidence.json')));
 assert.deepEqual(actual.motion.variants.map(x=>x.paths['breaker-arm'].first),[13,13,13,13,10,10]);
 assert.deepEqual(actual.motion.variants.map(x=>x.paths.gripper.first),[11,11,12,12,13,13]);
});

test('v15 only raises the visible grapple cheek details; unknowns stay unknown',()=>{
 const page=get('variants-audit.html'), d=JSON.parse(get('research/v15-jaw-marks-evidence.json'));
 const getCells=v=>[...page.matchAll(new RegExp('data-version="'+v+'" data-score="([^"]+)"','g'))].map(m=>m[1]);
 const before=getCells('v14'),after=getCells('v15');
 assert.equal(after.length,61);
 assert.equal(after.filter(x=>x==='н/о').length,4);
 assert.deepEqual(after.flatMap((x,i)=>x===before[i]?[]:[[before[i],x]]),[['63','65']]);
 assert.equal(after.filter(x=>x!=='н/о').reduce((n,x)=>n+Number(x),0),d.sum.v15);
 assert.deepEqual(d.v14,[30,21,12]);assert.deepEqual(d.v15,[30,21,14]);
 assert.match(page,/data-summary-version="v15"[^\n]*<td>60,44<\/td>/);
 for(const f of ['media/compare/jaw-cheeks-v14.webp','media/compare/jaw-cheeks-v15.webp','research/v15-jaw-marks-evidence.json'])
  assert(get('offline-worker.js').includes("'"+f+"'"));
});
