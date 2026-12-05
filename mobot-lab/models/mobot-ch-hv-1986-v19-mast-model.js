import {makeMobot1986V18Lab} from './mobot-ch-hv-1986-v18-profile-model.js';

// Change only longitudinal stations down the suspension. The jaws, bearings
// and links stay rigid as the jaws rotate. The v7 linkage solver reads its
// original shared anchors and lengths on every pose.
function lengthenSuspension(T, model, factor) {
  const {grab}=model.mechanisms, head=model.sections['Открытая рамка грейфера'];
  const carrier=head.parent;
  carrier.position.y*=factor;
  for (const part of grab.children) {
    if (part===carrier || !part.isMesh) continue;
    if (['Корпус подвеса','Шейка подвеса','Наружный стержень подвеса'].includes(part.name)) {
      part.position.y*=factor;
      part.scale.y*=factor;
    } else if (part.name==='Щека серьги') {
      part.geometry=part.geometry.clone();
      part.geometry.scale(1,factor,1);
    } else part.position.y*=factor;
  }
  const dynamic=new Set(model.v7.linkages.flatMap(l=>[l.first,l.second,l.elbow]));
  for (const part of head.children) {
    if (dynamic.has(part)) continue;
    if (part.name==='Наклонная стойка рамки') {
      part.updateMatrix();
      const half=part.geometry.parameters.height/2;
      const a=new T.Vector3(0,-half,0).applyMatrix4(part.matrix);
      const b=new T.Vector3(0,half,0).applyMatrix4(part.matrix);
      a.y*=factor;b.y*=factor;
      const direction=b.clone().sub(a);
      part.position.copy(a).lerp(b,.5);
      part.scale.y=direction.length()/(2*half);
      part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
    } else if (part.name==='Плоская накладка поперечины рамки') {
      part.position.y-=.575*(factor-1);
    } else part.position.y*=factor;
  }
  for (const end of [-1,1]) model.sections['Ковшевая челюсть '+end].position.y*=factor;
  for (const l of model.v7.linkages) l.A.y*=factor;
  const span=.575-.297;
  // The linkage has more travel in the longer cage. Split the added reach
  // across the two existing rods instead of scaling a rotating jaw.
  for (let i=0;i<2;i++)model.v7.lengths[i]+=span*(factor-1)/2;
  model.v7.frameHeight*=factor;
  model.setPose(model.defaults);
}

export function makeMobot1986V19Lab(T,{hangerFactor=1.075}={}) {
  const model=makeMobot1986V18Lab(T);
  lengthenSuspension(T,model,hangerFactor);
  const plate=model.root.getObjectByName('Верхняя монтажная плита');
  // The folded roof passes the outer upright on F6 and M02. Locate it from
  // the four upper chords, retaining the seat height under the camera foot.
  // Finish at the outer faces of the two rear posts. A full image-edge
  // fit overran the lip on the independent hangar photograph.
  const heel=-.053, back=.2575;
  plate.scale.set((back-heel)/.27,1,.508/.33);
  plate.position.x=(heel+back)/2;
  const body=model.sections['Рама и округлый кожух'];
  const eye=body.getObjectByName('Проушина над задней оконечностью кожуха');
  const foot=body.getObjectByName('Основание проушины кожуха');
  const roof=body.getObjectByName('Арочный кожух');
  const x=-.987,z=eye.position.z;
  const surface=new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0)).intersectObject(roof)[0];
  const delta=new T.Vector3(x-eye.position.x,surface.point.y+.036-eye.position.y,0);
  eye.position.add(delta);
  // Re-seat the foot against the steep last section of the curved sheet.
  // Two sampled feet follow the roof, the two upper points carry the eye.
  const outline=[[-.0025,-.029],[-.002,-.023],[.007,-.023],[.006,-.034]];
  const pts=outline.map(([dx,dy],i)=>{
    const xx=x+dx;
    if(i===1 || i===2) return new T.Vector2(xx,eye.position.y+dy);
    const hit=new T.Raycaster(new T.Vector3(xx,2,z),new T.Vector3(0,-1,0)).intersectObject(roof)[0];
    return new T.Vector2(xx,hit.point.y-.003);
  });
  const shape=new T.Shape(pts);shape.closePath();
  foot.geometry=new T.ExtrudeGeometry(shape,{depth:.015,bevelEnabled:false});
  foot.position.set(0,0,z-.0075);
  model.root.name='Мобот-Ч-ХВ / v19-lab';
  Object.assign(model.root.userData,{version:'1986-v19-mast-lab',geometryFrom:'v18-lab',
    evidence:'Top mast plate and rear hood eye: Ovchinnikov figs 6/9, Batanov and Lositsky fig 3.'});
  model.root.updateMatrixWorld(true);
  return model;
}
