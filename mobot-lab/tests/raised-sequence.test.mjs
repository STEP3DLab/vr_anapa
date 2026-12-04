import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';

test('Release contact summary reproduces all 21 samples in both render qualities',()=>{
  const dir=new URL('../research/',import.meta.url);
  const report=JSON.parse(readFileSync(new URL('raised-sequence-summary.json',dir),'utf8'));
  const data=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('raised-sequence.mjs',dir))],{maxBuffer:12*1024*1024}));
  assert.equal(report.samples,21);
  assert.deepEqual(report.syntheticTests,data.tests);
  assert.deepEqual(report.results.map(x=>x.version),Object.keys(data.results));
  for(const model of report.results){
    const {rows}=data.results[model.version];
    assert.equal(rows.length,2*3*3*report.samples);
    for(const [tool,states] of Object.entries(model.tools)){
      for(const quality of report.qualities){
        const selected=rows.filter(x=>x.tool===tool&&x.quality===quality);
        assert.equal(selected.length,3*report.samples);
        for(const [state,expected] of Object.entries(states)){
          const actual=[...new Set(selected.filter(x=>x.state===state).map(x=>Number(x.name)))].sort((a,b)=>a-b);
          assert.deepEqual(actual,expected,[model.version,tool,state,quality].join('/'));
        }
      }
    }
  }
});
