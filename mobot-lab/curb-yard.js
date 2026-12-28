// Single row of concrete kerbstones. Coordinates use the same running
// surface y=0 and the same two vertical faces x=-top and x=0 as the solver.
export function createCurbYard(T,scene,{h,top,first,unit=first?1:.747}){
  const root=new T.Group();
  root.name='Кровля · испытание ходовой';
  const span=12, end=1.2/unit, pitch=.8/unit, joint=.009/unit;
  // Raking daylight gives the two faces different values. Preserve the
  // direction, colour and power of the shared studio rig on disposal.
  const daylight=scene.children.filter(o=>o.isDirectionalLight||o.isHemisphereLight);
  const old=daylight.map(o=>[o,o.position.clone(),o.color.clone(),o.intensity]);
  const environment=scene.environmentIntensity;
  const [sun,fill,rim]=daylight.filter(o=>o.isDirectionalLight);
  if(sun){
    sun.position.set(-5.9,first?4.65:3.88,2.95);
    sun.color.setHex(first?0xffe6c1:0xfff1de);sun.intensity=first?3.12:2.55;
    if(fill){fill.color.setHex(0xa6c9f0);fill.intensity=first?.71:.88}
    if(rim)rim.intensity=.34;
    const sky=daylight.find(o=>o.isHemisphereLight);
    if(sky){sky.color.setHex(0xbdd8f6);sky.intensity=first?.77:.92}
    scene.environmentIntensity=first?.48:.55;
  }
  let seed=first?1986:1987;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const materials=new Set(),textures=new Set();
  function surface(color,metalness=0,roughness=.91){
    const material=new T.MeshStandardMaterial({color,metalness,roughness});
    materials.add(material);return material;
  }
  // Procedural maps are packed into canvas pixels so the software renderer
  // can sample the same stains, joints and safety markings as WebGL.
  function mapped(w,h,color,paint,metal=false){
    const material=surface(color,metal?.42:.02,metal?.56:.91);
    if(typeof document==='undefined')return material;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');if(!g)return material;
    const frame=g.createImageData(w,h),pixels=frame.data;
    const layers=[2,7,23,73].map((step,i)=>{
      const stride=Math.ceil(w/step)+1;
      const data=Float32Array.from({length:stride*(Math.ceil(h/step)+1)},()=>rand()-.5);
      return {step,stride,data,weight:[22,16,24,31][i]};
    });
    let k=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let tint=metal?215+17*(rand()-.5):221+49*(rand()-.5);
      for(const {step,stride,data,weight} of layers){
        const u=x/step,v=y/step,a=u-(u|0),b=v-(v|0),p=(u|0)+(v|0)*stride;
        tint+=weight*((1-b)*((1-a)*data[p]+a*data[p+1])+b*((1-a)*data[p+stride]+a*data[p+stride+1]));
      }
      pixels[k++]=tint;pixels[k++]=tint;pixels[k++]=tint;pixels[k++]=255;
    }
    g.putImageData(frame,0,0);
    paint(g,w,h);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    material.map=map;material.bumpMap=map;material.bumpScale=metal?.003:.014;
    textures.add(map);return material;
  }
  const graphite=surface(0x424e56,.43,.65),steel=surface(0x808d91,.41,.69),
        seam=surface(0x25333b,.32,.78),rust=surface(0x86513b,.37,.77),
        stone=surface(first?0x918b82:0xb6bfc3),zinc=surface(0xb7bfc0,.25,.58),
        coral=surface(0xaf6350,.23,.69);
  const siding=mapped(512,256,0xaab5b7,(g,w,d)=>{
    for(let i=0;i<92;i++){
      const x=rand()*w,y=Math.floor(7*rand())*d/7,b=rand()*94;
      const stain=g.createLinearGradient(x,y,x,y+b);
      stain.addColorStop(0,'#38352f42');stain.addColorStop(1,'#38352f00');
      g.fillStyle=stain;g.fillRect(x,y,rand()*13,b);
    }
    for(let y=0;y<d;y+=d/7){
      g.fillStyle='#41444287';g.fillRect(0,y,w,1);
      g.fillStyle='#fffef796';g.fillRect(0,y+1,w,1);
    }
  });
  const windowStrip=mapped(512,64,0x617680,(g,w,d)=>{
    for(let x=0;x<w;x+=32){
      g.fillStyle='rgba(16,28,40,'+rand()*.28+')';
      g.fillRect(x,0,31,d);
    }
    const reflected=g.createLinearGradient(0,0,0,d);
    reflected.addColorStop(0,'#f9f8f142');reflected.addColorStop(.52,'#b4d2ec22');
    reflected.addColorStop(.53,'#42668822');reflected.addColorStop(1,'#1c355a44');
    g.fillStyle=reflected;g.fillRect(0,0,w,d);
  },true);
  const concrete=mapped(256,96,first?0xb7afa4:0xc2c9cc,(g,w,h)=>{
    for(let i=0;i<620;i++){
      g.fillStyle=i%2?'#39302842':'#f6edd26c';
      g.fillRect(w*rand(),h*rand(),.5+3*rand(),.6+1.6*rand());
    }
  });
  const deck=mapped(2048,1024,first?0xb5b1a9:0xd9e1e4,(g,w,height)=>{
    // Coordinates in the horizontal X/Z plane.
    g.scale(w/(2*span),height/11);g.translate(span,4);
    function wash(x,z,rx,rz,rgb,opacity){
      g.save();g.translate(x,z);g.scale(rx,rz);
      const fade=g.createRadialGradient(0,0,0,0,0,1);
      fade.addColorStop(0,'rgba('+rgb+','+opacity+')');fade.addColorStop(1,'rgba('+rgb+',0)');
      g.fillStyle=fade;g.fillRect(-1,-1,2,2);g.restore();
    }
    for(let i=0;i<265;i++){
      const x=span*(2*rand()-1),z=11*rand()-4;
      wash(x,z,.1+rand()*1.28,.075+rand()*.42,'39,33,23',.04+rand()*.17);
      if(!first)wash(x,z,.2+rand()*2,.12+rand()*.52,'255,255,255',rand()*.78);
      if(i%3)continue;
      g.beginPath();g.moveTo(x,z);
      let a=rand()*6,u=x,v=z;
      for(let j=0;j<13;j++){
        a+=1.38*(rand()-.5);u+=.05*Math.cos(a);v+=.05*Math.sin(a);
        g.lineTo(u,v);
      }
      g.strokeStyle='#2827246b';g.lineWidth=.009;g.stroke();
    }
    for(let i=-4;i<=7;i++){
      const z=1.22*i-.54;
      g.fillStyle='#24262488';g.fillRect(-span,z,2*span,.014);
      g.fillStyle='#f9f2d959';g.fillRect(-span,z+.014,2*span,.009);
      for(let x=-12.77+.65*(i%2);x<span;x+=2.56){
        g.fillStyle='#31322f70';g.fillRect(x,z,.012,1.22);
      }
    }
    for(const z of [-1.22,1.22]){
      g.fillStyle='#eed19db5';
      for(let x=-6.93;x<6.6;x+=.52)if(x<-.68||x>.31)g.fillRect(x,z,.285,.033);
    }
    // Dust and trapped moisture at both toes, worn bedding and a narrow
    // penumbra on the unlit side. These stay under the stones at all times.
    for(const x of [-top,0]){
      const dir=x===0?1:-1;
      const shade=g.createLinearGradient(x,0,x+dir*.074/unit,0);
      shade.addColorStop(0,'#1b2025e5');shade.addColorStop(.24,'#1d1b1972');
      shade.addColorStop(1,'#2e2a2600');
      g.fillStyle=shade;g.fillRect(x,-end,dir*.074/unit,end*2);
      for(let i=0;i<90;i++){
        const z=rand()*2*end-end;
        wash(x+dir*rand()*.035,z,.036+rand()*.092,.034+rand()*.13,'42,33,23',rand()*.32);
      }
    }
    for(const s of [-1,1]){
      wash(-top/2,s*end,top*.95,.075,'30,30,27',.76);
      for(let j=0;j<14;j++){
        const x=-top+rand()*top;
        wash(x,s*end,.022,.038,'35,27,19',.38);
      }
    }
    for(const x of [-5.95,4.52])wash(x,-2.39,1.29,.94,'27,27,31',.92);
    for(let x=-11.2;x<=11.201;x+=1.4)wash(x,-3.11,.22,.33,'16,22,25',.73);
    for(let i=0;i<95;i++)wash(span*(2*rand()-1),-3.04,.47,.44,'51,44,37',.27);
    for(let i=0;i<16200;i++){
      g.fillStyle=i%2?'#fffbd76e':'#504c44a6';
      g.fillRect(span*(2*rand()-1),11*rand()-4,.004+rand()*.021,.003+rand()*.011);
    }
  });
  // One atlas for three individually weathered stones. Each row unwraps
  // the two vertical faces and crown on the left, and both ends on the right.
  const castStone=mapped(768,768,first?0xada99f:0xaeb4b6,(g,w,d)=>{
    for(let i=0;i<3;i++){
      g.save();g.translate(0,i*256);
      g.fillStyle=['#7b57321a','#fff2c218','#392f251c'][i];g.fillRect(0,0,w,256);
      function grime(a,b){
        const shade=g.createLinearGradient(0,a,0,b);
        shade.addColorStop(0,'#151c22d0');shade.addColorStop(.32,'#332c2459');
        shade.addColorStop(1,'#64533e00');
        g.fillStyle=shade;g.fillRect(0,a,w,b-a);
      }
      grime(0,60);grime(256,196);
      // Old ochre edge paint has been rubbed away by the tracks. Leave
      // isolated chips and a few thin strokes, exposing the aggregate.
      for(const v of [75,178]){
        g.fillStyle='#fffbecdf';g.fillRect(0,v-1.6,564,4.2);
        for(let j=0;j<10;j++){
          const x=rand()*557;
          for(let k=0;k<28;k++){
            g.fillStyle=rand()>.25?'#f4af2c9c':'#f9d36391';
            g.fillRect(x+rand()*46-23,v+rand()*18-9,1+rand()*21,1+rand()*4);
          }
        }
      }
      for(const u of [4,560]){
        const shade=g.createLinearGradient(u,0,u+(u===4?15:-15),0);
        shade.addColorStop(0,'#24241fad');shade.addColorStop(1,'#594e4300');
        g.fillStyle=shade;g.fillRect(u,0,u===4?15:-15,256);
      }
      for(const v of [14,140]){
        const shade=g.createLinearGradient(0,v,0,v+102);
        shade.addColorStop(0,'#fffae78e');shade.addColorStop(.12,'#fffae700');
        shade.addColorStop(.54,'#2c221b00');shade.addColorStop(1,'#211d1abb');
        g.fillStyle=shade;g.fillRect(565,v,203,102);
        for(let k=0;k<26;k++){
          g.fillStyle='#f0b22ad4';g.fillRect(577+rand()*100,v+rand()*16,7+rand()*39,2+rand()*5);
        }
      }
      for(let j=0;j<78;j++){
        const x=rand()*560,y=rand()>.5?76:178;
        g.fillStyle='#40332428';g.fillRect(x,y,rand()*8,(y<100?-1:1)*rand()*50);
      }
      g.restore();
    }
    for(let k=0;k<24000;k++){
      const x=w*rand(),y=d*rand(),r=.5+rand()**3*3.4;
      g.fillStyle=k%3===0?'#fdf6e3a1':'#453d3668';
      g.fillRect(x,y,r,.54*r+.55);
      if(k%7===0){
        g.fillStyle='#fffae891';g.fillRect(x,y+r*.54,r,.75);
      }
    }
  });
  castStone.bumpScale=.009;
  function add(name,geometry,mat,cast=false){
    const mesh=new T.Mesh(geometry,mat);mesh.name=name;mesh.receiveShadow=true;
    mesh.castShadow=cast;root.add(mesh);return mesh;
  }
  const ground=add('Плоскость кровли',new T.PlaneGeometry(2*span,11,16,10),deck);
  ground.rotation.x=-Math.PI/2;ground.position.z=1.5;
  // X/Y cross-sections are swept along Z. Preserve the exact full-height
  // contact edges under the vehicle. Break the corners only beyond its tracks.
  // Store in millimetres so whole dimensions remain exact in the Float32
  // buffer, including at a contact edge. The solver supplies width and height.
  const positions=[],uvs=[],mm=1000*unit;
  function vertex(p){positions.push(p[0]*mm,p[1]*mm,p[2]*mm);uvs.push(p[3]/768,1-p[4]/768)}
  function face(a,b,c){vertex(a);vertex(b);vertex(c)}
  for(let i=0;i<3;i++){
    const a=-end+pitch*i+(i?joint*.5:0),b=-end+pitch*(i+1)-(i<2?joint*.5:0);
    const row=i*256;
    let previous;
    for(let j=0;j<=32;j++){
      const t=j/32,z=a+(b-a)*t;
      const exposed=Math.abs(z)*unit>.78;
      const wear=()=>exposed?(.004+(rand()<.13?.013:.003)*rand())/unit:0;
      const left=wear(),right=wear();
      const p=[[-top,0,5],[-top,h-left,73],[-top+left,h,77],[-right,h,176],[0,h-right,180],[0,0,250]]
        .map(([x,y,v])=>[x,y,z,4+556*t,row+v]);
      if(previous){
        for(let k=0;k<5;k++){
          const l=previous[k],r=previous[k+1],u=p[k],v=p[k+1];
          if(l[0]!==r[0]||l[1]!==r[1])face(l,u,r);
          if(u[0]!==v[0]||u[1]!==v[1])face(r,u,v);
        }
      }
      if(!j||j===32){
        const cap=p.map(([x,y])=>[x,y,z,570+190*(1+x/top),row+(j?140:14)+102*(1-y/h)]);
        for(let k=1;k<5;k++){
          if(j)face(cap[0],cap[k+1],cap[k]);
          else face(cap[0],cap[k],cap[k+1]);
        }
      }
      previous=p;
    }
  }
  const curb=new T.BufferGeometry();
  curb.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  curb.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  curb.computeVertexNormals();
  add('Бордюр',curb,castStone,true).scale.setScalar(1/mm);
  const batches=new Map(),obj=new T.Object3D();
  const boxGeo=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,14);
  function put(shape,mat){
    obj.updateMatrix();
    if(!batches.has(shape))batches.set(shape,new Map());
    const batch=batches.get(shape);
    if(!batch.has(mat))batch.set(mat,[]);
    batch.get(mat).push(obj.matrix.clone());
  }
  function box(x,y,z,w,b,d,mat,theta=0){
    obj.position.set(x,y,z);obj.rotation.set(0,0,theta);obj.scale.set(w,b,d);put(boxGeo,mat);
  }
  const up=new T.Vector3(0,1,0),dir=new T.Vector3();
  function beam(a,b,r,mat,pipe=false){
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);obj.scale.set(r,dir.length(),r);
    obj.position.fromArray(a).addScaledVector(dir,.5);obj.quaternion.setFromUnitVectors(up,dir.normalize());
    put(pipe?cylinder:boxGeo,mat);
  }
  const mortar=surface(0x5b5750,0,.98);
  for(const z of [-pitch/2,pitch/2]){
    box(-top/2,h*.461,z,top-joint,h*.922,joint,mortar);
  }
  // Parapet, safety rails, dry main, flange clamps and roof vents.
  box(0,.162,-3.56,2*span,.324,.26,stone);
  box(0,.339,-3.56,2*span,.03,.312,first?steel:zinc);
  for(let i=-11.2;i<=11.201;i+=1.4){
    box(i,.728,-3.55,.035,.761,.035,graphite);
    box(i,.368,-3.55,.116,.03,.128,steel);
    box(i,.162,-3.427,.016,.324,.006,graphite);
    box(i,.092,-3.11,.115,.184,.22,concrete);
    beam([i-.028,.214,-3.11],[i+.028,.214,-3.11],.099,steel,true);
  }
  for(const y of [.72,1.11])box(0,y,-3.55,2*span,.027,.027,graphite);
  beam([-span,.214,-3.11],[span,.214,-3.11],.083,rust,true);
  for(const x of [-5.95,4.52]){
    box(x,.34,-2.39,1.24,.68,.94,concrete);
    box(x,.07,-2.39,1.35,.14,1.04,graphite);
    box(x,.928,-2.39,1.17,.496,.87,seam);
    for(let i=0;i<6;i++)box(x,.732+i*.075,-2.39,1.24,.029,.962,steel);
    for(const s of [-1,1])box(x+s*.575,.924,-1.906,.034,.54,.035,graphite);
    box(x,1.184,-2.39,1.42,.087,1.09,first?siding:zinc);
  }
  // Neighbouring façades, seams in precast panels, clerestories and vents.
  function hall(x,y,z,w,d){
    box(x,y-5,z,w,10,d,siding);
    box(x,y,z,w+.2,.156,d+.2,steel);
    const front=z+d/2;
    for(const j of [1.35,4.12]){
      box(x,y-j,front+.011,w,1.15,.043,windowStrip);
      for(const offset of [-.57,0,.57])box(x,y-j+offset,front+.045,w,.054,.03,zinc);
    }
    for(let i=0;i<w;i+=1.32){
      const u=x-w/2+i;
      box(u,y-3,front+.05,.068,5.88,.04,zinc);
      if(i%6.6<1){
        box(u+.53,y+.24,front-1.6,.69,.48,1.11,steel);
        box(u+.53,y+.50,front-1.6,.86,.06,1.22,zinc);
        beam([u+.09,y-6,front+.16],[u+.09,y,front+.16],.068,steel,true);
        for(let j=0;j<3;j++)
          box(u+.09,y-j*2-.45,front+.14,.18,.08,.24,graphite);
      }
    }
    for(const s of [-1,1]){
      const u=x+(w/2+.016)*s;
      for(const j of [1.35,4.12]){
        box(u,y-j,z,.04,1.15,d,windowStrip);
        for(const offset of [-.57,0,.57])box(u+s*.035,y-j+offset,z,.035,.054,d,zinc);
      }
      for(let i=0;i<d;i+=1.34)box(u+s*.03,y-3,z-d/2+i,.055,5.88,.065,zinc);
    }
  }
  hall(-10,1.57,-13,15,12);hall(7,.85,-14,18,11);
  hall(-4,3.54,-21,23,7);hall(-19,4.15,-7,11,15);hall(18,3.78,-7,10,14);
  // A fragment of the striped VT-2 stack and its octagonal steel support.
  // Same lower sections as roof-scene.js; position in this yard is illustrative.
  const X=6.7,Z=-29;
  const station=(j,y)=>{
    const r=(y<=0?8.5:y<=10.5?7:5.25)/unit;
    return [X+r*Math.cos((j+.5)*Math.PI/4),y/unit,Z+r*Math.sin((j+.5)*Math.PI/4)];
  };
  for(let i=0;i<7;i++){
    const y=7.55*i/unit;
    beam([X,y,Z],[X,y+7.55/unit,Z],3/unit,i%2?coral:zinc,true);
    beam([X,y,Z],[X,y+.092,Z],3.042/unit,steel,true);
  }
  const levels=[0,10.5,24.5,36.5,48.5];
  for(let i=0;i<levels.length-1;i++){
    const y=levels[i],top=levels[i+1];
    for(let j=0;j<8;j++){
      const a=station(j,y),b=station(j+1,y),p=station(j,top),q=station(j+1,top);
      beam(a,p,.426,graphite);beam(a,q,.203,steel);beam(b,p,.168,steel);
      const rail=[p[0],p[1]+1,p[2]],next=[q[0],q[1]+1,q[2]];
      beam(p,q,.209,graphite);beam(rail,next,.065,steel);beam(p,rail,.07,steel);
    }
  }
  for(const [shape,group] of batches)for(const [mat,items] of group){
    const mesh=new T.InstancedMesh(shape,mat,items.length);
    items.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.name='Кровля · серия деталей';mesh.receiveShadow=true;
    // The high stack is outside the work light's local shadow frustum.
    mesh.castShadow=shape===boxGeo;
    root.add(mesh);
  }
  root.dispose=()=>{
    for(const [o,pos,color,intensity] of old){
      o.position.copy(pos);o.color.copy(color);o.intensity=intensity;
    }
    scene.environmentIntensity=environment;
    root.removeFromParent();
    const geometries=new Set();
    root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geometries.add(o.geometry)});
    for(const item of [...geometries,...materials,...textures])item.dispose();
    root.clear();
  };
  scene.add(root);
  return root;
}
