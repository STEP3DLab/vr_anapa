import {makeMobot1986V27a} from './mobot-ch-hv-1986-v27a-mast.js';
import {exterior} from './archive-exterior.js';

export function makeMobot1986V28a(T) {
  const model = makeMobot1986V27a(T);
  const housing = model.root.getObjectByName('Наружный ступенчатый корпус за стойкой');
  const g = exterior(T,model.objects);
  const {steel,structure} = model.materials;
  // Visible length only, from the end of the stem to the overlap at the
  // upright. The plane through the mast is inherited from the casing fit.
  g.plate(housing,[[.127,.345],[.196,.333],[.350,.307],[.374,.306],
    [.386,.292],[.384,.272],[.364,.259],[.336,.265],[.192,.291],[.127,.298]],
    .022,-.014,steel,'Нижняя планка за стойкой');
  g.plate(housing,[[.358,.375],[.389,.370],[.395,.294],[.387,.268],
    [.368,.255],[.345,.265],[.338,.285],[.352,.325]],
    .014,-.019,structure,'Нижняя серьга видимого стержня');
  const end = g.mesh(housing,new T.CylinderGeometry(.019,.019,.010,32),structure,'Видимый торец на конце планки');
  end.rotation.x=Math.PI/2;
  end.position.set(.36781,.28503,-.002);
  model.root.name='Мобот-Ч-ХВ / v28a-lab';
  Object.assign(model.root.userData,{version:'1986-v28a-lab',geometryFrom:'v27a-lab',
    evidence:'Lower exterior strap and end face of the stem, M02 fit and separate F6 check. The inner joint, oblique stay and travel remain unresolved.'});
  model.root.updateMatrixWorld(true);
  return model;
}
