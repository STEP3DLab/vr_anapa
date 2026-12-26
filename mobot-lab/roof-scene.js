import {obstacles,disposal,roofBounds} from './cleanup.js';

// Illustrative roof, not a survey of the plant. No archive images are embedded.
// The geometry uses the same scene coordinates as the collision and debris model.
export function createRoof(T, work) {
  const root=new T.Group(),winter=!work.first;
  root.name=winter?'Зона М · зима 1987':'Зона Н · 1986';
  const unit=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1,0);
  const materials=new Map(),batches=new Map(),dummy=new T.Object3D();
  function mat(color){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.88}));
    return materials.get(color);
  }
  function block(x,y,z,w,h,d,color,rz=0,ry=0,geometry=unit){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,ry,rz);dummy.updateMatrix();
    const key=color+(geometry===unit?'b':'s');
    if(!batches.has(key))batches.set(key,{geometry,color,items:[]});
    batches.get(key).items.push(dummy.matrix.clone());
  }
  const v=(...p)=>new T.Vector3(...p);
  function beam(a,b,width,color){
    const from=v(...a),to=v(...b),dir=to.clone().sub(from);
    dummy.position.copy(from).lerp(to,.5);dummy.scale.set(width,dir.length(),width);
    dummy.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());dummy.updateMatrix();
    const key=color+'b';
    if(!batches.has(key))batches.set(key,{geometry:unit,color,items:[]});
    batches.get(key).items.push(dummy.matrix.clone());
  }
  function pipe(x,y,z,r,h,color,axis='y'){
    const o=new T.Mesh(new T.CylinderGeometry(r,r,h,18),mat(color));
    o.position.set(x,y,z);
    if(axis==='x')o.rotation.z=Math.PI/2;
    if(axis==='z')o.rotation.x=Math.PI/2;
    root.add(o);
  }
  let seed=work.first?86:87;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const metal=0x46525a,rust=0x91482d,light=0xb9c2c0,concrete=0x858889,coal=0x383c3e;
  const snow=0xdce5e9,amber=0xf5ae31,blue=0x008aaf;
  const [x0,x1,z0,z1]=roofBounds;
  block(2,-2.16,0,16.3,4,10.3,0x535e63);
  const slabs=winter?[0xb3c0c6,0xc0cace,0xadb9bd,0xbac7cd]:[0x858482,0x908e88,0x99978f,0x92908a];
  for(let i=x0;i<x1;i+=2)for(let j=z0;j<z1;j++)
    block(i+1,-.087,j+.5,1.987,.17,.989,slabs[Math.floor(rand()*4)]);
  for(const s of [-1,1]){
    const z=s*5.09;
    block(2,.21,z,16.4,.42,.18,concrete);
    block(2,.44,z,16.4,.05,.24,winter?snow:metal);
    for(let i=-6;i<=10;i+=2){
      block(i,.97,z,.05,1.14,.05,rust);
      block(i,-2.2,z+s*.12,.14,4.6,.15,light);
    }
    for(const y of [.94,1.5])block(2,y,z,16,.045,.045,metal);
  }
  for(const x of [-6.09,10.09]){
    block(x,.18,0,.18,.36,10,concrete);block(x,.37,0,.24,.05,10,metal);
  }
  function debris(x,z,n,w,d,scale,base=0){
    for(let i=0;i<n;i++){
      const a=rand()-.5,b=rand()-.5,r=(.08+rand()*.32)*scale;
      block(x+a*w,base+r*.5,z+b*d,r,r*.75,r*.85,[coal,metal,concrete,light][i%4],rand(),rand()*4,stone);
    }
  }
  for(const [x,z,w,d,label] of obstacles){
    if(label.includes('шахта')){
      block(x,.42,z,w,.84,d,concrete);
      for(let j=0;j<6;j++)block(x,.92+j*.081,z,w-.14,.052,d-.09,metal);
      block(x,1.42,z,w+.14,.12,d+.12,winter?snow:light);
      for(let j=-1;j<2;j++)block(x+j*w*.42,1.1,z,.05,.56,d,light);
    }else if(label.includes('Трубо')){
      for(const s of [-1,1])pipe(x,.42,z+s*.19,.16,w,metal,'x');
      for(const dx of [-1,0,1])block(x+dx,.16,z,.17,.32,d,concrete);
    }else if(label.includes('Плиты')){
      for(let j=0;j<5;j++)block(x,.11+j*.19,z,w,.18,d,slabs[j%4],0,.09*Math.sin(j));
    }else debris(x,z,54,w,d,1.4);
  }
  for(let i=0;i<24;i++){
    const x=-5.5+rand()*15,z=(i%2?1:-1)*4.79;
    block(x,.035,z,.5,.13,.22,winter?snow:coal,0,0,stone);
  }
  // External ventilation stack and braced support tower.
  const X=7,Z=-9;
  for(let i=0;i<10;i++){
    pipe(X,-3+i*2.7,Z,1.02,2.71,i%2?0xa64c37:0xd9d3c4);
    pipe(X,-1.7+i*2.7,Z,1.045,.06,metal);
  }
  for(let i=0;i<7;i++){
    const y=-4+3.45*i,r=1.94-i*.08,t=r-.08;
    for(const s of [-1,1]){
      for(const q of [-1,1]){
        beam([X+s*r,y,Z+q*r],[X+s*t,y+3.45,Z+q*t],.12,metal);
        beam([X+s*r,y,Z+q*r],[X-s*t,y+3.45,Z+q*t],.064,metal);
        beam([X+s*r,y,Z+q*r],[X+s*t,y+3.45,Z-q*t],.064,metal);
      }
      block(X,y,Z+s*r,r*2,.1,.11,metal);
      block(X+s*r,y,Z,.11,.1,r*2,metal);
    }
  }
  for(const y of [2.94,9.82,16.72]){
    block(X,y,Z,3.98,.14,3.98,metal);
    for(const s of [-1,1])block(X,y+.42,Z+s*1.94,3.98,.04,.05,rust);
  }
  // Adjacent elevations, industrial glazing, fourth unit and turbine hall.
  function hall(x,y,z,w,d){
    block(x,y-7,z,w,14,d,0x9ca6a8);
    block(x,y,z,w+.25,.22,d+.25,winter?snow:metal);
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++){
        block(x,y-1.6-2.7*i,z+sign*d/2,w,.95,.05,0x405463);
        block(x+sign*w/2,y-1.6-2.7*i,z,.05,.95,d,0x405463);
      }
      for(let i=0;i<w;i+=1.2)block(x-w/2+i,y-4,z+sign*(d/2+.06),.07,8,.09,light);
      for(let i=0;i<d;i+=1.2)block(x+sign*(w/2+.06),y-4,z-d/2+i,.09,8,.07,light);
    }
  }
  hall(0,-3,14,57,12);hall(-14,3,-2,11,17);hall(1,-1.7,-13,15,12);
  for(let i=-24;i<=24;i+=4)block(i,-2.52,14,1.8,.85,10,light);
  hall(18,winter?4.7:1.55,-2,12,16);
  if(winter){
    for(let i=0;i<18;i++)block(17.9,5.22,-9.6+i*.89,12.6,.24,.87,0x58656a,.09);
    for(let i=0;i<11;i++)block(11.9,1,-9+i*1.43,.55,8.35,.24,metal);
    for(let i=0;i<3;i++)block(11.62,1+i*1.37,-2,.42,.24,15.9,rust);
  }else{
    debris(18,-2,165,10,13,4,1.65);
    for(let i=0;i<13;i++){
      const z=-9+i*1.12,h=2+rand()*4;
      block(13.3,1.4+h/2,z,.24,h,.21,metal,(rand()-.5)*.4);
      beam([13,1.6,z],[17+rand()*4,h,z+rand()],.17,rust);
    }
  }
  for(let i=0;i<4;i++){
    const z=-20-i*3;
    beam([-32,-6,z],[32,-6,z],.33,metal);
  }
  // Dashed exercise markings and low receiving tray.
  const {bin}=work;
  block(bin.x,.015,bin.z,.91,.03,.87,blue);
  for(const s of [-1,1]){
    block(bin.x+s*.44,.065,bin.z,.045,.13,.91,light);
    block(bin.x,.065,bin.z+s*.43,.89,.13,.04,blue);
    for(let x=0;x<disposal.min;x+=.57)block(x,.008,s*.88,.32,.012,.038,amber);
    block((disposal.min+disposal.max)/2,.01,s*disposal.half,1.94,.014,.078,amber);
  }
  for(const x of [disposal.min,disposal.max])block(x,.01,0,.08,.014,3.15,amber);
  for(const {geometry,color,items} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,mat(color),items.length);
    items.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));root.add(mesh);
  }
  const load=new T.Group();root.add(load);
  function piece(parent,g,color,pos,size){
    const o=new T.Mesh(g,mat(color));o.position.set(...pos);o.scale.set(...size);parent.add(o);return o;
  }
  const h=work.first?1.13:1.03;
  piece(load,unit,0x655f57,[0,h*.48,0],[.28,h*.94,.28]);
  for(let j=0;j<5;j++)piece(load,stone,j===3?amber:0x938879,[0,.12+j*(h-.2)/4,0],[.21,.17,.2]).rotation.y=j*1.2;
  for(const s of [-1,1])piece(load,unit,rust,[s*.09,h,0],[.018,.25,.018]).rotation.z=s*.25;
  const rocks=work.rocks.map((p,i)=>{
    const o=piece(root,stone,[0x474542,0x655e55,0x312f30][i%3],[0,0,0],[p.r*1.15,p.r*.92,p.r]);
    o.rotation.y=i*1.97;return o;
  });
  const shadows=[load,...rocks].map(()=>piece(root,new T.CylinderGeometry(1,1,.005,12),0x56595a,[0,0,0],[.16,1,.15]));
  function update(){
    load.position.set(work.load.x,work.load.y+(work.delivered?.035:0),work.load.z);
    work.rocks.forEach((p,i)=>rocks[i].position.set(p.x,p.r*.82,p.z));
    [load,...rocks].forEach((o,i)=>shadows[i].position.set(o.position.x,.004,o.position.z));
  }
  update();return {root,update};
}
