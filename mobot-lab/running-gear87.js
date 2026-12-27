// СКТБ ПР, снимки 2 и 4. Батанов и Лосицкий, «Чернобыльская крыша», рис. 6.
// Геометрия в координатах звена. Сменные крышки и окраска зависят от вида.
export function refineChassis87(T, model, tools) {
  const {box,round,mesh,pipe,sheet,color,steel,bright,deep,cord,light}=tools;
  const {parts:{body,tracks,cable}, mechanisms:{bucketLift:lift,scoopShell:pan}}=model;
  const sides=[-1,1];
  const grey=color('Окраска борта под настилом',0x939694,.14,.53);
  const lid=color('Защитный кожух на корме',0xb7bbb9,.22,.52);
  const bead=color('Завальцовка борта ковша',0x44484a,.2,.48);
  const endPaint=color('Торец кормовой дуги',0x33393b,.2,.6);
  const hubRings=[],winterParts=[],shippingParts=[];

  // Rounded lower corners of the service panel between the tracks.
  const rear=body.getObjectByName('Поперечная кормовая панель');
  const outline=new T.Shape();
  outline.moveTo(-.417,.675);
  outline.lineTo(-.417,.385);
  outline.quadraticCurveTo(-.417,.295,-.318,.295);
  outline.lineTo(.318,.295);
  outline.quadraticCurveTo(.417,.295,.417,.385);
  outline.lineTo(.417,.675);
  outline.closePath();
  rear.geometry=new T.ExtrudeGeometry(outline,{depth:.021,bevelSize:.004,bevelThickness:.003,bevelSegments:2});
  rear.rotation.y=Math.PI/2;
  rear.position.set(.826,0,0);
  rear.material=lid;
  const boss=body.getObjectByName('Круглая вставка в кормовой панели');
  boss.position.set(.008,.492,-.018);
  boss.material=deep;
  round(body,'Заглушка на кормовом листе',.874,.492,-.018,.017,.007,steel,24,'x');
  box(body,'Верхний загиб кормового листа',.853,.673,0,.026,.026,.873,bright);
  for(const s of sides){
    box(body,'Усиление кормового листа',.852,.515,.382*s,.009,.247,.013,grey);
    round(body,'Винт кормового листа',.859,.631,.382*s,.008,.008,steel,6,'x');
  }
  // The side and crown differ in tone on the print. Preserve the arched
  // surface and its existing UVs. ExtrudeGeometry group 0 contains both ends.
  const shell=body.children.find(o=>o.name.startsWith('Кожух с плоской'));
  // The study viewer expects one material per mesh. Both meshes share
  // the source vertices and use disjoint ranges of the original extrusion.
  const [capRange,wallRange]=shell.geometry.groups;
  if(capRange&&wallRange){
    const faces=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(shell.geometry.attributes))faces.setAttribute(name,attr);
    if(shell.geometry.index)faces.setIndex(shell.geometry.index);
    faces.setDrawRange(capRange.start,capRange.count);
    shell.geometry.setDrawRange(wallRange.start,wallRange.count);
    mesh(shell,'Щёки кормового кожуха',faces,endPaint);
  }

  // The stand close-up shows the chamfered foundation, with exposed fixings
  // on the perimeter. The offset of the turning ring stays unchanged.
  const seat=sheet(body,'Плита основания погона',
    [[-.04,-.48],[-.385,-.48],[-.477,-.368],[-.477,.368],[-.385,.48],[-.04,.48],[.011,.392],[.011,-.392]],
    0,.012,grey);
  seat.rotation.x=-Math.PI/2;
  seat.position.y=.711;
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.011,.011,.01,6),steel,12);
  bolts.name='Крепёж основания погона';
  let i=0;
  for(const s of sides){
    for(const [x,z] of [[-.065,.426],[-.2,.426],[-.349,.426],[-.428,.317],[-.428,.184],[-.428,.06]]){
      bolts.setMatrixAt(i++,new T.Matrix4().makeTranslation(x,.722,s*z));
    }
  }
  body.add(bolts);
  // Low cable exit and strain relief on the left corner.
  const tail=cable.getObjectByName('Свободная наружная ветвь кабеля');
  if(tail){
    const path=[[.903,.708,-.491],[.998,.655,-.504],[1.095,.544,-.522],
      [1.207,.413,-.541],[1.355,.285,-.564],[1.529,.196,-.6],[1.71,.155,-.67],[1.85,.151,-.717]];
    tail.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),48,.009,9);
  }
  pipe(body,'Скоба кормового ввода',[[.859,.706,-.539],[.854,.779,-.539],
    [.827,.811,-.528],[.767,.838,-.511],[.723,.841,-.5]],.013,light);
  round(body,'Втулка кабельного ввода',.882,.71,-.491,.025,.054,steel,20,'x');

  // The plate above the rollers contains openings on the snow photograph.
  // Leave the pivots and the rotating groups independent of the side sheets.
  for(const track of tracks.children){
    const s=Math.sign(track.position.z);
    const tread=track.children.find(o=>o.name.startsWith('Отдельные траки'));
    const rods=track.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry');
    if(rods){
      rods.geometry=rods.geometry.clone().scale(1.09,1.35,1);
      rods.material=steel;
    }
    const pins=track.getObjectByName('Торцы пальцев на кромке траков');
    if(pins)pins.material=bright;
    if(tread){
      // A paired edge on each shoe follows the very same instance matrices.
      const rail=new T.BoxGeometry(.044,.014,.026).translate(0,.001,s*.128);
      const shoes=new T.InstancedMesh(rail,grey,tread.count);
      shoes.instanceMatrix=tread.instanceMatrix;
      shoes.name='Боковые накладки звеньев';
      shoes.frustumCulled=false;
      track.add(shoes);
    }
    for(const o of track.children){
      if(o.name==='Вращающийся фланец опорного катка'){
        const rim=o.getObjectByName('Отгиб крышки катка');
        hubRings.push({rim,index:hubRings.length%7});
        rim.geometry=new T.TorusGeometry(.051,.006,6,36);
        rim.position.z=s*.019;
        round(o,'Бурт гнезда ступицы',0,0,s*.016,.055,.005,deep,32);
      }
      if(o.name==='Нижний пояс рамы')shippingParts.push(o);
      if(o.name==='Пояс подвески')o.material=deep;
    }
    const inner=sheet(track,'Зимняя боковая связь',
      [[-.548,.351],[-.367,.345],[-.17,.302],[.315,.313],[.503,.355],
       [.612,.338],[.61,.305],[.311,.272],[-.411,.266],[-.556,.292]],s*.008,.026,deep);
    winterParts.push(inner);
    const rearWheel=track.getObjectByName('Наружная крышка заднего приводного колеса');
    const lip=mesh(rearWheel,'Закатка светлого обода',new T.TorusGeometry(.103,.009,8,42),grey,0,0,s*.022);
    winterParts.push(lip);

    const mount=body.children.find(o=>o.name==='Кожух бортового привода подъёма'&&s*o.position.z>0);
    // Box and short ferrule visible directly above the lower rail, print 2.
    box(mount,'Крышка клеммной коробки',.127,.024,s*.048,.103,.057,.014,light);
    box(mount,'Буртик клеммной коробки',.127,.024,s*.057,.091,.045,.009,bright);
    round(mount,'Переходник у штока',.202,0,0,.026,.047,steel,24,'x');
    pipe(mount,'Ввод к коробке под настилом',[[.065,-.032,s*.062],[.081,.002,s*.087],
      [.148,.046,s*.092],[.244,.055,s*.063],[.282,.028,s*.026]],.006,cord);
  }
  // Do not move the carrier shaft. The small circular detail on the side
  // sheet is above the shaft, visible separately on the dispatch photo.
  for(const s of sides){
    const z=s*.786;
    sheet(pan,'Тонкий шов боковины ковша',
      [[.051,.218],[-.23,.168],[-.407,.002],[-.229,.16],[.051,.211]],z,.003,bead,.0005);
    sheet(pan,'Нижний отгиб щеки',
      [[-.075,-.092],[-.383,-.046],[-.384,-.041],[-.071,-.084]],z,.004,bead,.0006);
    round(pan,'Втулка на наружной щеке',-.035,.055,s*.79,.025,.021,bright,28);
    round(pan,'Расточка втулки',-.035,.055,s*.802,.016,.005,steel,24);
    round(pan,'Тёмный торец втулки',-.035,.055,s*.806,.011,.004,deep,24);
    const holes=[[-.205,.162],[-.23,.156],[-.079,.091],[-.105,.024],
      [-.263,-.05],[-.298,-.046],[-.315,-.043],[-.344,-.039]];
    // The surface contact checker reads raw triangles on the moving scoop.
    // Batch the heads into a local triangle mesh, preserving every offset.
    const pin=new T.CylinderGeometry(.005,.005,.009,8).rotateX(Math.PI/2).toNonIndexed();
    const xyz=pin.attributes.position,vertices=[];
    for(const [x,y] of holes)for(let j=0;j<xyz.count;j++)
      vertices.push(x+xyz.getX(j),y+xyz.getY(j),s*.78+xyz.getZ(j));
    const heads=new T.BufferGeometry();
    heads.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    heads.computeVertexNormals();
    mesh(pan,'Крепёж щеки у ребра и кромки',heads,steel);
    const drive=lift.children.find(o=>o.isGroup&&s*o.position.z>0&&
      ['Наружный корпус привода наклона ковша','Короткий привод наклона у щеки'].includes(o.name));
    for(const x of [.072,.188])round(drive,'Кольцо корпуса наклона',x,0,0,.049,.008,bright,32,'x');
    box(drive,'Выступ крышки наклона',.046,-s*.057,-s*.03,.077,.068,.052,light);
  }
  // Narrow seams follow the finish of the folded panel.
  const edges=pan.children.filter(o=>o.name==='Фальц ковша');
  for(const edge of edges)edge.material=bead;
  const pivots=lift.children.filter(o=>o.name==='Светлая отметка вокруг пальца рычага');
  for(const pivot of pivots){
    pivot.material=light;
    pivot.position.z=Math.sign(pivot.position.z)*.89;
  }

  return key=>{
    const pale=key==='dispatch'||key==='p14';
    const winter=key==='snow'||key==='hero'||key==='a1';
    for(const part of winterParts)part.visible=winter;
    for(const part of shippingParts)part.visible=!winter;
    for(const {rim,index} of hubRings)rim.material=winter&&index!==1&&index!==4?bright:deep;

    bead.color.setHex(pale?0xb5b7b2:0x55595a);
    endPaint.color.setHex(pale?0x8e9392:0x282b30);
    grey.color.setHex(pale?0x56595b:0x959b9a);
  };
}
