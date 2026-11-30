import {Box3,DoubleSide,Group,Mesh,MeshStandardMaterial,SphereGeometry,Vector3} from './engine/three.module.min.js';
import {resolveLoaderWitness} from './loader-contact.js';

// A disposable view of a confirmed pair, never an alteration of the exhibit.
// The meshes share immutable geometry with the model; all presentation
// materials, instance buffers and the tiny witness marker belong to this view.
export function createLoaderContactScene(model,tool,witness) {
  if(!model?.root?.isObject3D||!Array.isArray(witness?.point)||witness.point.length!==3||
    !witness.point.every(Number.isFinite))return null;
  const pair=resolveLoaderWitness(model.mechanisms,tool,witness);
  if(!pair)return null;
  model.root.updateWorldMatrix(true,true);
  const sources=[];
  model.root.traverseVisible(node=>{if(node.isMesh)sources.push(node)});
  if(!sources.includes(pair.target)||!sources.includes(pair.cylinder)||sources.some(node=>
    node.isSkinnedMesh||!node.geometry?.attributes.position||!node.matrixWorld.elements.every(Number.isFinite)))return null;

  const root=new Group(),context=new Group();
  root.name='Осмотр подтверждённого пересечения в модели';
  root.userData={contactInspection:true,modelOnly:true,allPairsChecked:false};
  context.name='Остальная видимая геометрия';context.visible=false;root.add(context);
  const materials=Object.fromEntries(Object.entries({target:0xf8a45a,cylinder:0x68b9ef,context:0x858c90,point:0xffe57b})
    .map(([role,color])=>[role,new MeshStandardMaterial({color,metalness:.08,roughness:.6,side:DoubleSide})]));
  const instances=[];
  let target,cylinder;
  for(const source of sources) {
    const role=source===pair.target?'target':source===pair.cylinder?'cylinder':'context';
    const copy=source.clone(false);
    copy.material=materials[role];copy.userData={sourceUuid:source.uuid,contactRole:role};
    copy.matrix.copy(source.matrixWorld);copy.matrix.decompose(copy.position,copy.quaternion,copy.scale);
    copy.matrixAutoUpdate=false;copy.matrixWorldAutoUpdate=true;copy.visible=true;
    copy.name=source.name||(role==='target'?witness.targetLabel:role==='cylinder'?'Условный цилиндрический узел погрузчика':'');
    (role==='context'?context:root).add(copy);
    if(copy.isInstancedMesh)instances.push(copy);
    if(role==='target')target=copy;
    if(role==='cylinder')cylinder=copy;
  }
  root.updateMatrixWorld(true);
  // Read vertex positions directly. Computing a bounding-box cache on shared
  // geometry would write to an exhibit-owned resource.
  const pairBounds=new Box3(),vertex=new Vector3();
  for(const mesh of [target,cylinder]) {
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++)pairBounds.expandByPoint(vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld));
  }
  const markerGeometry=new SphereGeometry(.008,8,6);
  const pointAnchor=new Mesh(markerGeometry,materials.point);
  pointAnchor.name='Точка подтверждённого пересечения';pointAnchor.userData.contactRole='point';
  pointAnchor.position.fromArray(witness.point);root.add(pointAnchor);root.updateMatrixWorld(true);

  let disposed=false;
  return {
    root,groundY:model.groundY,pairBounds,pointAnchor,target,cylinder,
    setContext(show){if(!disposed)context.visible=Boolean(show)},
    dispose(){
      if(disposed)return;disposed=true;
      for(const material of Object.values(materials))material.dispose();
      markerGeometry.dispose();
      for(const mesh of instances)mesh.dispose();
      context.clear();root.clear();
    }
  };
}
