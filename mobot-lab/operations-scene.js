import * as T from './engine/three.module.min.js';
import {machines} from './catalog.js';
import {cyclesFor,sampleCycle} from './cycles.js';

// Accepted robot geometry is reused unchanged. All surrounding equipment is
// explanatory geometry, not a measured rig or a lifting/structural calculation.
export function createOperationScene(year) {
  if(![1986,1987].includes(year))throw new RangeError('Неизвестная машина');
  const definition=machines[year],robot=definition.create(T),root=new T.Group();
  root.name='Историческая сцена '+year;
  root.userData={year,schematic:true,metricScale:false};
  const M={
    frame:new T.MeshStandardMaterial({color:0xc0cd9b,roughness:.7,metalness:.25}),
    accent:new T.MeshStandardMaterial({color:0xd1ef75,roughness:.65}),
    hook:new T.MeshStandardMaterial({color:0xf4c86c,roughness:.7}),
    floor:new T.MeshStandardMaterial({color:0x647168,roughness:1}),
    wall:new T.MeshStandardMaterial({color:0x8c978d,roughness:1}),
    dark:new T.MeshStandardMaterial({color:0x293b32,roughness:.95}),
    snow:new T.MeshStandardMaterial({color:0xe3e8dd,roughness:1}),
    rubble:new T.MeshStandardMaterial({color:0x8a8e7e,roughness:1}),
    bag:new T.MeshStandardMaterial({color:0xb9b397,roughness:1}),
    cable:new T.MeshStandardMaterial({color:0xe6eadb,roughness:.7,metalness:.2})
  };
  const group=(name,parent=root)=>{const g=new T.Group();g.name=name;g.userData.schematic=true;parent.add(g);return g;};
  function box(parent,name,size,position,material=M.frame) {
    const o=new T.Mesh(new T.BoxGeometry(...size),material);o.name=name;
    o.position.set(...position);o.userData.schematic=true;parent.add(o);return o;
  }
  function rod(parent,name,a,b,r=.028,material=M.frame) {
    const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A);
    const o=new T.Mesh(new T.CylinderGeometry(r,r,v.length(),10),material);
    o.position.copy(A).lerp(B,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    o.name=name;o.userData.schematic=true;parent.add(o);return o;
  }
  const floor=box(root,'Условный участок кровли',[8.4,.14,5],[0,-.13,0],M.floor);
  const carrier=group('Переносимый транспортный модуль'),frame=group('Внешняя рама модуля',carrier);
  const chassis=group('Положение машины',carrier);chassis.add(robot.root);
  chassis.position.y=.06-(robot.groundY??definition.ground);
  const supports=group('Опоры у звёздочек',frame),hook=group('Крюк: условный знак',frame);
  const suspension=group('Подвес модуля',carrier);
  if(year===1986) {
    for(const z of [-1.02,1.02]) {
      box(frame,'Продольная балка',[3.65,.1,.11],[.3,.015,z]);
      rod(frame,'Наружная стойка',[-1.45,.06,z],[-.7,2.62,z],.045);
      rod(frame,'Наклонная наружная стойка',[2.1,.06,z],[.7,2.62,z],.045);
    }
    for(const x of [-1.46,1.3])box(frame,'Поперечина',[.1,.1,2.15],[x,.015,0]);
    box(frame,'Верхняя площадка, форма условна',[1.75,.07,2.16],[0,2.65,0]);
    box(frame,'Настил модуля',[2.95,.07,1.9],[.02,.025,0]);
    const ramp=box(frame,'Аппарель',[1.0,.045,1.85],[1.95,-.02,0]);ramp.rotation.z=-.12;
    for(const z of [-.59,.59])box(supports,'Опора гусеницы',[.15,.38,.4],[-1.075,.21,z],M.hook);
    rod(hook,'Стойка условного крюка',[1.72,.06,0],[1.72,.34,0],.025,M.hook);
    rod(hook,'Зацеп, форма не установлена',[1.72,.34,0],[1.55,.34,0],.025,M.hook);
    for(const x of [-.7,.7])for(const z of [-.9,.9])rod(suspension,'Линия подвеса',[x,2.68,z],[0,3.65,0],.012,M.cable);
    rod(suspension,'К вертолёту за кадром',[0,3.65,0],[0,4.3,0],.018,M.cable);
  }
  const crane=group('Условный знак стыковки с краном');
  const docking=box(crane,'Стыковочное устройство: обозначение функции',[.16,.16,.16],[0,2.55,0],M.hook);
  rod(crane,'К крану за кадром',[0,2.65,0],[0,4.2,0],.018,M.cable);
  // No invented 1987 hook/lock or sling construction is introduced.
  const snow=group('Условный снег'),rubble=group('Условные обломки'),container=group('Контейнер: условные размеры');
  const snowPositions=[[-2,.06,.4],[-2.4,.06,-.4],[-2.8,.06,.7],[-1.7,.06,-.9],[1.5,.06,1.4]];
  snowPositions.forEach((p,i)=>{const o=box(snow,'Снег',[.55,.12,.42],p,M.snow);o.rotation.y=i*.61;});
  for(let i=0;i<8;i++) {
    const o=box(rubble,'Обломок',[.15+(i%3)*.05,.10,.16],[-2.35+(i%4)*.37,.02,.65+Math.floor(i/4)*.45],M.rubble);
    o.rotation.y=i*.71;
  }
  const cx=year===1986?2.6:-2.6;
  box(container,'Дно контейнера',[1.2,.09,1],[cx,.025,1.12],M.dark);
  for(const z of [.62,1.62])box(container,'Борт контейнера',[1.2,.48,.06],[cx,.3,z],M.frame);
  for(const x of [cx-.6,cx+.6])box(container,'Торец контейнера',[.06,.48,1],[x,.3,1.12],M.frame);
  const perimeter=group('Мешки и маяки: условная компоновка');
  for(let i=0;i<9;i++)for(const z of [-1.9,1.9]) {
    const o=box(perimeter,'Мешок',[.52,.19,.28],[-2.65+i*.63,.035,z],M.bag);o.rotation.y=(i%2)*.07;
  }
  for(const x of [-2.6,2.6])for(const z of [-1.15,.1,1.35])box(perimeter,'Маяк',[.055,.45,.055],[x,.19,z],M.hook);
  const survey=group('Иллюстрация дозиметрической разведки');
  const detector=box(survey,'Место замера: условная метка на кровле',[.16,.02,.16],[-1.35,-.04,0],M.hook);
  for(let i=0;i<5;i++) {
    const spot=new T.Mesh(new T.CylinderGeometry(.065,.065,.012,20),M.accent);
    spot.position.set(-1.3+i*.55,-.049,1.15);spot.name='Место замера без значения дозы';survey.add(spot);
  }
  const workplace=group('Операторский пост: условная компоновка');
  box(workplace,'Стена под окном',[2.1,.8,.12],[2.8,.35,-1.9],M.wall);
  box(workplace,'Стена над окном',[2.1,.45,.12],[2.8,1.73,-1.9],M.wall);
  for(const x of [1.95,3.65])box(workplace,'Боковина оконного проёма',[.4,.8,.12],[x,1.15,-1.9],M.wall);
  box(workplace,'Пульт, условный объём',[1.1,.18,.48],[2.8,.84,-2.15],M.dark);
  function person(parent,x,z) {
    const g=group('Участник работ, условная фигура',parent);
    const head=new T.Mesh(new T.SphereGeometry(.09,10,8),M.bag);head.position.set(x,1.03,z);g.add(head);
    box(g,'Туловище',[.24,.36,.17],[x,.73,z],M.dark);
    for(const dx of [-.07,.07])rod(g,'Нога',[x+dx,.55,z],[x+dx,.03,z],.045,M.dark);
    for(const dx of [-.16,.16])rod(g,'Рука',[x+dx,.87,z],[x+dx,.48,z+.06],.035,M.dark);
    return g;
  }
  person(workplace,2.75,-2.35);
  const workers=group('Ручная расчистка рядом с роботом');person(workers,2.6,1.2);person(workers,3.3,.75);
  const cable=group('Кабельная связь: условная трасса');
  rod(cable,'Кабель к операторскому посту',[.7,.03,-.5],[1.35,-.045,-1.4],.012,M.dark);
  rod(cable,'Кабель у стены',[1.35,-.045,-1.4],[2.7,.15,-1.9],.012,M.dark);
  const parts=definition.groups(robot);
  let stage=0,progress=0;
  function setStage(next,t=0) {
    stage=Math.max(0,Math.min(5,Math.floor(Number.isFinite(next)?next:0)));
    progress=Math.max(0,Math.min(1,Number.isFinite(t)?t:0));
    const p=progress,ease=p*p*(3-2*p);
    carrier.position.set(0,0,0);chassis.position.set(0,.06-(robot.groundY??definition.ground),0);
    frame.visible=year===1986;suspension.visible=year===1986&&stage===3;
    crane.visible=year===1987&&stage===1;crane.position.y=0;
    floor.visible=true;snow.visible=false;rubble.visible=false;container.visible=false;
    survey.visible=false;workplace.visible=false;workers.visible=false;perimeter.visible=false;cable.visible=false;
    detector.position.set(-1.35,-.04,0);
    let pose={...definition.initial};
    if(year===1986) {
      if(stage===0){chassis.position.x=3.35*(1-ease);pose.track=-p*85;}
      if(stage===1){chassis.position.x=.07*(1-ease);pose.track=-p*4;}
      if(stage===2){pose.loader=12*(1-ease);pose.tip=18-23*ease;}
      if(stage===3){pose.tip=-5;carrier.position.y=ease*.95;}
      if(stage>=4){carrier.position.x=-3.1;chassis.position.x=3.5;workplace.visible=cable.visible=true;}
      if(stage===4){survey.visible=true;pose.yaw=24*ease;pose.boom=0;}
      if(stage===5){rubble.visible=true;workers.visible=true;pose=sampleCycle(cyclesFor(1986)[0],p).pose;}
    } else {
      robot.mechanisms.setWorkTool('gripper');pose.bucket=0;pose.tip=0;
      if(stage===0)pose.claw=7+13*ease;
      if(stage===1){carrier.position.y=.95*ease;crane.position.y=.95*ease;}
      if(stage===2){snow.visible=true;pose.bucket=4+10*ease;pose.yaw=90;pose.arm=-14;chassis.position.x=-.55*ease;pose.track=p*50;}
      if(stage===3){survey.visible=workplace.visible=cable.visible=true;pose.yaw=-30*ease;pose.arm=20;}
      if(stage===4){container.visible=rubble.visible=true;pose=sampleCycle(cyclesFor(1987,'gripper')[0],p).pose;}
      if(stage===5){perimeter.visible=true;pose.yaw=35*ease;pose.claw=18;}
    }
    definition.pose(robot,pose);root.updateMatrixWorld(true);
    // The marker indicates a ground measurement location, not a reconstructed
    // sensor. Sensor mounting and the lowered working link remain unverified.
    if(survey.visible) {
      const end=year===1986?robot.mechanisms.grab:robot.mechanisms.gripper;
      const b=new T.Box3().setFromObject(end),center=b.getCenter(new T.Vector3());
      detector.position.set(center.x,-.04,center.z);
    }
    root.updateMatrixWorld(true);
    return {year,stage,progress,pose};
  }
  function anchors() {
    if(year===1986) {
      if(stage===0)return [{node:frame,label:'Транспортный модуль'},{node:hook,label:'Крюк между гусеницами'}];
      if(stage===1)return [{node:supports,label:'Опоры у звёздочек'}];
      if(stage===2)return [{node:parts.loader,label:'Рама погрузчика снаружи'},{node:hook,label:'Условный знак зацепа'}];
      if(stage===3)return [{node:suspension,label:'Подвес к вертолёту'},{node:supports,label:'Опоры остаются на модуле'}];
      if(stage===4)return [{node:detector,label:'Место замера: условная метка'},{node:workplace,label:'Окно в стене'}];
      return [{node:parts.grab,label:'Грейфер'},{node:workers,label:'Ручная расчистка'}];
    }
    if(stage===0)return [{node:parts.claw,label:'Сменный схват'}];
    if(stage===1)return [{node:docking,label:'Сцепное устройство: обозначение'}];
    if(stage===2)return [{node:parts.bucket,label:'Фронтальный погрузчик'},{node:snow,label:'Уборка снега'}];
    if(stage===3)return [{node:detector,label:'Место замера: условная метка'}];
    if(stage===4)return [{node:container,label:'Контейнер'},{node:parts.claw,label:'Двупалый схват'}];
    return [{node:perimeter,label:'Мешки и маяки'}];
  }
  setStage(0);
  const bounds=new T.Box3(new T.Vector3(-4.8,-.3,-2.8),new T.Vector3(5.4,4.7,2.8));
  return {root,robot,frame,supports,hook,carrier,chassis,crane,suspension,detector,definition,setStage,anchors,bounds,
    groundY:-.06,viewerDefinition:{side:1,ground:-.06,groups:()=>({})}};
}
