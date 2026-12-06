import {makeMobot1986V20Lab} from './mobot-ch-hv-1986-v20-bucket-model.js';
import {exterior} from './archive-exterior.js';

// Clearance experiment. These scene widths and the retained pivot are hypotheses.
export function makeHeelTrial(T) {
  const model=makeMobot1986V20Lab(T);
  const {boom,grab}=model.mechanisms;
  const mast=model.sections['Высокая решётчатая стойка'];
  const {remove}=exterior(T,model.objects);
  for(const member of [...mast.children]){
    const transverse=['Раскос торцевой грани','Связь между боковинами стойки'].includes(member.name);
    if(transverse && member.position.x<0 && member.position.y>.366) remove(member);
  }
  for(const member of [...boom.children]){
    if(!member.isMesh || member.name==='Палец наклона стрелы')continue;
    if(member.name==='Поперечная связь панели' && member.position.length()<.01){
      remove(member); // A transverse box occupied the same space as the pin.
      continue;
    }
    member.updateMatrix();
    const inverse=member.matrix.clone().invert();
    const geometry=member.geometry.clone(), vertices=geometry.attributes.position;
    const point=new T.Vector3();
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(member.matrix);
      const fraction=T.MathUtils.clamp(point.x/grab.position.x,0,1);
      point.z*=T.MathUtils.lerp(.17,.104,fraction)/T.MathUtils.lerp(.237,.104,fraction);
      point.applyMatrix4(inverse);
      vertices.setXYZ(i,point.x,point.y,point.z);
    }
    geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    member.geometry=geometry;
  }
  model.root.name='Мобот-Ч-ХВ / опыт зазора пяты';
  Object.assign(model.root.userData,{version:'1986-heel-trial',geometryFrom:'v20-lab',historicalDriveVerified:false});
  model.root.updateMatrixWorld(true);
  return model;
}
