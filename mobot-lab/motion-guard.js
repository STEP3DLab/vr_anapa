import * as T from './engine/three.module.min.js';
import {assessPose,pairs1986} from './pose-check.js';
import {inspectGroupPairs} from './engine/contact.js';

// Fast disjoint bounds for manual motion. Refine overlapping groups with the
// same surface tests used to inspect a stationary pose in the laboratory.
export function createMechanicalGuard(model,year,tool,datum){
  const k=model.mechanisms,temp=new T.Box3(),groups=new Map();
  function bounds(group){
    if(!groups.has(group)){
      const meshes=[];
      group.traverseVisible(o=>{
        if(!o.isMesh)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        meshes.push(o);
      });
      groups.set(group,{meshes,box:new T.Box3()});
    }
    const {meshes,box}=groups.get(group);
    box.makeEmpty();
    for(const mesh of meshes)box.union(temp.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
    return box;
  }
  // The hull is rigid in the model frame. Separate the two track runs so a
  // tool can pass in the space between them. Their boxes include the tread
  // cycle. Refine hull contact with individual surfaces, including instances.
  model.root.updateMatrixWorld(true);
  const body=year===1986?model.sections['Рама и округлый кожух']:model.parts.body;
  const sides=year===1986?[-1,1].map(sign=>model.sections['Борт '+sign]):
    model.parts.tracks.children.filter(o=>o.isGroup&&Math.abs(o.position.z)>.1);
  const tracks=sides.map(side=>new T.Box3().setFromObject(side,true).expandByScalar(.002));
  const bodyBox=new T.Box3().setFromObject(body),bodyFaces=[];
  body.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.isInstancedMesh){bodyFaces.push({mesh,box:new T.Box3().setFromObject(mesh)});return}
    const local=new T.Matrix4();
    for(let i=0;i<mesh.count;i++){
      const face=new T.Mesh(mesh.geometry,mesh.material);
      mesh.getMatrixAt(i,local);face.matrixAutoUpdate=false;
      face.matrix.multiplyMatrices(mesh.matrixWorld,local);face.updateMatrixWorld();
      bodyFaces.push({mesh:face,box:new T.Box3().setFromObject(face)});
    }
  });
  const working=year===1986?[k.scoop,k.grab]:[k.scoopShell,
    tool==='breaker-arm'?k.breakerArm:k.fingerHead,...(tool==='breaker-loader'?[k.breakerLoader]:[])];
  function chassisContact(){
    for(const group of working){
      const outer=bounds(group);
      const nearTracks=tracks.filter(box=>box.intersectsBox(outer));
      if(!nearTracks.length&&!bodyBox.intersectsBox(outer))continue;
      const fixed=bodyFaces.filter(f=>f.box.intersectsBox(outer));
      for(const mesh of groups.get(group).meshes){
        const box=temp.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        if(nearTracks.some(track=>track.intersectsBox(box)))return 'габарит гусеницы';
        const candidates=fixed.filter(f=>f.box.intersectsBox(box)).map(f=>({id:'tool/hull',a:mesh,b:f.mesh}));
        if(candidates.length&&inspectGroupPairs(candidates).some(p=>p.status!=='clear-in-checked-scope'))return 'корпус машины';
      }
    }
    return '';
  }
  const pairs=year===1986?pairs1986(model):[];
  const hood=year===1987?model.meshes.find(o=>o.name.startsWith('Кожух с плоской')):null;
  function blocked(pose,recoverGround=false){
    model.root.updateMatrixWorld(true);
    const chassis=chassisContact();
    if(chassis)return chassis;
    if(year===1986){
      if(Math.min(bounds(k.scoop).min.y,bounds(k.grab).min.y)<datum){
        const {bucketClearance,grappleClearance}=model.auditPose();
        if(Math.min(bucketClearance,grappleClearance)<-.001)return 'плоскость опоры';
      }
      const candidates=pairs.filter(p=>bounds(p.a).intersectsBox(bounds(p.b)));
      return candidates.length&&inspectGroupPairs(candidates).some(p=>p.status!=='clear-in-checked-scope')?'контакт узлов':'';
    }
    if(!recoverGround&&k.bucketGround.clearance(pose.bucket,pose.tip)<-1e-7)return 'плоскость опоры';
    const carried=tool==='breaker-arm'?k.breakerArm:k.fingerHead;
    const head=bounds(carried);
    let refine=head.min.y<datum||head.intersectsBox(bounds(k.scoopShell))||head.intersectsBox(bounds(hood));
    if(tool==='breaker-loader')refine ||= head.intersectsBox(bounds(k.breakerLoader));
    if(!refine)refine=[...k.loaderHousings,...k.loaderScrews].some(p=>head.intersectsBox(bounds(p.o)));
    if(!refine)return '';
    const {report}=assessPose(model,tool);
    if(report.status==='clear-in-checked-scope')return '';
    if(recoverGround&&report.surfaces?.ground&&['clear-in-checked-scope','not-applicable'].includes(report.loaderContacts?.status)&&
      report.surfaces.envelopes.every(e=>!e.hits.length&&!e.unresolved.length))return '';
    return report.surfaces?.ground?'плоскость опоры':'контакт узлов';
  }
  return {blocked};
}

// Inspect intervening joint poses, including a large slider or XR step.
// Old inspection links may start under the floor. The existing ground rule
// permits only increasing clearance on the way back to the working surface.
export function limitManualJoint(def,model,guard,pose,key,target){
  const floor=model.mechanisms.bucketGround;
  const lifting=floor&&(key==='bucket'||key==='tip');
  const end=lifting?floor.limit(pose,key,target):target;
  const start=pose[key],steps=Math.ceil(Math.abs(end-start)/.5);
  let value=start,reason=end!==target?'плоскость опоры':'',clearance=lifting?floor.clearance(pose.bucket,pose.tip):0;
  for(let i=1;i<=steps;i++){
    const trial=start+(end-start)*i/steps,sample={...pose,[key]:trial};
    const next=lifting?floor.clearance(sample.bucket,sample.tip):0;
    def.pose(model,{[key]:trial});
    const contact=guard.blocked(sample,clearance<0&&next>clearance);
    if(contact){reason=contact;break}
    value=trial;clearance=next;
  }
  def.pose(model,{[key]:value});
  return {value,reason};
}
