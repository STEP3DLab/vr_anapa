// The bucket and the hammer on its cheek rotate rigidly about the same
// tilt joint. A horizontal support plane therefore depends only on each
// vertex's x/y in the tilt frame. Both angles use the viewer convention.
export function bucketGroundLimit(T,mechanisms) {
  const {bucketTilt,bucketLift,scoopShell,breakerLoader}=mechanisms;
  bucketTilt.updateWorldMatrix(true,true);
  const inverse=bucketTilt.matrixWorld.clone().invert();
  const points=new Map(),v=new T.Vector3();
  for(const group of [scoopShell,breakerLoader])group.traverseVisible(mesh=>{
    const vertices=mesh.geometry?.attributes.position;
    if(!vertices)return;
    const local=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
    for(let i=0;i<vertices.count;i++){
      v.fromBufferAttribute(vertices,i).applyMatrix4(local);
      points.set(v.x+','+v.y,[v.x,v.y]);
    }
  });
  const profile=[...points.values()];
  const ground=mechanisms.sourceProfile().lowerTrackDatum;
  const liftY=bucketLift.position.y, tiltX=bucketTilt.position.x, tiltY=bucketTilt.position.y;
  function clearance(bucket,tip) {
    const a=T.MathUtils.degToRad(-bucket),b=a+T.MathUtils.degToRad(tip);
    const centreY=liftY+Math.sin(a)*tiltX+Math.cos(a)*tiltY;
    const sin=Math.sin(b),cos=Math.cos(b);
    let lowest=Infinity;
    for(const [x,y] of profile)lowest=Math.min(lowest,x*sin+y*cos);
    return centreY+lowest-ground;
  }
  function limit(pose,key,requested) {
    const current=pose[key],direction=Math.sign(requested-current);
    const height=value=>key==='bucket'?clearance(value,pose.tip):clearance(pose.bucket,value);
    let accepted=current,priorHeight=height(current);
    // Inspect every intervening degree, including fractional restored links.
    // A link captured below the plane can still move back towards the surface.
    while(Math.abs(requested-accepted)>1e-8){
      const next=accepted+direction*Math.min(1,Math.abs(requested-accepted));
      const h=height(next);
      if(h < -1e-7 && h<=priorHeight+1e-9)break;
      accepted=next;priorHeight=h;
    }
    return accepted;
  }
  return {clearance,limit};
}
