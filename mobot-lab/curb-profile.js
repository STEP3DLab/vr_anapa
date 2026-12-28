// Smooth running envelope of the outer grouser tips. Coordinates are in the
// model's scene units, with the nose at +X and the straight lower run at Y=0.
// The two lower end rollers and the two raised wheels determine the envelope.
// Intermediate rollers lie on the same straight tangent.
function geometry(first){
  if(first){
    // v31: research-v6-model.js. The belt centre is half a shoe outside
    // the wheel. The tread adds the other half and the transverse rib.
    const axle=px=>-.89+(px-975)*1.75/310;
    const wheel=(x,y,r)=>({x,y:y-.120,r:r+.026+.010});
    return {ground:.120,circles:[
      wheel(-.89,.523,.157),wheel(axle(1004),.246,.090),
      wheel(axle(1219),.246,.090),wheel(.86,.536,.144)
    ]};
  }
  // v44: the v25 engineering model uses image coordinates with -X forward.
  // .0076734 is the outer half-height of the final rescaled cleat geometry.
  // Smooth the 96-segment arc and align the lower rollers to one tangent.
  const scale=1.78/(1980-238),ground=.13798;
  const wheel=(px,pixels,raised=false)=>{
    const x=(px-238)*scale-.89,r=pixels*scale;
    const y=raised?.140+313*scale-ground:r+.033+.140-ground;
    const outer=raised?(r+.0113)/Math.cos(Math.PI/96)+.016+.0076734:y;
    return {x,y,r:outer};
  };
  return {ground,circles:[
    wheel(391,118,true),wheel(512,70),wheel(1574,69),wheel(1859,98,true)
  ]};
}

export function curbProfile(first=true){
  const {ground,circles}=geometry(first);
  const front=circles[2].x,rear=-circles[1].x;
  // The downward normal to a tangent at angle a is (sin a, -cos a).
  const tangents=circles.slice(1).map((b,i)=>{
    const a=circles[i],dx=b.x-a.x,dy=b.y-a.y;
    const angle=Math.atan2(dy,dx)+Math.asin((a.r-b.r)/Math.hypot(dx,dy));
    return {angle,s:Math.sin(angle),c:Math.cos(angle)};
  });
  // Polyline for inspection and overlays only. Contacts below use exact arcs.
  const points=[];
  circles.forEach(({x,y,r},i)=>{
    const a=tangents[i-1]?.angle??-Math.PI/2,b=tangents[i]?.angle??Math.PI/2;
    const n=Math.ceil((b-a)*180/Math.PI);
    for(let k=0;k<=n;k++){
      const t=a+(b-a)*k/n;
      points.push([x+r*Math.sin(t),y-r*Math.cos(t)]);
    }
  });

  // Reuse a projection across the floor and both curb-edge queries at a
  // trial pitch. A tangent facing upwards is hidden by the adjacent roller.
  const disks=circles.map(({r})=>({x:0,y:0,r}));
  const lines=tangents.map(()=>({x0:0,x1:0,y:0,k:0}));
  let previous=NaN,start,end,minX,maxX,bottom,left,right;
  function project(slope){
    if(previous===slope)return;
    previous=slope;
    const pitch=Math.atan(slope),c=Math.cos(pitch),s=Math.sin(pitch);
    start=0;end=disks.length-1;
    bottom=Infinity;
    for(let i=0;i<disks.length;i++){
      const p=circles[i],d=disks[i];
      d.x=c*p.x-s*p.y;d.y=s*p.x+c*p.y;
      const y=d.y-d.r;
      if(y<bottom-1e-12){left=right=d.x;bottom=y}
      else if(Math.abs(y-bottom)<=1e-12)right=d.x;
    }
    for(let i=0;i<lines.length;i++){
      const t=tangents[i],line=lines[i],a=disks[i],b=disks[i+1];
      const sn=t.s*c+t.c*s,cs=t.c*c-t.s*s;
      if(cs<=1e-12){
        if(sn<0)start=i+1;else end=Math.min(end,i);
        continue;
      }
      line.x0=a.x+a.r*sn;line.x1=b.x+b.r*sn;
      line.y=a.y-a.r*cs;line.k=sn/cs;
    }
    minX=disks[start].x-disks[start].r;
    maxX=disks[end].x+disks[end].r;
  }
  function arc(d,x){
    const u=x-d.x;
    return d.y-Math.sqrt(Math.max(0,d.r*d.r-u*u));
  }
  function height(x){
    for(let i=start;i<end;i++){
      const l=lines[i];
      if(x<=l.x0)return arc(disks[i],x);
      if(x<l.x1)return l.y+l.k*(x-l.x0);
    }
    return arc(disks[end],x);
  }
  // slope = tan(pitch), localX = world X minus chassis X after pitching.
  // Add chassis Y to get world elevation. Outside the track there is no hit.
  function contact(slope,localX){
    project(slope);
    return localX<minX||localX>maxX?Infinity:height(localX);
  }
  // The lower envelope is convex. Its minimum over any interval is the
  // unconstrained minimum clipped to that interval, including flat overlaps.
  function support(slope,from=-Infinity,to=Infinity){
    project(slope);
    if(to<minX||from>maxX||from>to)return null;
    if(from>right)return {x:from,y:height(from)};
    if(to<left)return {x:to,y:height(to)};
    return {x:(Math.max(left,from)+Math.min(right,to))/2,y:bottom};
  }
  return {ground,front,rear,points,contact,support};
}
