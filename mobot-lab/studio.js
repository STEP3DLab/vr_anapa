// Reflectors for a neutral studio. All sources are generated locally; the archive photographs are only displayed in the adjacent panel.
export function studio(T,renderer,scene){
 const w=256,h=128,data=new Uint16Array(4*w*h),half=T.DataUtils.toHalfFloat;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const v=(y+.5)/h,u=(x+.5)/w,i=(y*w+x)*4;
  const panel=(cx,cy,dx,dy)=>Math.exp(-Math.pow((u-cx)/dx,8)-Math.pow((v-cy)/dy,8));
  const a=.06+.12*Math.abs(v-.52)*2+.24*Math.max(0,Math.sin((v-.5)*4));
  const warm=panel(.21,.69,.094,.106)*2.15+panel(.81,.53,.045,.23)*1.1;
  const cool=panel(.52,.62,.032,.18)*2.3+panel(.68,.815,.155,.036)*1.9;
  data[i]=half(a+warm+.81*cool);data[i+1]=half(a+.964*warm+.926*cool);data[i+2]=half(a+.906*warm+cool);data[i+3]=half(1)
 }
 const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
 env.mapping=T.EquirectangularReflectionMapping;env.minFilter=env.magFilter=T.LinearFilter;env.needsUpdate=true;
 scene.environment=env;scene.environmentIntensity=.72;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 scene.add(new T.HemisphereLight(0xf1f5ff,0xb4a897,1.08));
 for(const [col,p,x,y,z] of [[0xfff5e9,2.04,-3.4,6,3.9],[0xdceaff,1.9,2.4,4.4,-4.2],[0xffe4c2,.66,4,2.3,2.2]]){
  const l=new T.DirectionalLight(col,p);l.position.set(x,y,z);scene.add(l)
 }
}
export function finish(T,m){
 const done=new Set();
 let seed=187310;
 const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const size=256,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const a=168+18*(random()-.5)+12*Math.sin(.53*y)*Math.cos(.02454*x);
  data[i]=data[i+1]=data[i+2]=a;data[i+3]=255
 }
 for(let k=0;k<145;k++){
  const x=Math.floor(random()*size),y=Math.floor(random()*size),len=Math.floor(19*random()+1);
  for(let t=0;t<len;t++){let i=(y*size+(x+t)%size)*4;data[i]=data[i+1]=data[i+2]=108+35*random()}
 }
 for(let i=2;i<data.length;i+=4)data[i]=255;
 const cv=document.createElement('canvas');cv.width=cv.height=size;
 const ctx=cv.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(data.buffer),size,size),0,0);
 const brush=new T.CanvasTexture(cv);brush.flipY=false;
 const noUV=new Set();
 m.root.traverse(o=>{if(o.isMesh&&!o.geometry.attributes.uv)noUV.add(o.material)});
 brush.needsUpdate=true;brush.wrapS=brush.wrapT=T.RepeatWrapping;brush.magFilter=T.LinearFilter;brush.minFilter=T.LinearMipMapLinearFilter;brush.generateMipmaps=true;brush.repeat.set(1.6,1.6);
 m.root.traverse(o=>{
  if(!o.isMesh)return;
  o.castShadow=o.receiveShadow=true;
  const mat=o.material;
  if(!mat.isMeshStandardMaterial || done.has(mat)||mat.transparent)return;
  done.add(mat);
  if(mat.metalness>.15&&!mat.metalnessMap&&mat.roughness>.2&&!mat.roughnessMap&&!mat.map&&o.geometry.attributes.uv){
   if(noUV.has(mat))return;
   mat.roughnessMap=brush;mat.metalnessMap=brush;
   mat.roughness=Math.min(.94,mat.roughness*1.41);
   if(!mat.bumpMap){mat.bumpMap=brush;mat.bumpScale=.00017}
  }
 });return m
}
