import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {inspectGroupPairs} from '../engine/contact.js';

const fixed=['Пояс стойки','Раскос боковой грани стойки','Пояс поперечной рамы','Связь между боковинами стойки','Раскос торцевой грани'];
const moving=['Продольный пояс стрелы','Стойка панели','Диагональ панели','Поперечная связь панели','Диагональ верхней плоскости'];
console.log('version,boom_degrees,member_pairs_tested,surface_intersections,unresolved');
const versions=process.argv.length>2?process.argv.slice(2):['plate-edges','heel-trial'];
for(const version of versions){
  const model=modelDefinition(1986,version).create(T);
  const mast=model.sections['Высокая решётчатая стойка'];
  const stationary=mast.children.filter(member=>fixed.includes(member.name));
  const truss=model.mechanisms.boom.children.filter(member=>moving.includes(member.name));
  const pairs=truss.flatMap(a=>stationary.map(b=>({id:a.name+'/'+b.name,a,b})));
  for(let degrees=0;degrees<=32;degrees++){
    model.setPose({boom:degrees});
    const report=inspectGroupPairs(pairs);
    const hits=report.filter(pair=>pair.hits.length).length;
    const unresolved=report.filter(pair=>pair.unresolved.length).length;
    console.log([version,degrees,pairs.length,hits,unresolved].join(','));
    if(version==='heel-trial' && (hits||unresolved))process.exitCode=1;
  }
}
