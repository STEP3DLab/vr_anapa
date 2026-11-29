import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {variants,modelDefinition} from '../variants.js';
import {exportSnapshot,encodeSnapshot} from '../export-model.js';
import {createIsolation} from '../isolation.js';
import {inspections} from '../inspection.js';
import {createExplosion} from '../explosion.js';
globalThis.document={createElement:()=>({getContext:()=>null})};
// Node provides Blob; FileReader is the browser adapter used by the upstream exporter.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}
  async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}
};
function unpack(buffer) {
  const view=new DataView(buffer);
  assert.equal(view.getUint32(0,true),0x46546c67);assert.equal(view.getUint32(4,true),2);
  assert.equal(view.getUint32(8,true),buffer.byteLength);assert.equal(view.getUint32(16,true),0x4e4f534a);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,view.getUint32(12,true))));
}
function visible(root) {
  const values=[];root.traverseVisible(node=>{if(node.isMesh)values.push({name:node.name,matrix:[...node.matrixWorld.elements],count:node.isInstancedMesh?node.count:1})});return values;
}

test('GLB snapshots preserve pose and every visible instance across all revisions and tools without changing the live model',async()=>{
  for(const year of [1986,1987])for(const revision of variants[year]) {
    const def=modelDefinition(year,revision.id),model=def.create(T);
    for(const tool of year===1986?['gripper']:['gripper','breaker-arm','breaker-loader']) {
      if(year===1987)model.mechanisms.setWorkTool(tool);
      const pose={...def.initial,yaw:46,...(year===1986?{boom:20}:{arm:-12})};
      def.pose(model,pose);model.root.updateMatrixWorld(true);
      const before=visible(model.root),metadata={year,version:revision.id,code:revision.code,tool,pose};
      const scene=exportSnapshot(model.root,metadata);
      // Changing the live pose after a snapshot must not change its geometry transforms.
      def.pose(model,def.initial);
      const gltf=unpack(await encodeSnapshot(scene));
      def.pose(model,pose);model.root.updateMatrixWorld(true);
      assert.deepEqual(visible(model.root),before);
      const extras=gltf.scenes[0].extras.reconstruction;
      assert.equal(extras.year,year);assert.equal(extras.code,revision.code);
      assert.equal(extras.physicalScaleKnown,false);assert.deepEqual(extras.pose,pose);
      const counts=gltf.nodes.filter(n=>n.mesh!==undefined).map(node=>{
        const instance=node.extensions?.EXT_mesh_gpu_instancing;
        return instance?gltf.accessors[instance.attributes.TRANSLATION].count:1;
      });
      assert.equal(counts.reduce((a,b)=>a+b,0),before.reduce((sum,n)=>sum+n.count,0));
      const sourcePositions=before.map(n=>n.matrix.slice(12,15));
      assert(sourcePositions.some(v=>v.some(n=>Math.abs(n)>.1)));
      assert(gltf.meshes.length>100);assert.equal(gltf.animations,undefined);
    }
  }
});

test('Exporting an isolated assembly includes only the currently visible node and leaves isolation reversible',async()=>{
  const def=modelDefinition(1987,'jaw'),model=def.create(T);def.pose(model,def.initial);
  const isolation=createIsolation(model.root),all=visible(model.root);
  const part=inspections[1987].find(p=>p.id==='tool');
  assert(isolation.apply(part.selection(model)));
  const subset=visible(model.root);
  const scene=exportSnapshot(model.root,{year:1987,code:'v25-lab',version:'jaw',isolated:true,part:part.id,pose:def.initial});
  const gltf=unpack(await encodeSnapshot(scene));
  assert(gltf.nodes.filter(n=>n.mesh!==undefined).length<all.length);
  assert.equal(gltf.scenes[0].extras.reconstruction.part,'tool');
  assert.deepEqual(visible(model.root),subset);
  isolation.restore();assert.deepEqual(visible(model.root),all);
});

test('An exploded GLB preserves the presentation matrices and explicitly identifies schematic distances',async()=>{
  const def=modelDefinition(1987,'jaw'),model=def.create(T);def.pose(model,def.initial);
  const explosion=createExplosion(model,inspections[1987],def),assembled=visible(model.root);
  explosion.set(65);const presented=visible(model.root);
  assert(presented.some((row,i)=>JSON.stringify(row.matrix)!==JSON.stringify(assembled[i].matrix)));
  const metadata={year:1987,code:def.code,version:'jaw',pose:def.initial,tool:'gripper',explosion:65};
  const gltf=unpack(await encodeSnapshot(exportSnapshot(model.root,metadata)));
  const info=gltf.scenes[0].extras.reconstruction;
  assert.equal(info.explosion,65);assert.equal(info.physicalScaleKnown,false);assert.match(info.contents,/Offsets are schematic/);
  assert.deepEqual(visible(model.root),presented);assert.equal(explosion.amount,65);
  const arm=model.root.getObjectByName('Верхний продольный элемент стрелы');
  const exported=gltf.nodes.find(node=>node.name===arm?.name);
  assert(arm&&exported);
  const expected=arm.matrix.toArray(),actual=exported.matrix;
  assert(actual);actual.forEach((n,i)=>assert(Math.abs(n-expected[i])<1e-12));
  explosion.restore();assert.deepEqual(visible(model.root),assembled);
});
