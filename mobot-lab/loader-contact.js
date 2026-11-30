// Current-pose version of the independent 30.11.2026 loader contact audit.
// A carried tool triangle strictly inside a loader cylinder proves overlap.
// Overlapping bounds without that witness remain unresolved: this does not
// test reverse containment, every robot pair, or a continuous trajectory.
import {Matrix4,Vector3} from './engine/three.module.min.js';

const tolerance=1e-6, apothem=Math.cos(Math.PI/16);
const planes=Array.from({length:16},(_,i)=>{
  const angle=2*Math.PI*(i+.5)/16;return [Math.sin(angle),Math.cos(angle)];
});

function bounds(mesh) {
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
}
function clip(polygon,distance) {
  const result=[];
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(a),db=distance(b);
    if(da>=0)result.push(a);
    if((da>0&&db<0)||(da<0&&db>0))result.push(a.clone().lerp(b,da/(da-db)));
  }
  return result;
}
function firstWitness(target,cylinder) {
  const position=target.geometry.attributes.position,index=target.geometry.index;
  const count=index?index.count:position.count;
  const transform=new Matrix4().copy(cylinder.inverse).multiply(target.matrixWorld);
  for(let i=0;i<count;i+=3) {
    let polygon=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(transform));
    polygon=clip(polygon,p=>p.y+.5-2*tolerance);
    polygon=clip(polygon,p=>.5-2*tolerance-p.y);
    for(const [x,z] of planes) {
      if(!polygon.length)break;
      polygon=clip(polygon,p=>apothem-2*tolerance-x*p.x-z*p.z);
    }
    if(!polygon.length)continue;
    const local=polygon.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(1/polygon.length);
    const margin=Math.min(.5-Math.abs(local.y),...planes.map(([x,z])=>apothem-x*local.x-z*local.z));
    if(margin>tolerance)return {
      triangle:i/3,point:local.clone().applyMatrix4(cylinder.mesh.matrixWorld).toArray(),
      normalizedMargin:margin,cylinder:cylinder.id,target:target.name||target.geometry.type
    };
  }
  return null;
}

export function inspectLoaderContacts(mechanisms,tool) {
  const report={status:'not-applicable',cylinders:0,broadPairs:0,testedPairs:0,witness:null,
    completeVolumeTest:false,scope:'Carried tool surface inside four conditional loader cylinders; no reverse containment or other pairs.'};
  // The loader-mounted breaker belongs to the same assembly. Its intended
  // joints must not be mistaken for independent-tool collisions.
  if(tool==='breaker-loader')return report;
  if(!['gripper','breaker-arm'].includes(tool))throw Error('Unsupported carried tool');
  const active=tool==='gripper'?mechanisms?.fingerHead:mechanisms?.breakerArm;
  if(!active?.visible)throw Error('The selected carried tool is not visible');
  const targets=[];
  active.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.isInstancedMesh||!mesh.geometry?.attributes.position)throw Error('Unsupported carried tool mesh');
    targets.push(mesh);
  });
  if(!targets.length)throw Error('The carried tool has no visible geometry');
  const cylinders=[];
  for(let i=0;i<2;i++)for(const [part,items] of [['housing',mechanisms.loaderHousings],['rod',mechanisms.loaderScrews]]) {
    const mesh=items?.[i]?.o,g=mesh?.geometry?.parameters;
    if(!mesh?.isMesh||mesh.isInstancedMesh||!mesh.visible||g?.radialSegments!==16||g.radiusTop!==1||g.radiusBottom!==1||
      g.height!==1||g.thetaStart!==0||Math.abs(g.thetaLength-2*Math.PI)>1e-12||g.openEnded)
      throw Error('Unsupported loader cylinder geometry');
    const determinant=mesh.matrixWorld.determinant();
    if(!Number.isFinite(determinant)||Math.abs(determinant)<1e-14)throw Error('Degenerate loader cylinder transform');
    cylinders.push({id:(i===0?'left-':'right-')+part,mesh,box:bounds(mesh),inverse:mesh.matrixWorld.clone().invert()});
  }
  report.cylinders=cylinders.length;
  const candidates=[];
  for(const target of targets) {
    const box=bounds(target);
    for(const cylinder of cylinders)if(box.intersectsBox(cylinder.box))candidates.push({target,cylinder});
  }
  report.broadPairs=candidates.length;
  for(const {target,cylinder} of candidates) {
    report.testedPairs++;
    const witness=firstWitness(target,cylinder);
    if(witness){report.status='confirmed';report.witness=witness;return report;}
  }
  report.status=candidates.length?'unresolved':'clear-in-checked-scope';
  return report;
}
