import {makeMobot1986V16Lab} from './mobot-ch-hv-1986-v16-front-lab-model.js';
import {exterior, hoodMark} from './archive-exterior.js';

export function makeMobot1986V17Lab(T) {
  const model = makeMobot1986V16Lab(T);
  const {sections, materials:m, mechanisms, objects} = model;
  const g = exterior(T, objects);
  const {wheelXs, wheelRadius:r, wheelY} = model.sourceProfile();
  // Fig. 6 resolves a 23-pixel tread rhythm over the 605-pixel terminal span.
  // M02 independently resolves a 13-pixel pitch on the shorter oblique image.
  mechanisms.setTrackPitch(1.75*23/605,.45);
  const light = m.structure.clone();
  light.color.setHex(0xd5d3c7);
  light.metalness = .18;

  for (const side of [-1, 1]) {
    const chassis = sections['Борт ' + side];
    const wheels = chassis.children.filter(o => o.getObjectByName('Нижний круговой элемент'));
    for (const rotor of wheels) {
      // M02 resolves a flat, dark face, a pale rim and a ring of small pale
      // points. Their relief is unresolved so they sit flush with the disk.
      g.remove(rotor.getObjectByName('Условное углубление диска'));
      const hub = rotor.getObjectByName('Ступица');
      hub.scale.set(.55, .28, .55);
      hub.position.z = side * .084;
      hub.material = m.steel;
      const dots = new T.Group();
      dots.name = 'Круговой ряд отметок на диске';
      rotor.add(dots);
      const positions = [], indices = [];
      for (let j = 0; j < 4; j++) {
        const a = 2 * Math.PI * j / 4 + .05;
        const cx = .405 * r * Math.cos(a), cy = .405 * r * Math.sin(a);
        const base = positions.length / 3;
        positions.push(cx, cy, side * .0825);
        for (let k = 0; k < 10; k++) {
          const t = side * 2 * Math.PI * k / 10;
          positions.push(cx + .057 * r * Math.cos(t), cy + .057 * r * Math.sin(t), side * .0825);
          indices.push(base, base + 1 + k, base + 1 + (k + 1) % 10);
        }
      }
      const face = new T.BufferGeometry();
      face.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      face.setIndex(indices); face.computeVertexNormals();
      g.mesh(dots, face, light, 'Светлые точки лицевого диска');
    }

    const ends = chassis.children.filter(o => o.getObjectByName('Поднятое крайнее колесо'));
    for (const rotor of ends) {
      const rim = rotor.getObjectByName('Поднятое крайнее колесо');
      const disk = rotor.getObjectByName('Лицевой диск');
      const hub = rotor.getObjectByName('Ступица');
      const radius = rim.geometry.parameters.radiusTop;
      if (rotor.position.x < 0) {
        // Both views show the pale projecting sleeve and its dark seam. Keep
        // the six registered marks on the photographed right cover only.
        rim.position.z = -side * .035;
        rim.scale.y = .55;
        const sleeve = g.turned(rotor, [[-.011,.80*radius],[.002,.91*radius],[.016,.93*radius],
          [.068,.90*radius],[.079,.85*radius],[.083,.79*radius]], m.structure, 'Ступенчатый обод поднятого заднего колеса');
        sleeve.rotation.set(side*Math.PI/2,0,0);
        const seam = g.turned(rotor, [[.072,.858*radius],[.073,.899*radius],[.080,.877*radius],
          [.082,.828*radius]], m.dark, 'Тёмный стык перед задней крышкой');
        seam.rotation.set(side*Math.PI/2,0,0);
        disk.position.z = side * .089;
        hub.scale.set(.55,.28,.55);
        hub.position.z = side * .100;
        const recess=rotor.getObjectByName('Условное углубление диска');
        if(recess)g.remove(recess);
      } else if (side === 1) {
        disk.material = m.steel;
        const collar = g.turned(rotor, [[.081,.37*radius],[.082,.77*radius],[.085,.76*radius],
          [.087,.60*radius],[.091,.50*radius],[.091,.37*radius]], m.dark, 'Тёмное кольцо передней ступицы');
        collar.rotation.set(side*Math.PI/2,0,0);
        hub.scale.set(1.48,.63,1.48);
        hub.position.z = side * .092;
      }
    }

    // Only the external paired arms are reconstructed. The mounting and motion
    // of their bearings inside the frame cannot be read in these photographs.
    const supports = chassis.children.filter(o => o.name === 'Условная опора оси');
    for (const support of supports.slice(0, 6)) g.remove(support);
    for (let i = 0; i < 6; i += 2) {
      const x0 = wheelXs[i], x1 = wheelXs[i + 1], span = x1 - x0;
      const mid = (x0 + x1) / 2, z = -side * .055;
      const pivY = wheelY + .092;
      const outline = [[x0-.024,wheelY+.002],[x0-.014,wheelY+.033],
        [mid-.025,pivY+.012],[mid+.016,pivY+.023],[x1+.017,wheelY+.030],
        [x1+.023,wheelY-.003],[x1-.011,wheelY-.015],
        [mid,pivY-.036],[x0+.014,wheelY-.014]];
      g.plate(chassis, outline, .035, z, m.steel, 'Наружный рычаг пары катков');
      g.plate(chassis, [[mid-.028,pivY],[mid+span*.07,.473],[mid+span*.25,.482],
        [mid+span*.33,.466],[mid+.024,pivY-.01]], .039, z - side*.020, m.dark, 'Стойка над парой катков');
      const cap = g.mesh(chassis, new T.CylinderGeometry(.026,.026,.015,24), m.steel, 'Наружный торец оси рычага');
      cap.rotation.x = Math.PI/2; cap.position.set(mid,pivY,z+side*.025);
    }
  }

  const body = sections['Рама и округлый кожух'];
  for (const o of [...body.children]) {
    if (['Наружная накладка, форма C','Скоба накладки'].includes(o.name)) g.remove(o);
  }
  for (const side of [-1, 1]) {
    hoodMark(g, body, [-.62,.909,side*.3932], .143, light, side);
  }
  // The actual eye stands above the back of the cover. The emblem on each
  // side sheet is flat. The eye is visible against the background in M02/F6.
  model.root.updateMatrixWorld(true);
  const top = new T.Raycaster(new T.Vector3(-.94,2,.27),new T.Vector3(0,-1,0))
    .intersectObject(body.getObjectByName('Арочный кожух'))[0].point.y;
  const eye = g.mesh(body, new T.TorusGeometry(.026,.007,10,36), m.structure, 'Проушина над задней оконечностью кожуха');
  eye.position.set(-.94,top+.036,.27);
  g.plate(body,[[-.970,top-.021],[-.951,top+.016],[-.933,top+.016],[-.921,top-.021]],.015,.27,m.steel,'Основание проушины кожуха');

  // The upper post band is approximately as wide as the foot in all three
  // views. Apply the two-view screen fit to EVERY connected rail and brace.
  // Leave the shaft coaxial with the boom and retain the foot mounting.
  const mast=sections['Высокая решётчатая стойка'];
  const pt=new T.Vector3();
  for(const node of mast.children) {
    if(node.name==='Плита пятки стойки')continue;
    if(node.name==='Корпус опоры оси стрелы'){
      node.position.z=Math.sign(node.position.z)*.222;
      continue;
    }
    node.updateMatrix();
    const inverse=node.matrix.clone().invert();
    node.geometry=node.geometry.clone();
    const pos=node.geometry.attributes.position;
    for(let i=0;i<pos.count;i++) {
      pt.fromBufferAttribute(pos,i).applyMatrix4(node.matrix);
      const t=T.MathUtils.clamp((pt.y-.081)/(.960-.081),0,1);
      const factor=1+.35*t,centre=.026*t;
      pt.x=centre+(pt.x-centre)*factor;pt.z*=factor;
      pt.applyMatrix4(inverse);pos.setXYZ(i,pt.x,pt.y,pt.z);
    }
    node.geometry.computeVertexNormals();node.geometry.computeBoundingSphere();node.geometry.computeBoundingBox();
  }
  for(const side of [-1,1]) {
    g.plate(mast,[[-.206,.900],[-.186,.984],[-.152,1.008],[-.109,1.010],[-.080,.988],
      [-.076,.940],[-.104,.911]],.025,side*.223,m.steel,'Щека опоры пяты стрелы');
    const boss=g.mesh(mast,new T.CylinderGeometry(.047,.047,.015,28),m.structure,'Торец опорной втулки стрелы');
    boss.rotation.x=Math.PI/2;boss.position.set(-.132,.960,side*.265);
  }

  const boom = mechanisms.boom;
  const ribMaterial = light;
  // Author's fig. 3 resolves periodic transverse traces on the top of the
  // boom. Only their surface rhythm is observable. No internal mechanism.
  for (const side of [-1,1]) {
    const a = new T.Vector3(-.14,.067,side*.214);
    const b = new T.Vector3(-1.16,.304,side*.133);
    const dir = b.clone().sub(a).normalize();
    const normal = new T.Vector3(-dir.y,dir.x,0).normalize();
    const zAxis = new T.Vector3().crossVectors(dir,normal).normalize();
    const positions=[],indices=[];
    // Only the visible half of the transverse marks is depicted. The images
    // do not resolve a helical winding on the reverse side.
    for(let k=0;k<37;k++) {
      const centre=(k+.5)/37,base=positions.length/3;
      for(let j=0;j<=10;j++){
        const angle=Math.PI*(j/10-.5);
        for(const offset of [-.004,.004]){
          const v=a.clone().lerp(b,centre+offset)
            .addScaledVector(normal,-.016*Math.cos(angle)).addScaledVector(zAxis,.017*Math.sin(angle));
          positions.push(...v.toArray());
        }
        const n=base+j*2;
        if(j<10)indices.push(n,n+2,n+1,n+1,n+2,n+3);
      }
    }
    const band=new T.BufferGeometry();band.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    band.setIndex(indices);band.computeVertexNormals();
    g.tube(boom,[a.toArray(),b.toArray()],.012,m.steel,'Основа полосы над верхним поясом',8);
    const surf=ribMaterial.clone();surf.side=T.DoubleSide;
    g.mesh(boom,band,surf,'Ребристый наружный элемент над поясом стрелы');
    for(const p of [a,b]) {
      const clip=g.mesh(boom,new T.BoxGeometry(.040,.052,.045),m.steel,'Опора ребристого элемента');
      clip.position.copy(p); clip.position.y-=.021;
    }
  }
  g.tube(boom,[[-1.29,.306,.090],[-1.38,.338,.103],[-1.44,.45,.089],
    [-1.50,.485,.063],[-1.548,.443,.040],[-1.548,.361,.032]],.008,m.dark,'Петля кабеля у оголовка стрелы');
  const camera = sections['Верхний цилиндрический корпус камеры'];
  g.tube(camera,[[-.19,.008,.088],[-.22,-.077,.15],[-.13,-.14,.164],
    [.008,-.15,.161],[.079,-.121,.122],[.088,-.079,.077]],.006,m.dark,'Наружная петля у корпуса камеры');
  for(const side of [-1,1]) {
    const cap=g.mesh(camera,new T.CylinderGeometry(.047,.046,.014,32),m.steel,'Круглая крышка оси корпуса камеры');
    cap.rotation.x=Math.PI/2;cap.position.set(-.117,-.020,side*.132);
  }
  const grab = mechanisms.grab;
  const barrel = grab.getObjectByName('Корпус подвеса');
  const neck = grab.getObjectByName('Шейка подвеса');
  // The collar-to-traverse interval is 0.7–0.8 of the visible frame height
  // on M02 and figure 6. Retain the photographed jaw and traverse stations.
  const collar=grab.getObjectByName('Верхний пояс подвеса');
  const rise=.026;
  collar.position.y+=rise;
  for(const part of [neck,...grab.children.filter(o=>o.name==='Наружный стержень подвеса')]){
    const h=part.geometry.parameters.height;
    part.scale.y=(h+rise)/h;part.position.y+=rise/2;
  }
  const barrelHeight=barrel.geometry.parameters.height;
  barrel.scale.y=(barrelHeight-rise)/barrelHeight;barrel.position.y+=rise/2;
  // Two bands and the smaller stepped end can be followed across F6 and M02.
  // Read the scaled shaft ends from this instance so the assembly remains seated.
  for (const [part, radius, fraction] of [[barrel,.084,.25],[barrel,.084,-.32],[neck,.045,-.34]]) {
    const height=part.geometry.parameters.height*part.scale.y;
    const ring=g.mesh(grab,new T.CylinderGeometry(radius,radius,.012,36),m.steel,'Поясок наружного корпуса подвеса');
    ring.position.set(part.position.x,part.position.y+height*fraction,part.position.z);
  }
  for(const side of [-1,1]) {
    const boss=g.mesh(grab,new T.CylinderGeometry(.040,.040,.016,32),m.structure,'Торцевой буртик пальца подвеса');
    boss.rotation.x=Math.PI/2;boss.position.set(0,0,side*.138);
    const inner=g.mesh(grab,new T.CylinderGeometry(.022,.022,.005,24),m.steel,'Торец пальца подвеса');
    inner.rotation.x=Math.PI/2;inner.position.set(0,0,side*.149);
  }

  const cage=sections['Открытая рамка грейфера'];
  for(const strut of cage.children.filter(o=>o.name==='Наклонная стойка рамки')) {
    strut.scale.x*=.76;strut.scale.z*=.76;
  }
  for(const side of [-1,1]) {
    const z=side*.19;
    const cheek=[[-.118,-.588],[-.118,-.558],[-.100,-.539],[.110,-.539],
      [.129,-.554],[.132,-.585],[.103,-.590],[-.089,-.590]];
    g.plate(cage,cheek,.013,z,m.dark,'Плоская накладка поперечины рамки');
    for(const end of [-1,1]) {
      const washer=g.mesh(cage,new T.CylinderGeometry(.026,.026,.008,24),m.structure,'Наружный буртик проушины рамки');
      washer.rotation.x=Math.PI/2;washer.position.set(end*.143,-.575,side*.205);
    }
  }
  const plinth=mechanisms.turntable;
  const cameraFoot=g.mesh(plinth,new T.CylinderGeometry(.107,.112,.060,40),m.dark,'Нижний поворотный стакан верхней камеры');
  cameraFoot.position.set(.103,1.017,0);
  const lip=g.mesh(plinth,new T.CylinderGeometry(.111,.111,.010,40),m.steel,'Кольцевая кромка стакана камеры');
  lip.position.set(.103,1.042,0);
  const tray=g.mesh(plinth,new T.BoxGeometry(.228,.023,.20),m.steel,'Полка под щеками камеры');
  tray.position.set(.084,1.060,0);

  const equipment=sections['Оборудование на конце у ковша'];
  for(const [x,r,w] of [[.662,.086,.023],[.821,.088,.021],[.896,.087,.013]]) {
    const collar=g.turned(equipment,[[x-w,r-.008],[x-w,r],[x,r],[x,r-.009]],m.steel,'Наружный поясок низкого цилиндра');
    collar.position.set(0,.931,-.45);
  }
  for(const side of [-1,1]) {
    const z=side*.238;
    const back=g.turned(equipment,[[.840,.036],[.845,.059],[.859,.090],[.875,.109],[.882,.115]],
      m.steel,'Ступенчатая тыльная часть круглого прибора');
    const disc=equipment.children.find(o=>o.name==='Обод переднего элемента' && Math.sign(o.position.z)===side);
    back.position.set(0,disc.position.y,z);
  }
  const scoop=mechanisms.scoop;
  for(const side of [-1,1]) {
    const z=side*.745;
    g.tube(scoop,[[-.091,.228,z],[.117,.206,z],[.364,.055,z],[.535,-.230,z]],.011,m.structure,'Отбортованная верхняя кромка щеки',24);
    for(const [x0,x1] of [[-.065,.062],[.090,.242],[.273,.431]]) {
      const strip=g.mesh(scoop,new T.BoxGeometry(x1-x0,.016,.018),m.structure,'Светлый участок нижней окантовки ковша');
      strip.position.set((x0+x1)/2,-.228,z+side*.009);
    }
    const bush=g.mesh(scoop,new T.CylinderGeometry(.050,.050,.023,28),m.dark,'Внешний буртик бокового пальца ковша');
    bush.rotation.x=Math.PI/2;bush.position.set(0,0,side*.794);
  }

  // The light front actuator occupies only the last part of the carrier in
  // both photographs. Move the actual endpoints of the animated telescoping link.
  const shortLength=.178;
  for(const [i,link] of mechanisms.tiltLinks.entries()){
    const side=i===0?-1:1, z=side*.765;
    link.anchor.set(1.059,-.198,z);link.eye.set(-.021,-.091,z);
    link.sleeve.scale.set(1.63,shortLength/link.sleeve.geometry.parameters.height,1.63);
    link.sleeve.material=m.structure;
    link.sleeve.name='Короткая светлая гильза наклона ковша';
    const oldRear=mechanisms.loader.children.find(o=>o.name==='Палец начала тяги' && Math.sign(o.position.z)===side);
    oldRear.position.copy(link.anchor);
    const oldFront=scoop.children.find(o=>o.name==='Палец наклона' && Math.sign(o.position.z)===side);
    oldFront.position.copy(link.eye);
    const oldShoulder=scoop.children.find(o=>o.name==='Плечо наклона ковша' && Math.sign(o.position.z)===side);
    const oldUpper=mechanisms.loader.children.find(o=>o.name==='Верхняя проушина тяги' && Math.sign(o.position.z)===side);
    g.remove(oldShoulder);g.remove(oldUpper);
    g.plate(scoop,[[-.064,.017],[.038,.017],[.024,-.081],[-.006,-.119],[-.042,-.119],[-.059,-.086]],
      .030,z,m.steel,'Нижнее наружное плечо тяги ковша');
    g.plate(mechanisms.loader,[[1.008,-.099],[1.107,-.098],[1.099,-.200],[1.068,-.226],[1.031,-.216]],
      .035,z,m.steel,'Щека опоры короткого привода');
    const rim=g.mesh(link.sleeve,new T.CylinderGeometry(.026,.026,.016,24),m.steel,'Кольцо на торце короткой гильзы');
    rim.position.y=link.sleeve.geometry.parameters.height/2-.012;
  }

  // The bright side sill has a continuous return at its top, separate from
  // the darker inner beam and the cross-members visible below the platform.
  for(const side of [-1,1]) {
    const z=side*.473;
    const wall=body.children.find(o=>o.name==='Продольная стенка платформы'&&Math.sign(o.position.z)===side);
    wall.material=m.steel;
    g.plate(body,[[-.922,.734],[.909,.734],[.908,.675],[.757,.665],[.703,.630],
      [.464,.625],[.403,.659],[.062,.660],[-.045,.616],[-.382,.613],
      [-.450,.653],[-.744,.652],[-.779,.621],[-.900,.625]],.019,z,m.structure,'Наружный лист продольной стенки');
    const lip=g.mesh(body,new T.BoxGeometry(1.862,.018,.036),m.structure,'Отбортовка продольной стенки');
    lip.position.set(-.008,.733,z+side*.014);
    for(const x of [-.59,.18]) {
      const recess=g.mesh(body,new T.CylinderGeometry(.010,.010,.002,20),m.dark,'Тёмное углубление бортового листа');
      recess.rotation.x=Math.PI/2;recess.position.set(x,.695,z+side*.011);
    }
    const rail=sections['Борт '+side];
    g.plate(rail,[[-.81,.503],[.79,.503],[.80,.469],[.677,.457],[.597,.464],
      [-.604,.464],[-.718,.450],[-.809,.470]],.035,-side*.083,m.steel,'Видимая отбортовка несущего профиля');
    for(const x of [-.80,-.12,.72]) {
      g.plate(body,[[x-.05,.51],[x-.048,.617],[x+.038,.652],[x+.055,.611],[x+.05,.51]],
        .016,side*.541,m.steel,'Видимый конец поперечины под настилом');
    }
    for(const x of [-.20,.20]){
      const pad=g.mesh(mast,new T.BoxGeometry(.091,.018,.082),m.structure,'Опорная накладка наружного пояса стойки');
      pad.position.set(x,.092,side*.201);
    }
  }
  const baseRim=g.mesh(plinth,new T.CylinderGeometry(.292,.292,.022,64),m.structure,'Наружный фланец поворотного основания');
  baseRim.position.y=-.022;
  const baseNeck=g.mesh(plinth,new T.CylinderGeometry(.258,.268,.024,56),m.dark,'Уступ под монтажной плитой стойки');
  baseNeck.position.y=.045;
  for(const side of [-1,1]){
    for(const [x,y,z] of [[-.36,.082,.204],[-.729,.166,.171],[-1.10,.253,.139]]){
      const size=.064;
      g.plate(boom,[[x-size,y+.005],[x+.037,y-.018],[x+.014,y-.061],[x-.03,y-.063]],
        .011,side*z,m.structure,'Накладка в узле поперечной связи стрелы');
    }
    g.plate(boom,[[-1.505,.331],[-1.477,.353],[-1.391,.332],[-1.372,.294],[-1.467,.243],[-1.504,.256]],
      .012,side*.111,m.structure,'Щека оголовка с округлым носком');
  }

  for(const link of cage.children.filter(o=>['Верхнее звено, схема C','Нижнее звено, схема C'].includes(o.name))) {
    const {width:w,depth}=link.geometry.parameters;
    const outline=[[-.62*w,-.49],[-.50*w,-.51],[.48*w,-.51],[.66*w,-.48],
      [.48*w,-.40],[.37*w,.37],[.61*w,.46],[.52*w,.51],[-.50*w,.51],[-.64*w,.46],[-.40*w,.35],[-.37*w,-.37]];
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));shape.closePath();
    link.geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});link.geometry.translate(0,0,-depth/2);
    link.material=m.steel;
  }
  for(const elbow of cage.children.filter(o=>o.name==='Промежуточная проушина')) {
    const side=Math.sign(elbow.position.z);
    const cap=g.mesh(elbow,new T.CylinderGeometry(.014,.014,.006,20),m.structure,'Светлый торец промежуточного пальца');
    cap.position.y=side*.017;
  }
  // P03 shows the interior of the bucket. A continuous fold runs across the
  // back and a thin bright wear strip runs along the leading edge.
  const wear=scoop.getObjectByName('Режущая кромка');
  g.remove(wear);
  const blade=g.plate(scoop,[[.492,-.256],[.519,-.253],[.557,-.261],[.565,-.268],
    [.551,-.276],[.492,-.276]],1.50,0,m.structure,'Режущая кромка');
  blade.userData.geometry='Наружная фаска по рис. 6 и уличному виду СКТБ';
  for(const [x,y,r] of [[-.086,-.236,.015],[-.093,.218,.010]]) {
    const fold=g.mesh(scoop,new T.CylinderGeometry(r,r,1.465,20),m.steel,'Поперечный сгиб листа ковша');
    fold.rotation.x=Math.PI/2;fold.position.set(x,y,0);
  }
  for(const side of [-1,1]){
    g.plate(equipment,[[.803,.809],[.856,.809],[.897,.870],[.883,.896],[.853,.882]],.024,
      side*.238,m.steel,'Щека опоры круглого переднего прибора');
  }
  for(const x of [.672,.823]){
    const cradle=g.mesh(equipment,new T.TorusGeometry(.086,.007,8,36,Math.PI),m.steel,'Дуговое седло низкого цилиндра');
    cradle.rotation.set(Math.PI,Math.PI/2,0);cradle.position.set(x,.931,-.45);
  }

  // The major span of the opening is independent of disk foreshortening.
  // Enlarge about the trunnion and keep the mounting physically connected.
  const opticalPivot=new T.Vector3(-.117,-.020,0),housingScale=1.35;
  for(const child of camera.children){
    if(child.name.includes('Щека')||child.name.includes('щека'))continue;
    child.position.sub(opticalPivot).multiplyScalar(housingScale).add(opticalPivot);
    child.scale.multiplyScalar(housingScale);
  }
  for(const cheek of camera.children.filter(o=>o.name.includes('Щека')||o.name.includes('щека'))){
    cheek.updateMatrix();const inv=cheek.matrix.clone().invert(),a=cheek.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      pt.fromBufferAttribute(a,i).applyMatrix4(cheek.matrix);
      const t=T.MathUtils.clamp((pt.y+.14)/.12,0,1);pt.z*=1+.35*t;
      pt.applyMatrix4(inv);a.setXYZ(i,pt.x,pt.y,pt.z);
    }
    cheek.geometry.computeVertexNormals();cheek.geometry.computeBoundingSphere();cheek.geometry.computeBoundingBox();
  }
  camera.position.y+=.115;
  cameraFoot.scale.y=(.060+.115)/.060;cameraFoot.position.y+=.115/2;
  lip.position.y+=.115;tray.position.y+=.115;
  const post=plinth.getObjectByName('Опора верхней камеры');
  post.scale.y*=1+.115/post.geometry.parameters.height;post.position.y+=.115/2;

  const ramAxes=[];
  for(const side of [-1,1]) {
    const z=side*.625;
    const anchor=new T.Vector3(-.505,.487,z);
    const eye=new T.Vector3(.060,.033,z);
    const axis=new T.Group();
    axis.name='Подъёмный привод на раме';
    body.add(axis);
    g.plate(body,[[-.565,.646],[-.465,.646],[-.461,.501],[-.492,.456],[-.535,.466]],.032,z-side*.041,m.steel,'Опора корпуса подъёмного привода');
    const tail=g.mesh(axis,new T.BoxGeometry(.111,.088,.090),m.structure,'Задняя крышка подъёмного привода');
    tail.position.x=.046;
    g.turned(axis,[[.085,.041],[.103,.052],[.258,.052],[.267,.046],[.293,.046],[.299,.022]],m.structure,'Корпус подъёмного привода');
    g.turned(axis,[[.247,.052],[.250,.056],[.267,.056],[.270,.047]],m.steel,'Поясок корпуса подъёмного привода');
    const rod=g.mesh(axis,new T.CylinderGeometry(.016,.016,1,20),m.structure,'Выступающая часть штока подъёма');
    rod.rotation.z=-Math.PI/2;
    const ear=g.mesh(mechanisms.loader,new T.CylinderGeometry(.036,.036,.048,24),m.steel,'Проушина привода на рычаге');
    ear.position.copy(eye);ear.rotation.x=Math.PI/2;
    g.plate(mechanisms.loader,[[.012,-.039],[.028,.051],[.064,.070],[.096,.037],[.113,-.031]],.038,z,m.dark,'Связь проушины с подъёмным рычагом');
    ramAxes.push({axis,anchor,eye,rod});
  }
  const originalPose=model.setPose;
  const axisX=new T.Vector3(1,0,0);
  model.setPose=(pose={})=>{
    const state=originalPose(pose);
    for(const {axis,anchor,eye,rod} of ramAxes) {
      const target=body.worldToLocal(mechanisms.loader.localToWorld(eye.clone()));
      const delta=target.sub(anchor),span=delta.length();
      axis.position.copy(anchor);axis.quaternion.setFromUnitVectors(axisX,delta.normalize());
      rod.position.x=(.285+span)/2;rod.scale.y=span-.285;
    }
    model.root.updateMatrixWorld(true);
    return state;
  };
  model.setPose();
  model.root.name='Мобот-Ч-ХВ 1986 / v17-lab';
  Object.assign(model.root.userData,{version:'1986-v17-workshop-lab',geometryFrom:'v16-lab',physicalScaleKnown:false,
    evidence:'Batanov & Lositsky fig. 3, Ovchinnikov et al. figs. 6 and 9; Machulsky ed. 1999, fig. 1.5 and p. 303. External relief and hidden pivots are approximate.'});
  model.root.updateMatrixWorld(true);
  return model;
}
