// Planar rigid fragments. Distances are in roof units, velocities per simulated
// second. Only gravity/friction depend on the scene scale. Coefficients describe
// rough angular rubble, not measured properties of a particular roof.
import {localPoint, relative, roofContact, roofBounds, obstacles} from './cleanup.js?v=215';
import {gravityMS} from './traction.js?v=215';

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
// Leave one order of magnitude between solver precision and the geometric
// acceptance limit. Reject a jam if any pair remains unresolved at the cap.
const epsilon=1e-9;
const maxPasses=128;
const rolling=p=>.26+3/p.mass;
const moving=p=>!!(p.vx||p.vz);

// Predict in world space with dry friction. Truncate the integration at rest:
// a short pulse cannot make a body accelerate backwards on the next step.
function predict(p,h,friction){
  const vx=p.vx||0,vz=p.vz||0,speed=Math.hypot(vx,vz);
  if(!speed)return {...p,vx:0,vz:0};
  const decel=friction*(1-.55*rolling(p));
  const time=Math.min(h,speed/decel);
  const fraction=Math.max(0,1-decel*h/speed);
  const drift=time*(1+fraction)*.5;
  return {...p,x:p.x+vx*drift,z:p.z+vz*drift,vx:vx*fraction,vz:vz*fraction};
}

// Contact with a finite cutting edge and its two short returns. The point
// velocity includes the change in heading, even in a zero-radius turn.
function edgeContact(work,next,p,h){
  const q=relative(next,p);
  const x=clamp(q.x,work.lip-.30,work.lip);
  const z=clamp(q.z,-work.width,work.width);
  const dx=q.x-x,dz=q.z-z,dist=Math.hypot(dx,dz);
  // At partial lift the blade sweeps only the exposed cap of a fragment.
  const height=Math.max(0,(work.gap||0)-p.r);
  if(height>=p.r)return 0;
  const radius=Math.sqrt(p.r*p.r-height*height);
  if(dist>=radius-epsilon)return 0;
  if(dist<epsilon)return Infinity; // Lowering a bucket through a stone is invalid.
  const a=localPoint(work.frame,x,z),b=localPoint(next,x,z);
  const nx=(p.x-b.x)/dist,nz=(p.z-b.z)/dist;
  const depth=radius-dist;
  p.x+=nx*depth;p.z+=nz*depth;
  const approach=((b.x-a.x)/h-p.vx)*nx+((b.z-a.z)/h-p.vz)*nz;
  if(approach>0){
    // Suppress tiny bounces under sustained compression.
    const recoil=approach>.04?1.055:1;
    p.vx+=recoil*approach*nx;p.vz+=recoil*approach*nz;
  }
  return depth;
}

// Sequential impulses. Positional projection is separate from velocity, so
// correcting overlap never injects kinetic energy. The tangent reaction models
// interlocking faces of fragments compressed in front of the blade.
function pairContact(a,b,c,s,driven){
  const dx=b.x-a.x,dz=b.z-a.z,gap=a.r+b.r;
  if(dx*dx+dz*dz>=(gap-epsilon)**2)return 0;
  const d=Math.hypot(dx,dz),depth=gap-d;
  const nx=d?dx/d:1,nz=d?dz/d:0;
  const invA=b.mass/(a.mass+b.mass),invB=1-invA;
  const forward=nx*c+nz*s,lateral=nz*c-nx*s;
  const friction=driven&&Math.abs(forward)>.65 ? .96*clamp(-lateral/forward,-.39,.39) : 0;
  const rx=nx-nz*friction,rz=nz+nx*friction;
  a.x-=rx*depth*invA;a.z-=rz*depth*invA;
  b.x+=rx*depth*invB;b.z+=rz*depth*invB;
  const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
  if(closing>0){
    const j=closing*(closing>.04?1.085:1);
    const slip=(a.vz-b.vz)*nx-(a.vx-b.vx)*nz;
    const jt=clamp(slip,-.29*j,.29*j);
    const ix=nx*j-nz*jt,iz=nz*j+nx*jt;
    a.vx-=ix*invA;a.vz-=iz*invA;
    b.vx+=ix*invB;b.vz+=iz*invB;
  }
  return depth;
}

function blocked(work,p){
  if(roofContact(p,p.r))return true;
  if(work.bin){
    const x=Math.max(0,Math.abs(work.bin.x-p.x)-.465);
    const z=Math.max(0,Math.abs(work.bin.z-p.z)-.455);
    if(x*x+z*z<p.r*p.r)return true;
  }
  return work.load&&!work.holding&&!work.falling&&
    Math.hypot(work.load.x-p.x,work.load.z-p.z)<p.r+.16;
}

// A free fragment loses normal speed when it hits the parapet. Unrelated
// rolling fragments keep their own momentum. A driven pile remains subject
// to the atomic rejection rule below, so the blade cannot pass through a wall.
function rimContact(work,p){
  let depth=0;
  function repel(nx,nz,overlap){
    if(overlap<0)return;
    const correction=overlap+4*epsilon;
    depth=Math.max(depth,correction);
    p.x+=nx*correction;p.z+=nz*correction;
    const approach=-(p.vx*nx+p.vz*nz);
    if(approach<=0)return;
    const impulse=approach*(approach>.04?1.09:1);
    const tangent=clamp(p.vz*nx-p.vx*nz,-.3*impulse,.3*impulse);
    p.vx+=nx*impulse+nz*tangent;
    p.vz+=nz*impulse-nx*tangent;
  }
  function box(x,z,u,v,r=p.r){
    const dx=p.x-x,dz=p.z-z;
    if(Math.abs(dx)>=u+r||Math.abs(dz)>=v+r)return;
    const ax=dx-clamp(dx,-u,u),az=dz-clamp(dz,-v,v);
    const d=Math.hypot(ax,az);
    if(d>0)repel(ax/d,az/d,r-d);
    else if(u-Math.abs(dx)<v-Math.abs(dz))repel(Math.sign(dx||1),0,r+u-Math.abs(dx));
    else repel(0,Math.sign(dz||1),r+v-Math.abs(dz));
  }
  const [x0,x1,z0,z1]=roofBounds;
  repel(1,0,x0+p.r-p.x);repel(-1,0,p.x+p.r-x1);
  repel(0,1,z0+p.r-p.z);repel(0,-1,p.z+p.r-z1);
  for(const [x,z,w,d] of obstacles)box(x,z,w/2,d/2);
  if(work.bin)box(work.bin.x,work.bin.z,.465,.455);
  if(work.load&&!work.holding&&!work.falling)box(work.load.x,work.load.z,0,0,p.r+.16);
  return depth;
}

function solve(work,next,h,driven){
  const friction=(work.first ? .51 : .32)*gravityMS/(work.metres||1);
  const pieces=work.rocks.map(p=>predict(p,h,friction));
  const c=Math.cos(next.angle),s=Math.sin(next.angle);
  const compressed=new Set();
  for(let pass=0;pass<maxPasses;pass++){
    let maxDepth=0;
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i];
      if(driven){
        const depth=edgeContact(work,next,p,h);
        if(!Number.isFinite(depth))return false;
        if(depth)compressed.add(i);
        maxDepth=Math.max(maxDepth,depth);
      }
      if(!driven&&blocked(work,p))maxDepth=Math.max(maxDepth,rimContact(work,p));
      for(let j=0;j<i;j++){
        const depth=pairContact(pieces[j],p,c,s,compressed.has(j)||compressed.has(i));
        if(!depth)continue;
        if(compressed.has(j)||compressed.has(i)){
          compressed.add(i);compressed.add(j);
        }
        maxDepth=Math.max(maxDepth,depth);
      }
    }
    if(!maxDepth)break;
    if(pass===maxPasses-1)return false;
  }
  let pushed=0;
  for(let i=0;i<pieces.length;i++){
    const p=pieces[i],old=work.rocks[i];
    if(blocked(work,p))return false;
    const dx=p.x-old.x,dz=p.z-old.z;
    if(compressed.has(i))pushed+=p.mass;
    p.spin=(old.spin||0)+dx*rolling(p)/p.r;
    p.twist=(old.twist||0)+dz*rolling(p)/p.r;
    if(Math.hypot(p.vx,p.vz)<1e-5)p.vx=p.vz=0;
  }
  work.rocks=pieces;
  work.pushed=pushed;
  return true;
}

// The caller commits next only after the cable also accepts the new pose.
export function pushDebris(work,next,dt){
  const ds=Math.hypot(next.x-work.frame.x,next.z-work.frame.z);
  const h=dt>0?dt:Math.max(1/60,ds/.1,Math.abs(next.angle-work.frame.angle)/.2);
  return solve(work,next,h,true);
}

export function settleDebris(work,dt){
  if(!(dt>0)||!Number.isFinite(dt))return false;
  work.pushed=0;
  if(!work.rocks.some(moving))return false;
  const n=Math.ceil(dt*60);
  for(let i=0;i<n&&work.rocks.some(moving);i++){
    if(!solve(work,work.frame,dt/n,false)){
      // A pinned pile has fully dissipated the remaining momentum.
      work.rocks=work.rocks.map(p=>({...p,vx:0,vz:0}));
      work.pushed=0;
      break;
    }
  }
  return true;
}
