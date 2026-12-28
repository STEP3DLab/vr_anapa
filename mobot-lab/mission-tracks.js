// Feed-only differential drive. Both exhibit models normally apply the same
// bounded inspection pose to the two belts. Reuse their exact axes, pitches
// and tangencies, with a separate signed odometer per side during a mission.
function path1987(points) {
  // Same closed polyline and centred tangent as the v44 source. Binary lookup
  // avoids a scan through the whole wheel contour for every link every frame.
  const s=[0];
  points.forEach(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length];
    s.push(s[i]+Math.hypot(u-x,v-y));
  });
  const length=s.at(-1),delta=length*.0001;
  function sample(distance){
    const t=((distance%length)+length)%length;
    let a=0,b=points.length;
    while(b-a>1){
      const m=(a+b)>>1;
      if(s[m]<=t)a=m;else b=m;
    }
    const [x,y]=points[a],[u,v]=points[b%points.length];
    const k=(t-s[a])/(s[b]-s[a]);
    return [x+k*(u-x),y+k*(v-y)];
  }
  function onBelt(t){
    const [x,y]=sample(t),[u,v]=sample(t-delta),[w,h]=sample(t+delta);
    return [x,y,Math.atan2(h-v,w-u)];
  }
  return {length,onBelt};
}

export function createMissionTracks(T,model,first){
  const profile=first?model.sourceProfile():model.mechanisms.sourceProfile();
  const {length,onBelt}=first?profile:path1987(profile.trackContour);
  const rise=first?(profile.shoeThickness+profile.cleatHeight)/2:profile.cleatOffset;
  const forward=first?1:-1; // Front of the 1987 machine points towards -X.
  const circles=first?[
    ...profile.wheelXs.map(x=>[x,profile.wheelY,profile.wheelRadius]),
    ...profile.endWheels
  ]:[...profile.lowerWheels,...profile.terminalWheels].map(w=>[w.x,w.y,w.r]);
  const groups=first?[model.sections['Борт -1'],model.sections['Борт 1']]:model.parts.tracks.children;
  const matrix=new T.Matrix4();
  const sides=groups.map(group=>{
    // Chassis coordinates remain valid when the whole machine is rotated
    // for the side view of the curb course.
    const z=group.position.z;
    const side=z*forward<0?'left':'right';
    const wheels=circles.map(([x,y,r])=>{
      const node=group.children.find(o=>o.isGroup&&Math.hypot(o.position.x-x,o.position.y-y)<1e-6);
      return {node,r};
    });
    const children=group.children.filter(o=>o.isInstancedMesh);
    const belt=children.find(o=>o.name.startsWith(first?'Башмаки замкнутой ленты':'Отдельные траки'));
    const cleat=children.find(o=>o.count===belt.count&&o.instanceMatrix!==belt.instanceMatrix);
    // Pins, edge strips and rib tips intentionally share the same two buffers.
    // Keep originals untouched for GLB export, studio views and plate comparison.
    function buffer(source){
      const original=source.instanceMatrix;
      const live=original.clone().setUsage(T.DynamicDrawUsage);
      const meshes=children.filter(o=>o.instanceMatrix===original);
      return {live,swap(enabled){
        for(const mesh of meshes)mesh.instanceMatrix=enabled?live:original;
      }};
    }
    const pads=buffer(belt),ribs=buffer(cleat);
    const count=belt.count,pitch=length/count;
    let previous=NaN,padVersion=-1,ribVersion=-1;
    function draw(distance){
      const phase=distance*forward;
      // The exhibit's joint setters may also rewrite these matrices while
      // the robot is stationary. In that case the same odometer needs a redraw.
      if(previous!==phase||padVersion!==pads.live.version||ribVersion!==ribs.live.version){
        const offset=phase%length;
        for(let i=0;i<count;i++){
          const [x,y,angle]=onBelt(i*pitch+offset);
          const m=matrix.makeRotationZ(angle).setPosition(x,y,0);
          m.toArray(pads.live.array,16*i);
          m.setPosition(x-rise*m.elements[1],y+rise*m.elements[0],0);
          m.toArray(ribs.live.array,16*i);
        }
        pads.live.needsUpdate=ribs.live.needsUpdate=true;
        padVersion=pads.live.version;ribVersion=ribs.live.version;
        previous=phase;
      }
      pads.swap(true);ribs.swap(true);
      for(const wheel of wheels){
        wheel.original=wheel.node.rotation.z;
        wheel.node.rotation.z=-phase/wheel.r;
        wheel.node.updateMatrixWorld(true);
      }
    }
    function restore(){
      pads.swap(false);ribs.swap(false);
      for(const wheel of wheels){
        wheel.node.rotation.z=wheel.original;
        wheel.node.updateMatrixWorld(true);
      }
    }
    return {side,z,draw,restore};
  });
  let active=false,run,last,distance=0;
  function restore(){
    if(!active)return;
    for(const side of sides)side.restore();
    active=false;
  }
  // With no drive odometer (older missions), integrate the actual chassis
  // displacement along its mid-heading, not the commanded speed at a wall.
  function sync(work,survey){
    restore();
    const mission=work||survey;
    if(!mission)return;
    const odometer=mission.beltTravel;
    const id=work?work.tether:survey.trail;
    if(!last||id!==run){
      run=id;distance=0;last={x:0,z:0,angle:0};
    }
    const frame=work?work.frame:{x:survey.forward,z:survey.left,angle:survey.heading};
    const mid=(frame.angle+last.angle)*.5;
    distance+=(frame.x-last.x)*Math.cos(mid)+(frame.z-last.z)*Math.sin(mid);
    last={...frame};
    for(const {side,z,draw} of sides){
      const travel=odometer?.[side];
      draw(Number.isFinite(travel)?travel:distance+forward*z*frame.angle);
    }
    active=true;
  }
  return {sync,restore};
}
