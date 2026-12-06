import {makeMobot1986V24} from './mobot-ch-hv-1986-v24-cover.js';

function raiseCradle(T, model) {
  const housing = model.sections['Верхний цилиндрический корпус камеры'];
  const plinth = housing.parent;
  const tray = plinth.getObjectByName('Полка под щеками камеры');
  const footY = tray.position.y + tray.geometry.parameters.height / 2;
  const axle = plinth.worldToLocal(housing.localToWorld(new T.Vector3(-.117,-.020,0)));
  // The measured vector from the shelf to the visible cap on M02. Keep the lower
  // attachment fixed. Both cap faces, barrel and external lead remain rigid.
  const offset = new T.Vector3(-.31,.245,0);
  const localOffset = housing.worldToLocal(plinth.localToWorld(axle.clone().add(offset)))
    .sub(housing.worldToLocal(plinth.localToWorld(axle.clone())));
  for (const part of housing.children) {
    if (!part.name.startsWith('Щека опоры') && !part.name.startsWith('Наружная щека опоры')) {
      part.position.add(localOffset);
      continue;
    }
    part.updateMatrix();
    const toMount = new T.Matrix4().multiplyMatrices(housing.matrix,part.matrix);
    const fromMount = toMount.clone().invert();
    const geometry = part.geometry.clone();
    const vertices = geometry.attributes.position;
    const v = new T.Vector3();
    for (let i=0;i<vertices.count;i++) {
      v.fromBufferAttribute(vertices,i).applyMatrix4(toMount);
      const height = T.MathUtils.clamp((v.y-footY)/(axle.y-footY),0,1);
      v.addScaledVector(offset,height).applyMatrix4(fromMount);
      vertices.setXYZ(i,v.x,v.y,v.z);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    part.geometry=geometry;
  }
}

function outsideWheelFaces(T,model) {
  const roadRadius=model.sourceProfile().wheelRadius;
  const wheels=model.sections['Борт 1'].children.filter(part=>part.getObjectByName('Нижний круговой элемент'));
  // M02, second lower wheel from the rear. Fit the outer lip; retain its radial
  // width, axial station and the tyre that contacts the animated belt.
  const radius=.95*roadRadius;
  for (const wheel of wheels) {
    const face=wheel.getObjectByName('Лицевой диск');
    const lip=wheel.getObjectByName('Светлая закраина нижнего катка');
    const {points,segments}=lip.geometry.parameters;
    const increase=radius-Math.max(...points.map(point=>point.x));
    face.scale.x=face.scale.z=radius/face.geometry.parameters.radiusTop;
    lip.geometry=new T.LatheGeometry(points.map(point=>new T.Vector2(point.x+increase,point.y)),segments);
  }
}

export function makeMobot1986V25a(T,{yokeTrial=false}={}) {
  const model=makeMobot1986V24(T);
  outsideWheelFaces(T,model);
  if(yokeTrial)raiseCradle(T,model);
  // The exposed cable arches between the two nose cheeks. Its two ends stay
  // on the end sheets as the boom turns. Only the visible free run is resolved.
  const loop=model.root.getObjectByName('Петля кабеля у оголовка стрелы');
  const points=[];
  for(let i=0;i<=12;i++){
    const angle=i*Math.PI/12, t=(1-Math.cos(angle))/2;
    points.push(new T.Vector3(-1.466+.010*(.5-t),.31+.02*t+.165*Math.sin(angle),.225*(.5-t)));
  }
  const {tubularSegments,radius,radialSegments}=loop.geometry.parameters;
  loop.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),tubularSegments,radius,radialSegments,false);
  const code=yokeTrial?'v25a-exp':'v25a-lab';
  model.root.name='Мобот-Ч-ХВ / '+code;
  Object.assign(model.root.userData,{version:'1986-'+code,geometryFrom:'v24-lab',
    evidence:'Right road-wheel lips: hangar fig. 3 and independent fig. 6. Nose cable: figs. 6, 3 and 9.',
    ...(yokeTrial?{experiment:'Camera fork fitted on hangar fig. 3. The optical mouth misses fig. 9 by more than in v24; no rating.'}:{})});
  model.root.updateMatrixWorld(true);
  return model;
}
