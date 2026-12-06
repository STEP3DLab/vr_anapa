import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {cameraStudy} from '../models/ktp63-study.js';
import {mountSlot,mountVersion,photographCameraPose1987,photoPitch1987Degrees} from '../models/camera-mount-study.js';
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

test('1987 archived photo is a reversible display pose of the single camera',()=>{
  const {mount,stations,views}=cameraStudy(T,1987,true,false,true);
  const i=mountSlot(1987), station=stations[i], body=views[i];
  assert.ok(station.position.z>0, 'Photo-facing side: the forward scoop appears to the right');
  const shell=poseOf(body);
  const stand=scene(mount,[]);
  const connector=poseOf(body.getObjectByName('КТП-63 · кожух заднего разъёма'));
  const other=scene(stations[1-i],[]);
  const toggle=photographCameraPose1987(T,station,body);
  toggle(true);
  const axle=new T.Vector3(1,0,0).applyQuaternion(body.quaternion).applyQuaternion(station.quaternion);
  const degrees=Math.atan2(Math.abs(axle.y),Math.abs(axle.x))*180/Math.PI;
  assert.ok(Math.abs(degrees-photoPitch1987Degrees)<.00001);
  assert.notDeepEqual(poseOf(body),shell);
  assert.deepEqual(scene(mount,[]),stand);
  assert.deepEqual(scene(stations[1-i],[]),other);
  assert.deepEqual(poseOf(body.getObjectByName('КТП-63 · кожух заднего разъёма')),connector);
  toggle(false);
  assert.deepEqual(poseOf(body),shell);
});
