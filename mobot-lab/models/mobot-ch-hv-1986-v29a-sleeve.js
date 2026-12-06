import {makeMobot1986V28a} from './mobot-ch-hv-1986-v28a-link.js';
import {exterior} from './archive-exterior.js';

export function makeMobot1986V29a(T) {
  const model = makeMobot1986V28a(T);
  const grab = model.mechanisms.grab;
  const neck = grab.getObjectByName('Шейка подвеса');
  const bands = grab.children.filter(o => o.name === 'Поясок наружного корпуса подвеса');
  const shoulder = bands.reduce((a, b) => a.position.y < b.position.y ? a : b);
  // The two rims at the bottom of the sleeve are distinct in the hangar and
  // in fig. 6. Seat the lower rim on the sleeve, above the upper traverse.
  // Fit the traverse station on M02. Keep the upper collar and pin fixed.
  // The carrier translates rigidly so the jaw plates and their links retain
  // their assembly and the jaws still meet at closure.
  const extension = .052;
  grab.getObjectByName('Посадка рамки на подвес').position.y -= extension;
  const rods = grab.children.filter(o => o.name === 'Наружный стержень подвеса');
  for (const member of [neck, ...rods]) {
    member.scale.y += extension / member.geometry.parameters.height;
    member.position.y -= extension / 2;
  }
  const lower = exterior(T, model.objects).mesh(grab,
    new T.CylinderGeometry(.0715, .069, .010, 36), shoulder.material, 'Нижняя закраина шейки подвеса');
  lower.position.y = shoulder.position.y - .0485;
  model.root.name = 'Мобот-Ч-ХВ / v29a-lab';
  Object.assign(model.root.userData, {version:'1986-v29a-lab', geometryFrom:'v28a-lab',
    evidence:'Lower suspension station and two external sleeve rims in M02, checked on fig. 6 and the raised fig. 9. Suspension axis and concealed drive unresolved.'});
  model.root.updateMatrixWorld(true);
  return model;
}
