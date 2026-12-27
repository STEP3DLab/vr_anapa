import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../editions.js';
import {registrations} from '../registrations.js';
import {points,front} from '../likeness-199.js';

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
    def.pose(m,def.initial);
    m.root.updateMatrixWorld(true);
    const measured=landmarks(m,first).map(v=>[Math.round(x+scale*right.dot(v)),Math.round(y-scale*u.dot(v))]);
    assert.deepEqual(measured,points[year].map(row=>row.next));
    if(first){
      for(const t of [-1,1]){
        const side=m.root.getObjectByName('Борт '+t);
        assert.equal(side.getObjectsByProperty('name','Наружная закраина катка').length,7);
        assert.equal(side.getObjectsByProperty('name','Светлая крышка кормового колеса').length,1);
      }
      for(const loader of [0,4,8,16])for(let tip=-5;tip<=25;tip++){
        def.pose(m,{...def.initial,loader,tip});
        assert(new T.Box3().setFromObject(m.mechanisms.scoop,true).min.y>=.12);
        for(const {rod,anchor,eye} of m.mechanisms.tiltLinks){
          const midpoint=eye.clone().applyMatrix4(m.mechanisms.scoop.matrix).lerp(anchor,.5);
          assert(rod.position.distanceTo(midpoint)<1e-6);
        }
      }
    }else{
      assert(m.mechanisms.bucketGround.clearance(def.initial.bucket,def.initial.tip)>0);
      const camera=new T.PerspectiveCamera(front.fov,800/592,.04,80);
      camera.position.fromArray(front.position);
      camera.quaternion.fromArray(front.quaternion);
      camera.updateMatrixWorld(true);
      const shells=m.mechanisms.cameras.children.filter(o=>o.name==='Наклонный корпус на скобе');
      for(const pose of [front.pose,def.initial,front.pose]){
        m.adjust(pose===def.initial?'hero':'a1',pose);
        if(pose===def.initial)continue;
        const projected=shells.map(shell=>{
          assert(shell.getObjectByName('Торцевая пластина разъёма'));
          const pt=shell.localToWorld(new T.Vector3(-.225,0,0)).project(camera);
          return [Math.round(400*(1+pt.x)),Math.round(296*(1-pt.y))];
        });
        assert.deepEqual(projected,front.points.map(row=>row.next));
      }
      for(const track of m.parts.tracks.children){
        const hubs=track.children.filter(o=>o.name==='Вращающийся фланец опорного катка');
        assert.equal(hubs.length,7);
        for(const hub of hubs)assert(hub.children.some(o=>o.name==='Круглая крышка катка'));
      }
    }
  }finally{globalThis.document=saved}
});
