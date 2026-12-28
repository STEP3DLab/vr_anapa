import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {makeMobotV30} from '../first30.js';
import {refine86} from '../first31.js';
import {createV43} from '../second43.js';
import {refine87} from '../second44.js';
import {curbProfile} from '../curb-profile.js';
import {armPose,course,rig} from '../curb-physics.js';

function near(a,b,tol=1e-9){
  assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}, tolerance ${tol}`);
}

function build(first){
  const saved=globalThis.document;
  try{
    globalThis.document={createElement:()=>({getContext:()=>null})};
    return first?refine86(T,makeMobotV30(T)):refine87(T,createV43(T));
  }finally{
    if(saved)globalThis.document=saved;
    else delete globalThis.document;
  }
}

// A Box3 over the hierarchy would include the unused interchangeable jaw.
// Bound only the parts that are actually mounted, in chassis coordinates.
function mountedBounds(group){
  const b=new T.Box3(),point=new T.Vector3();
  group.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh){
      o.computeBoundingBox();
      b.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));
    }else{
      const positions=o.geometry.attributes.position;
      for(let i=0;i<positions.count;i++)
        b.expandByPoint(point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld));
    }
  });
  assert.ok(!b.isEmpty());
  return b;
}

for(const first of [true,false]){
  const name=first?'v31':'v44',sign=first?1:-1;
  test(name+' · full boom sweep clears the raised bucket, loader and rear housing',()=>{
    const m=build(first),cfg=course(first),k=m.mechanisms;
    const body=first?m.sections['Рама и округлый кожух']:m.parts.body;
    const grip=first?k.grab:k.gripper,loader=first?k.loader:m.parts.bucket;
    const scoop=first?k.scoop:k.scoopShell;
    const orient=new T.Group();
    orient.add(m.root);
    orient.rotation.y=first?0:Math.PI;
    orient.position.y=-cfg.track.ground;
    const samples=Math.ceil(cfg.maxSwing*2);
    let obstacles;
    for(let i=0;i<=samples;i++){
      const angle=cfg.maxSwing*i/samples,pose=armPose(first,angle),mass=rig(first,angle);
      if(first)m.setPose(pose);
      else m.adjust('hero',pose);
      orient.updateMatrixWorld(true);
      obstacles??=[body,scoop,loader].map(mountedBounds);
      const pin=grip.getWorldPosition(new T.Vector3()),box=mountedBounds(grip);
      near(pin.x,mass.gripX,.0001);
      near(pin.z,mass.gripZ,.0001);
      near(pin.y,first?2.27323:1.72723,.0001);
      near(pin.y-box.min.y,first?1.12970:.91707,.0001);
      // Margin for the half-interval to the nearest sampled rotation. The
      // loaded pose is rigid with respect to the yaw axis for this sweep.
      const radius=Math.hypot(Math.max(Math.abs(box.min.x-mass.base),Math.abs(box.max.x-mass.base)),
        Math.max(Math.abs(box.min.z),Math.abs(box.max.z)));
      box.expandByScalar(radius*cfg.maxSwing*Math.PI/(360*samples));
      for(const obstacle of obstacles)
        assert.ok(!box.intersectsBox(obstacle),name+' · sweep angle '+angle);
    }
  });

  test(name+' · contact follows the source tangent runs and wheel arcs at different pitch angles',()=>{
    const m=build(first),p=curbProfile(first);
    const track=first?m.sections['Борт -1']:m.parts.tracks.children[0];
    const src=first?m.sourceProfile():m.mechanisms.sourceProfile();
    const rib=track.children.find(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry'&&
      (!first||o.name==='Поперечные рёбра траков'));
    rib.geometry.computeBoundingBox();
    const offset=(first?(src.shoeThickness+src.cleatHeight)/2:src.cleatOffset)+rib.geometry.boundingBox.max.y;
    near(p.front,Math.max(...src.wheelXs.map(x=>sign*x)));
    near(-p.rear,Math.min(...src.wheelXs.map(x=>sign*x)));

    // Sample the original unmodified centreline independently of the contact
    // module. The v44 source is a faceted 96-sided approximation of each arc.
    const path=first?Array.from({length:4096},(_,i)=>src.onBelt(src.length*i/4096)):
      src.trackContour.map(([x,y],i)=>{
        const [u,v]=src.trackContour[(i+1)%src.trackContour.length];
        return [x,y,Math.atan2(v-y,u-x)];
      });
    for(let i=-45;i<=45;i++){
      const pitch=i*.034,s=Math.sin(pitch),c=Math.cos(pitch);
      let minimum=Infinity;
      for(const [x,y] of path)
        minimum=Math.min(minimum,sign*x*s+(y-p.ground)*c-offset);
      const {x,y}=p.support(Math.tan(pitch));
      near(y,minimum,first?.000002:.00008);
      near(p.contact(Math.tan(pitch),x),y);
    }
    for(const angle of [-.8,-.25,0,.2,.6]){
      const s=Math.sin(angle),c=Math.cos(angle);
      for(let i=0;i<path.length;i++){
        const [x,y,a]=path[i],[u,v]=path[(i+1)%path.length];
        const nx=-sign*Math.sin(a),ny=Math.cos(a),normalY=nx*s+ny*c;
        if(normalY>-.2)continue;
        // The middle of a flat span is also a contact candidate for a ledge.
        const x0=sign*(first?x:(x+u)/2)+offset*nx,y0=(first?y:(y+v)/2)-p.ground+offset*ny;
        const tx=x0*c-y0*s,ty=x0*s+y0*c;
        near((p.contact(Math.tan(angle),tx)-ty)*normalY,0,first?1e-8:.00010);
      }
    }

    // Check actual rendered ribs at multiple phases, including positions in
    // which a gap between adjacent discrete grousers is closest to the deck.
    const mat=new T.Matrix4(),bounds=rib.geometry.boundingBox;
    for(const shift of [0,.013,.028,.044,.059]){
      if(first)m.setPose({track:shift/.015});
      else m.mechanisms.setTrackPhase(shift);
      for(const pitch of [-.68,-.31,0,.19,.68]){
        let low=Infinity;
        for(let i=0;i<rib.count;i++){
          rib.getMatrixAt(i,mat);
          const a=mat.elements;
          for(const u of [bounds.min.x,bounds.max.x])for(const v of [bounds.min.y,bounds.max.y]){
            const x=sign*(a[12]+u*a[0]+v*a[4]),y=a[13]+u*a[1]+v*a[5]-p.ground;
            low=Math.min(low,x*Math.sin(pitch)+y*Math.cos(pitch));
          }
        }
        near(low,p.support(Math.tan(pitch)).y,.003);
      }
    }
  });

  test(name+' · single vertical curb meets first the raised nose and then the rear run',()=>{
    const p=curbProfile(first),unit=first?1:.747;
    const width=.18/unit,height=.14/unit;
    const min=p.points[0][0],max=p.points.at(-1)[0];
    assert.ok(p.points.every(([x,y],i)=>y>=-1e-10&&(!i||x>p.points[i-1][0])));
    assert.equal(p.contact(0,min-.01),Infinity);
    assert.equal(p.support(0,max+.01,max+.01+width),null);
    assert.equal(p.support(0,min-.01-width,min-.01),null);
    near(p.support(0,-width,0).x,-width/2);
    near(p.support(0,-width,0).y,0);
    const start=first?.752756:.806203;
    const nose=p.support(0,start,start+width);
    near(nose.x,start);
    near(nose.y,height,1e-6);
    assert.ok(p.contact(0,start+.01)>height);
    assert.ok(p.contact(0,start-.01)<height);
    const end=-p.rear-.1;
    const tail=p.support(0,end-width,end);
    near(tail.x,end);
    assert.ok(tail.y>0);
    for(const slope of [-.74,-.23,0,.25,.6]){
      for(let x=-1.3;x<1.3;x+=.026){
        const span=p.support(slope,x,x+width);
        if(!span)continue;
        near(span.y,p.contact(slope,span.x));
        assert.ok(span.x>=x&&span.x<=x+width);
        for(let j=0;j<=32;j++)
          assert.ok(span.y<=p.contact(slope,x+width*j/32)+1e-8);
      }
    }
  });
}
