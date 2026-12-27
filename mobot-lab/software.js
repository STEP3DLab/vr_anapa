// A small, depth-tested canvas renderer for the exhibit when WebGL2 is unavailable.
// Takes the same meshes, cameras, material colours and live monitor textures as the GPU path.
export function makeCanvasRenderer(T) {
 const domElement=document.createElement('canvas'), ctx=domElement.getContext('2d',{alpha:true});
 const maps=new WeakMap(),images=new WeakMap(),v=new T.Vector3(),n=new T.Vector3();
 let ratio=1,w=300,h=150,target=null,buff=new Float32Array(4096);
 const projection=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3(),temp=new T.Matrix4();
 const frustum=new T.Frustum(),worldBox=new T.Box3(),boxCache=new WeakMap();
 const c=new T.Color(),up=new T.Vector3(0,1,0),eye=new T.Vector3(),key=new T.Vector3(),rim=new T.Vector3(),half=new T.Vector3();
 const read=map=>{
   if(!map)return null;
   if(images.has(map))return images.get(map);
   const tex=map.image;
   if(!tex?.getContext)return null;
   if(map.userData?.liveDose||!maps.has(tex))maps.set(tex,tex.getContext('2d').getImageData(0,0,tex.width,tex.height));
   return maps.get(tex);
 };
 function draw(scene,camera,W,H){
  const image=ctx.createImageData(W,H),pix=image.data,depth=new Float64Array(W*H).fill(2);
  if(scene.background?.isColor){
   c.copy(scene.background).convertLinearToSRGB();
   for(let p=0;p<pix.length;p+=4){pix[p]=255*c.r;pix[p+1]=255*c.g;pix[p+2]=255*c.b;pix[p+3]=255}
  }
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projection);
  camera.getWorldDirection(eye).negate();
  key.set(-.56,.91,.33).addScaledVector(eye,.52).normalize();
  half.copy(key).add(eye).normalize();rim.set(.69,.46,-.44).normalize();
  function surface(mesh,world){
   const mat=mesh.material;
   if(!mat||!mat.visible||!mat.color||mat.isShadowMaterial||mat.opacity<.49||mat.transparent&&!mat.depthWrite)return;
   const g=mesh.geometry,attr=g.attributes,pos=attr.position,nor=attr.normal,uv=attr.uv,ix=g.index?.array;
   if(!pos||!pos.count)return;
   // Conservative world AABB: retain intersecting geometry even under
   // nonuniform scale, rotation, inherited shear and instanced transforms.
   // Dynamic points/vertices are not modified by the CPU renderer.
   if(mesh.frustumCulled!==false){
    const cached=boxCache.get(g);
    if(!cached||cached.attribute!==pos||cached.version!==pos.version){
     g.computeBoundingBox();boxCache.set(g,{attribute:pos,version:pos.version});
    }
    if(g.boundingBox&&!g.boundingBox.isEmpty()&&
       !frustum.intersectsBox(worldBox.copy(g.boundingBox).applyMatrix4(world)))return;
   }
   const map=uv&&read(mat.map),tex=map?.data;
   const count=pos.count;
   matrix.multiplyMatrices(projection,world);normal.getNormalMatrix(world);
   if(buff.length<count*6)buff=new Float32Array(count*6+256);
   const f=buff,gloss=mat.metalness||0,shiny=2+42*(1-(mat.roughness||.5));
   c.copy(mat.color).convertLinearToSRGB();
   const R=247*c.r,G=249*c.g,B=251*c.b;
   const basic=mat.isMeshBasicMaterial,flip=mat.map?.flipY!==false||mat.map?.isRenderTargetTexture;
   const a=matrix.elements;
   for(let i=0,k=0;i<count;i++,k+=6){
    v.fromBufferAttribute(pos,i);
    let x=v.x,y=v.y,z=v.z,iw=1/(a[3]*x+a[7]*y+a[11]*z+a[15]);
    f[k]=W*.5*(1+(a[0]*x+a[4]*y+a[8]*z+a[12])*iw)-.5;
    f[k+1]=H*.5*(1-(a[1]*x+a[5]*y+a[9]*z+a[13])*iw)-.5;
    f[k+2]=(a[2]*x+a[6]*y+a[10]*z+a[14])*iw;
    if(nor&&!basic){
     n.fromBufferAttribute(nor,i).applyNormalMatrix(normal);
     f[k+3]=.675+.115*n.y+.255*Math.max(0,n.dot(key))+.166*Math.max(0,n.dot(rim));
     f[k+4]=(.25+gloss)*(49*Math.pow(Math.max(0,n.dot(half)),shiny)+15*Math.pow(1-Math.abs(n.dot(eye)),3));
    }else{f[k+3]=1;f[k+4]=0}
    f[k+5]=iw;
   }
   const end=ix?ix.length:count,front=mat.side===T.FrontSide;
   for(let i=0;i<end;i+=3){
    const p=(ix?ix[i]:i)*6,q=(ix?ix[i+1]:i+1)*6,r=(ix?ix[i+2]:i+2)*6;
    if(f[p+5]<=0||f[q+5]<=0||f[r+5]<=0)continue;
    let x=f[p],y=f[p+1],u=f[q]-x,t=f[q+1]-y,s=f[r]-x,l=f[r+1]-y,d=u*l-t*s;
    if((front&&d>0)||Math.abs(d)<1e-7)continue;
    const x0=Math.max(0,Math.ceil(Math.min(x,f[q],f[r]))),x1=Math.min(W-1,Math.floor(Math.max(x,f[q],f[r])));
    if(x1<x0)continue;
    const y0=Math.max(0,Math.ceil(Math.min(y,f[q+1],f[r+1]))),y1=Math.min(H-1,Math.floor(Math.max(y,f[q+1],f[r+1])));
    if(y1<y0)continue;
    l/=d;s/=d;u/=d;t/=d;
    for(let j=y0;j<=y1;j++){
     let b=(x0-x)*l-(j-y)*s,cc=(j-y)*u-(x0-x)*t;
     for(let i2=x0,idx=j*W+x0;i2<=x1;i2++,idx++,b+=l,cc-=t){
      const aa=1-b-cc;
      if(aa<-.00001||b<-.00001||cc<-.00001)continue;
      let z=aa*f[p+2]+b*f[q+2]+cc*f[r+2];
      if(z>=depth[idx]||z< -1||z>1)continue;
      const light=aa*f[p+3]+b*f[q+3]+cc*f[r+3],spec=aa*f[p+4]+b*f[q+4]+cc*f[r+4];
      let rr=R*light,gg=G*light,bb=B*light;
      if(tex){
       let pa=aa*f[p+5],pb=b*f[q+5],pc=cc*f[r+5],k=1/(pa+pb+pc);
       let tx=(pa*uv.getX(p/6)+pb*uv.getX(q/6)+pc*uv.getX(r/6))*k;
       let ty=(pa*uv.getY(p/6)+pb*uv.getY(q/6)+pc*uv.getY(r/6))*k;
       let off=4*(Math.min(map.width-1,Math.max(0,Math.floor(tx*map.width)))+map.width*Math.min(map.height-1,Math.max(0,Math.floor((flip?1-ty:ty)*map.height))));
       if(tex[off+3]<120)continue;
       rr*=tex[off]/255;gg*=tex[off+1]/255;bb*=tex[off+2]/255;
      }
      depth[idx]=z;const o=idx*4;
      pix[o]=rr+spec+3;pix[o+1]=gg+spec+4;pix[o+2]=bb+spec+5;pix[o+3]=255;
     }
    }
   }
  }
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.isInstancedMesh)return surface(mesh,mesh.matrixWorld);
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,temp);surface(mesh,temp.premultiply(mesh.matrixWorld))}
  });
  // Small-scale ambient shading at depth discontinuities.
  if(!target&&W>240){
   const a=Math.max(1,Math.round(W/640)),b=a*W;
   const step=camera.isOrthographicCamera?.022/(camera.far-camera.near):.000083;
   for(let y=a;y<H-a;y++)for(let x=a,i=y*W+a;x<W-a;x++,i++){
    if(depth[i]===2)continue;
    const z=depth[i]-step;
    const occlusion=(depth[i-a]<z)+(depth[i+a]<z)+(depth[i-b]<z)+(depth[i+b]<z);
    if(occlusion){
     const shade=1-.059*occlusion,o=i*4;
     pix[o]*=shade;pix[o+1]*=shade;pix[o+2]*=shade;
    }
   }
  }
  return image;
 }
 return {domElement,isCanvasFallback:true,shadowMap:{},
  setPixelRatio(d){ratio=d},getPixelRatio(){return ratio},
  setSize(width,height,style=true){w=Math.max(1,Math.round(width*ratio));h=Math.max(1,Math.round(height*ratio));domElement.width=w;domElement.height=h;
   if(style){domElement.style.width=width+'px';domElement.style.height=height+'px'}},
  setRenderTarget(t){target=t},
  readRenderTargetPixels(t,x,y,width,height,out){
   const src=images.get(t.texture).data;
   for(let j=0;j<height;j++)for(let i=0;i<width*4;i++){
    const s=src[(height-1-j)*width*4+i]/255;
    out[j*width*4+i]=i%4===3?255:Math.round(255*(s<.04045?s/12.92:Math.pow((s+.055)/1.055,2.4)));
   }
  },
  render(scene,cam){
   if(target)images.set(target.texture,draw(scene,cam,target.width,target.height));
   else ctx.putImageData(draw(scene,cam,w,h),0,0)
  }
 };
}
