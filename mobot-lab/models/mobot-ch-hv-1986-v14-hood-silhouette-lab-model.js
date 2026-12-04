import {makeMobot1986V13Lab} from './mobot-ch-hv-1986-v13-camera-cheek-lab-model.js';

export const hoodCrownX=-.586;
export const hoodFrontFactor=.55;
export const hoodAffectedNames=['Арочный кожух','Торцевой лист кожуха','Опорный отбортованный край'];
// Change only the measured side profile, not cover width, height or deck.
export function makeMobot1986V14Lab(T){
  const model=makeMobot1986V13Lab(T),body=model.sections['Рама и округлый кожух'];
  const changed=body.children.filter(o=>hoodAffectedNames.includes(o.name));
  if(changed.length!==5)throw new Error('Expected roof, two side faces and two attached lower edges');
  const point=new T.Vector3();
  for(const mesh of changed){
    mesh.updateMatrix();
    const local=mesh.matrix,inverse=local.clone().invert();
    mesh.geometry=mesh.geometry.clone();
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      point.fromBufferAttribute(a,i).applyMatrix4(local);
      if(point.x<=hoodCrownX)continue;
      point.x=hoodCrownX+(point.x-hoodCrownX)*hoodFrontFactor;
      point.applyMatrix4(inverse);a.setXYZ(i,point.x,point.y,point.z);
    }
    mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
  }
  model.root.name='Мобот-Ч-ХВ 1986 / v14-lab';
  Object.assign(model.root.userData,{version:'1986-v14-hood-silhouette-lab',experimental:true,
    baseline:'v7',geometryFrom:'v13-lab; forward hood profile only',physicalScaleKnown:false,
    evidence:'Archive fig. 6 fit and fig. 9 holdout; longitudinal screen-space outline only.'});
  return model;
}
