// Fixed teaching course in scene units. The ramp and ledge use the same
// contact profile as the solver. Distant buildings only suggest the setting.
export function createCurbYard(T,scene,{h,run,top,first}){
  const root=new T.Group();
  root.name='Кровля · испытание ходовой';
  const foot=-top-run,half=1.075,end=2.1,span=12;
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
        coral=surface(0xaf6350,.23,.69),ochre=surface(0xe4aa37,.08,.71);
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
    for(const z of [-1.12,1.12]){
      for(let i=0;i<10;i++)wash(foot+run*i/10,z,.24,.086,'35,31,26',.15);
    }
    for(let i=0;i<22;i++)wash(.019,-2.1+i*.2,.136,.19,'25,21,18',.44);
    for(let i=0;i<95;i++)wash(span*(2*rand()-1),-3.04,.47,.44,'51,44,37',.27);
    for(let i=0;i<16200;i++){
      g.fillStyle=i%2?'#fffbd76e':'#504c44a6';
      g.fillRect(span*(2*rand()-1),11*rand()-4,.004+rand()*.021,.003+rand()*.011);
    }
  });
  const plate=mapped(512,768,0x899196,(g,w,d)=>{
    for(let i=0;i<280;i++){
      g.fillStyle=i%2?'#32323135':'#fff4d73e';g.fillRect(w*rand(),d*rand(),3+rand()*92,1+rand());
    }
    // Longitudinal carrying channels, with transverse serrations below.
    for(const k of [.5-.592/2.15,.5+.592/2.15]){
      const z=first?k:.5+(k-.5)*.4221/.592;
      g.fillStyle='#33271a42';g.fillRect(0,d*(z-.062),w,.124*d);
    }
    for(const k of [.016,.5,.984]){
      g.fillStyle='#171715a0';g.fillRect(0,d*k-2,w,4);
      g.fillStyle='#f7f3e590';g.fillRect(0,d*k+2,w,2);
    }
  },true);
  const signal=mapped(1536,64,0xffffff,(g,w,d)=>{
    g.globalCompositeOperation='multiply';g.fillStyle='#ffbf2f';g.fillRect(0,0,w,d);
    for(let x=-90;x<w+90;x+=117){
      g.fillStyle='#232725';g.beginPath();g.moveTo(x,0);g.lineTo(x+55,0);
      g.lineTo(x+115,d);g.lineTo(x+60,d);g.fill();
    }
    g.globalCompositeOperation='source-over';
    for(let i=0;i<960;i++){
      g.fillStyle='#a4a19a91';g.fillRect(rand()*w,rand()*d,2+rand()*10,rand()*2);
    }
  });
  function add(name,geometry,mat,cast=false){
    const mesh=new T.Mesh(geometry,mat);mesh.name=name;mesh.receiveShadow=true;
    mesh.castShadow=cast;root.add(mesh);return mesh;
  }
  const ground=add('Плоскость кровли',new T.PlaneGeometry(2*span,11,16,10),deck);
  ground.rotation.x=-Math.PI/2;ground.position.z=1.5;
  const ramp=add('Настил аппарели',new T.PlaneGeometry(Math.hypot(run,h),2*half).rotateX(-Math.PI/2),plate);
  ramp.position.set((foot-top)/2,h/2,0);ramp.rotation.z=Math.atan2(h,run);
  for(const s of [-1,1]){
    const shape=new T.Shape();
    shape.moveTo(foot,0);shape.lineTo(-top,0);shape.lineTo(-top,h);shape.closePath();
    const web=add('Треугольная опора',new T.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:false}),graphite,true);
    web.position.z=s*half-(s===1?.027:0);
  }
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
  // The actual bearing plane follows the solver. Narrow ribs pick up light.
  const ribCount=Math.max(4,Math.round(run/.108));
  const slope=Math.atan2(h,run);
  for(let i=0;i<ribCount;i++){
    const t=(i+.5)/ribCount,x=foot+run*t,y=h*t;
    for(const sign of [-1,1]){
      box(x,y+.0005,sign*.529,.028,.003,1.018,graphite,slope);
      box(x+.009,y+.002,sign*.529,.006,.002,1.018,steel,slope);
      if(i%2&&y>.044)box(x,y*.46,sign*(half+.003),.028,y*.88,.013,steel);
    }
  }
  for(const z of [-1.045,1.045]){
    box(foot+run*.5,h/2+.001,z,Math.hypot(run,h),.004,.047,ochre,slope);
    for(let i=0;i<6;i++){
      const t=(i+.5)/6;
      box(foot+run*t,h*t+.004,z,.018,.006,.018,seam,slope);
    }
  }
  box(-top/2,h/2,0,top,h,2*end,concrete);
  box(-.037,h+.0009,0,.074,.0018,2*end,ochre);
  const warning=add('Грань уступа',new T.PlaneGeometry(2*end,h*.79),signal);
  warning.position.set(.0008,h*.51,0);warning.rotation.y=Math.PI/2;
  for(const z of [-end,end]){
    const mark=add('Торец уступа',new T.PlaneGeometry(top,h*.79),signal);
    mark.position.set(-top/2,h*.51,z+Math.sign(z)*.0009);
    mark.rotation.y=z>0?0:Math.PI;
    mark.geometry.attributes.uv.array.forEach((v,i,a)=>{if(!(i%2))a[i]=v*top/(2*end)});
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
  const X=6.7,Z=-29,unit=first?1:.747;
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
    root.removeFromParent();
    const geometries=new Set();
    root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geometries.add(o.geometry)});
    for(const item of [...geometries,...materials,...textures])item.dispose();
    root.clear();
  };
  scene.add(root);
  return root;
}
