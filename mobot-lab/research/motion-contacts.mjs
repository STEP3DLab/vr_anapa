import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {inspectGroupPairs} from '../engine/contact.js';
import {craneStudy,loaderStudy} from '../models/motion-study.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};
const read=k=>JSON.parse(readFileSync(new URL(k+'.json',import.meta.url)));
const loader=loaderStudy(T,read('motion-fit'),read('motion-marks'),true);
const mast=craneStudy(T,read('motion-check').crane.angleDegrees);
const output={loader:[],crane:[],units:'Uncalibrated model coordinates. Contacts are triangle surface witnesses on selected visible groups. Intentional mount contacts require interpretation.'};
function visibleWorldGroup(source) {
  const flat=new T.Group();
  source.traverseVisible(node=>{
    if(!node.isMesh)return;
    const local=new T.Matrix4();
    for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
      if(node.isInstancedMesh)node.getMatrixAt(i,local);
      const copy=new T.Mesh(node.geometry,node.material);
      copy.matrix.multiplyMatrices(node.matrixWorld,local);
      copy.matrixAutoUpdate=false;copy.name=node.name||node.geometry.type;flat.add(copy);
    }
  });
  flat.updateMatrixWorld(true);return flat;
}
const body=visibleWorldGroup(loader.model.parts.body);
const tracks=new T.Box3().setFromObject(loader.model.parts.tracks);
const plates=loader.lift.children.filter(o=>o.name==='Наружный контур рычага по S04');
const shell=loader.model.mechanisms.scoopShell;
const forwardPark=visibleWorldGroup(loader.model.mechanisms.gripper);
for(let step=0;step<=10;step++) {
  loader.pose(step/10);
  const outer=new T.Box3().setFromObject(plates[0]);
  const pairs=plates.flatMap((p,i)=>[{id:'plate-body-'+i,a:p,b:body},{id:'plate-shell-'+i,a:p,b:shell}]);
  pairs.push({id:'shell-body',a:shell,b:body},{id:'shell-gripper',a:shell,b:visibleWorldGroup(loader.model.mechanisms.gripper)},
    {id:'shell-gripper-held-forward',a:shell,b:forwardPark});
  const checks=inspectGroupPairs(pairs).map(({id,hits,unresolved})=>({id,hits:hits.length,
    unresolved:unresolved.length,firstWitness:hits[0]?.point.map(n=>+n.toFixed(4))??null}));
  output.loader.push({percent:10*step,nearPlateTrackGap:+(tracks.min.z-outer.max.z).toFixed(5),checks});
}
const truss=mast.model.mechanisms.boom.children.filter(p=>['Продольный пояс стрелы','Стойка панели','Диагональ панели','Поперечная связь панели','Диагональ верхней плоскости'].includes(p.name));
const posts=mast.model.sections['Высокая решётчатая стойка'].children.filter(p=>['Пояс стойки','Раскос боковой грани стойки','Пояс поперечной рамы','Связь между боковинами стойки','Раскос торцевой грани'].includes(p.name));
const pairs=truss.flatMap((a,i)=>posts.map((b,j)=>({a,b,id:i+'/'+j})));
for(const degrees of [0,8,16,24,32]) {
  mast.pose('F6');
  mast.model.setPose({boom:degrees});mast.model.root.updateMatrixWorld(true);
  const result=inspectGroupPairs(pairs);
  output.crane.push({degrees,pairs:pairs.length,hits:result.filter(p=>p.hits.length).length,
    unresolved:result.filter(p=>p.unresolved.length).length});
}
console.log(JSON.stringify(output,null,2));
