import {makeMobotV34Lab} from './mobot-engineering-v34-jaw-break.js';

export function makeMobotV35(T,{snow=false}={}){
  const model=makeMobotV34Lab(T,{snow}),turret=model.parts.turret,k=model.mechanisms;
  const skins=[],heads=[];
  const capShape=[[0,0],[.009,0],[.009,.003],[.007,.007],[.004,.009],[0,.009]].map(([x,y])=>new T.Vector2(x,y));
  const capGeometry=new T.LatheGeometry(capShape,20);
  for(const web of turret.children.filter(p=>p.name==='Трапециевидная щека стойки со сквозным окном')){
    const old=web.geometry,outline=old.parameters.shapes.clone();
    // The lower edge of the forward post is visible on both sides of the turned support.
    // Retain the upper corners and sill height, which are partly masked by the moving equipment.
    const hole=new T.Path();
    hole.moveTo(-.093,.924);hole.quadraticCurveTo(-.105,.924,-.105,.936);
    hole.lineTo(-.099,1.115);hole.lineTo(.117,1.112);hole.lineTo(.138,.924);hole.closePath();
    outline.holes=[hole];
    skins.push({web,stand:old,field:new T.ExtrudeGeometry(outline,old.parameters.options)});
    const side=Math.sign(web.position.z),foot=turret.children.find(p=>p.name==='Отбортованная пята открытой стойки'&&Math.sign(p.position.z)===side);
    for(const x of [-.092,-.008,.080,.164]){
      const cap=new T.Mesh(capGeometry,foot.material);
      cap.name='Видимая головка на полке открытой стойки';cap.userData={...foot.userData};
      cap.position.set(x,foot.position.y+foot.geometry.parameters.height/2,foot.position.z+side*.019);
      turret.add(cap);model.meshes.push(cap);heads.push(cap);
    }
  }
  const setTool=k.setWorkTool,profile=k.sourceProfile;
  k.setWorkTool=tool=>{
    const active=setTool(tool),field=active==='gripper';
    for(const {web,stand,field:shape} of skins)web.geometry=field?shape:stand;
    for(const head of heads)head.visible=field;
    return active;
  };
  k.setWorkTool('gripper');k.sourceProfile=()=>({...profile(),version:snow?'v35-snow':'v35-lab'});
  model.meshCount=model.meshes.length;
  model.root.name='Мобот-Ч-ХВ-2 / '+(snow?'v35-snow':'v35-lab');
  Object.assign(model.root.userData,{version:snow?'1987-v35-snow':'1987-v35-frame',geometryFrom:snow?'v34-snow':'v34-lab',
    evidence:'SKTB photos 2 and 4, opposite exposed feet of the turned support. Four visible heads and the lower forward corner of the window.'});
  model.root.updateMatrixWorld(true);return model;
}
