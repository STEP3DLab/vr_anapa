// Additional illustrative details for the two exercises, in yard-local units.
// No changes to the archive models, collision boundaries or coordinates of the tasks.
import {obstacles} from './cleanup.js';

function randomStream(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}

// Seamless multi-scale relief. The green channel drives roughness, the normal
// map comes from the same height field, without baking the lights into the colour.
function finish(T, metal) {
  const rand = randomStream(metal ? 454 : 753);
  const n = 256, field = new Float32Array(n*n);
  for (const [grid, weight] of [[4,.3],[16,.22],[64,.17],[128,.14],[256,.17]]) {
    const layer = Float32Array.from({length:grid*grid}, () => rand()-.5);
    const at = (x,y) => layer[(y%grid)*grid+x%grid];
    for (let j=0;j<n;j++) {
      const v = j*grid/n, y = Math.floor(v), b = v-y;
      for (let i=0;i<n;i++) {
        const u = i*grid/n, x = Math.floor(u), a = u-x;
        field[j*n+i] += weight*((1-b)*((1-a)*at(x,y)+a*at(x+1,y))+
                                  b*((1-a)*at(x,y+1)+a*at(x+1,y+1)));
      }
    }
  }
  const index = (x,y) => (y&255)*n+(x&255);
  // Worn paint has fine parallel scratches, mortar has pores and coarse grains.
  for (let i=0;i<(metal?260:1800);i++) {
    const x = rand()*n|0, y = rand()*n|0, len = metal? 2+rand()**3*40 : 1+rand()**4*3;
    const slope = (rand()-.5)*(metal?.27:1.9);
    const depth = (rand()-.66)*.42;
    for(let j=0;j<len;j++)field[index(x+j,y+Math.round(j*slope))] += depth;
  }
  const normals = new Uint8ClampedArray(n*n*4), tint = new Uint8ClampedArray(n*n*4);
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const i = index(x,y)*4, h = field[i/4];
    const a = (field[index(x-1,y)]-field[index(x+1,y)])*(metal?.85:1.45);
    const b = (field[index(x,y-1)]-field[index(x,y+1)])*(metal?.85:1.45);
    const l = 127/Math.sqrt(1+a*a+b*b);
    normals[i]=128+a*l; normals[i+1]=128+b*l; normals[i+2]=128+l; normals[i+3]=255;
    const m = 211 + h*(metal?180:218);
    tint[i]=m+2; tint[i+1]=m; tint[i+2]=m-4; tint[i+3]=255;
  }
  const texture = array => {
    const t = new T.DataTexture(new Uint8Array(array.buffer),n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;t.anisotropy=4;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
    return t;
  };
  return {normalMap:texture(normals),roughnessMap:texture(tint)};
}

// Build static batches directly in their final coordinates. One draw each for
// mineral surfaces and metalwork, with texture scale independent of part size.
function masonry(T, parent, stone, steel) {
  const sets=[stone,steel].map(maps=>({p:[],uv:[],rgb:[],norm:[],maps}));
  const block=new T.BoxGeometry(), pipe=new T.CylinderGeometry(1,1,1,10);
  const shard=new T.IcosahedronGeometry(1,0);
  const v=new T.Vector3(), normal=new T.Vector3(), up=new T.Vector3(0,1,0);
  const color=new T.Color(), frame=new T.Object3D(), normalMatrix=new T.Matrix3();
  function add(shape,x,y,z,w,h,d,paint,metal,turn=0) {
    const {p,uv,rgb,norm}=sets[metal?1:0];
    color.set(paint);
    frame.position.set(x,y,z);frame.scale.set(w,h,d);
    if(typeof turn==='number')frame.rotation.set(0,turn,0);
    else frame.quaternion.setFromUnitVectors(up,turn);
    frame.updateMatrix();normalMatrix.getNormalMatrix(frame.matrix);
    const {position,normal:axis}=shape.attributes;
    for(let k=0;k<(shape.index?.count??position.count);k++){
      const i=shape.index?shape.index.getX(k):k;
      v.fromBufferAttribute(position,i).applyMatrix4(frame.matrix);
      normal.fromBufferAttribute(axis,i).applyNormalMatrix(normalMatrix);
      p.push(v.x,v.y,v.z);norm.push(normal.x,normal.y,normal.z);
      const u=Math.abs(normal.x)>.68?v.z:v.x;
      uv.push(u*.74,(Math.abs(normal.y)>.68?-v.z:v.y)*.74);
      rgb.push(color.r,color.g,color.b);
    }
  }
  const box=(x,y,z,w,h,d,col,metal=false,turn)=>add(block,x,y,z,w,h,d,col,metal,turn);
  const chip=(x,y,z,w,h,d,col,turn)=>add(shard,x,y,z,w,h,d,col,false,turn);
  function strut(a,b,r,col,tube=false) {
    const dir=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a));
    const len=dir.length();
    add(tube?pipe:block,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,col,true,dir.normalize());
  }
  function bake() {
    sets.forEach(({p,uv,rgb,norm,maps},i)=>{
      if(!p.length)return;
      const g=new T.BufferGeometry();
      for(const [name,arr,size] of [['position',p,3],['normal',norm,3],['uv',uv,2],['color',rgb,3]])
        g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
      const mat=new T.MeshStandardMaterial({...maps,map:maps.roughnessMap,vertexColors:true,
        metalness:i?.44:.01,roughness:i?.72:1});
      const mesh=new T.Mesh(g,mat);
      mesh.name=i?'Сталь · окалина и потёртости':'Бетон · швы и сколы';
      mesh.receiveShadow=true;parent.add(mesh);
    });
    block.dispose();pipe.dispose();shard.dispose();
  }
  return {box,chip,strut,bake};
}

// All loose stones in the survey remain outside the ±1.8 navigation limits.
// The same coordinates also locate the baked contact shadows.
function surveyStone(i) {
  return [-2.5-Math.floor(i/5)*1.2+.22*Math.sin(7.86*i),
          (i%5)*.43-.72+.132*Math.cos(4.5*i)];
}

// A static, transparent sheet beneath the dynamic tread imprints, training
// marks and cable. Surface damage is deterministic and survives a restart.
function stains(T,parent,clear,rand,winter){
  const [x0,z0,w,d,y]=clear?[-6,-5,16,10,.002]:[-12.75,-3.3,25.5,6.6,.138];
  const canvas=document.createElement('canvas');
  canvas.width=clear?1536:2048;
  canvas.height=Math.round(canvas.width*d/w);
  const c=canvas.getContext('2d');
  c.scale(canvas.width/w,canvas.height/d);c.translate(-x0,-z0);
  function wash(x,z,sx,sz,colour){
    c.save();c.translate(x,z);c.scale(sx,sz);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,colour);g.addColorStop(1,'#18171300');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  for(const s of [-1,1]){
    for(let i=0;i<64;i++){
      const x=x0+w*rand(),z=s*(d*.5-rand()*.22);
      wash(x,z,.3+rand(),.35+rand()*.78,'#181a1d54');
      if(i%3===0)wash(x,z,.024+rand()*.06,.18+rand()*.84,'#81381a87');
    }
  }
  if(!clear)for(let i=0;i<15;i++)wash(...surveyStone(i),.37,.31,'#151616b0');
  for(let i=0;i<135;i++) {
    const x=x0+w*rand(),z=z0+d*rand();
    wash(x,z,.08+rand()**2*1.1,.05+rand()**2*.63,
      winter&&i%3===0?'#f2f6f7a8':i%4?'#25262239':'#73543823');
    let u=x,v=z,a=rand()*6.28;
    const long=i%4===0;
    c.beginPath();c.moveTo(u,v);
    for(let j=0;j<(long?16:6);j++){
      a+=(rand()-.5)*1.16;
      u+=Math.cos(a)*(.018+.072*rand());v+=Math.sin(a)*(.018+.072*rand());
      c.lineTo(u,v);
      if(long&&rand()<.25) {
        c.lineTo(u+.089*Math.cos(a+1.1),v+.089*Math.sin(a+1.1));c.moveTo(u,v);
      }
    }
    c.lineWidth=.019;c.strokeStyle='#e2d9be4e';c.stroke();
    c.save();c.translate(0,.008);c.lineWidth=long?.013:.009;c.strokeStyle='#312f2bc3';c.stroke();c.restore();
    // Fine scrape clusters at the broken end of the joint.
    for(let j=0;j<5;j++){
      const q=rand()*.08;
      c.beginPath();c.moveTo(x,z+q);c.lineTo(x+.08+rand()*.47,z+q+.03);
      c.lineWidth=.004+rand()*.006;
      c.strokeStyle=j%2?'#251d1b53':'#f1ecda6a';c.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1
  }));
  mesh.name='Налёт, швы и царапины';mesh.rotation.x=-Math.PI/2;
  mesh.position.set(x0+w/2,y,z0+d/2);
  mesh.renderOrder=-2;parent.add(mesh);
}

const steelGray=0x5c6769, oxide=0x93492b, coal=0x333e42, zinc=0xb1b5b2;
function clearance({box,chip,strut},rand,winter){
  for(const [x,z,w,d,label] of obstacles) {
    const vent=label.includes('шахта');
    if(vent){
      // Sheet-metal flashing, folded corners, bolts and hood overhangs.
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          const a=x+t*(w*.5-.025), b=z+s*d*.5;
          box(a,.49,b,.039,.65,.045,steelGray,true);
          for(let i=0;i<3;i++)box(a,.245+i*.22,b+s*.03,.027,.027,.021,zinc,true);
        }
        box(x,.8,z+s*(d*.5+.013),w,.023,.04,coal,true);
        box(x,1.36,z+s*(d*.5+.04),w+.08,.042,.05,steelGray,true);
        box(x,1.1,z+s*(d*.5-.06),w-.09,.52,.012,0x263035,true);
      }
    }
    for(let i=0;i<32;i++){
      const a=rand()-.5,b=i%2?.5:-.5;
      const u=x+(i%4<2?a:b)*(w+.09),v=z+(i%4<2?b:a)*(d+.09);
      const r=.009+.049*rand()**2;
      chip(u,.36*r,v,r,r*.75,r*.71,i%3?0x5e5952:0xb1aba1,rand()*6);
    }
  }
  for(const s of [-1,1]) {
    const z=s*5.09;
    for(let i=-6;i<=10;i+=2){
      box(i,.475,z,.155,.026,.172,steelGray,true);
      for(const j of [-1,1])box(i+j*.055,.493,z,.026,.021,.029,oxide,true);
      if(i<10&&i%4===0)strut([i,.54,z],[i+.43,.94,z],.032,steelGray);
    }
    // Drain gratings and recessed edges, outside the transfer and sweep areas.
    for(const x of [-4.94,1.51,8.48]){
      const zz=s*4.32;
      box(x,.005,zz,.34,.007,.28,coal,true);
      for(let j=-4;j<=4;j++)box(x+j*.035,.012,zz,.017,.015,.27,steelGray,true);
      for(const j of [-1,1])box(x,.013,zz+j*.145,.355,.018,.02,winter?zinc:oxide,true);
    }
  }
}

function survey({box,chip,strut},rand,winter){
  // Surface heights and tile joints match the original training yard. The
  // recessed substrate closes the previously transparent gaps between tiles.
  box(0,-.17,0,25.5,.51,10.5,0x434a4b);
  const tiles=winter?[0xaab4b7,0xb4bdc1,0xb9c2c6]:[0x98938b,0x968e85,0xa49d90];
  for(let i=-8;i<=8;i++)for(let j=-3;j<=3;j++){
    box(i*1.5,.077,j*1.5,1.49,.12,1.49,tiles[Math.floor(rand()*3)]);
  }
  for(let i=0;i<15;i++) {
    const [x,z]=surveyStone(i);
    chip(x,.178,z,.095+rand()*.14,.065+rand()*.116,.11+rand()*.093,i%3?0x605e58:0x56595a,rand()*6);
    for(let j=0;j<6;j++){
      const r=.012+rand()*.039;
      chip(x+rand()*.58-.29,.137+r*.21,z+rand()*.35-.17,r,r*.66,r*.84,0x74716a,rand()*6);
    }
  }
  for(const s of [-1,1]) {
    const z=s*3.45;
    box(0,.415,z,27,.58,.32,0x848786);
    box(0,.72,z,27,.046,.36,winter?0xcad3d4:steelGray,true);
    box(0,.18,z-.17*s,27,.11,.047,coal,true);
    for(let i=-7;i<=7;i++){
      const x=i*1.6;
      box(x,.461,z-.162*s,.018,.5,.015,0x565959);
      box(x,.545,z-.175*s,.08,.052,.018,coal,true);
      box(x,.75,z,.048,.036,.34,steelGray,true);
      if(i%2===0){
        box(x,.34,z+s*.55,.16,.46,.59,0x858681);
        for(const delta of [.47,.82])strut([x-.047,.6,z+s*delta],[x+.047,.6,z+s*delta],.148,steelGray,true);
      }
    }
    for(const delta of [.47,.82])strut([-12.72,.6,z+s*delta],[12.72,.6,z+s*delta],.122,delta>.5?oxide:coal,true);
    for(let i=0;i<110;i++) {
      const x=rand()*23-11.5,r=.009+rand()**2*.065;
      chip(x,.136+r*.26,s*(3.25-rand()*.27),r,r*.66,r*.84,i%2?0x56575a:0xb7b4ab,rand()*6);
    }
  }
  // Neighbouring industrial roofs sit beyond the tracking cameras. Their
  // silhouettes remain low in the frame and never cross the survey markers.
  box(0,-5,0,58,4.7,53,0x737979);
  function hall(x,y,z,w,d) {
    const length=Math.max(w,d),along=w>d;
    const side=along?-Math.sign(z):-Math.sign(x);
    function facade(u,h,offset,a,b,c,paint,metal=false) {
      if(along)box(x+u,y+h,z+offset*side,a,b,c,paint,metal);
      else box(x+offset*side,y+h,z+u,c,b,a,paint,metal);
    }
    const e=Math.min(w,d)/2;
    box(x,y-5.5,z,w,11,d,0x96a1a1);
    box(x,y,z,w+.15,.17,d+.15,winter?0xbdc7cb:steelGray,true);
    for(let j=0;j<2;j++){
      const h=-1.24-j*2.15;
      facade(0,h,e,length,.96,.04,0x36474e,true);
      for(const a of [-.49,.11,.49])facade(0,h+a,e+.055,length,.05,.082,steelGray,true);
    }
    for(let u=-length/2;u<=length/2;u+=1.38)facade(u,-2.16,e+.09,.08,4.25,.12,zinc);
    for(let i=0;i<3;i++){
      const u=(i-1)*length*.26;
      facade(u,.3,0,1.64,.52,1.1,steelGray,true);
      facade(u,.58,0,1.85,.094,1.28,zinc,true);
      for(let j=0;j<3;j++)facade(u,.19+j*.117,.56,1.47,.07,.03,coal,true);
    }
  }
  hall(2,2.4,-12,29,8);hall(-2,1.1,14,24,10);
  hall(19,3.8,1,9,33);hall(-19,2.7,-2,10,26);
  for(const s of [-1,1]){
    const x=s*13.8,z=-s*13;
    for(let j=0;j<6;j++){
      const y=2.2+j*2;
      strut([x,y,z],[x,y+2,z],.84,j%2?0xa75038:0xddd8c9,true);
      strut([x,y,z],[x,y+.068,z],1,steelGray,true);
    }
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      const pt=(h,t)=>[x+Math.cos(t)*1.55,h,z+Math.sin(t)*1.55];
      strut(pt(.04,a),pt(13,a),.118,steelGray);
      for(let h=1;h<=10;h+=3){
        strut(pt(h,a),pt(h,a+Math.PI/2),.09,steelGray);
        strut(pt(h,a),pt(h+3,a+Math.PI/2),.08,steelGray);
      }
    }
  }
}

export function createSurface(T,yard,first) {
  const layers=new Map();
  let stone,steel,active='';
  const base=yard.children.filter(o=>o.isMesh&&o.geometry.type==='BoxGeometry');
  function build(task){
    const clear=task==='clear';
    const target=yard.children.find(o=>o.isGroup&&(clear?o.name.startsWith('Зона '):
      o.children.some(c=>c.geometry?.type==='RingGeometry')));
    if(!target)return null;
    stone??=finish(T,false);steel??=finish(T,true);
    const group=new T.Group(), changes=[];
    group.name='Поверхности и детали · '+task;
    if(clear){
      const cache=new Map();
      target.traverse(o=>{
        const m=o.material;
        if(!m?.isMeshStandardMaterial||!m.map||!o.geometry.attributes.uv)return;
        if(!cache.has(m)){
          const mat=m.clone(), metal=mat.metalness>.12;
          const maps=metal?steel:stone;
          const floor=o.geometry.type==='PlaneGeometry';
          // Keep the live colour map: the archived texture loader may finish
          // after this pass. Only the microrelief and local gloss are added.
          if(floor) {
            for(const key of ['normalMap','roughnessMap']){
              mat[key]=maps[key].clone();mat[key].repeat.set(12,7.5);mat[key].needsUpdate=true;
            }
            mat.normalScale.setScalar(.78);
          } else {
            mat.normalMap=maps.normalMap;mat.roughnessMap=maps.roughnessMap;
            mat.normalScale.setScalar(metal?.52:.6);
          }
          mat.bumpMap=null;
          cache.set(m,mat);
        }
        changes.push([o,m,cache.get(m)]);
      });
    }
    const rand=randomStream((first?1986:1987)+(clear?0:100));
    const batch=masonry(T,group,stone,steel);
    (clear?clearance:survey)(batch,rand,!first);
    batch.bake();stains(T,group,clear,rand,!first);
    target.add(group);
    return {group,changes};
  }
  function set(task){
    if(task===active)return;
    const last=layers.get(active);
    if(last){
      last.group.visible=false;
      for(const [o,m] of last.changes)o.material=m;
      if(active==='survey')for(const o of base)o.visible=task!=='clear';
    }
    active='';
    if(!task)return;
    const layer=layers.get(task)||build(task);
    if(!layer)return;
    layers.set(task,layer);
    layer.group.visible=true;
    if(task==='survey')for(const o of base)o.visible=false;
    for(const [o,,m] of layer.changes)o.material=m;
    active=task;
  }
  return {set};
}
