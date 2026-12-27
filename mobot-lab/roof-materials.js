// Surface photos (Unsplash License, embedded for offline use).
// https://unsplash.com/photos/nxm0Zgy5bTo  ·  https://unsplash.com/photos/6TDWSpFfPZY
// The photos are material samples, not evidence about the plant.
export function roofFinish(T,root,work,obstacles,refresh){
  const winter=!work.first;
  function sheet(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d');
  }
  function map(ctx){
    const t=new T.CanvasTexture(ctx.canvas);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
    return t;
  }
  const floor=sheet(2048,1280),floorMap=map(floor);
  const surface=new T.MeshStandardMaterial({map:floorMap,bumpMap:floorMap,bumpScale:.036,roughness:.89});
  const roof=new T.Mesh(new T.PlaneGeometry(16,10,16,10),surface);
  roof.rotation.x=-Math.PI/2;roof.position.set(2,.001,0);roof.receiveShadow=true;root.add(roof);
  const grain=sheet(512,512),oxide=sheet(512,512);
  for(const ctx of [grain,oxide]){ctx.fillStyle='#eee';ctx.fillRect(0,0,512,512)}
  const rock=map(grain),steel=map(oxide);
  let seed=196;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stain(x,y,w,h,alpha,color='22,24,24'){
    floor.save();floor.translate(x,y);floor.scale(w,h);
    const g=floor.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba('+color+','+alpha+')');g.addColorStop(1,'rgba('+color+',0)');
    floor.fillStyle=g;floor.fillRect(-1,-1,2,2);floor.restore();
  }
  function deck(img){
    floor.fillStyle=winter?'#c5cdd1':'#696661';floor.fillRect(0,0,2048,1280);
    if(img){
      floor.save();floor.globalCompositeOperation='overlay';
      for(const size of [512,190]){
        floor.globalAlpha=size===512?.96:.52;
        for(let x=0;x<2048;x+=size)for(let y=0;y<1280;y+=size){
          floor.save();floor.translate(x+size/2,y+size/2);
          floor.scale(x/size%2?-1:1,y/size%2?-1:1);
          floor.drawImage(img,-size/2,-size/2,size,size);floor.restore();
        }
      }
      floor.restore();
    }
    for(let i=0;i<420;i++){
      const x=rand()*2048,y=rand()*1280;
      stain(x,y,20+rand()*200,12+rand()*75,rand()*.16);
      if(winter)stain(x,y,22+rand()*115,12+rand()*85,rand()*.68,'246,249,250');
    }
    for(let i=0;i<10;i++){
      const y=i*128;
      floor.fillStyle='#22252655';floor.fillRect(0,y,2048,2);
      floor.fillStyle='#fefefe44';floor.fillRect(0,y+2,2048,1);
      for(let x=rand()*560;x<2048;x+=660){
        floor.fillStyle='#33333366';floor.fillRect(x,y,2,128);
      }
    }
    for(let i=0;i<3700;i++){
      const x=rand()*2048,y=rand()*1280;
      const r=rand()**5*3+.4;
      floor.fillStyle=rand()<.4?'#f7f6ef69':'#19171385';floor.fillRect(x,y,r*1.6,r);
    }
    for(const [x,z,w,d] of obstacles){
      stain((x+6)*128,(z+5)*128,w*126,d*146,.85);
      stain((x+6.32)*128,(z+4.8)*128,w*122,d*116,.65);
    }
    for(let i=0;i<50;i++){
      const x=rand()*2048,y=i%2?1270:10;
      stain(x,y,130,130,.42);
      stain(x,y,18,190,.45,'88,51,26');
    }
    if(img){
      floorMap.image=floor.canvas.cloneNode();
      floorMap.image.getContext('2d').drawImage(floor.canvas,0,0);
    }
    floorMap.needsUpdate=true;
  }
  deck();
  for(const [name,ctx,tex] of [['concrete',grain,rock],['rust',oxide,steel]]){
    const img=new Image();
    img.onload=()=>{
      ctx.filter=name==='rust'?'saturate(.64) brightness(175%) contrast(52%)':'grayscale(.8) brightness(140%) contrast(102%)';
      ctx.drawImage(img,0,0,512,512);tex.image=ctx.canvas.cloneNode();
      tex.image.getContext('2d').drawImage(ctx.canvas,0,0);tex.needsUpdate=true;
      if(name==='concrete')deck(img);
      refresh();
    };
    img.src=new URL('./media/roof/'+name+'.jpg',import.meta.url).href;
  }
  const shadow=sheet(128,128),fade=shadow.createRadialGradient(64,64,2,64,64,64);
  fade.addColorStop(0,'#100e0cd9');fade.addColorStop(.52,'#1d19168c');fade.addColorStop(1,'#14131100');
  shadow.fillStyle=fade;shadow.fillRect(0,0,128,128);
  const ao=new T.MeshBasicMaterial({opacity:.76,map:map(shadow),transparent:true,depthWrite:false});
  function contact(w,d){
    const o=new T.Mesh(new T.PlaneGeometry(w,d),ao);
    o.rotation.x=-Math.PI/2;root.add(o);return o;
  }
  const hull=contact(2.94,1.98);
  const tracks=sheet(1024,640),marks=map(tracks);
  const trace=new T.Mesh(new T.PlaneGeometry(16,10),new T.MeshBasicMaterial({map:marks,transparent:true,depthWrite:false}));
  trace.rotation.x=-Math.PI/2;trace.position.set(2,.004,0);root.add(trace);
  let last,sequence;
  function update(){
    const f=work.frame;
    hull.position.set(f.x,.006,f.z);hull.rotation.order='YXZ';hull.rotation.y=-f.angle;
    if(sequence!==work.tether){sequence=work.tether;tracks.clearRect(0,0,1024,640);last=null}
    if(last&&Math.hypot(f.x-last.x,f.z-last.z)+Math.abs(f.angle-last.angle)<.05)return;
    const steps=last?Math.ceil((Math.hypot(f.x-last.x,f.z-last.z)+Math.abs(f.angle-last.angle))/.072):1;
    for(let i=1;i<=steps;i++){
      const a=i/steps,b=1-a,prev=last||f;
      tracks.save();tracks.translate((6+prev.x*b+f.x*a)*64,(5+prev.z*b+f.z*a)*64);
      tracks.rotate(prev.angle*b+f.angle*a);
      for(const side of [-1,1]){
        tracks.fillStyle=winter?'#4848465c':'#17161154';
        tracks.fillRect(-2,side*27-7,3,14);
        tracks.fillStyle='#fff3';tracks.fillRect(1,side*27-7,1,14);
      }
      tracks.restore();
    }
    marks.needsUpdate=true;last={...f};
  }
  let sky;
  const clouds=new Image();
  clouds.onload=()=>{
    const ctx=sheet(1024,640);
    ctx.filter='saturate(.38) brightness(114%)';
    ctx.drawImage(clouds,0,0,1024,640);
    ctx.filter='none';
    const haze=ctx.createLinearGradient(0,0,0,640);
    haze.addColorStop(0,'#c7d1d32e');haze.addColorStop(.65,'#c7d1d3');
    ctx.fillStyle=haze;ctx.fillRect(0,0,1024,640);
    sky=map(ctx);refresh();
  };
  clouds.src=new URL('./media/roof/sky.jpg',import.meta.url).href;
  return {get sky(){return sky},update,contact,material(color){
    const metal=[0x46525a,0x91482d,0xa64c37,0x58656a].includes(color);
    const tex=metal?steel:rock;
    return new T.MeshStandardMaterial({color,map:tex,bumpMap:tex,bumpScale:metal?.009:.024,roughness:metal?.69:.92,metalness:metal?.24:0});
  }};
}
