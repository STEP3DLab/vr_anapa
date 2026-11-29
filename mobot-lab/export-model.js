import {Scene} from './engine/three.module.min.js';

// Export a snapshot. The exporter never receives the live exhibit, so a later
// model switch or pointer movement cannot alter the asynchronous export.
export function exportSnapshot(root,metadata) {
  const scene=new Scene(),copy=root.clone(true);
  scene.name='Мобот · '+metadata.year+' · '+metadata.code;
  scene.userData.reconstruction={
    ...metadata,
    physicalScaleKnown:false,
    coordinateUnits:'Uncalibrated model units; values are not verified metres.',
    geometryStatus:metadata.version==='baseline'?'accepted research model':'experimental research candidate',
    contents:metadata.explosion>0
      ? 'Exploded presentation of the visible assemblies. Offsets are schematic, not operating positions or verified assembly distances. No animations, loads or manufacturing tolerances.'
      : 'Visible geometry in the current static pose. No animations, loads or manufacturing tolerances.',
    sourceProject:'https://step3dlab.github.io/vr_anapa/mobot-lab/'
  };
  scene.add(copy);scene.updateMatrixWorld(true);return scene;
}

export async function exportModel(root,metadata) {
  const scene=exportSnapshot(root,metadata);
  return encodeSnapshot(scene);
}

export async function encodeSnapshot(scene) {
  const {GLTFExporter}=await import('./engine/exporters/GLTFExporter.js');
  return new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true,maxTextureSize:1024});
}
