import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};

// The contact solver needs a world transform for each fastener in the batch.
function bodyInWorld(body) {
  const assembly = new T.Group();
  assembly.name = body.name;
  body.traverseVisible(part => {
    if (!part.isMesh) return;
    const local = new T.Matrix4();
    const count = part.isInstancedMesh ? part.count : 1;
    for (let i=0; i<count; i++) {
      if (part.isInstancedMesh) part.getMatrixAt(i,local);
      const copy = new T.Mesh(part.geometry,part.material);
      copy.name = part.name;
      copy.matrix.multiplyMatrices(part.matrixWorld,local);
      copy.matrixAutoUpdate = false;
      assembly.add(copy);
    }
  });
  assembly.updateMatrixWorld(true);
  return assembly;
}

const report = {
  scope:'Near outside carrier plate against visible body meshes, their attached drives and each instanced fastener. The fixed rear pivot is a designed contact. A surface witness alone does not determine whether a part is welded, bearing-mounted or interfering. Track separation uses bounding boxes. All lengths in uncalibrated model units.',
  versions:{}
};
for (const version of ['outer-faces','support-frames']) {
  const definition = modelDefinition(1987,version);
  const model = definition.create(T);
  const arm = model.mechanisms.bucketLift.children.find(part =>
    part.geometry?.type === 'ExtrudeGeometry' && !part.name && part.position.z<0);
  const angles = report.versions[definition.code] = {};
  for (const bucket of [-8,0,6,12,18,24,30,36]) {
    definition.pose(model,{...definition.initial,bucket});
    model.root.updateMatrixWorld(true);
    const body = bodyInWorld(model.parts.body);
    const pair = inspectGroupPairs([{id:'carrier-body',a:arm,b:body}])[0];
    const clearance = new T.Box3().setFromObject(model.parts.tracks).min.z - new T.Box3().setFromObject(arm).max.z;
    angles[bucket] = {
      trackLateralGapScene:+clearance.toFixed(6), bodyMeshCount:body.children.length,
      bodyContacts:pair.hits.map(hit=>({part:hit.parts[1],point:hit.point.map(x=>+x.toFixed(5))})),
      unresolved:pair.unresolved.map(parts=>parts[1])
    };
  }
}
console.log(JSON.stringify(report,null,2));
