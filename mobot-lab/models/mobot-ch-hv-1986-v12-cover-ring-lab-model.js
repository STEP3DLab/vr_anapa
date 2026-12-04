import {makeMobot1986V11Lab} from './mobot-ch-hv-1986-v11-rim-tone-lab-model.js';
import {rearRightCover} from './mobot-ch-hv-1986-v9-cover-lab-model.js';

export const coverRadiusFractionV12=.990;
export function makeMobot1986V12Lab(T) {
  const model=makeMobot1986V11Lab(T),cover=rearRightCover(model);
  const heads=cover.children.filter(o=>o.name.startsWith('Выступ крышки заднего колеса '));
  if(heads.length!==6)throw new Error('Expected six right-cover relief heads');
  const r=cover.geometry.parameters.radiusTop;
  for(const head of heads){
    const scale=r*coverRadiusFractionV12/Math.hypot(head.position.x,head.position.z);
    head.position.x*=scale;head.position.z*=scale;
  }
  model.root.name='Мобот-Ч-ХВ 1986 / v12-lab';
  Object.assign(model.root.userData,{version:'1986-v12-cover-ring-lab',experimental:true,
    baseline:'v7',geometryFrom:'v11-lab; six right-cover positions only',physicalScaleKnown:false,
    evidence:'Batanov and Lositsky fig. 3: photo-normalized radial check, no independent right-cover view.'});
  return model;
}
