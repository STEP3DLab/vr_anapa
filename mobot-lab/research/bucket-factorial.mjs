// Node 22+: node mobot-lab/research/bucket-factorial.mjs [--grid]
// The factor meshes exist only for this run. No model or web assets are rewritten.
import {readFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {fitProfile} from './bucket-profile-study.mjs';
import {measureVariant,referenceVariants} from './raised-sequence.mjs';

const modelURL=new URL('../models/mobot-engineering-v26-bucket-lab-model.js',import.meta.url);
const modelSource=readFileSync(modelURL,'utf8');
const original='profileScale:.625,dx:-.15,dy:-.125';
const tools=['gripper','breaker-arm'];
async function trial({k,dx,dy}){
  if(modelSource.split(original).length!==2)throw Error('Unexpected v26 parameter declaration');
  const source=modelSource
    .replace(/from '\.\/([^']+)'/g,(_,path)=>"from '"+new URL(path,modelURL).href+"'")
    .replace(original,`profileScale:${k},dx:${dx},dy:${dy}`);
  return (await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).makeMobotV26Lab;
}
function ground(make){
  const m=make(T,'mobile').mechanisms;let below=0,min=Infinity;
  for(let b=-8;b<=36;b++)for(let t=-25;t<=25;t++){
    const x=m.auditBucketPose(-b*Math.PI/180,t*Math.PI/180).minClearanceScene;
    if(x<0)below++;
    min=Math.min(min,x);
  }
  return {below,min:+min.toFixed(6)};
}
function motion(make,steps=20,end={}){
  const {rows,details}=measureVariant(make,{steps,end,tools});
  const summaries={};
  for(const quality of ['desktop','mobile']){
    summaries[quality]=Object.fromEntries(tools.map(tool=>{
      const rs=rows.filter(x=>x.quality===quality&&x.tool===tool&&x.pair==='head/working');
      const events=details.filter(x=>x.quality===quality&&x.tool===tool&&x.pair==='head/working'&&x.state==='surface-witness');
      const byPart={};
      for(const x of events){const part=x.b.split('/').at(-1);byPart[part]=(byPart[part]||0)+1;}
      return [tool,{firstSample:rs.find(x=>x.state==='surface-witness')?+rs.find(x=>x.state==='surface-witness').name:null,
        contactPairsAcrossSamples:events.length,unresolvedAcrossSamples:rs.reduce((n,x)=>n+(x.counts.unresolved||0),0),byPart}];
    }));
  }
  if(JSON.stringify(summaries.desktop)!==JSON.stringify(summaries.mobile))throw Error('Render qualities differ');
  return summaries.desktop;
}

const main=[['v23',{k:1,dx:0,dy:0},referenceVariants[0][1]],['control',{k:1,dx:0,dy:0}],
  ['profile-only',{k:.625,dx:0,dy:0}],['axis-only',{k:1,dx:-.15,dy:-.125}],
  ['v26',{k:.625,dx:-.15,dy:-.125},referenceVariants[3][1]]];
const report={scope:'Selected groups, finite samples, uncalibrated reconstruction. Pair counts over steps are not numbers of unique parts or real collisions.',
  firstSampleBase:0,photoPoseAngleStepDeg:1,groundGrid:2295,factors:{}};
for(const [id,preset,original] of main){
  const make=original||await trial(preset);
  report.factors[id]={preset,photo:fitProfile(preset.k,preset.dx,preset.dy),motion:motion(make),ground:ground(make)};
}
const c=report.factors.control.motion,b=report.factors.v23.motion;
for(const tool of tools)for(const key of ['firstSample','contactPairsAcrossSamples','unresolvedAcrossSamples']){
  if(c[tool][key]!==b[tool][key])throw Error('Neutral v26-derived control no longer matches v23 in this metric');
}

if(process.argv.includes('--grid')){
  const photos=[];
  for(const k of [.55,.5875,.625,.6625,.7])
    for(const dx of [-.225,-.2,-.175,-.15,-.125,-.10,-.075,-.05])
      for(const dy of [-.2,-.175,-.15,-.125,-.1,-.075,-.05])photos.push(fitProfile(k,dx,dy));
  const eligible=photos.filter(q=>Math.max(...q.frames.map(f=>f.score))<=21);
  const shortlist=[];
  for(const p of eligible){
    const make=await trial(p),m=motion(make);
    if(tools.every(t=>m[t].firstSample===null||m[t].firstSample>=b[t].firstSample))
      shortlist.push({preset:{k:p.k,dx:p.dx,dy:p.dy},photo:p,motion:m,ground:ground(make)});
  }
  report.grid={variants:photos.length,photoThresholdPerFramePx:21,photographicallyEligible:eligible.length,
    noEarlierThanV23OnCoarseMotion:shortlist.length,passedAlsoGroundVsV26:shortlist.filter(r=>r.ground.below<=report.factors.v26.ground.below).length,
    shortlist:shortlist.sort((a,b)=>a.ground.below-b.ground.below)};
}
console.log(JSON.stringify(report,null,2));
