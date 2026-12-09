import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {createXR} from '../xr.js';

test('Conference exhibit: controller ray, tracking loss, recentering and repeated XR sessions', async()=>{
  const original=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({fillRect(){},fillText(){}})})};
  try{
    let loop=null,scene,changed=0,ended=0;
    const hands=[new T.Group(),new T.Group()];hands[1].visible=false;
    const renderer={xr:{getController:i=>hands[i],setReferenceSpaceType(){},async setSession(){},setFramebufferScaleFactor(){},getReferenceSpace:()=>({})},
      setAnimationLoop:fn=>loop=fn,render(s){scene=s;s.updateMatrixWorld(true)}};
    const model=new T.Group();model.add(new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial()));
    const lab=createXR(renderer,{get:()=>({year:1986,name:'Мобот',root:model,ground:0,jointName:'Грейфер',value:'0°',toolName:''}),
      switchModel(){},nextJoint(){},change(d){changed+=d},nextTool(){},reset(){},ended(){ended++}});
    const session=()=>Object.assign(new EventTarget(),{visibilityState:'visible',inputSources:[],
      requestReferenceSpace:async()=>({}),async end(){this.dispatchEvent(new Event('end'))}});
    const pose=(x=0)=>({getViewerPose:()=>({transform:{position:{x,y:1.55,z:0},orientation:{x:0,y:0,z:0,w:1}}})});
    const s=session();await lab.start(s);loop(0,pose());
    const room=scene.children[0],holder=room.children.find(c=>c.isGroup),panel=room.children.find(c=>c.material?.map?.isCanvasTexture);
    assert(panel&&holder);
    function aim(i){
      const y=160+70*i+30,target=panel.localToWorld(new T.Vector3(0,(.5-y/1030)*.742,0)),h=hands[0];
      h.position.set(0,1.55,0);h.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),target.sub(h.position).normalize());
      scene.updateMatrixWorld(true);
    }
    const event=type=>hands[0].dispatchEvent({type});
    aim(3);event('selectstart');event('select');event('selectend');assert.equal(changed,1);
    aim(6);event('select');const angle=holder.rotation.y;loop(100,pose());assert(holder.rotation.y>angle);
    s.visibilityState='hidden';s.dispatchEvent(new Event('visibilitychange'));aim(3);
    event('selectstart');event('select');event('selectend');assert.equal(changed,1);
    s.visibilityState='visible';s.dispatchEvent(new Event('visibilitychange'));
    loop(150,{getViewerPose:()=>null});aim(3);event('select');assert.equal(changed,1);
    loop(200,pose(.35));assert(Math.abs(room.position.x-.35)<1e-9);
    aim(3);event('selectstart');event('selectend');event('select');assert.equal(changed,2);
    await s.end();assert(!lab.active&&loop===null&&ended===1);
    const second=session();await lab.start(second);loop(300,pose());await second.end();
    assert(!lab.active&&loop===null&&ended===2);
    renderer.xr.setSession=async()=>{throw new Error('XR compositor failed')};
    await assert.rejects(lab.start(session()),/compositor failed/);assert(!lab.active&&loop===null&&ended===3);
  }finally{
    if(original===undefined)delete globalThis.document;else globalThis.document=original;
  }
});
