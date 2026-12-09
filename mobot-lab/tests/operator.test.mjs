import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createOperatorState,travelLimit} from '../operator-controls.js';
import {foldsFrameFit} from '../research/folds-frame-fit.mjs';
import {modelDefinition} from '../variants.js';
import {createYard} from '../operator-yard.js';
import * as T from '../engine/three.module.min.js';

test('Keyboard, touch and controller holds have independent release, stop and bounded travel',()=>{
  const c=createOperatorState(1986),s=c.state;
  c.press('key','forward');c.press('ray','more');c.press('finger','forward');c.advance(.1);
  assert(s.z<0&&s.pose.grab>0);c.release('key');assert(c.active('forward'));
  c.press('stop','stop');const stopped=JSON.stringify(s);c.advance(.1);assert.equal(JSON.stringify(s),stopped);
  c.press('new','forward');for(let i=0;i<850;i++)c.advance(.12);const edge=s.z;assert(edge>=-travelLimit&&edge< -travelLimit+.002);assert.equal(s.limit,'Край площадки');
  c.press('button','more');c.selectYear(1987);assert(!c.active('more')&&!c.active('forward'));
  assert.equal(s.definition.code,'v41-lab');c.chooseJoint(4);c.press('touch','more');c.advance(.1);
  assert(s.pose.arm<0);c.selectYear(1986);assert.equal(s.z,edge);assert.equal(s.definition.code,'v29a-motion');
  assert(s.joints.some(([key])=>key==='boom'));c.press('reset','reset');assert.equal(s.z,0);assert.equal(s.pose.grab,0);
  c.chooseJoint(s.joints.findIndex(([key])=>key==='boom'));c.press('ray','more');c.advance(.3);assert(s.pose.boom>0);c.release('ray');
});
test('Onboard cameras follow the actual vehicle and tool frame; course stays fixed to the chassis',()=>{
  for(const year of [1986,1987]){
    const c=createOperatorState(year),s=c.state,y=createYard(s.definition,year);y.sync(s);
    const at=()=>y.cameras.map(camera=>camera.getWorldPosition(new T.Vector3()));
    const before=at();s.pose.yaw=65;y.sync(s);const turned=at();
    assert(before[0].distanceTo(turned[0])<1e-8);assert(before[1].distanceTo(turned[1])>.35);
    s.z-=2;y.sync(s);const driven=at();assert.equal(before[2].distanceTo(driven[2]),0);
    for(let i=0;i<2;i++)assert(Math.abs(turned[i].z-driven[i].z-2)<1e-8);
    assert(!y.allowTravel(4,-5,0));assert(y.allowTravel(0,0,0));
    const sides=year===1986?[-1,1].map(sign=>y.model.sections['Борт '+sign]):
      y.model.parts.tracks.children.filter(o=>o.isGroup&&Math.abs(o.position.z)>.1);
    s.z=0;y.sync(s);
    c.press('ray','left');c.advance(.23);y.sync(s);
    const spin=sides.map(side=>side.children.find(o=>o.isGroup&&Math.abs(o.rotation.z)>.01).rotation.z);
    assert(spin[0]*spin[1]<0,'tracks counterrotate around a stationary chassis');
    assert(y.allowPose(s.pose));
    if(year===1987){
      assert(!y.allowPose({...s.pose,yaw:0,arm:0,wrist:100,claw:24,bucket:22,tip:12},s.pose),
        'stop the tool just before its geometry cuts into the raised loader');
    }assert.notEqual(y.targets[0].texture,y.targets[1].texture);
    const dir=y.cameras[0].getWorldDirection(new T.Vector3());assert(dir.z<-.8&&dir.y<0);
  }
});
test('Both physical jaw centres stay on the working television at closed, intermediate and open settings',()=>{
  for(const year of [1986,1987]){
    const {state}=createOperatorState(year),yard=createYard(state.definition,year);
    const frame=yard.vehicle.children[0],cam=yard.cameras[1],model=yard.model;
    const jaws=year===1986?[-1,1].map(sign=>model.sections['Ковшевая челюсть '+sign]):model.mechanisms.fingers.map(f=>f.group);
    for(const fraction of [0,.5,1]){
      state.pose[year===1986?'grab':'claw']=fraction*(year===1986?32:24);
      if(year===1987){state.pose.arm=24*fraction-12;state.pose.wrist=70+30*fraction}
      yard.sync(state);
      for(const jaw of jaws){
        const bounds=new T.Box3();jaw.traverseVisible(o=>{if(o.isMesh)bounds.expandByObject(o,true)});
        const centre=frame.localToWorld(bounds.getCenter(new T.Vector3())).project(cam);
        assert(Math.abs(centre.x)<.78&&Math.abs(centre.y)<.78&&centre.z>=-1&&centre.z<=1,
          year+' centre of working jaw outside the usable screen at '+fraction+': '+centre.toArray());
      }
    }
  }
});
test('The overview keeps the bucket and grab inside the CRT at the centre and nearest end of the yard',()=>{
  for(const year of [1986,1987]){
    const {state}=createOperatorState(year),yard=createYard(state.definition,year);
    const {mechanisms}=yard.model,body=yard.vehicle.children[0],camera=yard.cameras[2];
    const parts=year===1986?[mechanisms.scoop,mechanisms.grab]:[mechanisms.scoopShell,mechanisms.fingerHead];
    for(const distance of [0,travelLimit])for(const heading of [Math.PI/2,-Math.PI/2]){
      Object.assign(state,{x:distance,z:distance,heading});
      for(const fraction of [0,.5,1]){
        for(const [key,,min,max] of state.joints)if(key!=='yaw')state.pose[key]=min+(max-min)*fraction;
        yard.sync(state);
        for(const part of parts){
          const bounds=new T.Box3();
          part.traverseVisible(o=>{if(o.isMesh)bounds.expandByObject(o,true)});
          for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
            const point=body.localToWorld(new T.Vector3(x,y,z)).project(camera);
            assert(Math.max(Math.abs(point.x),Math.abs(point.y))<.94,year+' working tool cropped at '+distance);
          }
        }
      }
    }
  }
});
test('Fold and sleeve sizes improve in independent views; unresolved global offsets remain in the score ledger',()=>{
  const bytes=file=>readFileSync(new URL('../'+file,import.meta.url));
  const evidence=foldsFrameFit(),release=JSON.parse(bytes('research/folds-frame-release.json'));
  assert.deepEqual(evidence,JSON.parse(bytes('research/folds-frame-results.json')));
  for(const f of ['M02','F6','F9']){
    const old=evidence['v22-lab'][f],now=evidence['v23a-lab'][f];
    assert(now.spanErrorPx<old.spanErrorPx);assert.equal(now.centreErrorPx,old.centreErrorPx);
    if(f!=='F9')assert(now.sleeve.widthErrorPx<old.sleeve.widthErrorPx);
  }
  assert(evidence['v35-lab'].S04.globalErrorPx>evidence['v34-lab'].S04.globalErrorPx);
  for(const year of [1986,1987]){
    const row=release.models[year],data=bytes(row.glb.file);
    assert.equal(row.glb.sha256,createHash('sha256').update(data).digest('hex'));assert.equal(data.readUInt32LE(8),data.length);
    assert.equal(row.scored,year===1986?57:63);assert.equal(row.positions,year===1986?61:66);
    assert.equal(row.sumAfter-row.sumBefore,year===1986?2:1);assert.equal(row.newlyScored,0);
  }
  const d=modelDefinition(1987,'folds-frame'),m=d.create(T),caps=m.parts.turret.children.filter(o=>o.name==='Видимая головка на полке открытой стойки');
  assert.equal(caps.length,8);
  for(const mode of ['breaker-loader','breaker-arm','gripper']){m.mechanisms.setWorkTool(mode);assert(caps.every(p=>p.visible===(mode==='gripper')))}
});
