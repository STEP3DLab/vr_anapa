import {makeMobot1986V25a} from './mobot-ch-hv-1986-v25a-yoke.js';

// The photograph resolves the pitch on a short exposed part of each strip.
// Repeat that surface along the existing support. The hidden winding is unknown.
function setRibPitch(T, strip, path, count) {
  const old = strip.geometry;
  const verticesPerRib = 22;
  const oldCount = old.attributes.position.count / verticesPerRib;
  const run = path.getPoint(1).sub(path.getPoint(0));
  const positions = [], indices = [];
  const point = new T.Vector3();
  const indicesPerRib = old.index.count / oldCount;
  for (let i=0; i<count; i++) {
    const centreShift = (i+.5)/count - .5/oldCount;
    for (let j=0; j<verticesPerRib; j++) {
      // Preserve the transverse section and the occupied fraction of each pitch.
      const edgeShift = (j%2 ? .004 : -.004) * (oldCount/count-1);
      point.fromBufferAttribute(old.attributes.position,j).addScaledVector(run,centreShift+edgeShift);
      positions.push(point.x,point.y,point.z);
    }
    for (let j=0; j<indicesPerRib; j++) indices.push(i*verticesPerRib+old.index.getX(j));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  strip.geometry = geometry;
  old.dispose();
}

export function makeMobot1986V26a(T) {
  const model = makeMobot1986V25a(T);
  const boom = model.mechanisms.boom;
  const strips = boom.children.filter(o=>o.name==='Ребристый наружный элемент над поясом стрелы');
  const supports = boom.children.filter(o=>o.name==='Основа полосы над верхним поясом');
  strips.forEach((strip,i)=>setRibPitch(T,strip,supports[i].geometry.parameters.path,68));
  model.root.name = 'Мобот-Ч-ХВ / v26a-lab';
  Object.assign(model.root.userData,{version:'1986-v26a-lab',geometryFrom:'v25a-lab',
    evidence:'Exposed transverse pitch above the boom chords. Fit on hangar fig. 3, checked on the distinct fig. 6 exposure. Total historical count and internal construction unknown.'});
  return model;
}
