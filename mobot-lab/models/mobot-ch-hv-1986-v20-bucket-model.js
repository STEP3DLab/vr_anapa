import {makeMobot1986V19Lab} from './mobot-ch-hv-1986-v19-mast-model.js';

export function makeMobot1986V20Lab(T) {
  const model=makeMobot1986V19Lab(T);
  const scoop=model.mechanisms.scoop;
  // The long upper run is straight between the back and the knee on fig. 6.
  // Keep the tip, the bend, the folding pan and the tilt bearings in place.
  const rear=new T.Vector2(-.091,.228), knee=new T.Vector2(.364,.055);
  const height=x=>rear.y+(x-rear.x)*(knee.y-rear.y)/(knee.x-rear.x);
  for (const part of scoop.children) {
    if (part.name==='Боковина ковша') {
      const {shapes,options}=part.geometry.parameters;
      const points=shapes.getPoints().map(p=>new T.Vector2(p.x,Math.abs(p.x-.117)<1e-6?height(p.x):p.y));
      part.geometry=new T.ExtrudeGeometry(new T.Shape(points),options);
    } else if (part.name==='Отбортованная верхняя кромка щеки') {
      const {path,radius,radialSegments}=part.geometry.parameters;
      const [back,,corner,end]=path.points;
      const edge=new T.CurvePath();
      edge.add(new T.LineCurve3(back,corner));
      edge.add(new T.LineCurve3(corner,end));
      part.geometry=new T.TubeGeometry(edge,40,radius,radialSegments,false);
    } else if (part.name==='Светлый участок нижней окантовки ковша') {
      // Midline of the exposed strip on F6, descending towards the lip.
      // Its interrupted lengths are retained where dirt obscures the edge.
      const slope=-.14;
      part.position.y=-.17+slope*part.position.x;
      part.rotation.z=Math.atan(slope);
      part.scale.x=Math.hypot(1,slope);
    }
  }
  model.root.name='Мобот-Ч-ХВ / v20-lab';
  Object.assign(model.root.userData,{version:'1986-v20-bucket-lab',geometryFrom:'v19-lab',
    evidence:'Bucket side upper run and lower trim: Ovchinnikov et al. fig. 6; independent raised loaded scoop in Batanov and Lositsky fig. 3.'});
  model.root.updateMatrixWorld(true);
  return model;
}
