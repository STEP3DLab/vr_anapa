import {makeMobotV30Lab} from './mobot-engineering-v30-profile-model.js';
import {exterior} from './archive-exterior.js';

// Axial stations on the photographed housing, from its lower end toward its
// cap. The two broad bands and the narrow cap shoulder are different parts.
const fieldBands=[[-.034,.021],[.088,.137],[.147,.158]];

export function makeMobotV32Lab(T) {
  const model=makeMobotV30Lab(T,{similarCheek:true,fieldLipRise:.0075,fieldBandRanges:fieldBands});
  const k=model.mechanisms,tools=exterior(T,model.meshes,'gripper');
  const cylinder=k.gripper.getObjectByName('Боковой цилиндр у концевой оси стрелы');
  const tabs=[];
  // Stepped ends on the two collars in SKTB 2 and 4. The stepped plates sit
  // tangentially on the collars. Their hidden attachment is unresolved.
  for (const [lo,hi] of fieldBands.slice(0,2)) {
    for (const side of [-1,1]) {
      const mid=(lo+hi)/2, h=(hi-lo)*.41;
      const shape=[[mid-h,-.020],[mid+h,-.020],[mid+h,.013],[mid+h*.46,.013],
        [mid+h*.31,.007],[mid-h*.12,.007],[mid-h*.25,.014],[mid-h,.014]];
      const tab=tools.plate(k.gripper,shape,.003,side*.0353,cylinder.material,'Ступенчатый край хомута оголовка');
      tab.position.y=cylinder.position.y;
      tabs.push(tab);
    }
  }
  const setTool=k.setWorkTool;
  k.setWorkTool=tool=>{
    const active=setTool(tool);
    for (const tab of tabs)tab.visible=active==='gripper';
    return active;
  };
  k.setWorkTool('gripper');
  const profile=k.sourceProfile;
  k.sourceProfile=()=>({...profile(),version:'v32-lab'});
  model.meshCount=model.meshes.length;
  model.root.name='Мобот-Ч-ХВ-2 / v32-lab';
  Object.assign(model.root.userData,{version:'1987-v32-field-lab',geometryFrom:'v31-lab',
    evidence:'Field scoop wear edge: SKTB 2, 3, right vehicle on 6. Head clamps: SKTB 2 and 4.'});
  model.root.updateMatrixWorld(true);
  return model;
}
