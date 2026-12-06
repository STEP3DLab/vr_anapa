import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {cameraStudy} from '../models/ktp63-study.js';
import {mountSlot,mountVersion} from '../models/camera-mount-study.js';
globalThis.document??={createElement:()=>({getContext:()=>null})};

const poseOf=m=>[...m.position.toArray(),...m.quaternion.toArray(),...m.scale.toArray()];
function scene(root,exclude){
  const state=[];
  root.traverse(m=>{
    if(exclude.some(n=>n===m||n.getObjectById(m.id)))return;
    if(m!==root)state.push([m.name,m.parent?.type,poseOf(m),m.visible]);
  });return state;
}
for(const year of [1986,1987])test(year+': single visible mount changes, preserving optics and archive geometry',()=>{
  const camera=cameraStudy(T,year,true,year===1986);
  const mount=cameraStudy(T,year,true,year===1986,true);
  const other=year===1986?[camera.stations[0].children.find(p=>p.name==='Круглая крышка оси корпуса камеры'&&p.position.z>0)]:[];
  assert.equal(mount.mount.parent,mount.stations[mountSlot(year)]);
  assert.equal(mount.model.root.userData.version,mountVersion(year));
  assert.equal(mount.model.root.userData.cameraMountVerified,false);
  assert.equal(camera.mount,null);
  assert.equal(mount.definition.code,camera.definition.code);
  for(const boom of [0,16,32]){
    if(year===1986){camera.model.setPose({boom});mount.model.setPose({boom});}
    assert.deepEqual(scene(mount.model.root,[mount.mount]),scene(camera.model.root,other));
  }
  mount.mount.traverse(part=>{
    if(!part.isMesh)return;
    assert.ok((mount.model.objects??mount.model.meshes).includes(part));
    const box=new T.Box3().setFromObject(part);
    assert.ok(!box.isEmpty()&&[...box.min,...box.max].every(Number.isFinite));
  });
  assert.equal(!!mount.mount.getObjectByName('Трапециевидная переходная рама с окном'),year===1987);
});
