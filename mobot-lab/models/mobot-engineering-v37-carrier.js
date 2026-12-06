import {makeMobotV36} from './mobot-engineering-v36-journal.js';

// The near carrier curves upward ahead of the crank, then returns to the
// bucket trunnion. The existing trunnion, actuator eyes and lift axis stay put.
function makeFieldCarrier(T, original) {
  const outline = new T.Shape();
  outline.moveTo(.04,.075);
  outline.lineTo(-.24,.09);
  outline.lineTo(-.285,-.070);
  outline.lineTo(-.321,-.150);
  outline.lineTo(-.369,-.272);
  outline.bezierCurveTo(-.44,-.245, -.59,-.22, -.647,-.202);
  outline.bezierCurveTo(-.72,-.184, -.75,-.137, -.848,-.141);
  outline.bezierCurveTo(-.921,-.143, -.972,-.203, -1.026,-.205);
  outline.lineTo(-1.315,-.218);
  outline.lineTo(-1.395,-.182);
  outline.lineTo(-1.424,-.214);
  outline.lineTo(-1.405,-.254);
  outline.lineTo(-1.204,-.273);
  outline.lineTo(-1.041,-.273);
  outline.bezierCurveTo(-.845,-.281, -.645,-.331, -.413,-.340);
  outline.lineTo(-.337,-.337);
  outline.lineTo(-.227,-.142);
  outline.lineTo(-.20,-.035);
  outline.lineTo(.04,-.035);
  outline.closePath();
  // The field plate fits behind the photographed spring. The large chamfer of
  // the stand mesh penetrates that spring in the lowered pose. Keep the
  // original sheet depth between the pin shoulders; its edge radius is unknown.
  return new T.ExtrudeGeometry(outline, {...original.parameters.options, bevelEnabled:false, curveSegments:12});
}

export function makeMobotV37(T, {snow=false}={}) {
  const model = makeMobotV36(T, {snow});
  const mechanisms = model.mechanisms;
  const nearArm = mechanisms.bucketLift.children.find(part =>
    part.geometry?.type === 'ExtrudeGeometry' && part.position.z < 0 && !part.name);
  const standCarrier = nearArm.geometry;
  const fieldCarrier = makeFieldCarrier(T, standCarrier);
  const plates = ['Трапециевидная щека стойки со сквозным окном', 'Отбортованная пята открытой стойки'];
  const marks = ['Круглая отметка на щеке стойки', 'Видимая головка на полке открытой стойки'];
  const footParts = model.parts.turret.children
    .filter(part => plates.includes(part.name) || marks.includes(part.name))
    .map(part => ({part, x:part.position.x, scaleX:part.scale.x, isPlate:plates.includes(part.name)}));
  const pivotX = .06, widthScale = .85;
  const setTool = mechanisms.setWorkTool;
  mechanisms.setWorkTool = tool => {
    const active = setTool(tool);
    const isField = active === 'gripper';
    nearArm.geometry = isField ? fieldCarrier : standCarrier;
    for (const {part,x,scaleX,isPlate} of footParts) {
      part.position.x = isField ? pivotX+(x-pivotX)*widthScale : x;
      part.scale.x = isField && isPlate ? scaleX*widthScale : scaleX;
    }
    return active;
  };
  mechanisms.setWorkTool('gripper');
  const code = snow ? 'v37-snow' : 'v37-lab';
  const source = mechanisms.sourceProfile;
  mechanisms.sourceProfile = () => ({...source(), version:code});
  model.root.name = 'Мобот-Ч-ХВ-2 / '+code;
  Object.assign(model.root.userData, {
    version:snow ? '1987-v37-snow' : '1987-v37-carrier',
    geometryFrom:snow ? 'v36-snow' : 'v36-lab',
    evidence:'SKTB photographs 2 and 4: near loader carrier and lower support feet. The rear lift bearing is obscured.'
  });
  model.root.updateMatrixWorld(true);
  return model;
}
