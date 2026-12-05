import {makeMobot1986V14Lab} from './mobot-ch-hv-1986-v14-hood-silhouette-lab-model.js';
export const jawMarkName='Тёмная отметка на наружной щеке';
// Visual-only marks on the two cheek faces that are visible together.
// Neither these marks nor their positions establish a fastener or a drilled hole.
export function makeMobot1986V15Lab(T) {
  const m=makeMobot1986V14Lab(T);
  const markMaterial=new T.MeshStandardMaterial({name:'Условный тёмный след на щеке',color:0x30302b,roughness:.83});
  const markGeometry=new T.CircleGeometry(.0105,24);
  for(const s of [-1,1]) {
    const group=m.sections['Ковшевая челюсть '+s].getObjectByName('Оболочка и наружные рёбра челюсти');
    const cheek=group.children.find(o=>o.name==='Боковая щека челюсти'&&o.position.z>0);
    if(!cheek)throw new Error('Expected the cheek on the selected visible side');
    // Match the light photographic face conservatively; the opposing side is not assessed.
    cheek.material=m.materials.structure.clone();
    cheek.material.name='Светлая наружная щека · тон условный';
    for(const [x,y] of [[.119,-.158],[.095,-.249]]) {
      const o=new T.Mesh(markGeometry,markMaterial);
      o.name=jawMarkName;o.position.set(s*x,y,cheek.geometry.parameters.options.depth+.00012);
      o.userData={visualOnly:true,face:'one visible side',physicalScaleKnown:false};
      cheek.add(o);m.objects.push(o);
    }
  }
  m.root.name='Мобот-Ч-ХВ 1986 / v15-lab';
  Object.assign(m.root.userData,{version:'1986-v15-jaw-marks-lab',experimental:true,baseline:'v7',
    geometryFrom:'v14-lab; photographic appearance of two visible cheek faces only',
    evidence:'Two dark marks on each visible plate in workshop photo; similar pair on visible cheek in snow photo. Approximate placement; type, depth and reverse side unconfirmed.'});
  m.root.updateMatrixWorld(true);
  return m;
}
