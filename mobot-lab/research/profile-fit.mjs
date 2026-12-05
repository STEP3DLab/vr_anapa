import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {makeRasterRenderer} from '../engine/orthographic-raster.js';
import {createPhotoCamera} from '../photo-projection.js';
import {mastProjection} from './workshop-fit.mjs';
import {registrations} from '../registrations.js';
import {makeMobotV30Lab} from '../models/mobot-engineering-v30-profile-model.js';
import {modelDefinition} from '../variants.js';

globalThis.document ??= {createElement:()=>({getContext:()=>null})};
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
export const marks=read('./profile-marks.json');
const cameras=read('./profile-cameras.json');
const keys={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
const round=n=>+n.toFixed(2);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function station(start,end,point) {
  const x=end[0]-start[0],y=end[1]-start[1];
  return ((point[0]-start[0])*x+(point[1]-start[1])*y)/(x*x+y*y);
}
export function cameraFor(frame) {
  if(!cameras[frame]) return createPhotoCamera(keys[frame]);
  const [az,el,roll,scale,cx,cy]=cameras[frame].params;
  const [a,e,r]=[az,el,roll].map(T.MathUtils.degToRad);
  const h=new T.Vector3(Math.cos(a),0,-Math.sin(a));
  const v=new T.Vector3(-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e));
  const z=h.clone().cross(v);
  const right=h.clone().multiplyScalar(Math.cos(r)).addScaledVector(v,-Math.sin(r));
  const up=v.multiplyScalar(Math.cos(r)).addScaledVector(h,Math.sin(r));
  const [w,height]=marks.sources[frame].size;
  const camera=new T.OrthographicCamera(-cx/scale,(w-cx)/scale,cy/scale,(cy-height)/scale,.01,80);
  camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,z));
  camera.position.copy(z).multiplyScalar(10);
  camera.updateMatrixWorld();
  return camera;
}
function pointMeasurement(xy,target) {
  return {xy:xy.map(round),errorPx:round(distance(xy,target))};
}
function project(frame,camera,p) {
  const [w,h]=marks.sources[frame].size;
  const v=p.clone().project(camera);
  return [(v.x+1)*w/2,(1-v.y)*h/2];
}
function check86(frame,model,camera) {
  const source=marks[1986][frame],k=model.mechanisms;
  const xy=o=>project(frame,camera,o.getWorldPosition(new T.Vector3()));
  const top=model.root.getObjectByName('Верхняя траверса');
  const traverse=xy(top),pin=xy(model.root.getObjectByName('Палец подвеса'));
  const mid=k.grab.worldToLocal(top.getWorldPosition(new T.Vector3()));
  const rail=model.sections['Открытая рамка грейфера'].getObjectByName('Балка между осями');
  const railY=k.grab.worldToLocal(rail.getWorldPosition(new T.Vector3())).y;
  const ratio=-mid.y/(mid.y-railY);
  const observed=(source.top[1]-source.pin[1])/(source.crossbarY-source.top[1]);
  const results={heightRatio:round(ratio),observedHeightRatio:round(observed),ratioError:round(Math.abs(ratio-observed))};
  if(frame!=='M02'){
    const posts=model.sections['Высокая решётчатая стойка'].children.filter(o=>o.name==='Пояс стойки');
    const oldCamera=createPhotoCamera(keys[frame]);
    results.mast={
      workshopCamera:mastProjection(posts,p=>project(frame,oldCamera,p),source.mastUpperEdgesX),
      chassisCamera:mastProjection(posts,p=>project(frame,camera,p),source.mastUpperEdgesX)
    };
    results.traverse=pointMeasurement(traverse,source.top);
    results.nose=pointMeasurement(pin,source.pin);
  }
  if(source.eye) results.eye=pointMeasurement(xy(model.root.getObjectByName('Проушина над задней оконечностью кожуха')),source.eye);
  if(source.plateEnd){
    const plate=k.boom.children.find(p=>p.name==='Наружная щека концевой панели стрелы'||p.name==='Щека оголовка с округлым носком');
    plate.geometry.computeBoundingBox();
    const noseX=k.grab.position.x;
    const fraction=(plate.geometry.boundingBox.max.x+plate.position.x-noseX)/-noseX;
    const seen=station(source.nose,source.heel,source.plateEnd);
    results.noseSheet={modelFraction:round(fraction),observedFraction:round(seen),
      alongChordErrorPx:round(Math.abs(fraction-seen)*distance(source.nose,source.heel))};
  }
  return results;
}
const contour={root:[.075,.23],knee:[-.352,.123],tip:[-.60,-.21],heel:[-.049,-.277]};
function nearSheet(model) {
  return model.mechanisms.scoopShell.children.find(o=>o.geometry?.type==='ExtrudeGeometry' &&
    o.position.z<-.76 && !o.name);
}
function corners(mesh) {
  const a=mesh.geometry.attributes.position;
  return Object.fromEntries(Object.entries(contour).map(([key,[x,y]])=>{
    let index=-1,depth=Infinity;
    for(let i=0;i<a.count;i++) {
      if(Math.hypot(a.getX(i)-x,a.getY(i)-y)<1e-5 && a.getZ(i)<depth) {index=i;depth=a.getZ(i);}
    }
    if(index<0)throw Error('Missing cheek vertex '+key);
    return [key,index];
  }));
}
function check87(frame,model,camera,indices) {
  const s=marks[1987][frame],k=model.mechanisms,panel=nearSheet(model);
  const proj=p=>project(frame,camera,p);
  const points=Object.fromEntries(Object.entries(indices).map(([name,i])=>
    [name,proj(panel.localToWorld(new T.Vector3().fromBufferAttribute(panel.geometry.attributes.position,i)))]));
  const bearing=k.bucketLift.children.find(o=>o.geometry?.type==='CylinderGeometry' &&
    o.position.x< -1.2 && o.position.z<0);
  const cap=bearing.localToWorld(new T.Vector3(0,-bearing.geometry.parameters.height/2,0));
  const rearBearing=k.bucketLift.children.find(o=>o.geometry?.type==='CylinderGeometry' &&
    Math.abs(o.position.x)<1e-6 && Math.abs(o.position.y)<1e-6 && o.position.z<0);
  const rearCap=rearBearing.localToWorld(new T.Vector3(0,-rearBearing.geometry.parameters.height/2,0));
  const result={externalBearing:pointMeasurement(proj(cap),s.externalBearing),
    liftAxis:{projected:proj(rearCap).map(round),observed:null,reason:'rear shaft partly masked by the upper track; centre not identifiable in both views'}};

  for(const [key,p] of Object.entries(points)) if(s[key])result[key]=pointMeasurement(p,s[key]);
  result.upperSpan={actualPx:round(distance(points.root,points.knee)),observedPx:round(distance(s.root,s.knee))};
  const bands=k.gripper.children.filter(o=>o.name==='Поясок бокового цилиндра оголовка');
  const shaft=k.gripper.getObjectByName('Боковой цилиндр у концевой оси стрелы');
  function ends(node) {
    node.geometry.computeBoundingBox();
    const b=node.geometry.boundingBox;
    return [b.min.y,b.max.y].map(y=>proj(node.localToWorld(new T.Vector3(0,y,0)))[1]).sort((a,b)=>a-b);
  }
  const full=ends(shaft),span=full[1]-full[0],observedSpan=s.bodyEndsY[1]-s.bodyEndsY[0];
  // Match the two working bands along the body. The topmost shoulder is separate.
  const pairs=bands.map(ends).sort((a,b)=>a[0]-b[0]).slice(1);
  result.headBands=pairs.map((ys,i)=>{
    const target=s.bandEdgesY[i];
    return {widthPx:round(ys[1]-ys[0]),observedWidthPx:target[1]-target[0],
      absoluteCentreErrorPx:round(Math.abs((ys[0]+ys[1]-target[0]-target[1])/2)),
      stationError:round(Math.abs(((ys[0]+ys[1])/2-full[0])/span-((target[0]+target[1])/2-s.bodyEndsY[0])/observedSpan))};
  });
  result.receiverVisible=model.root.getObjectByName('Стыковочная воронка с опорами').visible;
  return result;
}
// For coplanar points, the coefficients in knee-root = a(tip-root) +
// b(heel-root) survive every affine camera, rigid pose and raster scale.
// This evaluates shape only. No axle, position, or absolute scale is inferred.
function cheekControl(model,indices,mark) {
  const mesh=nearSheet(model),p=mesh.geometry.attributes.position;
  const [r,k,t,h]=['root','knee','tip','heel'].map(name=>new T.Vector3().fromBufferAttribute(p,indices[name]));
  if(Math.max(...[k,t,h].map(v=>Math.abs(v.z-r.z)))>1e-6)throw Error('Cheek landmarks must be coplanar');
  const v1=new T.Vector2(t.x-r.x,t.y-r.y),v2=new T.Vector2(h.x-r.x,h.y-r.y),vk=new T.Vector2(k.x-r.x,k.y-r.y);
  const a=vk.cross(v2)/v1.cross(v2),b=v1.cross(vk)/v1.cross(v2),c=1-a-b;
  const predicted=mark.root.map((x,i)=>c*x+a*mark.tip[i]+b*mark.heel[i]);
  const u=mark.readPx;
  return {kneeWeights:{tip:+a.toFixed(6),heel:+b.toFixed(6),root:+c.toFixed(6)},projectedFromThreeMarks:predicted.map(round),
    shapeResidualPx:round(distance(predicted,mark.knee)),readBoundPx:round(Math.abs(c)*u.root+Math.abs(a)*u.tip+Math.abs(b)*u.heel+u.knee)};
}
export function render(root,camera,width,height,path) {
  let rgba;
  const context={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:p=>{rgba=p.data;}};
  const renderer=makeRasterRenderer({getContext:()=>context});
  renderer.resize(width,height);renderer.render(root,camera);
  const rgb=Buffer.alloc(width*height*3);
  for(let i=0;i<width*height;i++) for(let j=0;j<3;j++)rgb[3*i+j]=rgba[i*4+3]?rgba[4*i+j]:[238,237,232][j];
  writeFileSync(path,Buffer.concat([Buffer.from('P6\n'+width+' '+height+'\n255\n'),rgb]));
}
export function profileFit(renderDirectory) {
  const out={};
  for(const year of [1986,1987]) {
    const original=modelDefinition(year,'workshop').create(T);
    const indices=year===1987?corners(nearSheet(original)):null;
    for(const id of (year===1986?['workshop','profile']:['workshop','profile','whole-cheek-trial','cheek-profile'])){
      const trial=id.endsWith('-trial');
      const def=modelDefinition(year,trial?'profile':id),model=trial?makeMobotV30Lab(T,{wholeCheekTrial:true}):id==='workshop'?original:def.create(T);
      const result=out[trial?id:def.code]={};
      for(const frame of Object.keys(marks[year])) {
        const registration=registrations[keys[frame]];
        if(registration)def.pose(model,registration.pose);
        const c=cameraFor(frame);
        result[frame]=year===1986?check86(frame,model,c):check87(frame,model,c,indices);
        if(renderDirectory && !trial){
          // Only the rigid hood is registered in the independent hangar view.
          const subject=frame==='M02'?model.sections['Рама и округлый кожух']:model.root;
          render(subject,c,...marks.sources[frame].size,renderDirectory+'/'+def.code+'-'+frame+'.ppm');
        }
      }
      if(year===1987)for(const [frame,mark] of Object.entries(marks.cheekControl))
        result[frame]=cheekControl(model,indices,mark);
    }
  }
  return out;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(profileFit(process.argv[2]),null,2));
