// The two nominal travel speeds come from different historical sources.
import {modelDefinition} from './variants.js';
import {specifications} from './technical-specs.js';

const jointLists={
  1986:[['grab','Грейфер',0,32,1],['loader','Подъём ковша',0,16,1],['tip','Наклон ковша',-5,25,1],['yaw','Поворот стойки',-180,180,1],['boom','Подъём стрелы',0,32,1]],
  1987:[['claw','Схват',0,24,1],['bucket','Подъём ковша',4,22,1],['tip','Наклон ковша',-8,12,1],['yaw','Поворот опоры',-180,180,1],['arm','Подъём стрелы',-12,12,-1],['wrist','Наклон головки',70,100,1]]
};
export const keyCommands={
  KeyW:'forward',ArrowUp:'forward',KeyS:'reverse',ArrowDown:'reverse',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyQ:'less',KeyE:'more',BracketLeft:'previous',BracketRight:'next',
  Space:'stop',Escape:'stop'
};
const holds=new Set(['forward','reverse','left','right','less','more']);
// The shared floor is approximately scaled from the 1987 card's 2.2 m overall length
// and the 3.449 scene-unit longitudinal extent of v40 in its starting pose.
export const metresPerUnit=2.2/3.449;
export const travelLimit=9.4;
const trackGauge={1986:2*.592,1987:2*.630}; // distance between the two belt centrelines in each model
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const approach=(value,target,delta)=>value+clamp(target-value,-delta,delta);
const free=()=>true;

// Omitted definitions keep the historical test bench and archived pose studies reproducible.
export function createOperatorState(year=1986,modern=null,early=null) {
  const inputs=new Map(),saved=new Map(),state={};
  let port=0,starboard=0,blockedDrive=null,jogTarget=null;
  function halt(){
    inputs.clear();port=0;starboard=0;state.speed=0;blockedDrive=null;jogTarget=null;
  }
  function selectYear(value) {
    if(!jointLists[value])throw new RangeError('Неизвестная машина');
    halt();
    if(state.year)saved.set(state.year,{pose:{...state.pose},x:state.x,z:state.z,heading:state.heading,distance:state.distance,jointIndex:state.jointIndex,rate:state.rate});
    const definition=(value===1986?early:modern)??modelDefinition(value,value===1986?'boom-demo':'archive-audit');
    // The stand and the snow machine have different loader poses.
    const joints=value===1987&&modern?jointLists[value].map(j=>{
      const [key,title,low,high,sign]=j;
      if(key==='bucket')return [key,title,-8,27,sign];
      if(key==='claw')return [key,title,-6,high,sign];
      if(key==='yaw')return [key,title,-180,180,sign];
      return [key,title,low,high,sign];
    }):jointLists[value];
    Object.assign(state,{year:value,definition,joints,x:0,z:0,heading:0,distance:0,jointIndex:0,rate:1,
      pose:{...definition.initial},limit:''},saved.get(value));
  }
  function chooseJoint(index) {
    jogTarget=null;
    const n=state.joints.length;
    state.jointIndex=((index%n)+n)%n;
    for(const [key,input] of inputs)if(input.id==='more'||input.id==='less')inputs.delete(key);
    state.limit='';
  }
  function reset() {
    halt();
    Object.assign(state,{pose:{...state.definition.initial},x:0,z:0,heading:0,distance:0,jointIndex:0,limit:''});
  }
  function press(source,id,strength=1) {
    if(holds.has(id)){
      const input={id,strength:clamp(Number.isFinite(strength)?strength:0,0,1)};
      if(id==='less'||id==='more'){
        jogTarget=null;input.start=state.pose[state.joints[state.jointIndex][0]];
      }
      inputs.set(source,input);return;
    }
    if(id==='stop'){halt();state.limit='Стоп'}
    else if(id==='rate'){halt();state.rate=state.rate===1?4:1;state.limit=''}
    else if(id==='previous'||id==='next')chooseJoint(state.jointIndex+(id==='next'?1:-1));
    else if(id==='reset')reset();
  }
  function release(source,allowJog=true){
    const input=inputs.get(source);
    inputs.delete(source);
    if(!allowJog||input?.start===undefined||state.limit)return;
    if([...inputs.values()].some(other=>other.id==='less'||other.id==='more'))return;
    const [key,,low,high,sign]=state.joints[state.jointIndex],direction=(input.id==='more'?1:-1)*sign;
    const end=clamp(input.start+direction,low,high);
    if((end-state.pose[key])*direction>1e-8)jogTarget=end;
  }
  function advance(seconds,allowPose=free,allowTravel=free) {
    // A suspended tab cannot accumulate a long movement to replay on return.
    const dt=clamp(Number.isFinite(seconds)?seconds:0,0,.5);
    if(!dt||(!inputs.size&&!port&&!starboard&&jogTarget===null))return false;
    const strengths={};
    for(const {id,strength} of inputs.values())strengths[id]=Math.max(strengths[id]||0,strength);
    const axis=(up,down)=>(strengths[up]||0)-(strengths[down]||0);
    const drive=axis('forward','reverse'),turn=axis('left','right'),action=axis('more','less');
    const norm=Math.max(1,Math.abs(drive)+Math.abs(turn));
    const top=specifications[state.year].speedMps*state.rate;
    const desiredPort=(drive-turn)*top/norm,desiredStarboard=(drive+turn)*top/norm;
    const oldLimit=state.limit,oldSpeed=state.speed;
    let changed=false;
    state.limit='';
    // Short integration intervals keep acceleration and curved travel consistent across displays.
    const count=Math.ceil(dt/(1/60)),step=dt/count;
    function ramp(current,target){
      const accelerating=Math.abs(target)>Math.abs(current)&&target*current>=0;
      return approach(current,target,step*top/(accelerating ? .5 : .22));
    }
    if(blockedDrive&&(blockedDrive.drive!==drive||blockedDrive.turn!==turn||blockedDrive.pose!==state.pose))blockedDrive=null;
    if(blockedDrive)state.limit=blockedDrive.limit;
    for(let i=0;!blockedDrive&&i<count;i++){
      const nextPort=ramp(port,desiredPort),nextStarboard=ramp(starboard,desiredStarboard);
      const dl=(port+nextPort)*step/(2*metresPerUnit),dr=(starboard+nextStarboard)*step/(2*metresPerUnit);
      port=nextPort;starboard=nextStarboard;
      if(!dl&&!dr)continue;
      const along=(dl+dr)/2,yaw=(dr-dl)/(trackGauge[state.year]*(state.definition.gaugeFactor??1));
      const middle=state.heading+yaw/2;
      const chord=along*(Math.abs(yaw)>1e-9?Math.sin(yaw/2)/(yaw/2):1);
      const x=state.x-chord*Math.sin(middle),z=state.z-chord*Math.cos(middle),heading=state.heading+yaw;
      const inside=Math.abs(x)<=travelLimit&&Math.abs(z)<=travelLimit;
      if(!inside||!allowTravel(x,z,heading,state)){
        port=0;starboard=0;state.limit=inside?'Препятствие':'Край площадки';
        blockedDrive={drive,turn,pose:state.pose,limit:state.limit};break;
      }
      state.x=x;state.z=z;state.heading=heading;state.distance+=along;
      state.pose.track=((state.pose.track+(along+dr-dl)*43)%100+100)%100;
      changed=true;
    }
    state.speed=(port+starboard)/2;
    if(action||jogTarget!==null){
      const [key,,low,high,sign]=state.joints[state.jointIndex];
      const maxStep=dt*(key==='yaw'?38:13);
      const target=jogTarget===null?clamp(state.pose[key]+action*sign*maxStep,low,high):approach(state.pose[key],jogTarget,maxStep);
      if(target===jogTarget)jogTarget=null;
      // Reach the first stop even when a frame contains several degrees of travel.
      const start=state.pose[key],count=Math.ceil(Math.abs(target-start)/.5);
      if(!count)state.limit='Предел хода';
      for(let i=1;i<=count;i++){
        const pose={...state.pose,[key]:start+(target-start)*i/count};
        if(!allowPose(pose,state.pose,state)){state.limit='Граница рабочей позы';jogTarget=null;break}
        state.pose=pose;changed=true;
      }
    }
    return changed||oldLimit!==state.limit||oldSpeed!==state.speed;
  }
  selectYear(year);
  return {state,selectYear,chooseJoint,press,advance,release,
    stop:halt,moving:()=>port!==0||starboard!==0,active:id=>[...inputs.values()].some(input=>input.id===id&&input.strength>0)};
}
