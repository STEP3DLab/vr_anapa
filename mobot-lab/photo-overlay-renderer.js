import * as T from './engine/three.module.min.js';
import {machines} from './catalog.js';
import {registrations} from './registrations.js';
import {photoProjections,createPhotoCamera} from './photo-projection.js';
import {makeRasterRenderer} from './engine/orthographic-raster.js';

// Render the accepted model in the existing archival registration. The camera
// and drawing buffer keep the full source frame: CSS may scale/crop the photo
// and this canvas together, but resizing never fits the geometry afresh.
export function createPhotoOverlayRenderer(surface,key,{onState}={}) {
  const projection=photoProjections[key],registration=registrations[key];
  const size=projection?.sourceSize,definition=machines[projection?.year];
  if(!surface?.append||!definition||!registration||!Array.isArray(size)||size.length!==2||
    !size.every(value=>Number.isFinite(value)&&value>0))throw new RangeError('Unsupported archival projection');
  const camera=createPhotoCamera(key);
  if(!camera?.isOrthographicCamera)throw new RangeError('Archival camera is unavailable');

  let canvas=null,gl=null,raster=null,model=null,frame=0,disposed=false,lost=false;
  let mode='cpu';
  const geometries=new Set(),materials=new Set(),textures=new Set(),instances=new Set();
  const scene=new T.Scene();
  const announce=status=>{if(!disposed&&typeof onState==='function')onState({status,mode});};
  function contextLost(event) {
    if(disposed)return;
    event.preventDefault();lost=true;cancelAnimationFrame(frame);frame=0;announce('lost');
  }
  function contextRestored() {
    if(disposed)return;
    lost=false;draw();
  }
  function draw() {
    if(disposed||lost||frame||!model)return;
    frame=requestAnimationFrame(()=>{
      frame=0;if(disposed||lost||!model)return;
      try {
        if(gl)gl.render(scene,camera);
        else raster.render(model.root,camera);
      } catch {
        lost=true;announce('lost');return;
      }
      announce('ready');
    });
  }
  function dispose() {
    if(disposed)return;disposed=true;
    cancelAnimationFrame(frame);frame=0;
    canvas?.removeEventListener('webglcontextlost',contextLost);
    canvas?.removeEventListener('webglcontextrestored',contextRestored);
    // Both accepted factories allocate their resources inside each invocation.
    // None of these meshes, buffers, materials or textures belongs to the main
    // exhibit. Include hidden alternative tools and deduplicate shared parts.
    for(const instance of instances)instance.dispose();
    for(const geometry of geometries)geometry.dispose();
    for(const material of materials)material.dispose();
    for(const texture of textures)texture.dispose();
    gl?.dispose();gl?.forceContextLoss();canvas?.remove();
    scene.clear();model=null;raster=null;gl=null;
  }
  try {
    model=definition.create(T);
    model.mechanisms?.setWorkTool?.(registration.tool);
    definition.pose(model,{...registration.pose});
    model.root.updateMatrixWorld(true);
    const cyan=new T.MeshStandardMaterial({color:0x69d9f2,metalness:.04,roughness:.62,side:T.DoubleSide});
    materials.add(cyan);
    model.root.traverse(node=>{
      if(node.geometry)geometries.add(node.geometry);
      if(node.isInstancedMesh)instances.add(node);
      for(const material of (Array.isArray(node.material)?node.material:[node.material]).filter(Boolean)) {
        materials.add(material);
        for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
      }
      if(node.isMesh)node.material=cyan;
    });
    scene.add(model.root);

    canvas=document.createElement('canvas');
    const graphics={alpha:true,antialias:true,depth:true,powerPreference:'high-performance'};
    try {
      const context=canvas.getContext('webgl2',graphics);
      if(context)gl=new T.WebGLRenderer({canvas,context,...graphics});
    } catch { /* A separate canvas is required when falling back to 2D. */ }
    if(!gl){canvas=document.createElement('canvas');raster=makeRasterRenderer(canvas)}
    mode=gl?'gpu':'cpu';
    const limit=gl?[1280,1000]:[880,720];
    const scale=Math.min(1,limit[0]/size[0],limit[1]/size[1]);
    const width=Math.max(1,Math.round(size[0]*scale)),height=Math.max(1,Math.round(size[1]*scale));
    if(gl) {
      gl.setPixelRatio(1);gl.setSize(width,height,false);gl.setClearColor(0x000000,0);
      gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;
      scene.add(new T.HemisphereLight(0xf4ffff,0x6c8288,2.6));
      for(const [power,x,y,z] of [[3,2,6,4],[2.1,-4,4,-3]]) {
        const light=new T.DirectionalLight(0xffffff,power);light.position.set(x,y,z);scene.add(light);
      }
      canvas.addEventListener('webglcontextlost',contextLost);
      canvas.addEventListener('webglcontextrestored',contextRestored);
    } else raster.resize(width,height);
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Проекция трёхмерной модели на архивный кадр');
    canvas.style.cssText='display:block;width:100%;height:100%;';
    surface.classList.toggle('software',mode==='cpu');surface.append(canvas);
    draw();
    return {mode,draw,dispose};
  } catch(error) {dispose();throw error;}
}
