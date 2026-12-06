import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor,marks,render} from './profile-fit.mjs';
import {homography} from './exterior-fit.mjs';
import {inspectGroupPairs} from '../engine/contact.js';

const observations=JSON.parse(readFileSync(new URL('./plate-edges-marks.json',import.meta.url)));
const frameKeys={F6:'1986-fig6',S04:'1987-before-dispatch',S06:'1987-snow-side'};
const round=x=>+x.toFixed(2),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lineError=(p,[a,b])=>Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/dist(a,b);
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const pair=(v)=>[v.x,v.y];
function project(camera,size,v){
  const q=v.clone().project(camera);
  return [(q.x+1)*size[0]/2,(1-q.y)*size[1]/2];
}
function scoopShape(model){
  const pan=model.mechanisms.scoop,parts=pan.children;
  const cheek=parts.find(o=>o.name==='Боковина ковша'&&o.position.z>0);
  const points=cheek.geometry.parameters.shapes.getPoints();
  const at=x=>pair(points.find(p=>Math.abs(p.x-x)<1e-6));
  const strip=parts.filter(o=>o.name==='Светлый участок нижней окантовки ковша'&&o.position.z>0);
  return {pan,z:cheek.position.z+cheek.geometry.parameters.options.depth,
    anchors:[at(-.091),at(.553),at(-.060)],shoulder:at(.117),knee:at(.364),strip:strip.map(o=>pair(o.position))};
}
// In-plane affine check of the bucket uses three unchanged sheet corners.
// The two near-straight sheet edges have independent readings on both photos.
function affine(points,photo) {
  const m=new T.Matrix3().set(...points.flatMap(p=>[...p,1])).invert();
  const u=new T.Vector3(...photo.map(p=>p[0])).applyMatrix3(m);
  const v=new T.Vector3(...photo.map(p=>p[1])).applyMatrix3(m);
  return ([x,y])=>[u.x*x+u.y*y+u.z,v.x*x+v.y*y+v.z];
}
function projectScoop(s,c,f,p){
  return project(c,marks.sources[f].size,s.pan.localToWorld(new T.Vector3(...p,s.z)));
}
function loadedPose(model) {
  const s=scoopShape(model),{pan,anchors}=s,c=cameraFor('M02'),m=observations.scoop.M02;
  const dst=[m.rearTop,m.toe,m.rearFoot];
  let best={sum:Infinity};
  const a=pan.parent.rotation.z,b=pan.rotation.z;
  // Two known joints only. The camera stays on the six fixed chassis marks.
  for(let loader=0;loader<=16;loader+=.5)for(let tip=-5;tip<=25;tip+=.5) {
    pan.parent.rotation.z=T.MathUtils.degToRad(loader);pan.rotation.z=T.MathUtils.degToRad(tip);
    const sum=anchors.reduce((n,p,i)=>n+dist(projectScoop(s,c,'M02',p),dst[i])**2,0);
    if(sum<best.sum)best={sum,loader,tip};
  }
  pan.parent.rotation.z=a;pan.rotation.z=b;
  return {loader:best.loader,tip:best.tip,anchorRmsPx:round(Math.sqrt(best.sum/3))};
}
function scoopCheck(model,f){
  const shape=scoopShape(model),c=cameraFor(f),m=observations.scoop[f];
  const basis=[m.rearTop,m.toe,m.rearFoot],relative=affine(shape.anchors,basis);
  const global=p=>projectScoop(shape,c,f,p);
  function errors(map){
    return {
      shoulderToEdgePx:round(lineError(map(shape.shoulder),[m.rearTop,m.knee])),
      upperSampleToRunPx:round(lineError(m.upperSample,[map(shape.anchors[0]),map(shape.shoulder)])),
      stripToEdgePx:round(mean(shape.strip.map(p=>lineError(map(p),m.lowerTrim)))),
      kneeCentrePx:round(dist(map(shape.knee),m.knee))
    };
  }
  return {plane:errors(relative),chassis:errors(global),chassisCornersPx:shape.anchors.map((p,i)=>round(dist(global(p),basis[i])))};
}
export function jawShape(model,f) {
  const m=observations.jaw[f],source=marks.sources[f],size=source.originalSize;
  // Select the photographed face by the two unchanged pin centres alone.
  // S05 has no fixed-body camera. Its flat-face test remains independent.
  const c=f==='S05'?null:cameraFor(f);
  const candidates=[];
  for(const finger of model.mechanisms.fingers){
    const side=finger.side,group=finger.group;
    for(const shell of group.children.filter(o=>o.name==='Волнистая кромка губки')){
      const {shapes,options}=shell.geometry.parameters,outline=shapes.getPoints();
      const at=y=>pair(outline.find(p=>Math.abs(p.y-side*y)<1e-6));
      const end=at(.164),pa=finger.jawPins.map(o=>pair(o.position));
      const outer=at(.18),inner=outline.filter(p=>Math.abs(p.y-side*.025)<1e-6).sort((a,b)=>a.x-b.x);
      const start=pair(outline.filter(p=>Math.abs(p.y-side*.18)<1e-6).sort((a,b)=>a.x-b.x)[0]);
      const z=shell.position.z<0?shell.position.z:shell.position.z+options.depth;
      const normal=new T.Vector3(0,0,Math.sign(z)).transformDirection(group.matrixWorld);
      if(c && normal.dot(c.getWorldDirection(new T.Vector3()))>=0)continue;
      const world=p=>project(c,size,group.localToWorld(new T.Vector3(...p,z)));
      const match=c?dist(world(pa[0]),m.upperPin)+dist(world(pa[1]),m.lowerPin):0;
      candidates.push({anchors:[outer,pair(inner.at(-1)),pair(inner[0]),pa[1]],start,end,upper:pa[0],world,match,side,z});
    }
  }
  const best=candidates.sort((a,b)=>a.match-b.match)[0];
  const anchors=['outerTop','innerTop','innerToe','lowerPin'];
  const pts=anchors.map(k=>m[k]),plane=homography(best.anchors,pts);
  const endpoint=(map,p,target)=>({xy:map(p).map(round),errorPx:round(dist(map(p),target))});
  function metrics(map){return {start:endpoint(map,best.start,m.breakStart),end:endpoint(map,best.end,m.breakEnd),upperPin:endpoint(map,best.upper,m.upperPin)};}
  // Sensitivity: perturb one registration mark at a time in four directions.
  // This is a reading sensitivity, not a confidence interval.
  let swing=0;
  for(let i=0;i<4;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const shifted=pts.map(p=>[...p]);shifted[i][0]+=m.readPx*dx;shifted[i][1]+=m.readPx*dy;
    swing=Math.max(swing,dist(homography(best.anchors,shifted)(best.end),plane(best.end)));
  }
  return {plane:metrics(plane),endSensitivityPx:round(swing),chassis:c?metrics(best.world):null,
    matchedSurface:c?{side:best.side,z:best.z}:null};
}
// Fit a common fore/aft and vertical translation to the rear rim centre on
// F6, with both empty-bucket angles fixed. This is a diagnostic, since the
// photographs do not establish a relocated chassis mounting for the loader.
function loaderTranslationTrial(loaded) {
  const def=modelDefinition(1986,'plate-edges'),model=def.create(T);
  const {loader,scoop}=model.mechanisms,origin=loader.position.clone();
  function measure(frame,dx=0,dy=0) {
    loader.position.set(origin.x+dx,origin.y+dy,origin.z);
    const pose=frame==='M02'?{...model.defaults,loader:loaded.loader,tip:loaded.tip}:
      registrations[frame==='F6'?'1986-fig6':'1986-fig9'].pose;
    def.pose(model,pose);
    const c=cameraFor(frame),size=marks.sources[frame].size;
    const photo=frame==='M02'?[observations.scoop.M02.rearTop]:observations.scoopRearRail[frame].ends;
    const points=(frame==='M02'?[.745]:[.745,-.745]).map(z=>
      project(c,size,scoop.localToWorld(new T.Vector3(-.091,.228,z)))).sort((a,b)=>a[0]-b[0]);
    const mid=p=>new T.Vector2(...p[0]).lerp(new T.Vector2(...p.at(-1)),.5);
    const centre=mid(points),target=mid(photo);
    return {centre,target,centreErrorPx:round(centre.distanceTo(target)),
      endsRmsPx:round(Math.hypot(...points.map((p,i)=>dist(p,photo[i])))/Math.sqrt(photo.length))};
  }
  const fit=measure('F6'),offset=fit.target.clone().sub(fit.centre);
  const x=measure('F6',1,0).centre.sub(fit.centre),y=measure('F6',0,1).centre.sub(fit.centre);
  const dx=offset.cross(y)/x.cross(y),dy=x.cross(offset)/x.cross(y);
  const compact=({centreErrorPx,endsRmsPx})=>({centreErrorPx,endsRmsPx});
  const frames={};
  for(const f of ['F6','F9','M02'])frames[f]={original:compact(measure(f)),trial:compact(measure(f,dx,dy))};
  return {translationScene:[dx,dy].map(v=>+v.toFixed(5)),frames,adopted:false};
}
// Axial clocking trial. Fit the vector between the two unchanged outer upper
// corners on S04. Repeat the frozen angle on the reversed boom in S06.
function clockingTrial() {
  const def=modelDefinition(1987,'plate-edges'),model=def.create(T),head=model.mechanisms.fingerHead;
  const right=observations.rightJawOuterTop,original=T.MathUtils.radToDeg(head.rotation.x);
  function residual(f,angle) {
    def.pose(model,registrations[frameKeys[f]].pose);
    head.rotation.x=T.MathUtils.degToRad(angle);model.root.updateMatrixWorld(true);
    const cam=cameraFor(f),view=cam.getWorldDirection(new T.Vector3());
    const corners=model.mechanisms.fingers.map(({group,side})=>{
      const normal=new T.Vector3(0,0,1).transformDirection(group.matrixWorld);
      const z=-Math.sign(normal.dot(view))*.155;
      return project(cam,marks.sources[f].originalSize,group.localToWorld(new T.Vector3(-.18,side*.18,z)));
    }).sort((a,b)=>a[0]-b[0]);
    const target=[observations.jaw[f].outerTop,right[f]],span=([a,b])=>b.map((v,i)=>v-a[i]);
    return {spanErrorPx:round(dist(span(corners),span(target))),
      cornersRmsPx:round(Math.hypot(...corners.map((p,i)=>dist(p,target[i])))/Math.sqrt(2))};
  }
  let best={spanErrorPx:Infinity};
  for(let angle=-90;angle<=90;angle++){
    const fit=residual('S04',angle);
    if(fit.spanErrorPx<best.spanErrorPx)best={angle,...fit};
  }
  return {originalDegrees:round(original),trialDegrees:best.angle,adopted:false,
    S04:{original:residual('S04',original),trial:best},S06:{original:residual('S06',original),trial:residual('S06',best.angle)}};
}
function edgeContacts(d,model,year) {
  const contacts={count:0,hits:[],unresolved:[]};
  function check(pose,pairs) {
    d.pose(model,pose);contacts.count++;
    for(const r of inspectGroupPairs(pairs)) {
      if(r.hits.length)contacts.hits.push({pose,pair:r.id});
      if(r.unresolved.length)contacts.unresolved.push({pose,pair:r.id});
    }
  }
  if(year===1987){
    const [a,b]=model.mechanisms.fingers.map(f=>f.group);
    for(let claw=0;claw<=24;claw++)check({claw},[{id:'opposed jaws',a,b}]);
  } else {
    const {scoop,tiltLinks}=model.mechanisms;
    const pairs=scoop.children.filter(o=>o.name==='Светлый участок нижней окантовки ковша').map((strip,i)=>{
      const link=tiltLinks.find(l=>Math.sign(l.eye.z)===Math.sign(strip.position.z));
      return {id:'trim/sleeve '+i,a:strip,b:link.sleeve};
    });
    for(let tip=-5;tip<=25;tip++)check({loader:0,tip},pairs);
  }
  return contacts;
}
export function plateEdgesFit(directory) {
  const defs={1986:['exterior','plate-edges'],1987:['exterior','plate-edges']},models={},contacts={};
  const m02=loadedPose(modelDefinition(1986,'exterior').create(T));
  for(const [year,ids] of Object.entries(defs))for(const id of ids){
    const d=modelDefinition(+year,id),model=d.create(T),out=models[d.code]={};
    contacts[d.code]=edgeContacts(d,model,+year);
    const frames=+year===1986?['F6','M02']:['S04','S05','S06'];
    for(const f of frames){
      if(frameKeys[f])d.pose(model,registrations[frameKeys[f]].pose);
      if(f==='M02')d.pose(model,{...model.defaults,yaw:41,boom:0,grab:4,loader:m02.loader,tip:m02.tip});
      out[f]=+year===1986?scoopCheck(model,f):jawShape(model,f);
      if(directory&&f!=='S05')render(model.root,cameraFor(f),...marks.sources[f].size,directory+'/'+d.code+'-'+f+'.ppm');
    }
  }
  return {units:'Pixels in the stated input raster. Global and in-plane measurements use the same pixel size within each frame.',m02,loaderTranslation:loaderTranslationTrial(m02),clocking:clockingTrial(),models,contacts};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(plateEdgesFit(process.argv[2]),null,2));
