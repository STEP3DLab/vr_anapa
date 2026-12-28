// One draw call. Origins stay in yard coordinates as the vehicle rotates.
// Only new impulses cross the CPU/GPU boundary. The shader handles all motion.
export function createDust(T,yard,first) {
  const capacity=480, sign=first?1:-1;
  const origins=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  const params=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',origins);
  geometry.setAttribute('eventData',params);
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},pixels:{value:400},winter:{value:first?0:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 eventData;
      uniform float clock,pixels;
      varying vec2 mist;
      void main(){
        float t=clock-eventData.x;
        float life=eventData.y;
        if(t<0. || t>=life){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;mist=vec2(0.);return;}
        float k=t/life, a=eventData.z*6.2831853;
        float chip=step(.82,eventData.z);
        vec3 p=position;
        p.xz+=vec2(sin(11.*a),cos(7.*a))*(.018+.18*t)+vec2(.14,.08)*t*t;
        p.y+=mix(.012+(.11+.26*fract(a*17.))*t,.015+.09*4.*k*(1.-k),chip);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float r=mix(.055+.32*k,.012,chip);
        gl_PointSize=clamp(r*eventData.w*pixels/max(.1,-mv.z),1.,115.);
        mist=vec2((1.-k)*(1.-k)*(.62+.38*sin(23.*a)),chip);
      }`,
    fragmentShader:`
      uniform float winter;
      varying vec2 mist;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(uv,uv));
        vec3 c=mix(vec3(.58,.46,.32),vec3(.78,.87,.96),winter);
        gl_FragColor=vec4(c*mix(1.,.32,mist.y),mist.x*f*f*mix(.19,.88,mist.y));
      }`
  });
  const points=new T.Points(geometry,material);
  points.name='Следы движения · взвесь и крошка';
  points.frustumCulled=false;points.visible=false;points.renderOrder=4;
  yard.add(points);
  let seed=24816,index=0,time=0,until=0,run,prev,rocks=[],falling=false;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function emit(x,z,n,size) {
    for(let i=0;i<n;i++){
      const r=random(),life=(r>.82?.22:1.04)*(.55+random()*.62);
      origins.setXYZ(index,sign*x,first?.143:.15,-sign*z);
      params.setXYZW(index,time,life,r,size*(.7+random()*.55));
      index=(index+1)%capacity;
      until=Math.max(until,time+life);
    }
    origins.needsUpdate=params.needsUpdate=true;
  }
  function reset(){
    run=null;prev=null;rocks=[];falling=false;index=0;until=time=0;
    params.array.fill(0);params.needsUpdate=true;points.visible=false;
  }
  function step(dt,work,survey) {
    const id=work?work.tether:survey.trail;
    if(id!==run){reset();run=id}
    time+=dt;
    const {x,z,angle}=work?work.frame:{x:survey.forward,z:survey.left,angle:survey.heading};
    if(!prev)prev={x,z,angle};
    const distance=Math.hypot(x-prev.x,z-prev.z)+.45*Math.abs(angle-prev.angle);
    if(distance>.027){
      const c=Math.cos(angle),s=Math.sin(angle);
      for(const side of (first?[-.592,.592]:[-.4221,.4221])){
        const d=(random()-.5)*1.3;
        emit(x+c*d-s*side,z+s*d+c*side,Math.min(7,Math.ceil(distance*66)),.84);
      }
      prev={x,z,angle};
    }
    if(work){
      if(falling&&!work.falling)emit(work.load.x,work.load.z,44,1.8);
      falling=work.falling;
      work.rocks.forEach((p,i)=>{
        const old=rocks[i];
        if(!old||Math.hypot(p.x-old.x,p.z-old.z)>.026){
          if(old)emit(p.x,p.z,4,1.22);
          rocks[i]={x:p.x,z:p.z};
        }
      });
    }
    const redraw=points.visible||time<until;
    points.visible=time<until;
    material.uniforms.clock.value=time;
    return redraw;
  }
  return {step,reset,show(height,camera){
    points.visible=time<until;
    material.uniforms.pixels.value=height*.5*camera.projectionMatrix.elements[5];
  }};
}
