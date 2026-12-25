import {makeMobot1986V29a} from './models/mobot-ch-hv-1986-v29a-sleeve.js';
import {connectBoom} from './models/boom-continuity.js';

// The reference dimensions and the driving joints remain in v29a. All fittings
// are in the local frame of their moving component. Small fasteners and cable
// routes are illustrative, where they cannot be read from the archival prints.
export function makeMobotV30(T) {
  const m=makeMobot1986V29a(T);
  const {root,sections:s,mechanisms:k}=m;
  k.boomJoint=connectBoom(T,m);
  m.materials.structure.color.setHex(0xd9dad1);
  m.materials.structure.metalness=.35;
  const paint=(name,color,roughness=.46,metalness=.32)=>{
    const a=new T.MeshStandardMaterial({color,roughness,metalness});a.name=name;return a;
  };
  const enamel=paint('Эмаль светлая',0xe7e4d7), steel=paint('Воронёная сталь',0x424042,.52,.48),
    iron=paint('Тёмная окраска',0x2a292b,.57), rubber=paint('Кабель',0x19191b,.68,.03),
    rim=paint('Открытая кромка',0x9f9b91,.34,.64), alu=paint('Матовый металл',0xc8c5ba,.42,.44),
    inset=paint('Теневой зазор',0x121114,.78,.08), glass=paint('Оптика',0x21303c,.17,.33);
  function put(p,o,pos,name){
    o.position.set(...pos);o.name=name;o.castShadow=o.receiveShadow=true;p.add(o);return o;
  }
  const add=(p,g,a,x,n)=>put(p,new T.Mesh(g,a),x,n);
  const box=(p,x,d,a,n)=>add(p,new T.BoxGeometry(...d),a,x,n);
  function cylinder(p,x,r,h,a,n,axis='z',count=28) {
    const o=add(p,new T.CylinderGeometry(r,r,h,count),a,x,n);
    if(axis==='z')o.rotation.x=Math.PI/2;
    if(axis==='x')o.rotation.z=-Math.PI/2;
    return o;
  }
  // Instance repeating wheel fasteners. Moving tools need one hull per bolt.
  const fasteners=new Map();
  function nut(parent,pos,r=.01,material=rim,axis='z'){
    if(!fasteners.has(parent))fasteners.set(parent,new Map());
    const groups=fasteners.get(parent);
    if(!groups.has(material))groups.set(material,[]);
    const mat=new T.Matrix4();
    if(axis==='z')mat.makeRotationX(Math.PI/2);
    if(axis==='x')mat.makeRotationZ(-Math.PI/2);
    mat.scale(new T.Vector3(r,r,r)).setPosition(...pos);
    groups.get(material).push(mat);
  }
  function ring(p,x,r,d,a,axis='z') {
    const o=add(p,new T.TorusGeometry(r,d,8,40),a,x,'Закатанная кромка');
    if(axis==='x')o.rotation.y=Math.PI/2;
    if(axis==='y')o.rotation.x=Math.PI/2;
    return o;
  }
  const cable=(p,pts,r=.008,a=rubber,n='Кабель')=>add(p,new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map(x=>new T.Vector3(...x))),Math.max(8,pts.length*5),r,8,false),a,[0,0,0],n);
  function sheet(p,xy,z,d,a,n) {
    const shape=new T.Shape(xy.map(x=>new T.Vector2(...x)));
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.0018,bevelThickness:.0018,bevelSegments:1});
    return add(p,g,a,[0,0,z-d/2],n);
  }
  const sides=[-1,1];
  const g=k.grab;
  const neck=g.getObjectByName('Шейка подвеса');
  neck.material=enamel;neck.scale.x*=.92;neck.scale.z*=.92;
  for(const o of g.children){
    if(o.name==='Наружный стержень подвеса')o.material=iron;
    if(o.name==='Поясок наружного корпуса подвеса')o.material=alu;
  }
  for(const [y,r,h,a] of [[-.158,.081,.017,steel],[-.221,.079,.011,alu],[-.314,.072,.018,iron],
    [-.332,.068,.015,alu],[-.467,.068,.01,steel],[-.501,.07,.041,alu],[-.546,.073,.021,steel]])
    cylinder(g,[0,y,0],r,h,a,'Бурт наружной гильзы','y');
  for(const z of sides){
    cable(g,[[-.05,-.112,z*.05],[-.106,-.197,z*.08],[-.108,-.275,z*.065],[-.075,-.301,z*.068]],.006);
    for(const x of sides)nut(g,[x*.071,-.284,z*.085],.011,rim,'y');
  }
  // Folded clamshells. The original hinge and connecting links move together.
  g.getObjectByName('Посадка рамки на подвес').rotation.y=.70;
  for(const t of sides) {
    const jaw=s['Ковшевая челюсть '+t];
    jaw.traverse(o=>{if(o.isMesh)o.material=o.name.includes('Палец')?steel:iron;});
    const xy=[[.129,-.05],[.136,-.171],[.097,-.186],[.028,-.208],[-.141,-.223],[-.093,-.151],[-.046,-.06],[-.025,-.015],[0,.01]];
    for(const j of sides){
      sheet(jaw,xy.map(([x,y])=>[x*t,y]),j*.172,.007,steel,'Торцевая косынка челюсти');
      sheet(jaw,[[-.137,-.222],[-.024,-.015],[.003,-.013],[-.112,-.216]].map(([x,y])=>[x*t,y]),j*.179,.006,iron,'Ребро к режущей кромке');
      cylinder(jaw,[0,0,j*.206],.029,.009,iron,'Стопорная шайба');
      nut(jaw,[0,0,j*.215],.017,alu);
      nut(jaw,[.098*t,-.078,j*.227],.014,rim);
      nut(jaw,[-.087*t,-.19,j*.185],.009,rim);
      box(jaw,[.14*t,-.111,j*.164],[.016,.135,.016],iron,'Бортовое ребро');
    }
    box(jaw,[.141*t,-.112,0],[.012,.123,.344],iron,'Наружная стенка полуковша');
    for(const y of [-.05,-.173]){
      box(jaw,[.146*t,y,0],[.03,.016,.366],steel,'Поперечное ребро полуковша');
      box(jaw,[.16*t,y+.006,0],[.004,.004,.364],rim,'Кромка ребра');
    }
    for(let i=-3;i<=3;i++)box(jaw,[-.12*t,-.224,i*.048],[.044,.014,.036],steel,'Зуб захвата');
  }

  // Visible guide rails and triangular braces at the suspension.
  const frame=s['Открытая рамка грейфера'];
  for(const o of frame.children){
    if(o.name==='Наклонная стойка рамки'){o.scale.x*=1.32;o.scale.z*=1.32;o.material=iron;}
    if(o.name.includes('звено, схема C')){o.scale.x*=1.34;o.material=steel;}
  }
  for(const t of sides) {
    for(const j of sides) {
      cable(frame,[[t*.071,-.323,j*.107],[t*.134,-.608,-j*.178]],.012,iron,'Раскос обоймы');
      nut(frame,[t*.069,-.319,j*.219],.013,alu);
    }
    cylinder(frame,[t*.074,-.32,0],.019,.281,steel,'Поперечина подвеса');
  }
  cylinder(frame,[0,-.376,0],.052,.154,steel,'Стакан над челюстями','y');
  cylinder(frame,[0,-.468,0],.031,.104,alu,'Нижняя втулка','y');
  cylinder(frame,[0,-.551,0],.021,.133,steel,'Ось траверсы','y');
  cylinder(frame,[0,-.603,0],.021,.376,iron,'Поперечина траверсы');

  const c=s['Верхний цилиндрический корпус камеры'];
  c.rotation.order='YXZ';c.rotation.y=-.98;c.rotation.z=-.532;
  c.position.set(.038,1.486,-.054);
  c.scale.setScalar(1.105);
  c.getObjectByName('Наружная петля у корпуса камеры').visible=false;
  cable(c,[[-.214,.017,.122],[-.254,-.039,.177],[-.236,-.123,.214],[-.182,-.185,.209],[-.102,-.188,.158],[-.033,-.152,.143]],.007);
  const pedestal=k.turntable;
  cylinder(pedestal,[.091,1.211,0],.113,.052,iron,'Верхняя часть стакана','y');
  cylinder(pedestal,[.091,1.241,0],.122,.011,rim,'Фланец стакана','y');
  box(pedestal,[.054,1.28,-.044],[.253,.073,.241],alu,'Монтажный короб');
  box(pedestal,[-.021,1.329,-.123],[.361,.031,.315],steel,'Основание поворотной вилки');
  box(c,[-.021,-.159,0],[.093,.035,.353],iron,'Перемычка вилки');
  for(const t of sides)nut(pedestal,[.154*t-.019,1.35,-.018],.012,rim,'y');
  for(const [x,r,h,a] of [[-.274,.154,.018,alu],[-.093,.169,.016,alu],[-.073,.141,.012,steel],
    [.057,.105,.016,alu],[.195,.106,.014,alu],[.363,.153,.018,enamel],[.373,.136,.004,inset],
    [.376,.088,.003,rubber],[.378,.055,.003,glass]])
    cylinder(c,[x,.007,0],r,h,a,'Обечайка оптического блока','x',48);
  ring(c,[.374,.007,0],.145,.007,alu,'x');
  ring(c,[.377,.007,0],.089,.004,steel,'x');
  for(const t of sides) {
    sheet(c,[[-.168,-.028],[-.143,.009],[-.084,.018],[.038,-.14],[-.016,-.167],[-.154,-.069]],t*.17,.015,iron,'Вилка поворота');
    cylinder(c,[-.117,-.02,.191*t],.046,.014,iron,'Сухарь опоры камеры');
    nut(c,[-.117,-.02,.204*t],.023,alu);
  }
  cable(k.turntable,[[-.143,1.66,-.302],[-.282,1.522,-.32],[-.192,1.354,-.269],
    [.041,1.119,-.15],[.163,.983,-.153],[.187,.812,-.18],[.173,.556,-.216],[.217,.211,-.206]],.009);

  // Preserve the kinematic envelope at the boom heel. The channels and
  // fishplates follow the tapered chord, including when the boom is raised.
  const mast=s['Высокая решётчатая стойка'],b=k.boom;
  for(const o of [...mast.children,...b.children]){
    if(['Пояс поперечной рамы','Связь между боковинами стойки','Плита пятки стойки',
      'Диагональ верхней плоскости','Поперечная связь панели','Щека опоры пяты стрелы','Проушина оголовка'].includes(o.name))o.material=enamel;
    if(['Основа полосы над верхним поясом','Ребристый наружный элемент над поясом стрелы'].includes(o.name)){
      o.material=o.name.startsWith('Основа')?rim:alu;
      const geo=o.geometry.clone(),a=geo.attributes.position;
      for(let i=0;i<a.count;i++)a.setZ(i,a.getZ(i)*(.742-.132*a.getX(i)));
      geo.computeBoundingSphere();o.geometry=geo;
    }
    if(o.name==='Опора ребристого элемента'){
      o.material=alu;o.position.z*=.742-.132*o.position.x;
    }
    if(o.name==='Накладка в узле поперечной связи стрелы'){
      o.geometry.computeBoundingBox();
      const x=o.geometry.boundingBox.getCenter(new T.Vector3()).x;
      o.position.z=Math.sign(o.position.z)*(.186+.066*x/1.49)-.0055;
    }
  }
  for(const t of sides) {
    for(let i=1;i<4;i++){
      const x=-1.49*i/4,w=.17-.066*i/4,y=.343*i/4,h=-.51+.767*i/4;
      const z=t*(w+.019);
      sheet(b,[[x-.046,h+.022],[x+.048,h-.025],[x+.041,h+.012],[x,h+.064]],z,.006,enamel,'Нижняя узловая накладка');
      nut(b,[x,y,z+t*.005],.009,rim);
      nut(b,[x,h+.013,z+t*.005],.009,rim);
    }
    cable(b,[[-.014,.025,t*.157],[-.125,.059,t*.156],[-.7,.19,t*.132],[-1.21,.301,t*.11],[-1.432,.352,t*.088]],.006,rim,'Провод вдоль стрелы');
    cable(b,[[-1.42,.319,t*.117],[-1.15,.249,t*.127],[-1.123,.185,t*.127],[-1.194,.143,t*.128],[-1.42,.27,t*.117],[-1.42,.319,t*.117]],.006,alu,'Завальцовка щеки');
    for(const [x,y] of [[-1.395,.294],[-1.19,.215],[-1.161,.234]])nut(b,[x,y,t*.136],.009,rim);
    for(const [x,y,z] of [[-.196,.365,.22],[.21,.365,.22],[-.166,.66,.232],[.197,.66,.232],[-.207,.107,.206],[.21,.107,.206]]){
      sheet(mast,[[x-.032,y-.03],[x+.032,y-.03],[x+.032,y+.031],[x-.032,y+.031]],t*z,.008,alu,'Монтажная пластина стойки');
      nut(mast,[x,y,t*(z+.008)],.011,steel);
    }
    box(mast,[.05,.082,t*.238],[.568,.025,.061],enamel,'Нижняя полка стойки');
    nut(mast,[-.132,.96,t*(t>0 ? .358:.278)],.022,steel);
  }
  cable(mast,[[.117,1.312,.055],[.241,1.019,.098],[.222,.815,.097],[.214,.647,.117],[.211,.371,.15],[.155,.242,.215],[.141,.133,.111]],.009,iron);
  cable(mast,[[-.158,1.438,-.142],[-.114,1.255,-.141],[-.027,1.121,-.108],[.096,1.056,-.11]],.006,rim);
  for(const y of [.797,.683,.54,.503]){
    cylinder(mast.getObjectByName('Гильза и шток демонстрационной схемы'),[0,.87-y,0],.049,.012,y===.54?steel:rim,'Бандаж гильзы','y');
  }

  const lights=s['Оборудование на конце у ковша'];
  for(const t of sides){
    const z=.238*t;
    ring(lights,[.924,.928,z],.109,.009,alu,'x');
    ring(lights,[.926,.928,z],.1,.003,rim,'x');
    cable(lights,[[.81,.927,z],[.746,.884,z+.058*t],[.716,.8,z+.062*t],[.677,.742,z]],.008);
    for(const j of sides)nut(lights,[.932,.928+j*.11,z],.007,steel,'x');
  }
  ring(lights,[.928,.931,-.45],.076,.006,alu,'x');
  for(const t of sides) {
    const holder=add(lights,new T.LatheGeometry([[.001,.78],[.041,.792],[.08,.818],[.108,.855],[.117,.87]].map(v=>new T.Vector2(...v)),32),iron,[0,.928,t*.238],'Корпус фары');
    holder.rotation.z=-Math.PI/2;
    ring(lights,[.871,.928,t*.238],.115,.005,rim,'x');
  }
  for(const x of [.656,.729,.876])ring(lights,[x,.931,-.45],.084,.005,alu,'x');
  cylinder(lights,[.933,.931,-.45],.054,.005,inset,'Затенённая оптика','x');
  ring(lights,[.936,.931,-.45],.035,.003,steel,'x');
  cylinder(lights,[.937,.931,-.45],.031,.006,glass,'Линза в корпусе','x');

  const body=s['Рама и округлый кожух'];
  for(const o of body.children){
    if(['Арочный кожух','Торцевой лист кожуха'].includes(o.name))o.material=iron;
    if(o.name==='Арочный кожух'){
      // Smooth only the curved skin, keeping the end plates and skirt sharp.
      const {normal,position}=o.geometry.attributes, sums=new Map(), indices=[];
      for(let i=0;i<normal.count;i++){
        if(position.getY(i)<.836||Math.abs(normal.getZ(i))>.4)continue;
        const id=position.getX(i);
        if(!sums.has(id))sums.set(id,new T.Vector3());
        sums.get(id).add(new T.Vector3().fromBufferAttribute(normal,i));
        indices.push(i);
      }
      for(const i of indices){
        const v=sums.get(position.getX(i)).normalize();
        normal.setXYZ(i,v.x,v.y,v.z);
      }
      normal.needsUpdate=true;
    }
    if(o.name==='Подъёмный привод на раме'){
      for(const x of [.111,.259,.282])ring(o,[x,0,0],.05,.006,x===.259?steel:alu,'x');
      cable(o,[[.037,.013,0],[.071,.074,.005],[.216,.069,.003],[.302,.03,0]],.008);
      nut(o,[.041,0,.051],.015,steel);
      nut(o,[.041,0,-.051],.015,steel);
    }
  }
  const scoop=k.scoop;
  for(const o of scoop.children){
    if(o.name==='Светлый участок нижней окантовки ковша')o.visible=false;
    if(o.name==='Гнутый лист ковша')o.material=steel;
    if(o.name==='Отбортованная верхняя кромка щеки')o.material=rim;
  }
  for(let i=-5;i<=5;i++)nut(scoop,[.523,-.252,i*.128],.009,steel,'y');
  box(scoop,[.486,-.254,0],[.014,.009,1.45],rim,'Внутренний уступ ножа');
  box(scoop,[-.096,.22,0],[.027,.024,1.474],rim,'Верхний завальцованный край ковша');
  for(const t of sides) {
    cable(scoop,[[-.091,.196,t*.719],[-.08,-.127,t*.719],[-.054,-.214,t*.719],[.044,-.248,t*.719],[.531,-.248,t*.719]],.012,steel,'Шов днища ковша');
    sheet(scoop,[[-.106,.214],[.357,.049],[.53,-.243],[.478,-.209],[.33,.016],[-.104,.174]],t*.748,.008,steel,'Отгиб края ковша');
    for(const [x,y] of [[-.067,.176],[.16,.101],[.343,.029],[.455,-.158]])nut(scoop,[x,y,t*.757],.007,rim);
    cylinder(k.loader,[0,0,t*.804],.048,.009,steel,'Крышка оси подъёма');
    nut(k.loader,[0,0,t*.814],.024,rim);
    const shield=[[-.741,.588],[-.598,.614],[.678,.599],[.739,.52],[.581,.357],[.269,.352],[-.613,.376],[-.722,.472]];
    sheet(body,shield,.498*t,.034,alu,'Боковой щит под платформой');
    box(body,[0,.765,t*.49],[1.91,.018,.045],rim,'Кромка настила');
    for(let i=-3;i<=3;i++)nut(body,[i*.18,.583,t*.521],.011,steel);
    for(const x of [-.911,-.768,-.413,-.345])nut(body,[x,.799,t*.399],.008,rim);
    // The twin curved strokes of the sign follow the old outline.
    cable(body,[[-.687,.899,t*.395],[-.668,.914,t*.395],[-.613,.922,t*.395],[-.565,.91,t*.395],[-.552,.895,t*.395]],.004,alu,'Верхняя дуга знака');
    const side=s['Борт '+t];
    for(const hub of side.children.slice()){
      if(!hub.isGroup) continue;
      const low=hub.getObjectByName('Нижний круговой элемент');
      if(!low&&!hub.getObjectByName('Поднятое крайнее колесо'))continue;
      const back=!low&&hub.position.x<0;
      const z=low ? .085:back ? .105:.101;
      const r=low ? .073:back ? .117:.094;
      cylinder(hub,[0,0,t*z],r,.007,back?alu:steel,'Крышка диска');
      ring(hub,[0,0,t*(z+.002)],r,low ? .0035:.005,rim);
      ring(hub,[0,0,t*(z+.003)],r*.65,.004,back?rim:iron);
      cylinder(hub,[0,0,t*(z+.009)],r*.38,.015,back?rim:iron,'Ступичный колпак');
      nut(hub,[0,0,t*(z+.019)],r*.19,back?alu:rim);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        nut(hub,[r*.8*Math.cos(a),r*.8*Math.sin(a),t*(z+.006)],low ? .005:.008,back?steel:rim);
      }
    }
    for(const o of side.children){
      if(o.name==='Поперечные рёбра траков')o.material=rim;
      if(o.name==='Видимая отбортовка несущего профиля')o.material=alu;
    }
    const belt=side.getObjectByName('Башмаки замкнутой ленты');
    const pin=new T.CylinderGeometry(.011,.011,.019,10).rotateX(Math.PI/2).translate(.023,0,t*.133);
    const pins=put(side,new T.InstancedMesh(pin,rim,belt.count),[0,0,0],'Торцы пальцев траков');
    pins.instanceMatrix=belt.instanceMatrix;pins.frustumCulled=false;
    cylinder(scoop,[0,0,t*.807],.041,.014,steel,'Подшипник поворота ковша');
    nut(scoop,[0,0,t*.819],.024,alu);
    sheet(scoop,[[-.094,-.158],[.489,-.244],[.497,-.262],[-.068,-.185]],t*.751,.01,alu,'Накладка бокового ножа');
    for(let i=0;i<5;i++)nut(scoop,[i*.101,-.184-i*.015,t*.761],.007,steel);
  }
  const hex=new T.CylinderGeometry(1,1,.75,6);
  for(const [parent,groups] of fasteners)for(const [material,poses] of groups){
    if(!parent.parent?.name.startsWith('Борт ')){
      for(const pose of poses)add(parent,hex.clone().applyMatrix4(pose),material,[0,0,0],'Крепёж');
      continue;
    }
    const row=put(parent,new T.InstancedMesh(hex,material,poses.length),[0,0,0],'Крепёж');
    poses.forEach((pose,i)=>row.setMatrixAt(i,pose));
    row.computeBoundingSphere();
  }
  m.objects.length=0;root.traverse(o=>{if(o.isMesh)m.objects.push(o);});
  root.name='Мобот-Ч-ХВ · 1986 · v30';
  Object.assign(root.userData,{version:'1986-v30',geometryFrom:'1986-v29a-lab',historicalDriveVerified:false,
    evidence:'Exterior from figures 6, 9 and the hangar view. Fittings, finishes and concealed details are illustrative.'});
  m.setPose(m.defaults);root.updateMatrixWorld(true);
  return m;
}
