import {makeMobot1986V22Lab} from './mobot-ch-hv-1986-v22-ribs.js';

export function makeMobot1986V23a(T){
  const model=makeMobot1986V22Lab(T);
  // Change the two bend stations together. The bearing and the meeting lips stay at their previous stations.
  const folds=[[.050,-.040],[.133,-.0745],[.136,-.2545],[.104,-.268],[.030,-.307],[-.143,-.329]];
  for(const side of [-1,1]){
    const skin=model.sections['Ковшевая челюсть '+side].getObjectByName('Оболочка и наружные рёбра челюсти');
    const profile=[[0,.016],...folds].map(([x,y])=>new T.Vector2(side*x,y));
    const shape=new T.Shape(profile);shape.closePath();
    for(const wall of skin.children.filter(p=>p.name==='Боковая щека челюсти')){
      wall.geometry=new T.ExtrudeGeometry(shape,wall.geometry.parameters.options);
    }
    const panels=skin.children.filter(p=>p.name==='Лист ковшеобразной челюсти');
    panels.forEach((p,i)=>{
      const [x,y]=folds[i],[xx,yy]=folds[i+1],dx=side*(xx-x),dy=yy-y;
      const {height,depth}=p.geometry.parameters;
      p.geometry=new T.BoxGeometry(Math.hypot(dx,dy),height,depth);
      p.position.set(side*(x+xx)/2,(y+yy)/2,0);p.rotation.z=Math.atan2(dy,dx);
    });
    for(const rib of skin.children.filter(p=>p.name==='Наружное поперечное ребро')){
      rib.position.y=folds[rib.position.y>-.16?1:2][1];
    }
  }
  // Visible lower sleeve and its existing raised band between the collar and the traverse.
  const grip=model.mechanisms.grab,neck=grip.getObjectByName('Шейка подвеса');
  neck.scale.x=neck.scale.z=.068/neck.geometry.parameters.radiusTop;
  const ring=grip.children.filter(p=>p.name==='Поясок наружного корпуса подвеса').sort((a,b)=>a.position.y-b.position.y)[0];
  ring.scale.x=ring.scale.z=.075/ring.geometry.parameters.radiusTop;
  model.root.name='Мобот-Ч-ХВ / v23a-lab';
  Object.assign(model.root.userData,{version:'1986-v23a-folds',geometryFrom:'v22-lab',
    evidence:'Lower sleeve in Batanov/Lositsky fig. 3 and Ovchinnikov fig. 6. Jaw bend stations in figs. 6, 9 and independent hangar photograph.'});
  model.root.updateMatrixWorld(true);return model;
}
