import {makeMobot1986V26a} from './mobot-ch-hv-1986-v26a-relief.js';
import {exterior} from './archive-exterior.js';

export function makeMobot1986V27a(T) {
  const model = makeMobot1986V26a(T);
  const mast = model.sections['Высокая решётчатая стойка'];
  const group = new T.Group();
  group.name = 'Наружный ступенчатый корпус за стойкой';
  group.userData.evidence = 'M02 and F6, low boom. Depth approximate. Function and lower joint unresolved.';
  mast.add(group);
  const g = exterior(T, model.objects);
  const {steel,structure} = model.materials;
  // The two stations are the centres of the top and the lower cuff on M02.
  // One visible casing only. The plane through the middle of the mast is assumed.
  const top = new T.Vector3(.3163,.8687,0);
  const cuff = new T.Vector3(.3606,.4722,0);
  const axis = cuff.clone().sub(top);
  const length = axis.length();
  const casing = new T.Group();
  casing.name = 'Ось видимого корпуса';
  casing.position.copy(top);
  casing.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  group.add(casing);
  const stemLength = .1066;
  const section = [[0,0],[0,.043],[.004,.043],[length*.82,.043],
    [length*.82,.046],[length*.855,.046],[length*.855,.036],
    [length,.036],[length,.016],[length+stemLength,.016],[length+stemLength,0]];
  g.mesh(casing,new T.LatheGeometry(section.map(([y,r])=>new T.Vector2(r,y)),36),structure,
    'Гильза, нижняя обойма и открытый стержень');
  // The visible return joins the existing top sheet. Its hidden breadth is approximate.
  g.plate(group,[[.205,.974],[.361,.974],[.367,.955],[.355,.869],
    [.286,.868],[.273,.935],[.205,.944]],.090,0,steel,'Свес верхней опоры над гильзой');
  const pose = model.setPose;
  model.setPose = values => {
    const state = pose(values);
    group.visible = Math.abs(state.boom) < 1e-6;
    return state;
  };
  model.setPose(model.defaults);
  model.root.name = 'Мобот-Ч-ХВ / v27a-lab';
  Object.assign(model.root.userData,{version:'1986-v27a-lab',geometryFrom:'v26a-lab',
    evidence:'Stepped casing visible behind the mast in two low-boom photographs. No identified drive, motion or transverse offset.'});
  return model;
}
