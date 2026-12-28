// Additional illustrative details for the two exercises, in yard-local units.
// No changes to the archive models, collision boundaries or coordinates of the tasks.
import {createTreadMarks} from './roof-materials.js';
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

// Surface water collects near drain grates, slab joints and the lee of parapets.
// One small site-space field controls both the exposed albedo and local gloss.
// No additional lights, screen passes, network requests or external textures.
function weathering(T,clear,winter){
  const rand=randomStream(17528+(clear?91:0)+(winter?108:0));
  const w=clear?512:768,h=clear?320:208;
  const noise=new Float32Array(w*h), clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  for(const [scale,weight] of [[62,.34],[27,.23],[11,.19],[5,.13],[2,.11]]){
    const row=Math.ceil(w/scale)+1,grid=Float32Array.from({length:row*(Math.ceil(h/scale)+1)},rand);
    for(let j=0;j<h;j++){
      const y=j/scale,v=smooth(y-Math.floor(y));
      for(let i=0;i<w;i++){
        const x=i/scale,u=smooth(x-Math.floor(x)),k=Math.floor(y)*row+Math.floor(x);
        noise[j*w+i]+=weight*((grid[k]*(1-u)+grid[k+1]*u)*(1-v)+(grid[k+row]*(1-u)+grid[k+row+1]*u)*v);
      }
    }
  }
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h);
  const gloss=clear?new Uint8ClampedArray(w*h*4):null;
  for(let j=0;j<h;j++){
    const z=(j+.5)/h*(clear?10:6.6)-(clear?5:3.3);
    const edge=clamp(1-((clear?5:3.3)-Math.abs(z))/1.3);
    const groove=clear?clamp(1-Math.abs(z-Math.round(z))/.075):0;
    for(let i=0;i<w;i++){
      const x=(i+.5)/w*(clear?16:25.5)-(clear?6:12.75),k=j*w+i,t=k*4;
      const drain=clear?clamp(1-Math.hypot(Math.min(Math.abs(x+4.94),Math.abs(x-1.51),Math.abs(x-8.48))*.85,(Math.abs(z)-4.32)*1.37)):0;
      const grain=rand()-.5, n=noise[k]+grain*.065;
      const wet=smooth(clamp((n+.25*drain+.061*groove-.58)*7));
      const soot=smooth(clamp((n+.22*edge+.09*groove-.41)*2.65));
      const snow=winter?smooth(clamp((.55+.16*edge-n)*6.7)):0;
      img.data[t]=snow>.4?222:40;img.data[t+1]=snow>.4?231:42;
      img.data[t+2]=snow>.4?235:43;
      img.data[t+3]=snow>.4?73*snow:soot*(winter?83:59)+wet*41;
      if(gloss){
        gloss[t]=255;gloss[t+1]=211+27*snow+grain*35-116*wet;gloss[t+2]=255;gloss[t+3]=255;
      }
    }
  }
  ctx.putImageData(img,0,0);
  if(!clear)return {canvas};
  const roughness=new T.DataTexture(new Uint8Array(gloss.buffer),w,h);
  roughness.flipY=true;roughness.generateMipmaps=true;roughness.anisotropy=4;
  roughness.magFilter=T.LinearFilter;roughness.minFilter=T.LinearMipmapLinearFilter;roughness.needsUpdate=true;
  return {canvas,roughness};
}

// A static, transparent sheet beneath the dynamic tread imprints, training
// marks and cable. Surface damage is deterministic and survives a restart.
function stains(T,parent,clear,rand,winter,weather){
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
  // Bake the near-field shade of the stationary roof equipment once, using
  // the same daylight direction as the mobile rig. Static batches are too large
  // to submit to a shadow map separately for every operator camera.
  c.drawImage(weather.canvas,x0,z0,w,d);
  if(clear){
    const dz=(winter?1:-1)*3.8/4.1,dx=-4.6/4.1;
    const project=(x,z,h)=>[x+dx*h,z+dz*h];
    function shade(points,alpha){
      c.save();c.beginPath();for(const p of points)c.lineTo(...p);
      c.closePath();c.fillStyle='rgba(15,26,38,'+alpha+')';c.fill();
      c.restore();
    }
    const alpha=winter?.27:.39;
    for(const [x,z,width,depth,label] of obstacles){
      const a=x-width/2,b=x+width/2,u=z-depth/2,v=z+depth/2;
      if(label.includes('Трубо')){
        for(const s of [-1,1]){
          const q=z+s*.19;
          shade([project(a,q-.16,.42),project(b,q-.16,.42),project(b,q+.16,.42),project(a,q+.16,.42)],alpha*.88);
          wash(x,q,width*.7,.21,'#10181d86');
        }
      } else if(label.includes('Завал')){
        wash(x-.23,z+.18*dz,width*.95,depth*.84,'#14202caa');
      }else{
        const h=label.includes('шахта')?1.48:.96;
        const p=dz<0?u:v,q=dz<0?v:u;
        shade([[b,q],[a,q],project(a,q,h),project(a,p,h),project(b,p,h),[b,p]],alpha);
        for(let i=0;i<16;i++){
          const t=i/15;
          wash(a+t*width,p,width*.142,.14,'#110e0b52');
          wash(a+t*width,q,width*.142,.14,'#110e0b52');
          wash(a,u+t*depth,.16,depth*.15,'#110e0b4e');
          wash(b,u+t*depth,.16,depth*.15,'#110e0b4e');
        }
      }
    }
    const z=dz>0?-5:5;
    shade([[-6,z],[10,z],project(10,z,.45),project(-6,z,.45)],alpha);
    for(const h of [.94,1.5]){
      const zz=z+dz*h;
      shade([[-6,zz],[10+dx*h,zz],[10+dx*h,zz+.038],[-6,zz+.038]],alpha*.74);
    }
    for(let x=-4;x<=10;x+=2)shade([project(x,z,.44),project(x+.054,z,.44),project(x+.054,z,1.55),project(x,z,1.55)],alpha*.77);
    for(const s of [-1,1])for(const x of [-4.94,1.51,8.48]){
      wash(x,s*4.32,.56,.47,'#181619ae');
      for(let i=0;i<36;i++){
        const theta=rand()*Math.PI*2,r=rand()**2*.34+.13;
        wash(x+Math.cos(theta)*r,s*4.32+Math.sin(theta)*r,.015+rand()*.07,.014+rand()*.06,'#321a0f86');
      }
    }
  } else {
    const dir=winter?1:-1, z=dir*3.3;
    c.fillStyle=winter?'#1222343f':'#0a1a3270';
    c.fillRect(x0,z,w,-dir*.56);
    for(let i=0;i<15;i++){
      const [x,z]=surveyStone(i);
      wash(x+.083*dir,z-.073*dir,.31,.16,'#111a29ae');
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

// Exposed service gantries have bearing shoes, rails and diagonal bracing.
// All non-interactive plant equipment stays beyond the working parapets.
function services({box,strut},clear,winter,rand){
  const red=0x9a4f36, steel=0x46525b, zinc=0x969e9c, dark=0x263039;
  const ice=winter?0xcbd6dc:0x9b9e91;
  function rack(x0,x1,z,base,top,n){
    const dx=(x1-x0)/n;
    for(let i=0;i<=n;i++){
      const x=x0+i*dx;
      for(const s of [-1,1]){
        const v=z+s*.45;
        box(x,base+.075,v,.35,.15,.32,0x64666a);
        box(x,base+.16,v,.24,.046,.255,red,true);
        box(x,(base+top)/2,v,.093,top-base,.105,steel,true);
        if(i<n){
          strut([x,top,v],[x+dx*.5,top+.61,v],.048,steel);
          strut([x+dx*.5,top+.61,v],[x+dx,top,v],.048,steel);
          if(i%3===0)strut([x,top-.58,v],[x+dx*.25,top,v],.058,steel);
        }
      }
      box(x,top,z,.135,.11,1.26,steel,true);
      for(const s of [-1,1]){
        const u=z+s*.206;
        strut([x-.039,top+.235,u],[x+.039,top+.235,u],.187,0x524a42,true);
      }
    }
    for(const s of [-1,1]){
      const v=z+s*.45;
      for(const h of [0,.61])box((x0+x1)/2,top+h,v,x1-x0,.065,.065,h?ice:steel,true);
      const u=z+s*.206;
      strut([x0,top+.235,u],[x1,top+.235,u],.152,s>0?zinc:red,true);
      for(const x of [x0,x1])strut([x,base+.14,u],[x,top+.235,u],.157,s>0?zinc:red,true);
    }
  }
  function stack(x,y,z,height){
    const lo=y+.21;
    box(x,y+.105,z,1.58,.22,1.58,0x6a7377);
    for(let i=0;i<5;i++){
      const h=lo+i*height/5;
      strut([x,h,z],[x,h+height/5,z],.41,i%2?0xa64c37:0xd9d3c4,true);
      strut([x,h,z],[x,h+.07,z],.45,dark,true);
    }
    for(let i=0;i<4;i++){
      const pt=(j,k)=>[x+Math.cos(Math.PI*.5*j+.785)*.95,lo+k,z+Math.sin(j*Math.PI*.5+.785)*.95];
      strut(pt(i,0),pt(i,height*.88),.083,steel);
      for(let j=0;j<4;j++){
        const h=height*.22*j;
        strut(pt(i,h),pt(i+1,h+height*.22),.045,steel);
        strut(pt(i,h+height*.22),pt(i+1,h+height*.22),.07,steel);
      }
    }
  }
  if(clear){
    rack(-5.75,9.72,7.88,-1.19,.67,6);
    // Cold-side service gallery at the tower base.
    if(winter)rack(-4.3,10.2,-8.93,.954,1.65,5);
    for(const s of [-1,1]){
      const z=4.89*s;
      for(const x of [-4.6,2.1,8.35]){
        for(const t of [-1,1])strut([x+.068*t-.018,.33,z],[x+.068*t+.018,.33,z],.117,steel,true);
        strut([x-.09,.33,z],[x+.09,.33,z],.092,red,true);
        strut([x,.33,z],[x,.63,z],.024,zinc,true);
        for(let i=0;i<8;i++){
          const pt=j=>[x+Math.cos(j*Math.PI/4)*.123,.615,z+Math.sin(j*Math.PI/4)*.123];
          strut(pt(i),pt(i+1),.019,red);
          if(i%2===0)strut(pt(i),[x,.615,z],.016,red);
        }
      }
    }
    // A metal ladder bolted to the shaft, entirely inside its side clearance.
    for(const [x,z,w,d,label] of obstacles)if(label.includes('шахта')){
      const u=x-.21*w,v=z-Math.sign(z)*(d/2+.065);
      for(const a of [-.132,.132]){
        box(u+a,.784,v,.024,1.38,.026,steel,true);
        for(const h of [.22,.77,1.31])box(u+a,h,v+.04*Math.sign(z),.026,.028,.088,red,true);
      }
      for(let i=0;i<7;i++)box(u,.202+i*.19,v,.262,.015,.017,zinc,true);
    }
    return;
  }
  // Restrained variations between bays prevent the large glazed façades
  // from reading as a single uniformly tinted block.
  for(const s of [-1,1]){
    const z=s>0?8.91:-7.91, y=s>0?1.1:2.4;
    const start=s>0?-14:-12.5,length=s>0?24:29;
    for(let i=0;i<length/1.38-1;i++){
      const x=start+.69+1.38*i;
      for(const h of [-1.24,-3.39]){
        const glass=[0x304350,0x263844,0x445661,0x4d626b,0x314552];
        const shade=glass[Math.floor(rand()*glass.length)];
        box(x,y+h,z,1.27,.91,.022,shade,true);
        box(x,y+h+.135,z-s*.032,1.28,.032,.033,steel,true);
        box(x,y+h-.465,z-s*.04,1.36,.055,.092,ice,true);
      }
      if(i%5===3){
        const u=x-.59;
        strut([u,y-4.9,z-s*.12],[u,y+.15,z-s*.12],.073,red,true);
        for(let j=0;j<4;j++)strut([u,y-.3-j,z-s*.12],[u,y-.22-j,z-s*.12],.092,steel,true);
      }
    }
    rack(-11.4,8.6,z+s*1.04,y+.08,y+.91,7);
    stack(s>0?4.6:-5.2,y+.08,z+s*3.1,6.8);
    for(let i=0;i<12;i++){
      const x=-9.2+1.56*i;
      box(x,y+.48,z+s*.1,.051,.77,.051,steel,true);
      if(i<11)for(const h of [.45,.85])box(x+.78,y+h,z+s*.1,1.56,.038,.038,steel,true);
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
    const group=new T.Group(), changes=[], weather=weathering(T,clear,!first);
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
            mat.normalMap=maps.normalMap.clone();mat.normalMap.repeat.set(12,7.5);mat.normalMap.needsUpdate=true;
            mat.roughnessMap=weather.roughness;mat.normalScale.setScalar(.78);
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
    services(batch,clear,!first,rand);
    batch.bake();stains(T,group,clear,rand,!first,weather);
    target.add(group);
    return {group,changes,trace:clear?null:createTreadMarks(T,group,first,true)};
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
  return {set,track(survey){layers.get(active)?.trace?.(survey,survey.trail)}};
}
