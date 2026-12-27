// Keep the research catalogue immutable. Its measurements, registrations and
// scores describe only the historical assemblies listed in variants.js.
import {variants as history,modelDefinition as researchDefinition} from './variants.js';
import {modelPoster as historicalPoster} from './catalog.js';
import {makeMobotV30} from './first30.js';
import {createV43} from './second43.js';
import {archive} from './model.js';
import {bucketGroundLimit} from './models/bucket-ground.js';
import {currentVersion} from './scene-link.js';

import {refine86} from './first31.js';
import {refine87} from './second44.js';

const releases={
  1986:{label:'v31 · камера и подвес',create:T=>refine86(T,makeMobotV30(T)),
    description:'По архивным снимкам уточнены открытая вилка камеры, обойма, проводка стойки и кромка кожуха. Поворот камеры и грейфера можно проверить в режиме «Фото и 3D» на вкладке «Модель».'},
  1987:{label:'v44 · оголовок и схват',create:T=>winterMachine(T,true),
    description:'Оценочный масштаб по карточке P015. Габариты зависят от положения рабочего оборудования. Уточнены диски катков, проводка над рамой и на оголовке, отделка створок и знак на борту зимней машины. Окраска и скрытые узлы реконструированы приблизительно.'}
};
const prior=year=>year===1986?'v30':'v43';
const past={
  1986:{label:'v30 · рама, стрела и грейфер',create:makeMobotV30,
    description:'Детали рамы, стрелы и грейфера уточнены по архивным снимкам. Подъём стрелы от 0 до 32° показан по учебной схеме.'},
  1987:{label:'v43 · зимняя машина',create:T=>winterMachine(T,false),
    description:'Зимнее исполнение с прямоугольной фарой. Уточнены камеры, ковш и ходовая. Положение скрытых шарниров приблизительно.'}
};
export const variants=Object.fromEntries([1986,1987].map(year=>{
  const id=currentVersion(year);
  return [year,[{id,code:id,...releases[year]},{id:prior(year),code:prior(year),...past[year]},...history[year]]];
}));
export const getVariant=(year,id)=>variants[year].find(item=>item.id===id)||history[year][0];
export const modelPoster=(year,code)=>[currentVersion(year),prior(year)].includes(code)
  ?{code,src:'./media/posters/'+year+'-'+code+'.webp'}:historicalPoster(year,code);

// On the winter machine the lift rotates about the pin in the side plate.
// Offset the standard profile by the moving lift origin from model.adjust.
// The manual guard samples each half-degree and stops at the first contact.
function winterMachine(T,latest=false){
  const model=latest?refine87(T,createV43(T)):createV43(T),k=model.mechanisms,setTool=k.setWorkTool;
  const profiles=new Map();
  k.setWorkTool=tool=>{
    const active=setTool(tool);
    if(!profiles.has(active)){
      const ground=bucketGroundLimit(T,k),startY=k.bucketLift.position.y;
      profiles.set(active,{
        clearance(bucket,tip){
          const a=T.MathUtils.degToRad(-bucket);
          const liftY=.38+.356*Math.sin(a)+.31*Math.cos(a);
          return ground.clearance(bucket,tip)+liftY-startY;
        },
        limit:(_pose,_key,target)=>target
      });
    }
    k.bucketGround=profiles.get(active);
    return active;
  };
  k.setWorkTool('gripper');
  return model;
}

export function modelDefinition(year,id=currentVersion(year)){
  if(id!==currentVersion(year)&&id!==prior(year))return researchDefinition(year,id);
  const revision=getVariant(year,id);
  const def={...researchDefinition(year,year===1986?'boom-demo':'archive-audit'),
    code:id,revision,create:revision.create};
  if(year===1986)return id==='v31'?{...def,initial:{...def.initial,yaw:40,grab:3,tip:-4.7}}:def;
  const initial={...archive.hero,yaw:((archive.hero.yaw+540)%360)-180};
  // The exhibited winter machine rests with the lip just above the surface.
  if(id==='v44')Object.assign(initial,{yaw:-177,arm:2.45,wrist:103.5,bucket:-5.5,tip:18,roll:-22});
  // Preserve the winter starting pose when a scene is copied or reopened.
  // Its closed jaws travel slightly further than those of the workshop model.
  const joints=def.joints.map(([key,title,min,max])=>[key,title,
    key==='claw'?-6:min,key==='bucket'?27:max]);
  return {...def,initial,joints,pose:(m,p)=>m.adjust('hero',{...m.pose,...initial,...p})};
}
