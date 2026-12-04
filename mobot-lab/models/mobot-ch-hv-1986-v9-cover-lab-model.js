import {makeMobot1986V8Lab} from './mobot-ch-hv-1986-v8-lab-model.js';

// Fig. 3 (Batanov/Lositsky) shows six relief points around the rim on the
// photographed side. Head shape, depth and physical dimensions are unknown.
export function rearRightCover(model) {
  const rearX=model.sourceProfile().endWheels[0][0];
  return model.sections['Борт 1'].children.find(part=>
    part.position.x===rearX && part.getObjectByName('Поднятое крайнее колесо')
  )?.getObjectByName('Лицевой диск');
}
export function addRightCoverRelief(T,model) {
  const disc=rearRightCover(model);
  const r=disc.geometry.parameters.radiusTop, h=disc.geometry.parameters.height;
  const geometry=new T.CylinderGeometry(r*.042,r*.056,r*.055,10);
  for(let i=0;i<6;i++){
    const angle=Math.PI/2+i*Math.PI/3;
    const head=new T.Mesh(geometry,model.materials.structure);
    head.name='Выступ крышки заднего колеса '+(i+1);
    head.userData.geometry='C: shape and depth inferred from figure 3';
    // Local Y of the disc points outward. Start just inside the visible face.
    head.position.set(r*.925*Math.cos(angle),h/2+r*.023,r*.925*Math.sin(angle));
    disc.add(head);model.objects.push(head);
  }
  model.root.userData.coverExperiment={side:'right',visiblePoints:6,fastenerTypeKnown:false,dimensionsVerified:false};
  return model;
}
export function makeMobot1986V9Lab(T) {
  const model=addRightCoverRelief(T,makeMobot1986V8Lab(T));
  model.root.name='Мобот-Ч-ХВ 1986 / v9-lab';
  model.root.userData.version='1986-v9-lab';
  return model;
}
