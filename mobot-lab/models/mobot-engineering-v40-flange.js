import {makeMobotV39} from './mobot-engineering-v39-shoes.js';
import {bucketGroundLimit} from './bucket-ground.js';

export function makeMobotV40(T) {
  const model=makeMobotV39(T);
  const k=model.mechanisms;
  const boss=k.bucketLift.children.find(o=>o.name==='Круглая накладка бокового рычага' && o.position.z<0);
  const near=k.bucketLift.children.filter(o=>o.name==='Светлая отметка вокруг пальца рычага' && o.position.z<0);
  // Centred fit to the six marks on S04. The cap centre and the structural
  // hinge are different features. Moving the centre to fit S04 worsens P014.
  const radius=.04295, phase=.94252;
  const stations=near.map((part,i)=>{
    const angle=phase+i*Math.PI/3;
    const field=part.position.clone();
    field.x=boss.position.x+radius*Math.cos(angle);
    field.y=boss.position.y+radius*Math.sin(angle);
    // Seat the visible head against the cap while keeping its exposed face
    // in the measured plane. The thickness below the surface is unknown.
    const height=part.geometry.parameters.height;
    const face=part.position.z-height/2;
    const capFace=boss.position.z-boss.geometry.parameters.height/2;
    field.z=(face+capFace)/2;
    return {part,stand:part.position.clone(),field,depthScale:(capFace-face)/height};
  });
  const limits=new Map();
  const setTool=k.setWorkTool;
  k.setWorkTool=tool=>{
    const active=setTool(tool);
    const dispatch=active==='gripper';
    for(const {part,stand,field,depthScale} of stations){
      part.position.copy(dispatch?field:stand);
      part.scale.y=dispatch?depthScale:1;
    }
    if(!limits.has(active))limits.set(active,bucketGroundLimit(T,k));
    k.bucketGround=limits.get(active);
    return active;
  };
  k.setWorkTool('gripper');
  const source=k.sourceProfile;
  k.sourceProfile=()=>({...source(),version:'v40-lab'});
  model.root.name='Мобот-Ч-ХВ-2 / v40-lab';
  Object.assign(model.root.userData,{version:'1987-v40-lab',geometryFrom:'v39-lab',
    evidence:'Near six-mark pattern on the rocker in S04, checked relative to the centre and against the chassis on P014. Fastener type and the concealed lift pivot are unknown.'});
  model.root.updateMatrixWorld(true);
  return model;
}
