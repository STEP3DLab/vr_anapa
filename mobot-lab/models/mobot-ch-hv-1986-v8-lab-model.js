// A separate geometry hypothesis, not the accepted v7 illustration.
import {makeMobot1986} from './mobot-ch-hv-1986-research-v7-model.js';
export function makeMobot1986V8Lab(T){
 const model=makeMobot1986(T,.135);
 model.root.name='Мобот-Ч-ХВ 1986 / v8-lab';
 model.root.userData.version='1986-v8-lab';
 model.root.userData.experimental=true;
 return model;
}
