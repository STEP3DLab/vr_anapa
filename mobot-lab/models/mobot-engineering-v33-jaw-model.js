import {makeMobotV32Lab} from './mobot-engineering-v32-field-model.js';

export function makeMobotV33Lab(T) {
  const model=makeMobotV32Lab(T);
  for (const {group,side} of model.mechanisms.fingers) {
    for (const plate of group.children.filter(p=>p.name==='Волнистая кромка губки')) {
      const {shapes,options}=plate.geometry.parameters;
      // Lower outside corner on the bright face of the field gripper.
      // The upper break, two visible pins and recessed inner edge are retained.
      const outline=shapes.getPoints().map(p=>new T.Vector2(
        Math.abs(p.x+.367)<1e-6 && Math.abs(p.y-side*.164)<1e-6 ? -.397 : p.x,p.y));
      plate.geometry=new T.ExtrudeGeometry(new T.Shape(outline),options);
    }
  }
  const profile=model.mechanisms.sourceProfile;
  model.mechanisms.sourceProfile=()=>({...profile(),version:'v33-lab'});
  model.root.name='Мобот-Ч-ХВ-2 / v33-lab';
  Object.assign(model.root.userData,{version:'1987-v33-jaw-lab',geometryFrom:'v32-lab',
    evidence:'Exterior lower corner of the broad field jaw plate: SKTB PR photos 2, 3 and 4.'});
  model.root.updateMatrixWorld(true);
  return model;
}
