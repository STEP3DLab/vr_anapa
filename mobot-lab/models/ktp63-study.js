import {modelDefinition} from '../variants.js';
import {connectBoom} from './boom-continuity.js';
import {mountSlot,mountVersion,refineVisibleMount} from './camera-mount-study.js';

// The catalogue proportions describe the stock camera, not the attachment or
// calibrated dimensions on either vehicle. Keep the existing optical direction,
// mounting groups, lamps and cable routes. This is an attributed visual trial.
export const cameraSource = 'КТП-63: рабочее допущение по справочнику 1984 г. и описанию М. Букова';
export const stockCameraMm = Object.freeze([390,220,150]);
export const ktpCode = year=>year===1986?'v29a-ktp63':'v41-ktp63';

function rounded(T,w,h,r,cls=T.Shape) {
  const x=w/2,y=h/2,p=new cls();
  p.moveTo(-x+r,-y);p.lineTo(x-r,-y);p.quadraticCurveTo(x,-y,x,-y+r);
  p.lineTo(x,y-r);p.quadraticCurveTo(x,y,x-r,y);p.lineTo(-x+r,y);
  p.quadraticCurveTo(-x,y,-x,y-r);p.lineTo(-x,-y+r);p.quadraticCurveTo(-x,-y,-x+r,-y);
  return p;
}

function fit(T,model,parent,old,origin,direction,d) {
  if(!old.every(mesh=>mesh?.parent===parent)) throw new Error('Не найдены исходные детали камеры');
  const list=model.objects??model.meshes, shellMaterial=old[0].material;
  const part=new T.Group();
  part.name='КТП-63 · наружный корпус (реконструкция)';
  part.position.copy(origin); if(direction<0)part.rotation.y=Math.PI;
  const body=parent.parent===model.mechanisms?.cameras;
  const groupKey=body?'cameras':null;
  part.userData={source:cameraSource, stockDimensionsMm:[...stockCameraMm], installationVerified:false};
  parent.add(part);
  const w=d*220/390,h=d*150/390,r=h*.37;
  const dark=new T.MeshStandardMaterial({color:0x29312f,roughness:.82});
  const metal=new T.MeshStandardMaterial({color:0xaaa69a,roughness:.48,metalness:.37});
  const glass=new T.MeshStandardMaterial({color:0x243f45,roughness:.23,metalness:.23});
  function add(geometry,material,name,x,y=0,z=0) {
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;mesh.position.set(x,y,z);part.add(mesh);
    mesh.userData={...old[0].userData, cameraStudy:true, basis:'КТП-63: наружные видимые формы; масштаб и посадка условны'};
    if(groupKey)mesh.userData.part=groupKey;
    list.push(mesh);return mesh;
  }
  function extrusion(shape,material,name,start,end,bevel=0) {
    const mesh=add(new T.ExtrudeGeometry(shape,{depth:end-start,steps:1,curveSegments:12,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:2}),material,name,start);
    mesh.rotation.y=Math.PI/2;
    return mesh;
  }
  const round=(width,height,radius,type)=>rounded(T,width,height,radius,type);
  extrusion(round(w*.96,h*.96,r),shellMaterial,'КТП-63 · скруглённый кожух',-.44*d,.34*d,d*.008);
  extrusion(round(w,h,r),shellMaterial,'КТП-63 · задняя крышка',-.48*d,-.44*d);
  extrusion(round(w*.97,h*.97,r*.94),dark,'КТП-63 · утопленная передняя панель',.335*d,.355*d);
  const hood=round(w,h,r);
  hood.holes.push(round(w*.86,h*.82,r*.75,T.Path));
  extrusion(hood,dark,'КТП-63 · открытый тёмный козырёк',.345*d,.501*d);
  for(const [x,rad,material,name] of [[.365,.119,metal,'обод объектива'],[.379,.100,dark,'внутренний обод'],[.385,.084,glass,'защитное стекло']]) {
    const mesh=add(new T.CylinderGeometry(d*rad,d*rad,.012*d,32),material,'КТП-63 · '+name,x*d);
    mesh.rotation.z=-Math.PI/2;
  }
  const plug=round(w*.32,h*.55,h*.094);
  const connector=extrusion(plug,dark,'КТП-63 · кожух заднего разъёма',-.56*d,-.477*d);
  connector.position.y=-h*.12;
  for(const z of [-w*.37,w*.37]){
    const head=add(new T.CylinderGeometry(.018*d,.018*d,.008*d,12),metal,'КТП-63 · винт задней крышки',-.482*d,-h*.18,z);
    head.rotation.z=Math.PI/2;
  }
  for(const mesh of old){
    parent.remove(mesh);
    const i=list.indexOf(mesh);
    if(i!==-1)list.splice(i,1);
  }
  return part;
}

export function cameraGroups(model,year) {
  return year===1986 ? ['Верхний цилиндрический корпус камеры','Оборудование на конце у ковша']
    .map(name=>model.sections[name]) : model.mechanisms.cameras.children.filter(o=>o.isGroup);
}

export function cameraStudy(T,year,trial=false,connected=false,mountTrial=false) {
  const definition=modelDefinition(year,'archive-audit'),model=definition.create(T);
  const boomJoint=year===1986&&connected?connectBoom(T,model):null;
  const stations=cameraGroups(model,year);
  const views=[];
  if(year===1986) {
    const [upper,front]=stations;
    const shell=upper.getObjectByName('Профилированный корпус верхней камеры'), inner=upper.getObjectByName('Утопленный торец корпуса');
    const low=front.getObjectByName('Низкий цилиндрический корпус'), face=front.getObjectByName('Торцевая вставка');
    const upperCentre=new T.Vector3(.081,.007,0);
    views.push(trial?fit(T,model,upper,[shell,inner],upperCentre,1,.50):shell);
    views.push(trial?fit(T,model,front,[low,face],low.position.clone(),1,.31):low);
  } else {
    for(const group of stations){
      const old=[...group.children.slice(0,3),...group.children.filter(o=>['Открытый козырёк наружного корпуса','Буртик тёмного торца корпуса'].includes(o.name))];
      views.push(trial?fit(T,model,group,old,new T.Vector3(-.035,0,0),-1,.34):old[0]);
    }
  }
  const mount=trial&&mountTrial?refineVisibleMount(T,model,stations[mountSlot(year)],year):null;
  if(trial) {
    const code=mount?mountVersion(year):ktpCode(year);
    model.root.name=(year===1986?'Мобот-Ч-ХВ':'Мобот-Ч-ХВ-2')+' · '+code;
    Object.assign(model.root.userData,{version:code,experimental:true,
      cameraBasis:cameraSource,cameraInstallationVerified:false,physicalScaleKnown:false,...(mount?{cameraMountVerified:false}:{})});
    if(model.meshes)model.meshCount=model.meshes.length;
  }
  model.root.updateMatrixWorld(true);
  return {model,definition,views,stations,boomJoint,mount};
}
