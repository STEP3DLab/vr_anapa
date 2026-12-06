import {makeMobot1986V23a} from './mobot-ch-hv-1986-v23a-folds.js';
import {rearRightCover} from './mobot-ch-hv-1986-v9-cover-lab-model.js';

export function makeMobot1986V24(T) {
  const model = makeMobot1986V23a(T);
  const cover = rearRightCover(model);
  const rotor = cover.parent;
  // The six peripheral marks belong to the cover and move with it. The dark wheel
  // behind the stepped sleeve retains its belt contact and its original radius.
  for (const face of [cover, rotor.getObjectByName('Ступенчатый обод поднятого заднего колеса'),
    rotor.getObjectByName('Тёмный стык перед задней крышкой')]) {
    face.scale.x *= .85;
    face.scale.z *= .85;
  }
  const centre = rotor.getObjectByName('Ступица');
  centre.scale.x *= .46;
  centre.scale.z *= .46;
  const finish = cover.material.clone();
  finish.color.lerp(centre.material.color, .22);
  centre.material = finish;
  model.root.name = 'Мобот-Ч-ХВ / v24-lab';
  Object.assign(model.root.userData, {version:'1986-v24-cover', geometryFrom:'v23a-lab',
    evidence:'Photographed rear cover, Batanov/Lositsky fig. 3 and Ovchinnikov et al. fig. 6. Opposite face unresolved.'});
  model.root.updateMatrixWorld(true);
  return model;
}
