import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const file=p=>new URL(p,import.meta.url);
test('One common grid and contact path produce the comparison shown in the release',()=>{
  const disk=JSON.parse(readFileSync(file('../research/bucket-common-results.json'),'utf8'));
  const run=execFileSync(process.execPath,[fileURLToPath(file('../research/bucket-floor-study.mjs')),'--common'],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(run),disk);
  assert.deepEqual(disk.versions.map(x=>x.id),['v23','v26','floor-only']);
  const table={
    lip:disk.versions.map(x=>x.lip.below),
    assembly:disk.versions.map(x=>x.assembly.below),
    worst:disk.versions.map(x=>x.assembly.worst.toFixed(3).replace('-','−').replace('.',',')),
    first:disk.versions.map(x=>x.paths.main['breaker-arm'].first)
  };
  assert.deepEqual(table.lip,[253,293,293]);
  assert.deepEqual(table.assembly,[351,382,326]);
  assert.deepEqual(table.first,[13,10,10]);
  const page=readFileSync(file('../release.html'),'utf8');
  for(const [key, cells] of Object.entries(table)){
    const row=page.match(new RegExp('data-metric="'+key+'">([^\n]+)'));
    assert(row,key);
    assert.deepEqual([...row[1].matchAll(/<td>(.*?)<\/td>/g)].map(x=>x[1]),cells.map(String));
  }
});
