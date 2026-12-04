import {makeMobot1986V12Lab} from './mobot-ch-hv-1986-v12-cover-ring-lab-model.js';

// One visible external cheek, traced from one archival exposure and attached
// to the existing scene's camera. No new axis, thickness claim or hidden parts.
export const cameraCheekOutline=[[-0.092311,0.006835],[-0.065774,0.007303],[-0.066258,-0.06834],[-0.050623,-0.093008],[-0.003595,-0.099815],[-0.000729,-0.134454],[-0.085324,-0.129474],[-0.093494,-0.074493]];
export function makeMobot1986V13Lab(T){
  const model=makeMobot1986V12Lab(T);
  const camera=model.sections['Верхний цилиндрический корпус камеры'];
  const near=camera.children.find(o=>o.name==='Щека опоры корпуса, схема C'&&o.position.z>0);
  if(!near)throw new Error('Camera support cheek not found');
  const shape=new T.Shape();
  cameraCheekOutline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  const depth=.019;
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});
  const attr=geo.attributes.position;
  // Reuse old top/bottom planes and nominal thickness.
  for(let i=0;i<attr.count;i++){
    const y=attr.getY(i), w=Math.max(0,Math.min(1,(y+.116)/.095));
    attr.setZ(i, attr.getZ(i)-depth/2+.055+.06*w);
  }
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const detail=new T.Mesh(geo,near.material);
  detail.name='Наружная щека опоры, контур по рис. 3';
  detail.userData.geometry='B: one visible outline; model scale, depth and mounting remain C';
  const index=model.objects.indexOf(near);
  if(index<0)throw new Error('Camera support missing from mesh register');
  model.objects[index]=detail;
  camera.remove(near);camera.add(detail);
  model.root.name='Мобот-Ч-ХВ 1986 / v13-lab';
  Object.assign(model.root.userData,{version:'1986-v13-camera-cheek-lab',experimental:true,
    baseline:'v7',geometryFrom:'v12-lab; one external camera support cheek only',physicalScaleKnown:false,
    evidence:'Batanov and Lositsky fig. 3: outer near cheek, no independent outline check or actual dimensions.'});
  return model;
}
