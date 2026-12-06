import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {cameraStudy,stockCameraMm} from '../models/ktp63-study.js';
globalThis.document??={createElement:()=>({getContext:()=>null})};

function content(root,excluded) {
  const out=[];
  root.traverse(node=>{
    if(node!==root && !excluded.some(o=>o===node||o.getObjectById(node.id))) {
      out.push([node.name,node.type,node.position.toArray(),node.quaternion.toArray(),node.scale.toArray(),node.visible]);
    }
  });
  return out;
}
for(const year of [1986,1987]){
  test(year+': camera trial keeps mounts, non-camera nodes, poses, evidence status and archive score',()=>{
    const before=cameraStudy(T,year),after=cameraStudy(T,year,true);
    assert.equal(after.definition.code,before.definition.code);
    assert.equal(after.views.length,2);
    assert.equal(after.model.root.userData.cameraInstallationVerified,false);
    for(let i=0;i<2;i++){
      const old=before.stations[i],next=after.stations[i];
      assert.deepEqual(old.matrixWorld.toArray(),next.matrixWorld.toArray());
      assert.deepEqual(after.views[i].userData.stockDimensionsMm,[...stockCameraMm]);
      assert.equal(after.views[i].children.length,10);
    }
    const omit=before.stations.flatMap((station,i)=>year===1986
      ? station.children.filter(n=>n===before.views[i]||n.name===(i?'Торцевая вставка':'Утопленный торец корпуса'))
      : [...station.children.slice(0,3),...station.children.filter(n=>['Открытый козырёк наружного корпуса','Буртик тёмного торца корпуса'].includes(n.name))]);
    assert.deepEqual(content(before.model.root,omit),content(after.model.root,after.views));
    for(const [track,loader,tip,grab] of [[0,0,0,0],[0.2,0.15,0.06,.8],[.45,.4,.15,1]]){
      const p={...before.definition.initial,track,loader,tip,grab,...(year===1987?{bucket:loader,arm:grab,claw:grab}:{})};
      before.definition.pose(before.model,p);after.definition.pose(after.model,p);
      assert.deepEqual(content(before.model.root,omit),content(after.model.root,after.views));
    }
  });
}
