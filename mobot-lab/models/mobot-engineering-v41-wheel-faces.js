import {makeMobotV40} from './mobot-engineering-v40-flange.js';
import {exterior} from './archive-exterior.js';

export function makeMobotV41(T) {
  const model = makeMobotV40(T);
  const k = model.mechanisms;
  const side = model.parts.tracks.children.find(group => group.position.z < 0);
  const rear = side.getObjectByName('Наружная крышка заднего приводного колеса');
  const front = side.getObjectByName('Наружный диск переднего направляющего колеса');
  const nearFace = front.getObjectByName('Гладкий диск переднего колеса');
  const steel = front.getObjectByName('Светлый центр закрытого диска').material;
  const disc = rear.getObjectByName('Сплошной торец задней крышки');
  // One exposed face on the indoor dispatch machine. The appearance on the
  // opposite side, the snow series and the hammer fixtures is independent.
  const rearCap = exterior(T, model.meshes, 'tracks').mesh(rear,
    new T.CylinderGeometry(.0355, .0355, .004, 40), steel, 'Светлая круглая крышка заднего колеса');
  rearCap.rotation.x = Math.PI / 2;
  rearCap.position.z = -.014;
  // These bright showroom rings surround a dark outer annulus in S04 and P014.
  const endRims = [rear, front].map(group => group.getObjectByName('Закраина крайнего колеса'));
  const roadRims = side.children.filter(o => o.geometry?.type === 'TorusGeometry');
  const faces = [disc, ...endRims, ...roadRims].map(part => [part, part.material]);
  const marks = rear.children.filter(o => o.name === 'Периферийная отметка задней крышки');
  for (const hub of side.children.filter(o => o.name === 'Вращающийся фланец опорного катка')) {
    marks.push(...hub.children.filter(o => o.isInstancedMesh));
  }
  const setTool = k.setWorkTool;
  k.setWorkTool = tool => {
    const active = setTool(tool);
    const dispatch = active === 'gripper';
    for (const [part, original] of faces) part.material = dispatch ? nearFace.material : original;
    for (const mark of marks) mark.visible = !dispatch;
    rearCap.visible = dispatch;
    return active;
  };
  k.setWorkTool('gripper');
  const profile = k.sourceProfile;
  k.sourceProfile = () => ({...profile(), version:'v41-lab'});
  model.root.name = 'Мобот-Ч-ХВ-2 / v41-lab';
  Object.assign(model.root.userData, {version:'1987-v41-lab', geometryFrom:'v40-lab',
    evidence:'Exposed road and terminal wheel faces of the indoor machine on SKTB photo 2 and Batanov P014. Colour, fixings and far faces unresolved.'});
  model.meshCount = model.meshes.length;
  model.root.updateMatrixWorld(true);
  return model;
}
