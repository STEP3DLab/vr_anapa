import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {input,report} from './hanger-compatibility.mjs';
import {referenceVariants,measureVariant} from './raised-sequence.mjs';
import {makeMobotV27Lab} from '../models/mobot-engineering-v27-jaw-only-lab-model.js';
import {modelDefinition} from '../variants.js';
import {rearRightCover} from '../models/mobot-ch-hv-1986-v9-cover-lab-model.js';
const p=n=>+n.toFixed(2);
const data={
  hanger:{scope:'Same two fixed registered views; no independent metric scale. RMS residual is percent of each crop width.',
    readings:Object.fromEntries(['original','patch'].map(id=>[id,[0,.030].map((d,i)=>{
      const r=report(input,id,[0,d,0]);
      return {variant:i?'v8/v9':'v7',frames:r.frames.map(x=>({id:x.id,errorPx:p(x.error)})),rmsPercentOfCropWidth:p(r.score)};
    })]))
  }, cover:{}, motion:{pathSamples:41,firstStepBase:0, variants:[]}
};
for(const id of ['baseline','trial','cover','cover-only']){
 const model=modelDefinition(1986,id).create(T);
 data.cover[id]={meshCount:model.objects.length,rightCoverRaisedCount:rearRightCover(model).children.filter(o=>o.name.startsWith('Выступ крышки')).length};
}
const common=JSON.parse(readFileSync(new URL('./bucket-common-results.json',import.meta.url),'utf8'));
function bucketSamples(make){
 const model=make(T,'mobile'),m=model.mechanisms;
 return [[-8,-25],[0,0],[12,7],[20,-9],[36,25]].map(([bucket,tip])=>{
  m.setWorkTool('gripper');m.setPose({bucket,tip});model.root.updateMatrixWorld(true);
  const a=[];m.scoopShell.traverseVisible(o=>{if(o.isMesh)a.push([o.matrixWorld.toArray(),Array.from(o.geometry.attributes.position.array)]);});
  return a;
 });
}
const bucketBaseline=JSON.stringify(bucketSamples(referenceVariants[0][1]));
for(const [id,make] of [...referenceVariants.slice(0,3),['v27',makeMobotV27Lab],referenceVariants[3]]){
 const {rows}=measureVariant(make,{steps:40,tools:['gripper','breaker-arm']});
 const metrics=quality=>Object.fromEntries(['gripper','breaker-arm'].map(tool=>{
  const rr=rows.filter(x=>x.quality===quality&&x.tool===tool&&x.pair==='head/working');
  return [tool,{first:Number(rr.find(x=>x.state==='surface-witness').name),pairs:rr.reduce((s,x)=>s+(x.counts['surface-witness']||0),0),unresolved:rr.reduce((s,x)=>s+(x.counts.unresolved||0),0)}];
 }));
 const d=metrics('desktop');if(JSON.stringify(d)!==JSON.stringify(metrics('mobile')))throw Error('Quality-dependent result');
 const combined=common.versions.find(x=>x.id===id);
 if(!combined&&JSON.stringify(bucketSamples(make))!==bucketBaseline)throw Error('Different bucket shell: re-run entire assembly grid for '+id);
 if(combined&&JSON.stringify(combined.paths.main)!==JSON.stringify(d))throw Error('Published path no longer matches');
 const m=make(T,'mobile').mechanisms;let below=0,min=Infinity;
 for(let b=-8;b<=36;b++)for(let t=-25;t<=25;t++){
  const y=m.auditBucketPose(-b*Math.PI/180,t*Math.PI/180).minClearanceScene;if(y < -1e-6)below++;min=Math.min(min,y);
 }
 data.motion.variants.push({id,paths:d,lipBelow:below,lipMinimum:+min.toFixed(6),assemblyBelow:(combined??common.versions[0]).assembly.below,
  assemblySource:combined?'common grid run':'same bucket geometry and transforms as v23'});
}
const floor=common.versions.find(x=>x.id==='floor-only');
data.motion.variants.push({id:floor.id,paths:floor.paths.main,lipBelow:floor.lip.below,lipMinimum:floor.lip.worst,assemblyBelow:floor.assembly.below,assemblySource:'common grid run'});
console.log(JSON.stringify(data,null,2));
