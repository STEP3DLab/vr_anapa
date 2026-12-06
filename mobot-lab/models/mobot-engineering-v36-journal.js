import {makeMobotV35} from './mobot-engineering-v35-frame.js';

export function makeMobotV36(T, {snow = false} = {}) {
  const model = makeMobotV35(T, {snow});
  const k = model.mechanisms;
  // Photos 2 and 4 show the same outboard end below the near bucket cheek.
  // Leave the structural seat, pin axis and far side at their inherited stations.
  const bearing = k.bucketLift.children.find(o => o.geometry?.type === 'CylinderGeometry' &&
    o.position.x === k.bucketTilt.position.x && o.position.z < 0);
  const stand = bearing.geometry;
  const {height, radiusTop, radiusBottom, radialSegments} = stand.parameters;
  const half = height / 2;
  const section = [[0,-half],[.038,-half],[.038,-half + .009],
    [radiusBottom,-half + .018],[radiusTop,half],[0,half]];
  const field = new T.LatheGeometry(section.map(([r,y]) => new T.Vector2(r,y)), radialSegments);
  const winterCovers = [];
  if (snow) {
    const nearTrack = model.parts.tracks.children.find(o => o.isGroup && o.position.z < -.1);
    for (const hub of nearTrack.children.filter(o => o.name === 'Вращающийся фланец опорного катка')) {
      const cap = hub.getObjectByName('Выпуклая крышка опорного катка');
      winterCovers.push({cap, original:cap.material});
    }
  }
  // The same photographed side has dark centres in SKTB 3 and 4. Snow patches move
  // between exposures. The recess pattern and the far side remain unmeasured.
  const darkCover = model.parts.turret.getObjectByName('Тёмный уступ между фланцами опоры').material;
  const setTool = k.setWorkTool, profile = k.sourceProfile;
  k.setWorkTool = tool => {
    const active = setTool(tool);
    bearing.geometry = active === 'gripper' ? field : stand;
    for (const {cap,original} of winterCovers) cap.material = active === 'gripper' ? darkCover : original;
    return active;
  };
  k.setWorkTool('gripper');
  const code = snow ? 'v36-snow' : 'v36-lab';
  k.sourceProfile = () => ({...profile(), version:code});
  model.root.name = 'Мобот-Ч-ХВ-2 / ' + code;
  Object.assign(model.root.userData, {version:snow?'1987-v36-snow':'1987-v36-journal',
    geometryFrom:snow?'v35-snow':'v35-lab', evidence:'SKTB photos 2 and 4. Visible lower arc of the outer tilt-pin face. Axial depth is illustrative.'});
  model.root.updateMatrixWorld(true);
  return model;
}
