// v7 with only the documented point count from the v9 right rear cover trial.
import {makeMobot1986} from './mobot-ch-hv-1986-research-v7-model.js';
import {addRightCoverRelief} from './mobot-ch-hv-1986-v9-cover-lab-model.js';
export function makeMobot1986V10Lab(T) {
  const model=addRightCoverRelief(T,makeMobot1986(T));
  model.root.name='Мобот-Ч-ХВ 1986 / v10-lab';
  Object.assign(model.root.userData,{version:'1986-v10-cover-only-lab',experimental:true,
    baseline:'v7',suspensionBase:'v7',physicalScaleKnown:false,
    evidence:'Batanov and Lositsky, Fig. 3: six visible relief points, no verified shape, height or dimensions.'});
  return model;
}
