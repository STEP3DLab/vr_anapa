import {createV42} from './model.js';
import {installExhibitHeadlights} from './models/exhibit-headlights.js';

// Реконструкция по виду перед отправкой и зимнему профилю СКТБ.
// Сохранены исходные оси кинематики и точки совмещения с фотографиями.
export function createV43(T){
 const m=createV42(T),k=m.mechanisms,P=m.parts,G=m.root;
 G.name='МОБОТ-Ч-ХВ-2 · 1987 · v43';G.userData.version='v43';
 const sides=[-1,1],tower=P.turret.getObjectByName('Узел опоры'),cameras=k.cameras;
 const boom=k.arm.children.find(o=>o.getObjectByName('Концевая ось стрелы'));
 const head=k.fingerHead,bucket=k.bucketLift,pan=k.scoopShell;
 const v=(...p)=>new T.Vector3(...p);
 function mat(label,color,metalness=.36,roughness=.39){let m=new T.MeshStandardMaterial({color,metalness,roughness});m.name=label;return m}
 const node=(p,name,pos=[0,0,0])=>{const o=new T.Group();p.add(o);o.position.set(...pos);o.name=name;return o};
 const fixings=[];
 const add=(p,g,m,name,at)=>{let o=new T.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;p.add(o);if(at)o.position.set(...at);fixings.push(o);return o};
 const box=(p,at,sz,m,n)=>add(p,new T.BoxGeometry(...sz),m,n,at);
 const rod=(p,a,b,r,m,n,seg=24)=>{let A=v(...a),B=v(...b),d=B.clone().sub(A);let o=add(p,new T.CylinderGeometry(r,r,d.length(),seg),m,n,A.lerp(B,.5).toArray());o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o};
 const drum=(p,x,y,z,r,h,m,n,axis=1,seg=48)=>{let a=[x,y,z],b=a.slice();a[axis]-=h/2;b[axis]+=h/2;return rod(p,a,b,r,m,n,seg)};
 const wire=(p,path,r,m,n)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>v(...a))),36,r,8,false),m,n);
 function plate(p,pts,z,t,m,n,hole,bev=.0025){const points=a=>a.map(q=>new T.Vector2(...q)),s=new T.Shape(points(pts));s.closePath();if(hole){const a=new T.Path(points(hole));a.closePath();s.holes.push(a)}
 return add(p,new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:!!bev,bevelSize:bev,bevelThickness:bev,bevelSegments:2}),m,n,[0,0,z-t/2])}
 const steel=mat('Холодная сталь',0x8b9092,.54,.34),bright=mat('Обточенная фаска',0xd4d6d3,.57,.28),
  alloy=mat('Литой сплав',0x656b70,.51,.42),iron=mat('Оксидированная сталь',0x33393d,.56,.39),
  black=mat('Чёрная эмаль',0x191e22,.33,.41),rubber=mat('Изоляция',0x101214,.09,.66),
  stone=mat('Серая краска',0xa7acab,.25,.44),white=mat('Слоновая кость',0xe1e3de,.17,.42),
  shell=mat('Покрытие камеры',0xd4d8d6,.34,.38),cheek=mat('Окрашенная щека ковша',0x282c2f,.27,.55),
  siding=mat('Борт рамы',0x878e91,.38,.49),paint=mat('Эмаль кожуха',0x1d242a,.25,.51);
 const ring=(p,x,y,z,r,w,material,axis=2)=>{
   let o=add(p,new T.TorusGeometry(r,w,8,40),material,'Обечайка',[x,y,z]);
   if(axis===0)o.rotation.y=Math.PI/2;if(axis===1)o.rotation.x=Math.PI/2;return o;
 };
 function pin(p,x,y,z,r,face=bright){
   const s=Math.sign(z);
   drum(p,x,y,z,r,.007,iron,'Опорная шайба',2,24);
   drum(p,x,y,z+s*.005,r*.59,.007,face,'Шестигранник',2,6);
 }
 const tint={'Поворотная опора':0xc5c8c5,'Светлая эмаль':0xe0e3df,'Тёмная лента':0x272b2e,
 'Поперечные рёбра':0x7f888b,'Тёмная эмаль':0x202428,'Светлое покрытие':0xe9ebe5,
 'Накладка':0xbabfbd,'Кромка':0x827c73,'Краска настила':0x282c2d};
 G.traverse(o=>{
   if(!o.isMesh)return;
   const col=tint[o.material.name];if(col)o.material.color.setHex(col);
   if(o.name.startsWith('Кожух с плоской'))o.material=paint;
   if(['Полка над гусеницей','Стенка бортовой рамы','Внутренняя стенка'].includes(o.name))o.material=siding;
 });
 // Подшипниковый пояс, вырезы в станине и выступающий узел поворота.
 for(const o of tower.children){
   if(o.name==='Петля над рамой')o.scale.y=.96;
   if(o.name==='Сердцевина'){o.material=alloy;o.scale.x=o.scale.z=.85}
   if(o.name==='Наружный привод наклона'){o.position.x=.286;o.position.y=1.236;o.rotation.z=-.255}
 }
 drum(tower,0,.965,0,.111,.036,iron,'Фланец в окне');
 drum(tower,0,1.04,0,.054,.125,black,'Втулка опоры');
 ring(tower,0,.89,0,.076,.006,steel,1);
 ring(tower,0,.722,0,.22,.005,bright,1);
 const dispatchFrame=node(tower,'Нижний мостик камеры');
 drum(dispatchFrame,0,.746,0,.217,.066,stone,'Высокая обечайка погона',1,72);
 ring(dispatchFrame,0,.714,0,.219,.005,alloy,1);
 box(dispatchFrame,[0,1.017,0],[.356,.09,.436],black,'Балка нижнего подвеса');
 box(dispatchFrame,[.04,.984,-.222],[.23,.016,.031],iron,'Отбортовка балки');
 for(const s of sides){
   const z=s*.217;
   plate(tower,[[.047,.815],[.071,1.102],[.158,1.133],[.169,.815]],z,.01,stone,'Косынка');
   rod(tower,[-.164,.80,z],[-.089,1.133,z],.008,bright,'Край окна');
   box(tower,[.115,.987,z+s*.009],[.108,.115,.012],steel,'Крышка люка');
   pin(tower,.113,.984,z+s*.019,.019,iron);
   for(const x of [.073,.154])for(const y of [.944,1.028])drum(tower,x,y,z+s*.017,.005,.009,bright,'Винт люка',2,6);
   for(const x of [-.14,.13])pin(dispatchFrame,x,1.012,s*.224,.012);
   box(tower,[.19,1.291,s*.196],[.067,.26,.062],black,'Распределительная коробка').rotation.z=-.07;
   plate(tower,[[.096,1.322],[.159,1.274],[.215,1.312],[.215,1.382],[.14,1.405]],s*.231,.009,alloy,'Крышка коробки');
   pin(tower,.167,1.353,s*.241,.015);
   wire(tower,[[.223,1.385,z],[.264,1.414,z],[.314,1.375,z],[.327,1.236,z],[.286,1.106,z],[.19,1.043,z]],.006,rubber,'Подвод на привод');
   wire(tower,[[.257,1.21,z],[.286,1.176,z],[.253,1.12,z],[.18,1.082,z],[.166,.969,z]],.004,steel,'Петля проводки');
   for(const y of [1.276,1.182])drum(tower,.284+(y-1.235)*.25,y,s*.148,.037,.014,iron,'Бандаж корпуса',1).rotation.z=-.255;
 }
 // На одной стороне камера опирается снизу, на другой подвешена к верхней связи.
 for(const pivot of [...cameras.children]){
   const s=Math.sign(pivot.position.z);
   if(pivot.name!=='Наклонный корпус на скобе')continue;
   pivot.scale.set(1.04,1.055,1.055);
   if(s<0){
     for(const o of [...pivot.children]){
       if(['Стойка хомута','Винт хомута','Стержень крепления','Штанга','Кабель на корпусе','Провод к хомуту'].includes(o.name))o.removeFromParent();
       if(o.name==='Широкий хомут'){o.scale.y=.52;o.material=iron}
     }
     pivot.position.set(-.021,1.278,-.331);
     const lower=node(cameras,'Литая нижняя вилка',[-.047,-.007,0]);
     plate(lower,[[-.111,1.056],[.039,1.056],[.041,1.304],[.016,1.324],[-.088,1.324],[-.113,1.295]],-.453,.018,alloy,'Фасонная наружная скоба',null,.006);
     for(const x of [-.104,.034])wire(lower,[[x,1.30,-.465],[x,1.20,-.465],[x,1.08,-.463],[x,1.055,-.423],[x,1.055,-.282]],.004,steel,'Скругление кронштейна');
     for(const y of [1.217,1.294])drum(lower,-.036,y,-.51,.0048,.008,bright,'Стопорный винт',2,6);
     for(const y of [1.153,1.138])box(lower,[-.034,y,-.473],[.137,.004,.004],alloy,'Отбортовка');
     plate(lower,[[-.107,1.055],[.039,1.055],[.039,1.168],[-.107,1.168]],-.468,.006,steel,'Накладка вилки');
     box(lower,[-.036,1.058,-.332],[.145,.025,.256],alloy,'Пята вилки');
     box(lower,[-.036,1.145,-.218],[.138,.227,.018],black,'Внутренняя опора');
     drum(lower,-.036,1.255,-.459,.064,.037,black,'Поворотный шарнир камеры',2);
     drum(lower,-.036,1.255,-.485,.051,.025,iron,'Ступица крепления',2);
     drum(lower,-.036,1.255,-.502,.041,.012,alloy,'Заглушка',2,16);
     for(const x of [-.093,.021])for(const y of [1.082,1.157,1.297])drum(lower,x,y,-.472,.005,.008,bright,'Винт скобы',2,6);
     wire(pivot,[[-.225,0,0],[-.245,.014,-.063],[-.182,-.074,-.109],[-.117,-.108,-.101],[-.03,-.185,-.037],[.066,-.213,.094]],.006,bright,'Кабель у разъёма');
   }else{
     const upright=pivot.getObjectByName('Стойка хомута');upright.scale.z=1.23;
     for(const stripe of pivot.children.filter(o=>o.name==='Контрастная полоса'))stripe.position.z+=.004;
     pin(pivot,.035,.25,.091,.023);
     box(pivot,[.035,.235,.042],[.091,.067,.062],iron,'Угольник подвеса');
     rod(pivot,[.081,.202,.04],[.081,.258,-.12],.012,steel,'Крепление верхней скобы');
   }
   for(const x of [-.183,.206])ring(pivot,x,0,0,.088,.0026,steel,0);
   for(const x of [-.173,.194])ring(pivot,x,0,0,.088,.0015,bright,0);
   drum(pivot,.255,0,0,.031,.008,black,'Бленда объектива',0);
   ring(pivot,.252,0,0,.046,.0035,steel,0);
   drum(pivot,.26,0,0,.025,.003,mat('Оптика',0x193844,.45,.11),'Просветлённое стекло',0);
   for(let j=0;j<6;j++){
     let a=j*Math.PI/3;
     drum(pivot,.242,.069*Math.sin(a),.069*Math.cos(a),.004,.006,bright,'Винт на торце',0,6);
   }
 }
 // Один набор источников на экспонат в просмотрщике и в VR.
 const kit=installExhibitHeadlights(T,m,1987,'dispatch'),rounds=[...kit.lamps];
 const supports=cameras.parent.children.filter(o=>o.name==='Кронштейн верхнего фонаря');
 for(let i=0;i<2;i++){
   let lamp=rounds[i].node,s=sides[i];
   lamp.position.set(i?.133:-.042,i?1.398:1.49,s*.25);
   lamp.quaternion.setFromUnitVectors(v(0,0,1),v(i?-1:1,-.98,.51*s).normalize());
   lamp.scale.setScalar(i?.84:.95);
   supports[i].position.set(lamp.position.x+(i?.067:-.025),1.45,.22*s);
   supports[i].scale.y=.54;
   ring(lamp,0,0,.003,.087,.004,bright);
   const reflector=lamp.getObjectByName('Обтекаемый тёмный корпус фары');
   reflector.material=mat('Лак корпуса',0x161e24,.34,.24);
   add(lamp,new T.SphereGeometry(.09,32,20,0,2*Math.PI,Math.PI/2,Math.PI/2),reflector.material,'Колпак фары',[0,0,-.003]).rotation.x=Math.PI/2;
   ring(lamp,0,0,-.014,.092,.003,iron);
 }
 const square=node(cameras.parent,'Зимний фонарь',[.13,1.5,.292]);
 square.rotation.order='YXZ';square.rotation.y=-1.15;square.rotation.x=.63;
 box(square,[0,0,-.044],[.156,.135,.098],black,'Фонарь с козырьком');
 box(square,[0,0,.005],[.149,.127,.016],steel,'Обрамление стекла');
 const lens=box(square,[0,0,.016],[.131,.108,.008],rounds[0].lens.material,'Рифлёное стекло');
 for(let i=-4;i<=4;i++)box(square,[i*.014,0,.021],[.003,.104,.003],white,'Рифление стекла');
 const winter={node:square,lens,front:lens,direction:v(0,0,1),r:.075};
 // Видимые сзади вводы и два пояска мотор-редуктора.
 for(const s of sides){
   let z=s*.157;
   const rear=tower.children.find(o=>o.name==='Наружный привод наклона'&&o.position.z*s>0);
   for(const x of [-.005,.027])drum(rear,x,.108,s*.039,.006,.005,alloy,'Винт на крышке',2,6);
   drum(rear,0,-.06,0,.026,.018,steel,'Поясок гильзы',1);
   box(tower,[.182,1.388,z],[.042,.116,.057],iron,'Внутренняя пластина стойки');
   wire(tower,[[.26,1.119,z],[.214,1.048,z],[.165,.981,z],[.093,.929,z]],.005,rubber,'Возвратный провод');
 }

 // На стреле хорошо читается просвет между верхним и нижним поясом.
 // Сохраняем тяги по обеим сторонам и убираем дублирующиеся раскосы.
 for(const o of [...boom.children]){
   if(o.name.startsWith('Поперечная стойка')||o.name.startsWith('Диагональная стойка'))o.removeFromParent();
   if(o.name==='Витой элемент над поясом')o.material=alloy;
   if(o.name==='Тяга вдоль стрелы')o.material=iron;
   if(o.name==='Муфта тяги')o.material=black;
   if(o.name==='Верхний продольный элемент стрелы')o.scale.y=.61;
   if(o.geometry?.type==='CylinderGeometry'&&o.position.x===-.57)o.material=stone;
 }
 for(const s of sides){
   let z=s*.14;
   rod(boom,[-.154,.074,z],[-1.084,-.012,z],.004,bright,'Завальцованный край пояса');
   rod(boom,[-.1,.039,z],[-1.083,-.048,z],.003,steel,'Тень под отбортовкой');
   for(const x of [-.63,-1.12]){
     let y=-.177+(-.39-x)*.107;
     pin(boom,x,y,s*.157,.02);
     ring(boom,x,y,s*.157,.017,.0028,bright);
   }
   for(const [x,y] of [[-1.11,.031],[-.61,.01],[-1.127,-.048],[-.61,-.132],[-1.458,.01]])pin(boom,x,y,s*(x===-.61?.171:.155),.014);
   wire(boom,[[-1.08,.064,z],[-1.108,.074,z],[-1.195,.049,z],[-1.37,.046,z],[-1.46,.04,z]],.004,iron,'Провод концевого узла');
   for(const x of [-1.19,-1.345])box(boom,[x,.046,z],[.012,.018,.016],steel,'Прижим');
   for(const x of [-.007,.112]){
     box(k.gripper,[x,.15,s*.036],[.031,.021,.008],stone,'Замок хомута');
     drum(k.gripper,x,.15,s*.042,.005,.006,alloy,'Стяжной винт',2,6);
   }
   for(const x of [-.085,-.39]){
     box(head,[x,0,s*.112],[.032,.174,.014],iron,'Торцевая накладка корпуса');
     for(const y of [-.082,.082])pin(head,x,y,s*.124,.014);
   }
   wire(head,[[-.094,-.044,s*.111],[-.127,-.083,s*.126],[-.278,-.088,s*.124],[-.37,-.088,s*.104]],.005,alloy,'Провод на стяжке');
 }
 for(const x of [-.034,.019,.087,.138])ring(k.gripper,x,.152,0,.034,.0021,steel,0);
 drum(k.gripper,.17,.152,0,.02,.018,steel,'Верхний штуцер',0,12);
 drum(k.gripper,.182,.152,0,.014,.012,alloy,'Пробка',0,8);
 for(const x of [-.1,-.157,-.182,-.267,-.292,-.35])ring(head,x,0,0,.0675,.003,iron,0);
 drum(head,-.389,0,0,.048,.048,steel,'Муфта основания пальцев',0,16);
 for(const link of head.children.filter(o=>o.name.startsWith('Рычаг губки'))){
   const d=Math.sign(link.position.y);
   for(const s of sides){
     rod(link,[0,0,s*.138],[-.205,.16*d,s*.138],.007,alloy,'Наружная тяга');
     pin(link,0,0,s*.145,.022);
     rod(link,[-.03,.023*d,s*.142],[-.165,.129*d,s*.142],.003,bright,'Ребро тяги');
   }
 }
 for(const finger of k.fingers){
   const g=finger.group,d=finger.side;
   for(const o of [...g.children]){
     if(o.name==='Волнистая кромка губки'||!o.name&&o.geometry?.type==='BoxGeometry')o.removeFromParent();
   }
   const outline=[[-.404,.022],[-.405,.155],[-.399,.176],[-.207,.181],[-.181,.174],[-.181,.045],[-.211,.035],[-.223,.023]];
   const teeth=[];
   for(let i=0;i<9;i++)teeth.push([-.223-i*.020,.023],[-.233-i*.020,.036]);
   teeth.push([-.403,.023]);
   const side=a=>a.map(([x,y])=>[x,y*d]);
   for(const s of sides){
     plate(g,side([...outline.slice(0,-1),...teeth]),s*.144,.021,white,'Зубчатая щека',null,.0016);
     for(const x of [-.205,-.315])pin(g,x,d*.16,s*.16,.012,alloy);
     rod(g,[-.402,.17*d,.132*s],[-.205,.17*d,.132*s],.003,steel,'Загиб пасти');
   }
   plate(g,side([...teeth,[-.403,.044],[-.223,.044]]),0,.266,alloy,'Рифлёная рабочая поверхность',null,.0008);
   for(const x of [-.248,-.385])box(g,[x,.048*d,0],[.012,.012,.269],alloy,'Ребро накладки');
 }
 // У крышки виден шов по краю и отдельный трубчатый поручень.
 for(const s of [-.651,.173]){
   wire(P.body,[[.025,.706,s],[.044,.758,s],[.088,.808,s],[.15,.843,s],[.222,.857,s],[.43,.861,s],[.63,.855,s],[.719,.828,s],[.777,.769,s],[.806,.705,s]],.004,alloy,'Кант крышки');
   box(P.body,[.415,.7,s],[.772,.01,.011],steel,'Посадочная отбортовка');
   for(const x of [.05,.221,.44,.64,.788])pin(P.body,x,.701,s*1.012,.006);
 }
 // Катки, выступающие края траков, опоры вдоль борта.
 for(const track of P.tracks.children){
   let s=Math.sign(track.position.z);
   for(const o of track.children){
     if(o.isInstancedMesh&&o.geometry.type==='BoxGeometry'){
       o.geometry=o.geometry.clone();o.geometry.scale(1.5,1.16,1.1);
       o.material=steel;
     }
     if(o.name==='Вращающийся фланец опорного катка'){
       ring(o,0,0,s*.006,.062,.0036,alloy);
       ring(o,0,0,s*.011,.041,.0029,steel);
     }
   }
   const tread=track.children.find(o=>o.name.startsWith('Отдельные траки'));
   if(tread){
     const geo=new T.CylinderGeometry(.0084,.0084,.018,10).rotateX(Math.PI/2).translate(.023,0,s*.152);
     const tips=new T.InstancedMesh(geo,steel,tread.count);
     tips.instanceMatrix=tread.instanceMatrix;tips.name='Торцы пальцев на кромке траков';
     tips.frustumCulled=false;tips.castShadow=true;tips.receiveShadow=true;track.add(tips);
   }
   plate(track,[[-.58,.42],[.64,.424],[.643,.31],[.54,.271],[-.465,.267]],s*.016,.042,iron,'Балка катков');
   box(P.body,[.008,.633,s*.675],[1.536,.023,.046],siding,'Окантовка настила');
   box(P.body,[.008,.649,s*.691],[1.54,.006,.017],steel,'Накат рамки');
   for(let j=-4;j<=4;j++)drum(P.body,j*.176,.633,s*.703,.005,.009,bright,'Крепление планки',2,6);
   for(let j=-2;j<=2;j++){
     const x=j*.182;
     pin(track,x,.357,s*.059,.014,alloy);
     plate(track,[[x-.029,.357],[x+.013,.377],[x+.067,.271],[x+.022,.258]],s*.05,.016,black,'Косынка оси катка');
   }
   wire(P.body,[[.274,.469,s*.818],[.408,.517,s*.797],[.459,.599,s*.757],[.521,.653,s*.584],[.623,.68,s*.533]],.009,rubber,'Бортовая проводка');
 }
 for(const group of [...P.body.children,...bucket.children]){
   if(!group.name.includes('привода подъёма')&&group.name!=='Наружный корпус привода наклона ковша'&&group.name!=='Короткий привод наклона у щеки')continue;
   if(!group.isGroup)continue;
   let s=Math.sign(group.position.z),long=group.name.startsWith('Наружный'),r=long?.045:.047;
   if(long)s=-s;
   const l=long?.24:group.parent===bucket?.14:.165;
   for(const x of [.051,l-.027,l]){
     ring(group,x,0,0,r,.003,alloy,0);
   }
   for(const h of [-.018,.018])drum(group,.026,h,s*.047,.006,.01,iron,'Крепёж кожуха',2,6);
   for(const h of [0,.014]){
     wire(group,[[.018,.026,s*.031],[.025,.049,s*(.054+h)],[.084,.069,s*(.065+h)],[l,.062,s*(.066+h)],[l+.053,.024,s*(.062+h)],[l+.072,-.02,s*.026]],.005,rubber,'Силовой кабель');
   }
   drum(group,.026,.039,.049*s,.012,.021,alloy,'Стяжка ввода',2,10);
 }
 for(const o of bucket.children){
   if(o.name==='Светлая отметка вокруг пальца рычага'){o.material=bright;o.scale.x=o.scale.z=1.19}
   if(o.name==='Отбортовка рычага')o.material=alloy;
 }
 for(const o of pan.children)if(o.name==='Заклёпка щеки')o.material=steel;
 for(const s of sides){
   let z=s*.866;
   ring(bucket,-.356,-.31,.875*s,.059,.0035,alloy);
   pin(bucket,-.356,-.31,.878*s,.022,alloy);
   ring(bucket,-1.395,-.213,s*.872,.043,.004,alloy);
   pin(bucket,-1.395,-.213,s*.886,.022,steel);
   wire(bucket,[[-.36,-.247,z],[-.499,-.227,z],[-.75,-.18,z],[-.835,-.155,z],[-.96,-.193,z],[-1.198,-.215,z],[-1.348,-.207,z]],.004,steel,'Загиб рычага');
   for(const [x,y] of [[-.469,-.194],[-.72,-.162],[-.836,-.181],[-1.02,-.175]])pin(bucket,x,y,z,.012);
   for(const [u,w] of [[[-.433,-.035],[-.242,.169]],[[-.242,.169],[.045,.218]]]){
     rod(pan,[...u,s*.774],[...w,s*.774],.006,cheek,'Фальц ковша');
   }
   for(let i=0;i<3;i++)drum(pan,-.205+i*.086,.168+i*.014,s*.779,.006,.009,alloy,'Заклёпка канта',2,12);
 }
 box(pan,[.052,.203,0],[.032,.02,1.519],cheek,'Усиленный край ковша').rotation.z=-.213;
 for(const o of [...pan.children].filter(o=>o.name==='Сплошная рабочая кромка')){
   o.geometry.computeBoundingBox();
   const c=o.geometry.boundingBox.getCenter(v());
   const p=node(pan,'Крепёж ножа',o.position.toArray());p.quaternion.copy(o.quaternion);
   for(let j=-4;j<=4;j++)drum(p,c.x+.016,c.y+.016,j*.161,.008,.005,steel,'Заклёпка ножа',1,8);
   box(p,[c.x-.045,c.y+.015,0],[.019,.003,1.55],steel,'Сошлифованная грань');
 }
 // Мелкий крепёж одного подвижного узла и материала — один вызов рисования.
 // Не объединяем разные звенья механизма, стекло и переключаемые детали.
 const batches=new Map();
 for(const mesh of fixings){
   const p=mesh.parent;if(!p||mesh===lens||mesh.children.length)continue;
   let key=p.id+'/'+mesh.material.id;
   if(!batches.has(key))batches.set(key,[]);
   batches.get(key).push(mesh);
 }
 for(const parts of batches.values()){
   if(parts.length<2)continue;
   const verts=[],norms=[],uvs=[],indices=[],names=new Set();
   for(const o of parts){
     names.add(o.name);o.updateMatrix();
     const g=o.geometry.applyMatrix4(o.matrix),at=g.attributes,offset=verts.length/3;
     verts.push(...at.position.array);norms.push(...at.normal.array);uvs.push(...at.uv.array);
     if(g.index){for(const i of g.index.array)indices.push(i+offset)}
     else for(let i=0;i<at.position.count;i++)indices.push(i+offset);
   }
   const g=new T.BufferGeometry();
   for(const [name,array,n] of [['position',verts,3],['normal',norms,3],['uv',uvs,2]]){
     g.setAttribute(name,new T.Float32BufferAttribute(array,n));
   }
   g.setIndex(indices);
   const merged=new T.Mesh(g,parts[0].material);
   merged.castShadow=merged.receiveShadow=true;
   merged.name=parts[0].name;merged.userData.elements=Array.from(names);
   parts[0].parent.add(merged);
   for(const o of parts){o.removeFromParent();o.geometry.dispose()}
 }
 const pose=m.adjust;
 m.adjust=(key='hero',mods={})=>{
   pose(key,mods);
   const light=key==='dispatch'||key==='p14',pair=key==='dispatch';
   if(light){
     P.tracks.traverse(o=>{if(o.material?.name==='Накладка')o.material.color.setHex(0xa7b1b2)});
   }
   k.actuatorArmHousing.scale.x*=.7;k.actuatorArmHousing.scale.z*=.7;
   k.actuatorArmScrew.scale.x*=.72;k.actuatorArmScrew.scale.z*=.72;
   const stand=tower.getObjectByName('Щека с открытым окном');
   stand.material.color.setHex(key==='p14'?0xc6b693:0xc5c8c5);
   shell.color.setHex(light?0x83898d:0xd0d6d5);
   paint.color.setHex(pair?0x575f61:0x1d2429);
   siding.color.setHex(pair?0x4b5153:0x93999a);
   cheek.color.setHex(light?0xe8ebe6:0x24292c);
   for(const pivot of cameras.children){const c=pivot.getObjectByName('Наклонный кожух');if(c)c.material=shell}
   for(let i=0;i<2;i++){rounds[i].node.visible=pair;supports[i].visible=pair}
   square.visible=!pair&&key!=='p14';dispatchFrame.visible=pair;
   kit.lamps.splice(0,kit.lamps.length,...(pair?rounds:square.visible?[winter]:[]));
   kit.profile=pair?'1987-dispatch':'1987-snow';
   G.updateMatrixWorld(true);
 };
 m.meshes.length=0;G.traverse(o=>{if(o.isMesh)m.meshes.push(o)});m.meshCount=m.meshes.length;
 m.adjust('hero');
 return m
}
