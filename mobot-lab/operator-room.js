import * as T from './engine/three.module.min.js';

const metal=new T.MeshStandardMaterial({color:0x68756d,roughness:.55,metalness:.32});
const black=new T.MeshStandardMaterial({color:0x29332e,roughness:.8});
function box(parent,size,position,material){
  const o=new T.Mesh(new T.BoxGeometry(...size),material);o.position.set(...position);parent.add(o);return o;
}
function face(parent,w,h,r,depth,x,y,z,material){
  const s=new T.Shape(),a=-w/2,b=-h/2,c=w/2,d=h/2;
  s.moveTo(a+r,b);s.lineTo(c-r,b);s.quadraticCurveTo(c,b,c,b+r);s.lineTo(c,d-r);s.quadraticCurveTo(c,d,c-r,d);
  s.lineTo(a+r,d);s.quadraticCurveTo(a,d,a,d-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);
  const o=new T.Mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:5}),material);
  o.position.set(x,y,z);parent.add(o);return o;
}
function label(parent,w,h,x,y,z,{ink='#e9ecdb',paper='#263630',weight='bold'}={}) {
  const canvas=document.createElement('canvas');canvas.width=Math.max(128,Math.round(w/h*96));canvas.height=96;
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  mesh.position.set(x,y,z);parent.add(mesh);
  let last;
  return value=>{
    if(value===last)return;last=value;
    ctx.fillStyle=paper;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.font=weight+(value.length<2?' 94px sans-serif':' 67px sans-serif');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
    ctx.fillText(value,canvas.width/2,50,canvas.width-12);texture.needsUpdate=true;
  };
}
function glass(texture,geometryOverride=null){
  const geometry=geometryOverride||new T.PlaneGeometry(.625,.472,32,24),p=geometry.attributes.position;
  if(!geometryOverride)for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),v=Math.abs(y/.236),u=x/.3125;
    p.setXYZ(i,x*(1-.063*v**8),y*(1-.041*u**8),.014*(1-u*u)*(1-v*v));
  }
  const material=new T.ShaderMaterial({uniforms:{feed:{value:texture}},toneMapped:false,
    vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform sampler2D feed; varying vec2 tex;
    void main(){
      vec3 rgb=texture2D(feed,tex).rgb;
      float light=dot(rgb,vec3(.2126,.7152,.0722));
      vec2 edge=(tex-.5)*2.;
      float shade=1.-.13*dot(edge,edge);
      float scan=1.-.045*cos(tex.y*900.)*clamp(1.-fwidth(tex.y)*190.,0.,1.);
      gl_FragColor=vec4((vec3(.016,.023,.017)+light*vec3(1.,1.075,.93))*shade*scan,1.);
      #include <colorspace_fragment>
    }`});
  return new T.Mesh(geometry,material);
}
import {makeConsole} from './console44.js';
export function createRoom(textures) {
  // Keep the reconstruction separate from all training overlays. The XR seat
  // moves every table, its cables, shadows and the operator controls together.
  const {scene:studio,setDose,screens,controls:levers,closeCamera}=makeConsole(T,textures);
  const scene=new T.Scene(),station=new T.Group();scene.name='Пост оператора';
  scene.background=new T.Color(0x46534d);scene.add(station);
  for(const o of [...studio.children])if(o.isLight)scene.add(o);else station.add(o);
  const wall=new T.MeshStandardMaterial({color:0x475149,roughness:1}),plaster=new T.MeshStandardMaterial({color:0x9e9787,roughness:1});
  box(station,[8,.08,8],[0,-.042,-.6],wall);
  for(const [size,pos] of [[[7,.95,.09],[0,.47,-1.6]],[[.09,.95,6],[-2.6,.47,0]],[[.09,.95,6],[2.6,.47,0]]])box(station,size,pos,wall);
  box(station,[7,2.6,.09],[0,2.25,-1.6],plaster);
  for(const x of [-2.6,2.6])box(station,[.09,2.6,6],[x,2.25,0],plaster);
  box(station,[7,.13,7],[0,3.5,-.7],plaster);
  box(station,[5.2,.023,.03],[0,.95,-1.545],metal);
  screens.forEach((s,i)=>{
    s.name=['Ходовой телевизор','Телевизор захвата','Обзорный телевизор'][i];
    s.userData.action='screen'+i;
    // Preserve the curved CRT geometry and its separate glare layer.
    s.material.dispose();
    s.material=glass(textures[i],s.geometry).material;
  });
  let year=1986;
  const originalAngles=screens.map(s=>s.parent.rotation.y);
  function setYear(value) {
    year=value;
    screens.forEach((screen,i)=>{
      screen.parent.rotation.y=(year===1987?originalAngles:[.09,.018,-.09])[i];
    });
  }
  // Supplemental control strips on the front edges are explicitly marked
  // as educational controls. The photographed panels stay unobscured.
  const guide=new T.Group();guide.position.set(0,1.744,-.19);station.add(guide);guide.visible=false;
  label(guide,1.32,.055,0,-.31,0)('Курок — кнопки и ТВ   ·   Левый стик — движение');
  const help=label(guide,1.32,.055,0,-.371,0);
  const controls=[],labels={};
  const material=new T.MeshStandardMaterial({color:0x303730,roughness:.6});
  function rail(x,y,z,w) {
    const o=new T.Group();o.position.set(x,y,z);o.rotation.x=-.48;station.add(o);
    face(o,w,.144,.009,.016,0,0,-.017,material);
    return o;
  }
  const left=rail(-.404,.606,.569,.819),right=rail(.544,.574,.688,.767);
  function key(parent,id,caption,x,y,w,h=.053,family='normal'){
    const color=family==='stop'?0xb95131:family==='quiet'?0xbdbba8:0x3b5749;
    const surface=new T.MeshStandardMaterial({color,roughness:.57,emissive:0});
    face(parent,w+.006,h+.006,.005,.004,x,y,0,black);
    const b=face(parent,w,h,.005,.009,x,y,.006,surface);b.userData.action=id;
    const quiet=family==='quiet';
    const draw=label(b,w*.92,h*.72,0,0,.0097,{ink:quiet?'#132922':'#fff5d9',paper:family==='stop'?'#a3432d':quiet?'#b5b7a6':'#31483e'});
    draw(caption);labels[id]=draw;controls.push(b);
  }
  const row=(parent,y,items)=>items.forEach(([id,title,x,w,style])=>key(parent,id,title,x,y,w,.051,style));
  row(left,.031,[['forward','↑',-.344,.098],['left','←',-.232,.098],['reverse','↓',-.12,.098],
    ['right','→',-.008,.098],['rate','Темп ×1',.126,.142,'quiet'],['stop','СТОП',.303,.176,'stop']]);
  row(left,-.031,[['previous','‹',-.344,.098,'quiet'],['next','›',-.008,.098,'quiet'],
    ['less','−',.138,.166],['more','+',.319,.149]]);
  const jointLabel=label(left,.224,.043,-.176,-.031,.003);
  row(right,.031,[['year','К машине',-.274,.186,'quiet'],['headlights','Фары',-.085,.166],
    ['dusk','Сумерки',.103,.182],['reset','Сброс',.287,.16,'quiet']]);
  row(right,-.031,[['exit','Весь пост',.272,.192,'quiet']]);
  const readout=label(right,.528,.045,-.1,-.031,.003,{ink:'#d9e5b3',paper:'#20362d',weight:'600'});
  const tips={forward:'Вперёд',reverse:'Назад',left:'Влево',right:'Вправо',year:'Сменить машину',
    stop:'Стоп',reset:'Вернуть машину на исходную позицию',rate:'Темп движения',headlights:'Фары',dusk:'Освещение',
    more:'Двигать механизм +',less:'Двигать механизм −',next:'Следующий механизм',previous:'Предыдущий механизм',
    screen0:'Ходовая камера',screen1:'Камера захвата',screen2:'Общий вид',desk:'Весь пост',exit:'Весь пост'};
  const jointNames={arm:'Стрела',boom:'Стрела',claw:'Схват',grab:'Грейфер',bucket:'Подъём ковша',loader:'Подъём ковша',yaw:'Поворот',tip:'Наклон ковша',wrist:'Кисть'};
  const jointId=k=>year===1987?k:({claw:'grab',arm:'boom',bucket:'loader',wrist:'grab'}[k]||k);
  function tooltip(id) {
    if(!id)return '';
    if(id.startsWith('joint/')){const [,key,act]=id.split('/');return jointNames[key]+(act==='more'?' +':' −')}
    return tips[id]||'';
  }
  const proxies=[];
  // Pick either half of a lever with the mouse or either tracked controller.
  for(const lever of levers){
    const {mesh,action,kind}=lever,host=mesh.parent;
    const horizontal=['turn','yaw','tip','claw'].includes(action);
    const count=action==='reset'||action==='mode'?1:2;
    for(let i=0;i<count;i++){
      const sign=i===0?-1:1;
      const w=kind==='lever'?60:kind==='slider'?29:40,d=kind==='lever'?62:kind==='slider'?82:34;
      const pick=box(host,[w/(horizontal?count:1),8,d/(horizontal?1:count)],
        [horizontal?sign*w/4:0,kind==='lever'?22:11,horizontal||count===1?0:sign*d/4],mesh.material);
      pick.visible=false;
      pick.userData.update=()=>{
        pick.userData.action=action==='track'?(i?'reverse':'forward'):action==='turn'?(i?'right':'left'):
          action==='mode'?(kind==='dial'?'rate':'next'):action==='reset'?'reset':
          'joint/'+jointId(action)+'/'+(i?'less':'more');
      };
      pick.userData.update();proxies.push(pick);
    }
  }
  function setActiveYear(value){setYear(value);proxies.forEach(p=>p.userData.update())}
  function update(state,active,hover,contact){
    const dose=setDose(-state.z,state.x);
    const indicator=document.getElementById('doseLive');
    if(indicator)indicator.textContent=dose+' Р/ч · учебное поле';
    const [key,title]=state.joints[state.jointIndex],angle=Math.round(state.pose[key]),speed=(Math.abs(state.speed)*60).toFixed(1).replace('.',',');
    const next=state.year===1986?1987:1986;
    jointLabel(title);labels.year('К '+next);labels.exit(guide.visible?'Выход VR':'Весь пост');
    labels.rate('Темп ×'+state.rate);labels.headlights(state.headlights?'Фары вкл.':'Фары');labels.dusk(state.dusk?'День':'Сумерки');
    readout(contact?'Упор · '+contact:state.limit||speed+' м/мин   ·   '+title+'   '+angle+'°');
    help(tooltip([...hover][0])||'Правый стик — механизм   ·   Боковая кнопка — центрировать');
    for(const b of controls){
      const id=b.userData.action,down=id==='headlights'?state.headlights:id==='dusk'?state.dusk:active(id);
      b.position.z=down?.002:.006;
      b.material.emissive.setHex(down?0x497444:hover.has(id)?0x584526:0);
    }
    for(const {kind,action,pivot} of levers){
      const delta=(a,b)=>Number(active(a))-Number(active(b));
      const move=action==='track'?delta('forward','reverse'):action==='turn'?delta('left','right'):
        key===jointId(action)?delta('more','less'):0;
      if(kind==='slider')pivot.position.z=move*-24;
      else if(kind==='dial')pivot.rotation.y=state.rate===4?-1.65:0;
      else if(['turn','yaw','tip','claw'].includes(action))pivot.rotation.z=move*.44;
      else pivot.rotation.x=move*-.36;
    }
  }
  const enlarged=glass(textures[0]);enlarged.scale.set(1.90,1.90,1);
  enlarged.position.set(.025,1.24,.516);
  enlarged.visible=false;enlarged.userData.action='desk';station.add(enlarged);
  function bindTextures(next){screens.forEach((s,i)=>{s.material.uniforms.feed.value=next[i].texture})}
  function focus(view){
    enlarged.visible=view!=='desk';
    if(enlarged.visible)enlarged.material.uniforms.feed.value=screens[Number(view)].material.uniforms.feed.value;
  }
  function frame(camera,view){
    if(view==='panel'){
      camera.position.copy(closeCamera.position);
      camera.quaternion.copy(closeCamera.quaternion);
      const tan=Math.tan(closeCamera.fov*Math.PI/360);
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(tan*Math.max(1,closeCamera.aspect/camera.aspect)));
      camera.updateProjectionMatrix();camera.updateMatrixWorld();return;
    }
    const desk=view==='desk',w=desk?2.29:1.32,h=desk?1.18:.99;
    const half=Math.max(h,w/camera.aspect)/2;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(half/(desk?2.74:1.80)));
    if(desk){camera.position.set(.11,1.73,2.765);camera.lookAt(.063,.766,.129)}
    else{camera.position.set(.025,1.185,2.093);camera.lookAt(.025,1.24,.516)}
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  const pickable=[...proxies,...controls,...screens];
  function hit(ray){return ray.intersectObjects(enlarged.visible?[...controls,enlarged]:pickable,false)[0]??null}
  return {scene,station,guide,screens,controls,update,bindTextures,focus,hit,setYear:setActiveYear,frame,tooltip};
}
