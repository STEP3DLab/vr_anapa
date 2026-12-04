// Exploratory deformation of the two inner floor folds; fixed blade, shaft and photo points.
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from '../engine/three.module.min.js';
import {measureVariant,referenceVariants} from './raised-sequence.mjs';
const src=new URL('../models/mobot-engineering-v26-bucket-lab-model.js',import.meta.url);
const source=readFileSync(src,'utf8').replace(/from '\.\/([^']+)'/g,(_,p)=>"from '"+new URL(p,src).href+"'");
const pairs=`const sectionXY=[[-.60,-.21],[-.48,-.18],[-.10,-.13],[.015,-.04],[.075,.23]].map(scaled);`;
const cheek=`[sectionXY[0],...[[-.072,-.277],[-.049,-.277],[-.021,-.273],`;
const cheekEnd=`[.039,-.188]].map(scaled),sectionXY.at(-1)]`;
if(!source.includes(pairs)||!source.includes(cheek)||!source.includes(cheekEnd))throw Error('Source changed');
async function trial(a,b){
 const folds=`const floorNodes=[[-.60,-.21],[-.48,-.18],[-.10,-.13],[.015,-.04],[.075,.23]];
 const shifts=[0,0,${a},${b},0];
 const shiftAt=x=>{
   for(let i=1;i<floorNodes.length;i++)if(x<=floorNodes[i][0]){
    const t=THREE.MathUtils.clamp((x-floorNodes[i-1][0])/(floorNodes[i][0]-floorNodes[i-1][0]),0,1);
    return shifts[i-1]+(shifts[i]-shifts[i-1])*t;
   }
   return 0;
 };
 const deformFloor=([x,y])=>scaled([x,y+shiftAt(x)]);
 const sectionXY=floorNodes.map(deformFloor);`;
 const next=source.replace(pairs,folds).replace(cheekEnd,cheekEnd.replace('.map(scaled)','.map(deformFloor)'));
 return (await import('data:text/javascript;base64,'+Buffer.from(next).toString('base64'))).makeMobotV26Lab;
}
function rollup(result,quality,tool){
 const rows=result.rows.filter(x=>x.quality===quality&&x.tool===tool&&x.pair==='head/working');
 const details=result.details.filter(x=>x.quality===quality&&x.tool===tool&&x.pair==='head/working'&&x.state==='surface-witness');
 const key=x=>x.b.split('/').at(-1);
 const shaft=x=>key(x).startsWith('Общая ось наклона');
 const sheet=x=>key(x).startsWith('Секция дна и задней стенки');
 return {first:rows.find(x=>x.state==='surface-witness')?.name??null,
  pairs:details.length,shaft:details.filter(shaft).length,sheet:details.filter(sheet).length,
  unresolved:rows.reduce((n,x)=>n+(x.counts.unresolved||0),0)};
}
function stats(make,opts={}){
 const r=measureVariant(make,{steps:20,...opts,tools:['gripper','breaker-arm']});
 const get=quality=>Object.fromEntries(['gripper','breaker-arm'].map(t=>[t,rollup(r,quality,t)]));
 const d=get('desktop'),m=get('mobile');
 if(JSON.stringify(d)!==JSON.stringify(m))throw Error('Quality-dependent classification');
 return d;
}
function ground(make){
 const model=make(T,'mobile'), m=model.mechanisms;
 m.setPose({bucket:0,tip:0});model.root.updateMatrixWorld(true);
 const profile=m.sourceProfile(), datum=profile.lowerTrackDatum;
 const inv=m.bucketTilt.matrixWorld.clone().invert(),pts=new Map();
 m.scoopShell.traverseVisible(node=>{
   if(!node.isMesh)return;
   const attr=node.geometry.attributes.position;
   const transform=inv.clone().multiply(node.matrixWorld);
   for(let i=0;i<attr.count;i++){
     const p=new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(transform);
     pts.set([p.x,p.y].map(v=>v.toFixed(10)).join(),[p.x,p.y]);
   }
 });
 const xy=[...pts.values()], lift=m.bucketLift.position, tilt=m.bucketTilt.position;
 let below=0,worst=Infinity;
 const yAt=(liftDeg,tiltDeg)=>{
  const u=-liftDeg*Math.PI/180,v=tiltDeg*Math.PI/180,cl=Math.cos(u),sl=Math.sin(u);
  const co=Math.cos(u+v),si=Math.sin(u+v);
  return lift.y+tilt.x*sl+tilt.y*cl+Math.min(...xy.map(([x,y])=>x*si+y*co))-datum;
 };
 for(let b=-8;b<=36;b++)for(let t=-25;t<=25;t++){
   const y=yAt(b,t);if(y < -1e-6)below++;worst=Math.min(worst,y);
 }
 for(const [b,t] of [[-8,25],[0,0],[36,-25],[15,6]]){
   m.setPose({bucket:b,tip:t});model.root.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(m.scoopShell,true);
   if(Math.abs(yAt(b,t)-(box.min.y-datum))>1e-7)throw Error('Projected min disagrees with mesh');
 }
 return {below,worst:+worst.toFixed(6),datum};
}

const modes={main:{},wrist110:{wrist:110},tip20:{tip:20},yaw5:{yaw:5}};
const report={scope:'Four sampled motions, unchanged shaft and archives anchors. The two internal folds are raised independently in the full shell. Group pairing and zero-start indexing match the December 4 bucket study. This is not fabrication geometry.',
  groundGrid:2295,denseSamples:41,coarseSamples:21,selected:{a:.12,b:.08},profiles:[]};
for(const [id,a,b] of [['v26-control',0,0],['floor-test',.12,.08]]){
 const make=await trial(a,b);
 const paths={};
 for(const [name,end] of Object.entries(modes))paths[name]=stats(make,{steps:40,end});
 report.profiles.push({id,a,b,ground:ground(make),coarse:stats(make),paths});
}
if(process.argv.includes('--grid')){
 const all=[];
 for(const a of [-.12,-.08,-.04,0,.04,.08,.12])for(const b of [-.12,-.08,-.04,0,.04,.08,.12]){
   const make=await trial(a,b);
   all.push({a,b,ground:ground(make),...stats(make)});
 }
 report.grid=all;
}

if(process.argv.includes('--glb')){
  const {GLTFExporter}=await import('../engine/exporters/GLTFExporter.js');
  globalThis.FileReader=class{
    readAsArrayBuffer(blob){blob.arrayBuffer().then(data=>{this.result=data;this.onloadend?.()});}
  };
  const scene=new T.Scene();scene.name='Мобот-Ч-ХВ-2 · сравнение ковшей';
  scene.userData={researchOnly:true,historicalScaleKnown:false,units:'uncalibrated scene units',
    notes:'Исходный v26 слева, опытное дно справа. Ось и кромка без изменений. Только ковши, без приводов и шасси.'};
  for(const [index,p] of report.profiles.entries()){
    const make=await trial(p.a,p.b),model=make(T,'mobile');
    const shell=model.mechanisms.scoopShell.clone(true);
    shell.name=index?'Ковш · опытное дно':'Ковш · исходный v26';
    shell.position.set(0,0,(index-.5)*2.1);shell.rotation.set(0,0,0);
    shell.userData={...shell.userData,researchOnly:true,innerFoldA:p.a,innerFoldB:p.b};
    scene.add(shell);
  }
  const binary=await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true});
  writeFileSync(new URL('bucket-floor-comparison.glb',import.meta.url),Buffer.from(binary));
}
if(process.argv.includes('--common')){
  function lip(make){
    const m=make(T,'mobile').mechanisms;
    let below=0,worst=Infinity;
    for(let b=-8;b<=36;b++)for(let t=-25;t<=25;t++){
      const y=m.auditBucketPose(-b*Math.PI/180,t*Math.PI/180).minClearanceScene;
      if(y < -1e-6)below++;
      worst=Math.min(worst,y);
    }
    return {below,worst:+worst.toFixed(6)};
  }
  const versions=[];
  for(const [id,make] of [['v23',referenceVariants[0][1]],['v26',referenceVariants[3][1]],['floor-only',await trial(.12,.08)]]){
    const paths={};
    for(const [name,end] of Object.entries(modes)){
      paths[name]=Object.fromEntries(Object.entries(stats(make,{steps:40,end})).map(([tool,{first,pairs,unresolved}])=>[tool,{first:first===null?null:Number(first),pairs,unresolved}]));
    }
    versions.push({id,lip:lip(make),assembly:ground(make),paths});
  }
  console.log(JSON.stringify({groundGrid:2295,belowThreshold:-1e-6,sceneUnits:'uncalibrated',pathSamples:41,pathIndexBase:0,versions},null,2));
}else console.log(JSON.stringify(report,null,2));
