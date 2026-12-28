// Feed-only, linear-light compositor. No readback, DOM filters or extra scene renders.
// The same linear output can be sent to a CRT texture or converted to sRGB for the browser.
const vertexShader=`
  varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const extract=`
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float cutoff;
  vec3 bright(vec2 d){
    vec3 c=texture2D(source,coord+d*texel).rgb;
    float peak=max(c.r,max(c.g,c.b));
    return min(c,vec3(6.))*smoothstep(cutoff,cutoff*1.35,peak);
  }
  void main(){
    gl_FragColor=vec4(.25*(bright(vec2(-1.,1.))+bright(vec2(1.,1.))+
                            bright(vec2(1.,-1.))+bright(vec2(-1.,-1.))),1.);
  }`;
const blur=`
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 stepUV;
  void main(){
    vec3 c=texture2D(source,coord).rgb*.227027;
    c+=.316216*(texture2D(source,coord+stepUV*1.384615).rgb+texture2D(source,coord-stepUV*1.384615).rgb);
    c+=.070270*(texture2D(source,coord+stepUV*3.230769).rgb+texture2D(source,coord-stepUV*3.230769).rgb);
    gl_FragColor=vec4(c,1.);
  }`;
const compose=`
  varying vec2 coord;
  uniform sampler2D source,depthMap,glow;
  uniform mat4 unproject;
  uniform vec3 lamp[2],axis[2];
  uniform vec2 pixel;
  uniform float winter,nearView;
  uniform int count;
  // Integrate a tapered shaft through the section of the viewing ray near
  // a lamp. Stop at the first opaque surface in the camera depth buffer.
  float scatter(vec3 v,float limit,vec3 origin,vec3 dir){
    vec3 center=origin+dir*1.85;
    float closest=dot(center,v);
    vec3 radial=center-v*closest;
    float rr=5.76-dot(radial,radial);
    if(rr<0.)return 0.;
    float radius=sqrt(rr);
    float entry=max(closest-radius,0.);
    float span=min(closest+radius,limit)-entry;
    if(span<=0.)return 0.;
    float sum=0.;
    for(int j=0;j<14;j++){
      vec3 p=v*(entry+span*(float(j)+.5)/14.)-origin;
      float z=dot(p,dir);
      float width=.08+.43*max(z,0.);
      float r2=max(.0,dot(p,p)-z*z)/(width*width);
      float falloff=smoothstep(.0,.09,z)*(1.-smoothstep(.55,3.8,z))/(.6+.88*z*z);
      sum+=falloff*max(0.,1.-r2)*max(0.,1.-r2);
    }
    return sum*span/14.;
  }
  float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
  void main(){
    float depth=texture2D(depthMap,coord).x;
    vec4 q=unproject*vec4(coord*2.-1.,depth*2.-1.,1.);
    vec3 p=q.xyz/q.w;
    float distanceToEye=length(p);
    vec3 ray=p/max(.0001,distanceToEye);
    vec3 c=texture2D(source,coord).rgb;
    // A restrained edge filter keeps the lattice boom and cables legible.
    vec3 n=texture2D(source,coord+vec2(0.,pixel.y)).rgb;
    vec3 s=texture2D(source,coord-vec2(0.,pixel.y)).rgb;
    vec3 w=texture2D(source,coord-vec2(pixel.x,0.)).rgb;
    vec3 e=texture2D(source,coord+vec2(pixel.x,0.)).rgb;
    float edge=abs(luma(n-s))+abs(luma(w-e));
    c=mix(c,(n+s+w+e)*.25,.25*smoothstep(.09,.33,edge));
    float light=0.;
    for(int i=0;i<2;i++)if(i<count)light+=scatter(ray,distanceToEye,lamp[i],axis[i]);
    c+=vec3(1.,.72,.38)*light*.50;
    c+=texture2D(glow,coord).rgb*.40;
    // Aerial perspective around the work site, kept off the extreme wide view.
    if(depth<.99999)c=mix(c,vec3(.36,.45,.52),nearView*.145*smoothstep(4.,15.,distanceToEye));
    c=max(c,vec3(0.));
    float y=luma(c);
    vec3 shade=mix(vec3(.77,.927,1.10),vec3(.77,.96,1.16),winter);
    vec3 sun=mix(vec3(1.13,1.025,.91),vec3(1.02,1.035,1.056),winter);
    c*=mix(shade,sun,smoothstep(.035,.46,y));
    c=mix(vec3(luma(c)),c,.94);
    // Filmic shoulder and lifted blue blacks. The monitor samples linear RGB.
    c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    c+=vec3(.004,.009,.014)*(1.-smoothstep(.01,.22,y));
    vec2 d=coord-.5;
    c*=1.-.145*smoothstep(.10,.51,dot(d,d));
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
    #include <colorspace_fragment>
  }`;

export function createOptics(T,R,first){
  const half=R.extensions.has('EXT_color_buffer_float');
  const type=half?T.HalfFloatType:T.UnsignedByteType;
  const gl=R.getContext();
  const levels=gl.getInternalformatParameter(gl.RENDERBUFFER,half?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const samples=matchMedia('(pointer:coarse)').matches?0:([4,2].find(n=>levels?.includes(n))||0);
  const frame=new T.WebGLRenderTarget(1,1,{type,samples,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const a=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const b=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  function program(fragmentShader,values){
    const uniforms=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false,toneMapped:false});
  }
  const texel=new T.Vector2(),stepUV=new T.Vector2(),unproject=new T.Matrix4();
  const lamp=[new T.Vector3(),new T.Vector3()],axis=lamp.map(()=>new T.Vector3());
  const bright=program(extract,{source:frame.texture,texel,cutoff:half?1.26:.96});
  const gaussian=program(blur,{source:null,stepUV});
  const grade=program(compose,{source:frame.texture,glow:a.texture,depthMap:frame.depthTexture,
    pixel:texel,unproject,lamp,axis,winter:first?0:1,nearView:1,count:0});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),grade);
  quad.frustumCulled=false;scene.add(quad);
  function pass(material,dest){
    quad.material=material;R.setRenderTarget(dest);R.render(scene,eye);
  }
  return function render(S,camera,lights,wide){
    const target=R.getRenderTarget();
    const w=target?.width||R.domElement.width,h=target?.height||R.domElement.height;
    const bw=Math.max(2,Math.ceil(w/4)),bh=Math.max(2,Math.ceil(h/4));
    frame.setSize(w,h);a.setSize(bw,bh);b.setSize(bw,bh);
    texel.set(1/w,1/h);
    try{
      R.setRenderTarget(frame);R.render(S,camera);
      unproject.copy(camera.projectionMatrixInverse);
      let count=0;
      for(const light of lights){
        if(!light.visible)continue;
        lamp[count].copy(light.position).applyMatrix4(camera.matrixWorldInverse);
        axis[count].subVectors(light.target.position,light.position).transformDirection(camera.matrixWorldInverse);
        count++;
      }
      grade.uniforms.count.value=count;
      grade.uniforms.nearView.value=wide?0:1;
      pass(bright,a);
      for(const radius of [1,2.1]){
        gaussian.uniforms.source.value=a.texture;stepUV.set(radius/bw,0);pass(gaussian,b);
        gaussian.uniforms.source.value=b.texture;stepUV.set(0,radius/bh);pass(gaussian,a);
      }
      pass(grade,target);
    }finally{R.setRenderTarget(target)}
  };
}
