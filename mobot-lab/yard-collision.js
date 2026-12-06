import * as T from './engine/three.module.min.js';

const temp=new T.Box3(),matrix=new T.Matrix4();
function prism(box){
  return {x:(box.min.x+box.max.x)/2,z:(box.min.z+box.max.z)/2,
    hx:(box.max.x-box.min.x)/2,hz:(box.max.z-box.min.z)/2,low:box.min.y,high:box.max.y};
}

export function fixedObstacle(mesh,name){
  return {...prism(new T.Box3().setFromObject(mesh,true)),name};
}

// Overlap of an oriented vehicle rectangle and a world-axis-aligned obstacle.
// The vertical interval is independent on the flat practice floor.
function overlaps(part,solid,frame){
  if(part.high<solid.low||part.low>solid.high)return false;
  const {c,s,ac,as,x,z,padX,padZ,rotation}=frame;
  const dx=x+c*part.x+s*part.z-solid.x,dz=z-s*part.x+c*part.z-solid.z;
  const pad=rotation*part.radius;
  const a=part.hx+padX+pad,b=part.hz+padZ+pad;
  return Math.abs(dx)<=solid.hx+ac*a+as*b && Math.abs(dz)<=solid.hz+as*a+ac*b &&
    Math.abs(c*dx-s*dz)<=a+ac*solid.hx+as*solid.hz && Math.abs(s*dx+c*dz)<=b+as*solid.hx+ac*solid.hz;
}

function hull(box){
  const p=prism(box);
  p.radius=Math.hypot(Math.abs(p.x)+p.hx,Math.abs(p.z)+p.hz);
  return p;
}

// Capture the assembled, visible meshes in the vehicle frame. Instanced track
// runs contribute their whole envelope. Geometry snapshots are reused during driving.
export function createYardCollision(model,body,solids){
  body.updateMatrix();
  const meshes=[];
  model.root.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox()}
    else if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    meshes.push(o);
  });
  function capture(){
    model.root.updateMatrixWorld(true);
    const union=new T.Box3(),parts=[];
    for(const o of meshes){
      matrix.multiplyMatrices(body.matrix,o.matrixWorld);
      temp.copy(o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox).applyMatrix4(matrix);
      if(temp.isEmpty())continue;
      parts.push(hull(temp));union.union(temp);
    }
    return {outer:hull(union),parts};
  }
  function obstacleAt(shape,frame){
    for(const obstacle of solids){
      if(overlaps(shape.outer,obstacle,frame)&&shape.parts.some(p=>overlaps(p,obstacle,frame)))return obstacle.name;
    }
    return '';
  }
  function frame(x,z,angle,padX=0,padZ=0,rotation=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    return {x,z,c,s,ac:Math.abs(c),as:Math.abs(s),padX,padZ,rotation};
  }
  function at(shape,x,z,heading){return obstacleAt(shape,frame(x,z,heading))}
  function travel(shape,from,to){
    // Bound the whole swept segment, including the arc of an overhanging tool.
    // In the middle frame the centre translation projects onto both rectangle axes.
    // Every rotating corner lies within 2*r*sin(delta/4) of its midpoint orientation.
    const dx=to.x-from.x,dz=to.z-from.z,angle=to.heading-from.heading;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.06),Math.ceil(Math.abs(angle)/.02));
    const yaw=angle/steps,stepX=dx/steps,stepZ=dz/steps;
    const arcPad=Math.hypot(dx,dz)*Math.tan(Math.min(Math.abs(angle),Math.PI)/4)/2;
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps,a=from.heading+angle*t,c=Math.cos(a),s=Math.sin(a);
      const bound=frame(from.x+dx*t,from.z+dz*t,a,
        Math.abs(c*stepX-s*stepZ)/2+arcPad,Math.abs(s*stepX+c*stepZ)/2+arcPad,2*Math.sin(Math.abs(yaw)/4));
      const hit=obstacleAt(shape,bound);
      if(hit)return hit;
    }
    return '';
  }
  function poseSweep(before,after,base,angleDeg){
    const f=frame(base.x,base.z,base.heading);
    // Consecutive joint samples are at most half a degree apart. Enclose both
    // shapes per mesh and the small arc outside their chord, including height.
    const pad=2*(before.outer.radius+after.outer.radius)*Math.sin(angleDeg*Math.PI/720)**2;
    const merged=(a,b)=>{
      const loX=Math.min(a.x-a.hx,b.x-b.hx)-pad,hiX=Math.max(a.x+a.hx,b.x+b.hx)+pad;
      const loZ=Math.min(a.z-a.hz,b.z-b.hz)-pad,hiZ=Math.max(a.z+a.hz,b.z+b.hz)+pad;
      return {x:(loX+hiX)/2,z:(loZ+hiZ)/2,hx:(hiX-loX)/2,hz:(hiZ-loZ)/2,
        low:Math.min(a.low,b.low)-pad,high:Math.max(a.high,b.high)+pad,radius:0};
    };
    const outer=merged(before.outer,after.outer);
    for(const obstacle of solids){
      if(!overlaps(outer,obstacle,f))continue;
      if(before.parts.some((p,i)=>overlaps(merged(p,after.parts[i]),obstacle,f)))return obstacle.name;
    }
    return '';
  }
  return {capture,at,travel,poseSweep};
}
