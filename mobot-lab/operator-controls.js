// Model coordinates are taken from the laboratory. Speeds and travel limits belong to the simulator.
import {modelDefinition} from './variants.js';

const jointLists={
  1986:[['grab','Грейфер',0,32,1],['loader','Подъём ковша',0,16,1],['tip','Наклон ковша',-5,25,1],['yaw','Поворот стойки',-180,180,1]],
  1987:[['claw','Схват',0,24,1],['bucket','Подъём ковша',4,22,1],['tip','Наклон ковша',-8,12,1],['yaw','Поворот опоры',-180,180,1],['arm','Подъём стрелы',-12,12,-1],['wrist','Наклон головки',70,100,1]]
};
export const keyCommands={
  KeyW:'forward',ArrowUp:'forward',KeyS:'reverse',ArrowDown:'reverse',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyQ:'less',KeyE:'more',BracketLeft:'previous',BracketRight:'next',
  Space:'stop',Escape:'stop'
};
const holds=new Set(['forward','reverse','left','right','less','more']);
export const travelLimit=7;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createOperatorState(year=1986) {
  const inputs=new Map(),saved=new Map();
  const state={};
  function selectYear(value) {
    if(!jointLists[value])throw new RangeError('Неизвестная машина');
    inputs.clear();
    if(state.year)saved.set(state.year,{pose:{...state.pose},x:state.x,z:state.z,heading:state.heading,distance:state.distance,jointIndex:state.jointIndex});
    const definition=modelDefinition(value,'support-frames');
    Object.assign(state,{year:value,definition,joints:jointLists[value],x:0,z:0,heading:0,distance:0,jointIndex:0,
      pose:{...definition.initial},limit:''},saved.get(value));
  }
  function chooseJoint(index) {
    const n=state.joints.length;
    state.jointIndex=((index%n)+n)%n;
    for(const [key,command] of inputs)if(command==='more'||command==='less')inputs.delete(key);
    state.limit='';
  }
  function reset() {
    inputs.clear();
    Object.assign(state,{pose:{...state.definition.initial},x:0,z:0,heading:0,distance:0,jointIndex:0,limit:''});
  }
  function press(source,id) {
    if(holds.has(id)){inputs.set(source,id);return}
    if(id==='stop'){inputs.clear();state.limit='Стоп'}
    else if(id==='previous'||id==='next')chooseJoint(state.jointIndex+(id==='next'?1:-1));
    else if(id==='reset')reset();
  }
  function advance(seconds,allowPose=()=>true,allowTravel=()=>true) {
    const dt=clamp(Number.isFinite(seconds)?seconds:0,0,.12);
    if(!dt||!inputs.size)return false;
    const active=new Set(inputs.values());
    const axis=(positive,negative)=>Number(active.has(positive))-Number(active.has(negative));
    const turn=axis('left','right'),drive=axis('forward','reverse'),action=axis('more','less');
    const oldLimit=state.limit;
    let changed=false;
    state.limit='';
    if(turn){
      const proposed=state.heading+turn*dt*1.05;
      if(allowTravel(state.x,state.z,proposed)){state.heading=proposed;changed=true}
      else state.limit='Препятствие';
    }
    if(drive||turn){
      const step=drive*dt*1.15;
      let x=clamp(state.x-step*Math.sin(state.heading),-travelLimit,travelLimit);
      let z=clamp(state.z-step*Math.cos(state.heading),-travelLimit,travelLimit);
      if(!allowTravel(x,z,state.heading)){x=state.x;z=state.z;state.limit='Препятствие'}
      const moved=Math.hypot(x-state.x,z-state.z);
      if(!state.limit&&drive&&moved<Math.abs(step)*.1)state.limit='Край площадки';
      if(moved>0||turn){
        const phase=state.pose.track+(moved*drive+turn*dt*.5)*43;
        state.pose.track=((phase%100)+100)%100;
        state.x=x;state.z=z;state.distance+=drive*moved;changed=true;
      }
    }
    if(action){
      const [key,,low,high,sign]=state.joints[state.jointIndex];
      const next=clamp(state.pose[key]+action*sign*dt*(key==='yaw'?38:13),low,high);
      if(next===state.pose[key])state.limit='Предел хода';
      else {
        const pose={...state.pose,[key]:next};
        if(allowPose(pose,state.pose)){state.pose=pose;changed=true}
        else state.limit='Граница рабочей позы';
      }
    }
    return changed||oldLimit!==state.limit;
  }
  selectYear(year);
  return {state,selectYear,chooseJoint,press,advance,release:source=>inputs.delete(source),
    stop:()=>inputs.clear(),active:id=>[...inputs.values()].includes(id)};
}
