// Visual-only reading of the exposed near cheek in SKTB photo 2 (dispatch).
// This is not a claim that the marks are holes or fasteners, and is not mirrored.
export const scoopPhoto='СКТБ № 2 · перед отправкой';
export const cheekTrace=Object.freeze({
  frameSize:[2786,2106],
  landmarks:[[2081.1,1309.42],[2356.96,1273.2],[2582.62,1406.93],[2248.3,1574.09]],
  // Unitless decal positions from the four-corner mapping onto the existing model.
  dots:[[-.2146,.1561],[-.2514,.1625],[-.0981,.0603],[-.1144,-.0112],
    [-.2511,-.0083],[-.2881,-.0042],[-.3023,.0001],[-.3382,.0063]],
  upper:[[.0226,.1864],[-.0557,.1778],[-.1327,.1587],[-.2121,.146],[-.2576,.1205],[-.3121,.062],[-.366,.001]],
  lower:[[-.3089,-.0606],[-.2364,-.0657],[-.1592,-.0762],[-.0868,-.0797],[-.0496,-.0786]]
});

export function createScoopFaceStudy(T,model){
  const shell=model.mechanisms.scoopShell;
  const cheek=shell.children.find(o=>o.geometry?.type==='ExtrudeGeometry' && o.position.z<-.76&&!o.name);
  if(!cheek)throw Error('Не найдена видимая сторона ковша');
  const coating=cheek.material.clone();coating.color.setHex(0xc1c3b5);
  coating.roughness=.85;coating.metalness=.18;
  const original=cheek.material;
  const layer=new T.Group();layer.name='Наблюдения на ближней щеке ковша · СКТБ № 2';
  layer.userData={historicalGeometryVerified:false,source:scoopPhoto,nearSideOnly:true,exhibitOnly:true};
  shell.add(layer);shell.updateWorldMatrix(true,true);
  const ray=new T.Raycaster();
  function surface([x,y]){
    const a=shell.localToWorld(new T.Vector3(x,y,-2));
    const b=shell.localToWorld(new T.Vector3(x,y,0));
    ray.set(a,b.sub(a).normalize());
    const hit=ray.intersectObject(cheek,false)[0];if(!hit)return null;
    const at=shell.worldToLocal(hit.point.clone());at.z-=.0022;return at;
  }
  const mark=new T.MeshStandardMaterial({color:0x66675d,roughness:.93,side:T.DoubleSide});
  const line=new T.MeshStandardMaterial({color:0x9b9f90,roughness:.92,side:T.DoubleSide});
  for(const [i,spot] of cheekTrace.dots.entries()){
    const p=surface(spot);
    if(!p)continue;
    const m=new T.Mesh(new T.CircleGeometry(i===0||i===1?.0058:.0042,16),mark);m.position.copy(p);
    m.name='Тёмная отметка на видимой щеке · '+(i+1);layer.add(m);
  }
  for(const points of [cheekTrace.upper,cheekTrace.lower]){
    const coords=points.map(surface);
    for(let i=1;i<coords.length;i++){
      const a=coords[i-1],b=coords[i];
      if(!a||!b)continue;
      const d=b.clone().sub(a),perp=new T.Vector3(-d.y,d.x,0).normalize().multiplyScalar(.0014);
      const vertices=[a.clone().sub(perp),b.clone().sub(perp),b.clone().add(perp),a.clone().add(perp)];
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices.flatMap(v=>v.toArray()),3));
      g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
      const m=new T.Mesh(g,line);m.name='Видимая линия на поверхности щеки';layer.add(m);
    }
  }
  function set(enabled){layer.visible=!!enabled;cheek.material=enabled?coating:original;}
  set(false);
  return {layer,cheek,set};
}
