import * as T from './engine/three.module.min.js';

const enamel=new T.MeshStandardMaterial({color:0xb3ae92,roughness:.65});
const bezel=new T.MeshStandardMaterial({color:0x212c28,roughness:.6});
const metal=new T.MeshStandardMaterial({color:0x68756d,roughness:.55,metalness:.32});
const walnut=new T.MeshStandardMaterial({color:0x624734,roughness:.8});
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
    ctx.font=weight+' 62px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
    ctx.fillText(value,canvas.width/2,50,canvas.width-12);texture.needsUpdate=true;
  };
}
function glass(texture){
  const geometry=new T.PlaneGeometry(.625,.472,32,24),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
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
export function createRoom(textures) {
  const scene=new T.Scene(),station=new T.Group();scene.name='Пост оператора';scene.background=new T.Color(0x353e39);scene.add(station);
  const ambient=new T.HemisphereLight(0xf3ead8,0x8b9284,2.15);scene.add(ambient);
  const light=new T.DirectionalLight(0xffecd1,2.25);light.position.set(-2.6,4.2,2.8);scene.add(light);
  const rim=new T.DirectionalLight(0xd6e7ef,1.3);rim.position.set(2.1,3,-2);scene.add(rim);
  const wall=new T.MeshStandardMaterial({color:0x56645d,roughness:1}),plaster=new T.MeshStandardMaterial({color:0xa69f86,roughness:1});
  box(station,[9,.12,9],[0,-.065,-.7],wall);
  for(const [size,pos] of [[[9,1.15,.09],[0,.56,-2.25]],[[.09,1.15,7],[-2.8,.56,0]],[[.09,1.15,7],[2.8,.56,0]]])box(station,size,pos,wall);
  box(station,[9,2.4,.09],[0,2.32,-2.25],plaster);
  for(const x of [-2.8,2.8])box(station,[.09,2.4,7],[x,2.32,0],plaster);
  box(station,[9,.13,9],[0,3.5,-.7],plaster);
  box(station,[5.7,.035,.03],[0,1.14,-2.19],metal);
  // SKTB fig. 4 and album no. 19 show three upright receivers on separate supports.
  const televisionTables = [];
  for (let i=0; i<3; i++) {
    const stand = new T.Group(); station.add(stand); televisionTables.push(stand);
    box(stand,[.76,.040,.54],[0,1.025,0],walnut);
    for (const x of [-.29,.29]) {
      for (const direction of [-1,1]) {
        const leg=box(stand,[.023,1.10,.023],[x,.51,0],metal);
        leg.rotation.x=direction*.41;
      }
    }
  }
  box(station,[1.85,.074,.76],[0,.73,-.28],walnut);
  for(const x of [-.8,.8])for(const z of [-.55,.02])box(station,[.044,.70,.044],[x,.35,z],metal);
  const cableMaterial=new T.MeshStandardMaterial({color:0x302f26,roughness:.88});
  function cable(points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    station.add(new T.Mesh(new T.TubeGeometry(curve,32,.009,7,false),cableMaterial));
  }
  for(const side of [-1,1]){
    cable([[side*.78,1.24,-1.22],[side*.97,1.09,-1.18],[side*1.02,.84,-.85],
      [side*.94,.73,-.69],[side*.82,.765,-.58],[side*.65,.91,-.50]]);
  }
  const screens=[],controls=[];
  textures.forEach((texture,i)=>{
    const tv=new T.Group();tv.position.y=1.322;tv.scale.setScalar(.85);televisionTables[i].add(tv);
    face(tv,.812,.619,.027,.41,0,0,-.25,enamel);
    face(tv,.825,.619,.031,.031,0,0,.16,bezel);
    const screen=glass(texture);screen.position.set(0,.008,.194);
    screen.name=['Ходовой телевизор','Телевизор захвата','Обзорный телевизор'][i];
    screen.userData.action='screen'+i;tv.add(screen);screens.push(screen);
    for(let j=0;j<8;j++)box(tv,[.007,.06,.13],[.408,.14-j*.04,-.108],metal);
    for(const x of [-.24,.24])box(tv,[.04,.035,.024],[x,.322,-.105],black);
    box(tv,[.51,.022,.024],[0,.344,-.105],black);
    for(const x of [-.29,.29])box(tv,[.08,.025,.25],[x,-.319,0],black);
    label(tv,.33,.03,0,-.268,.193)(['01  /  ХОД','02  /  ЗАХВАТ','03  /  ОБЗОР'][i]);
  });
  function setYear(year) {
    const winter=year===1987;
    televisionTables.forEach((stand,i)=>{
      const side=i-1;
      stand.position.set(side*(winter?.746:.758),0,-1.11+(winter?.145:.048)*Math.abs(side));
      stand.rotation.y=-side*(winter?.30:.10);
    });
  }
  const guide=new T.Group();guide.position.set(0,1.744,-1.05);station.add(guide);guide.visible=false;
  label(guide,1.52,.064,0,.037,0)('Курок — кнопки и ТВ · Левый стик — движение');
  label(guide,1.52,.058,0,-.033,0)('Правый стик ↑↓ — механизм · Боковая — центрировать');
  const desk=new T.Group();desk.position.set(0,.87,-.276);desk.rotation.x=-1.10;station.add(desk);
  face(desk,1.58,.58,.035,.065,0,0,-.065,enamel);
  face(desk,1.52,.54,.02,.008,0,0,0,metal);
  const screwGeometry=new T.CylinderGeometry(.008,.008,.005,12);
  for(const x of [-.735,.735])for(const y of [-.237,.237]){
    const screw=new T.Mesh(screwGeometry,black);screw.rotation.x=Math.PI/2;screw.position.set(x,y,.012);desk.add(screw);
  }
  const labels={};
  function key(id,caption,x,y,w=.136,h=.088,family='normal'){
    const group=new T.Group();group.position.set(x,y,.013);desk.add(group);
    const color=family==='stop'?0xb95131:family==='quiet'?0xbdbba8:0x344b41;
    const material=new T.MeshStandardMaterial({color,roughness:.57,emissive:0x000000});
    face(group,w+.015,h+.015,.013,.009,0,0,0,black);
    const b=face(group,w,h,.010,.018,0,0,.01,material);b.userData.action=id;
    const darkInk=family==='quiet';
    const l=label(b,w*.93,h*.70,0,0,.0188,{ink:darkInk?'#132922':'#fff5d9',paper:family==='stop'?'#994424':darkInk?'#b5b7a6':'#31483e'});
    l(caption);labels[id]=l;controls.push(b);
  }
  key('forward','↑',-.47,.100);key('reverse','↓',-.47,-.107);
  key('left','←',-.62,-.003);key('right','→',-.32,-.003);
  key('previous','‹',-.154,.105,.086,.074,'quiet');key('next','›',.170,.105,.086,.074,'quiet');
  const jointLabel=label(desk,.225,.061,.008,.102,.012);jointLabel('ГРЕЙФЕР');
  key('less','−',-.071,-.04,.136,.1);key('more','+',.094,-.04,.136,.1);
  key('year','1986 / 1987',.450,.116,.346,.079,'quiet');
  key('stop','СТОП',.446,-.006,.344,.096,'stop');
  key('reset','Сброс',.359,-.123,.150,.071,'quiet');key('exit','Выход VR',.543,-.123,.183,.071,'quiet');
  key('rate','Ход ×1',.095,-.157,.14,.060,'quiet');
  key('headlights','Фары',.435,-.211,.19,.063,'quiet');
  key('dusk','Сумерки',.660,-.211,.19,.063,'quiet');
  const readout=label(desk,.56,.055,-.245,-.207,.012,{ink:'#d9e5b3',paper:'#20362d',weight:'600'});
  function update(state,active,hover,contact){
    const [key,title]=state.joints[state.jointIndex];
    jointLabel(title);labels.year('Сменить  ·  '+state.year);labels.exit(guide.visible?'Выход VR':'Весь пост');
    const value=Math.round(state.pose[key]);
    labels.rate('Ход ×'+state.rate);labels.headlights(state.headlights?'Фары вкл.':'Фары выкл.');labels.dusk(state.dusk?'День':'Сумерки');
    const speed=(Math.abs(state.speed)*60).toFixed(1).replace('.',',');
    readout(contact?'Упор · '+contact:state.limit||speed+' м/мин   ·   '+title+'   '+value+'°');
    for(const b of controls){
      const id=b.userData.action,down=id==='headlights'?state.headlights:id==='dusk'?state.dusk:active(id);
      b.position.z=down?.004:.010;
      b.material.emissive.setHex(down?0x497444:hover.has(id)?0x454327:0);
    }
  }
  function bindTextures(next){screens.forEach((s,i)=>{s.material.uniforms.feed.value=next[i].texture})}
  const enlarged=glass(textures[0]);enlarged.scale.set(2.24,2.24,1);enlarged.position.set(0,1.47,-.64);
  enlarged.visible=false;enlarged.userData.action='desk';station.add(enlarged);
  function focus(view){
    enlarged.visible=view!=='desk';
    if(enlarged.visible)enlarged.material.uniforms.feed.value=screens[Number(view)].material.uniforms.feed.value;
  }
  const pickable=[...controls,...screens];
  function hit(ray){return ray.intersectObjects(enlarged.visible?[...controls,enlarged]:pickable,false)[0]??null}
  return {scene,station,guide,screens,controls,update,bindTextures,focus,hit,setYear};
}
