import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {makeMobot1986} from '../models/mobot-ch-hv-1986-research-v7-model.js';
import {machines} from '../catalog.js';
import {createPhotoCamera,photoProjections} from '../photo-projection.js';
import {registrations} from '../registrations.js';
import {input,hangerPoint,bucketPoint,runStudy} from '../research/parameter-study.mjs';
globalThis.document={createElement:()=>({getContext:()=>null})};
const project=(point,key)=>{const [w,h]=photoProjections[key].sourceSize,p=point.clone().project(createPhotoCamera(key));return [(1+p.x)*w/2,(1-p.y)*h/2]};
const near=(a,b,tol=.025)=>assert(Math.hypot(a[0]-b[0],a[1]-b[1])<tol,JSON.stringify({a,b,tol}));
test('All nine hanger extensions agree with the actual v7 factory in both archived poses',()=>{
  for(const extension of [.060,.075,.090,.105,.120,.135,.150,.165,.180]){
    const m=makeMobot1986(T,extension);
    for(const v of input.hanger){
      const key='1986-'+v.id;m.setPose(registrations[key].pose);
      const world=m.sections['Открытая рамка грейфера'].localToWorld(new T.Vector3(0,-.286,0));
      near(project(world,key),hangerPoint(v,extension));
      const audit=m.auditPose();assert(Number.isFinite(audit.grappleClearance));
      console.log('hanger clearance (nominal ground, no full contacts)',extension,v.id,audit.grappleClearance);
    }
  }
});
test('Analytic loader corner agrees with actual v23 cheek mesh at registered and sampled poses',()=>{
  const m=machines[1987].create(T),scoop=m.mechanisms.scoopShell;
  const cheek=scoop.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&o.position.z<0);
  const pos=cheek.geometry.getAttribute('position'),vertices=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i)),z=Math.min(...vertices.map(v=>v.z));
  const q=vertices.find(v=>Math.hypot(v.x-.075,v.y-.23,v.z-z)<1e-6);assert(q);
  for(const [i,v] of input.bucket.entries()){
    const key=i?'1987-snow-side':'1987-before-dispatch';
    for(const [b,t] of [v.basePose,[-8,-25],[36,25],[11.5,-7.25]]){
      m.mechanisms.setPose({...registrations[key].pose,bucket:b,tip:t});
      near(project(cheek.localToWorld(q.clone()),key),bucketPoint(v.view,[.075,.23],b,t));
    }
  }
});
test('Study is deterministic and numerical results match the stored report',()=>{
  const expected=JSON.parse(readFileSync(new URL('../research/parameter-study-results.json',import.meta.url),'utf8'));
  const actual=runStudy(input);
  // JSON output rounds only in the report, not in data. Float roundoff differs across JS engines.
  const compare=(a,b)=>{if(typeof a==='number'){assert(Math.abs(a-b)<1e-7);return}if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return}assert.equal(a,b)};
  compare(actual,expected);
  assert(actual.hanger.sharedShift.score<=actual.hanger.baseline.score);
  assert(actual.bucket.sharedShift.score<=actual.bucket.poseOnly.score);
});
