import {makeMobotV38} from './mobot-engineering-v38-tilt.js';

export function makeMobotV39(T) {
  const model = makeMobotV38(T);
  const near = model.parts.tracks.children.find(o=>o.position.z<0);
  const ribs = near.children.find(o=>o.isInstancedMesh && o.geometry.type==='BoxGeometry');
  // Preserve the existing line of rib centres. A longer hanging tongue
  // worsened the absolute height in both chassis-registered exposures.
  const half = .0062, centreY = -.00055;
  const originalRib = ribs.geometry;
  const shortRib = originalRib.clone();
  const positions = shortRib.attributes.position;
  for(let i=0;i<positions.count;i++) {
    if(positions.getZ(i)<0)positions.setZ(i,positions.getZ(i)+.012);
  }
  shortRib.computeBoundingBox();
  shortRib.computeBoundingSphere();
  const outline = new T.Shape();
  outline.moveTo(-half,.0049);
  outline.lineTo(half,.0049);
  outline.lineTo(half,centreY);
  outline.absarc(0,centreY,half,0,-Math.PI,true);
  outline.closePath();
  const geometry = new T.ExtrudeGeometry(outline,{depth:.012,curveSegments:10,bevelEnabled:false});
  geometry.translate(0,0,-.155);
  const finish = model.materials['Светлый алюминий'].clone();
  finish.name = 'Светлая поверхность торцов · материал неизвестен';
  const ends = new T.InstancedMesh(geometry,finish,ribs.count);
  ends.name = 'Закруглённые наружные торцы поперечных рёбер';
  ends.userData.part = 'tracks';
  ends.userData.evidence = 'Visible outline on the near belt in S04 and P014. Material and reverse face unknown.';
  // Drive animation and every export read the very same station matrices as the ribs.
  ends.instanceMatrix = ribs.instanceMatrix;
  ends.receiveShadow = ends.castShadow = true;
  near.add(ends);
  model.meshes.push(ends);
  const k = model.mechanisms, choose = k.setWorkTool;
  k.setWorkTool = tool => {
    const active = choose(tool);
    ends.visible = active==='gripper';
    ribs.geometry = ends.visible ? shortRib : originalRib;
    return active;
  };
  k.setWorkTool('gripper');
  const previous = k.sourceProfile;
  k.sourceProfile = ()=>({...previous(),version:'v39-lab'});
  model.root.name = 'Мобот-Ч-ХВ-2 / v39-lab';
  Object.assign(model.root.userData,{version:'1987-v39-lab',geometryFrom:'v38-lab',
    evidence:'Rounded exposed tips of transverse ribs on the near track in S04, checked on P014. Winter and exhibition tools have separate evidence.'});
  return model;
}
