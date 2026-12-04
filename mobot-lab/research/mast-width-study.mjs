// Run from repo root: node mobot-lab/research/mast-width-study.mjs
// Screen-space trial only. The top band and the projected post centres may not
// be the same physical edges. This does not change the reconstruction.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {makeMobot1986V11Lab} from '../models/mobot-ch-hv-1986-v11-rim-tone-lab-model.js';

const arch = name => JSON.parse(readFileSync(new URL('../../research/mobot/1986/v7/'+name,import.meta.url),'utf8'));
const rad=T.MathUtils.degToRad;
const rounded=(x,n=2)=>Number(x.toFixed(n)) || 0;
const extents=vertices=>{
 const values=vertices.map(v=>v[0]);return [Math.min(...values),Math.max(...values)];
};
const mid=a=>(a[0]+a[1])/2;
const length=a=>a[1]-a[0];

export function studyMastWidth(){
 const raw=arch('experiments/boom-photo.json'), views=arch('registration/registration.json').views;
 const model=makeMobot1986V11Lab(T);
 model.setPose({yaw:0,boom:0});
 const {turntable}=model.mechanisms;
 const mast=model.sections['Высокая решётчатая стойка'];
 const posts=mast.children.filter(o=>o.name==='Пояс стойки').map(o=>{
  const h=o.geometry.parameters.height/2;
  return [-h,h].map(y=>turntable.worldToLocal(o.localToWorld(new T.Vector3(0,y,0))));
 });
 if(posts.length!==4)throw Error('Expected four post meshes');
 const centre=new T.Vector3();
 for(const [,p] of posts)centre.addScaledVector(p,1/posts.length);
 const origin=turntable.getWorldPosition(new T.Vector3());

 function projected(fig,s,dy=0,dr=0){
  const cam=views[fig].camera;
  const a=rad(cam.azimuth),e=rad(cam.elevation),r=rad(cam.roll+dr),yaw=rad(raw.baseline[fig].selected.angles[0]+dy);
  function project(p,top){
   const q=p.clone();
   if(top){q.x=centre.x+(q.x-centre.x)*s;q.z=centre.z+(q.z-centre.z)*s;}
   q.applyAxisAngle(new T.Vector3(0,1,0),yaw).add(origin);
   const x=q.x*Math.cos(a)-q.z*Math.sin(a);
   const y=-q.x*Math.sin(a)*Math.sin(e)+q.y*Math.cos(e)-q.z*Math.cos(a)*Math.sin(e);
   return [cam.cx+(x*Math.cos(r)-y*Math.sin(r))*cam.pxPerSceneUnit,cam.cy+(-x*Math.sin(r)-y*Math.cos(r))*cam.pxPerSceneUnit];
  }
  return posts.map(pair=>[project(pair[0],false),project(pair[1],true)]);
 }
 const base6=projected('fig6',1);const m6=raw.bands.fig6.upper;
 const candidates=Array.from({length:11},(_,i)=>1+i*.05);
 const error=(w,target)=>Math.abs(w-target);
 const choose=s=>error(length(extents(projected('fig6',s).map(v=>v[1]))),m6[1]-m6[0]);
 const selected=candidates.slice().sort((a,b)=>choose(a)-choose(b)||a-b)[0];
 const data={version:'v11-lab',kind:'in-plane projection only',training:'fig6',holdout:'fig9',trialTopScale:selected,
  factors:candidates.map(x=>rounded(x)),sensitivity:{yawDegrees:[-5,0,5],rollDegrees:[-2,0,2]},
  baseChassisCameraUnchanged:true,trialIsNotAdopted:true,views:{}};
 for(const fig of ['fig6','fig9']){
  const [left,right,y,readRadius]=raw.bands[fig].upper;
  const target=[left,right];
  const base=projected(fig,1), candidate=projected(fig,selected);
  const a=extents(base.map(x=>x[1])),b=extents(candidate.map(x=>x[1]));
  const absEdge=(p)=> (Math.abs(p[0]-target[0])+Math.abs(p[1]-target[1]))/2;
  const sensitivity=[];
  for(const dy of data.sensitivity.yawDegrees)for(const dr of data.sensitivity.rollDegrees){
   const o=extents(projected(fig,1,dy,dr).map(x=>x[1])),q=extents(projected(fig,selected,dy,dr).map(x=>x[1]));
   sensitivity.push([error(length(o),length(target))-error(length(q),length(target)),absEdge(o)-absEdge(q)]);
  }
  const minmax=xs=>[rounded(Math.min(...xs)),rounded(Math.max(...xs))];
  data.views[fig]={sourceBand:{edges:target,level:y,verticalReadHalfWindow:readRadius},
   projectedWidth:[rounded(length(a)),rounded(length(b))],widthError:[rounded(error(length(a),length(target))),rounded(error(length(b),length(target)))],
   meanEdgeError:[rounded(absEdge(a)),rounded(absEdge(b))],
   signedCentreError:[rounded(mid(a)-mid(target)),rounded(mid(b)-mid(target))],
   lowerWidth:[base,candidate].map(v=>rounded(length(extents(v.map(x=>x[0]))))),
   sensitivity:{widthImprovement:minmax(sensitivity.map(x=>x[0])),edgeImprovement:minmax(sensitivity.map(x=>x[1]))},
   posts:[base,candidate].map(v=>v.map(seg=>seg.map(point=>point.map(x=>rounded(x)))))};
 }
 return data;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(studyMastWidth(),null,2));
