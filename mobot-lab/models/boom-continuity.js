import {exterior} from './archive-exterior.js';

const fixedNames=['Пояс стойки','Раскос боковой грани стойки','Пояс поперечной рамы','Связь между боковинами стойки','Раскос торцевой грани'];
const movingNames=['Продольный пояс стрелы','Стойка панели','Диагональ панели','Поперечная связь панели','Диагональ верхней плоскости'];
export const boomTravel=32;

// Digital exhibit hypothesis. Reuse the archive-audit silhouette and the
// earlier heel-clearance study, not a claimed reconstruction of the drive.
export function connectBoom(T,model) {
  const {boom,grab}=model.mechanisms, m=model.materials;
  const mast=model.sections['Высокая решётчатая стойка'], g=exterior(T,model.objects);
  g.remove(mast.getObjectByName('Наружный ступенчатый корпус за стойкой'));
  for(const member of [...mast.children]){
    if(['Раскос торцевой грани','Связь между боковинами стойки'].includes(member.name)
       && member.position.x<0 && member.position.y>.366)g.remove(member);
  }
  const members=boom.children.filter(n=>movingNames.includes(n.name)||n.name==='Проушина пяты');
  for(const member of members){
    if(member.name==='Поперечная связь панели' && member.position.length()<.01){g.remove(member);continue;}
    member.updateMatrix();
    const inverse=member.matrix.clone().invert(), geo=member.geometry.clone(), v=geo.attributes.position;
    const pt=new T.Vector3();
    for(let i=0;i<v.count;i++){
      pt.fromBufferAttribute(v,i).applyMatrix4(member.matrix);
      const t=T.MathUtils.clamp(pt.x/grab.position.x,0,1);
      pt.z*=T.MathUtils.lerp(.17,.104,t)/T.MathUtils.lerp(.237,.104,t);
      pt.applyMatrix4(inverse);v.setXYZ(i,pt.x,pt.y,pt.z);
    }
    geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();member.geometry=geo;
  }
  const group=(p,name)=>{const n=new T.Group();n.name=name;p.add(n);return n;};
  const z=.317;
  const crank=group(boom,'Серьга подъёма на общей оси');
  // Express the crank in boom coordinates, fixed at the upper eye.
  g.plate(crank,[[-.045,-.039],[.041,-.041],[.415,-.120],[.462,-.109],[.481,-.071],[.433,-.047],[.018,.045],[-.040,.032]],.029,z,m.steel,'Щека подвижной серьги');
  const upper=group(crank,'Верхний палец гильзы');
  upper.position.set(.4483,-.0913,z);
  const lower=group(mast,'Нижний палец штока');
  lower.position.set(.36781,.252,z);
  g.plate(mast,[[.200,.228],[.371,.215],[.394,.242],[.388,.270],[.355,.283],[.200,.280]],.046,z,m.steel,'Нижняя проушина');
  const pin=(parent,rad,span,name)=>{
    const mesh=g.mesh(parent,new T.CylinderGeometry(rad,rad,span,24),m.structure,name);
    mesh.rotation.x=Math.PI/2;return mesh;
  };
  pin(upper,.024,.087,'Верхний соединительный палец');
  pin(lower,.026,.089,'Нижний соединительный палец');
  const rootPin=pin(boom,.032,.095,'Наружное продолжение оси стрелы');
  rootPin.position.z=.306;
  const saddle=g.mesh(mast,new T.BoxGeometry(.056,.064,.168),m.steel,'Поперечная площадка нижней опоры');
  saddle.position.set(.213,.253,.235);
  const guide=group(mast,'Гильза и шток демонстрационной схемы');
  const shellLength=.375, rodLength=.275;
  const section=[[0,0],[0,.031],[.026,.042],[.328,.042],[.328,.046],[.356,.046],
    [.356,.036],[shellLength,.036],[shellLength,.017],[.031,.017],[.031,0]];
  const sleeve=g.mesh(guide,new T.LatheGeometry(section.map(([y,r])=>new T.Vector2(r,y)),36),m.structure,'Жёсткая гильза');
  const rod=g.mesh(guide,new T.CylinderGeometry(.015,.015,rodLength,24),m.structure,'Скользящий шток');
  const cap=pin(guide,.027,.060,'Серьга корпуса');
  const rodEye=pin(guide,.023,.050,'Серьга штока');
  const before=model.setPose;
  function update(){
    const a=mast.worldToLocal(upper.getWorldPosition(new T.Vector3())), b=lower.position;
    const dir=b.clone().sub(a), length=dir.length();
    guide.position.copy(a);
    guide.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    rod.position.y=length-rodLength/2;
    rodEye.position.y=length;
    model.root.updateMatrixWorld(true);
    return length;
  }
  model.setPose = pose=>{const p=before(pose);update();return p;};
  model.setPose(model.defaults);
  Object.assign(model.root.userData,{boomContinuity:'Учебная гипотеза: проушины, общая ось, подвижная серьга и гильза со штоком.',historicalDriveVerified:false});
  return {
    upper,lower,guide,sleeve,rod,cap,rodEye,crank,saddle,shellLength,rodLength,
    truss:boom.children.filter(n=>movingNames.includes(n.name)),
    fixed:mast.children.filter(n=>fixedNames.includes(n.name))
  };
}
