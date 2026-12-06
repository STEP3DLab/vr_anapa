import {makeMobot1986V20Lab} from './mobot-ch-hv-1986-v20-bucket-model.js';

export function makeMobot1986V22Lab(T) {
  const model=makeMobot1986V20Lab(T);
  for(const side of [-1,1]) {
    const skin=model.sections['Ковшевая челюсть '+side].getObjectByName('Оболочка и наружные рёбра челюсти');
    const ribs=skin.children.filter(o=>o.name==='Наружное поперечное ребро');
    // Two transverse ridges at the bends of the existing folded outside sheet.
    for(const rib of ribs) {
      const upper=rib.position.y>-.16;
      rib.position.set(side*(upper ? .136 : .139),upper ? -.113 : -.216,0);
    }
  }
  model.root.name='Мобот-Ч-ХВ / v22-lab';
  Object.assign(model.root.userData,{version:'1986-v22-ribs-lab',geometryFrom:'v20-lab',
    evidence:'External grab ribs: fig. 6, fig. 9 and Batanov/Lositsky fig. 3.',
    historicalBoomDriveVerified:false});
  model.root.updateMatrixWorld(true);
  return model;
}
