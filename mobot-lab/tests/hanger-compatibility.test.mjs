import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {makeMobot1986} from '../models/mobot-ch-hv-1986-research-v7-model.js';
import {createPhotoCamera,photoProjections} from '../photo-projection.js';
import {input,matrix,run} from '../research/hanger-compatibility.mjs';
globalThis.document={createElement:()=>({getContext:()=>null})};
test('diagnostic translation projects through the actual counter-rotated v7 suspension frame',()=>{
 const model=makeMobot1986(T),grab=model.mechanisms.grab;
 for(const v of input)for(const reading of ['original','patch']){
  const {yaw,boom}=v[reading];model.setPose({yaw,boom});
  const key='1986-'+v.id,cam=createPhotoCamera(key),[w,h]=photoProjections[key].sourceSize;
  const project=p=>{const q=p.clone().project(cam);return [(q.x+1)*w/2,(1-q.y)*h/2]};
  const M=matrix(v,reading),origin=project(grab.localToWorld(new T.Vector3()));
  for(const d of [[.15,.075,.07],[-.1,.2,.13],[0,-.045,0]]){
   const observed=project(grab.localToWorld(new T.Vector3(d[0],-d[1],d[2]))).map((p,i)=>p-origin[i]);
   const expected=M.map(r=>r.reduce((s,n,i)=>s+n*d[i],0));
   assert(Math.hypot(...observed.map((p,i)=>p-expected[i]))<1e-7,JSON.stringify({key,reading,observed,expected}));
  }
 }
});
test('both readings reproduce the diagnostic fit and retain substantial two-view residuals',()=>{
 const expected=JSON.parse(readFileSync(new URL('../research/hanger-compatibility-results.json',import.meta.url),'utf8')),actual=run(input);
 const compare=(a,b)=>{if(typeof a==='number'){assert(Math.abs(a-b)<1e-7);return}if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return}assert.equal(a,b)};
 compare(actual,expected);
 for(const r of actual){assert.equal(r.count,33489);assert(Math.abs(r.bounded.extension-.18)<1e-8);assert(r.full.extension>.18);assert(r.full.frames.every((f,i)=>f.error>input[i].readingUncertainty))}
});
