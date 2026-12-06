// Isolated measuring rigs. Positions are relative model units, angles are
// differences between photographs. Neither trial is a historical release.
import {modelDefinition} from '../variants.js';
import {loadedScoop1986, registrations} from '../registrations.js';
import {wearEdgeMidpoint} from './loader-stations.js';

export const craneFrames = {
  F6: registrations['1986-fig6'], M02: loadedScoop1986, F9: registrations['1986-fig9']
};

export function craneStudy(T, leanDegrees = 0) {
  const edition = modelDefinition(1986, 'lift-surfaces');
  const model = edition.create(T), {turntable, grab} = model.mechanisms;
  if (leanDegrees) {
    model.root.name='Ч-ХВ 1986 · опыт с наклоном стойки';
    Object.assign(model.root.userData,{version:'v26a-mast-trial',geometryFrom:'v26a-lab',historicalTravelVerified:false});
  }
  const lean = new T.Group();
  lean.name = 'Опытный наклон стойки вокруг пяты';
  // Keep the rotary disk and its lower flange seated on the chassis.
  const stationary = ['Поворотное основание','Наружный фланец поворотного основания',
    'Уступ под монтажной плитой стойки'];
  const upper = turntable.children.filter(o => !stationary.includes(o.name));
  turntable.add(lean);
  for (const part of upper) lean.add(part);
  function pose(frame, degrees=leanDegrees) {
    const angle = T.MathUtils.degToRad(degrees);
    edition.pose(model, craneFrames[frame].pose);
    lean.rotation.z = angle;
    grab.rotation.z -= angle; // Keep a freely hanging grapple vertical.
    model.root.updateMatrixWorld(true);
  }
  pose('F6');
  return {model, pose};
}

export function loaderStudy(T, data, marks, experimental) {
  const edition = modelDefinition(1987, 'lift-surfaces');
  const model = edition.create(T), k = model.mechanisms;
  const {fit,referenceStationsXY:ref} = data;
  const basePose = registrations['1987-before-dispatch'].pose;
  edition.pose(model,basePose);
  model.root.updateMatrixWorld(true);
  const edge = wearEdgeMidpoint(T,k.blade,k.scoopShell);
  const lip = () => k.blade.localToWorld(edge.clone());
  if (!experimental) {
    return {model, lip, pose(fraction) {
      edition.pose(model,{...basePose,yaw:180*fraction,bucket:basePose.bucket-fit.liftDeg*fraction,
        tip:basePose.tip+fit.relativeDeg*fraction});
      model.root.updateMatrixWorld(true);
    }};
  }

  model.root.name='Ч-ХВ-2 1987 · опыт с двумя осями';
  Object.assign(model.root.userData,{version:'v38-two-axis-trial',geometryFrom:'v38-lab',historicalTravelVerified:false});
  const group = (parent,name) => {
    const part = new T.Group(); part.name=name; parent.add(part); return part;
  };
  const vector = (xy,z=0) => new T.Vector3(xy[0],xy[1],z);
  const lift = group(model.root,'Опытная ось подъёма');
  lift.position.copy(vector(fit.rearXY));
  const tilt = group(lift,'Опытная ось наклона');
  tilt.position.copy(vector(fit.frontXY)).sub(lift.position);
  const near = marks.z.case;
  // Preserve the rigid shell and its dimensions. Rotate it about the measured
  // front pole until the direction to the genuine near cutting edge fits S04.
  tilt.attach(k.scoopShell);
  const edgeVector = lip().sub(vector(fit.frontXY)), observed = vector(ref.lip).sub(vector(fit.frontXY));
  const correction = Math.atan2(observed.y,observed.x)-Math.atan2(edgeVector.y,edgeVector.x);
  const shellDatum = group(tilt,'Установка ковша по кромке S04');
  shellDatum.attach(k.scoopShell);
  shellDatum.rotation.z=correction;
  k.bucketLift.visible=false;
  for (const {o} of [...k.loaderHousings,...k.loaderScrews]) o.visible=false;
  for (const o of [...k.framePins,...model.parts.body.children]) {
    if (k.framePins.includes(o) || ['Кожух бортового привода подъёма','Щека нижней опоры корпуса привода',
      'Наклонная разгрузочная пружина','Наружный палец крепления пружины'].includes(o.name)) o.visible=false;
  }
  const material = name => model.materials[name];
  const steel=material('Механически обработанная сталь'), light=material('Светлый алюминий');
  const dark=new T.MeshStandardMaterial({color:0x3d403b,metalness:.40,roughness:.65});
  const mesh=(parent,geometry,mat,name)=>{
    const part=new T.Mesh(geometry,mat);part.name=name;parent.add(part);return part;
  };
  const [b,x,y,z]=marks.cameraS04, a=x[0]-b[0], c=y[0]-b[0], d=x[1]-b[1], e=y[1]-b[1];
  function sidePoint([u,v],plane) {
    u-=b[0]+plane*(z[0]-b[0]); v-=b[1]+plane*(z[1]-b[1]);
    return new T.Vector2((e*u-c*v)/(a*e-c*d),(a*v-d*u)/(a*e-c*d));
  }
  const carrierFace=marks.carrier.outlineS04.map(p=>sidePoint(p,marks.z.carrier));
  const yAxis=new T.Vector3(0,1,0), actuators=[];
  const at=(parent,xy,z)=>parent.worldToLocal(vector(xy,z));
  function pin(parent,world,radius,depth,name,mat=steel) {
    const part=mesh(parent,new T.CylinderGeometry(radius,radius,depth,24),mat,name);
    part.position.copy(parent.worldToLocal(world));part.rotation.x=Math.PI/2;
  }
  function actuator(parent,other,rear,eye,plane,length,radius,name,original) {
    const base=at(parent,rear,plane), tip=at(other,eye,plane);
    const housing=group(parent,name);
    housing.position.copy(base);
    const shape=original.clone(true);
    for(const child of [...shape.children]) if (/шток/i.test(child.name))child.removeFromParent();
    shape.position.set(0,0,0);shape.scale.set(1,1,1);shape.quaternion.identity();shape.visible=true;
    housing.add(shape);
    const rod=mesh(parent,new T.CylinderGeometry(radius,radius,1,20),steel,'Открытый шток');
    const end=new T.Vector3(), direction=new T.Vector3(), up=new T.Vector3();
    const outside=new T.Vector3(0,0,-1), basis=new T.Matrix4();
    function update() {
      end.copy(tip);other.localToWorld(end);parent.worldToLocal(end);
      direction.copy(end).sub(base);const span=direction.length();direction.normalize();
      // The casing roof points upward on both sides of the real machine.
      up.crossVectors(outside,direction).normalize();
      housing.quaternion.setFromRotationMatrix(basis.makeBasis(direction,up,outside));
      const exposed=span-length;
      rod.scale.y=Math.max(0,exposed);
      rod.position.copy(end).addScaledVector(direction,-exposed/2);
      rod.quaternion.setFromUnitVectors(yAxis,direction);
      return exposed;
    }
    actuators.push(update);
    pin(parent,vector(rear,plane),.024,.056,'Задняя посадка привода');
    pin(other,vector(eye,plane),.022,.056,'Передний палец привода');
  }
  const upperCase=k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша');
  const lowerCase=model.parts.body.getObjectByName('Кожух бортового привода подъёма');
  for (const sign of [-1,1]) {
    const carrier=mesh(lift,new T.ExtrudeGeometry(new T.Shape(carrierFace),{depth:.025,bevelEnabled:false}),
      dark,'Наружный контур рычага по S04');
    carrier.position.set(-lift.position.x,-lift.position.y,sign*Math.abs(marks.z.carrier)-.0125);
    const plane=sign*Math.abs(near);
    for (const [xy,rad,name] of [[fit.rearXY,.050,'Расчётная задняя ось'],[fit.frontXY,.029,'Расчётная передняя ось']])
      pin(lift,vector(xy,plane),rad,.10,name);
    for(const point of marks.flange.S04) {
      const xy=sidePoint(point,marks.z.carrier);
      pin(lift,new T.Vector3(xy.x,xy.y,sign*.907),.007,.008,'Видимая отметка фланца',light);
    }
    actuator(model.root,lift,ref.lowerRear,ref.lowerEye,plane,.200,.017,'Привод от корпуса к рычагу',lowerCase);
    actuator(lift,tilt,ref.upperRear,ref.upperEye,plane,.282,.014,'Привод от рычага к ковшу',upperCase);
  }
  function pose(fraction) {
    // Upper boom faces the bucket in S04 and the rear of the machine in P014.
    // The order and timing of its rotation between the exposures are unknown.
    k.turntable.rotation.y=T.MathUtils.degToRad(180*fraction);
    lift.rotation.z=T.MathUtils.degToRad(fit.liftDeg*fraction);
    tilt.rotation.z=T.MathUtils.degToRad(fit.relativeDeg*fraction);
    model.root.updateMatrixWorld(true);
    const extensions=actuators.map(update => update());
    model.root.updateMatrixWorld(true);
    return extensions;
  }
  const atRestLower=at(lift,ref.lowerEye,near);
  pose(0);
  return {model,pose,lip,lift,tilt, lowerEye:()=>lift.localToWorld(atRestLower.clone())};
}
