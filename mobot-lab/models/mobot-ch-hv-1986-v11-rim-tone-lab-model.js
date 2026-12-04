// Appearance study only: no inferred physical finish, dimensions, or profile change.
import {makeMobot1986V10Lab} from './mobot-ch-hv-1986-v10-cover-only-lab-model.js';
export function makeMobot1986V11Lab(T) {
  const model=makeMobot1986V10Lab(T);
  let rim,face;
  for(const part of model.objects){
    if(part.name==='Светлая закраина нижнего катка'){
      if(!rim){rim=part.material.clone();rim.name='Закраина: архивный тон';rim.color.setHex(0xb9b5aa);}
      part.material=rim;
    }
    if(part.name==='Лицевой диск'&&part.parent.getObjectByName('Нижний круговой элемент')){
      if(!face){face=part.material.clone();face.name='Диск катка: архивный тон';face.color.setHex(0x424242);}
      part.material=face;
    }
  }
  model.root.name='Мобот-Ч-ХВ 1986 / v11-lab';
  Object.assign(model.root.userData,{version:'1986-v11-rim-tone-lab',experimental:true,
    baseline:'v7',geometryFrom:'v10-lab',physicalScaleKnown:false,
    evidence:'Figs. 6 and 9: light rims against darker inner disks. Scene tone only, not original finish.'});
  return model;
}
