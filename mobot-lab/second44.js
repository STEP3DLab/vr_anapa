import {refineChassis87} from './running-gear87.js';
import {paintMvtu} from './mvtu.js';
// P014, А001 и два общих вида СКТБ ПР. Пропорции по фото, размеры условные.
// Работаем в локальных координатах соответствующих звеньев, все оси v43 сохранены.
export function refine87(T,m){
 const {root,parts:P,mechanisms:k}=m;
 const boom=k.distalPin.parent,head=k.fingerHead;
 const sides=[-1,1],V=(...v)=>new T.Vector3(...v);
 root.name='МОБОТ-Ч-ХВ-2 · 1987 · v44';
 Object.assign(root.userData,{version:'v44',metricScale:false});
 function color(name,c,metalness=.31,roughness=.43){
   const mat=new T.MeshStandardMaterial({color:c,metalness,roughness});mat.name=name;return mat
 }
 const light=color('Светлая эмаль стрелы',0xe8e8df,.19),bright=color('Поясок привода',0xd1d4d0,.52,.32),
       deep=color('Графитовая эмаль',0x1e2224),steel=color('Стальной кант',0x72787a,.58,.35),
       cord=color('Внешняя оплётка',0x23252a,.09,.65),tip=color('Покрытие щёк',0xe5e5dc,.18,.46),
       base=color('Диск привода',0x3c4041,.49,.43),cover=color('Крышка стойки',0xc6c7bd,.32,.41),
       insert=color('Вкладная накладка',0xc4c6bf,.34,.46),line=color('Оплётка второго ввода',0x8e9291,.14,.53);
 const mesh=(p,n,g,mat,x=0,y=0,z=0)=>{
   const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.name=n;o.castShadow=o.receiveShadow=true;p.add(o);return o
 };
 const sheet=(p,n,xy,z,t,mat,r=.0015)=>{
   const form=new T.Shape(xy.map(pt=>new T.Vector2(...pt)));form.closePath();
   return mesh(p,n,new T.ExtrudeGeometry(form,{depth:t,bevelEnabled:!!r,bevelThickness:r,bevelSize:r,bevelSegments:2}),mat,0,0,z-t/2)
 };
 const round=(p,n,x,y,z,r,h,mat,segments=24,axis='z')=>{
   const geo=new T.CylinderGeometry(r,r,h,segments);
   if(axis==='z')geo.rotateX(Math.PI/2);else if(axis==='x')geo.rotateZ(-Math.PI/2);
   return mesh(p,n,geo,mat,x,y,z)
 };
 const pipe=(p,n,pts,r,mat)=>mesh(p,n,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),32,r,8),mat);
 const box=(p,n,x,y,z,w,h,d,mat)=>mesh(p,n,new T.BoxGeometry(w,h,d),mat,x,y,z);
 // Верхняя грань концевой щеки непрерывно сужается к пальцу. Два ряда витков
 // подведены к коротким проушинам, светлый пояс проходит перед тёмной вилкой.
 for(const o of boom.children){
   if(o.name==='Витой элемент над поясом')o.material=deep;
   if(o.name==='Тяга вдоль стрелы')o.material=deep;
   if(o.geometry?.type==='CylinderGeometry'&&o.position.x===-.57)o.material=light;
 }
 for(const s of sides){
   sheet(boom,'Наружная щека оголовка',[[-1.494,.012],[-1.478,.041],[-1.397,.043],[-1.143,.041],[-1.101,.075],[-1.075,.058],[-1.105,.022],[-1.104,-.098],[-1.139,-.086],[-1.45,-.023],[-1.481,-.015]],s*.181,.009,light,.002);
   round(boom,'Бобышка вилки',-1.46,.01,.183*s,.028,.021,steel);
   round(boom,'Заплечик пальца',-1.46,.01,.197*s,.021,.009,bright);
   round(boom,'Головка болта',-1.46,.01,.205*s,.013,.008,deep,6);
   round(boom,'Опора концевой пластины',-1.119,.001,.158*s,.024,.044,steel);
   round(boom,'Крепление пружины',-1.103,.055,.185*s,.009,.012,steel,8);
   sheet(boom,'Верхняя накладка раскоса',[[-.638,.028],[-.568,.032],[-.585,-.02],[-.625,-.025]],.143*s,.01,light);
 }
 // На А001 чаши закрыты с внешней стороны. У ближней щеки P014 видны скошенная
 // пятка, наклонная кромка и два тёмных пальца. Зубья оставляем у внутреннего края.
 for(const {group:g,side:d} of k.fingers){
   const face=g.getObjectByName('Зубчатая щека');
   const oldLip=g.getObjectByName('Загиб пасти');
   if(face)face.removeFromParent();if(oldLip)oldLip.removeFromParent();
   // The front photograph shows a diagonal upper cut, then a short unbroken
   // heel below the lower pin. Keep both pin centres and the tooth contact line.
   const edge=[[-.368,.022],[-.357,.146],[-.326,.181],[-.186,.181],[-.186,.147],[-.225,.022]];
   for(let j=0;j<7;j++)edge.push([-.235-j*.020,.034],[-.245-j*.020,.022]);
   // Old merged hardware includes a flange beyond the shortened sheet.
   g.getObjectByName('Шестигранник')?.removeFromParent();
   for(const s of sides){
     sheet(g,'Скошенная зубчатая щека',edge.map(([x,y])=>[x,d*y]),s*.144,.021,tip);
   }
   sheet(g,'Задняя стенка губки',[[-.186,.181],[-.326,.181],[-.357,.146],[-.368,.022],[-.356,.022],[-.345,.141],[-.321,.168],[-.186,.168]].map(([x,y])=>[x,d*y]),0,.274,tip);
   box(g,'Внутренняя полка губки',-.291,d*.051,0,.13,.008,.268,steel);
   for(const o of g.children){
     // На нижнем пальце поперечная ось уходит под отогнутый край листа.
     if(o.geometry?.type==='CylinderGeometry'&&!o.name&&o.position.x===-.315){
       o.geometry=o.geometry.clone().scale(.73,1,.73);
     }
     if(o.name==='Опорная шайба')o.material=deep;
   }
 }
 // Более узкая наружная рамка открывает светлый привод схвата.
 for(const o of head.children){
   if(o.geometry?.type==='CylinderGeometry'&&o.position.x===-.22)o.material=bright;
   if(o.geometry?.type==='CylinderGeometry'&&o.position.x===-.23){o.scale.x=.71;o.scale.z=.71}
   if(o.name==='Торцевая накладка корпуса')o.material=deep;
 }
 round(head,'Выход штока схвата',-.44,0,0,.026,.097,bright,28,'x');
 for(const s of sides){
   pipe(head,'Подвод к захвату',[[-.135,.079,.081*s],[-.165,.098,.11*s],[-.244,.114,.117*s],[-.336,.106,.114*s],[-.382,.085,.092*s]],.0048,cord);
 }
 // The upper return loop and the diagonal lead move with the turntable.
 const tower=P.turret.getObjectByName('Узел опоры');
 pipe(tower,'Петля над поперечиной',[[.175,1.391,-.198],[.13,1.532,-.22],[.038,1.57,-.25],[-.046,1.504,-.276],[-.12,1.39,-.263],[-.177,1.335,-.206]],.007,cord);
 pipe(tower,'Отвод на скобу камеры',[[.186,1.372,-.201],[.117,1.328,-.252],[.097,1.14,-.27],[.038,1.056,-.304],[-.069,1.055,-.377]],.006,cord);
 pipe(boom,'Подвод вдоль оголовка',[[-1.463,.025,-.105],[-1.403,.159,-.103],[-1.322,.171,-.105],[-1.187,.084,-.127],[-1.11,.056,-.161]],.005,cord);
 // Корма. На P014 две ветви лежат у опорной поверхности, на зимнем
 // виде видна одна. Трасса за пределами фотографии условная.
 const tail=P.cable.getObjectByName('Свободная наружная ветвь кабеля');
 const cablePath=new T.CatmullRomCurve3([[.903,.708,-.491],[.949,.668,-.5],[.984,.532,-.505],[1.018,.305,-.523],[1.075,.188,-.545],[1.234,.152,-.601],[1.55,.151,-.68],[1.85,.151,-.717]].map(p=>V(...p)));
 if(tail){tail.geometry=new T.TubeGeometry(cablePath,64,.010,9);tail.material=cord}
 const second=pipe(P.cable,'Вторая наружная ветвь',[[.86,.753,-.442],[.909,.725,-.436],[.967,.589,-.397],[1.056,.409,-.378],[1.195,.221,-.335],[1.379,.15,-.297],[1.654,.148,-.295],[1.83,.148,-.225]],.007,line);
 round(P.cable,'Кормовой ввод',.863,.751,-.442,.018,.052,bright,16,'x');
 for(const z of [-.54,.063]){
   box(P.body,'Основание кормовой скобы',.838,.707,z,.045,.02,.055,steel);
   round(P.body,'Винт основания',.848,.724,z,.008,.014,bright,6,'y');
 }
 const post=round(P.body,'Выступ над кормовой дугой',.833,.843,-.26,.014,.101,light,16,'y');
 // Борта. Тонкие зазоры между звеньями сохраняются при любом положении гусеницы.
 for(const track of P.tracks.children){
   const s=Math.sign(track.position.z);
   const link=track.children.find(o=>o.name.startsWith('Отдельные траки'));
   if(link){link.geometry=link.geometry.clone().scale(1.075,1,1)}
   for(const o of track.children){
     if(o.isInstancedMesh&&o.geometry.type==='BoxGeometry')o.material=bright;
     if(o.name==='Вращающийся фланец опорного катка'){
       for(const rim of o.children)if(rim.name==='Обечайка')rim.material=deep;
     }
   }
   const end=track.getObjectByName('Наружная крышка заднего приводного колеса');
   const disc=end.getObjectByName('Сплошной торец задней крышки');disc.material=base;
   round(end,'Внешний круг крышки',0,0,.011*s,.102,.008,base,48);
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4+.19;
     round(end,'Крепёж периферии',.093*Math.cos(a),.093*Math.sin(a),s*.018,.006,.008,steel,6)
   }
   sheet(track,'Переднее плечо внутренней стенки',[[-.804,.425],[-.775,.384],[-.5,.209],[-.444,.235],[-.44,.345],[-.661,.46]],-.063*s,.036,deep);
   sheet(track,'Опора кормовой полуоси',[[.537,.317],[.627,.238],[.799,.409],[.736,.483],[.55,.388]],-.063*s,.034,deep);
   const rocker=track.getObjectByName('Косынка оси катка');
   if(rocker)rocker.material=deep;
   const lift=P.body.children.find(o=>o.name==='Кожух бортового привода подъёма'&&s*o.position.z>0);
   // The cylindrical jacket is exposed on the dispatch print. Keep its axis
   // and the end housing. A flat cover across the entire sleeve hid its outline.
   lift.getObjectByName('Светлая наружная гильза привода').material=light;
   for(const x of [.065,.171])round(lift,'Обжимной поясок привода',x,0,0,.052,.012,steel,28,'x');
   box(lift,'Планка крепления ввода',.052,.007,.046*s,.03,.063,.014,insert);
   round(lift,'Ввод кабеля привода',.06,.029,.053*s,.016,.018,steel,12);
   pipe(lift,'Петля за крышкой',[[.06,.03,s*.06],[.093,.052,s*.088],[.19,.07,s*.096],[.263,.043,s*.08],[.265,.004,s*.019]],.005,cord);
 }
 // Дальняя гильза видна над рычагом на снимке перед отправкой. Её шток
 // продолжает двигаться по той же оси, меняется только наружная оболочка.
 const far=k.bucketLift.children.find(o=>o.name==='Короткий привод наклона у щеки'&&o.position.z>0);
 const near=k.bucketLift.getObjectByName('Наружный корпус привода наклона ковша');
 const capFar=far.getObjectByName('Светлая наружная гильза привода');
 capFar.geometry=capFar.geometry.clone().scale(1,1.43,1);
 box(far,'Коробка привода наклона',.059,-.041,0,.088,.054,.072,insert);
 for(const [p,s] of [[near,1],[far,-1]]){
   box(p,'Наружная крышка коробки',.044,.049*s,.04,.073,.052,.008,bright);
   for(const a of [.014,.075])round(p,'Винт крышки',a,.032*s,.045,.004,.006,steel,6);
 }
 for(const o of tower.children)if(o.name==='Крышка люка'||o.name==='Косынка')o.material=cover;
 for(const o of tower.children.filter(o=>o.name==='Наружный привод наклона')){
   const s=Math.sign(o.position.z);
   box(o,'Боковая колодка привода наклона',.04,.104,.018*s,.077,.081,.082,light);
   for(const x of [.02,.06])round(o,'Наружная втулка крепления',x,.105,.061*s,.008,.01,steel,8);
 }
 // The winter profile and the rear three-quarter view show opposite cheeks.
 paintMvtu(T,P.body);
 const signs=P.body.children.filter(o=>o.name==='Светлый знак на торце кожуха');
 let winterMark=true;
 const setTool=k.setWorkTool;
 k.setWorkTool=tool=>{
   const active=setTool(tool);
   if(active==='gripper')for(const sign of signs)sign.visible=winterMark;
   return active;
 };
 // The side view of the winter vehicle shows the crown rising towards
 // the turret. Warp the shell and its trim together in body coordinates.
 const roofRise=x=>.053-.046*Math.max(0,Math.min(1,(x-.52)/.29));
 for(const o of P.body.children){
   if(o.name.startsWith('Кожух с плоской')||o.name==='Кант крышки'){
     const geo=o.geometry.clone(),pos=geo.attributes.position;
     o.updateMatrix();
     const inverse=o.matrix.clone().invert();
     for(let i=0;i<pos.count;i++){
       const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrix);
       v.y+=roofRise(v.x)*Math.max(0,(v.y-.695)/.173);
       v.applyMatrix4(inverse);pos.setXYZ(i,v.x,v.y,v.z);
     }
     geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();o.geometry=geo;
   }
   if(o.name==='Светлый знак с лучом на верхней крышке')o.position.y+=.053;
   if(o.name==='Светлый знак на торце кожуха'){o.position.y-=.023;o.position.x-=.017;}
 }
 // Two visible ribs and the cable gland on the near housing, photo 4.
 for(const camera of k.cameras.children.filter(o=>o.name==='Наклонный корпус на скобе')){
   const side=Math.sign(camera.position.z);
   round(camera,'Ступица крышки под разъём',-.215,0,0,.068,.018,cover,32,'x');
   round(camera,'Вывод в торце корпуса',-.232,0,0,.022,.035,deep,12,'x');
   pipe(camera,'Петля за корпусом',[[-.248,0,0],[-.278,.036,.03*side],[-.236,.115,.084*side],[-.144,.145,.096*side],[.038,.177,.083*side]],.005,cord);
 }
 // Profile of the exposed sleeve, viewed from the left track in the snow.
 const sleevePaint=color('Эмаль привода ковша',0xd6d9d4,.14,.53);
 const wallPaint=color('Светлая грань стойки',0xc6c8c0,.18,.58);
 for(const o of near.children)if(o.name.startsWith('Светлая гильза')||o.name.includes('прямоугольная крышка'))o.material=sleevePaint;
 for(const x of [.058,.203])round(near,'Тонкая обойма гильзы',x,0,0,.048,.009,steel,28,'x');
 for(const t of sides){
   sheet(tower,'Отогнутая стойка окна',[[-.187,.789],[-.1,1.124],[-.074,1.115],[-.144,.817],[.171,.817],[.173,.789]],.23*t,.012,wallPaint);
   for(const x of [-.148,-.055,.046,.138])round(tower,'Заклёпка нижней отбортовки',x,.804,.241*t,.006,.009,steel,8);
 }
 head.scale.x=1.21;
 const hubs=[],backs=[];
 P.tracks.traverse(o=>{
   if(['Торец ступицы','Светлый центр закрытого диска','Светлая круглая крышка заднего колеса'].includes(o.name))hubs.push(o);
 });
 for(const {group} of k.fingers)backs.push(group.getObjectByName('Задняя стенка губки'));
 const hubPaint=color('Диски катков',0x777976,.36,.53);
 const paint=P.body.children.find(o=>o.name.startsWith('Кожух с плоской')).material;
 // The winter profile shows daylight above the roller arms. Keep the
 // upper rails and corner gussets, removing the continuous lower skirts.
 for(const o of P.body.children){
   if(['Внутренняя стенка','Стенка бортовой рамы'].includes(o.name))o.visible=false;
 }
 const axle=color('Сталь балансира',0x636964,.46,.54);
 for(const track of P.tracks.children){
   const s=Math.sign(track.position.z);
   sheet(P.body,'Стенка бортовой рамы',[[-.775,.579],[.75,.579],[.68,.39],[.565,.345],[.489,.425],[-.5,.425],[-.642,.361],[-.712,.399]],s*.51,.054,steel);
   sheet(P.body,'Внутренний лонжерон',[[-.72,.521],[.724,.513],[.679,.429],[-.699,.426]],s*.49,.04,deep);
   const carrier=track.getObjectByName('Балка катков');
   if(carrier)carrier.visible=false;
   sheet(track,'Пояс подвески',[[-.59,.424],[.63,.425],[.56,.375],[-.55,.375]],s*.014,.038,axle);
   for(const o of track.children.filter(o=>o.name==='Вращающийся фланец опорного катка')){
     const x=o.position.x,y=o.position.y;
     sheet(track,'Плечо оси катка',[[x-.085,.386],[x-.035,.4],[x+.033,y+.018],[x+.01,y-.021],[x-.028,y-.018]],s*.034,.026,deep);
     const band=new T.TorusGeometry(.07,.003,6,36);
     // A continuous dark rim surrounds a solid light centre on the dispatch print.
     round(o,'Наружный пояс катка',0,0,.012*s,.069,.009,deep,36);
     round(o,'Круглая крышка катка',0,0,.021*s,.035,.01,hubPaint,32);
     mesh(o,'Кромка катка',band,axle,0,0,.016*s);
     mesh(o,'Отгиб крышки катка',new T.TorusGeometry(.034,.0018,6,32),axle,0,0,.025*s);
   }
   const end=track.getObjectByName('Наружная крышка заднего приводного колеса');
   mesh(end,'Наружная отбортовка диска',new T.TorusGeometry(.104,.006,8,48),steel,0,0,.018*s);
   // The shadow between the wheels is interrupted by the upper suspension ears.
   sheet(track,'Нижний пояс рамы',[[-.554,.318],[-.432,.364],[.527,.364],[.664,.319],[.613,.233],[-.48,.232]],s*.008,.028,deep);
   for(const x of [.502,.148,-.215]){
     sheet(track,'Щека балансира',[[x-.109,.31],[x-.036,.389],[x+.026,.397],[x+.117,.31]],s*.048,.02,deep);
     round(track,'Ось балансира',x,.368,s*.066,.019,.016,base);
     round(track,'Шестигранник оси',x,.368,s*.078,.009,.009,steel,6);
   }
 }
 // The broad face on A001 has two dark pin ends and a narrow, folded heel.
 for(const {group:g,side:d} of k.fingers)for(const s of sides){
   for(const x of [-.205,-.315]){
     round(g,'Центр оси щеки',x,d*.16,.165*s,.006,.003,steel,6);
   }
   sheet(g,'Отбортовка пятки',[[-.357,.146*d],[-.326,.181*d],[-.186,.181*d],[-.186,.17*d],[-.321,.17*d],[-.349,.14*d]],s*.155,.008,bright);
 }
 for(const s of sides)box(head,'Боковая планка привода',-.08,0,s*.118,.14,.026,.012,steel);
 // Front winter view. Keep the two asymmetric camera suspensions together
 // with their housings. Only the estimated console extensions differ.
 const yoke=k.cameras.getObjectByName('Литая нижняя вилка');
 yoke.position.add(V(.008,.025,-.072));
 box(k.cameras,'Проставка под нижней вилкой',-.075,1.076,-.251,.107,.025,.13,steel);
 box(k.cameras,'Удлинитель верхнего подвеса',.085,1.454,.309,.096,.04,.235,deep);
 const plugPaint=color('Эмаль торцевой панели',0xd6d8d2,.18,.51);
 // Bare metal at the back cap and clamp on the photographed TV housings.
 for(const camera of k.cameras.children.filter(o=>o.name==='Наклонный корпус на скобе')){
   const side=Math.sign(camera.position.z);
   camera.position.add(side<0?V(.008,.025,-.072):V(-.020,.003,.101));
   if(side>0)camera.rotation.z=-.29;
   // Rounded rectangular connector plate, viewed from the cable side.
   const plate=sheet(camera,'Торцевая пластина разъёма',
     [[-.098,-.029],[-.077,-.054],[.077,-.054],[.098,-.029],[.098,.029],[.077,.054],[-.077,.054],[-.098,.029]],0,.009,plugPaint,.005);
   plate.rotation.y=Math.PI/2;plate.position.x=-.231;
   box(camera,'Колодка кабельного ввода',-.244,0,.014*side,.019,.067,.032,deep);
   for(const z of [-.077,.077]){
     round(camera,'Стопор торцевой пластины',-.239,.006,z,.008,.006,steel,12,'x');
   }
   round(camera,'Гнездо у колодки',-.241,-.016,.055*side,.012,.008,base,16,'x');
   pipe(camera,'Отвод от колодки',[[-.251,.012,.014*side],[-.272,.062,.024*side],[-.227,.113,.055*side],[-.102,.123,.066*side]],.004,cord);
   for(const x of [-.172,-.127]){
     const lip=mesh(camera,'Буртик заднего пояса',new T.TorusGeometry(.093,.003,6,40),bright,x);
     lip.rotation.y=Math.PI/2;
   }
   for(const t of sides){
     round(camera,'Зажим кожуха',.034,.105,t*.068,.012,.023,steel,12);
   }
 }
 const sideplate=color('Боковины под настилом',0x908d87);
 for(const o of P.body.children)if(o.name==='Стенка бортовой рамы'&&o.visible)o.material=sideplate;
 // The front photograph shows the rod between the lower crosshead and jaw links.
 const jacket=head.children.find(o=>o.geometry?.type==='CylinderGeometry'&&o.position.x===-.22);
 const darkJacket=color('Чернение корпуса привода',0x303738,.52,.33);
 round(head,'Поясок под траверсой',-.345,0,0,.072,.012,base,32,'x');
 for(const s of sides){
   box(head,'Опора тяги у траверсы',-.365,.084*s,.087,.039,.022,.024,steel);
   round(head,'Ось тяги у траверсы',-.365,.084*s,.103,.008,.012,bright,12);
 }
 // On the front view the terminal cylinder, guide rails and flexible lead
 // project beyond the dark crosshead. Keep them on their respective pivots.
 const terminal=k.gripper;
 // The exposed stem is narrower than its end band. Keep the shoulder
 // concentric with the inherited trunnion and carry the cable to its end.
 const stem=terminal.getObjectByName('Верхняя втулка');
 stem.scale.x*=.74;stem.scale.z*=.74;
 round(terminal,'Нижний колпак гильзы',-.13,.152,0,.033,.014,steel,28,'x');
 round(terminal,'Кант нижнего колпака',-.138,.152,0,.03,.004,bright,28,'x');
 pipe(terminal,'Жгут от торца втулки',[[.185,0,0],[.212,-.018,.011],[.171,-.061,.046],[.054,-.082,.071],[.003,-.104,.092]],.004,steel);
 const lead=terminal.getObjectByName('Подвод к боковому цилиндру');
 if(lead)lead.removeFromParent();
 round(terminal,'Надставка штуцера',.195,.152,0,.015,.025,steel,12,'x');
 round(terminal,'Ввод на конце гильзы',.211,.152,0,.011,.014,deep,8,'x');
 pipe(terminal,'Петля питания над штуцером',[[.216,.152,0],[.239,.15,.009],[.238,.143,.037],[.213,.14,.054],[.11,.113,.067],[.065,.044,.104],[.018,-.015,.113]],.005,cord);
 for(const s of sides){
   for(const x of [-.018,.113]){
     round(terminal,'Винт фланца бокового цилиндра',x,.154,.039*s,.007,.012,steel,6);
   }
   round(terminal,'Внешний торец оси вилки',0,0,.175*s,.019,.012,steel,24);
   round(terminal,'Гайка проушины вилки',0,0,.184*s,.011,.009,bright,6);
   // Upper beam: the saddle spans the gap between the spring seat and cheek.
   sheet(boom,'Косынка крепления пружины',[[-1.149,.032],[-1.114,.07],[-1.082,.071],[-1.079,.047],[-1.116,.016]],.164*s,.017,steel);
   round(boom,'Палец крепления пружины',-1.103,.055,.168*s,.013,.043,bright,16);
   pipe(boom,'Загиб нижней полки оголовка',[[-1.449,-.021,.187*s],[-1.327,-.041,.187*s],[-1.203,-.067,.187*s],[-1.137,-.083,.187*s]],.0033,bright);
   for(const x of [-.117,-.309]){
     box(head,'Направляющая гильзы',x,.081*s,.088,.103,.015,.012,steel);
   }
 }
 // The lead follows the rotating head instead of spanning the wrist joint.
 pipe(head,'Подвод от нижней траверсы',[[-.366,.085,.097],[-.417,.072,.1],[-.45,.048,.07],[-.473,-.016,.057],[-.479,-.031,.02]],.004,bright);
 // Stand photograph: two spaced dark bands on the suspended cylinder,
 // with a short rolled hood over the optical end.
 const suspended=k.cameras.children.find(o=>o.name==='Наклонный корпус на скобе'&&o.position.z>0);
 const strap=color('Лента наружного кожуха',0x727274,.43,.45);
 for(const x of [-.143,.161]){
   round(suspended,'Лента наружного кожуха',x,0,0,.090,.016,strap,40,'x');
 }
 const hood=mesh(suspended,'Тонкий козырёк кожуха',
   new T.CylinderGeometry(.09,.09,.045,40,1,true,Math.PI,Math.PI),light,.235);
 hood.rotation.z=-Math.PI/2;
 hood.material=light.clone();hood.material.side=T.DoubleSide;
 box(suspended,'Скоба под корпусом',.044,-.093,0,.084,.013,.126,deep);
 sheet(suspended,'Наружная щека подвеса',[[.006,-.096],[.068,-.096],[.072,.19],[.058,.253],[.02,.253],[.003,.179]],.091,.012,deep);
 round(suspended,'Втулка верхнего подвеса',.038,.243,.094,.021,.022,steel,20);
 round(suspended,'Крепление верхнего подвеса',.038,.243,.108,.011,.01,bright,6);
 const applyChassis=refineChassis87(T,m,{box,round,mesh,pipe,sheet,color,steel,bright,deep,cord,light});
 const bracket=k.bucketLift.children.filter(o=>o.name==='Открытая обойма разгрузочной пружины');
 const change=m.adjust;
 m.adjust=(key='hero',mods={})=>{
   change(key,mods);
   applyChassis(key);
   const bench=key==='a1',photo=key==='dispatch'||key==='p14';
   const winter=key==='snow'||key==='hero';
   jacket.material=bench?darkJacket:winter?steel:bright;
   winterMark=winter||bench;
   for(const o of signs)o.visible=winterMark;
   for(const o of backs)o.material=winter?steel:tip;
   for(const o of hubs)o.material=hubPaint;
   hubPaint.color.setHex(photo?0xb3b4ac:bench?0x877966:0x626461);
   second.visible=photo||bench;post.visible=photo||key==='snow';
   post.material=photo?light:deep;
   tip.color.setHex(bench?0xd9dcd5:0xeaebe5);
   light.color.setHex(bench?0xe0d4bd:0xe6e8e4);
   base.color.setHex(bench?0x9b806c:winter?0x434744:0x1c2023);
   cover.color.setHex(bench||key==='p14'?0xc6b693:0xc2c5c3);
   paint.color.setHex(key==='dispatch'?0x565c5f:0x1c1e26);
   sideplate.color.setHex(winter||bench?0x908d87:0x505357);
   for(const o of bracket)o.material=bench||key==='snow'?steel:deep;
   for(const o of P.tracks.children){
     const rear=o.getObjectByName('Светлая круглая крышка заднего колеса');
     if(rear&&bench)rear.material=base;

   }
   root.updateMatrixWorld(true)
 };
 m.meshes.length=0;root.traverse(o=>{if(o.isMesh)m.meshes.push(o)});
 // A scale estimate from P015, in metres per scene unit. The original posture is unspecified.
 const physical=.747;
 root.userData.metersPerUnit=physical;
 root.userData.reference='P015 · Мобот-Ч-2 · 2,2 × 1,1 × 1,4 м. Поза на карточке не указана. Оценочный масштаб.';
 P.cable.traverse(o=>{if(o.isMesh&&/Свободная наружная ветвь|Вторая наружная ветвь/.test(o.name))o.userData.trailing=true});
 m.envelope=()=>{
  root.updateMatrixWorld(true);
  const a=new T.Box3(),v=new T.Vector3(),w=new T.Matrix4(),local=new T.Matrix4();
  root.traverseVisible(o=>{
   if(!o.isMesh||o.userData.trailing||o.material.opacity===0||o.material.colorWrite===false)return;
   const p=o.geometry.attributes.position;
   for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
    w.copy(o.matrixWorld);
    if(o.isInstancedMesh){o.getMatrixAt(j,local);w.multiply(local)}
    for(let i=0;i<p.count;i++)a.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(w));
   }
  });
  const d=a.getSize(v).multiplyScalar(physical);return [d.x,d.z,d.y]
 };
 m.meshCount=m.meshes.length;m.adjust('hero');return m;
}
