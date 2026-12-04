import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const source=new URL('../research/bucket-floor-study.mjs',import.meta.url);
const data=new URL('../research/bucket-floor-results.json',import.meta.url);
const asset=new URL('../research/bucket-floor-comparison.glb',import.meta.url);

test('Floor-only change reproduces both controls and preserves the shaft contacts',()=>{
  const {grid,...expected}=JSON.parse(readFileSync(data,'utf8'));
  const actual=JSON.parse(execFileSync(process.execPath,[fileURLToPath(source)],{encoding:'utf8'}));
  assert.deepEqual(actual,expected);
  assert.equal(grid.length,49);
  assert(grid.every(x=>x.gripper.first==='7'&&x['breaker-arm'].first==='5'));
  const [control,trial]=actual.profiles;
  assert.deepEqual([control.ground.below,trial.ground.below],[382,326]);
  assert.equal(control.ground.worst,trial.ground.worst);
  for(const [name,tools] of Object.entries(control.paths)){
    for(const [tool,a] of Object.entries(tools)){
      const b=trial.paths[name][tool];
      assert.equal(a.first,b.first);assert.equal(a.shaft,b.shaft);assert(b.pairs<=a.pairs);
    }
  }
});

test('Study GLB contains two named bucket shells and no historical-scale claim',()=>{
  const b=readFileSync(asset);
  assert.equal(b.toString('ascii',0,4),'glTF');
  assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
  assert.equal(b.readUInt32LE(16),0x4e4f534a);
  const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.equal(json.scenes[0].extras.historicalScaleKnown,false);
  const roots=json.scenes[0].nodes.map(i=>json.nodes[i]);
  assert.deepEqual(roots.map(r=>r.name),['Ковш · исходный v26','Ковш · опытное дно']);
  assert.deepEqual(roots.map(r=>r.children.length),[10,10]);
  assert.deepEqual(roots.map(r=>[r.extras.innerFoldA,r.extras.innerFoldB]),[[0,0],[.12,.08]]);
});
