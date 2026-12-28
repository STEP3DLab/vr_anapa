import {roofFinish} from './roof-materials.js';
import {obstacles,disposal,roofBounds} from './cleanup.js?v=215';

// Illustrative roof, not a survey of the plant. No archive images are embedded.
// The geometry uses the same scene coordinates as the collision and debris model.
export function createRoof(T, work, refresh) {
  const root=new T.Group(),winter=!work.first;
  root.name=winter?'Зона М · зима 1987':'Зона Н · 1986';
  const finish=roofFinish(T,root,work,obstacles,refresh);
  const unit=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1,0);
  // Sheared aggregate and chips, shared by the static debris batches.
  const shard=new T.OctahedronGeometry(1);
  const vertices=shard.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    vertices.setXYZ(i,x+.45*y,.65*y+.15*x,z-.4*x+.1*y);
  }
  shard.computeVertexNormals();
  const materials=new Map(),batches=new Map(),dummy=new T.Object3D();
  function mat(color){
    if(!materials.has(color))materials.set(color,[0xf5ae31,0x008aaf].includes(color)?new T.MeshStandardMaterial({color}):finish.material(color));
    return materials.get(color);
  }
  function instance(geometry,color){
    dummy.updateMatrix();
    const key=geometry.id+':'+color;
    if(!batches.has(key))batches.set(key,{geometry,color,items:[]});
    batches.get(key).items.push(dummy.matrix.clone());
  }
  function block(x,y,z,w,h,d,color,rz=0,ry=0,geometry=unit){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,ry,rz);
    instance(geometry,color);
  }
  const v=(...p)=>new T.Vector3(...p);
  function beam(a,b,width,color){
    const from=v(...a),to=v(...b),dir=to.clone().sub(from);
    dummy.position.copy(from).lerp(to,.5);dummy.scale.set(width,dir.length(),width);
    dummy.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());
    instance(unit,color);
  }
  const cylinder=new T.CylinderGeometry(1,1,1,18);
  function pipe(x,y,z,r,h,color,axis='y'){
    dummy.position.set(x,y,z);dummy.scale.set(r,h,r);
    dummy.rotation.set(axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0);
    instance(cylinder,color);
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
      block(x+a*w,base+r*.36,z+b*d,r,r*.8,r*.85,[coal,metal,concrete,light][i%4],rand(),rand()*4,i%3?stone:shard);
    }
  }
  for(const [x,z,w,d,label] of obstacles){
    if(label.includes('шахта')){
      block(x,.42,z,w,.84,d,concrete);
      block(x,.08,z,w+.035,.16,d+.035,metal);
      block(x,.84,z,w+.016,.055,d+.016,rust);
      block(x,1.35,z,w+.08,.035,d+.05,metal);
      for(let j=0;j<6;j++)block(x,.92+j*.081,z,w-.14,.052,d-.09,metal);
      block(x,1.42,z,w+.14,.12,d+.12,winter?snow:light);
      for(let j=-1;j<2;j++)block(x+j*w*.42,1.1,z,.05,.56,d,light);
    }else if(label.includes('Трубо')){
      for(const s of [-1,1]){
        pipe(x,.42,z+s*.19,.16,w,metal,'x');
        for(const dx of [-1,0,1]){
          pipe(x+dx,.42,z+s*.19,.18,.064,rust,'x');
          block(x+dx,.3,z+s*.19,.12,.08,.29,metal);
        }
      }
      for(const dx of [-1,0,1])block(x+dx,.16,z,.17,.32,d,concrete);
    }else if(label.includes('Плиты')){
      for(let j=0;j<5;j++){
        const a=.09*Math.sin(j),y=.11+j*.19;
        block(x,y,z,w,.18,d,slabs[j%4],0,a);
        block(x,y-.092,z,w-.025,.01,d-.025,coal,0,a);
        for(const s of [-1,1])for(const offset of [-.38,-.16,.16,.38]){
          const dx=s*(w/2+.002),dz=d*offset;
          block(x+dx*Math.cos(a)+dz*Math.sin(a),y,z+dz*Math.cos(a)-dx*Math.sin(a),.008,.053,.092,metal,0,a);
        }
      }
    }else debris(x,z,54,w,d,1.4);
  }
  for(let i=0;i<24;i++){
    const x=-5.5+rand()*15,z=(i%2?1:-1)*4.79;
    block(x,.035,z,.5,.13,.22,winter?snow:coal,0,0,stone);
  }
  // VT-2: Shymanovskyi, Kondra & Kondra, pp. 55–56, fig. 1.26.
  // Elevations relative to the shoe plane. Radii and offset are estimates.
  const X=winter?6:14,Z=winter?-19:-24,base=winter?1:6;
  const levels=[0,10.5,24.5,36.5,48.5,60.5,72.5].map(y=>y/work.metres);
  const radius=[8.5,7,5.25,5.25,5.25,5.25,5.25].map(r=>r/work.metres);
  const node=(i,j,dy=0,dr=0)=>{
    const a=(j+.5)*Math.PI/4,r=radius[i]+dr;
    return [X+r*Math.cos(a),base+levels[i]+dy,Z+r*Math.sin(a)];
  };
  block(X,base-10,Z,22,19.9,22,0x939594);
  // Surface joints break up the stretched concrete on the exposed plinth.
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=base-.12-i*1.72;
      block(X,y,Z+11*s,22,.074,.06,metal);
      block(X+11*s,y,Z,.06,.074,22,metal);
    }
    for(let i=-9;i<=9;i+=3){
      block(X+i,base-3.54,Z+11*s,.028,6.83,.03,coal);
      block(X+11*s,base-3.54,Z+i,.03,6.83,.028,coal);
    }
  }
  for(let i=0;i<10;i++){
    pipe(X,base+(i+.5)*7.55/work.metres,Z,3/work.metres,7.55/work.metres,i%2?0xa64c37:0xd9d3c4);
    pipe(X,base+i*7.55/work.metres,Z,3.04/work.metres,.09,metal);
  }
  for(let i=1;i<levels.length;i++){
    const y=base+levels[i],r=radius[i];
    for(let j=0;j<8;j++){
      const a=node(i-1,j),b=node(i,j),c=node(i,j+1);
      beam(a,b,.426,metal);
      beam(a,c,.203,metal);
      beam(node(i-1,j+1),b,.168,metal);
      beam(b,c,.209,metal);
      beam(node(i,j,1),node(i,j+1,1),.065,metal);
      beam(b,node(i,j,1),.07,metal);
      for(let d=.22;d<r-3/work.metres;d+=.3)beam(node(i,j,0,-d),node(i,j+1,0,-d),.3,metal);
      if(i===1){
        block(a[0],base+.16,a[2],.99,.53,.99,concrete);
        block(a[0],base+.44,a[2],.87,.063,.87,rust);
        for(const u of [-.32,.32])for(const w of [-.32,.32])
          block(a[0]+u,base+.5,a[2]+w,.08,.09,.08,metal);
      }
    }
    const low=base+levels[i-1];
    for(const dx of [-.32,.32])beam([X+dx,low,Z+3.45/work.metres],[X+dx,y,Z+3.45/work.metres],.055,metal);
    for(let h=low;h<y;h+=.4)block(X,h,Z+3.45/work.metres,.68,.045,.06,metal);
  }
  // Fire main, lightning conductor, seams and weathered bituminous covering.
  for(const s of [-1,1]){
    pipe(2,.33,s*4.89,.072,15.95,rust,'x');
    pipe(2,.12,s*4.73,.019,15.95,metal,'x');
    for(let i=-5;i<10;i+=2){
      block(i,.15,s*4.89,.13,.29,.2,metal);
      pipe(i,.33,s*4.89,.089,.065,metal,'x');
    }
    for(let i=0;i<100;i++){
      const x=-5.85+rand()*15.7,z=s*(1.85+rand()*2.68);
      const r=.012+rand()**2*.09,depth=.016+rand()*.055,a=rand()*6;
      const color=i%3?concrete:winter?light:coal;
      block(x,r*.19,z,r,r*.45,depth,color,0,a,shard);
      block(x+depth*.92,.003,z+r*.74,r*.37,r*.22,depth*.53,color,0,-a,shard);
    }
  }
  for(let i=0;i<175;i++){
    const x=-5.7+rand()*15.4,z=-4.5+rand()*9;
    block(x,.003,z,.008+rand()*.05,.01,.009+rand()*.02,winter?light:concrete,0,rand()*3,shard);
  }
  // Lower roofs, an expansion joint and steel access ramps (fig. 9.10).
  block(2,-4.55,9,16,6.6,8,concrete);
  block(2,-1.23,9,16,.09,8,metal);
  block(1,-.72,10,14,1,.26,concrete);
  for(const x of [-3,4]){
    for(const s of [-1,1]){
      block(x,-.63,10+s*1.52,2.4,.09,3.2,light);
      for(let j=0;j<=12;j++){
        const d=j/4,y=-.13-d*.34;
        block(x,y,10+s*d,2.44,.095,.26,metal);
        for(const q of [-1,1])block(x+q*.87,y+.06,10+s*d,.4,.06,.24,light);
      }
    }
  }
  if(winter){
    // Sandbag formwork along the edge under preparation.
    for(let i=0;i<24;i++)for(let row=0;row<2;row++)
      block(-5.65+i*.62+row*.16,.11+row*.18,4.43,.39,.148,.22,i%2?0x9e937a:0xb1a78f,0,rand()*.22,stone);
  }else{
    for(let i=0;i<9;i++){
      const x=-5+i*1.45;
      beam([x,.08,4.12],[x+.97,.18+rand()*.36,4.53],.052,rust);
    }
  }
  // Adjacent elevations, industrial glazing, fourth unit and turbine hall.
  function hall(x,y,z,w,d){
    block(x,y-7,z,w,14,d,0x9ca6a8);
    block(x,y,z,w+.25,.22,d+.25,winter?snow:metal);
    for(const sign of [-1,1]){
      for(let i=0;i<3;i++){
        const row=y-1.6-2.7*i;
        block(x,row,z+sign*d/2,w,.95,.05,0x405463);
        block(x+sign*w/2,row,z,.05,.95,d,0x405463);
        for(const offset of [-.5,.18,.5]){
          block(x,row+offset,z+sign*(d/2+.033),w,.044,.059,metal);
          block(x+sign*(w/2+.033),row+offset,z,.059,.044,d,metal);
        }
      }
      for(let i=0;i<w;i+=1.2)block(x-w/2+i,y-4,z+sign*(d/2+.06),.07,8,.09,light);
      for(let i=0;i<d;i+=1.2)block(x+sign*(w/2+.06),y-4,z-d/2+i,.09,8,.07,light);
    }
  }
  // Common lower building mass and service roofs beneath the visible levels.
  block(0,-41,0,96,60,62,0x787e81);
  block(0,-52,46,116,59,60,0x666d71);
  block(0,-7.7,-9,24,7,29,concrete);
  block(4,-11,11,18,8,14,concrete);
  block(30,-9,-18,36,9,21,metal);
  block(-6,-71,0,430,.2,430,winter?0xadb5b7:0x727769);
  hall(0,-22,46,116,60);hall(-24,3,-2,36,37);hall(1,-1.7,-20,16,30);
  for(let i=-24;i<=24;i+=4)block(i,-21.52,46,1.8,.85,54,light);
  hall(30,winter?4.7:1.55,0,36,15);
  if(winter){
    for(let n=0;n<12;n++){
      const x=13.45+n*3;
      block(x,5.61,0,.24,.42,15.4,metal);
      block(x,2,7.58,.22,7,.28,metal);
    }
    for(let i=0;i<18;i++)block(30,5.22,-7.3+i*.86,36,.24,.85,0x58656a,.025);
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
  // Low roof service runs, vents, partition walls and plant access walkways.
  for(let n=0;n<12;n++){
    const x=-40+n*3;
    block(x,3.17,-2,.11,.14,36.8,light);
    if(n%2)block(x,3.41,-12,1.3,.68,2.1,metal);
  }
  for(const z of [-24,-21,-18,-15]){
    block(31,-4.21,z,32,.52,1.6,light);
    for(let n=0;n<11;n++)block(16+n*3,-3.91,z,.16,.12,1.75,metal);
  }
  for(let n=0;n<13;n++){
    const x=-42+7*n;
    block(x,-10.51,22,4,.9,12,metal);
    block(x,-10,22,4.24,.15,12.25,light);
    block(x,-17,31,.38,12,.54,metal);
  }
  if(!winter){
    debris(31,0,180,29,14,4,1.62);
    for(let n=0;n<10;n++){
      const x=18+2.9*n;
      beam([x,1.6,-7],[x+rand()*2,4+rand()*7,-5],.26,metal);
      beam([x,1.6,7],[x-rand()*3,2+rand()*5,1],.22,rust);
    }
  }
  // Dashed exercise markings and low receiving tray.
  const {bin}=work;
  block(bin.x,.015,bin.z,.91,.03,.87,blue);
  for(let i=-5;i<=5;i++)block(bin.x+i*.074,.032,bin.z,.021,.005,.81,metal);
  for(const s of [-1,1]){
    block(bin.x+s*.44,.065,bin.z,.045,.13,.91,light);
    block(bin.x,.065,bin.z+s*.43,.89,.13,.04,blue);
    for(const dir of [-1,1])block(bin.x+s*.425,.14,bin.z+dir*.42,.072,.02,.072,metal);
    for(let x=0;x<disposal.min;x+=.57)block(x,.008,s*.88,.32,.012,.038,amber);
    block((disposal.min+disposal.max)/2,.01,s*disposal.half,1.94,.014,.078,amber);
  }
  for(const x of [disposal.min,disposal.max])block(x,.01,0,.08,.014,3.15,amber);
  const fairlead=work.tether.points[0];
  for(const z of [-.11,.11]){
    pipe(fairlead.x,.26,fairlead.z+z,.23,.04,rust,'z');
    pipe(fairlead.x,.26,fairlead.z+z*1.28,.071,.04,metal,'z');
    block(fairlead.x,.14,fairlead.z+z*1.45,.082,.28,.05,metal);
  }
  block(fairlead.x,.018,fairlead.z,.44,.036,.4,metal);
  pipe(fairlead.x,.26,fairlead.z,.19,.2,coal,'z');
  for(const {geometry,color,items} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,mat(color),items.length);
    items.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.receiveShadow=true;root.add(mesh);
  }
  const load=new T.Group();root.add(load);
  function piece(parent,g,color,pos,size){
    const o=new T.Mesh(g,mat(color));o.position.set(...pos);o.scale.set(...size);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
  }
  const h=work.first?1.13:1.03;
  // Chipped column with exposed reinforcement. Keep the pickup envelope
  // and a continuous amber band visible from both manipulator cameras.
  const column=new T.CylinderGeometry(.136,.151,h,9,7).toNonIndexed();
  const corners=column.attributes.position;
  for(let i=0;i<corners.count;i++){
    const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i);
    const chip=.94+.09*Math.sin(x*63+z*48+y*17);
    corners.setXYZ(i,x*chip,y+h/2+(y<=-h/2+1e-6?0:.036*Math.sin(x*42+z*52+y*27)),z*chip);
  }
  column.computeVertexNormals();
  piece(load,column,0xa69b8a,[0,0,0],[1,1,1]);
  piece(load,cylinder,amber,[0,h*.72,0],[.146,.092,.146]);
  for(const s of [-1,1])piece(load,cylinder,rust,[s*.077,h,0],[.011,.25,.011]).rotation.z=s*.25;
  // Distinct cleavage planes on the individual pieces.
  function fragment(){
    const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;
    const phase=rand()*8,cut=.48+rand()*.28;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const radius=.91+.09*Math.sin(7*x+phase)*Math.cos(6*y-3*z);
      p.setXYZ(i,Math.min(x*radius,cut+.24*y),Math.max(-.77,y*radius),Math.max(-.72-.11*x,z*radius));
    }
    g.computeVertexNormals();return g;
  }
  const rocks=work.rocks.map((p,i)=>{
    const o=piece(root,fragment(),[0x514f4c,0x8a8072,0x312f30][i%3],[0,0,0],[p.r,p.r*.94,p.r]);
    o.rotation.order='ZYX';return o;
  });
  // Support on the lowest rotated vertex rather than a fixed centre height.
  function support(o){
    o.updateMatrix();
    const m=o.matrix.elements,p=o.geometry.attributes.position.array;
    let low=0;
    for(let i=0;i<p.length;i+=3)low=Math.min(low,m[1]*p[i]+m[5]*p[i+1]+m[9]*p[i+2]);
    return .002-low;
  }
  const shadows=work.rocks.map(p=>finish.contact(3.55*p.r,3.55*p.r));
  const loadShadow=finish.contact(.48,.48);
  loadShadow.material=loadShadow.material.clone();
  // Reuse a bounded pool of surface decals. Only real fragment movement
  // deposits a scuff. Pausing, orbiting and lifting leave the roof untouched.
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const scuff=loadShadow.material.clone();
  scuff.opacity=winter?.52:.35;
  const capacity=384;
  const scrapes=new T.InstancedMesh(plane,scuff,capacity);
  scrapes.frustumCulled=false;scrapes.count=0;root.add(scrapes);
  let cursor=0,last=[];
  function scrape(p,i){
    const prev=last[i];
    if(!prev){last[i]={x:p.x,z:p.z};return}
    const dx=p.x-prev.x,dz=p.z-prev.z,length=Math.hypot(dx,dz);
    if(length<.082)return;
    dummy.position.set(prev.x+dx/2,.005,prev.z+dz/2);
    dummy.rotation.set(0,-Math.atan2(dz,dx),0);
    dummy.scale.set(length+.11,1,p.r*(.65+.33*Math.sin(p.spin*3+i)));
    dummy.updateMatrix();
    scrapes.setMatrixAt(cursor,dummy.matrix);
    cursor=(cursor+1)%capacity;
    if(scrapes.count<capacity)scrapes.count++;
    scrapes.instanceMatrix.needsUpdate=true;
    prev.x=p.x;prev.z=p.z;
  }
  const lead=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,1,8),
    new T.MeshStandardMaterial({color:0x201e1c,roughness:.64}),work.tether.points.length-1);
  lead.frustumCulled=false;lead.castShadow=true;root.add(lead);
  const cordShade=new T.InstancedMesh(plane,shadows[0].material,lead.count);
  cordShade.frustumCulled=false;root.add(cordShade);
  const up=v(0,1,0),dir=v();
  let sequence,lastPath;
  function layCable(){
    const path=work.tether.points;
    if(lastPath===path)return;
    lastPath=path;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],h=i===1?.26:.018;
      dir.set(b.x-a.x,.018-h,b.z-a.z);
      dummy.position.set((a.x+b.x)/2,(h+.018)/2,(a.z+b.z)/2);
      dummy.scale.set(1,dir.length()+.01,1);
      dummy.quaternion.setFromUnitVectors(up,dir.normalize());dummy.updateMatrix();
      lead.setMatrixAt(i-1,dummy.matrix);
      dummy.position.y=.006;
      dummy.rotation.set(0,-Math.atan2(b.z-a.z,b.x-a.x),0);
      dummy.scale.set(Math.hypot(b.x-a.x,b.z-a.z)*1.65,1,.062);dummy.updateMatrix();
      cordShade.setMatrixAt(i-1,dummy.matrix);
    }
    cordShade.instanceMatrix.needsUpdate=lead.instanceMatrix.needsUpdate=true;
  }
  function update(){
    if(sequence!==work.tether){
      sequence=work.tether;last=[];cursor=0;scrapes.count=0;
    }
    layCable();finish.update();
    const {x,y,z}=work.load,base=work.overBin?.035:0,lift=Math.max(0,y-base);
    load.position.set(x,base+lift,z);
    loadShadow.position.set(x,base+.007,z);
    loadShadow.material.opacity=.76/(1+lift*6);
    loadShadow.scale.setScalar(1+lift*1.5);
    work.rocks.forEach((p,i)=>{
      const o=rocks[i];
      if(o.position.x===p.x&&o.position.z===p.z&&o.rotation.z===-p.spin&&last[i])return;
      o.rotation.set(0,i*1.97+(p.twist||0),-p.spin);
      o.position.set(p.x,support(o),p.z);
      shadows[i].position.set(p.x,.007,p.z);
      scrape(p,i);
    });
  }
  update();return {root,update,get sky(){return finish.sky}};
}
