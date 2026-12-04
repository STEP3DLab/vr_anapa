import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const file=p=>new URL('../'+p,import.meta.url),get=p=>readFileSync(file(p),'utf8');
test('All 127 items and 762 applicable version-ratings are visible and downloadable offline',()=>{
 const page=get('variants-audit.html');
 assert.equal([...page.matchAll(/class="va-part"/g)].length,127);
 const td=[...page.matchAll(/data-version="([^"]+)" data-score="([^"]+)"/g)];
 assert.equal(td.length,762);
 assert.equal(td.filter(r=>r[2]==='н/о').length,48);
 assert(td.every(r=>r[2]==='н/о'||(+r[2]>0&&+r[2]<90)));
 assert.equal(get('data/variant-rating.csv').trimEnd().split(/\r?\n/).length,128);
 for(const file of ['variants-audit.html','variants-audit.css','data/variant-rating.csv','research/variant-register-evidence.json']) assert(get('offline-worker.js').includes("'"+file+"'"));
});
test('Version contact and hanger results reproduce with the same settings',()=>{
 const actual=JSON.parse(execFileSync(process.execPath,[fileURLToPath(file('research/variant-register-evidence.mjs'))],{encoding:'utf8'}));
 assert.deepEqual(actual,JSON.parse(get('research/variant-register-evidence.json')));
 assert.deepEqual(actual.motion.variants.map(x=>x.paths['breaker-arm'].first),[13,13,13,13,10,10]);
 assert.deepEqual(actual.motion.variants.map(x=>x.paths.gripper.first),[11,11,12,12,13,13]);
});
