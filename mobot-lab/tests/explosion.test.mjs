import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {variants,modelDefinition} from '../variants.js';
import {inspections} from '../inspection.js';
import {createExplosion} from '../explosion.js';
import {createIsolation} from '../isolation.js';
import {assess1986Pose,assessPose} from '../pose-check.js';
import {readScene,sceneURL} from '../scene-link.js';
globalThis.document={createElement:()=>({getContext:()=>null})};

function snapshot(root) {
  root.updateWorldMatrix(true,true);const rows=[];
  root.traverse(node=>rows.push({node,parent:node.parent,visible:node.visible,
    position:node.position.toArray(),rotation:node.quaternion.toArray(),scale:node.scale.toArray(),
    local:node.matrix.toArray(),world:node.matrixWorld.toArray(),auto:node.matrixAutoUpdate,
    positions:node.geometry?.getAttribute('position').array.slice(),
    instances:node.isInstancedMesh?node.instanceMatrix.array.slice():null}));return rows;
}
function unchanged(rows,{restored=true,visibility=true}={}) {
  for(const row of rows) {
    const n=row.node;assert.equal(n.parent,row.parent);
    if(visibility)assert.equal(n.visible,row.visible);
    if(row.positions)assert.deepEqual(n.geometry.getAttribute('position').array,row.positions);
    if(restored) {
      assert.deepEqual(n.position.toArray(),row.position);assert.deepEqual(n.quaternion.toArray(),row.rotation);assert.deepEqual(n.scale.toArray(),row.scale);
      assert.deepEqual(n.matrix.toArray(),row.local);assert.deepEqual(n.matrixWorld.toArray(),row.world);assert.equal(n.matrixAutoUpdate,row.auto);
      if(row.instances)assert.deepEqual(n.instanceMatrix.array,row.instances);
    }
  }
}

test('Exploded inspection restores the exact articulated scene across all revisions, tools and poses',()=>{
  let checked=0;
  for(const year of [1986,1987])for(const revision of variants[year]) {
    const def=modelDefinition(year,revision.id),model=def.create(T);
    for(const tool of year===1986?['gripper']:['gripper','breaker-arm','breaker-loader']) {
      if(year===1987)model.mechanisms.setWorkTool(tool);
      const controller=createExplosion(model,inspections[year],def);
      assert.equal(controller.unassigned.length,0);
      for(const yaw of [0,73]) {
        def.pose(model,{...def.initial,yaw,...(year===1986?{boom:19,grab:22}:{arm:-12,claw:18})});
        const before=snapshot(model.root);
        const poseReport=()=>year===1986?assess1986Pose(model).report.status:assessPose(model,tool).report.status;
        const status=poseReport();
        for(const amount of [20,60,100,35,60]) {
          assert.equal(controller.set(amount),amount);assert.equal(controller.active,true);
          unchanged(before,{restored:false});
          const moved=before.filter(row=>row.positions&&row.node.matrixWorld.elements.some((n,i)=>Math.abs(n-row.world[i])>1e-7));
          assert(moved.length>20);
          for(const row of before.filter(r=>r.positions))for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,15])
            assert(Math.abs(row.node.matrixWorld.elements[i]-row.world[i])<1e-10,'A rigid presentation offset must not strain an assembly');
          controller.restore();unchanged(before);assert.equal(poseReport(),status);checked++;
        }
        controller.set(60);const once=snapshot(model.root);controller.set(60);
        for(const row of once)if(row.positions)assert.deepEqual(row.node.matrixWorld.toArray(),row.world,'Repeated application must not accumulate offsets');
        controller.set(NaN);assert.equal(controller.amount,0);unchanged(before);
      }
    }
  }
  console.log('Reversible exploded scenes:',checked,'revision/tool/pose/amount combinations');
});

test('Instanced fasteners on opposite tracks move to the correct side even under a transformed root',()=>{
  const root=new T.Group();root.position.set(.7,1.2,-.5);root.rotation.set(.1,.6,-.2);root.scale.set(1.3,.8,1.1);
  const screws=new T.InstancedMesh(new T.BoxGeometry(.03,.03,.03),new T.MeshBasicMaterial(),2);
  screws.setMatrixAt(0,new T.Matrix4().makeTranslation(.2,.3,-.6));screws.setMatrixAt(1,new T.Matrix4().makeTranslation(.2,.3,.6));root.add(screws);
  const before=snapshot(root),controller=createExplosion({root},[{id:'track',selection:()=>screws}]);
  controller.set(100);const inverse=root.matrixWorld.clone().invert();
  for(const [i,z] of [[0,-1.25],[1,1.25]]) {
    const instance=new T.Matrix4();screws.getMatrixAt(i,instance);
    const position=new T.Vector3().setFromMatrixPosition(instance).applyMatrix4(screws.matrixWorld).applyMatrix4(inverse);
    assert(position.distanceTo(new T.Vector3(.2,.3,z))<1e-6);
  }
  controller.restore();unchanged(before);
});

test('Renderable ancestors and different child assembly selections never receive two presentation offsets',()=>{
  const root=new T.Group(),parent=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()),intermediate=new T.Group();
  const child=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
  parent.position.set(.2,.4,0);parent.rotation.z=.4;intermediate.position.set(.1,.3,0);child.position.set(.5,.6,0);
  root.add(parent);parent.add(intermediate);intermediate.add(child);
  const controller=createExplosion({root},[{id:'mast',selection:()=>parent},{id:'boom',selection:()=>child}]),before=snapshot(root);
  controller.set(100);
  const originalParent=new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(before.find(x=>x.node===parent).world));
  const originalChild=new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(before.find(x=>x.node===child).world));
  assert(parent.getWorldPosition(new T.Vector3()).sub(originalParent).distanceTo(new T.Vector3(0,.45,0))<1e-10);
  assert(child.getWorldPosition(new T.Vector3()).sub(originalChild).distanceTo(new T.Vector3(-.45,1.15,-.5))<1e-10);
  controller.restore();unchanged(before);
});

test('Isolation and exploded inspection restore independently without exposing inactive tools',()=>{
  for(const year of [1986,1987])for(const revision of variants[year]) {
    const def=modelDefinition(year,revision.id),model=def.create(T);def.pose(model,def.initial);
    if(year===1987)model.mechanisms.setWorkTool('breaker-loader');
    const before=snapshot(model.root),isolation=createIsolation(model.root),exploded=createExplosion(model,inspections[year],def);
    const tools=inspections[year].filter(p=>['body','track','tool','grab'].includes(p.id));
    exploded.set(70);
    for(const part of tools) {
      assert(isolation.apply(part.selection(model)));
      const visible=new Set();model.root.traverseVisible(n=>{if(n.isMesh)visible.add(n)});
      assert(visible.size>0);assert([...visible].every(n=>before.find(r=>r.node===n).visible));
    }
    exploded.restore();unchanged(before,{visibility:false});isolation.restore();unchanged(before);
    isolation.apply(tools[0].selection(model));exploded.set(30);isolation.restore();exploded.restore();unchanged(before);
  }
});

test('Scene links bound the presentation offset and cannot carry it into operating or photo modes',()=>{
  const def=modelDefinition(1987,'jaw');
  const state={year:1987,def,version:'jaw',mode:'parts',part:'tool',pose:def.initial,tool:'gripper',isolated:true,explosion:65};
  const url=sceneURL('https://example.test/mobot-lab/',state);
  const decode=query=>readScene(new URLSearchParams(query),def,[],inspections[1987]);
  const restored=decode(new URL(url).search);
  assert.equal(restored.explosion,65);assert.equal(restored.isolated,true);assert.equal(restored.version,'jaw');
  for(const [value,expected] of [['999',100],['-4',0],['60.4',60],['99.7',100],['NaN',0],['Infinity',0],['1e2',0],['',0]])
    assert.equal(decode('mode=parts&explode='+value).explosion,expected);
  for(const mode of ['drive','photo']) {
    assert.equal(decode('mode='+mode+'&explode=65').explosion,0);
    const target=new URL(sceneURL(url,{...state,mode,photo:{file:'ref.webp'}}));
    assert.equal(target.searchParams.has('explode'),false);
  }
});
