import {installExhibitHeadlights,createLightDisplay} from './models/exhibit-headlights.js';
import * as T from './engine/three.module.min.js';
import {createExhibit} from './xr.js';
import {createMechanicalGuard} from './motion-guard.js';
import {createYardCollision,fixedObstacle} from './yard-collision.js';
import {metresPerUnit,travelLimit} from './operator-controls.js';

function concrete(color){return new T.MeshStandardMaterial({color,roughness:.91})}
function block(parent,material,size,position){
  const m=new T.Mesh(new T.BoxGeometry(...size),material);m.position.set(...position);parent.add(m);return m;
}
const vents=[[-5,-7],[4,-5],[-5,5],[6,4]];
function yardGeometry(scene,refresh) {
  const solids=[];
  function solid(name,material,size,position){
    solids.push(fixedObstacle(block(scene,material,size,position),name));
  }
  const floor=concrete(0x9d9c88),joint=concrete(0x656758),wall=concrete(0xc6c5ab),cap=concrete(0x817e69);
  if(typeof document!=='undefined'&&typeof Image!=='undefined'){
    new T.TextureLoader().load('./media/roof/concrete.jpg',image=>{
      image.colorSpace=T.SRGBColorSpace;
      image.wrapS=image.wrapT=T.RepeatWrapping;image.repeat.set(5,5);image.anisotropy=4;
      floor.map=image;floor.bumpMap=image;floor.bumpScale=.014;floor.color.setHex(0xc3c7c5);floor.needsUpdate=true;
      refresh();
    });
  }
  block(scene,floor,[19,.22,19],[0,-.12,0]);
  for(let n=-5;n<=5;n++){
    const i=n/metresPerUnit;
    block(scene,joint,[.018,.009,19],[i,-.006,0]);
    block(scene,joint,[19,.009,.018],[0,-.006,i]);
  }
  for(const sign of [-1,1]){
    solid('парапет',wall,[19,.74,.28],[0,.36,sign*travelLimit]);
    solid('парапет',cap,[19,.08,.37],[0,.75,sign*travelLimit]);
    solid('парапет',wall,[.27,.72,19],[sign*travelLimit,.35,0]);
    solid('парапет',cap,[.35,.09,19],[sign*travelLimit,.74,0]);
  }
  const dark=concrete(0x48514e),light=concrete(0xc6bda2),stripe=concrete(0x875339);
  for(const [x,z] of vents){
    solid('вентиляционный короб',dark,[.95,.12,.83],[x,.06,z]);
    solid('вентиляционный короб',light,[.76,1.02,.65],[x,.62,z]);
    solid('вентиляционный короб',dark,[.99,.14,.83],[x,1.19,z]);
    for(let j=0;j<4;j++)solid('вентиляционный короб',dark,[.57,.039,.68],[x,.73+j*.09,z]);
  }
  for(const z of [-6,-4,-2,2,4,6])for(const x of [-2.1,2.1]){
    solid('стойка',light,[.13,.47,.13],[x,.23,z]);
    solid('стойка',stripe,[.135,.13,.135],[x,.29,z]);
  }
  const gravel=concrete(0x777c6f),stone=new T.DodecahedronGeometry(.21,0);
  for(let i=0;i<21;i++){
    const rock=new T.Mesh(stone,gravel);
    rock.position.set((i%7-3)*.34,.06,(i<14?-3.3:3.5)+Math.sin(i*3.4)*.4);
    rock.rotation.set(i*.7,i*1.9,0);rock.scale.set(1,.6+(i%3)*.14,.75);scene.add(rock);
    solids.push(fixedObstacle(rock,'камень'));
  }
  const distant=concrete(0x849092);
  for(let i=0;i<9;i++){
    const h=1.1+(i*7%5)*.66;
    block(scene,distant,[3.4,h,2.5],[(i-4)*4,h/2,-17-(i%3)*1.7]);
    block(scene,distant,[3.6,h*.8,2.5],[(i-4)*4,h*.4,19+(i%2)]);
  }
  return solids;
}

// The laboratory slider advances both belts together. Sample its existing path for each side
// so an in-place turn moves the two lower runs in opposite directions.
function differentialTracks(model,year){
  const sides=year===1986?[-1,1].map(sign=>model.sections['Борт '+sign]):
    model.parts.tracks.children.filter(node=>node.isGroup&&Math.abs(node.position.z)>.1).sort((a,b)=>a.position.z-b.position.z);
  const pitch=year===1986?model.sourceProfile().pitch:0;
  function phase(distance){
    if(year===1987)model.mechanisms.setTrackPhase(distance);
    else model.setPose({track:T.MathUtils.euclideanModulo(distance,pitch)/.015});
  }
  const wheels=[];
  phase(0);
  for(const side of sides)side.traverse(node=>{
    if(node.isGroup)wheels.push({node,z:side.position.z,zero:node.rotation.z});
  });
  phase(.01);
  const rolling=wheels.map(w=>({...w,rate:(w.node.rotation.z-w.zero)/.01})).filter(w=>Math.abs(w.rate)>.01);
  phase(0);
  const saved=sides[0].children.filter(node=>node.isInstancedMesh).map(node=>({node,buffer:node.instanceMatrix.array.slice()}));
  let previousDistance=NaN,previousHeading=NaN;
  return (distance,heading,force=false)=>{
    if(!force&&distance===previousDistance&&heading===previousHeading)return;
    previousDistance=distance;previousHeading=heading;
    const along=z=>(year===1986?distance:-distance)+z*(model.hull?.scale.z??1)*heading;
    phase(along(sides[0].position.z));
    if(heading){
      for(const {node,buffer} of saved)buffer.set(node.instanceMatrix.array);
      phase(along(sides[1].position.z));
      for(const {node,buffer} of saved){node.instanceMatrix.array.set(buffer);node.instanceMatrix.needsUpdate=true}
    }
    for(const {node,z,zero,rate} of rolling)node.rotation.z=zero+rate*along(z);
  };
}

export function createYard(definition,year,refresh=()=>{}) {
  const scene=new T.Scene();scene.name='Рабочая площадка';scene.background=new T.Color(0xb7c9cd);scene.fog=new T.FogExp2(0xb7c9cd,.018);
  const sky=new T.HemisphereLight(0xf3f4e7,0x788677,2.35);scene.add(sky);
  const sun=new T.DirectionalLight(0xfff1d4,2.35);sun.position.set(5,9,3);scene.add(sun);
  const solids=yardGeometry(scene,refresh);
  const model=definition.create(T),kit=installExhibitHeadlights(T,model,year,definition.revision.id);
  if(model.hull) {
    definition.gaugeFactor=model.hull.scale.z;
    // The v42 bucket moves around the photographed side pin. The legacy
    // ground test assumes a fixed lifting-frame origin and is offset here.
    // The guard calls this after setting the candidate pose, so measure the
    // visible pan in that pose, including its edge and the near cheek.
    const k=model.mechanisms, pan=k.scoopShell, xyz=new T.Vector3(), faces=[];
    pan.traverseVisible(o=>{if(o.isMesh)faces.push(o)});
    k.bucketGround.clearance=()=>{
      let bottom=Infinity;
      for(const o of faces) {
        const positions=o.geometry.attributes.position;
        for(let i=0;i<positions.count;i++)bottom=Math.min(bottom,xyz.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld).y);
      }
      return bottom-definition.ground;
    };
  }
  const lights=createLightDisplay(T,scene,{pools:true});
  const batch=createExhibit(model.root),vehicle=new T.Group(),body=new T.Group();
  const sourceMounts=kit.lamps.map(lamp=>{
    const node=new T.Group(),front=new T.Object3D();front.position.z=.005;node.add(front);body.add(node);
    return {source:lamp.node,node,front,direction:new T.Vector3(0,0,1)};
  });
  let lightsOn=false;
  function headlights(on){
    lightsOn=!!on;lights.set(lightsOn);kit.set(lightsOn);
  }
  // Ambient exposure is independent of the robot's switches. Only the yard,
  // not the virtual operator's room, changes time of day.
  function setDusk(on){
    const atmosphere=on?0x374958:0xb7c9cd;
    scene.background.setHex(atmosphere);scene.fog.color.setHex(atmosphere);
    sky.intensity=on?.48:2.35;sun.intensity=on?.24:2.35;
  }
  // The six small ground shadows do not enter the collision mesh, lighting buffers or export.
  const texels=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const u=((i%64)-31.5)/32,v=(Math.floor(i/64)-31.5)/32;
    texels.set([255,255,255,Math.round(230*Math.max(0,1-u*u-v*v)**1.4)],i*4);
  }
  const fade=new T.DataTexture(texels,64,64);fade.magFilter=T.LinearFilter;fade.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({color:0x101616,transparent:true,map:fade,depthWrite:false,opacity:.66});
  for(const z of [-.54,0,.54])for(const x of [-.36,.36]){
    const m=new T.Mesh(new T.PlaneGeometry(1.62,.84),shade);
    m.rotation.x=-Math.PI/2;m.position.set(x,.002,z*(year===1986?1:.84));body.add(m);
    // Geometry below the cabinet follows the chassis transform only.
    m.position.y=definition.ground+.002;
  }
  // Camera mounts and the batched display occupy the same model-local coordinate space.
  body.add(batch.root);vehicle.add(body);scene.add(vehicle);
  body.rotation.y=year===1986?Math.PI/2:-Math.PI/2;body.position.y=-(model.groundY??definition.ground);
  for(const shadow of body.children)if(shadow.material===shade)shadow.position.y=.002-body.position.y;
  const driveCam=new T.PerspectiveCamera(63,4/3,.045,70);
  const toolCam=new T.PerspectiveCamera(67,4/3,.045,70);
  driveCam.name='Ходовая камера';toolCam.name='Камера захвата';body.add(driveCam);
  const sign=year===1986?1:-1;
  const port=year===1986?model.root.getObjectByName('Торцевая вставка'):null;
  driveCam.position.copy(port?port.getWorldPosition(new T.Vector3()):new T.Vector3(-.99,.97,-.33));
  driveCam.position.x+=sign*.085;driveCam.position.y+=.05;
  driveCam.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(driveCam.position,
    driveCam.position.clone().add(new T.Vector3(sign*3,-1.0,0)),new T.Vector3(0,1,0)));
  const observerFrame=year===1986?model.mechanisms.boom:model.mechanisms.arm;
  const toolMount=new T.Group();body.add(toolMount);toolMount.add(toolCam);
  const jaws=year===1986?[-1,1].map(sign=>model.sections['Ковшевая челюсть '+sign]):
    model.mechanisms.fingers.map(finger=>finger.group);
  const tip=year===1986?model.mechanisms.grab:model.mechanisms.gripper;
  definition.pose(model,definition.initial);model.root.updateMatrixWorld(true);
  const jawBounds=new T.Box3();
  for(const jaw of jaws)jaw.traverseVisible(part=>{if(part.isMesh)jawBounds.expandByObject(part,true)});
  const target=observerFrame.worldToLocal(jawBounds.getCenter(new T.Vector3()));
  const eye=observerFrame.worldToLocal(tip.getWorldPosition(new T.Vector3())).multiplyScalar(.72);
  // A fixed training camera looks past the side of the truss onto the working faces.
  eye.z+=year===1986?.49:.76;eye.y+=.09;
  toolCam.position.copy(eye);
  toolCam.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,new T.Vector3(0,1,0)));
  const overviewCam=new T.PerspectiveCamera(36,4/3,.05,80);
  overviewCam.name='Камера общего вида';overviewCam.position.set(13,5.3,4);scene.add(overviewCam);
  const overviewTarget=new T.Vector3();
  const cameras=[driveCam,toolCam,overviewCam];
  const targets=cameras.map(()=>new T.WebGLRenderTarget(640,480,{colorSpace:T.SRGBColorSpace,generateMipmaps:false,depthBuffer:true}));
  const tracks=differentialTracks(model,year);
  const guard=createMechanicalGuard(model,year,'gripper',definition.ground);
  const collision=createYardCollision(model,body,solids);
  const keys=Object.keys(definition.initial).filter(key=>key!=='track');
  let currentPose={...definition.initial},shape=collision.capture(),hit='',travelContact='',poseContact='',trackDirty=true;
  function setJoints(pose){
    if(keys.every(k=>pose[k]===currentPose[k]))return;
    const {track,...joints}=pose;
    definition.pose(model,joints);currentPose={...pose};shape=collision.capture();trackDirty=true;
  }
  function sync(state){
    vehicle.position.set(state.x,0,state.z);vehicle.rotation.y=state.heading;
    setJoints(state.pose);tracks(state.distance,state.heading,trackDirty);trackDirty=false;batch.sync();
    toolMount.matrix.copy(observerFrame.matrixWorld);toolMount.matrixAutoUpdate=false;toolMount.matrixWorldNeedsUpdate=true;
    // A fixed observation point with a tracking lens keeps the complete mechanism in sight across the yard.
    overviewTarget.set(state.x,1.08,state.z);
    overviewCam.lookAt(overviewTarget);
    // Allow for the boom and cutting edge extending towards the lens at the near end of the yard.
    const nearestBodyDistance=overviewCam.position.distanceTo(overviewTarget)-2.75;
    overviewCam.fov=T.MathUtils.radToDeg(2*Math.atan(1.85/nearestBodyDistance));
    overviewCam.updateProjectionMatrix();
    if(lightsOn){
      const inv=new T.Matrix4().copy(model.root.matrixWorld).invert();
      for(const {node,source} of sourceMounts){
        node.matrix.multiplyMatrices(inv,source.matrixWorld);
        node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;
      }
      lights.update(sourceMounts,0);
    }
    scene.updateMatrixWorld(true);
  }
  function drawFeeds(renderer){
    const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled;
    // Draw each feed once per update, including in stereo. Then restore the headset framebuffer.
    try {
      renderer.xr.enabled=false;
      for(let i=0;i<cameras.length;i++){
        renderer.setRenderTarget(targets[i]);renderer.render(scene,cameras[i]);
      }
    }finally{renderer.setRenderTarget(previous);renderer.xr.enabled=xr}
  }
  function allowPose(pose,previous=currentPose,base={x:vehicle.position.x,z:vehicle.position.z,heading:vehicle.rotation.y}){
    setJoints(previous);
    const delta=Math.max(...keys.map(k=>Math.abs(pose[k]-previous[k]))),steps=Math.max(1,Math.ceil(delta/.5));
    for(let i=1;i<=steps;i++){
      const before=shape;
      const sample=steps===1?pose:Object.fromEntries(keys.map(k=>[k,previous[k]+(pose[k]-previous[k])*i/steps]));
      setJoints(sample);
      poseContact=hit=guard.blocked(sample)||collision.poseSweep(before,shape,base,delta/steps);
      if(hit){setJoints(previous);return false}
    }
    return true;
  }
  function allowTravel(x,z,heading,from){
    travelContact=hit=from?collision.travel(shape,from,{x,z,heading}):collision.at(shape,x,z,heading);
    return !hit;
  }
  return {scene,model,vehicle,cameras,targets,sync,headlights,setDusk,allowPose,allowTravel,drawFeeds,get contact(){return hit},
    get travelContact(){return travelContact},get poseContact(){return poseContact}};
}
