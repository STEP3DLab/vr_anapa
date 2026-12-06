// Exterior display based on public archive photos, not factory photometry.
const kits=new WeakMap();
export function headlightConfig(year,revision=''){
  return year===1986?'1986-pair':revision.includes('snow')?'1987-snow':'1987-dispatch';
}

export function installExhibitHeadlights(T,model,year,revision=''){
  if(kits.has(model.root))return kits.get(model.root);
  const lamps=[],profile=headlightConfig(year,revision);
  const black=new T.MeshStandardMaterial({color:0x252b27,metalness:.56,roughness:.36});
  const metal=new T.MeshStandardMaterial({color:0x858b7d,metalness:.58,roughness:.46});
  const glass=new T.MeshStandardMaterial({color:0x999a84,metalness:.17,roughness:.28,emissive:0xffdf9b,emissiveIntensity:0});
  const flutes=new T.MeshStandardMaterial({color:0xc9c7b0,roughness:.3,metalness:.21});
  function add(parent,name,geometry,material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function disc(parent,name,r,thickness,material,z){
    const m=add(parent,name,new T.CylinderGeometry(r,r,thickness,32),material,0,0,z);
    m.rotation.x=Math.PI/2;return m;
  }
  function assembly(parent,p,direction,r,housing){
    const node=new T.Group();
    node.name='Внешний свет · '+profile;node.userData={exhibitLighting:true,archiveGeometryUnchanged:year===1986};
    parent.add(node);node.position.copy(p);
    node.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),direction.normalize());
    const front=new T.Object3D();front.position.z=.005;node.add(front);
    let lens;
    if(housing==='round'){
      const points=[[0,-r*.9],[r*.44,-r*.78],[r*.8,-r*.53],[r*.98,-r*.26],[r,-.012],[r*.94,0]];
      const back=add(node,'Обтекаемый тёмный корпус фары',new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),40),black);
      back.rotation.x=Math.PI/2;
      disc(node,'Обод фары',r,.018,metal,-.007);
      lens=disc(node,'Рифлёное стекло фары',r*.88,.011,glass,.002);
    }else if(housing==='square'){
      add(node,'Прямоугольный корпус фонаря',new T.BoxGeometry(r*1.92,r*1.58,r*.85),black,0,0,-r*.46);
      add(node,'Рамка фонаря',new T.BoxGeometry(r*1.82,r*1.5,.018),metal,0,0,-.009);
      lens=add(node,'Стекло прямоугольного фонаря',new T.BoxGeometry(r*1.64,r*1.30,.010),glass);
    }else{
      // Original disc and the documented centres stay in place. A thin
      // faceted glass cap distinguishes the lens from the surrounding metal.
      lens=disc(node,'Стекло поверх исходного светлого диска',r*.91,.008,glass,0);
    }
    for(let i=-3;i<=3;i++){
      const x=i*r*.21;
      add(node,'Вертикальная призма стекла',new T.BoxGeometry(.005,housing==='square'?1.15*r:1.64*Math.sqrt(r*r-x*x),.003),flutes,x,0,.007);
    }
    lamps.push({node,front,r,lens,direction:new T.Vector3(0,0,1)});
    return node;
  }
  if(year===1986){
    const existing=[];model.root.traverse(o=>{if(o.name==='Светлый круглый диск, назначение C')existing.push(o);});
    for(const disk of existing){
      const r=(disk.geometry.parameters.radiusTop??.071)*disk.scale.x;
      assembly(disk.parent,disk.position.clone().add(new T.Vector3(.008,0,0)),new T.Vector3(1,0,0),r,'cap');
      lamps.at(-1).direction.set(0,-.66,1);
    }
  }else{
    const frame=model.mechanisms.cameras.parent;
    for(const z of (profile.endsWith('snow')?[.24]:[-.24,.24])){
      const square=profile.endsWith('snow');
      const p=new T.Vector3(-.045,square?1.58:1.632,z);
      const node=assembly(frame,p,new T.Vector3(-1,-.82,z*.28),square?.088:.093,square?'square':'round');
      add(frame,'Кронштейн верхнего фонаря',new T.BoxGeometry(.085,.12,.075),black,p.x+.01,p.y-.09,p.z);
      node.userData.archivePhoto=square?'СКТБ № 4':'СКТБ № 2';
    }
  }
  function set(on){
    glass.emissiveIntensity=on?3:0;
    glass.color.setHex(on?0xffe1a2:0x999a84);
    flutes.color.setHex(on?0xffdfa0:0xc9c7b0);
  }
  const kit={lamps,profile,set};kits.set(model.root,kit);
  return kit;
}
export function exhibitHeadlights(root){return kits.get(root);}

// Match the digital ray to the lens in every pose. Effects stay outside the
// measured geometry, the export and collision checks.
export function createLightDisplay(T,scene,{pools=false,beam=false}={}){
  const group=new T.Group();scene.add(group);group.visible=false;
  const rays=[];
  let texture;
  if(pools && typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');
    if(ctx){
      const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
      for(const [stop,alpha] of [[0,.72],[.29,.64],[.62,.26],[1,0]])gradient.addColorStop(stop,'rgba(255,217,148,'+alpha+')');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
      texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    }
  }
  for(let i=0;i<2;i++){
    const light=new T.SpotLight(0xffdb9c,26,10,.30,.54,1.4);
    group.add(light,light.target);
    const disk=texture?new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
      map:texture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide
    })):null;
    if(disk){disk.rotation.order='YXZ';disk.rotation.x=-Math.PI/2;group.add(disk);}
    const shaft=beam?new T.Mesh(new T.CylinderGeometry(.013,.42,1,28,1,true),new T.MeshBasicMaterial({
      color:0xffdda4,transparent:true,opacity:.075,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
    })):null;
    if(shaft)group.add(shaft);
    rays.push({light,disk,shaft});
  }
  const q=new T.Quaternion(),axis=new T.Vector3(),p=new T.Vector3(),up=new T.Vector3(0,1,0),reverse=new T.Vector3();
  function update(entries,ground){
    for(const [i,{light,disk,shaft}] of rays.entries()){
      const src=entries?.[i];
      light.visible=!!src;if(disk)disk.visible=false;if(shaft)shaft.visible=false;
      if(!src)continue;
      src.front.getWorldPosition(light.position);
      axis.copy(src.direction).applyQuaternion(src.node.getWorldQuaternion(q)).normalize();
      light.target.position.copy(light.position).addScaledVector(axis,3);
      const distance=(ground-light.position.y)/axis.y;
      if(shaft&&distance>0){
        const count=Math.min(distance,3.2);
        shaft.position.copy(light.position).addScaledVector(axis,count/2);
        shaft.quaternion.setFromUnitVectors(up,reverse.copy(axis).negate());
        shaft.scale.set(count*.42,count,count*.42);shaft.visible=true;
      }
      if(disk&&distance>0&&distance<9){
        p.copy(light.position).addScaledVector(axis,distance);
        disk.position.set(p.x,ground+.014,p.z);
        disk.rotation.y=Math.atan2(axis.x,axis.z);
        disk.scale.set(.28+distance*.095,.58+distance*.135,1);
        disk.visible=true;
      }
    }
  }
  function set(on){group.visible=on;}
  function dispose(){
    scene.remove(group);
    texture?.dispose();
    for(const {disk,shaft} of rays)for(const mesh of [disk,shaft]){mesh?.geometry.dispose();mesh?.material.dispose();}
  }
  return {set,update,dispose,group,rays};
}
