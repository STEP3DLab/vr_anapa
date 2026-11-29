import {Matrix4,Vector3} from './engine/three.module.min.js';

const renderable=node=>node.isMesh||node.isLine;

// Presentation offsets in the model's own coordinates, not a proposed order
// of disassembly or verified assembly distances. The articulated hierarchy,
// visibility and geometry buffers stay intact throughout the inspection.
export function createExplosion(model,parts,{side=1}={}) {
  const root=model.root,owners=new Map();
  function assignOwners() {
    owners.clear();
    for(const part of parts) {
      const selection=part.selection(model);
      for(const node of (Array.isArray(selection)?selection:[selection])) {
        node?.traverse(child=>{if(renderable(child))owners.set(child,part.id)});
      }
    }
  }
  let amount=0,records=[];
  const local=new Vector3(),world=new Vector3(),centre=new Vector3();
  const matrix=new Matrix4(),translation=new Matrix4();
  const vectors={body:[0,0,0],mast:[0,.45,0],turret:[0,.45,0],
    boom:[-.45*side,1.15,-.5],arm:[-.45*side,1.15,-.5],
    grab:[-1.1*side,.4,.3],tool:[-1.1*side,.4,.3],
    loader:[.8*side,.15,0],camera:[.55*side,1.2,.95]};
  function offset(part,z,fraction) {
    if(part==='track')return local.set(0,0,Math.abs(z)<.08?0:Math.sign(z)*.65*fraction);
    return local.fromArray(vectors[part]||vectors.body).multiplyScalar(fraction);
  }
  function restore() {
    for(const record of records) {
      const {node}=record;
      node.position.copy(record.position);node.quaternion.copy(record.quaternion);node.scale.copy(record.scale);
      node.matrix.copy(record.matrix);node.matrixAutoUpdate=record.auto;
      if(record.instances) {
        node.instanceMatrix.array.set(record.instances);node.instanceMatrix.needsUpdate=true;
        node.boundingBox=record.bounds?.clone()||null;node.boundingSphere=record.sphere?.clone()||null;
      }
    }
    records=[];amount=0;root.updateWorldMatrix(true,true);
  }
  function set(value) {
    restore();
    const number=Number(value);
    amount=Number.isFinite(number)?Math.max(0,Math.min(100,Math.round(number))):0;
    if(!amount)return 0;
    assignOwners();
    root.updateWorldMatrix(true,true);
    const inverseRoot=root.matrixWorld.clone().invert(),rootOrigin=new Vector3().setFromMatrixPosition(root.matrixWorld);
    root.traverse(node=>{
      if(!renderable(node))return;
      const part=owners.get(node)||'body';
      if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
      const geometryCentre=node.geometry.boundingBox.getCenter(new Vector3());
      const point=geometryCentre.clone().applyMatrix4(node.matrixWorld).applyMatrix4(inverseRoot);
      records.push({node,part,geometryCentre,point,
        world:node.matrixWorld.clone(),matrix:node.matrix.clone(),auto:node.matrixAutoUpdate,
        position:node.position.clone(),quaternion:node.quaternion.clone(),scale:node.scale.clone(),
        instances:part==='track'&&node.isInstancedMesh?node.instanceMatrix.array.slice():null,
        bounds:node.isInstancedMesh?node.boundingBox?.clone():null,
        sphere:node.isInstancedMesh?node.boundingSphere?.clone():null});
    });
    // Parent renderables precede their children. Derive each local matrix
    // from its original world transform so nested selections never move twice.
    for(const record of records) {
      const {node,part}=record;
      offset(part,record.point.z,amount/100);
      if(record.instances)local.set(0,0,0);
      world.copy(local).applyMatrix4(root.matrixWorld).sub(rootOrigin);
      const desired=translation.makeTranslation(world.x,world.y,world.z).clone().multiply(record.world);
      node.matrixAutoUpdate=false;
      node.parent.updateWorldMatrix(true,false);
      node.matrix.copy(node.parent.matrixWorld).invert().multiply(desired);
      node.updateWorldMatrix(false,false);
      if(record.instances) {
        const inverseWorld=record.world.clone().invert();
        for(let i=0;i<node.count;i++) {
          matrix.fromArray(record.instances,i*16);
          centre.copy(record.geometryCentre).applyMatrix4(matrix).applyMatrix4(record.world).applyMatrix4(inverseRoot);
          offset(part,centre.z,amount/100);
          world.copy(local).applyMatrix4(root.matrixWorld).sub(rootOrigin);
          const moved=inverseWorld.clone().multiply(translation.makeTranslation(world.x,world.y,world.z)).multiply(record.world).multiply(matrix);
          node.setMatrixAt(i,moved);
        }
        node.instanceMatrix.needsUpdate=true;node.computeBoundingBox();node.computeBoundingSphere();
      }
    }
    root.updateWorldMatrix(true,true);return amount;
  }
  return {set,restore,get amount(){return amount},get active(){return amount>0},
    get unassigned(){assignOwners();const nodes=[];root.traverse(node=>{if(renderable(node)&&!owners.has(node))nodes.push(node)});return nodes;}};
}
