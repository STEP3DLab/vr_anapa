import {readFileSync} from 'node:fs';
import {Vector3} from '../engine/three.module.min.js';
const data=JSON.parse(readFileSync(new URL('../data/chassis-camera-check.json',import.meta.url),'utf8'));
const views=[
 ['SKTB2','1987-before-dispatch','Кадр № 2',[442,490,438,238]],
 ['SKTB4','1987-snow-side','Кадр № 4',[428,364,405,216]]
];
// v23: group x=-.20, local centre x=.06. Circle 1 is the decorative mesh centreline,
// circle 2 is the exterior bottom edge of the stepped base, not a true factory profile.
export const rings=[{radius:.333,y:.853},{radius:.37,y:.735}];
export function projectRings(view,fit){
 const [rx,ry,rz,tx,ty,tz]=fit.parameters;
 const theta=Math.hypot(rx,ry,rz),axis=new Vector3(rx,ry,rz).divideScalar(theta||1);
 return rings.map(({radius,y})=>Array.from({length:361},(_,i)=>{
  const a=i*Math.PI/180;
  const p=new Vector3(.14-radius*Math.cos(a),-y,radius*Math.sin(a)).applyAxisAngle(axis,theta).add(new Vector3(tx,ty,tz));
  return [fit.f*p.x/p.z+view.width/2,fit.f*p.y/p.z+view.height/2];
 }));
}
export function renderBearingCheck(){
 return views.map(([id,photo,name,box])=>{
  const view=data.views[id];
  return view.fits.map(fit=>{
   const paths=projectRings(view,fit).map(curve=>'M'+curve.filter((_,i)=>i%3===0).map(p=>p.map(x=>x.toFixed(1)).join(',')).join('L')+'Z');
   const label=name+' · '+fit.f+' px';
   return `<figure class="audit-crop">
<svg viewBox="${box.join(' ')}" role="img" aria-label="${label}: модельное кольцо и нижняя кромка основания поверх архивного снимка">
<image href="./media/${photo}.webp" width="${view.width}" height="${view.height}"/>
<path d="${paths[0]}" fill="none" stroke="#ffcf66" stroke-width="2.5"/>
<path d="${paths[1]}" fill="none" stroke="#73efff" stroke-width="2.5" stroke-dasharray="8 4"/>
</svg><figcaption><strong>${label}</strong></figcaption>
</figure>`;
  }).join('\n');
 }).join('\n');
}
