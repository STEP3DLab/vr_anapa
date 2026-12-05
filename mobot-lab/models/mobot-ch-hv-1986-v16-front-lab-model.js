import {makeMobot1986V15Lab} from './mobot-ch-hv-1986-v15-jaw-marks-lab-model.js';

// The light face is measured separately from its dark bezel in figures 6 and 9.
// The two circles share a radius. Their function and the internal optics are unknown.
export function makeMobot1986V16Lab(T) {
  const model = makeMobot1986V15Lab(T);
  const front = model.sections['Оборудование на конце у ковша'];
  const faceRadius = .104;
  const bezelRadius = faceRadius + .014;
  const shelf = front.getObjectByName('Площадка переднего оборудования');
  const shelfTop = shelf.position.y + shelf.geometry.parameters.height / 2;
  // Both views place the dark end outside the two light faces. Keep the two
  // existing saddles on the chassis deck, whose half-width is .505.
  const tubeParts = ['Низкий цилиндрический корпус', 'Торцевая вставка', 'Седло цилиндрического корпуса'];
  shelf.scale.z = .85 / shelf.geometry.parameters.depth;
  shelf.position.z = -.075;

  for (const mesh of front.children) {
    if (tubeParts.includes(mesh.name)) mesh.position.z = -.45;
    let radius;
    if (mesh.name === 'Светлый круглый диск, назначение C') radius = faceRadius;
    else if (mesh.name === 'Обод переднего элемента') radius = bezelRadius;
    else continue;
    const scale = radius / mesh.geometry.parameters.radiusTop;
    mesh.scale.set(scale, 1, scale);
    mesh.position.y = shelfTop + bezelRadius;
  }
  model.root.name = 'Мобот-Ч-ХВ 1986 / v16-lab';
  Object.assign(model.root.userData, {
    version: '1986-v16-front-lab', experimental: true, baseline: 'v7',
    geometryFrom: 'v15-lab; visible front equipment',
    evidence: 'Figures 6 and 9: light disc diameter and lateral order of two light faces and one dark tube end.',
    physicalScaleKnown: false
  });
  model.root.updateMatrixWorld(true);
  return model;
}
