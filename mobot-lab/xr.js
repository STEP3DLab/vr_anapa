// A table-top exhibit with a controller-operated panel in the XR scene.
import * as T from './engine/three.module.min.js';

export function createExhibit(model) {
  // Each batch shares a material and a vertex layout. Keep the original joint
  // hierarchy as the authority for motion, including the individual track pads.
  const sets=new Map(), root=new T.Group();
  model.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    const key=[o.material.uuid,Boolean(g.index),...Object.keys(g.attributes).sort()].join(':');
    if(!sets.has(key))sets.set(key,{objects:[],geometries:new Set()});
    const set=sets.get(key);set.objects.push(o);set.geometries.add(g);
  });
  const transforms=[],local=new T.Matrix4(),world=new T.Matrix4();
  for(const {objects,geometries} of sets.values()){
    let vertices=0,indices=0,count=0;
    for(const g of geometries){vertices+=g.attributes.position.count;indices+=g.index?.count??0}
    for(const o of objects)count+=o.isInstancedMesh?o.count:1;
    if(!count)continue;
    const batch=new T.BatchedMesh(count,vertices,Math.max(indices,1),objects[0].material);
    batch.perObjectFrustumCulled=false;batch.frustumCulled=false;batch.sortObjects=false;
    const ids=new Map();
    for(const g of geometries)ids.set(g,batch.addGeometry(g));
    for(const o of objects){
      const n=o.isInstancedMesh?o.count:1;
      const instances=Array.from({length:n},()=>batch.addInstance(ids.get(o.geometry)));
      transforms.push({batch,o,instances});
    }
    root.add(batch);
  }
  function sync(){
    model.updateWorldMatrix(true,true);
    const inverse=new T.Matrix4().copy(model.matrixWorld).invert();
    for(const {batch,o,instances} of transforms){
      let visible=true;
      for(let parent=o;parent&&parent!==model;parent=parent.parent)visible=visible&&parent.visible;
      world.multiplyMatrices(inverse,o.matrixWorld);
      instances.forEach((id,index)=>{
        batch.setVisibleAt(id,visible);
        if(o.isInstancedMesh){o.getMatrixAt(index,local);local.premultiply(world);batch.setMatrixAt(id,local)}
        else batch.setMatrixAt(id,world);
      });
    }
  }
  sync();return {root,sync,dispose(){for(const b of root.children)b.dispose()}};
}

export function createXR(renderer,callbacks) {
  const scene=new T.Scene();scene.background=new T.Color(0x202a23);
  const room=new T.Group();scene.add(room);
  const camera=new T.PerspectiveCamera(58,1,.02,60);
  const fill=new T.HemisphereLight(0xf5f9e8,0x8eab96,2.7);
  const sun=new T.DirectionalLight(0xfff6df,3.6);sun.position.set(3,6,4);
  const rim=new T.DirectionalLight(0xc2e5ff,2);rim.position.set(-2,3,-3);
  scene.add(fill,sun,rim);
  const grid=new T.GridHelper(16,64,0x61795f,0x3c4e40);room.add(grid);
  const pedestal=new T.Mesh(new T.CylinderGeometry(1.04,.92,.11,64),new T.MeshStandardMaterial({color:0x455546,roughness:.82}));
  pedestal.position.set(.18,.73,-1.9);room.add(pedestal);
  const holder=new T.Group();holder.position.set(.18,.785,-1.9);room.add(holder);
  const board=document.createElement('canvas');board.width=680;board.height=1030;
  const ctx=board.getContext('2d'),texture=new T.CanvasTexture(board);
  texture.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(.49,.742),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  panel.position.set(-.65,1.25,-1.12);panel.rotation.y=.37;room.add(panel);
  const controllers=[], ray=new T.Raycaster(),pointer=new T.Vector3(),origin=new T.Vector3();
  const scales=[.40,.57,.76],scaleNames=['малый','средний','крупный'];
  const moveModes=['выкл.','шаг 0,5 м','плавно 0,4 м/с','плавно 0,8 м/с'];
  const roomHome=new T.Vector3(),panelHome=panel.position.clone(),offset=new T.Vector3(),candidate=new T.Vector3(),localOffset=new T.Vector3(),pedestalWorld=new T.Vector3();
  const walkForward=new T.Vector3(),walkRight=new T.Vector3(),walkDelta=new T.Vector3(),walkQ=new T.Quaternion();
  let movement=1,walkArmed=false,walkSource=null;
  let scale=1,hover=-1,drag=null,buttons=[],exhibit=null,session=null;
  let recenter=true,spinning=false,suspended=false,trackingLost=false,lastTime=null,held=null,stickReady=false;
  const cursorMaterial=new T.MeshBasicMaterial({color:0xffffff,depthTest:false});
  const cursorGeometry=new T.SphereGeometry(.008,8,6);
  function setScale(i){scale=i;holder.scale.setScalar(scales[i])}
  function resetView(){spinning=false;holder.rotation.y=callbacks.get().year===1986?-.55:2.6;setScale(1)}
  function cancelInput(){drag=null;held=null;hover=-1;lastTime=null;stickReady=false;walkArmed=false;walkSource=null;spinning=false;paint()}
  function changeMovement(){movement=(movement+1)%moveModes.length;walkArmed=false;stickReady=false;paint()}
  function moveViewer(x,y,distance,pose){
    const p=pose.transform.position,q=pose.transform.orientation;
    walkForward.set(0,0,-1).applyQuaternion(walkQ.set(q.x,q.y,q.z,q.w));walkForward.y=0;
    if(walkForward.lengthSq()<.01)return;
    walkForward.normalize();walkRight.set(-walkForward.z,0,walkForward.x);
    walkDelta.copy(walkRight).multiplyScalar(x).addScaledVector(walkForward,-y);
    if(walkDelta.lengthSq()>1)walkDelta.normalize();
    candidate.copy(room.position).sub(walkDelta.multiplyScalar(distance));
    offset.copy(candidate).sub(roomHome);offset.y=0;offset.clampLength(0,3);
    candidate.copy(roomHome).add(offset);
    pedestal.getWorldPosition(pedestalWorld);
    const before=Math.hypot(p.x-pedestalWorld.x,p.z-pedestalWorld.z);
    const after=Math.hypot(p.x-pedestalWorld.x-candidate.x+room.position.x,p.z-pedestalWorld.z-candidate.z+room.position.z);
    // The virtual path stays outside the plinth and within three metres of the starting point.
    if(after<1.20&&after<before)return;
    room.position.copy(candidate);
    // Keep the menu at its original tracking-space position while the exhibit moves.
    localOffset.copy(offset).applyAxisAngle(T.Object3D.DEFAULT_UP,-room.rotation.y);
    panel.position.copy(panelHome).sub(localOffset);room.updateMatrixWorld(true);
  }
  function requestCenter(){cancelInput();recenter=true}
  function paint() {
    const s=callbacks.get();
    if(!s.root)return;
    ctx.fillStyle='#edf2e7';ctx.fillRect(0,0,board.width,board.height);
    ctx.fillStyle='#354932';ctx.font='24px sans-serif';ctx.fillText('ЛАБОРАТОРИЯ МОБОТ',34,46);
    ctx.font='bold 44px sans-serif';ctx.fillStyle='#202823';ctx.fillText(s.name,34,100);
    ctx.font='26px sans-serif';ctx.fillText(s.jointName+'   '+s.value,34,140);
    const actions=[
      ['Сменить машину  ·  '+(s.year===1986?'1987':'1986'),callbacks.switchModel],
      ['Выбрать механизм  ·  '+s.jointName,callbacks.nextJoint],
      ['−     '+s.jointName,()=>callbacks.change(-1),'less'],
      ['+     '+s.jointName,()=>callbacks.change(1),'more'],
      ...(s.year===1987?[['Оснастка  ·  '+s.toolName,callbacks.nextTool]]:[]),
      ['Масштаб  ·  '+scaleNames[scale],()=>setScale((scale+1)%scales.length)],
      ['Поворот на 30°',()=>{spinning=false;holder.rotation.y+=Math.PI/6}],
      [spinning?'Остановить вращение':'Автоосмотр · 360°',()=>{spinning=!spinning}],
      ['Перемещение · '+moveModes[movement],changeMovement],
      ['Поставить стенд перед собой',requestCenter],
      ['Исходное положение',()=>{callbacks.reset();resetView()}],
      ['Выйти из VR',()=>session?.end().catch(()=>{})]
    ];
    const step=64;
    buttons=actions.map(([label,run,repeat],i)=>{
      const y=160+i*step;
      ctx.fillStyle=i===hover?'#b6d876':i===0?'#d4f778':'#d8e2d2';ctx.fillRect(28,y,624,55);
      ctx.fillStyle='#223021';ctx.font='bold 27px sans-serif';ctx.fillText(label,44,y+36,592);
      return {x:28,y,w:624,h:55,run,repeat};
    });
    ctx.fillStyle='#344632';ctx.font='24px sans-serif';
    ctx.fillText('Курок — кнопка; удержание + / − — движение.',33,970,615);
    ctx.fillText(movement?'Правый стик — ход; левый — осмотр. Один стик — ход.':'Стик — поворот/масштаб. Боковая — ручной поворот.',33,1006,615);
    texture.needsUpdate=true;
  }
  function panelHit(controller){
    if(!controller.visible)return undefined;
    controller.getWorldPosition(origin);controller.getWorldDirection(pointer).negate();
    ray.set(origin,pointer);
    return ray.intersectObject(panel,false)[0];
  }
  function buttonAt(hit){
    if(!hit)return -1;
    const x=hit.uv.x*board.width,y=(1-hit.uv.y)*board.height;
    return buttons.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  }
  const handPosition=new T.Vector3();
  function handX(controller){return room.worldToLocal(controller.getWorldPosition(handPosition)).x}
  for(let i=0;i<2;i++){
    const controller=renderer.xr.getController(i);scene.add(controller);controllers.push(controller);
    const beam=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0xd4f778,transparent:true,opacity:.75}));
    beam.name='pointer';controller.add(beam);
    const cursor=new T.Mesh(cursorGeometry,cursorMaterial);cursor.name='cursor';cursor.visible=false;controller.add(cursor);
    let consumed=false;
    controller.addEventListener('selectstart',()=>{
      consumed=false;if(!session||suspended||trackingLost||drag||held)return;
      const id=buttonAt(panelHit(controller)),button=buttons[id];
      if(button?.repeat){consumed=true;held={controller,id,repeat:button.repeat,next:performance.now()+340};button.run();paint()}
    });
    controller.addEventListener('select',()=>{
      if(consumed){consumed=false;return}
      if(!session||suspended||trackingLost||drag||held)return;
      const button=buttons[buttonAt(panelHit(controller))];
      if(button){button.run();if(session)paint()}
    });
    controller.addEventListener('selectend',()=>{if(held?.controller===controller)held=null});
    controller.addEventListener('squeezestart',()=>{
      if(session&&!suspended&&!trackingLost&&!drag){held=null;spinning=false;drag={controller,start:handX(controller),angle:holder.rotation.y};paint()}
    });
    const release=()=>{if(drag?.controller===controller)drag=null};
    controller.addEventListener('squeezeend',release);
    controller.addEventListener('disconnected',()=>{release();if(held?.controller===controller)held=null;consumed=false;stickReady=false;walkArmed=false;walkSource=null;cursor.visible=false});
  }
  function clearExhibit(){
    if(!exhibit)return;
    holder.remove(exhibit.root);exhibit.dispose();exhibit=null;
  }
  function showModel(){
    clearExhibit();drag=null;held=null;
    const s=callbacks.get();exhibit=createExhibit(s.root);exhibit.root.position.y=-s.ground;
    holder.add(exhibit.root);resetView();paint();
  }
  return {
    get active(){return !!session},
    modelChanged(){if(session)showModel()},
    poseChanged(){if(session){exhibit?.sync();paint()}},
    async start(nextSession){
      if(session)throw new Error('VR session already active');
      session=nextSession;recenter=true;suspended=false;trackingLost=false;lastTime=null;stickReady=false;walkArmed=false;walkSource=null;
      const finish=()=>{
        if(session!==nextSession)return;
        session=null;suspended=false;trackingLost=false;cancelInput();renderer.setAnimationLoop(null);clearExhibit();callbacks.ended();
      };
      nextSession.addEventListener('end',finish,{once:true});
      nextSession.addEventListener('visibilitychange',()=>{
        if(session!==nextSession)return;
        suspended=nextSession.visibilityState!=='visible';if(suspended)cancelInput();
      });
      let space='local-floor';
      try{await nextSession.requestReferenceSpace(space)}catch{space='local'}
      if(session!==nextSession)return;
      try{
        renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType(space);
        renderer.xr.setFramebufferScaleFactor?.(.9);
        showModel();await renderer.xr.setSession(nextSession);
      }catch(error){finish();throw error}
      if(session!==nextSession)return;
      const forward=new T.Vector3(),orientation=new T.Quaternion();
      renderer.setAnimationLoop((time,frame)=>{
        if(session!==nextSession||suspended)return;
        const reference=frame&&renderer.xr.getReferenceSpace();
        const pose=reference&&frame.getViewerPose(reference);
        if(frame&&!pose){if(!trackingLost){trackingLost=true;cancelInput()}return}
        if(trackingLost&&pose){trackingLost=false;recenter=true;lastTime=null}
        const dt=lastTime===null?0:Math.min(.05,Math.max(0,(time-lastTime)/1000));lastTime=time;
        if(recenter&&pose){
            const p=pose.transform.position,q=pose.transform.orientation;
            forward.set(0,0,-1).applyQuaternion(orientation.set(q.x,q.y,q.z,q.w));
            room.rotation.y=Math.atan2(-forward.x,-forward.z);
            room.position.set(p.x,p.y-1.55,p.z);roomHome.copy(room.position);panel.position.copy(panelHome);
            walkArmed=false;stickReady=false;room.updateMatrixWorld(true);recenter=false;
        }
        if(drag&&!drag.controller.visible)drag=null;
        if(drag)holder.rotation.y=drag.angle+(handX(drag.controller)-drag.start)*3.2;
        const sources=Array.from(nextSession.inputSources??[]).filter(s=>s.gamepad?.mapping==='xr-standard'&&s.gamepad.axes?.length>=2);
        const left=sources.find(s=>s.handedness==='left'),right=sources.find(s=>s.handedness==='right');
        const walker=movement?(right??sources[0]):null;
        const source=(left!==walker?left:null)??sources.find(s=>s!==walker);
        if(walkSource!==walker){walkSource=walker;walkArmed=false}
        const wa=walker?.gamepad.axes??[],wx=wa.at(-2)??0,wy=wa.at(-1)??0;
        if(!walker||!pose||drag||held)walkArmed=false;
        else if(Math.hypot(wx,wy)<.22)walkArmed=true;
        if(walker&&pose&&walkArmed&&!drag&&!held){
          const mag=Math.hypot(wx,wy);
          if(movement===1&&mag>.7){moveViewer(wx/mag,wy/mag,.5,pose);walkArmed=false}
          else if(movement>1&&mag>.28){
            const strength=T.MathUtils.clamp((mag-.28)/.72,0,1);
            moveViewer(wx/mag,wy/mag,dt*(movement===2?.4:.8)*strength,pose);
          }
        }
        const axes=source?.gamepad.axes??[],x=axes.at(-2)??0,y=axes.at(-1)??0;
        if(!source)stickReady=false;
        else if(Math.abs(x)<.22&&Math.abs(y)<.22)stickReady=true;
        if(stickReady&&!drag){
          if(Math.abs(x)>.28){if(spinning){spinning=false;paint()}holder.rotation.y+=x*dt*1.5}
          if(Math.abs(y)>.7){setScale(T.MathUtils.clamp(scale+(y<0?1:-1),0,scales.length-1));stickReady=false;paint()}
        }
        if(spinning&&!drag)holder.rotation.y+=dt*.45;
        if(held){
          const b=buttons[held.id];
          if(!held.controller.visible||buttonAt(panelHit(held.controller))!==held.id||b?.repeat!==held.repeat)held=null;
          else if(performance.now()>=held.next){held.next=performance.now()+140;b.run();paint()}
        }
        let over=-1;
        for(const c of controllers){
          const cursor=c.getObjectByName('cursor');
          if(!c.visible){cursor.visible=false;continue}
          const hit=panelHit(c),id=buttonAt(hit),beam=c.getObjectByName('pointer');
          beam.scale.z=hit?.distance??1.5;
          beam.material.color.setHex(id>=0?0xffffff:0xd4f778);
          cursor.visible=!!hit;cursor.position.z=-beam.scale.z;
          if(id>=0)over=id;
        }
        if(over!==hover){hover=over;paint()}
        renderer.render(scene,camera);
      });
    }
  };
}
