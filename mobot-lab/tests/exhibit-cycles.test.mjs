import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {machines} from '../catalog.js';
import {readScene,sceneURL} from '../scene-link.js';
const script=new URL('../research/exhibit-cycles.mjs',import.meta.url);
const result=new URL('../research/exhibit-cycles-results.json',import.meta.url);

test('All four published exercise cycles reproduce the reported geometry screen',()=>{
  const out=JSON.parse(execFileSync(process.execPath,[fileURLToPath(script)],{encoding:'utf8'}));
  assert.deepEqual(out,JSON.parse(readFileSync(result,'utf8')));
  assert.deepEqual(out.variants['v27-lab'],out.variants.v23);
  for(const qualities of Object.values(out.variants))for(const rows of Object.values(qualities)){
    assert.deepEqual(rows.map(r=>r.cycle),['gripper','loader','breaker-arm','breaker-loader']);
    assert.equal(rows.reduce((n,r)=>n+r.samples,0),420);
    assert.equal(rows.reduce((n,r)=>n+r.cylinderTests,0),336);
    for(const row of rows)for(const key of ['boundsOverlap','cylinderConfirmed','cylinderUnresolved','belowDatum'])
      assert.equal(row[key],0,[row.cycle,key].join('/'));
  }
});

test('Cycle links preserve the chosen cycle and exact pose, without affecting photo links',()=>{
  const def=machines[1987];
  const args={year:1987,def,mode:'drive',pose:{...def.initial,bucket:23},tool:'gripper',cycle:'loader'};
  const url=new URL(sceneURL('https://example.test/mobot-lab/',args));
  const restored=readScene(url.searchParams,def,[],[]);
  assert.equal(restored.cycle,'loader');
  assert.equal(restored.pose.bucket,23);
  assert.equal(readScene(new URLSearchParams('cycle=unknown'),def,[],[]).cycle,null);
  assert.equal(readScene(new URLSearchParams('mode=photo&cycle=loader'),def,[],[]).cycle,null);
  assert(!new URL(sceneURL(url,{...args,dual:true})).searchParams.has('cycle'));
  assert(!new URL(sceneURL(url,{...args,contact:true})).searchParams.has('cycle'));
});
