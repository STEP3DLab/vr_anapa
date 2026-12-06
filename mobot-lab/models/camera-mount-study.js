// Exterior-only comparison. The UN-16 is an analogue, not an identified
// installation. Coordinates fit the existing digital model, not a real mount.
// Both originals show this outboard side: the scoop (+X) appears at right.
export const mountSlot=()=>0;
export const mountVersion=year=>year===1986?'v29a-ktp63-mount':'v41-ktp63-mount2';

export function refineVisibleMount(T,model,station,year){
  const list=model.objects??model.meshes;
  const assembly=new T.Group();
  assembly.name='Опора камеры · визуальная реконструкция';
  assembly.userData={installationVerified:false,visibleSideOnly:true};
  station.add(assembly);
  const light=new T.MeshStandardMaterial({color:0xabaea6,roughness:.76});
  const dark=new T.MeshStandardMaterial({color:0x343735,roughness:.75});
  const fastener=new T.MeshStandardMaterial({color:0x9b9d97,roughness:.65});
  function add(parent,name,geometry,material,x,y,z) {
    const m=new T.Mesh(geometry,material);
    m.name=name;m.position.set(x,y,z);
    m.userData={mountStudy:true,...(year===1987?{part:'cameras'}:{})};
    parent.add(m);list.push(m);return m;
  }
  function plate(parent,name,path,material,z,thickness){
    return add(parent,name,new T.ExtrudeGeometry(path,{depth:thickness,bevelEnabled:false,curveSegments:16}),material,0,0,z-thickness/2);
  }
  function disc(parent,name,r,depth,mat,x,y,z){
    const m=add(parent,name,new T.CylinderGeometry(r,r,depth,32),mat,x,y,z);
    m.rotation.x=Math.PI/2;
    return m;
  }
  function head(parent,x,y,z,r,side) {
    disc(parent,'Тёмная крышка оси опоры',r,r*.33,dark,x,y,z);
    for(const dy of [-r*.77,r*.77]) {
      disc(parent,'Видимый винт крышки',r*.09,r*.07,fastener,x,y+dy,z+side*r*.174);
    }
  }
  if(year===1986){
    const cheek=station.getObjectByName('Наружная щека опоры, контур по рис. 3');
    const old=station.children.find(p=>p.name==='Круглая крышка оси корпуса камеры'&&p.position.z>0);
    if(!cheek||!old)throw new Error('Отсутствует исходная опора 1986');
    const {x,y,z}=old.position;
    station.remove(old);const i=list.indexOf(old);if(i!==-1)list.splice(i,1);
    // M02: around the cap the pale vertical ridge extends down into a
    // short return. Preserve the existing traced C-profile and flat shelf.
    const seam=new T.Shape();
    seam.moveTo(x+.031,y+.047);seam.lineTo(x+.055,y+.042);
    seam.lineTo(x+.098,y-.072);seam.quadraticCurveTo(x+.109,y-.098,x+.127,y-.100);
    seam.lineTo(x+.118,y-.112);seam.quadraticCurveTo(x+.094,y-.107,x+.085,y-.082);
    seam.lineTo(x+.031,y+.047);
    plate(assembly,'Светлый уступ видимой щеки',seam,light,.166,.014);
    head(assembly,x,y,z-.002,.051,1);
  }else{
    // SKTB2: the visible outboard cheek is taller than its round cap.
    // The lower base sits on a sloped adapter (unlike the flat 1986 shelf).
    // Keep the documented digital object positions and the existing beam
    // connecting to the fixture; do not infer the far-side camera bracket.
    const stand=new T.Group();
    stand.rotation.z=-station.rotation.z;
    assembly.add(stand);
    const cheek=new T.Shape();
    cheek.moveTo(-.071,-.010);cheek.quadraticCurveTo(-.064,.035,-.026,.039);
    cheek.lineTo(.039,.037);cheek.lineTo(.052,-.093);
    cheek.quadraticCurveTo(.054,-.118,.038,-.126);
    cheek.lineTo(-.050,-.126);cheek.quadraticCurveTo(-.073,-.110,-.073,-.086);
    cheek.closePath();
    plate(stand,'Профиль наружной щеки · фото СКТБ',cheek,light,.097,.022);
    head(stand,-.017,.001,.115,.037,1);
    add(stand,'Тёмный стакан опоры',new T.CylinderGeometry(.056,.060,.039,32),dark,-.007,-.141,.038);
    add(stand,'Полка переходной рамы',new T.BoxGeometry(.150,.019,.152),dark,-.006,-.160,.026);
    const shape=new T.Shape();
    shape.moveTo(-.078,-.165);shape.lineTo(.067,-.165);shape.lineTo(.091,-.232);
    shape.lineTo(-.099,-.232);shape.closePath();
    const hole=new T.Path();
    hole.moveTo(-.045,-.182);hole.lineTo(-.058,-.220);hole.lineTo(.056,-.220);
    hole.lineTo(.040,-.182);hole.closePath();shape.holes.push(hole);
    plate(stand,'Трапециевидная переходная рама с окном',shape,light,.055,.022);
    // The skirt joins the photographed outer side to the existing support,
    // without changing the coordinates of the original beam or optics.
    add(stand,'Опорная пятка наружной щеки',new T.BoxGeometry(.085,.020,.093),light,-.007,-.123,.067);
  }
  return assembly;
}

// Projection measurements, not physical calibration of the original mount.
// Positive rotation here pitches the camera's optical side (-X) down.
export const photoPitch1987Degrees=28;
export function photographCameraPose1987(T,station,housing) {
  const cable=station.getObjectByName('Петля за хомутом корпуса');
  // The exterior cap on the stationary stand defines the display pivot.
  const axis=new T.Vector3(-.017,.001,0).applyAxisAngle(new T.Vector3(0,0,1),-station.rotation.z);
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),
    T.MathUtils.degToRad(photoPitch1987Degrees)-station.rotation.z);
  const parts=[housing,...(cable?[cable]:[])].map(node=>({node,p:node.position.clone(),q:node.quaternion.clone()}));
  return enabled=>{
    for(const {node,p,q} of parts){
      node.position.copy(p);node.quaternion.copy(q);
      if(enabled){node.position.sub(axis).applyQuaternion(turn).add(axis);node.quaternion.premultiply(turn);}
    }
    station.updateWorldMatrix(true,true);
  };
}
