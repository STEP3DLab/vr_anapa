import {makeMobotV29Lab} from './mobot-engineering-v29-workshop-lab-model.js';
import {PROFILE_V15, auditBucketPose, sweepBucketEnvelope} from './mobot-kinematics-v15.js';

// On the dispatch/snow shovel the outer carrier bearing is below the small
// circular feature on the side sheet. The inside of the bearing is unresolved.
export function makeMobotV30Lab(T, {docking=false, wholeCheekTrial=false, similarCheek=false, fieldLipRise=0, fieldBandRanges=null} = {}) {
  const model = makeMobotV29Lab(T);
  const k = model.mechanisms;
  const hinge = k.bucketTilt;
  const priorPin = hinge.position.clone();
  const fieldPin = new T.Vector3(-1.395,-.213,0);
  const shift = fieldPin.clone().sub(priorPin);
  // Inverse projection of the two ends of the visible near cheek on SKTB 2.
  // In-plane similarity keeps the transverse width of the pan.
  const profile = new T.Matrix4().set(
    .628,.154,0,-.026, -.154,.628,0,.101, 0,0,1,0, 0,0,0,1
  );
  const targetRoot = new T.Vector2(.05637,.23413);
  const offset = targetRoot.clone().sub(new T.Vector2(.075-shift.x,.23-shift.y));
  // Similarity anchored on the observed rear corner, holding the preceding
  // neutral knee station fixed. Only the v31 factory selects this transform.
  const fromRoot=new T.Vector2(.075,.23);
  const chord=new T.Vector2(-.352,.123).sub(fromRoot);
  const fieldChord=new T.Vector2(-.352-shift.x,.123-shift.y).sub(targetRoot);
  const along=chord.dot(fieldChord)/chord.lengthSq(), across=chord.cross(fieldChord)/chord.lengthSq();
  function shapePoint(v) {
    if (wholeCheekTrial) return v.applyMatrix4(profile);
    if (similarCheek) {
      const x=v.x-fromRoot.x, y=v.y-fromRoot.y;
      return v.set(targetRoot.x+along*x-across*y,targetRoot.y+across*x+along*y,v.z);
    }
    // Keep the forward panel, heel and blade at their v29 neutral stations.
    // Only the rear upper lip is traced unambiguously in both side views.
    const t=T.MathUtils.clamp((v.x+.352)/.427,0,1)*T.MathUtils.clamp((v.y+.04)/.27,0,1);
    v.x+=t*offset.x-shift.x;
    v.y+=t*offset.y-shift.y;
    return v;
  }
  // v32 uses the same local bend for the visible blade, bevel and clearance
  // probes. It tapers to zero at the lip seat on the folded floor.
  function bendLip(v) {
    v.y+=fieldLipRise*T.MathUtils.clamp((-.435-v.x)/.035,0,1);
    return v;
  }
  const changes = [];
  const keep = (mesh, geometry) => {
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    changes.push({mesh, previous:mesh.geometry, field:geometry});
  };
  for (const mesh of k.scoopShell.children) {
    if (!mesh.isMesh || ['Наружный конец оси ковша','Круглый торец цапфы ковша','Наружная накладка вокруг пальца ковша'].includes(mesh.name)) continue;
    mesh.updateMatrix();
    const geometry=mesh.geometry.clone();
    const positions=geometry.attributes.position, inverse=mesh.matrix.clone().invert();
    const v=new T.Vector3();
    for(let i=0; i<positions.count; i++) {
      v.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrix);
      shapePoint(v);
      if (fieldLipRise && (mesh===k.blade || mesh.name==='Светлая фаска вдоль режущей кромки')) bendLip(v);
      v.applyMatrix4(inverse);
      positions.setXYZ(i,v.x,v.y,v.z);
    }
    geometry.computeVertexNormals();
    keep(mesh,geometry);
  }
  const ears = k.scoopShell.children.filter(o=>o.name==='Наружная накладка вокруг пальца ковша');
  for (const ear of ears) {
    const pts = [[.046,.121],[.005,.092],[-.061,.068],[-.073,.040],[-.052,.017],
      [-.015,.001],[.011,-.030],[.032,-.021],[.043,.018]];
    const shape = new T.Shape(pts.map(p=>new T.Vector2(...p)));
    shape.closePath();
    keep(ear,new T.ExtrudeGeometry(shape,{depth:ear.geometry.parameters.options.depth,bevelEnabled:false}));
  }
  const bearings = k.bucketLift.children.filter(o=>o.geometry?.type==='CylinderGeometry' &&
    Math.abs(o.position.x-priorPin.x)<1e-6 && Math.abs(o.position.y-priorPin.y)<1e-6);
  for (const mesh of k.bucketLift.children.filter(o=>o.geometry?.type==='ExtrudeGeometry')) {
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox.min.x > -1.25) continue;
    const geometry=mesh.geometry.clone(), p=geometry.attributes.position;
    for(let i=0; i<p.count; i++) {
      const x=p.getX(i), t=T.MathUtils.clamp((-1.06-x)/.18,0,1);
      p.setXY(i,x+t*shift.x,p.getY(i)+t*shift.y);
    }
    geometry.computeVertexNormals();
    keep(mesh,geometry);
  }
  // Two broad bands and a narrow cap shoulder are distinct on both SKTB 2
  // and 4. Preserve the old axial location of the housing and its brackets.
  const bands = k.gripper.children.filter(o=>o.name==='Поясок бокового цилиндра оголовка');
  const bandRanges = fieldBandRanges ?? (wholeCheekTrial ? [[-.034,.022],[.087,.137],[.146,.157]] :
    [[-.092,-.036],[.054,.104]]);
  for (const [i,band] of bands.slice(0,bandRanges.length).entries()) {
    const [lo,hi] = bandRanges[i];
    const section = [[.031,lo],[.035,lo+.002],[.035,hi-.002],[.031,hi]];
    keep(band,new T.LatheGeometry(section.map(([r,x])=>new T.Vector2(r,x)),40));
  }

  // Use the same wear lip for analytic clearance and the exported mesh.
  const originalProfile=k.sourceProfile;
  const previousProbes=originalProfile().bucketProbes;
  const fieldProbes=previousProbes.map(p=>{
    const v=bendLip(shapePoint(new T.Vector3(p.x,p.y,p.z)));
    return {...p,x:v.x,y:v.y,z:v.z};
  });
  let dispatch;
  const activeProfile=()=>({...PROFILE_V15,loaderPivot:[k.bucketLift.position.x,k.bucketLift.position.y],
    scoopRelative:[hinge.position.x,hinge.position.y],probes:dispatch?fieldProbes:previousProbes});
  k.auditBucketPose=(lift=k.bucketLift.rotation.z,tip=hinge.rotation.z)=>auditBucketPose(lift,tip,activeProfile());
  k.sweepBucketEnvelope=(l0=-18,l1=28,t0=-38,t1=38,step=2)=>sweepBucketEnvelope(l0,l1,t0,t1,step,activeProfile());
  k.estimateBucketClearance=()=>{
    const a=k.auditBucketPose();
    return {bladeTipHeightScene:a.lowestPoint.y,nominalTrackPlaneScene:PROFILE_V15.groundY,
      relativeClearanceScene:a.minClearanceScene,underNominalPlane:a.potentialGroundCrossing,
      probeCount:a.probeCount,negativeProbeCount:a.negativeProbeCount,validated:false};
  };
  k.sourceProfile=()=>({...originalProfile(),version:'v30-lab',bucketTiltPivotRelative:[hinge.position.x,hinge.position.y],
    bucketProbes:(dispatch?fieldProbes:previousProbes).map(p=>({...p}))});
  const receiver=model.root.getObjectByName('Стыковочная воронка с опорами');
  const previousTool=k.setWorkTool;
  k.setWorkTool=tool=>{
    const active=previousTool(tool);
    dispatch=active==='gripper' && !docking;
    hinge.position.copy(dispatch?fieldPin:priorPin);
    for (const bearing of bearings) {
      bearing.position.x=hinge.position.x;
      bearing.position.y=hinge.position.y;
    }
    for(const {mesh,field,previous} of changes) mesh.geometry=dispatch?field:previous;
    receiver.visible=active==='gripper' && docking;
    k.updateLinkages();
    return active;
  };
  k.setWorkTool('gripper');
  model.root.name=wholeCheekTrial?'Опыт полного профиля ковша':'Мобот-Ч-ХВ-2 / v30-lab';
  Object.assign(model.root.userData,{version:wholeCheekTrial?'1987-full-cheek-experiment':'1987-v30-profile-lab',geometryFrom:'v29-lab',
    gripperConfiguration:docking?'docking receiver (S12/S26)':'dispatch and snow (SKTB 2/4)',
    evidence:'SKTB album photographs 2 and 4. Pose-dependent exterior fit; hidden bearings unmeasured.'});
  model.root.userData.workToolEvidence={...model.root.userData.workToolEvidence,
    gripperMount:docking?'receiver on S12/S26':'clear turret crossbar on SKTB 2/4, also 3 and right-hand machine on 6'};
  model.root.updateMatrixWorld(true);
  return model;
}
