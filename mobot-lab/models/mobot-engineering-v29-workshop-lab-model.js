import {makeMobotV28Lab} from './mobot-engineering-v28-docking-lab-model.js';
import {exterior, hoodMark} from './archive-exterior.js';

function rebuildWheels(T, model, tools, m) {
  const {lowerWheels,terminalWheels} = model.mechanisms.sourceProfile();
  const frontCovers=[];
  for (const side of model.parts.tracks.children.filter(g=>g.isGroup)) {
    const sign=Math.sign(side.position.z);
    const hubs=side.children.filter(o=>o.name==='Вращающийся фланец опорного катка');
    for (const [i, hub] of hubs.entries()) {
      const wheel=lowerWheels[i];
      const disk=side.children.find(o=>o.isMesh && o.geometry.type==='CylinderGeometry' &&
        Math.abs(o.position.x-wheel.x)<1e-6 && Math.abs(o.position.z-sign*.055)<1e-6);
      disk.material=m.dark;
      const c=side.children.find(o=>o.isMesh && o.geometry.type==='CylinderGeometry' &&
        Math.abs(o.position.x-wheel.x)<1e-6 && Math.abs(o.position.z-sign*.090)<1e-6);
      c.scale.set(.75,.44,.75);c.position.z=sign*.092;
      // The light centre on S04 is roughly half the face diameter. T01/T02
      // resolve a shoulder separating the dished centre from the dark annulus.
      const cap=tools.turned(hub,[[0,.001],[0,wheel.r*.47],[.003,wheel.r*.495],
        [.007,wheel.r*.46],[.011,wheel.r*.34],[.013,.001]],m.light,'Выпуклая крышка опорного катка');
      cap.rotation.set(sign*Math.PI/2,0,0);cap.position.z=sign*.003;
      // In workshop views the face behind the centre has a perforated annulus.
      // The SKTB pre-dispatch view shows a comparatively plain dark face.
      const ringFace=new T.Shape();ringFace.absarc(0,0,wheel.r*.88,0,Math.PI*2,false);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6,opening=new T.Path();
        opening.absarc(wheel.r*.70*Math.cos(a),wheel.r*.70*Math.sin(a),wheel.r*.112,0,Math.PI*2,true);
        ringFace.holes.push(opening);
      }
      const annulus=tools.mesh(hub,new T.ExtrudeGeometry(ringFace,{depth:.0025,bevelEnabled:false,curveSegments:10}),m.dull,'Перфорированное кольцо стендового катка');
      annulus.scale.z=sign;annulus.position.z=sign*.002;
      const screws=hub.children.filter(o=>o.isInstancedMesh);
      for(const batch of screws){
        // Keep the flange animation but seat its marks on the face. The fixing
        // details in the outdoor picture cannot be identified as bolt heads.
        const mat=new T.Matrix4(),v=new T.Vector3();
        for(let j=0;j<batch.count;j++){
          batch.getMatrixAt(j,mat);v.setFromMatrixPosition(mat);v.multiplyScalar(.72);
          v.z=sign*.014;mat.scale(new T.Vector3(.55,.28,.55));mat.setPosition(v);batch.setMatrixAt(j,mat);
        }
        batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();batch.computeBoundingBox();
      }
      frontCovers.push({annulus});

    }
    const carriers=side.children.filter(o=>o.geometry?.type==='CylinderGeometry' &&
      Math.abs(o.position.z+sign*.085)<.00001 && o.geometry.parameters.radiusTop===.025);
    // The lower wheels are carried from above and inboard. Their exposed
    // spindle ends repeat. The internal rocker arrangement remains ungraded.
    for(const o of carriers)tools.remove(o);
    for(let i=0;i<lowerWheels.length;i++){
      const {x,y,r}=lowerWheels[i];
      const z=-sign*.073;
      const dx=i%2===0?.045:-.045;
      tools.plate(side,[[x-.020,y-.009],[x+.020,y-.012],[x+dx+.030,y+r+.044],
        [x+dx+.018,y+r+.085],[x+dx-.017,y+r+.085],[x+dx-.024,y+r+.040]],.027,z,m.frame,'Видимая опора шпинделя катка');
      const boss=tools.mesh(side,new T.CylinderGeometry(.026,.031,.040,24),m.dull,'Уступ полуоси за катком');
      boss.rotation.x=Math.PI/2;boss.position.set(x+dx,y+r+.053,z+sign*.013);
    }
    const front = terminalWheels.find(w=>w.x<0), rear=terminalWheels.find(w=>w.x>0);
    for(const [w,isFront] of [[front,true],[rear,false]]) {
      const old=side.children.filter(o=>o.isMesh && o.geometry.type==='CylinderGeometry' &&
        Math.abs(o.position.x-w.x)<1e-6 && [.071,.094].some(z=>Math.abs(o.position.z-sign*z)<1e-6));
      old.forEach(tools.remove);
      const rotor = new T.Group();
      rotor.name=isFront?'Наружный диск переднего направляющего колеса':'Наружная крышка заднего приводного колеса';
      rotor.position.set(w.x,w.y,sign*.074);side.add(rotor);
      const a=w.r;
      const outline=new T.Shape();
      outline.absarc(0,0,a*.89,0,Math.PI*2,false);
      if(isFront) {
        for(let k=0;k<6;k++) {
          const theta=k*Math.PI/3, hole=new T.Path();
          hole.absarc(a*.58*Math.cos(theta),a*.58*Math.sin(theta),a*.177,0,2*Math.PI,true);
          outline.holes.push(hole);
        }
      }
      const disk=tools.mesh(rotor,new T.ExtrudeGeometry(outline,{depth:.012,bevelEnabled:false,curveSegments:18}),
        isFront?m.light:m.dull,isFront?'Шесть тёмных окон переднего диска':'Сплошной торец задней крышки');
      disk.scale.z=sign;
      const rim=tools.mesh(rotor,new T.TorusGeometry(a*.89,a*.045,8,48),m.light,'Закраина крайнего колеса');
      rim.position.z=sign*.012;
      if(isFront) {
        const cap=tools.mesh(rotor,new T.CylinderGeometry(a*.33,a*.35,.016,32),m.light,'Буртик оси переднего колеса');
        cap.rotation.x=Math.PI/2;cap.position.z=sign*.020;
        const closed=tools.mesh(rotor,new T.CylinderGeometry(a*.89,a*.89,.009,36),m.dark,'Гладкий диск переднего колеса');
        closed.rotation.x=Math.PI/2;closed.position.z=sign*.025;
        const centre=tools.mesh(rotor,new T.CylinderGeometry(a*.33,a*.33,.006,32),m.light,'Светлый центр закрытого диска');
        centre.rotation.x=Math.PI/2;centre.position.z=sign*.032;
        frontCovers.push({closed,centre,disk,cap});
      } else {
        for(let k=0;k<6;k++) {
          const theta=k*Math.PI/3 + .22;
          const bump=tools.mesh(rotor,new T.CylinderGeometry(a*.052,a*.052,.006,12),m.light,'Периферийная отметка задней крышки');
          bump.rotation.x=Math.PI/2;bump.position.set(a*.75*Math.cos(theta),a*.75*Math.sin(theta),sign*.015);
        }
      }
    }
  }
  return frontCovers;
}

function updateBucket(T, model, tools, m) {
  const {scoopShell,breakerLoader} = model.mechanisms;
  // T02, frontal oblique view: two narrow longitudinal folds divide the back
  // into three panels. Each strip lies on the actual inside of the folded pan.
  const pan=[[-.55,-.181],[-.48,-.161],[-.108,-.113],[-.002,-.027],[.058,.222]];
  for(const z of [-.29,.29]) {
    for(let i=1;i<pan.length;i++) {
      const [x0,y0]=pan[i-1],[x1,y1]=pan[i];
      const rail=tools.mesh(scoopShell,new T.BoxGeometry(Math.hypot(x1-x0,y1-y0)+.002,.013,.018),
        m.dull,'Продольная полоса по внутреннему сгибу ковша');
      rail.position.set((x0+x1)/2,(y0+y1)/2,z);rail.rotation.z=Math.atan2(y1-y0,x1-x0);
    }
  }
  for(const side of [-1,1]) {
    const z=side*.779;
    tools.plate(scoopShell,[[-.145,-.143],[-.114,-.068],[-.073,.022],[-.026,.061],
      [.026,.057],[.049,.011],[.041,-.052],[-.066,-.166]],.022,z,m.frame,'Наружная накладка вокруг пальца ковша');
    const boss=tools.mesh(scoopShell,new T.CylinderGeometry(.052,.052,.025,32),m.dull,'Круглый торец цапфы ковша');
    boss.rotation.x=Math.PI/2;boss.position.set(0,0,z+side*.019);
  }

  // The inside of the pan is clear across its width in T02 and S04. Retain
  // the existing pivot but terminate its visible metal at two external bosses.
  const shaft=scoopShell.children.find(o=>o.geometry?.type==='CylinderGeometry' && o.geometry.parameters.height===1.72);
  tools.remove(shaft);
  for(const sign of [-1,1]){
    const stub=tools.mesh(scoopShell,new T.CylinderGeometry(.046,.046,.128,32),m.dull,'Наружный конец оси ковша');
    stub.rotation.x=Math.PI/2;stub.position.set(0,0,sign*.804);
    const z=sign*.767;
    tools.plate(scoopShell,[[-.594,-.181],[-.350,.126],[.024,.226],[.068,.228],
      [.063,.207],[-.345,.110],[-.582,-.190]],.013,z,m.dull,'Узкая окантовка верхнего края щеки');
    tools.plate(scoopShell,[[.028,-.161],[.023,-.219],[.009,-.240],[-.017,-.253],
      [-.059,-.260],[-.107,-.254],[-.109,-.268],[-.063,-.277],[-.029,-.273],
      [-.004,-.263],[.016,-.246],[.034,-.214],[.042,-.166]],.012,z,m.dull,'Наружная полоса по закруглению пятки');
  }
  const frontWear=tools.plate(scoopShell,[[-.647,-.218],[-.640,-.207],[-.598,-.200],[-.598,-.213]],
    1.556,0,m.light,'Светлая фаска вдоль режущей кромки');
  frontWear.userData.geometry='Наружная полоса по стендовому виду. Поперечное сечение условно.';
  for(const o of [...breakerLoader.children]) tools.remove(o);
  breakerLoader.name='Молоток на наружной щеке погрузчика';
  // T01 is a separate exposure of the dated 1987 vehicle, also identifying
  // which side is shown. Fig. 1.5 supplies an independent longitudinal section.
  // Local -X points forward. The y-offset keeps the stem along the lower edge.
  breakerLoader.position.set(.03,-.138,.837);
  breakerLoader.rotation.z=.055;
  const sleeve=tools.mesh(breakerLoader,new T.BoxGeometry(.265,.129,.125),m.frame,'Прямоугольное заднее гнездо молотка');
  sleeve.position.x=-.113;
  tools.turned(breakerLoader,[[-.250,.063],[-.277,.073],[-.385,.072],[-.400,.061],
    [-.416,.052],[-.571,.052],[-.585,.045],[-.680,.044],[-.690,.034],[-.705,.034]],m.light,'Ступенчатый цилиндр молотка у ковша');
  for(const [x,r,w] of [[-.265,.074,.013],[-.39,.069,.015],[-.579,.055,.014],[-.688,.040,.012]]) {
    tools.turned(breakerLoader,[[x-w,r*.91],[x-w,r],[x,r],[x,r*.92]],m.dull,'Поперечный поясок молотка');
  }
  tools.turned(breakerLoader,[[-.701,.029],[-.736,.029],[-.746,.013],[-.889,.013],
    [-.931,.008],[-.951,.0005]],m.dull,'Выступающий рабочий стержень молотка');
  tools.plate(breakerLoader,[[-.289,.015],[-.243,.060],[.001,.062],[.036,.032],
    [.036,-.035],[-.006,-.069],[-.242,-.070],[-.284,-.040]],.056,-.056,m.frame,'Наружная щека гнезда молотка');
  const pin=tools.mesh(breakerLoader,new T.CylinderGeometry(.035,.035,.15,28),m.dull,'Местный палец крепления молотка');
  pin.rotation.x=Math.PI/2;pin.position.x=-.022;
  // A legible narrow band wraps the tool at the front of the side plate.
  tools.tube(breakerLoader,[[-.53,.031,-.052],[-.53,.058,-.040],[-.53,.063,.029],
    [-.53,.048,.054],[-.53,-.043,.054],[-.53,-.058,.020]],.006,m.frame,'Удерживающая скоба молотка');
  // T01 gives a noticeably slimmer cross-section than the family diagram.
  // Scale the body around its own axis while leaving the cheek-side anchor fixed.
  for(const item of breakerLoader.children) {
    if(item===pin || item.name==='Наружная щека гнезда молотка')continue;
    item.updateMatrix();
    const local=item.matrix.clone().invert().multiply(new T.Matrix4().makeScale(1,.75,.75)).multiply(item.matrix);
    item.geometry.applyMatrix4(local);
  }

}

function fitLoader(T,model,tools,m) {
  const k=model.mechanisms, fittings=[], springs=[];
  function spring(parent,length,radius,name) {
    // The turns illustrate the visible corrugation. Count, preload and wire
    // diameter cannot be inferred. End hooks are outside the wound section.
    const points=[];
    for(let i=0;i<=120;i++){
      const t=i/120, a=20*Math.PI*t;
      points.push([length*(.08+.84*t),radius*Math.sin(a),radius*Math.cos(a)]);
    }
    const group=new T.Group();group.name=name;group.userData.part='bucket';parent.add(group);
    tools.tube(group,points,.0025,m.dull,'Витая часть пружины',180);
    tools.tube(group,[[0,0,0],[.03*length,0,-radius*.35],points[0]],.003,m.dull,'Задний конец пружины');
    tools.tube(group,[points.at(-1),[.97*length,0,-radius*.35],[length,0,0]],.003,m.dull,'Передний конец пружины');
    return group;
  }
  for(const [i,sign] of [-1,1].entries()) {
    const z=sign*.835;
    // Image 2 supplies the two visible cylinders' endpoints. Their projections
    // are checked in the snow photograph in a different loader pose.
    const fixed=k.framePins[i], moving=k.liftPins[i];
    fixed.position.set(.377,.509,z);
    moving.position.set(-.308,-.144,z);
    const oldMount=model.parts.body.children.find(o=>o.geometry?.type==='BoxGeometry' &&
      o.position.x===.51 && Math.sign(o.position.z)===sign);
    if(oldMount)tools.remove(oldMount);
    const frameBracket=tools.plate(model.parts.body,[[.307,.662],[.462,.662],[.445,.543],
      [.402,.486],[.358,.481],[.319,.523]],.035,z-sign*.03,m.frame,'Щека нижней опоры корпуса привода');
    frameBracket.userData.part='body';
    const arm=k.bucketLift;
    tools.plate(arm,[[-.227,-.066],[-.271,-.120],[-.276,-.160],[-.319,-.313],
      [-.351,-.345],[-.403,-.333],[-.417,-.292],[-.391,-.207],[-.367,-.133],
      [-.348,-.082]],.044,z,m.frame,'Фигурная проушина бокового рычага');
    const boss=tools.mesh(arm,new T.CylinderGeometry(.062,.062,.025,36),m.dark,'Круглая накладка бокового рычага');
    boss.rotation.x=Math.PI/2;boss.position.set(-.356,-.310,z+sign*.026);
    for(let n=0;n<6;n++) {
      const t=n*Math.PI/3+.21;
      const dot=tools.mesh(arm,new T.CylinderGeometry(.0065,.0065,.004,16),m.light,'Светлая отметка вокруг пальца рычага');
      dot.rotation.x=Math.PI/2;dot.position.set(boss.position.x+.047*Math.cos(t),boss.position.y+.047*Math.sin(t),z+sign*.041);
    }
    const outline=new T.Shape([[-.765,-.186],[-.747,-.100],[-.440,-.085],[-.454,-.193]].map(p=>new T.Vector2(...p)));
    outline.closePath();
    const opening=new T.Path([[-.728,-.160],[-.487,-.166],[-.471,-.108],[-.720,-.121]].map(p=>new T.Vector2(...p)));
    opening.closePath();outline.holes.push(opening);
    const plate=tools.mesh(arm,new T.ExtrudeGeometry(outline,{depth:.014,bevelEnabled:false}),
      m.frame,'Открытая обойма разгрузочной пружины');
    plate.position.z=z+sign*.024-.007;
    const horizontal=spring(arm,.255,.010,'Пружина в обойме рычага');
    horizontal.position.set(-.733,-.135,z+sign*.038);
    const anchor=new T.Vector3(.134,.600,z+sign*.042), eye=new T.Vector3(-.351,-.250,z+sign*.042);
    const diagonal=spring(model.parts.body,.28,.011,'Наклонная разгрузочная пружина');
    for(const [parent,pt] of [[model.parts.body,anchor],[arm,eye]]) {
      const pin=tools.mesh(parent,new T.CylinderGeometry(.015,.015,.045,20),m.dull,'Наружный палец крепления пружины');
      pin.rotation.x=Math.PI/2;pin.position.copy(pt);pin.position.z-=sign*.017;
    }
    springs.push({group:diagonal,anchor,eye});
    const frontAnchor=new T.Vector3(-1.011,-.142,z);
    const frontEye=new T.Vector3(.034,.028,z);
    const frontEar=tools.mesh(k.bucketTilt,new T.CylinderGeometry(.033,.033,.077,24),m.dull,'Палец передней тяги наклона');
    frontEar.rotation.x=Math.PI/2;frontEar.position.copy(frontEye);
    tools.plate(arm,[[-.975,-.104],[-1.047,-.096],[-1.060,-.145],[-1.022,-.179],[-.981,-.168]],
      .046,z,m.frame,'Задняя опора короткого привода ковша');
    for(const front of [false,true]) {
      const base=front?arm:model.parts.body, attachment=front?k.bucketTilt:arm;
      const anchor=front?frontAnchor:fixed.position,eye=front?frontEye:moving.position;
      const housing=new T.Group();housing.name=front?'Короткий привод наклона у щеки':'Кожух бортового привода подъёма';
      base.add(housing);housing.userData.part='bucket';
      const L=front?.150:.185,R=front?.041:.046;
      const cap=tools.mesh(housing,new T.BoxGeometry(L*.35,R*1.95,R*1.9),m.light,'Прямоугольная тыльная крышка привода');
      cap.position.x=L*.17;
      tools.turned(housing,[[.02,R*.80],[.035,R],[L*.82,R],[L*.84,R*1.04],[L*.94,R*1.04],
        [L,R*.81],[L+.015,R*.60]],m.light,'Светлая наружная гильза привода');
      tools.turned(housing,[[L*.83,R],[L*.83,R*1.06],[L*.89,R*1.06],[L*.90,R]],m.dull,'Кольцевая накладка гильзы');
      tools.tube(housing,[[.022,.025,0],[.045,.060,.020],[.12,.068,.025],
        [L,.045,.017],[L+.006,.021,.006]],.006,m.cable,'Наружная петля привода');
      let rod;
      if(front) {
        rod=tools.mesh(housing,new T.CylinderGeometry(.014,.014,1,16),m.dull,'Шток короткого привода наклона');
        rod.rotation.z=-Math.PI/2;
      }
      fittings.push({base,attachment,anchor,eye,housing,rod,L});
    }
  }
  const oldUpdate=k.updateLinkages,oldPose=k.setPose;
  const x=new T.Vector3(1,0,0);
  function update(){
    for(const {base,attachment,anchor,eye,housing,rod,L} of fittings) {
      const delta=base.worldToLocal(attachment.localToWorld(eye.clone())).sub(anchor);
      const length=delta.length();
      housing.position.copy(anchor);housing.quaternion.setFromUnitVectors(x,delta.normalize());
      if(rod){rod.position.x=(L+length)/2;rod.scale.y=length-L;}
    }
    for(const {group,anchor,eye} of springs) {
      const delta=model.parts.body.worldToLocal(k.bucketLift.localToWorld(eye.clone())).sub(anchor);
      group.scale.x=delta.length()/.28;
      group.position.copy(anchor);group.quaternion.setFromUnitVectors(x,delta.normalize());
    }
    model.root.updateMatrixWorld(true);
  }
  k.updateLinkages=()=>{oldUpdate();update()};
  k.setPose=(pose={})=>{const state=oldPose(pose);update();return state};
  k.updateLinkages();
}

export function makeMobotV29Lab(T,quality='mobile') {
  const model=makeMobotV28Lab(T,quality,57*1.78/(1980-238),.0055), {mechanisms:k,parts,materials}=model;
  const m={light:materials['Светлый алюминий'],dull:materials['Механически обработанная сталь'],
    frame:materials['Тёмная конструкционная сталь'],dark:materials['Внутренние поверхности'],
    cable:materials['Кабельная оболочка']};
  const tool=owner=>exterior(T,model.meshes,owner);
  const frontCovers=rebuildWheels(T,model,tool('tracks'),m);
  updateBucket(T,model,tool('bucket'),m);
  fitLoader(T,model,tool('bucket'),m);
  const hull=tool('body');
  const hood=parts.body.getObjectByName('Кожух с плоской вершиной и скруглёнными плечами');
  const z0=hood.position.z, z1=z0+hood.geometry.parameters.options.depth;
  const edge=hood.geometry.parameters.options.bevelThickness;
  for(const [sign,z] of [[-1,z0-edge-.001],[1,z1+edge+.001]]) {
    hoodMark(hull,parts.body,[.49,.750,z],.081,m.light,sign);
  }

  const armTools=tool('arm');
  const boom=k.arm.children.find(o=>o.isGroup && o.getObjectByName('Верхний продольный элемент стрелы'));
  armTools.tube(boom,[[.09,.064,.125],[.07,.154,.126],[-.01,.245,.124],
    [-.10,.232,.124],[-.156,.128,.124],[-.17,.094,.124]],.008,m.cable,'Свободная петля кабеля у пятки стрелы');
  const headTools=tool('gripper');
  headTools.tube(k.gripper,[[.021,.053,.105],[.087,.127,.106],[.07,.215,.099],
    [-.023,.260,.093],[-.115,.21,.091],[-.147,.100,.090],[-.173,.073,.089]],
    .008,m.cable,'Наружная петля у сменной головки');

  // Distinct exterior collars, flat links and two exposed dots on each
  // cheek are present in both the front and oblique workshop photographs.
  const head=k.fingerHead;
  for(const [x,r,w] of [[-.101,.072,.020],[-.182,.070,.012],[-.319,.072,.017],[-.368,.055,.022]]) {
    headTools.turned(head,[[x-w,.048],[x-w,r],[x,r],[x,.048]],m.dull,'Поясок центрального корпуса схвата');
  }
  for(const y of [-.085,.085]){
    for(const z of [-.09,.09]) {
      for(const x of [-.079,-.381]) {
        const collar=headTools.turned(head,[[x-.013,.012],[x-.013,.022],[x+.013,.022],[x+.013,.012]],
          m.dull,'Втулка на конце продольного стержня схвата');
        collar.position.set(0,y,z);
        const ear=headTools.mesh(head,new T.BoxGeometry(.035,.035,.017),m.frame,'Щека поперечной опоры стержня');
        ear.position.set(x,y,z-Math.sign(z)*.018);
      }
    }
    const cross=headTools.mesh(head,new T.CylinderGeometry(.009,.009,.18,20),m.dull,'Торцевая связь рамки стержней');
    cross.rotation.x=Math.PI/2;cross.position.set(-.380,y,0);
  }
  for(const {group,links,end,jawPins,side} of k.fingers) {
    for(const link of links) {
      for(const z of [-.12,.12]) {
        const d=new T.Vector2(end.x,end.y),perp=new T.Vector2(-d.y,d.x).normalize();
        const outline=[[-.014,-.017],[-.018,.012],[.07,.017],[.90,.013],
          [1,.020],[1.045,.009],[1.05,-.012],[.97,-.020],[.87,-.013],[.07,-.012]]
          .map(([along,offset])=>[d.x*along+perp.x*offset,d.y*along+perp.y*offset]);
        headTools.plate(link,outline,.012,z,m.dull,'Плоская накладка подвижного звена схвата');
      }
    }
    for(const pin of jawPins) {
      pin.scale.y=.308/pin.geometry.parameters.height;
      for(const sign of [-1,1]) {
        const cap=headTools.mesh(group,new T.CylinderGeometry(.010,.010,.0035,24),m.dark,'Тёмный торец пальца на светлой губке');
        cap.rotation.x=Math.PI/2;cap.position.set(pin.position.x,pin.position.y,sign*.157);
      }
    }
    const inner=group.children.find(o=>o.geometry?.type==='BoxGeometry');
    if(inner)inner.material=m.dull;
  }
  const breaker=k.breakerArm;
  const tip=breaker.children.find(o=>o.geometry?.type==='CylinderGeometry' && o.position.x===-.84);
  headTools.remove(tip);
  headTools.turned(breaker,[[-.738,.028],[-.758,.030],[-.774,.030],[-.779,.022],[-.803,.021],[-.811,.018]],
    m.dull,'Ступени выхода рабочего стержня');
  // T02 and S11 show a narrow, tapering exposed tip. The transverse section
  // is a reconstruction; preserve the observed axial stations and length.
  const stations=[[-.805,.017,.016],[-.856,.015,.014],[-.913,.010,.007],[-.940,.006,.0015]];
  const points=[],indices=[];
  for(const [x,y,z] of stations)points.push(x,-y,-z,x,y,-z,x,y,z,x,-y,z);
  for(let i=0;i<stations.length-1;i++){
    for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4;
      indices.push(a,a+4,b,b,a+4,b+4);
    }
  }
  indices.push(0,1,2,0,2,3,12,14,13,12,15,14);
  const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute(points,3));
  blade.setIndex(indices);const chisel=blade.toNonIndexed();chisel.computeVertexNormals();
  headTools.mesh(breaker,chisel,m.frame,'Сужающееся рабочее зубило на стреле');

  for(const sign of [-1,1]) {
    headTools.plate(breaker,[[.017,.057],[-.060,.073],[-.155,.054],[-.179,.025],
      [-.170,-.038],[-.099,-.064],[.006,-.047]],.014,sign*.066,m.frame,'Боковая пластина муфты молотка на стреле');
    const boss=headTools.mesh(breaker,new T.CylinderGeometry(.021,.021,.009,20),m.dull,'Наружный палец крепления молотка на стреле');
    boss.rotation.x=Math.PI/2;boss.position.set(-.081,.010,sign*.077);
  }
  for(const [x,r] of [[-.16,.052],[-.322,.052],[-.522,.040]]) {
    headTools.turned(breaker,[[x-.013,r],[x-.012,r+.004],[x,r+.004],[x,r]],m.dull,'Кольцевой переход корпуса молотка на стреле');
  }
  headTools.tube(breaker,[[.006,.049,-.038],[-.068,.115,-.069],[-.152,.129,-.102],
    [-.213,.085,-.110],[-.202,.034,-.077]],.006,m.cable,'Свободная петля на муфте молотка');
  const cameraTools=tool('cameras');
  const hoodLining=m.frame.clone();hoodLining.side=T.DoubleSide;
  for(const housing of k.cameras.children.filter(o=>o.isGroup)) {
    // The light barrel terminates in an angled, open half-hood on T01/T02.
    const coords=[];
    for(let i=0;i<=24;i++) {
      const theta=Math.PI*i/24;
      const y=.083*Math.sin(theta), z=.083*Math.cos(theta);
      coords.push(-.126,y,z,-.139-.065*Math.sin(theta),y,z);
    }
    const geometry=new T.BufferGeometry(),indices=[];
    for(let i=0;i<24;i++) {
      const n=2*i;indices.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    cameraTools.mesh(housing,geometry,hoodLining,'Открытый козырёк наружного корпуса');
    cameraTools.turned(housing,[[-.138,.060],[-.138,.075],[-.130,.081],[-.122,.079],[-.123,.067]],m.dull,'Буртик тёмного торца корпуса');
    cameraTools.tube(housing,[[.079,.050,.051],[.082,.109,.067],[.023,.158,.084],
      [-.046,.137,.085],[-.067,.073,.070]],.006,m.cable,'Петля за хомутом корпуса');
  }

  // Deck panel edges cross almost the whole platform in T01 and T02. Keep
  // the existing dark fasteners physically seated when widening the covers.
  const covers=parts.body.children.filter(o=>o.geometry?.type==='BoxGeometry' &&
    (Math.abs(o.position.y-.760)<.00001 || Math.abs(o.position.y-.796)<.00001));
  for(const [i,panel] of covers.entries()) {
    const p=panel.geometry.parameters;
    const sizes=i===0?[.848,.030,1.246]:[.830,.018,1.224];
    panel.scale.set(sizes[0]/p.width,sizes[1]/p.height,sizes[2]/p.depth);
    panel.position.set(-.413,i===0?.750:.772,0);
    panel.name=i===0?'Передняя панель с поперечной отбортовкой':'Плоская крышка переднего настила';
  }
  const fastener=new T.Matrix4(),oldPosition=new T.Vector3();
  for(const batch of parts.body.children.filter(o=>o.isInstancedMesh)){
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,fastener);oldPosition.setFromMatrixPosition(fastener);
      if(Math.abs(oldPosition.y-.832)>.0001 || Math.abs(Math.abs(oldPosition.z)-.21)>.0001)continue;
      fastener.setPosition(oldPosition.x, .786, Math.sign(oldPosition.z)*.557);
      batch.setMatrixAt(i,fastener);batch.instanceMatrix.needsUpdate=true;
    }
    batch.computeBoundingSphere();batch.computeBoundingBox();
  }

  // Open bearing frame. S04/S06 and T01/T02 show a wide foot, an asymmetric
  // trapezoidal daylight opening, a narrow crown and a circular mark on a cheek.
  const frameTools=tool('turret');
  for(const old of [...parts.turret.children]) {
    if(old.geometry?.type!=='ExtrudeGeometry' || Math.abs(Math.abs(old.position.z+.0125)-.235)>.0001)continue;
    old.geometry.computeBoundingBox();
    if(Math.abs(old.geometry.boundingBox.max.y-1.06)<.03)frameTools.remove(old);
  }
  for(const sign of [-1,1]) {
    const z=sign*.251;
    const profile=new T.Shape([[-.168,.884],[.246,.884],[.207,1.160],[-.132,1.160]].map(([x,y])=>new T.Vector2(x,y)));
    profile.closePath();
    const hole=new T.Path([[-.128,.924],[-.099,1.115],[.117,1.112],[.138,.924]].map(([x,y])=>new T.Vector2(x,y)));
    hole.closePath();profile.holes.push(hole);
    const frame=frameTools.mesh(parts.turret,new T.ExtrudeGeometry(profile,{depth:.014,bevelEnabled:false}),
      m.light,'Трапециевидная щека стойки со сквозным окном');
    frame.position.z=z-.007;
    const mark=frameTools.mesh(parts.turret,new T.CylinderGeometry(.015,.015,.003,24),m.dark,'Круглая отметка на щеке стойки');
    mark.rotation.x=Math.PI/2;mark.position.set(.170,1.075,z+sign*.009);
    const foot=frameTools.mesh(parts.turret,new T.BoxGeometry(.423,.020,.055),m.light,'Отбортованная пята открытой стойки');
    foot.position.set(.039,.889,z);
  }
  // S04 establishes the endpoints in the moving boom's local mid-plane.
  // S06, photographed after the turntable turned around, checks the chord.
  const barrel=new T.Group();
  barrel.name='Длинный наружный цилиндр у пяты стрелы';boom.add(barrel);
  const a=new T.Vector3(.133,-.014,0),b=new T.Vector3(-.373,-.057,0);
  const d=b.clone().sub(a),length=d.length();
  barrel.position.copy(a);barrel.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize());
  armTools.turned(barrel,[[0,.003],[0,.089],[.010,.096],[length-.026,.096],
    [length-.007,.091],[length,.083],[length,.003]],m.light,'Светлая оболочка цилиндра у пяты');
  for(const x of [.018,.294]) {
    const w=x<.1?.025:.049;
    armTools.turned(barrel,[[x,.096],[x,.100],[x+w,.100],[x+w,.096]],m.frame,'Наружный хомут длинного цилиндра');
  }
  // The three visible bays close onto the existing side chords. Both ends of
  // each brace meet a chord; no joint motion is inferred from this lattice.
  const up=new T.Vector3(0,1,0);
  const truss=(parent,aa,bb,width,depth,material,name)=>{
    const a=new T.Vector3(...aa),b=new T.Vector3(...bb),axis=b.clone().sub(a);
    const rail=armTools.mesh(parent,new T.BoxGeometry(width,axis.length(),depth),material,name);
    rail.position.copy(a).lerp(b,.5);rail.quaternion.setFromUnitVectors(up,axis.normalize());
  };
  const upper=x=>.067+.092*x-.027;
  const lower=x=>-.18+(.03-x)*.091/1.2;
  for(const side of [-1,1]){
    const z=side*.118;
    for(const [lo,hi] of [[-.26,-.12],[-.575,-.73],[-.79,-.935]]) {
      truss(boom,[lo,lower(lo),z],[hi,upper(hi),z],.024,.022,m.light,'Диагональная стойка открытой секции стрелы');
    }
    for(const x of [-.26,-.575,-.79]) {
      truss(boom,[x,upper(x),z],[x-.025,lower(x-.025),z],.019,.022,m.dull,'Поперечная стойка боковой секции стрелы');
    }
  }
  for(const x of [-.26,-.575,-.79])
    truss(boom,[x,upper(x),-.118],[x,upper(x),.118],.018,.018,m.dull,'Связь между поясами стрелы');
  // Front section of the fixed platform and external ends of transverse
  // members are visible under the deck in the opposed T01/T02 exposures.
  for(const sign of [-1,1]){
    hull.plate(parts.body,[[-.814,.676],[.752,.676],[.752,.633],[.677,.626],
      [-.618,.628],[-.755,.610],[-.814,.622]],.035,sign*.631,m.dull,'Продольная отбортовка под краем настила');
    for(const x of [-.50,.43]){
      hull.plate(parts.body,[[x-.070,.441],[x-.050,.392],[x+.045,.388],[x+.066,.442],
        [x+.057,.481],[x-.058,.478]],.038,sign*.556,m.frame,'Наружный конец поперечины шасси');
    }
    const ledge=hull.mesh(parts.body,new T.BoxGeometry(.145,.026,.067),m.light,'Бортовая накладка под передним листом');
    ledge.position.set(-.705,.641,sign*.620);
  }
  const backPlate=hull.mesh(parts.body,new T.BoxGeometry(.026,.187,.846),m.light,'Поперечная кормовая панель');
  backPlate.position.set(.832,.594,-.122);
  const backFold=hull.mesh(parts.body,new T.BoxGeometry(.051,.020,.884),m.dull,'Отогнутая кромка кормовой панели');
  backFold.position.set(.836,.692,-.122);
  const plug=hull.turned(parts.body,[[.844,.024],[.844,.040],[.853,.040],[.862,.030],[.863,.011]],m.frame,'Круглая вставка в кормовой панели');
  plug.position.set(0,.583,-.123);
  const cableTools=tool('cable'),wire=parts.cable;
  const outlet=wire.children.find(o=>o.geometry?.type==='CylinderGeometry');
  // S05 and S08 both place the cable at the rear corner under the cover edge.
  const exitZ=-.491;
  outlet.position.set(.834,.708,exitZ);
  const oldCable=wire.children.find(o=>o.geometry?.type==='TubeGeometry');
  cableTools.remove(oldCable);
  const gland=cableTools.turned(wire,[[.838,.037],[.847,.049],[.861,.049],[.868,.033],
    [.897,.031],[.913,.018]],m.frame,'Фланец и втулка кормового вывода');gland.position.set(0,.708,exitZ);
  cableTools.tube(wire,[[.900,.708,exitZ],[.962,.688,-.503],[1.08,.614,-.533],
    [1.24,.434,-.573],[1.44,.249,-.628],[1.67,.154,-.666],[1.85,.150,-.681]],
    .012,m.cable,'Свободная наружная ветвь кабеля');

  // Retain a daylight slot between the rim flanges and the small dark hub,
  // as seen under the pedestal in S04, S06 and the opposite workshop views.
  const disks=parts.turret.children.filter(o=>o.geometry?.type==='CylinderGeometry' && Math.abs(o.position.x-.06)<1e-6);
  for(const o of disks){
    if(Math.abs(o.position.y-.790)<.001){o.scale.set(.91,.22,.91);o.position.y=.788;}
    else if(Math.abs(o.position.y-.853)<.001){o.scale.set(1.05,.64,1.05);o.position.y=.851;}
  }
  const neck=frameTools.mesh(parts.turret,new T.CylinderGeometry(.237,.244,.065,56),m.dark,'Тёмный уступ между фланцами опоры');
  neck.position.set(.06,.821,0);
  for(let i=0;i<16;i++){
    const theta=i*Math.PI/8,x=.06+.293*Math.cos(theta),z=.293*Math.sin(theta);
    const stud=frameTools.mesh(parts.turret,new T.CylinderGeometry(.011,.013,.047,16),m.dull,'Видимая проставка между фланцами опоры');
    stud.position.set(x,.820,z);
  }
  // Distal outboard cylinder and its bands in S04 / S06. The two photographs
  // do not identify its contents or a transmission inside it.
  const post=headTools.turned(k.gripper,[[-.130,.001],[-.130,.029],[-.125,.032],[.141,.032],
    [.163,.029],[.172,.023],[.172,.001]],m.light,'Боковой цилиндр у концевой оси стрелы');
  post.position.y=.152;
  for(const x of [-.064,.079,.123]){
    const band=headTools.turned(k.gripper,[[x-.008,.030],[x-.007,.035],[x+.006,.035],[x+.007,.030]],
      m.dull,'Поясок бокового цилиндра оголовка');
    band.position.y=.152;
  }
  for(const x of [-.049,.084]){
    const tab=headTools.mesh(k.gripper,new T.BoxGeometry(.028,.115,.029),m.frame,'Кронштейн бокового цилиндра оголовка');
    tab.position.set(x,.091,0);
  }
  for(const side of [-1,1]){
    const z=side*.144;
    const cheek=headTools.plate(k.gripper,[[-.070,-.073],[-.022,-.091],[.042,-.066],[.057,-.016],
      [.041,.052],[-.003,.083],[-.046,.058],[-.073,.002]],.012,z,m.dull,'Торцевая пластина концевого шарнира');
    const axle=headTools.mesh(k.gripper,new T.CylinderGeometry(.026,.026,.011,24),m.dark,'Торец концевой оси');
    axle.rotation.x=Math.PI/2;axle.position.z=z+side*.013;
  }
  const receiver=parts.turret.getObjectByName('Стыковочная воронка с опорами');
  const baseTool=k.setWorkTool;
  k.loaderCarriesBucketAndGrab=true;
  k.setWorkTool=mode=>{
    const active=baseTool(mode);
    if(active==='breaker-loader') {k.scoopShell.visible=true;k.fingerHead.visible=true;}
    receiver.visible=active==='gripper';
    for(const cover of frontCovers) {
      if(cover.annulus)cover.annulus.visible=active!=='gripper';
      else {
        cover.closed.visible=cover.centre.visible=active==='gripper';
        cover.disk.visible=cover.cap.visible=active!=='gripper';
      }
    }
    return active;
  };
  const oldInspect=k.inspectPose;
  k.inspectPose=()=>{
    const result=oldInspect();
    if(result.tool!=='breaker-loader')return result;
    const visibleBounds=group=>{
      const b=new T.Box3();
      group.traverseVisible(o=>{if(o.isMesh)b.expandByObject(o,true)});
      return b;
    };
    const working=visibleBounds(k.scoopShell).union(visibleBounds(k.breakerLoader));
    const grab=visibleBounds(k.fingerHead);
    result.clearance=Math.min(working.min.y,grab.min.y)-result.datum;
    result.alerts=[];
    if(result.clearance<-.0001)result.alerts.push('Рабочий орган ниже плоскости опоры');
    if(grab.intersectsBox(working))result.alerts.push('Возможное пересечение схвата с погрузчиком по габаритам');
    if(grab.intersectsBox(visibleBounds(hood)))result.alerts.push('Возможное пересечение схвата и кожуха по габаритам');
    return result;
  };
  k.setWorkTool('gripper');
  model.meshCount=model.meshes.length;
  model.root.name='Мобот-Ч-ХВ-2 / v29-lab';
  Object.assign(model.root.userData,{version:'1987-v29-workshop-lab',geometryFrom:'v28-lab',physicalScaleKnown:false,
    evidence:'SKTB/TASS T01 and T02, SKTB S04 and S11; Machulsky ed. 1999, fig. 1.5 and pp. 18–19, 303.'});
  model.root.userData.loaderDriveRendering='Exterior anchor positions checked in S04/S06. Concealed motion and physical scale unverified.';
  model.root.userData.jawEdgeExperiment={...model.root.userData.jawEdgeExperiment,depthSceneUnits:.0055,
    evidence:'S04 and T01 independently resolve the edge rhythm; physical dimensions unverified.'};
  model.root.userData.workToolEvidence={...model.root.userData.workToolEvidence,loaderMount:'outside bucket cheek, bucket and grapple retained on T01',mountingGeometryVerified:false};
  model.root.updateMatrixWorld(true);
  return model;
}
