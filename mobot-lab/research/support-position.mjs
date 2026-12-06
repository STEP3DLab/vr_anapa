// One longitudinal translation per machine. Cameras, pose angles, and all
// transverse dimensions stay frozen. Fits and controls are separate exposures.
import * as T from '../engine/three.module.min.js';
import {modelDefinition} from '../variants.js';
import {registrations} from '../registrations.js';
import {cameraFor,marks,render} from './profile-fit.mjs';
import {mastProjection} from './workshop-fit.mjs';

const round=x=>Number(x.toFixed(2));
const frameKeys={F6:'1986-fig6',F9:'1986-fig9',S04:'1987-before-dispatch',S06:'1987-snow-side'};
function pixels(frame){
  const cam=cameraFor(frame),[w,h]=marks.sources[frame].size;
  return point=>{const v=point.clone().project(cam);return [(1+v.x)*w/2,(1-v.y)*h/2];};
}
function experiment(year,fit,control){
  const def=modelDefinition(year,'plate-edges'),model=def.create(T),k=model.mechanisms;
  const assembly=year===1986?k.turntable:k.bucketLift;
  const initial=assembly.position.x;
  function measure(frame,dx){
    // Restore neutral mounting before solving the original joint rotations.
    assembly.position.x=initial;
    def.pose(model,registrations[frameKeys[frame]].pose);
    assembly.position.x=initial+dx;
    model.root.updateMatrixWorld(true);
    const project=pixels(frame),m=marks[year][frame];
    if(year===1986){
      const posts=model.sections['Высокая решётчатая стойка'].children.filter(o=>o.name==='Пояс стойки');
      const result=mastProjection(posts,project,m.mastUpperEdgesX);
      const nose=project(k.grab.getWorldPosition(new T.Vector3()));
      return {signedX:result.centreError,widthError:result.absoluteWidthError,
        noseError:round(Math.hypot(nose[0]-m.pin[0],nose[1]-m.pin[1]))};
    }
    const cap=k.bucketLift.children.find(o=>o.geometry?.type==='CylinderGeometry' && o.position.x< -1.2 && o.position.z<0);
    const xy=project(cap.localToWorld(new T.Vector3(0,-cap.geometry.parameters.height/2,0)));
    return {signedX:xy[0]-m.externalBearing[0],signedY:round(xy[1]-m.externalBearing[1]),
      bearingError:round(Math.hypot(xy[0]-m.externalBearing[0],xy[1]-m.externalBearing[1]))};
  }
  const origin=measure(fit,0).signedX,slope=measure(fit,1).signedX-origin;
  const dx=-origin/slope;
  return {translationScene:+dx.toFixed(6),frames:Object.fromEntries([fit,control].map(frame=>{
    const clean=dx=>{
      const result=measure(frame,dx);
      if(process.argv[2] && (year===1986 || fit==='S06')){
        const size=marks.sources[frame].size;
        render(model.root,cameraFor(frame),...size,process.argv[2]+'/'+frame+(dx===0?'-before':'-trial')+'.ppm');
      }
      return Object.fromEntries(Object.entries(result).map(([k,v])=>[k,round(v)]));
    };
    return [frame,{before:clean(0),after:clean(dx)}];
  }))};
}
console.log(JSON.stringify({mast:experiment(1986,'F9','F6'),loader:experiment(1987,'S04','S06'),loaderReverse:experiment(1987,'S06','S04')},null,2));
