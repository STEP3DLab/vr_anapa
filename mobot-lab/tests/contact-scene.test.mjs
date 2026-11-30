import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {assessPose} from '../pose-check.js';
import {createLoaderContactScene} from '../contact-scene.js';

globalThis.document={createElement:()=>({getContext:()=>null})};
const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};

function fixture(version='baseline',transformed=false) {
  const def=modelDefinition(1987,version),model=def.create(T);
  model.mechanisms.setWorkTool('gripper');def.pose(model,critical);
  if(transformed){model.root.position.set(.37,.23,-.45);model.root.rotation.set(.13,-.31,.07);model.root.scale.set(1.1,.8,1.2)}
  return {def,model,witness:assessPose(model,'gripper').report.loaderContacts.witness};
}
function visibleMeshes(root) {
  const rows=[];root.traverseVisible(mesh=>{if(mesh.isMesh)rows.push(mesh)});return rows;
}
function state(root) {
  const rows=[];root.traverse(node=>rows.push({node,parent:node.parent,children:[...node.children],visible:node.visible,
    position:node.position.toArray(),rotation:node.quaternion.toArray(),scale:node.scale.toArray(),
    matrix:node.matrix.toArray(),world:node.matrixWorld.toArray(),auto:node.matrixAutoUpdate,
    material:node.material,geometry:node.geometry,positions:node.geometry?.attributes.position.array.slice(),
    instances:node.isInstancedMesh?node.instanceMatrix.array.slice():null}));return rows;
}
function unchanged(rows) {
  for(const row of rows) {
    const n=row.node;assert.equal(n.parent,row.parent);assert.deepEqual(n.children,row.children);assert.equal(n.visible,row.visible);
    assert.deepEqual(n.position.toArray(),row.position);assert.deepEqual(n.quaternion.toArray(),row.rotation);assert.deepEqual(n.scale.toArray(),row.scale);
    assert.deepEqual(n.matrix.toArray(),row.matrix);assert.deepEqual(n.matrixWorld.toArray(),row.world);assert.equal(n.matrixAutoUpdate,row.auto);
    assert.equal(n.material,row.material);assert.equal(n.geometry,row.geometry);
    if(row.positions)assert.deepEqual(n.geometry.attributes.position.array,row.positions);
    if(row.instances)assert.deepEqual(n.instanceMatrix.array,row.instances);
  }
}

test('Contact inspection preserves the actual pair and world geometry in every 1987 revision, including a transformed root',()=>{
  for(const version of ['baseline','trial','jaw'])for(const transformed of [false,true]) {
    const {model,witness}=fixture(version,transformed),before=state(model.root),sources=visibleMeshes(model.root);
    const view=createLoaderContactScene(model,'gripper',witness);assert(view);
    assert.notEqual(view.root,model.root);assert.equal(view.root.parent,null);
    assert.equal(view.target.geometry,model.mechanisms.fingers[0].jawPins[1].geometry);
    assert.equal(view.cylinder.geometry,model.mechanisms.loaderHousings[0].o.geometry);
    assert.equal(view.target.userData.sourceUuid,model.mechanisms.fingers[0].jawPins[1].uuid);
    assert.equal(view.cylinder.userData.sourceUuid,model.mechanisms.loaderHousings[0].o.uuid);
    assert.equal(visibleMeshes(view.root).length,3,'The default view contains the pair and its witness marker');
    assert.equal(view.groundY,model.groundY);assert.equal(view.root.userData.modelOnly,true);
    assert.equal(view.root.userData.allPairsChecked,false);
    assert.deepEqual(view.pointAnchor.position.toArray(),witness.point);
    const bounds=new T.Box3();
    for(const source of [model.mechanisms.fingers[0].jawPins[1],model.mechanisms.loaderHousings[0].o])
      bounds.union(new T.Box3().setFromObject(source,true));
    assert(bounds.min.distanceTo(view.pairBounds.min)<1e-12);assert(bounds.max.distanceTo(view.pairBounds.max)<1e-12);
    assert(view.pairBounds.containsPoint(new T.Vector3(...witness.point)));
    view.setContext(true);const copies=visibleMeshes(view.root).filter(mesh=>mesh!==view.pointAnchor);
    assert.equal(copies.length,sources.length,'Inactive tools must not appear when context is enabled');
    for(const source of sources) {
      const copy=copies.find(mesh=>mesh.userData.sourceUuid===source.uuid);assert(copy);
      assert.notEqual(copy,source);assert.equal(copy.geometry,source.geometry);assert.notEqual(copy.material,source.material);
      assert.deepEqual(copy.matrixWorld.toArray(),source.matrixWorld.toArray());assert.equal(copy.material.transparent,false);
      if(source.isInstancedMesh){assert.notEqual(copy.instanceMatrix.array,source.instanceMatrix.array);assert.deepEqual(copy.instanceMatrix.array,source.instanceMatrix.array)}
    }
    view.setContext(false);assert.equal(visibleMeshes(view.root).length,3);
    unchanged(before);view.dispose();unchanged(before);
  }
});

test('Inspection remains a fixed pose after the live mechanisms and instance buffers move',()=>{
  const {def,model,witness}=fixture(),view=createLoaderContactScene(model,'gripper',witness);
  view.setContext(true);const snapshot=visibleMeshes(view.root).map(mesh=>({mesh,matrix:mesh.matrixWorld.toArray(),instances:mesh.isInstancedMesh?mesh.instanceMatrix.array.slice():null}));
  def.pose(model,{...def.initial,track:80});model.root.updateMatrixWorld(true);view.root.updateMatrixWorld(true);
  for(const {mesh,matrix,instances} of snapshot) {
    assert.deepEqual(mesh.matrixWorld.toArray(),matrix);
    if(instances)assert.deepEqual(mesh.instanceMatrix.array,instances);
  }
  view.dispose();
});

test('Disposing an inspection releases only its own materials, marker and instance resources, once',()=>{
  const {model,witness}=fixture(),before=state(model.root),view=createLoaderContactScene(model,'gripper',witness);
  const sourceResources=new Set();model.root.traverse(mesh=>{
    if(mesh.geometry)sourceResources.add(mesh.geometry);
    for(const material of [mesh.material].flat().filter(Boolean)) {
      sourceResources.add(material);for(const value of Object.values(material))if(value?.isTexture)sourceResources.add(value);
    }
  });
  let sourceDisposals=0;for(const resource of sourceResources)resource.addEventListener('dispose',()=>sourceDisposals++);
  const owned=new Set([view.pointAnchor.geometry]);
  view.root.traverse(mesh=>{if(mesh.material)owned.add(mesh.material);if(mesh.isInstancedMesh)owned.add(mesh)});
  const counts=new Map([...owned].map(resource=>[resource,0]));
  for(const resource of owned)resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1));
  view.dispose();view.dispose();view.setContext(true);
  assert.equal(sourceDisposals,0);for(const count of counts.values())assert.equal(count,1);
  assert.equal(view.root.children.length,0);unchanged(before);
});

test('Missing, mismatched and malformed witness data cannot create an inspection',()=>{
  const {model,witness}=fixture(),other=fixture();
  for(const [m,tool,w] of [
    [null,'gripper',witness],[model,'gripper',null],[model,'breaker-arm',witness],
    [model,'gripper',{...witness,point:[NaN,0,0]}],[model,'gripper',{...witness,point:[0,0]}],
    [model,'gripper',{...witness,targetPath:[999]}],[other.model,'gripper',witness],
    [{...model,root:other.model.root},'gripper',witness]
  ])assert.equal(createLoaderContactScene(m,tool,w),null);
});
