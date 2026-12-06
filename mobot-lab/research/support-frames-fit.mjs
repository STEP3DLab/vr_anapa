import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor,marks,render} from './profile-fit.mjs';

const measured=JSON.parse(readFileSync(new URL('./support-frames-marks.json',import.meta.url)));
const photos={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
const round=n=>+n.toFixed(2),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function cuts(points,axis,station){
  const intersections=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if((a[axis]>station)===(b[axis]>station))continue;
    const t=(station-a[axis])/(b[axis]-a[axis]);
    intersections.push(a[1-axis]+t*(b[1-axis]-a[1-axis]));
  }
  if(!intersections.length)throw Error('Measured station lies outside the projected part');
  return intersections;
}
const delta=(a,b)=>a.map((v,i)=>v-b[i]);
function early(m,f,project){
  const o=m.sections['Верхний цилиндрический корпус камеры'],ref=measured.cradle[f];
  const foot=o.parent.getObjectByName('Полка под щеками камеры');
  const at=(part,p=new T.Vector3())=>project(part.localToWorld(p));
  const seat=at(foot,new T.Vector3(0,foot.geometry.parameters.height/2,0));
  const cradle={footPx:seat.map(round),footErrorPx:round(distance(seat,ref.foot))};
  if(ref.cap){
    const cap=o.children.find(p=>p.name==='Круглая крышка оси корпуса камеры'&&p.position.z>0),centre=at(cap);
    Object.assign(cradle,{capPx:centre.map(round),capCentreErrorPx:round(distance(centre,ref.cap)),
      relativeVectorErrorPx:round(distance(delta(centre,seat),delta(ref.cap,ref.foot))),
      verticalSeparationErrorPx:round(Math.abs((seat[1]-centre[1])-(ref.foot[1]-ref.cap[1])))});
  }
  if(ref.mouth){const mouth=at(o.getObjectByName('Утопленный торец корпуса'));cradle.mouthErrorPx=round(distance(mouth,ref.mouth));cradle.mouthRelativeErrorPx=round(distance(delta(mouth,seat),delta(ref.mouth,ref.foot)))}
  const cable=m.root.getObjectByName('Петля кабеля у оголовка стрелы'),target=measured.cable[f];
  const wire=cable.geometry.parameters.path.getPoints(180).map(v=>at(cable,v));
  const crown=wire.reduce((a,b)=>a[1]<b[1]?a:b),pin=at(m.root.getObjectByName('Палец подвеса'));
  const rise=pin[1]-crown[1],xs=cuts(wire,1,crown[1]+.32*rise),span=Math.max(...xs)-Math.min(...xs);
  const roadFaces=[];
  if(measured.roadFaces[f]){
    const wheels=m.sections['Борт 1'].children.filter(o=>o.getObjectByName('Нижний круговой элемент'));
    for(const target of measured.roadFaces[f].edges){
      const lip=wheels[target.index].getObjectByName('Светлая закраина нижнего катка');
      const r=Math.max(...lip.geometry.parameters.points.map(p=>p.x)), centre=at(lip);
      const ys=Array.from({length:180},(_,i)=>at(lip,new T.Vector3(r*Math.cos(i*Math.PI/90),0,r*Math.sin(i*Math.PI/90)))[1]);
      const height=Math.max(...ys)-Math.min(...ys);
      roadFaces.push({index:target.index,heightPx:round(height),heightErrorPx:round(Math.abs(height-target.bottom+target.top)),centrePx:centre.map(round),centreErrorPx:round(distance(centre,[target.x,(target.top+target.bottom)/2]))});
    }
  }
  return {cradle,roadFaces,cable:{widthPx:round(span),widthErrorPx:round(Math.abs(span-(target.branchesX[1]-target.branchesX[0]))),crownPx:crown.map(round),crownErrorPx:round(distance(crown,target.crown)),riseErrorPx:round(Math.abs(rise-(target.pinY-target.crown[1])))}};
}
function later(m,f,project){
  const ref=measured.loader[f],k=m.mechanisms;
  const arm=k.bucketLift.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&!o.name&&o.position.z<0);
  // Read the outer silhouette of the rendered triangles, including side walls
  // and the older carrier's bevel, at each unchanged chassis-registered station.
  const vertices=arm.geometry.attributes.position, index=arm.geometry.index;
  const xy=Array.from({length:vertices.count},(_,i)=>project(arm.localToWorld(new T.Vector3().fromBufferAttribute(vertices,i))));
  const residuals=ref.points.map(([x,y])=>{
    let top=Infinity;
    for(let i=0;i<(index?.count??vertices.count);i+=3){
      const face=[0,1,2].map(j=>xy[index?index.getX(i+j):i+j]);
      for(let j=0;j<3;j++){
        const a=face[j],b=face[(j+1)%3];
        if((a[0]>x)===(b[0]>x))continue;
        top=Math.min(top,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
      }
    }
    if(!Number.isFinite(top))throw Error('Station outside the projected carrier');
    return top-y;
  });
  const pin=k.bucketLift.children.find(o=>o.position.x===k.bucketTilt.position.x&&o.position.z<0&&o.geometry?.type==='LatheGeometry');
  const pinCentre=project(pin.localToWorld(new T.Vector3(0,pin.geometry.parameters.points[0].y,0)));
  const sides=m.parts.turret.children.filter(o=>o.name==='Отбортованная пята открытой стойки');
  const foot=sides.find(o=>f==='S04'?o.position.z<0:o.position.z>0);
  const {width,depth}=foot.geometry.parameters;
  const ends=[-1,1].map(s=>project(foot.localToWorld(new T.Vector3(s*width/2,0,Math.sign(foot.position.z)*depth/2)))).sort((a,b)=>a[0]-b[0]);
  const expected=measured.feet[f].ends;
  const mid=p=>p[0].map((v,i)=>(v+p[1][i])/2);
  return {carrier:{signedEdgeErrorsPx:residuals.map(round),rmsEdgePx:round(Math.sqrt(residuals.reduce((a,v)=>a+v*v,0)/residuals.length)),tiltCentreErrorPx:round(distance(pinCentre,ref.trunnion))},
    foot:{widthPx:round(ends[1][0]-ends[0][0]),widthErrorPx:round(Math.abs((ends[1][0]-ends[0][0])-(expected[1][0]-expected[0][0]))),centrePx:mid(ends).map(round),centreErrorPx:round(distance(mid(ends),mid(expected)))}};
}
export function supportFramesFit(directory){
  const out={};
  for(const year of [1986,1987])for(const version of (year===1986?['outer-faces','support-frames','yoke-trial']:['outer-faces','support-frames']))for(const frame of (year===1986?['M02','F6','F9']:['S04','S06'])){
    const id=frame==='S06'?(version==='support-frames'?'supports-snow':'faces-snow'):version;
    const def=modelDefinition(year,id),m=def.create(T);
    def.pose(m,frame==='M02'?{...m.defaults,yaw:41,boom:0,grab:4,loader:16,tip:23}:registrations[photos[frame]].pose);
    m.root.updateMatrixWorld(true);const c=cameraFor(frame),[w,h]=marks.sources[frame].size;
    const project=v=>{const p=v.project(c);return [(1+p.x)*w/2,(1-p.y)*h/2]};
    (out[def.code]??={})[frame]=year===1986?early(m,frame,project):later(m,frame,project);
    if(directory)render(m.root,c,w,h,directory+'/'+def.code+'-'+frame+'.ppm');
  }
  return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(supportFramesFit(process.argv[2]),null,2));
