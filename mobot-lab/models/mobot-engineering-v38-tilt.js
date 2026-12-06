import {makeMobotV37} from './mobot-engineering-v37-carrier.js';
import {exterior} from './archive-exterior.js';

export function makeMobotV38(T,{snow=false}={}) {
  const model = makeMobotV37(T,{snow});
  const k = model.mechanisms;
  const stand = k.bucketLift.children.find(o=>o.name==='Короткий привод наклона у щеки' && o.position.z<0);
  const eye = k.bucketTilt.children.find(o=>o.name==='Палец передней тяги наклона' && o.position.z<0);
  const group = new T.Group();
  group.name = 'Наружный корпус привода наклона ковша';
  group.userData.part = 'bucket';
  k.bucketLift.add(group);
  group.position.copy(stand.position);
  const g = exterior(T,model.meshes,'bucket');
  const light=model.materials['Светлый алюминий'], steel=model.materials['Механически обработанная сталь'];
  // Photo 3 resolves the barrel outside the forward rail. Its lateral dimension
  // is unknown. Place the largest ring immediately outside that plate and keep
  // the inherited longitudinal and vertical pin stations in the lift plane.
  const carrier = k.bucketLift.children.find(o=>!o.name && o.geometry?.type==='ExtrudeGeometry' && o.position.z<0);
  const outerRadius=.045;
  carrier.geometry.computeBoundingBox();
  const plateFace=carrier.position.z+carrier.geometry.boundingBox.min.z;
  group.position.z=plateFace-outerRadius-.002;
  const end = .282;
  g.turned(group,[[0,0],[0,.035],[.013,.044],[.026,.044],[.029,.042],
    [.218,.042],[.224,.045],[.236,.045],[.239,.039],[.264,.039],
    [.268,.034],[.269,.020],[end,.020],[end,.014]],light,'Светлая гильза с уступом и концевой втулкой');
  const cap = g.mesh(group,new T.BoxGeometry(.093,.064,.075),light,'Верхняя прямоугольная крышка привода');
  cap.position.set(.041,.046,0);
  const outlet = g.turned(group,[[.087,.020],[.097,.021],[.099,.017],[.131,.017],
    [.133,.019],[.149,.019],[.152,.015],[.176,.015],[.179,.018],[.186,.018],[.188,.011]],
    steel,'Наружный ввод у верхней крышки');
  outlet.position.y=.059;
  const cable = model.materials['Кабельная оболочка'];
  // Follow only the part of the lead that can be seen in each configuration.
  const visibleLead = snow ? [[.188,.059,0],[.207,.055,.007],[.226,.047,.013],[.239,.035,.018]] :
    [[.188,.059,0],[.204,.052,.012],[.217,.025,.034],[.209,-.013,.042],
     [.179,-.044,.044],[.122,-.061,.043],[.051,-.064,.039],[.006,-.058,.035]];
  g.tube(group,visibleLead,.0065,cable,'Видимая часть наружного провода привода');
  const rod = g.mesh(group,new T.CylinderGeometry(.014,.014,1,24),steel,'Открытый участок штока до пальца ковша');
  rod.rotation.z=-Math.PI/2;

  const pin=k.bucketLift.children.find(o=>o.name==='Задняя опора короткого привода ковша' && o.position.z<0);
  const rearSpan=pin.position.z-group.position.z;
  const rearJournal=g.mesh(k.bucketLift,new T.CylinderGeometry(.025,.025,rearSpan,24),steel,'Посадка корпуса на наружную опору');
  rearJournal.rotation.x=Math.PI/2;
  rearJournal.position.copy(group.position);
  rearJournal.position.z+=rearSpan/2;
  // Extend the existing front pin from its outboard face only. The rod ends
  // at the same x/y bearing station in every pose and tool selection.
  const face=-eye.geometry.parameters.height/2, eyeStation=group.position.z-eye.position.z;
  const tip=eyeStation-.014, span=face-tip;
  const journal=g.mesh(eye,new T.CylinderGeometry(.033,.033,span,24),steel,'Наружная часть пальца тяги');
  journal.position.y=(face+tip)/2;

  const axis=new T.Vector3(), up=new T.Vector3(), outside=new T.Vector3(0,0,-1);
  const basis=new T.Matrix4();
  function update() {
    eye.localToWorld(axis.set(0,eyeStation,0));
    k.bucketLift.worldToLocal(axis).sub(group.position);
    const length=axis.length();
    axis.normalize();
    up.crossVectors(outside,axis).normalize();
    group.quaternion.setFromRotationMatrix(basis.makeBasis(axis,up,outside));
    rod.scale.y=Math.max(0,length-end);
    rod.position.x=end+rod.scale.y/2;
    group.updateMatrixWorld(true);
  }
  const oldPose=k.setPose, oldLinkages=k.updateLinkages, oldTool=k.setWorkTool;
  k.setPose=pose=>{const state=oldPose(pose);update();return state;};
  k.updateLinkages=()=>{oldLinkages();update();};
  k.setWorkTool=tool=>{
    const active=oldTool(tool);
    group.visible=active==='gripper';
    stand.visible=!group.visible;
    journal.visible=rearJournal.visible=group.visible;
    return active;
  };
  k.setWorkTool('gripper');
  update();
  const code=snow?'v38-snow':'v38-lab';
  const source=k.sourceProfile;
  k.sourceProfile=()=>({...source(),version:code});
  model.root.name='Мобот-Ч-ХВ-2 / '+code;
  Object.assign(model.root.userData,{version:'1987-'+code,geometryFrom:snow?'v37-snow':'v37-lab',
    evidence:'Visible near bucket-tilt housing on SKTB photographs 2 and 4; photograph 3 resolves the casing outside the rail. Longitudinal and vertical pin stations are inherited; the transverse offset is clearance-based. The far side, stand tools and hidden drive are unmeasured.'});
  return model;
}
