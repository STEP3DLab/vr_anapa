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
   machined=paint('Обработанная сталь',0xc3bfb3,.62,.34),smoke=paint('Рабочая поверхность ковша',0x78726e,.5,.5);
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
 // Mount: an offset fork supported on a separate circular seat. Attach the
 // upper lead to the movable mount, the lower portion to the column.
 const c=s['Верхний цилиндрический корпус камеры'];
 const pivot=add(turn,new T.Group(),[.091,1.245,0],'Поворот камеры на опорном стакане');
 root.updateMatrixWorld(true);
 for(const o of [...turn.children]){
   if([c.name,'Монтажный короб','Основание поворотной вилки','Крепёж'].includes(o.name))pivot.attach(o);
   if(o.name==='Кабель')o.visible=false;
 }
 for(const o of pivot.children)o.position.add(V(-.193,.09,-.126));
 const cap=pivot.getObjectByName('Монтажный короб');
 cap.material=light;
 cyl(pivot,[0,.012,0],.109,.028,dark,'Поворотная обойма','y');
 cyl(pivot,[0,.029,0],.114,.008,machined,'Полка обоймы','y');
 box(pivot,[-.13,.064,-.08],[.38,.07,.243],dark,'Выносная плита опоры');
 for(const t of sides){
   panel(pivot,[[-.24,.059],[-.051,.059],[-.028,.105],[-.131,.135],[-.23,.131]],-.16+t*.105,.012,rim,'Боковина опоры');
   cyl(pivot,[-.082,.091,-.16+t*.115],.013,.011,dark,'Болт опоры','z',6);
 }
 wire(pivot,[[-.265,.28,-.291],[-.369,.234,-.265],[-.344,.119,-.224],[-.229,.028,-.136],[-.07,.009,-.058]],.007,black,'Петля питания камеры');
 wire(turn,[[.068,1.215,-.097],[.073,1.101,-.203],[.155,1.014,-.26],[.268,.816,-.254],[.25,.573,-.237],[.207,.21,-.205]],.009,black,'Жгут на стойке');
 // Split the tapered shell at its roll seams. The original LatheGeometry
 // contains a normal discontinuity where the cylindrical collar meets the cone.
 const shell=c.getObjectByName('Профилированный корпус верхней камеры');
 const profile=[[-.312,.003],[-.308,.086],[-.295,.129],[-.279,.152],[-.257,.157],[-.116,.157],[-.101,.165],[-.093,.165],[-.086,.145],[-.068,.137],[-.018,.117],[.034,.105],[.056,.102],[.213,.101],[.258,.112],[.331,.145],[.36,.149],[.366,.148],[.366,.128],[.326,.122]];
 shell.geometry=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),56);
 shell.scale.set(1,1,1);shell.position.set(0,.007,0);shell.rotation.z=-Math.PI/2;
 // Keep the original suspension length, jaw pivots and driven links. Only
 // the stationary side and lower members are reprofiled.
 const swivel=k.grab.getObjectByName('Посадка рамки на подвес');
 const frame=s['Открытая рамка грейфера'];
 for(const o of frame.children){
   if(o.name==='Раскос обоймы')o.visible=false;
   if(o.name==='Наклонная стойка рамки'){o.scale.x*=1.22;o.scale.z*=1.2}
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
 for(const o of k.scoop.children)if(o.name==='Гнутый лист ковша')o.material=smoke;
 box(k.scoop,[.544,-.263,0],[.041,.023,1.499],machined,'Светлая кромка ножа');
 // Fairlead and external cable. The hidden return path remains unknown.
 const body=s['Рама и округлый кожух'];
 for(const o of body.children)if(o.name.startsWith('Кабель, видимая'))o.visible=false;
 cyl(body,[-.984,.666,.435],.041,.025,dark,'Горловина кабельного вывода','x');
 for(let i=0;i<4;i++)cyl(body,[-.995-i*.011,.666,.435],.033-i*.003,.012,i===0?rim:black,'Обжимная втулка','x');
 wire(body,[[-1.031,.666,.435],[-1.119,.634,.435],[-1.205,.429,.435],[-1.285,.213,.412],[-1.458,.149,.395],[-1.65,.137,.312]],.011,black,'Наружный кабель связи');
 const set=m.setPose.bind(m);
 m.setPose=(pose={})=>{
   const {tvPan,grabAzimuth,...mechanismPose}=pose;
   const out=set(mechanismPose);
   const fig9=pose.yaw===160&&pose.boom===29.514;
   pivot.rotation.y=(tvPan??(fig9?-73:0))*Math.PI/180;
   swivel.rotation.y=(grabAzimuth??(fig9?10:48))*Math.PI/180;
   root.updateMatrixWorld(true);return out;
 };
 m.objects.length=0;root.traverse(o=>{if(o.isMesh)m.objects.push(o)});
 root.name='Мобот-Ч-ХВ · 1986 · v31';
 Object.assign(root.userData,{version:'1986-v31',geometryFrom:'1986-v30',historicalDriveVerified:false,
   evidence:'Figures 6 and 9. TV and grab azimuths are estimates. Cable route, supports and concealed details are illustrative.'});
 m.setPose(m.defaults);return m;
}
