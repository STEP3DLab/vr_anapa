// МОБОТ. Reconstructed from the Batanov album, plates 032–034.
// All construction units below are nominal millimetres. Control assignments are illustrative.
export function trainingDose(x, z) {
    // Scenario only. No measurements or claims about a historical event.
    const spot=(a,b,s)=>Math.exp(-((x-a)**2+(z-b)**2)/s);
    return Math.round(4+185*spot(1.46,0,.68)+48*spot(-1.24,.15,.4)+78*spot(0,1.5,.51));
}

export function makeConsole(T,screenMaps=[]) {
  const scene=new T.Scene(),root=new T.Group(),screens=[],controls=[],V=T.Vector3;
  scene.add(root);root.scale.setScalar(.001);root.name='Пост оператора • реконструкция по P032–034';
  root.userData.reference='Пост оператора, фото P032 и P034. Пропорции по проекциям. Тексты и назначения органов управления частично условны.';
  const PI=Math.PI,H=PI/2;
  const mat=(color,roughness=.55,metalness=.05,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const lightMetal=mat(0xc3c3b8,.31,.39),metal=mat(0xa1a39e,.32,.48),steel=mat(0x868a8b,.29,.59),
    wireM=mat(0x19181a,.75,0),bl=mat(0x17181e,.33,.08),ebony=mat(0x111117,.26,.1),panelEdge=mat(0xb9bab8,.42,.27),
    enamel=mat(0xd2cdbf,.49,.09),ivory=mat(0xf8f7ef,.33,.04),warm=mat(0xbfb39c,.62,.11),
    dark=mat(0x25262a,.39,.1),baseM=mat(0x16161b,.62,.12),ash=mat(0x4e5050,.48,.24),whiteWire=mat(0xd8d2c1,.54,.04);
  const add=(o,parent,x,y,z,name)=>{parent.add(o);o.position.set(x,y,z);if(name)o.name=name;return o};
  const group=(p,x=0,y=0,z=0,name)=>add(new T.Group(),p,x,y,z,name);
  const mesh=(p,g,m,x=0,y=0,z=0,name)=>add(new T.Mesh(g,m),p,x,y,z,name);
  const cache=new Map(),cached=(key,fn)=>{if(!cache.has(key))cache.set(key,fn());return cache.get(key)};
  function rounded(w,h,d,r) {
    const a=[w/2,h/2,d/2],b=new T.BoxGeometry(w,h,d,7,7,7),position=b.attributes.position,normal=b.attributes.normal,pt=new V(),dir=new V();
    for(let i=0;i<position.count;i++){
      pt.fromBufferAttribute(position,i);
      for(let j=0;j<3;j++){
        const u=pt.getComponent(j)/a[j],s=Math.sign(u),t=(Math.abs(u)-1/7)*7/6;
        dir.setComponent(j,s*Math.max(0,t));pt.setComponent(j,s*(a[j]-r));
      }
      dir.normalize();pt.addScaledVector(dir,r);
      position.setXYZ(i,pt.x,pt.y,pt.z);normal.setXYZ(i,dir.x,dir.y,dir.z);
    }
    b.clearGroups();return b;
  }
  function box(p,x,y,z,w,h,d,m,r=0,name){
    const g=cached('b'+[w,h,d,r],()=>r?rounded(w,h,d,Math.min(r,w*.498,h*.498,d*.498)):new T.BoxGeometry(w,h,d));
    return mesh(p,g,m,x,y,z,name);
  }
  function cyl(p,x,y,z,r,h,m,rt=r,n=24){
    const g=cached('c'+[r,h,rt,n],()=>new T.CylinderGeometry(rt,r,h,n));return mesh(p,g,m,x,y,z);
  }
  function faceCyl(p,x,y,z,r,h,m,rt=r){const q=cyl(p,x,y,z,r,h,m,rt);q.rotation.x=H;return q}
  function ball(p,x,y,z,r,m){return mesh(p,cached('s'+r,()=>new T.SphereGeometry(r,16,10)),m,x,y,z)}
  function stick(p,a,b,r,m){
    const A=new V(...a),B=new V(...b),D=B.clone().sub(A),C=A.lerp(B,.5);
    const k=cyl(p,...C.toArray(),r,D.length(),m,r,12);k.quaternion.setFromUnitVectors(new V(0,1,0),D.normalize());return k;
  }
  function cable(p,pts,r,m,t=32){
    const line=new T.CatmullRomCurve3(pts.map(v=>new V(...v)),false,'centripetal');
    // The interpolant can overshoot its lowest support points near the floor.
    if(p===root||p.parent===root) {
      const floor=r-(p===root?0:p.position.y),sample=line.getPoint.bind(line);
      line.getPoint=(u,target)=>{const point=sample(u,target);point.y=Math.max(floor,point.y);return point};
    }
    return mesh(p,new T.TubeGeometry(line,t,r,8,false),m);
  }
  let seed=1987;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  function canvas(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
  }
  function rect(ctx,x,y,w,h,r,fill){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill)ctx.fill();else ctx.stroke()}
  function decal(p,x,y,z,w,h,m,flat=true){
    const q=mesh(p,cached('p'+[w,h],()=>new T.PlaneGeometry(w,h)),m,x,y,z);if(flat)q.rotation.x=-H;return q
  }
  const soft=canvas(128,128,(ctx)=>{const g=ctx.createRadialGradient(64,64,3,64,64,64);g.addColorStop(0,'#000e');g.addColorStop(.58,'#0008');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)});
  const shadowM=new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.72,depthWrite:false,toneMapped:false});
  function shadow(p,x,y,z,w,h){return decal(p,x,y,z,w,h,shadowM)}
  const deskTex=canvas(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#28272a');g.addColorStop(.55,'#3b3735');g.addColorStop(.8,'#282725');g.addColorStop(1,'#1d1d1f');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<3500;i++){c.fillStyle=rnd()>.52?'#d9ccc609':'#0503030e';c.fillRect(rnd()*w-w*.3,rnd()*h,w*rnd(),.4+rnd()*1.15)}
  });
  const tableM=mat(0xa6a6b0,.38,.06,{map:deskTex});
  function desk(x,z,w,d,h){
    const t=group(root,x,h,z,'Складной стол');
    box(t,0,-13,0,w,26,d,metal,12);
    box(t,0,-3,0,w-7,8,d-7,baseM,3.7);
    decal(t,0,1.12,0,w-12,d-12,tableM);
    for(let s of [-1,1]){
      const X=s*(w/2-74),Z=d/2-61;
      box(t,0,-36,s*(Z-12),w-105,30,18,dark,1);
      cable(t,[[X,-20,-Z],[X+s*7,-80,-Z-4],[X+69*s,-h+47,-Z-33],[X+68*s,-h+12,-Z-20],[X+68*s,-h+10,0],[X+68*s,-h+12,Z+20],[X+69*s,-h+47,Z+33],[X+s*7,-80,Z+4],[X,-20,Z]],9.8,lightMetal,48);
      for(let k of [-1,1]){
        stick(t,[X,-31,k*(Z-5)],[X+24*s,-266,-k*(Z*.47)],4.5,metal);
        stick(t,[X+24*s,-266,-k*(Z*.47)],[X+44*s,-415,-k*(Z+12)],4.5,metal);
        stick(t,[X-119*s,-25,Z*k],[X+6*s,-124,Z*k],5.5,lightMetal);
        faceCyl(t,X+6*s,-124,(Z+10)*k,6.6,4,steel);
      }
      for(let i=-2;i<=2;i++)faceCyl(t,i*(w/2-19)/2,-13,s*(d/2),2.4,1.5,lightMetal);
    }
    return t;
  }
  const rearY=708,frontY=696;
  desk(-556,-275,656,492,rearY-19);desk(66,-288,578,488,rearY-11);desk(679,-250,640,518,rearY);
  desk(-404,280,842,532,frontY);desk(544,411,790,508,frontY-32);
  const glare=canvas(512,384,(c,w,h)=>{
    const fog=c.createLinearGradient(0,0,350,110);fog.addColorStop(0,'#f0f9ff05');fog.addColorStop(.18,'#f9faff10');fog.addColorStop(.24,'#f9faff1d');fog.addColorStop(.58,'#f9faff04');fog.addColorStop(1,'#f9faff00');c.fillStyle=fog;c.fillRect(0,0,w,h);
    const g=c.createLinearGradient(0,0,110,h);g.addColorStop(0,'#e5edff3f');g.addColorStop(.25,'#faffff0f');g.addColorStop(.7,'#ddf0ff00');g.addColorStop(1,'#bfcee611');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<h;j+=3){c.fillStyle='#04061323';c.fillRect(0,j,w,1)}
    const v=c.createRadialGradient(238,156,75,245,170,317);v.addColorStop(0,'#05102100');v.addColorStop(.65,'#05102100');v.addColorStop(1,'#04050c68');c.fillStyle=v;c.fillRect(0,0,w,h);
  });
  const shine=new T.MeshBasicMaterial({map:glare,transparent:true,depthWrite:false,toneMapped:false});
  function glass(w,h){
    const g=new T.PlaneGeometry(w,h,56,40),v=g.attributes.position;
    for(let i=0;i<v.count;i++){
      const u=v.getX(i)/(w*.5),a=v.getY(i)/(h*.5),rx=24;let x=u*(w*.5-4*a*a),y=a*(h*.5-5*u*u);
      const ax=Math.abs(x)-(w*.5-rx),ay=Math.abs(y)-(h*.5-rx);
      if(ax>0&&ay>0){const f=1/Math.max(1,Math.hypot(ax,ay)/(rx-2));x=Math.sign(x)*(w*.5-rx+ax*f);y=Math.sign(y)*(h*.5-rx+ay*f)}
      v.setXYZ(i,x,y,13.5*(1-u*u)+8*(1-a*a));
    }
    g.computeVertexNormals();return g;
  }
  function crt(i,x,z,ang,col){
    const o=group(root,x,rearY-[19,11,0][i],z,'Видеоконтрольное устройство '+(i+1));o.rotation.y=ang;
    const shell=mat(col,.51,.07);
    shadow(o,0,1.5,0,645,492);
    box(o,0,210,0,487,406,350,shell,14);
    box(o,0,207,-176,463,381,20,warm,9);
    box(o,0,210,178,490,409,31,bl,13,'Чёрное обрамление');
    box(o,0,211,194,414,311,10,ebony,4.8);
    const map=screenMaps[i]?.texture||screenMaps[i]||null;
    const surface=new T.MeshBasicMaterial({map,color:map?0xe0ecff:0x6e7772,toneMapped:false});
    const g=glass(402,299);
    screens.push(mesh(o,g,surface,0,212,198,'Кинескоп '+(i+1)));mesh(o,g,shine,0,212,198.9);
    for(const s of [-1,1]){
      const X=209*s;
      for(const zz of [-120,119]){
        box(o,X,5,zz,43,10,37,baseM,3);
        box(o,X,414,zz,21,5,42,metal,2);
        box(o,X,424,zz*.93,18,21,9,lightMetal,2).rotation.x=-.35*Math.sign(zz);
        cyl(o,X,417,zz*1.06,3.5,2,steel);
      }
      // A single curved carrying strap between two metal saddles, not seven blocks.
      const bar=group(o,X,432,0,'Откидная ручка');
      const strap=new T.BoxGeometry(21,5,222,1,1,22);
      const verts=strap.attributes.position;
      for(let j=0;j<verts.count;j++)verts.setY(j,verts.getY(j)+4.2-6.2*Math.pow(verts.getZ(j)/111,2));
      strap.computeVertexNormals();strap.clearGroups();
      mesh(bar,strap,i===2?enamel:dark);
      for(const k of [-1,1]){
        const hinge=cyl(o,X,429,k*109,3.5,23,steel);hinge.rotation.z=H;
        box(o,X,419,k*122,24,2.4,41,lightMetal,1.1);
        cyl(o,X,421,k*135,2.8,1.5,steel);
      }
      // Continuous dark inset with slats visible on the right-hand casing in P032.
      box(o,244*s,120,-32,1.5,74,187,baseM,.7);
      for(let j=0;j<11;j++)box(o,245*s,89+j*6.2,-32,1.5,1.65,176,ash);
      for(let k of [-1,1])box(o,245*s,120,-32+k*36,1.6,69,2.5,dark);
    }
    for(let k=0;k<36;k++)box(o,-192+k*11,285,-187,5,122,3,dark);
    box(o,0,85,-191,272,71,12,ash,4);
    for(let j=0;j<4;j++)faceCyl(o,(j-1.5)*43,82,-199,10,10,bl);
    return o;
  }
  crt(0,-564,-218,.295,0xcbbda6);crt(1,41,-264,.082,0xd6cfba);crt(2,618,-221,-.335,0xc2c1bf);
  for(const x of [-564,41,618])cable(root,[[x-22,790,x===618?-388:-414],[x-47,742,-511],[x-77,699,-566],[x-49,138,-606],[x,6,-592],[x+113,5,-420],[x+139,5,137],[x+50,84,190],[x+(x===41?-130:0),x===618?651:685,215]],4.6,wireM,60);
  // Five engraved fields on the inclined plate. Button positions use a 1320 x 740
  // reference grid rectified from P032, checked against the left view in P034.
  const station=group(root,-407,frontY,302,'Наклонный пульт управления');station.rotation.y=-.085;
  shadow(station,8,1.45,2,656,455);
  function wedge(p,w,d,front,back,m,round=2){
    const s=new T.Shape();s.moveTo(-d/2,0);s.lineTo(d/2,0);s.lineTo(d/2,back);s.lineTo(-d/2,front);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:w,bevelSegments:3,bevelEnabled:true,bevelThickness:round,bevelSize:round,curveSegments:2});
    g.translate(0,0,-w/2);g.rotateY(H);g.clearGroups();return mesh(p,g,m);
  }
  function screw(p,x,y,z,r=2.4,head=metal){
    cyl(p,x,y,z,r,1.2,head,r*.94,16);box(p,x,y+.69,z,r*1.45,.28,r*.27,ash).rotation.y=rnd()*3;
  }
  // The silver surround is open along both sides of the sloped housing.
  const rim=group(station,0,5,0,'Защитная рамка');
  for(const s of [-1,1]){
    box(rim,s*234,0,0,16,8,344,panelEdge,2);
    box(rim,0,0,s*164,454,8,16,panelEdge,2);
    box(rim,s*223,0,0,9,7,245,lightMetal,1.35);
    box(rim,0,0,s*119,438,7,9,metal,1.35);
  }
  box(station,0,7.8,0,435,4,241,baseM,1.5);
  for(let x of [-232,232])for(let z of [-144,-50,50,144])screw(station,x,9.3,z,2.2);
  for(let x of [-166,0,166])for(let z of [-164,164])screw(station,x,9.3,z,2.2);
  const body=mat(0xe5e2dc,.41,.09);
  wedge(station,436,245,12,74,body).position.y=11.5;
  box(station,0,13,123.4,434,2.8,2.6,metal,.65);
  box(station,0,19,123.2,434,6.8,3.7,body,1.2);
  for(const s of [-1,1]){
    box(station,s*219,12,0,3.3,4,244,metal,.9);
    for(const z of [-108,92]){
      const head=cyl(station,s*220,20,z,2.4,2.1,steel);
      head.rotation.z=H;
    }
  }
  for(let s of [-1,1]){let q=faceCyl(station,s*220,33,-33,6,2.3,steel);q.rotation.y=H;let a=box(station,222*s,33,-33,1,2,8,dark);a.rotation.x=.6}
  const panel=group(station,0,56,0,'Лицевая пластина');panel.rotation.x=Math.atan2(62,245);
  box(panel,0,0,0,442,7,254,panelEdge,3.25);
  box(panel,0,3.45,0,435,1.35,248,metal,.6);
  const X=n=>(n-660)*.322,Z=n=>(n-370)*.322;
  const mains=[
    [542,190,'Ход','track'],[836,194,'Манипулятор','arm'],[1140,196,'Ковш','bucket']
  ];
  const toggles=[
    [350,450,'Режим','mode'],[350,638,'Возврат','reset'],
    [577,451,'Поворот платформы','yaw'],[577,639,'Поворот шасси','turn'],
    [837,430,'Наклон кисти','wrist'],[837,566,'Подъём стрелы','arm'],[942,684,'Схват','claw'],
    [1178,451,'Подъём ковша','bucket'],[1178,639,'Наклон ковша','tip']
  ];
  function type(c,s,x,y,size=14,wt=500,align='center'){
    c.font=Math.max(600,wt)+' '+size+'px "Arial","Liberation Sans",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
  }
  const plateTex=canvas(2640,1480,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,1500,h);
    g.addColorStop(0,'#9396a4');g.addColorStop(.52,'#808595');g.addColorStop(1,'#737986');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<7600;j++){c.fillStyle=rnd()<.48?'#2c292d08':'#ece8e20a';c.fillRect(rnd()*w-w*.15,rnd()*h,100+rnd()*w*.3,.35+rnd())}
    c.scale(2,2);c.fillStyle='#181a1b';c.strokeStyle='#41424a';c.lineWidth=2;
    for(const [l,r] of [[9,251],[266,448],[461,737],[751,1048],[1063,1313]])rect(c,l,7,r-l,724,9,false);
    c.lineWidth=1.15;
    type(c,'М О Б О Т',132,57,25,700);type(c,'Х О Д',137,123,15,600);
    type(c,'СКОРОСТЬ',135,155,14);type(c,'ПИТАНИЕ',173,555,15,600);type(c,'СЕТЬ',207,594,13);
    type(c,'СВЯЗЬ',390,39,15,600);type(c,'СИГНАЛ',350,248,14);type(c,'РЕЖИМ',395,405,13,600);
    type(c,'I',288,453,16,600);type(c,'II',418,453,16,600);
    type(c,'СБРОС',350,557,15,600);type(c,'ВОЗВРАТ',350,704,13);
    type(c,'ХОДОВАЯ',636,49,17,700);
    type(c,'МАНИПУЛЯТОР',941,49,15,700);
    type(c,'К О В Ш',1221,49,17,700);
    type(c,'ВПЕРЕД',619,111,14);type(c,'НАЗАД',542,262,14);
    type(c,'ВВЕРХ',923,111,14);type(c,'ВНИЗ',836,262,14);
    type(c,'ВВЕРХ',1222,111,14);type(c,'ВНИЗ',1140,262,14);
    for(let x of [542,836,1140]){for(const s of [-1,1]){c.beginPath();c.moveTo(x+61*s,190);c.lineTo(x+50*s,184);c.lineTo(x+50*s,196);c.fill()}}
    type(c,'МАНИПУЛЯТОР',600,345,17,600);type(c,'ПОВОРОТ',625,394,14);
    type(c,'ЛЕВО',507,452,12);type(c,'ПРАВО',644,452,12);
    type(c,'ХОД',575,562,16,600);type(c,'ЛЕВО',513,640,12);type(c,'ПРАВО',644,640,12);
    type(c,'КИСТЬ',894,339,17,600);type(c,'ВВЕРХ',881,376,13);
    type(c,'ВНИЗ',836,482,13);type(c,'СТРЕЛА',947,519,15,600);
    type(c,'ВВЕРХ',788,562,12);type(c,'ВНИЗ',903,562,12);
    type(c,'СХВАТ',988,616,14,600);type(c,'ОТКР.',884,682,12);type(c,'ЗАКР.',1006,682,12);
    type(c,'ПОДЪЕМ',1175,352,17,600);type(c,'ВВЕРХ',1220,393,13);type(c,'ВНИЗ',1175,510,13);
    type(c,'НАКЛОН',1226,561,15,600);type(c,'НАЗАД',1107,639,12);type(c,'ВПЕРЕД',1246,639,12);
    type(c,'НАКЛОН КОВША',1175,699,13);
    // Small line emblem on the left, as on the album photograph.
    c.strokeStyle='#606161';c.lineWidth=3;c.beginPath();c.moveTo(28,654);c.lineTo(64,634);c.lineTo(84,577);c.lineTo(90,634);c.lineTo(131,659);c.lineTo(79,646);c.closePath();c.stroke();
    c.beginPath();c.ellipse(81,655,47,16,0,0,2*PI);c.stroke();c.beginPath();c.arc(81,651,41,.14*PI,.88*PI);c.stroke();
  });
  plateTex.name='Разметка пульта • реконструкция';
  decal(panel,0,4.18,0,1320*.322,740*.322,mat(0xffffff,.55,.19,{map:plateTex}));
  for(const a of [-1,1])for(const b of [-1,0,1])screw(panel,b*213,4.2,a*119,2.75,lightMetal);
  const shadowLight=shadowM.clone();shadowLight.opacity=.28;
  const hitM=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:0,colorWrite:false});
  function control(host,x,y,z,name,action,kind,w,h,d=w){
    const holder=group(host,x,y,z,name),pivot=group(holder,0,0,0,'Ось • '+name);
    const hit=box(holder,0,h/2,0,w,h,d,hitM);hit.visible=false;
    hit.userData={action,kind};hit.name=name;controls.push({mesh:hit,name,action,kind,pivot});return pivot;
  }
  for(const [a,b,name,act] of mains){
    let x=X(a),z=Z(b);shadow(panel,x+1,4.27,z,30,28);
    if(a===542){
      box(panel,x,4.5,z,28,.55,4.9,dark);box(panel,x,4.51,z,4.8,.66,25,bl);
    }else{
      box(panel,x,4.7,z,21,1,20.5,bl,.45);
      box(panel,x,5.2,z,11,.65,17.2,ebony);
    }
    const g=control(panel,x,5,z,name,act,'lever',33,64,33);
    const grip=group(g,0,0,0,'Светлая рукоятка');
    // Far lever in P034 is nearly upright, the two nearer handles incline towards the front.
    grip.rotation.x=a===1140?-.2:.018;
    let shaftShadow=shadow(panel,x+12,4.33,z-14,15,56);shaftShadow.rotation.z=.7;shaftShadow.material=shadowLight;
    cyl(grip,0,2.6,0,3.1,6.1,steel);cyl(grip,0,4.8,0,5.5,1.7,ebony);
    cyl(grip,0,6.4,0,6.2,1.9,ivory,6.6);
    cyl(grip,0,33.6,0,6.6,52.6,ivory,8.2,32);
    cyl(grip,0,60.9,0,8.2,2,ivory,7.4);cyl(grip,0,62.3,0,7.4,.9,ivory,6.1);
  }
  for(const [a,b,name,act] of toggles){
    let x=X(a),z=Z(b);shadow(panel,x+.55,4.3,z+.35,24,22);
    const cast=shadow(panel,x+5.2,4.29,z-5.6,10,27);cast.rotation.z=.71;cast.material=shadowLight;
    cyl(panel,x,4.8,z,6.6,1.05,ash);cyl(panel,x,6.1,z,6.1,1.9,steel,5.9,6);
    cyl(panel,x,7.3,z,5.25,1.18,baseM,4.4);
    const g=control(panel,x,7.6,z,name,act,'toggle',24,24);
    cyl(g,0,1.4,0,3.85,3,ebony,3.35);
    cyl(g,0,11.9,0,3.18,18.1,bl,4.35);
    const top=ball(g,0,20.8,0,4.35,bl);top.scale.y=.68;
  }
  function wheel(p,x,y,z,r,h){
    cyl(p,x,y+h*.47,z,r,h*.95,bl,r*.985,36);
    cyl(p,x,y+h*.96,z,r,.1*h,baseM,r*.91,36);
    for(let n=0;n<24;n++){const a=2*PI*n/24;cyl(p,x+r*.983*Math.cos(a),y+h*.52,z+r*.983*Math.sin(a),r*.029,h*.72,dark,r*.029,6)}
  }
  const reg=control(panel,X(350),5,Z(145),'Выбор режима','mode','dial',32,25);
  shadow(panel,X(350),4.28,Z(145),46,43);
  wheel(reg,0,0,0,12.4,21);
  const bakelite=mat(0x171621,.58,.04);
  cyl(reg,0,21.4,0,11.3,.78,bakelite,10.6,36);
  box(reg,0,21.87,-7,1.4,.19,6,enamel);
  const btn=control(panel,X(173),4.6,Z(640),'Сброс','reset','button',26,20);
  cyl(btn,0,5,0,6.3,10,bl);cyl(btn,0,10.4,0,6.7,2,steel,6);cyl(btn,0,11.7,0,5,.9,lightMetal);
  const jack=group(panel,X(352),5,Z(355),'Гнездо');
  cyl(jack,0,1,0,8.2,2,steel,8.1,6);cyl(jack,0,6.1,0,6.4,9.7,metal);
  cyl(jack,0,11.4,0,7,1.2,lightMetal);cyl(jack,0,12,0,4.45,.4,bakelite);
  const ring=mesh(jack,new T.TorusGeometry(5.5,1.1,8,24),steel,0,12,0);ring.rotation.x=H;
  const slider=group(panel,X(134),4.6,Z(322),'Дуговой регулятор');
  box(slider,0,1,0,34,2.4,82,ash,1);
  const sprof=new T.Shape();sprof.moveTo(-40,1);sprof.lineTo(-40,4);sprof.lineTo(-31,5);sprof.quadraticCurveTo(0,28,31,5);sprof.lineTo(40,4);sprof.lineTo(40,1);sprof.closePath();
  const trackG=new T.ExtrudeGeometry(sprof,{depth:10.3,bevelThickness:.55,bevelSize:.55,bevelSegments:2,curveSegments:20});trackG.translate(0,0,-5.15);trackG.rotateY(H);trackG.clearGroups();
  for(let s of [-1,1]){
    mesh(slider,trackG,bakelite,s*9,0,0);
    for(let i=-5;i<=5;i++){let q=box(slider,s*8,17.1-11.5*(i*6/31)**2,i*6,i%5===0?7:3,.28,.43,panelEdge);q.rotation.x=i*.132;}
  }
  box(slider,0,3,0,7.2,2,78,bl);
  for(const s of [-1,1])box(slider,0,4.8,s*33,27,1.2,11,bakelite,.4);
  // A light slot following the arcs, inset between the two Bakelite cheeks.
  cable(slider,Array.from({length:13},(_,i)=>[0,12.7-8.5*((i-6)/6)**2,(i-6)*4.65]),2.35,metal,24);
  const cursor=control(slider,0,6,-7,'Регулятор хода','track','slider',27,25,79);
  cyl(cursor,0,6,0,1.9,12,steel);
  cyl(cursor,0,12.8,0,3.1,5,metal,3.4);cyl(cursor,0,15.7,0,3.4,.9,lightMetal,3.15);
  for(let k of [-1,1])screw(slider,0,4.8,k*38,2.4);
  // Visible plugs and divergent leads, aligned to the left edge of plate P034.
  for(const x of [-175,-130,-65,-18,54,132,174]){
    faceCyl(station,x,49,-125,16,5.2,steel);
    faceCyl(station,x,49,-132,13.4,9,baseM);
    faceCyl(station,x,49,-137,12,2.6,metal);
    faceCyl(station,x,49,-139,10.4,2.6,bl);
  }
  function plug(x,y,len,rad,m,cord,pts){
    const connector=group(station,x,y,-138,'Кабельный разъём');
    faceCyl(connector,0,0,-3,rad*.86,9,steel);
    faceCyl(connector,0,0,-len*.55,rad,len*.75,m);
    faceCyl(connector,0,0,-len*.94,rad,len*.14,m,rad*.92);
    for(let i=0;i<14;i++){
      const a=i*PI/7;
      faceCyl(connector,Math.cos(a)*rad,Math.sin(a)*rad,-len*.55,.72,len*.48,m);
    }
    if(!pts)return;
    faceCyl(connector,0,0,-len-3,rad*.5,7,m,rad*.45);
    // The pair of light cables drops through the gap between the tables.
    // The unseen route below the tabletop is illustrative.
    cable(station,[[x,y,-138-len-5],...pts],4.5,cord,80);
  }
  plug(-65,49,17,14.4,ivory);
  plug(54,49,31,16,ebony,ivory,[[58,47,-198],[61,37,-224],[59,29,-253],[40,20,-282],[33,11,-305],[33,-15,-314],[30,-83,-315],[3,-102,-362],[-20,-92,-552],[-33,-73,-711],[-58,-23,-779],[-89,75,-771],[-119,103,-726]]);
  plug(132,49,35,18.2,ivory,ivory,[[142,46,-213],[154,32,-236],[150,23,-256],[124,14,-288],[98,12,-306],[90,-15,-319],[101,-89,-327],[145,-107,-398],[285,-105,-560],[334,-81,-737],[353,-6,-860],[364,60,-861],[369,89,-783]]);
  // Separate meter plinth to the right of the main panel on plate 032.
  const meter=group(root,-82,frontY,116,'Приборный блок');
  meter.rotation.y=-.055;meter.scale.set(1.055,1.26,1);meter.position.z-=37;
  shadow(meter,1,1.45,1,265,206);
  box(meter,0,101,0,177,196,122,enamel,6);
  box(meter,0,195,0,182,23,130,enamel,5);
  box(meter,0,185,0,187,2,134,lightMetal,.7);
  box(meter,0,135,66,177,92,19,panelEdge,3.5);
  box(meter,0,136,76,173,83,4,enamel,1.5);
  box(meter,7,133,78,118,43,4,ebony,1.5);
  const meterTex=canvas(720,240,()=>{});meterTex.userData.liveDose=true;
  const display=decal(meter,7,133,80.3,116,40,new T.MeshBasicMaterial({map:meterTex,toneMapped:false}),false);
  display.name='Мощность экспозиционной дозы, Р/ч · учебная модель';
  const meterCamera=new T.PerspectiveCamera(29,1.4,.01,10);
  root.updateMatrixWorld(true);
  meterCamera.position.copy(meter.localToWorld(new V(8,153,565)));
  meterCamera.lookAt(meter.localToWorld(new V(4,110,72)));
  meterCamera.userData.initial=29;
  let previous=-1;
  function setDose(x=0,z=0){
    const n=trainingDose(x,z);
    if(n===previous)return n;previous=n;
    const c=meterTex.image.getContext('2d');
    c.fillStyle='#111619';c.fillRect(0,0,720,240);
    c.textAlign='center';c.fillStyle='#dddccd';c.font='bold 33px Arial';c.fillText('МОЩНОСТЬ ДОЗЫ',360,40);
    c.fillStyle='#221617';c.fillRect(260,54,436,164);
    c.fillStyle='#ff7847';c.font='bold 144px monospace';c.fillText(String(n).padStart(3,'0'),418,184);
    c.font='bold 60px Arial';c.fillText('Р/ч',620,165);
    c.fillStyle='#eee4c9';c.fillRect(22,65,215,132);
    for(let i=0;i<=10;i++){
      const a=i*.17-.85;c.strokeStyle='#1f2c37';c.lineWidth=3;c.beginPath();c.moveTo(129+110*Math.sin(a),189-110*Math.cos(a));c.lineTo(129+98*Math.sin(a),189-98*Math.cos(a));c.stroke();
    }
    const a=1.7*Math.min(n/200,1)-.85;c.strokeStyle='#b93116';c.lineWidth=6;c.beginPath();c.moveTo(129,186);c.lineTo(129+103*Math.sin(a),186-103*Math.cos(a));c.stroke();
    c.font='bold 23px Arial';c.fillStyle='#172738';c.fillText('0',48,155);c.fillText('200',205,155);
    meterTex.needsUpdate=true;return n;
  }
  setDose();
  for(let y of [121,143]){faceCyl(meter,-66,y,80,8.5,6,metal,7.8);box(meter,-66,y,83.2,12,1,.8,dark).rotation.z=y===121?1.4:.1}
  for(let i=0;i<4;i++){
    const x=-52+i*34;
    faceCyl(meter,x,66,64,9.4,6,steel);faceCyl(meter,x,66,71,9,14,ebony,8.6);
    if(i===0){box(meter,x,66,80,24,6,6,bl,2).rotation.z=.66;box(meter,x+6,71,83,10,1,.5,ivory).rotation.z=.66}
    else {let q=ball(meter,x,66,77,8.7,bl);q.scale.z=.51}
  }
  box(meter,0,8,10,190,12,166,panelEdge,4);
  box(meter,0,26,77,190,40,4,lightMetal,1.9);
  for(let s of [-1,1]){
    faceCyl(meter,s*83,40,81,5.8,5,bl);
    faceCyl(meter,s*82,170,79,4.9,5,steel);
    box(meter,s*82,170,82,7,1,1,bl).rotation.z=.7;
    box(meter,s*91,34,-10,6,23,148,panelEdge,2);
    screw(meter,s*80,206.5,-53,3.7);
  }
  const cableArm=group(meter,0,0,0);cableArm.scale.y=1/1.26;
  cable(cableArm,[[-58,132,-61],[-68,88,-91],[-61,37,-126],[-30,31,-157],[0,34,-162],[26,4,-144],[48,-196,-135],[65,-660,-162],[104,-690,-221],[98,-691,-435],[200,-690,-552],[260,-650,-632],[248,-530,-680],[172,97,-687],[98,105,-558]],4.6,wireM,40);
  // Remote picture selector on its own lower table.
  const video=group(root,391,frontY-32,435,'Блок видеонаблюдения');video.rotation.y=-.345;video.scale.set(1.08,1,1.11);
  shadow(video,4,1.45,15,408,345);
  box(video,0,20,0,281,34,236,baseM,9);
  wedge(video,281,232,18,76,enamel,4).position.y=37;
  box(video,0,98,-91,283,36,56,enamel,7);
  const deck=group(video,0,86.5,21);deck.rotation.x=Math.atan2(58,232);
  box(deck,0,-2,0,276,5,195,bl,2.4);
  const videoTex=canvas(1104,804,(c,w,h)=>{
    c.fillStyle='#16171b';c.fillRect(0,0,w,h);c.fillStyle='#ccc8bc';
    type(c,'СЕТЬ',112,102,15,600);type(c,'ВЫБОР КАМЕРЫ',363,96,16,600);
    type(c,'РАЗМЕР',668,408,17,600);type(c,'НАПРАВЛЕНИЕ',885,405,15,600);
    type(c,'0',563,428,22);type(c,'□   ▣',641,478,33,600);type(c,'←   →',872,454,29,600);type(c,'↑   ↓',872,498,29,600);
    type(c,'1     2     3     4',787,300,23,600);type(c,'СЕТЬ',111,247,16,600);
  });
  decal(deck,0,.80,0,273,192,mat(0xffffff,.48,.07,{map:videoTex}));
  for(const x of [-107,102]){
    const z=x<0?-31:-24;box(deck,x,3,z,19,5,19,dark,2);box(deck,x,9,z,14,9,16,x<0?ash:panelEdge,1.3);
  }
  for(let i=0;i<4;i++)box(deck,40+i*14,2,-45,8,3,7,baseM,.7);
  for(const s of [-1,1])for(const x of [-129,129])screw(deck,x,1,s*88,1.8,steel);
  for(const s of [-1,1])for(const x of [-123,123])box(video,x,2,s*102,23,3.8,22,ebony,1.4);
  faceCyl(video,-33,17,119,6,6,lightMetal);faceCyl(video,-33,17,122.3,3.75,1.2,bl);
  for(let s of [-1,1])box(video,s*144,43,-43,2,9,63,bl);
  cable(video,[[66,58,-115],[102,19,-155],[89,7,-216],[107,-21,-287],[128,-173,-302],[163,-148,-367],[176,42,-433],[175,45,-442],[120,66,-584]],3.8,wireM);
  // Non-exported studio lighting and contact shadows.
  const ambient=new T.HemisphereLight(0xf8fbff,0xd5c6b9,1.38);
  scene.add(ambient);
  for(const [color,intensity,x,y,z] of [[0xfff1dc,2.85,-4,5,3],[0xe4efff,1.02,4,3,2],[0xfff5e9,1.08,-3,4,-6]]){
    const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light);
  }
  scene.background=new T.Color(0xe4e3df);
  const area=group(scene);area.scale.setScalar(.001);
  shadow(area,25,0,0,2990,1970).material=shadowLight;
  for(const [x,z] of [[-556,-275],[66,-288],[679,-250],[-404,280],[544,411]])shadow(area,x,1,z,932,719).material=shadowLight;
  function view(pos,target,fov,referenceWidth){
    const c=new T.PerspectiveCamera(fov,1.65,.01,25);c.position.set(...pos);c.lookAt(...target);c.userData.target=target;c.userData.referenceWidth=referenceWidth;c.updateMatrixWorld();return c;
  }
  const camera=view([.146,1.575,2.94],[.059,.76,.06],25.4,2.06);
  const closeCamera=view([-.351,1.275,1.031],[-.405,.763,.302],28,.65);
  // Batch stationary hardware by material within each assembly. Keep screen meshes
  // and each moving part independent so neither input nor GLB hierarchy is lost.
  function pack(assembly,exclude){
    const groups=new Map(),inverse=assembly.matrixWorld.clone().invert();
    function collect(o){
      if(exclude.has(o)||!o.visible)return;
      if(o.isMesh&&!o.name){
        if(!groups.has(o.material))groups.set(o.material,[]);
        groups.get(o.material).push(o);
      }
      o.children.forEach(collect);
    }
    collect(assembly);
    for(const [m,list] of groups){
      if(list.length<2)continue;
      let count=0,ni=0;
      for(const o of list){count+=o.geometry.attributes.position.count;ni+=o.geometry.index?.count||o.geometry.attributes.position.count}
      const geo=new T.BufferGeometry(),positions=new Float32Array(3*count),normals=new Float32Array(3*count),uvs=new Float32Array(2*count);
      const indices=count>65535?new Uint32Array(ni):new Uint16Array(ni);
      let offset=0,ip=0;
      const p=new V(),n=new V();
      for(const o of list){
        const local=inverse.clone().multiply(o.matrixWorld),nmat=new T.Matrix3().getNormalMatrix(local),attrs=o.geometry.attributes;
        for(let i=0;i<attrs.position.count;i++){
          p.fromBufferAttribute(attrs.position,i).applyMatrix4(local).toArray(positions,(offset+i)*3);
          n.fromBufferAttribute(attrs.normal,i).applyMatrix3(nmat).normalize().toArray(normals,(offset+i)*3);
        }
        uvs.set(attrs.uv.array,offset*2);
        if(o.geometry.index)for(const index of o.geometry.index.array)indices[ip++]=offset+index;
        else for(let i=0;i<attrs.position.count;i++)indices[ip++]=offset+i;
        offset+=attrs.position.count;o.removeFromParent();
      }
      geo.setAttribute('position',new T.BufferAttribute(positions,3));
      geo.setAttribute('normal',new T.BufferAttribute(normals,3));
      geo.setAttribute('uv',new T.BufferAttribute(uvs,2));
      geo.setIndex(new T.BufferAttribute(indices,1));mesh(assembly,geo,m);
    }
  }
  scene.updateMatrixWorld(true);
  for(const item of root.children)if(item.isGroup)pack(item,new Set([...controls.map(k=>k.pivot),...screens]));
  for(const k of controls)pack(k.pivot,new Set());
  // A broad softbox reflected in the Bakelite, black screen borders and polished shafts.
  const studio=canvas(512,256,(ctx,w,h)=>{
    ctx.fillStyle='#424449';ctx.fillRect(0,0,w,h);
    for(const [x,y,b,d,color] of [[36,62,103,23,'#fffbef'],[159,30,176,48,'#bfcfde'],[375,77,80,37,'#faf8f0'],[0,0,512,22,'#e2e5ef'],[0,130,512,126,'#1f1e1b']]){
      ctx.fillStyle=color;ctx.fillRect(x,y,b,d);
    }
  });
  studio.mapping=T.EquirectangularReflectionMapping;scene.environment=studio;scene.environmentIntensity=.6;
  scene.updateMatrixWorld(true);return {scene,camera,closeCamera,controls,screens,root,meter,meterCamera,setDose};
}
