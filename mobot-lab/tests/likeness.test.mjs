import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../editions.js';
import {registrations} from '../registrations.js';
import {points} from '../likeness-197.js';

function landmarks(model,first) {
  const k=model.mechanisms;
  const center=node=>new T.Box3().setFromObject(node,true).getCenter(new T.Vector3());
  const local=(node,...xyz)=>node.localToWorld(new T.Vector3(...xyz));
  const symbol=new T.Box3();
  model.root.traverseVisible(node=>{
    if(node.userData.badge==='МВТУ'&&node.getWorldPosition(new T.Vector3()).z*(first?1:-1)>.3)
      symbol.expandByObject(node,true);
  });
  const badge=symbol.getCenter(new T.Vector3());
  if(first)return [
    local(k.grab,0,0,0), local(k.grab,0,-.56,0),
    local(k.television,-.395,0,0),local(k.television,.314,0,0),
    badge,local(k.scoop,-.10,.21,.75),local(k.scoop,.585,-.263,.75)
  ];
  const rollers=model.parts.tracks.children[0].children.filter(o=>o.name==='Вращающийся фланец опорного катка');
  return [
    center(k.distalPin),center(k.fingers[1].group),center(k.fingers[0].group),
    badge,center(k.cameras.children[1].getObjectByName('Наклонный кожух')),
    local(k.scoopShell,.026,.198,-.777),center(rollers.at(-1))
  ];
}

for(const year of [1986,1987])test('Published landmarks and loader linkage '+year,()=>{
  const saved=globalThis.document;
  try{
    globalThis.document={createElement:()=>({getContext:()=>null})};
    const first=year===1986,def=modelDefinition(year),m=def.create(T);
    const {up,direction}=registrations[first?'1986-fig6':'1987-snow-side'];
    const u=new T.Vector3(...up),right=u.clone().cross(new T.Vector3(...direction)).normalize();
    // Fixed projection for both releases. Frame width 800 px.
    const [scale,x,y]=first?[198.2291175747938,352.56942,552.33656]:[231.11002693170107,294.0577,497.94762];
    for(const key of ['steady','next']){
      const previous=first?{yaw:40,grab:3,tip:-4.7,grabAzimuth:43}:{arm:3.1,wrist:104,roll:-22,bucket:-7.9,tip:10};
      def.pose(m,key==='next'?def.initial:{...def.initial,...previous});
      m.root.updateMatrixWorld(true);
      const measured=landmarks(m,first).map(v=>[Math.round(x+scale*right.dot(v)),Math.round(y-scale*u.dot(v))]);
      assert.deepEqual(measured,points[year].map(row=>row[key]));
    }
    if(first){
      for(const tip of [-5,0,15,25]){
        def.pose(m,{...def.initial,tip});
        for(const {rod,anchor,eye} of m.mechanisms.tiltLinks){
          const midpoint=eye.clone().applyMatrix4(m.mechanisms.scoop.matrix).lerp(anchor,.5);
          assert(rod.position.distanceTo(midpoint)<1e-6);
        }
      }
    }else assert(m.mechanisms.bucketGround.clearance(def.initial.bucket,def.initial.tip)>0);
  }finally{globalThis.document=saved}
});
