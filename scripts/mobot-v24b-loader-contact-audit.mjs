import * as T from '../mobot-assets/three.core.min.js';
import {makeMobot as baseline} from '../mobot-engineering-v23-model.js';
import {makeMobot as candidate} from '../mobot-engineering-v24b-actuator-lab-model.js';
globalThis.document={createElement:()=>({getContext:()=>null})};

// Research only: check independent carried tools against loader drive cylinders.
// The clipped target surface being inside a cylinder is a witness, not a solid-volume solution.
export function auditLoaderContacts(T,baseline,candidate) {
  const tol=1e-6, V=()=>new T.Vector3(), apothem=Math.cos(Math.PI/16);
  const planes=Array.from({length:16},(_,i)=>{const a=2*Math.PI*(i+.5)/16;return [Math.sin(a),Math.cos(a)]});
  const box=o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)};
  function clip(poly,f){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],A=f(a),B=f(b);
      if(A>=0)out.push(a);
      if((A>0&&B<0)||(A<0&&B>0))out.push(a.clone().lerp(b,A/(A-B)));
    }
    return out;
  }
  function witness(target,cylinder) {
    const g=cylinder.geometry.parameters;
    if(g.radialSegments!==16||g.radiusTop!==1||g.radiusBottom!==1||g.height!==1||g.thetaStart!==0||Math.abs(g.thetaLength-2*Math.PI)>1e-12||g.openEnded)
      throw Error('Unexpected actuator mesh');
    const pos=target.geometry.attributes.position,idx=target.geometry.index,n=idx?idx.count:pos.count;
    const mat=cylinder.matrixWorld.clone().invert().multiply(target.matrixWorld);
    for(let i=0;i<n;i+=3){
      let poly=[0,1,2].map(j=>V().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(mat));
      poly=clip(poly,p=>p.y+.5-2*tol);
      poly=clip(poly,p=>.5-2*tol-p.y);
      for(const [x,z] of planes){if(!poly.length)break;poly=clip(poly,p=>apothem-2*tol-x*p.x-z*p.z);}
      if(!poly.length)continue;
      const p=poly.reduce((s,v)=>s.add(v),V()).multiplyScalar(1/poly.length);
      const margin=Math.min(.5-Math.abs(p.y),...planes.map(([x,z])=>apothem-x*p.x-z*p.z));
      if(margin>tol)return {triangle:i/3,world:cylinder.localToWorld(p.clone()).toArray(),normalizedMargin:margin};
    }
    return null;
  }
  function groups(m,tool) {
    const active=tool==='gripper'?m.fingerHead:m.breakerArm, targets=[];
    active.traverseVisible(o=>{if(o.isMesh){if(o.isInstancedMesh)throw Error('Unexpected instance in carried tool');targets.push(o);}});
    if(!targets.length)throw Error('Active carried tool has no meshes');
    const cylinders=[];
    for(let i=0;i<2;i++)cylinders.push({id:i===0?'left-housing':'right-housing',o:m.loaderHousings[i].o},{id:i===0?'left-rod':'right-rod',o:m.loaderScrews[i].o});
    return {targets,cylinders};
  }
  function examine(parts) {
    const cylinders=parts.cylinders.map(c=>({...c,b:box(c.o)}));
    let broadPairs=0,first=null;
    for(let i=0;i<parts.targets.length;i++){
      const o=parts.targets[i],b=box(o);
      for(const c of cylinders){
        if(!b.intersectsBox(c.b))continue;
        broadPairs++;
        const hit=witness(o,c.o);
        if(hit&&!first)first={cylinder:c.id,targetIndex:i,geometry:o.geometry.type,...hit};
      }
    }
    return {broadPairs,first};
  }
  const result={schema:'mobot-loader-contact-audit/1',date:'2026-11-30',threeRevision:T.REVISION,units:'uncalibrated scene units',evidenceClass:'C',physicalScaleKnown:false,releaseAllowed:false,scope:'Only the carried gripper or arm-mounted breaker surface strictly inside one of four conditional loader drive cylinders. Fixed bucket tip and track phase. No containment test in the opposite direction, no full pair search, no continuous motion or real robot certification.',grid:{yaw:[-180,-90,0,90],arm:[-18,0,25],bucket:[-8,12,36],wrist:[55,90,115],claw:[0,12,24],tip:0,track:0},qualities:{}};
  const g=result.grid;
  const critical={yaw:-90,arm:25,bucket:36,wrist:115,tip:25,claw:24,track:0};
  for(const quality of ['desktop','mobile']){
    const models=[baseline(T,quality),candidate(T,quality)],M=models.map(r=>r.mechanisms);
    const stats={};
    for(const tool of ['gripper','breaker-arm']){
      M.forEach(m=>{m.setWorkTool(tool);m.setPose({yaw:0,arm:0,wrist:90,bucket:12,tip:0,claw:4,track:0});});
      const parts=M.map(m=>groups(m,tool));
      const report={poses:0,baseline:{broadPairs:0,posesWithWitness:0,first:null},candidate:{broadPairs:0,posesWithWitness:0,first:null},candidateOnlyWitnessPoses:0,baselineOnlyWitnessPoses:0,byYaw:{}};
      for(const yaw of g.yaw)for(const arm of g.arm)for(const bucket of g.bucket)for(const wrist of g.wrist)for(const claw of tool==='gripper'?g.claw:[0]){
        const pose={yaw,arm,bucket,wrist,claw,tip:0};M.forEach(m=>m.setPose(pose));
        const hits=parts.map(examine);report.poses++;
        const r=report.byYaw[yaw]??={poses:0,baseline:0,candidate:0};r.poses++;
        for(let i=0;i<2;i++){
          const label=i===0?'baseline':'candidate',s=report[label],h=hits[i];s.broadPairs+=h.broadPairs;
          if(h.first){s.posesWithWitness++;r[label]++;s.first??={pose:{...pose,track:0},witness:h.first};}
        }
        if(hits[1].first&&!hits[0].first)report.candidateOnlyWitnessPoses++;
        if(hits[0].first&&!hits[1].first)report.baselineOnlyWitnessPoses++;
      }
      stats[tool]=report;
    }
    M.forEach(m=>{m.setWorkTool('gripper');m.setPose(critical);});
    stats.critical={pose:critical,baseline:examine(groups(M[0],'gripper')),candidate:examine(groups(M[1],'gripper'))};
    if(!stats.critical.baseline.first||!stats.critical.candidate.first)throw Error('Known independent tool/loader witness missing '+quality);
    if(stats.gripper.poses!==324||stats['breaker-arm'].poses!==108)throw Error('Grid count changed');
    result.qualities[quality]=stats;
  }
  return result;
}

console.log(JSON.stringify(auditLoaderContacts(T,baseline,candidate),null,2));
