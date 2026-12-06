import {makeMobotV33Lab} from './mobot-engineering-v33-jaw-model.js';

import {makeFieldHoodMark} from './field-hood-mark.js';

export function makeMobotV34Lab(T,{snow=false}={}) {
  const model=makeMobotV33Lab(T);
  const fieldPlates=[];
  for(const {group,side,jawPins} of model.mechanisms.fingers) {
    for(const plate of group.children.filter(o=>o.name==='Волнистая кромка губки')) {
      const stand=plate.geometry,{shapes,options}=stand.parameters;
      // The outside straight run reaches the longitudinal station of the lower pin.
      const outline=shapes.getPoints().map(p=>new T.Vector2(
        Math.abs(p.x+.304)<1e-6 && Math.abs(p.y-side*.18)<1e-6 ? jawPins[1].position.x : p.x,p.y));
      fieldPlates.push({plate,stand,field:new T.ExtrudeGeometry(new T.Shape(outline),options)});
    }
  }
  const crown=makeFieldHoodMark(T,model);
  const sides=model.parts.body.children.filter(o=>o.name==='Светлый знак на торце кожуха');
  const k=model.mechanisms,setTool=k.setWorkTool,profile=k.sourceProfile;
  k.setWorkTool=tool=>{
    const active=setTool(tool);
    crown.visible=active==='gripper';
    // S04 has a plain near side. The winter exposures show a side emblem
    // on the photographed face; the opposite side has no independent check.
    for(const sign of sides)sign.visible=active!=='gripper' || (snow && sign.position.z<0);
    for(const {plate,stand,field} of fieldPlates)plate.geometry=active==='gripper'?field:stand;
    return active;
  };
  k.setWorkTool('gripper');
  k.sourceProfile=()=>({...profile(),version:snow?'v34-snow':'v34-lab'});
  model.meshCount=model.meshes.length;
  model.root.name=snow?'Мобот-Ч-ХВ-2 / v34-snow':'Мобот-Ч-ХВ-2 / v34-lab';
  Object.assign(model.root.userData,{version:snow?'1987-v34-snow':'1987-v34-jaw-break-lab',geometryFrom:'v33-lab',
    hoodFinish:snow?'SKTB winter, photos 3 and 4':'SKTB before dispatch, photo 2',
    evidence:'Crown emblem in SKTB photos 2 and 3. Outer straight edge of the field gripper cheek relative to the lower pin: SKTB photos 2, 3, 4.'});
  model.root.updateMatrixWorld(true);
  return model;
}
