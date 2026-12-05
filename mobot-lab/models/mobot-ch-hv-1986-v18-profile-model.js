import {makeMobot1986V17Lab} from './mobot-ch-hv-1986-v17-workshop-lab-model.js';
import {exterior} from './archive-exterior.js';

// Pin–traverse / traverse–crossbar on fig. 6. The lower linkage and the
// collar-to-traverse interval have separate evidence in v17.
export function makeMobot1986V18Lab(T) {
  const model = makeMobot1986V17Lab(T);
  const {grab, boom} = model.mechanisms;
  const g = exterior(T, model.objects);
  const drop = .095;
  const barrel = grab.getObjectByName('Корпус подвеса');
  const originalCentre = barrel.position.y;
  const height = barrel.geometry.parameters.height * barrel.scale.y;
  const upperEnd = originalCentre + height / 2;
  const bands = grab.children.filter(part => part.name === 'Поясок наружного корпуса подвеса');
  for (const ring of bands) {
    if (ring.position.y >= originalCentre - height / 2) {
      ring.position.y = upperEnd - (upperEnd - ring.position.y) * (height + drop) / height;
    } else ring.position.y -= drop;
  }
  barrel.scale.y += drop / barrel.geometry.parameters.height;
  barrel.position.y -= drop / 2;
  for (const part of grab.children) {
    if (['Верхний пояс подвеса', 'Шейка подвеса', 'Наружный стержень подвеса', 'Посадка рамки на подвес'].includes(part.name)) {
      part.position.y -= drop;
    }
  }

  // The rear edge of the nose sheet seats on both rails of the tapered panel.
  for (const plate of boom.children.filter(o => o.name === 'Щека оголовка с округлым носком')) {
    const side = Math.sign(plate.position.z);
    const outline = [[-1.51,.328],[-1.474,.355],[-1.104,.266],[-1.137,.188],
      [-1.183,.102],[-1.467,.242],[-1.510,.259]];
    const sheet = g.plate(boom, outline, .012, side*.114, model.materials.structure, 'Наружная щека концевой панели стрелы');
    const p = sheet.geometry.attributes.position;
    for (let i=0; i<p.count; i++) {
      p.setZ(i, p.getZ(i) + side*Math.max(0,p.getX(i)+1.49)*.133/1.49);
    }
    sheet.geometry.computeVertexNormals();
    sheet.geometry.computeBoundingSphere();
    g.remove(plate);
  }

  const body = model.sections['Рама и округлый кожух'];
  const eye = body.getObjectByName('Проушина над задней оконечностью кожуха');
  const foot = body.getObjectByName('Основание проушины кожуха');
  const roof = body.getObjectByName('Арочный кожух');
  const x = -.970, z = .373;
  const top = new T.Raycaster(new T.Vector3(x,2,z), new T.Vector3(0,-1,0)).intersectObject(roof)[0].point.y;
  const shift = new T.Vector3(x-eye.position.x, top+.036-eye.position.y, z-eye.position.z);
  eye.position.add(shift);
  foot.position.add(shift);

  model.root.name = 'Мобот-Ч-ХВ / v18-lab';
  Object.assign(model.root.userData, {version:'1986-v18-profile-lab', geometryFrom:'v17-lab',
    evidence:'Ovchinnikov et al. figs 6 and 9; Batanov & Lositsky fig 3. Visible profiles only.'});
  model.root.updateMatrixWorld(true);
  return model;
}
