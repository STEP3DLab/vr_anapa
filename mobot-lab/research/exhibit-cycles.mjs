// Run from the repository root with Node 22+: node mobot-lab/research/exhibit-cycles.mjs
// Geometry-screening evidence only. Samples come from the displayed easing curve.
import * as T from '../engine/three.module.min.js';
import {makeMobot as baseline} from '../models/mobot-engineering-v23-model.js';
import {makeMobot as trial} from '../models/mobot-engineering-v25-jaw-edge-lab-model.js';
import {makeMobotV26Lab as bucketTrial} from '../models/mobot-engineering-v26-bucket-lab-model.js';
import {makeMobotV27Lab as jawOnly} from '../models/mobot-engineering-v27-jaw-only-lab-model.js';
import {cyclesFor,phaseProgress,sampleCycle} from '../cycles.js';
import {inspectLoaderContacts} from '../loader-contact.js';
globalThis.document={createElement:()=>({getContext:()=>null})};

const variants=[['v23',baseline],['v24b-lab',trial],
 ['v25-lab',(t,q)=>trial(t,q,{jawEdgeTrial:true})],['v26-lab',bucketTrial],['v27-lab',jawOnly]];
const tools=['gripper','breaker-arm','breaker-loader'];
const count=21, tolerance=1e-4;
const bounds=root=>{
  if(!root)throw Error('Missing comparison group');
  const boxes=[];
  root.traverseVisible(o=>{if(o.isMesh){
    const box=new T.Box3().setFromObject(o,true);
    if(box.isEmpty()||!box.min.toArray().concat(box.max.toArray()).every(Number.isFinite))throw Error('Invalid mesh bounds');
    boxes.push(box);
  }});
  if(!boxes.length)throw Error('Empty comparison group');
  return boxes;
};
const pairs=[['head','working'],['head','hood'],['working','hood']];
const report={scope:'Дискретная проверка демонстрационных циклов. Сравниваются габариты видимых сеток трёх указанных групп, четыре условных цилиндра погрузчика и плоскость опоры. На границе двух этапов положение учитывается дважды. Проверка не подтверждает движение между отсчётами, реальную геометрию, упоры, силы или другие детали.',
  groupPairs:pairs.map(p=>p.join('/')),samplesPerPhase:count,variants:{}};
for(const [id,make] of variants){
  const byQuality={};
  for(const quality of ['desktop','mobile']){
    const model=make(T,quality), m=model.mechanisms;
    const hood=model.meshes.find(o=>o.name.startsWith('Кожух с плоской'));
    const result=[];
    for(const tool of tools)for(const cycle of cyclesFor(1987,tool)){
      m.setWorkTool(tool);
      const row={cycle:cycle.id,tool,phases:cycle.stages.length,samples:0,groupChecks:0,
        boundsOverlap:0,cylinderTests:0,cylinderConfirmed:0,cylinderUnresolved:0,belowDatum:0};
      for(let phase=0;phase<cycle.stages.length;phase++){
        const a=phaseProgress(cycle,phase), b=phaseProgress(cycle,phase+1);
        for(let k=0;k<count;k++){
          m.setPose(sampleCycle(cycle,a+(b-a)*k/(count-1)).pose);model.root.updateMatrixWorld(true);
          row.samples++;
          const groups={head:bounds(m.gripper),working:bounds(tool==='breaker-loader'?m.breakerLoader:m.scoopShell),hood:bounds(hood)};
          for(const [x,y] of pairs){
            row.groupChecks++;
            if(groups[x].some(a=>groups[y].some(b=>a.intersectsBox(b))))row.boundsOverlap++;
          }
          const loader=inspectLoaderContacts(m,tool).status;
          if(loader!=='not-applicable')row.cylinderTests++;
          if(loader==='confirmed')row.cylinderConfirmed++;
          if(loader==='unresolved')row.cylinderUnresolved++;
          const clearance=m.inspectPose().clearance;
          if(!Number.isFinite(clearance))throw Error('Invalid datum clearance');
          if(clearance < -tolerance)row.belowDatum++;
        }
      }
      result.push(row);
    }
    byQuality[quality]=result;
  }
  report.variants[id]=byQuality;
}
console.log(JSON.stringify(report,null,2));
