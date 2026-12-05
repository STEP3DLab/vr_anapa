import {makeMobotV30Lab} from './mobot-engineering-v30-profile-model.js';

export function makeMobotV31Lab(T) {
  const model=makeMobotV30Lab(T,{similarCheek:true});
  model.root.name='Мобот-Ч-ХВ-2 / v31-lab';
  Object.assign(model.root.userData,{version:'1987-v31-cheek-lab',geometryFrom:'v30-lab',
    cheekEvidence:'Field shovel. Rear upper corner from SKTB 2, prior knee station. Upper and lower side outline checked on SKTB 4, 3 and the right-hand vehicle on 6.'});
  const previous=model.mechanisms.sourceProfile;
  model.mechanisms.sourceProfile=()=>({...previous(),version:'v31-lab'});
  return model;
}
