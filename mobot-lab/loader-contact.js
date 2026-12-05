// Current-pose version of the independent 30.11.2026 loader contact audit.
// A carried tool triangle strictly inside a loader cylinder proves overlap.
// Overlapping bounds without that witness remain unresolved: this does not
// test reverse containment, every robot pair, or a continuous trajectory.
import {Matrix4,Triangle,Vector3} from './engine/three.module.min.js';

const tolerance=1e-6, apothem=Math.cos(Math.PI/16);
const planes=Array.from({length:16},(_,i)=>{
  const angle=2*Math.PI*(i+.5)/16;return [Math.sin(angle),Math.cos(angle)];
});

function activeTool(mechanisms,tool) {
  return (tool==='gripper'||(tool==='breaker-loader'&&mechanisms?.loaderCarriesBucketAndGrab))?mechanisms?.fingerHead:tool==='breaker-arm'?mechanisms?.breakerArm:null;
}
function supportedCylinder(mesh) {
  const g=mesh?.geometry?.parameters;
  return mesh?.isMesh&&!mesh.isInstancedMesh&&mesh.visible&&g?.radialSegments===16&&g.radiusTop===1&&g.radiusBottom===1&&
    g.height===1&&g.thetaStart===0&&Math.abs(g.thetaLength-2*Math.PI)<=1e-12&&!g.openEnded;
}
function targetPath(active,target) {
  const path=[];
  for(let current=target;current!==active;current=current.parent) {
    if(!current?.parent)throw Error('The carried tool mesh is detached');
    const index=current.parent.children.indexOf(current);
    if(index<0)throw Error('The carried tool mesh is detached');
    path.unshift(index);
  }
  return path;
}
function targetLabel(mechanisms,tool,target) {
  if(tool==='gripper')for(const finger of mechanisms.fingers||[]) {
    if(finger.jawPins?.includes(target))return 'Ось широкой губки схвата';
    if(finger.fixedPins?.includes(target))return 'Ось рычага схвата';
    if(finger.links?.includes(target.parent))return 'Рычаг широкой губки схвата';
    if(target.parent===finger.group)return target.name||'Деталь широкой губки схвата';
  }
  return target.name||(tool==='breaker-arm'?'Деталь отбойного молотка на стреле':'Деталь двупалого схвата');
}
function triangleVertices(target,triangle) {
  const position=target.geometry.attributes.position,index=target.geometry.index;
  return [0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index?index.getX(triangle*3+j):triangle*3+j).applyMatrix4(target.matrixWorld));
}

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
      normalizedMargin:margin,cylinder:cylinder.id,target:target.name||target.geometry.type,
      triangleWorld:triangleVertices(target,i/3).map(vertex=>vertex.toArray())
    };
  }
  return null;
}

export function inspectLoaderContacts(mechanisms,tool) {
  const report={status:'not-applicable',cylinders:0,broadPairs:0,testedPairs:0,witness:null,
    completeVolumeTest:false,scope:'Carried tool surface inside four conditional loader cylinders; no reverse containment or other pairs.'};
  // The loader-mounted breaker belongs to the same assembly. Its intended
  // joints must not be mistaken for independent-tool collisions.
  if(tool==='breaker-loader' && !mechanisms?.loaderCarriesBucketAndGrab)return report;
  if(!['gripper','breaker-arm','breaker-loader'].includes(tool))throw Error('Unsupported carried tool');
  const active=activeTool(mechanisms,tool);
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
    const mesh=items?.[i]?.o;
    if(!supportedCylinder(mesh))throw Error('Unsupported loader cylinder geometry');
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
    if(witness){
      report.status='confirmed';
      report.witness={...witness,tool,targetPath:targetPath(active,target),targetLabel:targetLabel(mechanisms,tool,target),
        targetUuid:target.uuid,cylinderUuid:cylinder.mesh.uuid};
      return report;
    }
  }
  report.status=candidates.length?'unresolved':'clear-in-checked-scope';
  return report;
}

// Resolve a fresh, serializable witness in the model instance that produced it.
// UUIDs disambiguate unnamed meshes; the path is relative to the active tool.
// A changed pose, tool, geometry, or invalid report cannot silently select a
// different pair. This helper only reads source geometry and world matrices.
export function resolveLoaderWitness(mechanisms,tool,witness) {
  const active=activeTool(mechanisms,tool);
  if(!active?.visible||!witness||witness.tool!==tool||!Array.isArray(witness.targetPath)||!witness.targetPath.length)return null;
  let target=active;
  for(const index of witness.targetPath) {
    if(!Number.isInteger(index)||index<0)return null;
    target=target.children?.[index];
    if(!target?.visible)return null;
  }
  const id=typeof witness.cylinder==='string'?/^(left|right)-(housing|rod)$/.exec(witness.cylinder):null;
  if(!id)return null;
  const cylinder=(id[2]==='housing'?mechanisms.loaderHousings:mechanisms.loaderScrews)?.[id[1]==='left'?0:1]?.o;
  if(!target.isMesh||target.isInstancedMesh||!target.geometry?.attributes.position||!supportedCylinder(cylinder)||
    witness.targetUuid!==target.uuid||witness.cylinderUuid!==cylinder.uuid||
    witness.target!==(target.name||target.geometry.type)||witness.targetLabel!==targetLabel(mechanisms,tool,target))return null;
  const determinant=cylinder.matrixWorld.determinant();
  if(!Number.isFinite(determinant)||Math.abs(determinant)<1e-14)return null;
  const count=target.geometry.index?.count??target.geometry.attributes.position.count;
  const point=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite);
  if(!Number.isInteger(witness.triangle)||witness.triangle<0||witness.triangle*3+2>=count||!point(witness.point)||
    !Array.isArray(witness.triangleWorld)||witness.triangleWorld.length!==3||!witness.triangleWorld.every(point)||
    !Number.isFinite(witness.normalizedMargin)||witness.normalizedMargin<=tolerance)return null;
  const vertices=triangleVertices(target,witness.triangle);
  if(vertices.some((vertex,i)=>vertex.toArray().some((value,j)=>!Number.isFinite(value)||
    Math.abs(value-witness.triangleWorld[i][j])>1e-9*Math.max(1,Math.abs(value)))))return null;
  const world=new Vector3(...witness.point),triangle=new Triangle(...vertices);
  if(triangle.getArea()===0||triangle.closestPointToPoint(world,new Vector3()).distanceToSquared(world)>1e-18)return null;
  const local=world.clone().applyMatrix4(cylinder.matrixWorld.clone().invert());
  const margin=Math.min(.5-Math.abs(local.y),...planes.map(([x,z])=>apothem-x*local.x-z*local.z));
  if(!Number.isFinite(margin)||margin<=tolerance||Math.abs(margin-witness.normalizedMargin)>1e-8)return null;
  return {target,cylinder};
}
