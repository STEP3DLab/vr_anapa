import {paintMvtu} from './mvtu.js';
// Figures 6 and 9 show different azimuths of the TV mount and clamshell.
// The two optional pose angles below describe the visible posture only.
export function refine86(T,m){
 const {root,mechanisms:k,sections:s}=m, turn=k.turntable;
 const sides=[-1,1], V=(...xyz)=>new T.Vector3(...xyz);
 const paint=(name,color,metalness=.36,roughness=.47)=>{
   const a=new T.MeshStandardMaterial({color,metalness,roughness});a.name=name;return a;
 };
 const dark=paint('Воронёная сталь',0x353236),rim=paint('Стальной кант',0x9c988e,.59,.35),
   light=paint('Светлая эмаль',0xe1dfd5),black=paint('Провод',0x171719,.08,.72),
   machined=paint('Обработанная сталь',0xc3bfb3,.62,.34),smoke=paint('Рабочая поверхность ковша',0x393533,.32,.61);
 function add(p,o,pos,n){
   p.add(o);o.position.set(...pos);o.name=n;o.castShadow=o.receiveShadow=true;return o;
 }
 const part=(p,g,a,x,n)=>add(p,new T.Mesh(g,a),x,n);
 const box=(p,x,d,a,n)=>part(p,new T.BoxGeometry(...d),a,x,n);
 function cyl(p,x,r,h,a,n,axis='z',c=24){
   const o=part(p,new T.CylinderGeometry(r,r,h,c),a,x,n);
   if(axis==='z')o.rotation.x=Math.PI/2;if(axis==='x')o.rotation.z=-Math.PI/2;return o;
 }
 function panel(p,xy,z,d,a,n){
   const sh=new T.Shape(xy.map(v=>new T.Vector2(...v)));
   return part(p,new T.ExtrudeGeometry(sh,{depth:d,bevelSize:.0013,bevelThickness:.001,bevelSegments:1}),a,[0,0,z-d*.5],n);
 }
 function wire(p,xyz,r,a,n){
   return part(p,new T.TubeGeometry(new T.CatmullRomCurve3(xyz.map(x=>V(...x))),xyz.length*5,r,8,false),a,[0,0,0],n);
 }
 // Upper television camera. Two straight shells meet at the central trunnion
 // band (side view C3-1). The yoke never pitches with the housing.
 const c=s['Верхний цилиндрический корпус камеры'];
 c.clear();c.removeFromParent();c.scale.setScalar(1);
 const pivot=add(turn,new T.Group(),[.091,1.118,0],'Поворот камеры на опорном стакане');
 for(const o of turn.children)if(['Монтажный короб','Основание поворотной вилки','Крепёж','Кабель'].includes(o.name))o.visible=false;
 box(pivot,[-.009,.029,-.674],[.192,.02,.342],rim,'Седло поворотной вилки');
 const fork=add(pivot,new T.Group(),[-.009,-.067,-.674],'Опорная вилка');
 fork.rotation.y=-.795;
 fork.add(c);c.position.set(0,.408,0);c.rotation.set(0,0,-.565,'YXZ');
 k.television=c;
 const warm=paint('Эмаль кожуха',0xece3d6,.18,.49);

 cyl(pivot,[0,.018,0],.113,.036,dark,'Поворотная обойма','y');
 cyl(pivot,[0,.04,0],.118,.009,machined,'Фланец','y');
 // Figs. 6 and 9 constrain the projection of the same off-axis fork.
 // A fixed, cranked seat follows the pan axis in both photographs.
 const consoleYaw=Math.atan2(.674,.009);
 box(pivot,[-.0045,.022,-.337],[.83,.038,.214],dark,'Монтажный короб').rotation.y=-consoleYaw;
 for(const t of sides){
   box(pivot,[-.0045+t*.1,.015,-.337-t*.0014],[.827,.054,.011],rim,'Борт консоли камеры').rotation.y=-consoleYaw;
 }
 wire(pivot,[[.063,.045,-.061],[.13,-.084,-.175],[.125,-.166,-.38],[.123,-.204,-.453],[.126,-.17,-.493],[.127,-.127,-.449],[.124,-.151,-.414],[.121,-.19,-.478],[.021,.032,-.673]],.006,black,'Петля питания консоли');
 box(pivot,[-.0045,.045,-.337],[.833,.009,.221],light,'Крышка привода').rotation.y=-consoleYaw;
 box(fork,[0,.109,0],[.151,.022,.366],dark,'Траверса');
 for(const t of sides){
  // Fig. 6 shows a bent, open support below the pivot.
  panel(fork,[[-.104,.105],[.04,.105],[.04,.134],[-.079,.158],[-.105,.195],[-.1,.234],[-.033,.365],[-.007,.388],[-.041,.41],[-.073,.377],[-.149,.238],[-.151,.181]],t*.172,.019,dark,'Щека неподвижной вилки');
  panel(fork,[[-.041,.13],[.016,.131],[.035,.388],[.002,.409],[-.012,.309]],t*.172,.016,dark,'Внутреннее ребро вилки');
  cyl(fork,[0,.408,t*.206],.016,.006,light,'Колпачок оси вилки');
  cyl(fork,[0,.408,t*.172],.043,.044,dark,'Цапфа');
  cyl(fork,[0,.408,t*.197],.026,.009,machined,'Шайба');
  cyl(fork,[0,.408,t*.205],.011,.012,black,'Гайка','z',6);
  cyl(fork,[.007,.137,t*.187],.015,.009,rim,'Болт основания');
 }
 // Racetrack section, offset objective and open D-shaped sun hood.
 function cameraCase(body,upper){
  const hood=paint('Воронёный козырёк',0x1b1b20,.16,.68);
  const lens=paint('Стекло',0x18272a,.28,.14);
  function skin(sh,start,len,mat,name,bevel=.002){
   const g=new T.ExtrudeGeometry(sh,{depth:len,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:26});
   g.rotateY(Math.PI/2);return part(body,g,mat,[start,0,0],name)
  }
  function shell(r,w){
   const sh=new T.Shape();sh.moveTo(-w,-r);sh.lineTo(w,-r);sh.absarc(w,0,r,-Math.PI/2,Math.PI/2,false);sh.lineTo(-w,r);sh.absarc(-w,0,r,Math.PI/2,Math.PI*1.5,false);sh.closePath();return sh
  }
  skin(shell(.106,.044),-.375,.563,warm,'Овальный корпус КТП-63',.004);
  skin(shell(.106,.044),-.382,.006,black,'Уплотнение крышки');
  skin(shell(.107,.044),-.395,.011,warm,'Тыльная крышка',.003);
  const cheek=new T.Shape();cheek.moveTo(-.044,-.106);cheek.lineTo(-.01,-.106);cheek.lineTo(-.01,.106);cheek.lineTo(-.044,.106);cheek.absarc(-.044,0,.106,Math.PI/2,1.5*Math.PI,false);cheek.closePath();
  skin(cheek,.185,.124,warm,'Боковой выступ объектива',.003);
  skin(cheek,.309,.003,hood,'Тёмный торец козырька',.0006);
  const sh=new T.Shape();sh.moveTo(-.007,-.11);sh.lineTo(.044,-.11);sh.absarc(.044,0,.11,-Math.PI/2,Math.PI/2,false);sh.lineTo(-.007,.11);sh.lineTo(-.007,.104);sh.lineTo(.044,.104);sh.absarc(.044,0,.104,Math.PI/2,-Math.PI/2,true);sh.lineTo(-.007,-.104);sh.closePath();
  skin(sh,.191,.124,hood,'Открытый козырёк объектива',.0006);
  box(body,[.251,0,.006],[.124,.216,.005],hood,'Прямая стенка козырька');
  for(const [x,r,h,a,n] of [[.194,.072,.008,black,'Фланец оправы'],[.207,.065,.022,dark,'Оправа'],[.221,.056,.008,rim,'Резьбовое кольцо'],[.226,.049,.004,black,'Внутреннее кольцо'],[.229,.042,.003,lens,'Линза']])cyl(body,[x,0,-.071],r,h,a,n,'x',56);
  part(body,new T.TorusGeometry(.043,.0018,8,48),machined,[.231,0,-.071],'Кромка линзы').rotation.y=Math.PI/2;
  for(const t of sides)cyl(body,[-.4,0,t*.127],.009,.008,rim,'Винт крышки','x',12);
  box(body,[-.41,0,.027],[.026,.092,.057],black,'Корпус разъёма');
  cyl(body,[-.428,-.008,.026],.022,.028,dark,'Кабельный ввод','x');
  box(body,[-.400,.04,-.067],[.004,.016,.067],dark,'Табличка камеры');
  if(upper){
    skin(shell(.109,.044),-.34,.012,rim,'Пояс у задней крышки');
    skin(shell(.111,.045),.039,.016,machined,'Передний буртик подвеса');
    skin(shell(.118,.046),-.046,.082,light,'Опорная обойма');
    skin(shell(.125,.046),-.032,.02,dark,'Пояс поворотной опоры');
    skin(shell(.123,.045),.024,.012,rim,'Кант обоймы');
  }
 }
 cameraCase(c,true);
 const lead=wire(fork,[[-.34,.62,0],[-.48,.5,.04],[-.46,.32,.05],[-.24,.249,.06],[-.065,.131,.075]],.005,black,'Петля питания камеры');
 let lastPitch;
 function incline(degrees){
   if(lastPitch===degrees)return;lastPitch=degrees;c.rotation.z=degrees*Math.PI/180;
   const start=V(-.442,-.008,.026).applyQuaternion(c.quaternion).add(c.position);
   const path=new T.CatmullRomCurve3([start,start.clone().add(V(-.06,.004,0)),V(-.447,.384,.04),V(-.32,.236,.062),V(-.065,.131,.075)]);
   const geo=new T.TubeGeometry(path,25,.005,8,false);
   lead.geometry.attributes.position.copyArray(geo.attributes.position.array);lead.geometry.attributes.normal.copyArray(geo.attributes.normal.array);
   lead.geometry.attributes.position.needsUpdate=lead.geometry.attributes.normal.needsUpdate=true;
   lead.geometry.computeBoundingSphere();lead.geometry.computeBoundingBox();geo.dispose()
 }
 wire(turn,[[.068,1.115,-.097],[.073,1.101,-.203],[.155,1.014,-.26],[.268,.816,-.254],[.25,.573,-.237],[.207,.21,-.205]],.009,black,'Жгут на стойке');
 // Visible runs on the outside of the rotating mast. No inferred internal connections.
 box(turn,[.207,.887,-.22],[.142,.092,.063],dark,'Коробка на стойке').rotation.z=-.42;
 wire(turn,[[.089,1.116,-.093],[.186,1.09,-.176],[.189,.925,-.241],[.211,.862,-.252],[.173,.617,-.244],[.226,.387,-.241],[.207,.21,-.205]],.007,dark,'Обратная ветвь жгута');
 for(const [x,y] of [[.174,1.02],[.256,.59]])box(turn,[x,y,-.248],[.053,.019,.035],rim,'Скоба жгута');
 const chassisEye=s['Оборудование на конце у ковша'];
 for(const o of chassisEye.children)if(Math.abs(o.position.z+.45)<.001&&o.position.y>.90)o.visible=false;
 const lower=add(chassisEye,new T.Group(),[.725,.937,-.462],'Ходовая телекамера');
 lower.scale.setScalar(.68);cameraCase(lower,false);k.lowerEye=lower;
 wire(chassisEye,[[.425,.932,-.444],[.38,.896,-.44],[.416,.802,-.445],[.566,.758,-.417],[.65,.751,-.407]],.006,black,'Питание ходовой камеры');
 // Keep the original suspension length, jaw pivots and driven links. Only
 // the stationary side and lower members are reprofiled.
 const swivel=k.grab.getObjectByName('Посадка рамки на подвес');
 const frame=s['Открытая рамка грейфера'];
 for(const o of frame.children){
   if(o.name==='Раскос обоймы')o.visible=false;
   if(o.name==='Наклонная стойка рамки'){o.scale.x*=1.06;o.scale.z*=1.04}
 }
 for(const t of sides){
   panel(frame,[[-.113,-.318],[-.091,-.302],[.091,-.302],[.113,-.318],[.076,-.355],[-.076,-.355]],t*.126,.013,dark,'Распорка траверсы');
   for(const j of sides){
     const x=.071*j;
     cyl(k.grab,[x,-.32,.085*t],.014,.028,rim,'Втулка наружной тяги','y');
     cyl(k.grab,[x,-.547,.085*t],.013,.024,rim,'Нижний упор тяги','y');
     const cheek=s['Ковшевая челюсть '+t];
     box(cheek,[.145*t,-.191,.148*j],[.023,.051,.019],dark,'Пятка боковой кромки');
     box(cheek,[-.111*t,-.196,.184*j],[.017,.06,.008],machined,'Кант захвата').rotation.z=-t*.46;
   }
   wire(frame,[[0,-.466,t*.062],[-.063,-.52,t*.125],[-.142,-.615,t*.183]],.014,dark,'Связь траверсы с проушиной');
   wire(frame,[[0,-.466,t*.062],[.063,-.52,t*.125],[.142,-.615,t*.183]],.014,dark,'Связь траверсы с проушиной');
 }
 cyl(frame,[0,-.46,0],.073,.056,dark,'Пояс центральной траверсы','y');
 const lug=k.grab.getObjectByName('Корпус подвеса');
 lug.material=light;
 // Enlarged hangar photograph: stepped offset case, a U-shaped lead and
 // four light vertical guides. They hang on the fixed side of the swivel.
 const carrier=k.grab;
 const guidePaint=paint('Хромированные направляющие',0xe8e5da,.41,.38);
 for(const member of carrier.children){
   if(member.name==='Наружный стержень подвеса')member.material=guidePaint;
   if(member.name==='Верхний пояс подвеса')member.material=light;
 }
 box(carrier,[0,-.303,0],[.219,.018,.231],light,'Плита над стержнями');
 box(carrier,[0,-.557,0],[.212,.013,.222],guidePaint,'Нижний фланец подвеса');
 const sideCase=add(carrier,new T.Group(),[-.158,-.145,0],'Боковой узел подвеса');
 cyl(sideCase,[0,0,0],.05,.292,light,'Боковая гильза','y');
 cyl(sideCase,[0,-.137,0],.055,.019,rim,'Торцевой буртик боковой гильзы','y');
 cyl(sideCase,[0,.149,0],.046,.026,dark,'Заглушка боковой гильзы','y');
 for(const dy of [-.077,.059]){
   box(sideCase,[.06,dy,0],[.118,.023,.079],light,'Стяжка корпуса подвеса');
   cyl(sideCase,[0,dy,0],.055,.019,guidePaint,'Хомут корпуса подвеса','y');
 }
 wire(carrier,[[-.158,.013,0],[-.145,.052,.044],[-.101,.049,.091],[-.061,-.026,.118],[.006,-.086,.092]],.007,dark,'Петля бокового узла подвеса');
 box(carrier,[-.11,-.37,0],[.076,.038,.071],light,'Полка подвода подвеса');
 wire(carrier,[[-.151,-.292,0],[-.151,-.342,.015],[-.117,-.362,.024],[-.059,-.364,.025]],.009,rim,'Короткий подвод на шейку');
 for(const t of sides){
   box(sideCase,[0,-.008,t*.055],[.077,.206,.014],light,'Боковая планка гильзы');
   for(const dy of [-.079,.059])cyl(sideCase,[0,dy,t*.067],.01,.012,rim,'Винт боковой планки','z',6);
   // Flat side straps on the rotating cage and bright exposed hinge ends.
   for(const j of sides){
     const x=.106*j;
     const strap=box(frame,[x,-.456,t*.156],[.018,.304,.01],dark,'Тяга наружной рамки');
     strap.quaternion.setFromUnitVectors(V(0,1,0),V(-.071*j,.294,-.067*t).normalize());
     cyl(frame,[.143*j,-.618,t*.212],.013,.009,guidePaint,'Палец раскоса грейфера','z',6);
   }
 }
 // Ribbed loader arms and actuator eyes, carried by their own moving bodies.
 for(const t of sides){
   const z=t*.795;
   panel(k.loader,[[.02,.049],[.39,-.016],[1.098,-.091],[1.392,-.051],[1.39,-.072],[1.097,-.111],[.39,-.036],[.02,.021]],z,.012,rim,'Верхнее ребро подъёмного рычага');
   panel(k.loader,[[.01,-.046],[.345,-.062],[1.095,-.139],[1.396,-.118],[1.396,-.102],[1.096,-.123],[.346,-.047],[.01,-.031]],z,.012,dark,'Нижняя полка рычага');
   panel(k.loader,[[.934,-.089],[1.004,-.05],[1.061,-.053],[1.102,-.113],[1.088,-.146],[1.077,-.211],[1.04,-.218],[1.004,-.152]],z,.014,dark,'Наружная щека гильзы');
   for(const [x,y,r,p] of [[1.059,-.198,.029,k.loader],[0,0,.053,k.loader],[-.021,-.091,.028,k.scoop]]){
     cyl(p,[x,y,t*.805],r,.021,rim,'Торцевая шайба привода');
     cyl(p,[x,y,t*.819],r*.54,.013,dark,'Головка пальца привода','z',6);
   }
   const side=s['Борт '+t];
   for(const x of [-.63,-.246,.152]){
     panel(side,[[x-.049,.51],[x+.035,.51],[x+.043,.359],[x+.024,.312],[x-.026,.312],[x-.044,.354]],t*.004,.032,dark,'Щека опоры балансира');
     cyl(side,[x,.338,t*.025],.035,.051,rim,'Торец опорной оси');
     cyl(side,[x,.338,t*.057],.022,.02,dark,'Стопор оси балансира','z',6);
   }
 }
 for(const o of k.loader.children.slice()){
   if(o.name!=='Короткая светлая гильза наклона ковша')continue;
   for(const y of [-.115,.114,.137])cyl(o,[0,y,0],.026,y===.137?.018:.012,y===.114?dark:rim,'Обойма короткой гильзы','y');
   wire(o,[[0,-.12,.021],[0,-.095,.035],[0,.058,.035],[0,.086,.022]],.0033,black,'Трубка вдоль гильзы');
 }
 // The rear wall is in shadow on Fig. 6. The floor and leading edge show bare steel.
 const floor=paint('Рабочее днище',0x989087,.47,.54);
 for(const o of k.scoop.children)if(o.name==='Гнутый лист ковша')
   o.material=o.position.y<-.23?floor:smoke;
 for(const t of sides){
   const z=t*.773;
   panel(k.scoop,[[-.081,-.137],[.49,-.219],[.528,-.251],[-.046,-.216]],z,.012,dark,'Нижняя косынка боковины');
   wire(k.scoop,[[-.071,-.151,z],[.167,-.184,z],[.402,-.218,z],[.501,-.236,z]],.011,rim,'Продольный валик щеки');
   for(const [x,y] of [[-.043,-.187],[.192,-.216],[.429,-.241]])
     cyl(k.scoop,[x,y,t*.785],.012,.013,dark,'Крепление боковой накладки','z',6);
 }
 // An uninterrupted light blade and short return plates are visible on
 // both sides of the cutting edge. Retain all moving cylinder endpoints.
 box(k.scoop,[.58,-.26,0],[.024,.025,1.52],light,'Передняя грань ножа');
 box(k.scoop,[.557,-.249,0],[.062,.008,1.494],guidePaint,'Лицевая полоса ножа');
 for(const t of sides){
   panel(k.scoop,[[-.077,.167],[-.051,.15],[.318,.015],[.45,-.172],[.522,-.235],[.487,-.166],[.34,.04]],t*.762,.011,rim,'Завёрнутый кант щеки ковша');
   wire(k.scoop,[[-.054,-.252,t*.729],[.117,-.252,t*.729],[.485,-.252,t*.729]],.006,guidePaint,'Загиб днища у боковины');
 }
 box(k.scoop,[.553,-.263,0],[.064,.023,1.499],machined,'Светлая кромка ножа');
 // Fairlead and external cable. The hidden return path remains unknown.
 const body=s['Рама и округлый кожух'];
 for(const o of body.children)if(o.name.startsWith('Кабель, видимая'))o.visible=false;
 cyl(body,[-.984,.666,.435],.041,.025,dark,'Горловина кабельного вывода','x');
 for(let i=0;i<4;i++)cyl(body,[-.995-i*.011,.666,.435],.033-i*.003,.012,i===0?rim:black,'Обжимная втулка','x');
 wire(body,[[-1.031,.666,.435],[-1.123,.615,.426],[-1.238,.478,.406],[-1.382,.274,.388],[-1.497,.162,.371],[-1.65,.138,.312]],.011,black,'Наружный кабель связи');
 // The rolled edges follow the contour of the existing end sheets.
 for(const face of body.children.slice()){
   if(face.name!=='Торцевой лист кожуха')continue;
   // The engineering variants deform the vertices after extrusion.
   const t=Math.sign(face.position.z);
   const edges=new T.EdgesGeometry(face.geometry,20);
   const points=edges.attributes.position;
   const contour=[];
   for(let i=0;i<points.count;i++){
     const v=new T.Vector3().fromBufferAttribute(points,i).applyMatrix4(face.matrix);
     if(v.z*t>.391&&v.y>.801)contour.push(v);
   }
   edges.dispose();
   contour.sort((a,b)=>a.x-b.x);
   const line=contour.filter((v,i)=>!i||v.distanceTo(contour[i-1])>.001);
   if(line.length>2)wire(body,line.map(v=>[v.x,v.y,.394*t]),.0045,dark,'Завальцовка кожуха');
 }
 paintMvtu(T,body);
 const set=m.setPose.bind(m);
 m.setPose=(pose={})=>{
   const {tvPan,grabAzimuth,tvTilt,...mechanismPose}=pose;
   const out=set(mechanismPose);
   // Lower the mechanical stop about the existing shaft, preserving cylinder travel.
   k.loader.rotation.z-=.008;
   const fig9=pose.yaw===160&&pose.boom===19;
   incline(tvTilt??(fig9?-45:-34));pivot.rotation.y=(tvPan??(fig9?-117:0))*Math.PI/180;
   swivel.rotation.y=(grabAzimuth??(fig9?-79:43))*Math.PI/180;
   root.updateMatrixWorld(true);return out;
 };
 // Fig. 6: the upper unit is seen in three-quarter profile. Keep the
 // independently driven tilt axis, and rotate the entire fork about its seat.
 const clamp=paint('Стяжки и полки',0x534f4a,.43,.45);
 for(const t of sides){
   panel(fork,[[-.067,.111],[.061,.111],[.041,.168],[.014,.193],[-.046,.151]],t*.166,.012,clamp,'Пята опорной вилки');
   cyl(fork,[0,.408,t*.187],.053,.009,rim,'Плечо цапфы');
   cyl(c,[-.39,0,t*.108],.012,.013,clamp,'Винт крышки камеры','x',8);
   // Photo shows a bright rear cap, a darker tire and a thin rolled rim.
   const track=s['Борт '+t];
   for(const [x,y,r] of [[-.89,.523,.135],[.86,.536,.119]]){
     const u=x<0?.117:.113;
     const ring=part(track,new T.TorusGeometry(r,.006,8,48),x<0?machined:rim,[x,y,u*t],'Завальцованный обод колеса');
     ring.userData.part='track';
   }
   for(const x of [-.63,-.246,.152]){
     panel(track,[[x-.096,.513],[x+.093,.513],[x+.073,.46],[x+.029,.373],[x-.027,.373],[x-.071,.463]],t*.045,.015,light,'Светлая опора балансира');
     box(track,[x,.487,t*.062],[.165,.019,.036],rim,'Полка опоры балансира');
     for(const dx of [-.051,.051])cyl(track,[x+dx,.466,t*.062],.008,.014,clamp,'Крепление опоры','z',6);
   }
   // The dark side cheek and turned lip belong to the bucket, not the lift arm.
   panel(k.scoop,[[-.083,.177],[.328,.018],[.487,-.215],[-.055,-.139]],t*.754,.006,clamp,'Наружный лист щеки ковша');
   wire(k.scoop,[[-.1,.207,t*.755],[.117,.129,t*.755],[.343,.037,t*.755],[.456,-.13,t*.755],[.53,-.239,t*.755]],.009,rim,'Обкатанная кромка щеки');
   // Pins remain on the moving boom even when the head turns.
   for(let j=1;j<=3;j++){
     const x=-.3725*j,y=.08575*j,z=t*(.19-.0165*j);
     panel(k.boom,[[x-.055,y],[x,y+.018],[x+.055,y-.016],[x+.012,y-.056],[x-.016,y-.05]],z,.008,light,'Косынка решётчатой стрелы');
     cyl(k.boom,[x,y-.019,z+t*.008],.01,.01,rim,'Крепёж раскоса','z',6);
   }
 }
 // Loom and narrow housing visible on the forward face of the mast.
 box(turn,[.324,.893,.018],[.085,.102,.41],clamp,'Передняя накладка стойки');
 wire(turn,[[.323,.92,.16],[.384,.796,.19],[.325,.683,.189],[.351,.53,.192],[.326,.383,.169],[.295,.217,.151],[.216,.127,.133]],.009,black,'Бортовой спуск жгута');
 for(const y of [.205,.526,.806])box(turn,[.329,y,.183],[.059,.018,.036],rim,'Прижим на стойке');
 for(const o of s['Рама и округлый кожух'].children)if(o.name==='Боковой щит под платформой'){
   o.scale.y=.61;o.position.y+=.23;
 }
 // Figure 6: the pale rear cover is nearly flush. The outer flanges rotate
 // with the wheels. The webs and the front idler bracket stay on the frame.
 for(const t of sides){
   const track=s['Борт '+t];
   for(const wheel of track.children.filter(o=>o.isGroup)){
     if(wheel.getObjectByName('Нижний круговой элемент')){
       part(wheel,new T.TorusGeometry(.079,.0065,8,36),rim,[0,0,t*.085],'Наружная закраина катка');
       cyl(wheel,[0,0,t*.101],.019,.009,clamp,'Пыльник катка','z',12);
     }
     if(wheel.getObjectByName('Ступенчатый обод поднятого заднего колеса')){
       cyl(wheel,[0,0,t*.119],.112,.014,light,'Светлая крышка кормового колеса','z',48);
       for(const y of [-.082,.082])cyl(wheel,[0,y,t*.127],.006,.005,rim,'Фиксатор крышки колеса','z',6);
     }
   }
   panel(track,[[.239,.455],[.317,.467],[.535,.309],[.505,.248],[.44,.257],[.368,.349]],t*.015,.037,dark,'Наклонный кронштейн крайнего катка');
   panel(track,[[-.725,.421],[-.633,.473],[.378,.464],[.529,.342],[.4,.336],[.269,.378],[-.65,.365]],-t*.119,.022,clamp,'Внутренняя связь опор');
   // The pale backplate behind the drive and the two exposed journals
   // on fig. 6 are fixed to the bogie frame, clear of the rolling rims.
   panel(track,[[-.739,.545],[-.691,.598],[-.35,.59],[-.172,.525],[-.203,.401],[-.298,.397],[-.367,.45],[-.565,.438],[-.668,.39],[-.73,.421]],t*.027,.019,light,'Щиток за бортовым приводом');
   for(const x of [-.63,-.246]){
     panel(track,[[x-.069,.48],[x+.017,.46],[x+.033,.359],[x-.025,.354]],t*.056,.013,machined,'Ребро серьги балансира');
     cyl(track,[x,.338,t*.085],.031,.066,dark,'Выносная втулка балансира');
     cyl(track,[x,.338,t*.116],.032,.009,rim,'Торцевая шайба втулки');
     cyl(track,[x,.338,t*.124],.019,.008,clamp,'Головка пальца балансира','z',6);
   }
   // The light sleeve and its side ears belong above the rotating clamshell.
   panel(k.grab,[[-.068,-.066],[.054,-.074],[.078,-.162],[.042,-.276],[-.054,-.276],[-.081,-.166]],t*.093,.012,light,'Боковая накладка серьги');
   for(const y of [-.114,-.244])cyl(k.grab,[0,y,t*.103],.014,.012,rim,'Ось серьги подвеса','z',6);
 }
 // Figure 6. Keep the turntable and the boom bearings fixed. Reduce only
 // the exposed pedestal between the top plate and the camera flange.
 const drop=.127;
 for(const o of turn.children){
   if(['Нижний поворотный стакан верхней камеры','Опора верхней камеры'].includes(o.name)){
     const height=new T.Box3().setFromObject(o).getSize(new T.Vector3()).y;
     o.scale.y*=(height-drop)/height;
     o.position.y-=drop/2;
   }
   if(['Кольцевая кромка стакана камеры','Полка под щеками камеры','Верхняя часть стакана','Фланец стакана'].includes(o.name))o.position.y-=drop;
 }
 // Stretch the arch from the fixed rear seam. Keep the lettering undistorted.
 for(const o of body.children){
   if(['Арочный кожух','Торцевой лист кожуха','Завальцовка кожуха'].includes(o.name)){
     o.position.x=(o.position.x+.99)*1.165-.99;
     o.scale.x*=1.165;
   }
   if(o.userData.badge==='МВТУ'){o.position.x+=.175;o.position.y-=.066;}
 }
 // The front lip is bright in the print, with a much darker inner surface.
 for(const t of sides){
   panel(k.scoop,[[.492,-.244],[.577,-.267],[.577,-.252],[.51,-.22]],.747*t,.012,rim,'Торец сменного ножа');
   cyl(k.scoop,[.481,-.221,.758*t],.013,.009,machined,'Головка крепления ножа','z',6);
 }
 // Fig. 9. Move each lamp with its bracket, bezel, fasteners and lead.
 for(const o of chassisEye.children){
   const z=Math.abs(o.position.z);
   if(Math.abs(z-.238)<.001||(o.name==='Кабель'&&Math.abs(z-.273)<.001))
     o.position.z-=Math.sign(o.position.z)*.068;
 }
 // Some fittings were baked into their own mesh before the lamps moved.
 // Their local origins are at zero. Re-seat these using the actual centres.
 const reflector=paint('Стекло передних приборов',0xf3edda,.08,.28);
 reflector.emissive.setHex(0x443c2e);
 for(const o of chassisEye.children){
   if(o.name.startsWith('Светлый круглый диск'))o.material=reflector;
   if(!o.isMesh||!['Щека опоры круглого переднего прибора','Крепёж','Кабель'].includes(o.name))continue;
   o.geometry.computeBoundingBox();
   const z=o.geometry.boundingBox.getCenter(V()).z+o.position.z;
   if(Math.abs(Math.abs(z)-.238)<.002||Math.abs(Math.abs(z)-.273)<.002)o.position.z-=Math.sign(z)*.068;
 }
 for(const t of sides){
   const z=.17*t;
   part(chassisEye,new T.TorusGeometry(.102,.004,8,48),guidePaint,[.931,.928,z],'Лицевой обод фары').rotation.y=Math.PI/2;
   box(chassisEye,[.844,.815,z],[.096,.013,.085],rim,'Пятка опоры фары');
 }
 // Broad folds on the outboard faces of the closed clamshells, Fig. 6.
 for(const t of sides){
   const jaw=s['Ковшевая челюсть '+t];
   box(jaw,[.143*t,-.113,0],[.012,.122,.322],black,'Лицевой лист челюсти');
   for(const y of [-.051,-.171])box(jaw,[.152*t,y,0],[.015,.014,.347],dark,'Возвратный борт челюсти');
   box(jaw,[.153*t,-.111,0],[.012,.011,.327],dark,'Поперечное ребро челюсти');
   box(jaw,[.159*t,-.044,0],[.008,.005,.346],rim,'Кант верхнего сгиба');
   for(const j of sides)for(const y of [-.071,-.151])
     cyl(jaw,[.154*t,y,j*.144],.008,.01,rim,'Фиксатор листа','x',6);
 }
 // Figure 6: extend only the straight middle span, leaving the lift pivot,
 // the short cylinder and the complete distal bearing group rigid.
 const reach=.103;
 const arms=new Set(['Наружный подъёмный рычаг','Верхнее ребро подъёмного рычага','Нижняя полка рычага','Щека опоры короткого привода','Наружная щека гильзы','Крепёж']);
 for(const o of k.loader.children){
   if(o===k.scoop){o.position.x+=reach;continue}
   if(k.tiltLinks.some(link=>o===link.rod||o===link.sleeve))continue;
   if(o.position.x>.85){o.position.x+=reach;continue}
   if(!arms.has(o.name)||!o.geometry)continue;
   const geo=o.geometry.clone(),p=geo.attributes.position;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i);
     p.setX(i,x+reach*T.MathUtils.smoothstep(x,.19,.91));
   }
   geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();o.geometry=geo;
 }
 for(const link of k.tiltLinks)link.anchor.x+=reach;
 // An inclined reinforcing strap and folded lower edge show below the
 // light front cylinder on fig. 6. Keep these with the moving lift arms.
 for(const t of sides){
   panel(k.loader,[[1.136,-.205],[1.168,-.228],[1.451,-.159],[1.508,-.115],[1.477,-.113],[1.436,-.139]],t*.829,.012,dark,'Подкос проушины ковша');
   wire(k.loader,[[1.151,-.208,t*.837],[1.286,-.186,t*.837],[1.447,-.148,t*.837]],.005,rim,'Нижняя кромка подкоса');
   cyl(k.loader,[1.162,-.198,t*.831],.017,.015,machined,'Шайба подкоса','z',6);
 }
 // Re-seat the inherited cable at the lowered flange.
 const tower=turn.getObjectByName('Высокая решётчатая стойка');
 for(const cable of tower.children.filter(o=>o.name==='Кабель'&&o.geometry)){
   const geo=cable.geometry.clone(),p=geo.attributes.position;
   for(let i=0;i<p.count;i++){
     const y=p.getY(i);p.setY(i,y-drop*T.MathUtils.smoothstep(y,.98,1.27));
   }
   geo.computeBoundingBox();geo.computeBoundingSphere();cable.geometry=geo;
 }
 m.objects.length=0;root.traverse(o=>{if(o.isMesh)m.objects.push(o)});
 root.name='Мобот-Ч-ХВ · 1986 · v31';
 Object.assign(root.userData,{version:'1986-v31',geometryFrom:'1986-v30',historicalDriveVerified:false,
   evidence:'Figures 6 and 9. TV and grab azimuths are estimates. Cable route, supports and concealed details are illustrative.'});
 m.setPose(m.defaults);return m;
}
