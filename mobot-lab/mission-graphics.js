import {createOptics} from './mission-optics.js';
import {createSurface} from './mission-surface.js';
import {createDust} from './mission-dust.js';
import {exhibitHeadlights} from './models/exhibit-headlights.js';

// Effects belong to the live feeds only. The GLB, comparison plates, studio,
// console hardware and physics all use their original materials and poses.
export function createMissionGraphics(T,R,S,yard,robot,first,routeGroup){
  const surface=createSurface(T,yard,first);
  const dust=createDust(T,yard,first);
  const composite=createOptics(T,R,first);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const lights=[-1,1].map(()=>{
    const light=new T.SpotLight(0xffd69a,first?4.6:9.5,4.6,.46,.74,2);
    light.visible=false;
    S.add(light,light.target);
    return light;
  });
  const rig=S.children.filter(o=>o.isDirectionalLight||o.isHemisphereLight);
  const original=rig.map(o=>({power:o.intensity,color:o.color.clone(),position:o.position.clone()}));
  const axes=rig.map(o=>o.position.clone());
  const energy=S.environmentIntensity, shadow=rig.find(o=>o.isDirectionalLight).shadow.camera;
  const lenses=[];
  if(first)robot.traverse(o=>{
    if(o.name.startsWith('Светлый круглый диск'))lenses.push({lens:o,front:o});
  });
  const lit=new WeakMap(),restore=[];
  const vec=new T.Vector3();
  const route=routeGroup.children.slice(0,3);
  const lightColor=new T.Color(0xffbf6b);
  let task='';
  function set(next){
    if(task===next)return;
    dust.reset();surface.set(next);
    if(!next){
      rig.forEach((o,i)=>{
        o.intensity=original[i].power;o.color.copy(original[i].color);
        o.position.copy(original[i].position);
      });
      S.environmentIntensity=energy;
      Object.assign(shadow,{left:-2.5,right:2.5,bottom:-2.5,top:2.5});
    }else{
      // Raking daylight and cool sky fill. Retain the painted colours of both machines.
      const power=first?[.56,1.94,.70,.34]:[.65,1.54,.68,.26];
      const tint=[0xc0d7ef,first?0xffdda8:0xffeed9,0xaccbee,0xffddb5];
      rig.forEach((o,i)=>{o.intensity=power[i];o.color.setHex(tint[i])});
      rig[1].position.set(first?4.6:-4.6,4.1,next==='survey'?(first?-3.8:3.8):-3.8);
      rig.forEach((o,i)=>axes[i].copy(o.position));
      S.environmentIntensity=.43;
      Object.assign(shadow,{left:-4,right:4,bottom:-4,top:4});
    }
    shadow.updateProjectionMatrix();task=next;
  }
  function prepare(){
    // The yard turns opposite to the tracked chassis. Rotate the daylight rig
    // with the roof so that its shadows keep a fixed compass bearing.
    rig.forEach((o,i)=>{
      if(o.isDirectionalLight)o.position.copy(axes[i]).applyQuaternion(yard.quaternion);
    });
    const active=first?lenses:exhibitHeadlights(robot)?.lamps||[];
    lights.forEach((o,i)=>{
      const lamp=active[i];
      o.visible=!!lamp;
      if(!lamp)return;
      const {lens,front}=lamp;
      front.getWorldPosition(o.position);
      if(first)vec.set(1,-.28,i?.085:-.085).normalize();
      else vec.copy(lamp.direction).transformDirection(lamp.node.matrixWorld);
      o.position.addScaledVector(vec,.062);
      o.target.position.copy(o.position).add(vec);
      const mat=lens.material;
      if(!lit.has(mat)){
        const glowing=mat.clone();
        glowing.emissive.copy(lightColor);glowing.emissiveIntensity=5.8;
        lit.set(mat,glowing);
      }
      restore.push([lens,mat]);lens.material=lit.get(mat);
    });
  }
  function render(camera,wide=false){
    prepare();
    const marker=task==='survey'&&route.find(r=>r.material.color.getHex()===0xffab2e);
    if(marker)marker.material.color.multiplyScalar(1.75);
    try{
      dust.show(R.getRenderTarget()?.height||R.domElement.height,camera);
      composite(S,camera,lights,wide);
    }finally{
      if(marker)marker.material.color.setHex(0xffab2e);
      for(const [lens,mat] of restore)lens.material=mat;
      restore.length=0;
      for(const o of lights)o.visible=false;
    }
  }
  return {set,render,get active(){return task!==''},
    step(dt,work,survey){
      if(task==='survey'&&!work)surface.track(survey);
      return !!task&&!reduced.matches&&dust.step(dt,work,survey)
    }};
}
