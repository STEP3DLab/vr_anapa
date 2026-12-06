import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {registrations} from '../registrations.js';
import {createPhotoCamera,photoProjections} from '../photo-projection.js';
import {modelDefinition} from '../variants.js';
import {makeMobot1986V19Lab} from '../models/mobot-ch-hv-1986-v19-mast-model.js';
import {inspectGroupPairs} from '../engine/contact.js';
import {mastProjection} from './workshop-fit.mjs';
import {cameraFor,marks,render} from './profile-fit.mjs';

const samples=JSON.parse(readFileSync(new URL('./exterior-marks.json',import.meta.url)));
const frameKey={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
const round=n=>+n.toFixed(2),distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function project(frame,camera,v) {
  const [w,h]=marks.sources[frame].size,p=v.clone().project(camera);
  return [(p.x+1)*w/2,(1-p.y)*h/2];
}
function verts(mesh,space) {
  mesh.updateWorldMatrix(true,false);
  const a=mesh.geometry.attributes.position,points=[];
  for(let i=0;i<a.count;i++){
    const v=mesh.localToWorld(new T.Vector3().fromBufferAttribute(a,i));
    points.push(space?space.worldToLocal(v):v);
  }
  return points;
}
// Fit only the vector along the boom. Both possible yaw signs are searched.
// This estimates the pose independently of the parts checked below.
function hangarPose(model) {
  const {turntable,boom,grab}=model.mechanisms,c=cameraFor('M02');
  const xy=o=>project('M02',c,o.getWorldPosition(new T.Vector3()));
  const m=samples.hangarPose;let best={score:Infinity};
  for(let yaw=m.yawDegrees[0];yaw<=m.yawDegrees[1];yaw++)for(let angle=m.boomDegrees[0];angle<=m.boomDegrees[1];angle++){
    turntable.rotation.y=T.MathUtils.degToRad(yaw);boom.rotation.z=-T.MathUtils.degToRad(angle);
    const tip=xy(grab),heel=xy(boom),score=distance(tip.map((n,i)=>n-heel[i]),m.observed);
    if(score<best.score)best={yaw,boom:angle,score};
  }
  return {...best,score:round(best.score)};
}
function compare86(model,frame){
  const cam=cameraFor(frame),p=v=>project(frame,cam,v),xy=o=>p(o.getWorldPosition(new T.Vector3()));
  const src=marks[1986][frame],ed=samples.hanger[frame].traverseEdgesX;
  const mast=model.sections['Высокая решётчатая стойка'],posts=mast.children.filter(o=>o.name==='Пояс стойки');
  const ref=src.mastUpperEdgesX??[0,samples.mast.M02.postX];
  const mastFit=mastProjection(posts,p,ref);
  const top=model.root.getObjectByName('Верхняя траверса'),nose=xy(model.mechanisms.grab),center=xy(top);
  const rail=model.sections['Открытая рамка грейфера'].getObjectByName('Балка между осями');
  const yLocal=o=>model.mechanisms.grab.worldToLocal(o.getWorldPosition(new T.Vector3())).y;
  const separation=p(new T.Vector3(0,1,0))[1]-p(new T.Vector3())[1];
  const barGap=separation*(yLocal(rail)-yLocal(top));
  const observed=[(ed[0]+ed[1])/2,src.top[1]];
  const xs=verts(top).map(v=>p(v)[0]);
  const r={pinToTraverse:{actual:round(center[1]-nose[1]),photo:src.top[1]-src.pin[1]},
    traverseToBar:{actual:round(barGap),photo:src.crossbarY-src.top[1]},
    traverse:{projected:center.map(round),photoCentre:observed,widthPx:round(Math.max(...xs)-Math.min(...xs)),photoWidth:ed[1]-ed[0],
      residualPx:round(distance(center,observed)),legacyPointResidualPx:round(distance(center,src.top))}};
  if(frame!=='M02')r.mast={chassis:mastFit,original:mastProjection(posts,v=>project(frame,createPhotoCamera(frameKey[frame]),v),ref)};
  if(frame!=='F9'){
    const mark=samples.mast[frame],right=Math.max(...verts(model.root.getObjectByName('Верхняя монтажная плита')).map(v=>p(v)[0]));
    r.cap={right:round(right),edgeErrorPx:round(Math.abs(right-mark.capX)),overhang:round(right-mastFit.projected[1]),photoOverhang:mark.capX-mark.postX};
    const eye=xy(model.root.getObjectByName('Проушина над задней оконечностью кожуха'));
    r.eye={projected:eye.map(round),residualPx:round(distance(eye,src.eye))};
  }
  return r;
}
// Preserve the original vertex correspondences through the v30/31 in-plane
// transforms. The bevel and blade are within .004 scene units of this cheek.
function cheekIndices() {
  const m=modelDefinition(1987,'workshop').create(T),shell=m.mechanisms.scoopShell;
  const near=shell.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&o.position.z<0);
  const points=verts(near,shell),minimum=Math.min(...points.map(v=>v.z));
  return [[.075,.23],[-.352,.123],[-.60,-.21],[-.049,-.277]].map(([x,y])=>{
    const i=points.findIndex(v=>Math.abs(v.z-minimum)<1e-5 && Math.hypot(v.x-x,v.y-y)<1e-5);
    if(i<0)throw Error('Missing original cheek corner');return i;
  });
}
// A four-point projectivity accounts for foreshortening in each individual
// cheek plane. The fifth (blade) point never enters the image registration.
export function homography(from,to){
  const a=[];
  for(let i=0;i<4;i++){
    const [x,y]=from[i],[u,v]=to[i];
    a.push([x,y,1,0,0,0,-x*u,-y*u,u],[0,0,0,x,y,1,-x*v,-y*v,v]);
  }
  for(let i=0;i<8;i++){
    let pivot=i;for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;
    [a[i],a[pivot]]=[a[pivot],a[i]];
    const d=a[i][i];if(Math.abs(d)<1e-9)throw Error('Degenerate cheek landmarks');
    for(let k=i;k<9;k++)a[i][k]/=d;
    for(let j=0;j<8;j++)if(j!==i){const c=a[j][i];for(let k=i;k<9;k++)a[j][k]-=c*a[i][k];}
  }
  const h=a.map(r=>r[8]);
  return ([x,y])=>[(h[0]*x+h[1]*y+h[2])/(h[6]*x+h[7]*y+1),(h[3]*x+h[4]*y+h[5])/(h[6]*x+h[7]*y+1)];
}
function cheekPan(model,indices){
  const shell=model.mechanisms.scoopShell;
  const near=shell.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&o.position.z<0);
  const v=verts(near,shell);
  const corners=indices.map(i=>[v[i].x,v[i].y]);
  const lip=verts(shell.getObjectByName('Светлая фаска вдоль режущей кромки'),shell)
    .filter(p=>p.z<0).sort((a,b)=>a.x-b.x)[0];
  return {corners,lip};
}
function checkCheek(pan,mark) {
  const corners=['root','knee','tip','heel'].map(k=>mark[k]);
  const local=[pan.lip.x,pan.lip.y];
  const predict=targets=>homography(pan.corners,targets)(local);
  const point=predict(corners);
  // Perturb each of the four registrations separately in four directions.
  // Report a sensitivity sample, not a statistical confidence interval.
  let max=0;
  for(let i=0;i<4;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const trial=corners.map(p=>[...p]);trial[i][0]+=dx*mark.readPx[i];trial[i][1]+=dy*mark.readPx[i];
    max=Math.max(max,distance(predict(trial),point));
  }
  return {projected:point.map(round),photo:mark.blade,residualPx:round(distance(point,mark.blade)),singleMarkSensitivityPx:round(max),bladeReadPx:mark.readPx[4]};
}
function check87(model,frame,pan) {
  const k=model.mechanisms,c=cameraFor(frame),p=v=>project(frame,c,v);
  const source=marks[1987][frame];
  const shaft=k.gripper.getObjectByName('Боковой цилиндр у концевой оси стрелы');
  function ends(node) {
    node.geometry.computeBoundingBox();const b=node.geometry.boundingBox;
    return [b.min.y,b.max.y].map(y=>p(node.localToWorld(new T.Vector3(0,y,0)))[1]).sort((a,b)=>a-b);
  }
  const body=ends(shaft),observed=source.bodyEndsY;
  const bands=k.gripper.children.filter(o=>o.name==='Поясок бокового цилиндра оголовка').map(ends).sort((a,b)=>a[0]-b[0]).slice(1);
  const result={housingEnds:body.map(round),observedEnds:observed,bands:bands.map(([lo,hi],i)=>{
    const target=source.bandEdgesY[i],mean=(lo+hi)/2,obs=(target[0]+target[1])/2;
    const station=(mean-body[0])/(body[1]-body[0]),photo=(obs-observed[0])/(observed[1]-observed[0]);
    return {width:round(hi-lo),photoWidth:target[1]-target[0],stationError:round(Math.abs(station-photo)),
      centreErrorPx:round(Math.abs(mean-obs)),actualCentre:round(mean),photoCentre:obs};
  })};
  if(frame==='S04'){
    const scale=marks.sources.S04.originalSize[0]/1000;
    result.bladeAbsolutePx=round(distance(p(k.scoopShell.localToWorld(pan.lip.clone())),samples.cheekPlane.S04.blade.map(n=>n/scale)));
    const cam=photoProjections[frameKey.S04].cameraParams;
    result.transverseTrial={projected:cam.transverse.map(n=>round(n*1.552)),
      observed:samples.bucketWidthTrial.farRearCorner.map((n,i)=>n-samples.bucketWidthTrial.nearRearCorner[i])};
  }
  return result;
}
// Least-squares intersection of image lines from the fixed chassis. Compare
// a transverse edge by predicting x at its independently observed far y.
function transverseStudy() {
  const {fit,holdout}=samples.transverseLines;
  let aa=0,ab=0,bb=0,ac=0,bc=0;
  for(const [[x,y],[u,v]] of fit) {
    const length=Math.hypot(u-x,v-y),a=(v-y)/length,b=(x-u)/length,c=a*x+b*y;
    aa+=a*a;ab+=a*b;bb+=b*b;ac+=a*c;bc+=b*c;
  }
  const det=aa*bb-ab*ab,vanishing=[(ac*bb-bc*ab)/det,(aa*bc-ab*ac)/det];
  function check([[x,y],[u,v]]) {
    const prediction=x+(v-y)*(vanishing[0]-x)/(vanishing[1]-y);
    return {predictedFarX:round(prediction),photoFarX:u,absErrorPx:round(Math.abs(u-prediction))};
  }
  const {nearRearCorner,farRearCorner}=samples.bucketWidthTrial;
  return {vanishing:vanishing.map(round),holdout:holdout.map(check),bucket:check([nearRearCorner,farRearCorner])};
}
// Infer a possible *hidden* lift centre from two visible moving pins. Equal
// radii give two perpendicular bisectors. Rigidity and sensitivity must be
// checked before such an intersection can support a change to the machine.
function liftCentreTrial() {
  const workshop=JSON.parse(readFileSync(new URL('./workshop-marks.json',import.meta.url)));
  const model=modelDefinition(1987,'cheek-profile').create(T),k=model.mechanisms;
  const pin=k.bucketLift.children.find(o=>o.geometry?.type==='CylinderGeometry' && o.position.x< -1.2 && o.position.z<0);
  const depth=[k.liftPins[0].getWorldPosition(new T.Vector3()).z,pin.localToWorld(new T.Vector3(0,-pin.geometry.parameters.height/2,0)).z];
  const samples=['S04','S06'].map(f=>{
    const actuator=workshop.ram[frameKey[f]];
    return {f,xy:[actuator.moving,marks[1987][f].externalBearing],read:[actuator.readingRadiusPx,marks[1987][f].readPx.externalBearing]};
  });
  function local(f,screen,z){
    const c=cameraFor(f),p=(x,y)=>project(f,c,new T.Vector3(x,y,z)),a=p(0,0),b=p(1,0),d=p(0,1);
    const mat=new T.Matrix3().set(b[0]-a[0],d[0]-a[0],a[0],b[1]-a[1],d[1]-a[1],a[1],0,0,1);
    const v=new T.Vector3(...screen,1).applyMatrix3(mat.invert());return new T.Vector2(v.x,v.y);
  }
  function estimate(rows) {
    const [p,q]=rows.map(({f,xy})=>xy.map((v,i)=>local(f,v,depth[i])));
    const n=q.map((v,i)=>v.clone().sub(p[i])),c=q.map((v,i)=>(v.lengthSq()-p[i].lengthSq())/2);
    const det=n[0].cross(n[1]);
    const axis=new T.Vector2((c[0]*n[1].y-n[0].y*c[1])/det,(n[0].x*c[1]-c[0]*n[1].x)/det);
    return {axis,spans:[p[0].distanceTo(p[1]),q[0].distanceTo(q[1])]};
  }
  const base=estimate(samples),axes=[base.axis];
  for(let f=0;f<2;f++)for(let i=0;i<2;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const trial=structuredClone(samples),r=trial[f];
    r.xy[i][0]+=dx*r.read[i];r.xy[i][1]+=dy*r.read[i];axes.push(estimate(trial).axis);
  }
  const range=key=>[Math.min(...axes.map(p=>p[key])),Math.max(...axes.map(p=>p[key]))].map(round);
  return {sourceFrames:['S04','S06'],observedDepths:false,assumedDepthScene:depth.map(round),nominalAxis:k.bucketLift.position.toArray().slice(0,2),
    inferredAxisScene:base.axis.toArray().map(round),rigidSpanByFrameScene:base.spans.map(round),singleMarkRangeScene:{x:range('x'),y:range('y')},
    adopted:false};
}
// Cast rays to identical points of the real torus surface. A larger
// suspension can place a jaw in front of a photographed chassis landmark
// even in a pose with no three-dimensional collision.
function eyeVisibility(model,f,pose) {
  model.setPose(pose);
  const c=cameraFor(f),eye=model.root.getObjectByName('Проушина над задней оконечностью кожуха');
  const a=eye.geometry.attributes.position,ray=new T.Raycaster(),p=new T.Vector3(),q=new T.Vector2();
  let visible=0,blockedByJaw=0,samples=0;
  for(let i=0;i<a.count;i+=3){
    p.fromBufferAttribute(a,i);eye.localToWorld(p);p.project(c);
    ray.setFromCamera(q.set(p.x,p.y),c);
    const first=ray.intersectObject(model.root,true)[0]?.object;
    if(first===eye)visible++;
    if(first?.name.includes('челюсти'))blockedByJaw++;
    samples++;
  }
  return {samples,visible,blockedByJaw};
}
export function exteriorFit(directory){
  const result={models:{},capContact:{},transverseDirections:transverseStudy(),liftCentreTrial:liftCentreTrial()};
  const pose=hangarPose(modelDefinition(1986,'profile').create(T));result.hangarPose=pose;
  const indices=cheekIndices();
  result.eyeVisibility={};
  for(const factor of [1,1.025,1.05,1.075,1.10,1.125,1.15,1.175,1.20]){
    const trial=makeMobot1986V19Lab(T,{hangerFactor:factor});
    result.eyeVisibility[factor]={
      F6:eyeVisibility(trial,'F6',registrations[frameKey.F6].pose),
      M02:eyeVisibility(trial,'M02',{...trial.defaults,yaw:pose.yaw,boom:pose.boom,grab:4})
    };
  }
  result.hangarJawSensitivity={};
  const accepted=modelDefinition(1986,'exterior').create(T);
  for(const angle of [0,4,8,16,24,28,32])result.hangarJawSensitivity[angle]=eyeVisibility(accepted,'M02',{...accepted.defaults,yaw:pose.yaw,boom:pose.boom,grab:angle});
  for(const [year,revisions] of [[1986,['profile','exterior']],[1987,['cheek-profile','exterior']]]){
    for(const id of revisions){
      const d=modelDefinition(year,id),m=d.create(T),out=result.models[d.code]={};
      const pan=year===1987?cheekPan(m,indices):null;
      for(const f of (year===1986?['F6','M02','F9']:['S04','S06'])){
        d.pose(m,f==='M02'?{...m.defaults,yaw:pose.yaw,boom:pose.boom,grab:4}:registrations[frameKey[f]].pose);
        out[f]=year===1986?compare86(m,f):check87(m,f,pan);
        if(directory)render(m.root,cameraFor(f),...marks.sources[f].size,directory+'/'+d.code+'-'+f+'.ppm');
      }
      if(pan)for(const [f,mark] of Object.entries(samples.cheekPlane))out[f]={...out[f],bladeInCheek:checkCheek(pan,mark)};
      if(year===1986){
        const plate=m.root.getObjectByName('Верхняя монтажная плита');
        const test=()=>{
          const clashes=[];
          for(let b=0;b<=32;b++){d.pose(m,{boom:b});const [r]=inspectGroupPairs([{id:'plate/boom',a:plate,b:m.mechanisms.boom}]);
            if(r.status!=='clear-in-checked-scope')clashes.push({boom:b,confirmed:r.hits.length,unresolved:r.unresolved.length});}
          return {count:33,clashes};
        };
        result.capContact[d.code]=test();
        if(id==='exterior'){plate.position.x=.026;plate.scale.x=.518/.27;result.capContact.symmetricTrial=test();}
      }
    }
  }
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(exteriorFit(process.argv[2]),null,2));
