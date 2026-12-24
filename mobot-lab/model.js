
import {makeMobotV41} from './models/mobot-engineering-v41-wheel-faces.js';
export const poses={
snow:{yaw:180,arm:-1,wrist:90,claw:4,bucket:0,tip:0,track:0},
dispatch:{yaw:0,arm:0,wrist:90,claw:7,bucket:12,tip:3,track:0},
p14:{yaw:180,arm:0,wrist:90,claw:6,bucket:29,tip:0,track:0},
hero:{yaw:180,arm:-1,wrist:90,claw:4,bucket:0,tip:0,track:0}};
const calibrations={"p14":{"t":[-0.18111124057160394,1.085076070720539,0],"up":[0.0009404360931400202,0.9908533557246586,0.13493977556353545],"dir":[0.10345180189218144,0.1341194105539599,-0.9855504595899283],"dist":5.840602525453002,"fov":23.409823819204593,"scale":325.6056188532548,"pose":{"yaw":190.8139526926604,"arm":-4.536329783864435,"wrist":93.11384912493253,"roll":-19.17204622622857,"claw":-0.3551866382907101,"bucket":29.32592295734359,"tip":7.4479641695539165,"track":0}},"dispatch":{"t":[-0.31802683292254613,1.0712380645497088,0],"up":[0.01415240986547295,0.984193665466767,0.17652914249519533],"dir":[0.10520757760201449,0.17410114237994426,-0.9790914961519758],"dist":12.61543510271696,"fov":10.008840980701411,"scale":342.177963527841,"pose":{"yaw":4.323031798366391,"arm":0.15654860746507482,"wrist":84.30987419150266,"roll":14.076158602551384,"claw":16.61999962800198,"bucket":12.219064019657521,"tip":-9.809715226763457,"track":0}},"snow":{"t":[-0.4209058996338837,0.9275271053031235,0],"up":[0.011425495765655023,0.9943663106328774,0.1053807303299266],"dir":[-0.11806568505119071,0.10599194389336565,-0.9873328728666428],"dist":17.57843332193669,"fov":8.071666755347513,"scale":288.6510677759018,"pose":{"yaw":179.9407063180525,"arm":1.7405090844736026,"wrist":97.69710585728284,"roll":30.263995013688763,"claw":-10.13723347414331,"bucket":-6.739740025103608,"tip":14.651344246277517,"track":0}}};
export const previous={"p14":{"t":[-0.22578340487685858,1.126255487288928,0],"up":[-0.006691951098100656,0.9956887710370252,0.09251534478819703],"dir":[0.07488827612493762,0.09275661984681274,-0.9928685489900609],"fov":15.953084499846627,"dist":9.067161260286605,"pose":{"yaw":177.15983544118197,"arm":-4.668378989461058,"wrist":80.02003510616062,"roll":57.6,"claw":1.4126644867069715,"bucket":23.136094106214617,"tip":-1.8067657430339232,"track":0}},"dispatch":{"t":[-0.3199028150506259,1.0859077887195396,0],"up":[0.009649515176160809,0.9951544228620784,0.09784968837410266],"dir":[0.04667925645977526,0.09729927493167709,-0.9941598956476433],"fov":3.1759287105593117,"dist":39.64868939276168,"pose":{"yaw":-4.4796969965459095,"arm":2.164588924662668,"wrist":93.23098463648633,"roll":57.6,"claw":21.473884023406207,"bucket":9.958055919619714,"tip":-14.49740421431906,"track":0}}};
export function camFor(T,key,w,h,old=false){
 const q=(old&&previous[key])||calibrations[key];
 if(q){const c=new T.PerspectiveCamera(q.fov,w/h,.05,100),t=new T.Vector3(...q.t);c.position.copy(t).addScaledVector(new T.Vector3(...q.dir),q.dist);c.up.set(...q.up);c.lookAt(t);c.updateMatrixWorld();return c}
if(key==='a1'){
 const t=new T.Vector3(-.21404,1.16863,0),c=new T.PerspectiveCamera(18.05495,1000/722,.01,50);
 c.position.copy(t).addScaledVector(new T.Vector3(-.43749423,.1994733,-.87681765),7.65404);
 c.up.set(.09718061,.97986285,.17442683);c.lookAt(t);c.updateMatrixWorld();return c;
}
let c=new T.OrthographicCamera(-w/690,w/690,h/690,-h/690,.01,50);const target=new T.Vector3(-.2,1.145,0);
c.position.copy(target).add(new T.Vector3(...(key==='hero'?[-4,2,-7]:[0,1.7,-10])));c.lookAt(target);c.updateMatrixWorld();return c;
}
export function lightRig(T,R,S){
R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;
S.add(new T.HemisphereLight(0xfaffff,0xb5b2b5,1.49));
for(const [col,int,x,y,z] of [[0xfff2dc,2.25,-3,6,-4],[0xe1eeff,1.7,2,3,4],[0xffffff,.65,3,1,-5]]){let l=new T.DirectionalLight(col,int);l.position.set(x,y,z);S.add(l)}}
export const archive={
 a1:{yaw:195,arm:3.08,wrist:96.4,claw:-5.66,bucket:1.88,tip:-.27,roll:28.28,track:0},
 snow:{yaw:180,arm:1.8,wrist:94,claw:-3.9,bucket:-8.25,tip:8,roll:-21,track:0},
 dispatch:{yaw:0,arm:.54,wrist:91.86,claw:6.53,bucket:12.1,tip:-7.9,roll:9.8,track:0},
 p14:{yaw:180,arm:.59,wrist:92.82,claw:.38,bucket:24.5,tip:7.6,roll:-8.7,track:0},
 hero:{yaw:189,arm:.9,wrist:94,claw:-1,bucket:1.88,tip:1.1,roll:15,track:0}
};
for(const [k,p] of Object.entries(calibrations))archive[k]=p.pose;
export function createV42(T){
 const m=makeMobotV41(T),k=m.mechanisms,P=m.parts,G=m.root,base=P.turret,deg=Math.PI/180;
 G.name='МОБОТ-Ч-ХВ-2 · 1987 · v42';G.userData={version:'v42',source:'Фотографии СКТБ ПР и архив А. Ф. Батанова',metricScale:false,description:'Внешний вид по фотографиям. Компоновка внутренних узлов и расположение шарниров условны.'};
 const v=(...p)=>new T.Vector3(...p);
 function mat(label,color,metalness=.36,roughness=.39){let m=new T.MeshStandardMaterial({color,metalness,roughness});m.name=label;return m}
 const black=mat('Тёмная эмаль',0x1d1e25,.27,.54),iron=mat('Воронёная сталь',0x393b42,.48,.51),
 ink=mat('Оболочка',0x151519,.15,.49),silver=mat('Сплав',0xbab8af,.58,.32),cream=mat('Светлая эмаль',0xd4c6ac,.23,.42),
 bright=mat('Светлое покрытие',0xe6e4dc,.19,.39),tin=mat('Поворотная опора',0xb7a780,.41,.45),
 grey=mat('Серая эмаль',0x848592,.35,.33),metal=mat('Сталь',0x747378,.64,.31),blue=mat('Защитное стекло',0x182635,.25,.12),
 belt=mat('Тёмная лента',0x383333,.21,.59),cleat=mat('Поперечные рёбра',0x94887a,.53,.44),
 hood=mat('Кожух',0x20222e,.23,.52),wheel=mat('Накладка',0xd3c7ac,.44,.34),bladeM=mat('Кромка',0xb09a83,.53,.37);
 const node=(p,name,pos=[0,0,0])=>{const o=new T.Group();p.add(o);o.position.set(...pos);o.name=name;return o};
 const add=(p,g,m,name,at)=>{let o=new T.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;p.add(o);if(at)o.position.set(...at);return o};
 const box=(p,at,sz,m,n)=>add(p,new T.BoxGeometry(...sz),m,n,at);
 const rod=(p,a,b,r,m,n,seg=24)=>{let A=v(...a),B=v(...b),d=B.clone().sub(A);let o=add(p,new T.CylinderGeometry(r,r,d.length(),seg),m,n,A.lerp(B,.5).toArray());o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o};
 const drum=(p,x,y,z,r,h,m,n,axis=1,seg=48)=>{let a=[x,y,z],b=a.slice();a[axis]-=h/2;b[axis]+=h/2;return rod(p,a,b,r,m,n,seg)};
 const wire=(p,path,r,m,n)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>v(...a))),36,r,8,false),m,n);
 function plate(p,pts,z,t,m,n,hole,bev=.0025){const points=a=>a.map(q=>new T.Vector2(...q)),s=new T.Shape(points(pts));s.closePath();if(hole){const a=new T.Path(points(hole));a.closePath();s.holes.push(a)}
 return add(p,new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:!!bev,bevelSize:bev,bevelThickness:bev,bevelSegments:2}),m,n,[0,0,z-t/2])}
 const recolor=(p,f)=>p.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;let n=f(o,o.name,o.geometry.type,o.material.color.getHexString());if(n)o.material=n}});
 const kill=o=>{if(o)o.removeFromParent()};
 const sides=[-1,1];
 // Remove the deep generic body blocks and close the visible side walls behind each row of wheels.
 for(const o of [...P.body.children]){
   if (o.name==='Кожух с плоской вершиной и скруглёнными плечами'){
   let a=o.geometry.attributes.normal,p=o.geometry.attributes.position;
   for(let j=0;j<p.count;j++)if(Math.abs(a.getZ(j))<.015&&p.getY(j)>.707){
    let n=v((p.getX(j)-Math.max(.275,Math.min(.572,p.getX(j))))/.058,(p.getY(j)-.706)/.022,0).normalize();a.setXYZ(j,n.x,n.y,n.z)
   }
  }
   if(o.name==='Светлый знак на торце кожуха'){
     o.geometry=o.geometry.clone();o.geometry.computeBoundingBox();
     let d=o.geometry.boundingBox.getCenter(v());o.geometry.translate(-d.x,-d.y,0).scale(1.40,1.35,1).translate(d.x-.048,d.y+.013,0)
   }
   if(o.geometry?.type==='BoxGeometry'&&[.708,.682].includes(o.position.y))kill(o);
   if(o.name.includes('панель с поперечной')){o.position.y=.686;o.scale.y=.44}
   if(o.name.startsWith('Плоская крышка')){o.position.y=.695;o.scale.y=.41}
   if(o.name==='Крепёж · пакет body')o.position.y-=.08;
   if(o.geometry?.type==='CylinderGeometry'&&o.position.y===.65)kill(o);
   if(o.name.startsWith('Зона поперечных'))o.visible=false;
 }
 recolor(P.body,(o,n,t,c)=>n.includes('знак')?null:n.startsWith('Кожух с плоской')?hood:n.includes('дуга')?bright:n.includes('пружин')||c==='252a29'?ink:n.includes('гильз')||n.includes('крышка привода')?silver:n.includes('отбортовка под')?metal:n.includes('Крепёж')?metal:black);
 recolor(P.mechanics,()=>black);
 const caps=[],rims=[];
 recolor(P.tracks,(o,n,t,c)=>{
  if(n.startsWith('Выпуклая')||n.startsWith('Светл')||n.startsWith('Периферийн')){caps.push(o);return wheel}
  if(o.isInstancedMesh&&t==='ExtrudeGeometry')return n.startsWith('Закруглённые')?silver:belt;
  if(o.isInstancedMesh&&t==='BoxGeometry')return cleat;
  if(t==='TorusGeometry'){rims.push(o);return iron}
  return n.startsWith('Уступ')||n.startsWith('Видимая опора')?iron:black
 });
 for(const s of sides){
   plate(P.body,[[-.72,.521],[.724,.513],[.714,.413],[.57,.263],[-.474,.265],[-.721,.39]],s*.49,.04,black,'Внутренняя стенка');
   plate(P.body,[[-.775,.579],[.75,.579],[.68,.39],[.51,.302],[-.46,.302],[-.705,.39]],s*.51,.055,iron,'Стенка бортовой рамы');
   box(P.body,[0,.615,s*.625],[1.55,.028,.115],black,'Полка над гусеницей');
   box(P.body,[.013,.494,s*.538],[1.16,.013,.018],metal,'Линия стыка борта');
   for(let i=-2;i<=2;i++)drum(P.body,i*.23,.458,s*.552,.012,.018,metal,'Бортовое крепление',2,6);
   for(const hub of P.tracks.children[s===1?1:0].children.filter(o=>o.name==='Вращающийся фланец опорного катка')){
    drum(hub,0,0,s*.008,.047,.009,black,'Обод гнезда',2);
    let face=drum(hub,0,0,s*.014,.035,.005,wheel,'Торец ступицы',2);caps.push(face);
    const rivets=node(hub,'Крепёж ступицы');
    for(let i=0;i<6;i++)drum(rivets,.029*Math.cos(i*Math.PI/3),.029*Math.sin(i*Math.PI/3),s*.018,.0042,.0045,metal,'Головка',2,6)
   }
 }
 // Replacement lower yoke. Its centre and the distal point still use the same turntable axis.
 const cameras=k.cameras;
 for(const o of [...base.children])if(o!==k.armFixed&&o!==cameras)kill(o);
 cameras.clear();
 const tower=node(base,'Узел опоры',[.06,0,0]);
 drum(tower,0,.708,0,.226,.022,silver,'Нижнее кольцо',1,80);
 drum(tower,0,.741,0,.194,.052,black,'Беговая дорожка',1,80);
 drum(tower,0,.772,0,.22,.026,tin,'Верхнее кольцо',1,80);
 drum(tower,0,.852,0,.087,.16,tin,'Сердцевина',1);
 drum(tower,0,.941,0,.082,.022,black,'Поясок сердцевины');
 for(let i=0;i<12;i++)drum(tower,.207*Math.sin(i*Math.PI/6),.73,.207*Math.cos(i*Math.PI/6),.009,.035,metal,'Болт опоры',1,6);
 box(tower,[0,.786,0],[.353,.015,.422],tin,'Основание стойки');
 for(const s of sides){
  const z=s*.202;
  plate(tower,[[-.177,.788],[.179,.788],[.168,1.129],[.09,1.162],[-.092,1.162]],z,.016,tin,'Щека с открытым окном',[[-.13,.823],[-.058,1.106],[.068,1.106],[.045,.823]]);
  box(tower,[0,.794,z+s*.01],[.361,.017,.058],tin,'Отбортованная пята открытой стойки');
  for(let i=0;i<4;i++)drum(tower,-.128+.084*i,.808,z+s*.026,.009,.012,metal,'Крепление пяты',1,6);
  box(tower,[.115,.981,z+s*.011],[.109,.115,.009],tin,'Накладка стойки');
  drum(tower,.116,.99,z+s*.018,.014,.01,black,'Гнездо пальца',2);
  plate(tower,[[.12,1.07],[.196,1.10],[.228,1.444],[.201,1.481],[.165,1.446]],z,.024,black,'Задняя щека');
  box(tower,[.055,1.436,z],[.35,.023,.037],black,'Верхняя связь');
  rod(tower,[-.095,1.087,z],[-.099,1.436,z],.014,black,'Передняя стойка');
  rod(tower,[.005,1.11,z],[.195,1.433,z],.011,iron,'Косая связь');
  plate(tower,[[-.107,1.112],[.128,1.086],[.172,1.16],[.169,1.25],[.10,1.291],[-.071,1.237]],z,.023,black,'Проушина оси стрелы');
  drum(tower,0,1.18,s*.224,.055,.027,metal,'Подшипник',2);
  drum(tower,0,1.18,s*.241,.036,.009,iron,'Крышка подшипника',2);
  drum(tower,0,1.18,s*.248,.012,.009,silver,'Головка пальца',2,6);
 }
 drum(tower,0,1.18,0,.04,.47,black,'Ось стрелы',2);
 for(const x of [-.093,.207])box(tower,[x,1.428,0],[.027,.026,.429],iron,'Поперечина');
 wire(tower,[[.087,.93,-.08],[.095,.966,.10],[-.04,1.01,.179],[-.079,1.058,.13],[0,1.10,.083]],.0048,cream,'Провод под осью');
 wire(tower,[[.1,1.248,.03],[.087,1.474,.029],[.063,1.569,.035],[.017,1.6,.028],[-.023,1.553,.02],[-.047,1.437,.025]],.006,black,'Петля над рамой');
 for(const s of sides){
   wire(tower,[[-.065,.856,s*.119],[-.097,.946,s*.173],[-.054,1.006,s*.186],[-.015,.974,s*.194],[.006,.908,s*.189],[.045,.898,s*.188],[.077,1.096,s*.18]],.0045,bright,'Кабель в окне опоры');
   wire(tower,[[-.106,.845,s*.178],[-.082,.995,s*.184],[-.028,1.084,s*.185],[.044,1.05,s*.181],[.06,.933,s*.18],[.026,.914,s*.168]],.0058,ink,'Жгут в окне опоры');
  }
 const housings=[],marks=[];
 for(const s of sides){
  let z=s*.331;
  let pivot=node(cameras,'Наклонный корпус на скобе',[s>0?.055:.012,s>0?1.245:1.253,z]);
  pivot.rotation.z=(s>0?-.465:-.47);
  let shell=drum(pivot,.012,0,0,.088,.433,cream,'Наклонный кожух',0,64);housings.push(shell);
  for(const x of [-.195,.217])drum(pivot,x,0,0,.091,.012,silver,'Обод крышки',0);
  drum(pivot,-.211,0,0,.08,.012,metal,'Торец у разъёма',0);
  drum(pivot,.233,0,0,.082,.014,ink,'Тёмный торец',0);
  drum(pivot,.245,0,0,.056,.019,black,'Внутреннее кольцо',0);
  drum(pivot,.254,0,0,.038,.005,blue,'Стекло',0);
  drum(pivot,-.222,0,0,.021,.025,black,'Разъём',0);
  drum(pivot,.037,0,0,.095,.073,black,'Широкий хомут',0);
  box(pivot,[.035,.137,s*.071],[.072,.26,.026],black,'Стойка хомута');
  for(let j=0;j<3;j++)marks.push(plate(pivot,[[.0,.035+j*.083],[.071,.063+j*.083],[.071,.104+j*.083],[.0,.075+j*.083]],s*.085,.002,bright,'Контрастная полоса',null,0));
  drum(pivot,.035,.25,s*.055,.014,.074,silver,'Винт хомута',2,12);
  rod(pivot,[.035,.252,s*.043],[.035,.252,-s*.128],.017,black,'Стержень крепления');
  rod(pivot,[.035,.085,0],[.035,.25,0],.017,iron,'Штанга');
  wire(pivot,[[-.225,0,0],[-.244,.025,s*.045],[-.211,.082,s*.109],[-.149,.08,s*.126],[-.095,.058,s*.124],[-.052,.106,s*.121],[-.017,.20,s*.106],[.015,.26,s*.097],[.03,.259,s*.045]],.0058,bright,'Кабель на корпусе');
  wire(pivot,[[-.226,0,0],[-.253,-.034,s*.036],[-.22,-.072,s*.082],[-.146,-.069,s*.108],[-.09,-.052,s*.11],[-.064,.044,s*.102],[-.03,.136,s*.094],[.022,.213,s*.087]],.0041,ink,'Провод к хомуту');
  for(let side of [-1,1]){
    drum(pivot,.037+side*.037,0,0,.096,.004,metal,'Кант хомута',0);
    drum(pivot,-.213,0,side*.06,.006,.008,silver,'Крепление кабельного разъёма',0,6)
  }
  rod(tower,[.174,1.427,s*.208],[.22,1.444,s*.288],.023,iron,'Консоль поперечины');
  const adjuster=node(tower,'Наружный привод наклона',[.23,1.218,s*.148]);adjuster.rotation.z=-.286;
  drum(adjuster,0,.042,0,.033,.21,silver,'Гильза регулятора');
  box(adjuster,[.018,.109,0],[.071,.061,.076],cream,'Коробка выводов');
  drum(adjuster,0,-.102,0,.015,.113,metal,'Шток');
  wire(adjuster,[[.04,.10,0],[.068,.06,.03],[.053,-.09,.047],[-.06,-.172,.043]],.005,ink,'Наружный провод');
 }
 const boom=k.arm.children.find(o=>o.getObjectByName('Концевая ось стрелы'));
 recolor(boom,(o,n,t,c)=>{if(t==='TubeGeometry')return ink;
 if(n.includes('хомут')||c==='454d4b'&&t==='ExtrudeGeometry'||n.includes('Крепёж'))return black;
 return n.includes('ось')?metal:cream});
 for(const o of [...boom.children]){
   if(o.name==='Верхний продольный элемент стрелы'){o.scale.y=.52;o.scale.z=.69}
   if(o.geometry?.type==='TubeGeometry'&&o.geometry.parameters.radius===.0075){
     const path=o.geometry.parameters.path;
     const start=path.points[0],end=path.points.at(-1);
     const A=v(-.04,.067-.04*.092+.098,start.z),B=v(-1.08,.067-1.08*.092+.098,start.z);
     const dir=B.clone().sub(A),u=v(0,0,1).cross(dir).normalize(),pts=[];
     for(let i=0;i<=600;i++){let t=i/600,phi=2*Math.PI*t*48;pts.push(A.clone().lerp(B,t).addScaledVector(u,.022*Math.cos(phi)).addScaledVector(v(0,0,1),.022*Math.sin(phi)))}
     o.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(pts),600,.0049,6,false);o.name='Витой элемент над поясом';
   }
   if(o.geometry?.type==='CylinderGeometry'&&Math.abs(o.geometry.parameters.radiusTop-.023)<.0001){o.material=black;o.scale.x*=.4;o.scale.z*=.4}
   if(o.name.includes('стойка открытой')||o.name.includes('стойка боковой'))o.scale.y*=.75;
   if(o.name==='Длинный наружный цилиндр у пяты стрелы')o.scale.set(1,.76,.76);
 }
 k.actuatorArmHousing.material=black;k.actuatorArmScrew.material=silver;
 for(const s of sides){
  rod(boom,[-.18,-.206,s*.137],[-1.414,-.071,s*.137],.008,black,'Тяга вдоль стрелы');
  rod(boom,[-.18,-.206,s*.137],[-.18,-.15,s*.118],.013,metal,'Посадка у пяты');
  rod(boom,[-1.414,-.071,s*.137],[-1.455,0,s*.118],.010,black,'Проушина на конце тяги');
  for(const x of [-.63,-1.12])drum(boom,x,-.177+(-.39-x)*.107,s*.137,.019,.033,metal,'Муфта тяги',2,16)
 }
 k.fingerHead.scale.set(1.122,1.108,1);
 recolor(k.gripper,(o,n,t,c)=>{
   if(n.includes('бокового цилиндра')||n.includes('край хомута')||n.includes('Волнистая')||n.includes('Боковой цилиндр'))return bright;
   if(n.includes('накладка подвижного')||n.includes('стержня')||n.includes('Тёмный')||t==='TubeGeometry')return ink;
   if(t==='BoxGeometry'&&o.parent.name.startsWith('Широкая'))return silver;
   if(c==='8e9795'&&t==='CylinderGeometry'&&o.geometry.parameters.radiusTop>.038)return silver;
   return black;
 });
 for(const ob of k.fingerHead.children){
  if(ob.geometry?.type==='TubeGeometry')ob.visible=false;
}
wire(k.fingerHead,[[-.11,.086,-.035],[-.15,.129,-.05],[-.23,.15,-.043],[-.339,.118,-.051],[-.367,.085,-.064]],.006,black,'Ввод на корпусе');
for(let o of [...k.gripper.children]){
    if(o.geometry?.type==='TubeGeometry'&&!o.name)kill(o);
    if(o.name==='Наружная петля у сменной головки')kill(o);
    if(o.geometry?.type==='CylinderGeometry'&&o.geometry.parameters.radiusTop===.083)o.scale.set(.68,1,.68);
 }
 wire(k.gripper,[[.15,.15,.01],[.206,.145,.028],[.2,.087,.04],[.12,.071,.087],[.076,-.004,.122],[.014,-.038,.111]],.005,bright,'Подвод к боковому цилиндру');
 drum(k.gripper,.106,.0,0,.032,.151,black,'Верхняя втулка',0);
 drum(k.gripper,.18,0,0,.033,.007,iron,'Поясок втулки',0);
 for(const z of [-.151,.151]){drum(k.gripper,0,0,z,.025,.016,silver,'Наружная обойма шарнира',2);drum(k.gripper,0,0,z*1.068,.012,.008,black,'Палец головки',2,8)}
 for(let i=0;i<2;i++)drum(k.fingerHead,-.17-.11*i,0,0,.07,.018,metal,'Бандаж привода',0);
 // Attach the lever to the six-head flange, retain the calibrated tilt linkage and pan.
 const bucket=k.bucketLift,pan=k.scoopShell;
 for(const o of [...bucket.children]){
   if(!o.name&&(o.geometry?.type==='ExtrudeGeometry'||o.geometry?.type==='CylinderGeometry'&&o.position.x===0))kill(o);
   if(o.name==='Фигурная проушина бокового рычага')kill(o);
 }
 for(const s of sides){
   const z=.835*s;
   plate(bucket,[[-.49,-.232],[-.49,-.157],[-.45,-.158],[-.435,-.237]],z,.045,iron,'Тыльная опора пружины');
   plate(bucket,[[-.754,-.203],[-.754,-.122],[-.718,-.123],[-.694,-.215]],z,.045,black,'Передняя опора пружины');
   plate(bucket,[[-1.044,-.237],[-1.051,-.123],[-1.012,-.119],[-.96,-.232]],z,.035,black,'Связь цапфы и рычага');
   rod(bucket,[-.359,-.25,z],[-.359,-.162,z],.029,black,'Шейка коромысла');
   plate(bucket,[[-.287,-.131],[-.31,-.111],[-.337,-.128],[-.361,-.218],[-.492,-.223],[-.632,-.203],[-.75,-.181],[-.815,-.149],[-.862,-.145],[-.998,-.208],[-1.307,-.224],[-1.390,-.17],[-1.428,-.19],[-1.43,-.244],[-1.396,-.27],[-1.021,-.277],[-.663,-.304],[-.386,-.35],[-.34,-.35],[-.298,-.314]],z,.046,black,'Профилированный рычаг погрузчика');
   wire(bucket,[[-.366,-.30,z+s*.025],[-.65,-.26,z+s*.025],[-.83,-.193,z+s*.025],[-1.02,-.246,z+s*.025],[-1.395,-.244,z+s*.025]],.008,iron,'Отбортовка рычага');
   drum(P.body,-.113,.38,s*.716,.047,.236,iron,'Стационарная цапфа рычага',2);
   drum(P.body,-.113,.38,s*.813,.069,.026,black,'Внутренняя накладка шарнира',2);
   box(P.body,[-.113,.432,s*.675],[.103,.149,.041],iron,'Опора цапфы');
 }
 const lightPan=[],tracks=P.tracks;
 recolor(bucket,(o,n,t,c)=>n.includes('гильз')||n.includes('крышка привода')||n.includes('Светлая отметка')||n.includes('верхняя прямоугольная')||n.includes('Верхняя прямоугольная')||n.includes('Шток')?silver:n.includes('пружин')?metal:n.includes('пальц')&&c==='8e9795'?metal:black);
 recolor(pan,(o,n,t,c)=>{
  if(n.includes('торец')||n.includes('конец оси'))return metal;
  if(n.includes('кромка')||n.includes('фаска'))return bladeM;
  lightPan.push(o);return black
 });
 for(const s of sides){
   for(const [x,y] of [[.026,.198],[-.028,.189],[-.144,.128],[-.24,.064],[-.26,-.033],[-.34,-.021],[-.075,-.086]])drum(pan,x,y,s*.777,.006,.009,metal,'Заклёпка щеки',2,12);
 }
 // Chassis width is a fit from the three-quarter view. Never scale the swivel axes with it.
 const flat=mat('Краска настила',0x212229,.12,.68);
 for(const o of P.body.children)if(o.name.includes('крышка переднего'))o.material=flat;
 const panSteel=mat('Контактная поверхность',0x58453a,.35,.61);
 const heel=pan.children.filter(o=>o.geometry?.type==='BoxGeometry'&&!o.name).slice(0,2);
 for(const o of [...pan.children])if(o.name.startsWith('Продольная полоса'))o.visible=false;
 for(let s of sides){
    wire(k.gripper,[[0,.013,s*.157],[.06,.032,s*.167],[.089,-.012,s*.152],[.071,-.061,s*.129],[0,-.05,s*.116]],.0055,s>0?bright:black,'Петля у концевого шарнира');
    drum(k.gripper,0,0,s*.168,.018,.014,silver,'Шайба',2);
    drum(k.gripper,0,0,s*.178,.009,.009,metal,'Торец оси',2,6);
 }
 const hull=node(G,'Ходовая, рама и погрузчик');
 for(const o of [...G.children])if(o!==hull&&o!==k.turntable)hull.add(o);
 hull.scale.z=.67;
 m.hull=hull;
 m.adjust=(key='hero',mods={})=>{
  const p={...archive[key],...mods},light=key==='dispatch'||key==='p14';
  k.fingerHead.rotation.x=p.roll*deg;
  bucket.position.set(-.113,.38,0).sub(v(-.356,-.31,0).applyAxisAngle(v(0,0,1),-p.bucket*deg));
  k.setPose(p);
  for(const cap of caps)cap.material=light?wheel:iron;
  for(const rim of rims)rim.material=light?iron:metal;
  P.tracks.traverse(o=>{if(o.name==='Крепёж ступицы')o.visible=!light});
  for(const stripe of marks)stripe.visible=key==='p14'&&stripe.parent.position.z>0;
  for(const shell of housings)shell.material=light?grey:cream;
  for(const panel of lightPan)panel.material=light?bright:black;for(const o of heel)if(!light)o.material=panSteel;
  P.body.traverse(o=>{if(o.name==='Светлый знак на торце кожуха')o.visible=!light&&o.position.z<0});
  G.updateMatrixWorld(true);m.pose=p;m.key=key;
 };
 m.adjust('hero');m.meshes=[];G.traverse(o=>{if(o.isMesh)m.meshes.push(o)});m.meshCount=m.meshes.length;
 k.auditBucketPose=()=>{const inv=new T.Matrix4().copy(G.matrixWorld).invert();let floor=Infinity;
   pan.traverseVisible(o=>{if(!o.isMesh)return;const b=o.geometry.attributes.position,M=inv.clone().multiply(o.matrixWorld),t=v();for(let i=0;i<b.count;i++)floor=Math.min(floor,t.fromBufferAttribute(b,i).applyMatrix4(M).y)});
   return {minClearanceScene:floor-.14,potentialGroundCrossing:floor<.139}
 };return m
}
