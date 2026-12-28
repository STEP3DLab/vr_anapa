import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {makeMobotV30} from '../first30.js';
import {refine86} from '../first31.js';
import {createV43} from '../second43.js';
import {refine87} from '../second44.js';
import {createMissionTracks} from '../mission-tracks.js';

function build(first){
  const previous=globalThis.document;
  try {
    // The basic v44 model can omit decorative micrograin in a headless run.
    globalThis.document={createElement:()=>({getContext:()=>null})};
    return first?refine86(T,makeMobotV30(T)):refine87(T,createV43(T));
  } finally {
    if(previous)globalThis.document=previous;
    else delete globalThis.document;
  }
}
function near(a,b,tol=1e-6){
  assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
}
for(const first of [true,false]){
  test('Independent links, ribs, wheel hubs and restored exhibit '+(first?'v31':'v44'),()=>{
    const model=build(first),direction=first?1:-1;
    model.root.rotation.y=first?0:Math.PI;
    const tracks=createMissionTracks(T,model,first);
    const groups=first?[model.sections['Борт -1'],model.sections['Борт 1']]:model.parts.tracks.children;
    const left=groups.find(g=>g.position.z*direction<0),right=groups.find(g=>g!==left);
    const belts=group=>group.children.filter(o=>o.isInstancedMesh);
    const hubs=group=>group.children.filter(o=>o.isGroup);
    const phase=t=>first?model.setPose({track:t/.015}):model.mechanisms.setTrackPhase(t);
    const frame={x:0,z:0,angle:0},work={frame,tether:{}};
    const travel={left:.176,right:-.053};
    const expected=new Map();
    for(const group of [left,right]){
      phase(direction*travel[group===left?'left':'right']);
      for(const o of belts(group))expected.set(o,o.instanceMatrix.array.slice(0,16*o.count));
      for(const o of hubs(group))expected.set(o,o.rotation.z);
    }
    phase(.015);
    const original=new Map();
    for(const g of groups){
      assert.equal(hubs(g).length,9);
      assert.equal(belts(g)[0].count,first?70:67);
      for(const o of belts(g))original.set(o,{matrix:o.instanceMatrix,material:o.material,data:o.instanceMatrix.array.slice()});
      for(const o of hubs(g))original.set(o,o.rotation.z);
    }
    work.beltTravel=travel;
    tracks.sync(work,null);
    // Changing a joint also invokes the native track setter on both models.
    phase(.003);
    tracks.sync(work,null);
    tracks.sync(work,null);
    for(const group of [left,right]){
      for(const mesh of belts(group)){
        assert.equal(mesh.material,original.get(mesh).material);
        // Includes each link, its matching grouser, pins and side attachments.
        const actual=mesh.instanceMatrix.array,target=expected.get(mesh);
        let err=0;
        for(let i=0;i<target.length;i++)err=Math.max(err,Math.abs(actual[i]-target[i]));
        near(err,0,2e-6);
      }
      for(const hub of hubs(group)){
        if(first||hub.name.includes('фланец'))near(hub.rotation.z,expected.get(hub));
        else {
          const wheel=model.mechanisms.sourceProfile().terminalWheels.find(w=>w.x===hub.position.x);
          near(hub.rotation.z,-direction*travel[group===left?'left':'right']/wheel.r);
        }
      }
    }
    tracks.restore();tracks.restore();
    for(const g of groups){
      for(const mesh of belts(g)){
        assert.equal(mesh.instanceMatrix,original.get(mesh).matrix);
        assert.deepEqual(mesh.instanceMatrix.array,original.get(mesh).data);
      }
      for(const hub of hubs(g))assert.equal(hub.rotation.z,original.get(hub));
    }
    const survey={forward:0,left:0,heading:1.6,trail:[]};
    tracks.sync(null,survey);
    near(hubs(left)[0].rotation.z,-hubs(right)[0].rotation.z);
    assert.ok(direction*hubs(left)[0].rotation.z>0);
    tracks.restore();
    survey.heading=0;survey.trail=[];
    tracks.sync(null,survey);
    near(hubs(left)[0].rotation.z,0);
    tracks.restore();
    // v31 inspection slider ordinarily saturates at 1.5 units. Mission
    // motion must not stall there or move the stopped opposite track.
    travel.left=3.271;travel.right=0;
    tracks.sync(work,null);
    assert.ok(-direction*hubs(left)[0].rotation.z>30);
    near(hubs(right)[0].rotation.z,0);
    tracks.restore();
  });
}
