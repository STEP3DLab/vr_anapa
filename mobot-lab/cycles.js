import {machines,demonstrations} from './catalog.js';

const source='https://sktbpr.ru/node/23';
const make=(year,id,title,start,stages)=>({
  id,title,year,source,start:{...start},
  note:'Учебная последовательность: углы, длительность и движение без нагрузки заданы для цифровой модели.',
  stages:stages.map(([title,description,changes,seconds=3])=>({title,description,to:{...start,...changes},seconds})),
  get seconds(){return this.stages.reduce((sum,stage)=>sum+stage.seconds,0)}
});

const start1986=machines[1986].initial;
const grapple=make(1986,'grapple','Захват и перенос грейфером',start1986,[
  ['Раскрыть','Челюсти грейфера расходятся. Движется рабочий орган, стойка остаётся на месте.',{grab:26}],
  ['Замкнуть','Челюсти возвращаются в закрытое положение. Предмет и силы захвата не моделируются.',{grab:0}],
  ['Поднять','Стрела поднимает грейфер перед поворотом стойки.',{boom:22}],
  ['Перенести','Поднятая стрела поворачивается вместе со стойкой.',{yaw:65,boom:22}],
  ['Раскрыть','Грейфер открывается в новом положении.',{yaw:65,boom:22,grab:26}],
  ['Вернуться','Механизмы возвращаются в исходную позу.',{}]
]);

function loader(year,tool) {
  const start=year===1986?start1986:{...demonstrations[tool].start,tip:0};
  const lift=year===1986?'loader':'bucket',raised=year===1986?16:30;
  const parked=year===1986?{}:{yaw:90,arm:-14,wrist:90};
  return make(year,'loader','Подъём и наклон ковша',start,[
    ...(year===1987?[['Отвести стрелу','Схват отводится в сторону до подъёма ковша.',parked]]:[]),
    ['Поднять','Рычаги погрузчика поднимают ковш. Опоры и шасси остаются неподвижными.',{...parked,[lift]:raised,tip:0}],
    ['Наклонить','Ковш поворачивается на собственной оси при поднятом погрузчике.',{...parked,[lift]:raised,tip:18}],
    ['Выправить','Ковш возвращается к исходному наклону до опускания.',{...parked,[lift]:raised,tip:0}],
    ['Опустить','Погрузчик возвращается к исходной высоте.',parked],
    ...(year===1987?[['Вернуть стрелу','После опускания ковша стрела возвращается в исходную позу.',{}]]:[])
  ]);
}

const start1987={...demonstrations.gripper.start,tip:0};
const gripper=make(1987,'gripper','Захват и перенос схватом',start1987,[
  ['Раскрыть','Две губки схвата расходятся. Видимые тяги повторяют движение модели.',{claw:20}],
  ['Свести','Губки сходятся. Усилие захвата и контакт с предметом не рассчитываются.',{claw:7}],
  ['Поднять','Стрела поднимает головку; её наклон компенсирует поворот стрелы.',{arm:-14,wrist:90}],
  ['Перенести','Поворотная опора переносит поднятый схват в сторону.',{yaw:65,arm:-14,wrist:90}],
  ['Отпустить','Губки расходятся после поворота опоры.',{yaw:65,arm:-14,wrist:90,claw:20}],
  ['Вернуться','Стрела, опора и схват возвращаются в исходную позу.',{}]
]);

function breaker(tool,start=demonstrations[tool].start) {
  const arm=tool==='breaker-arm';
  return make(1987,tool,arm?'Молоток на стреле':'Молоток на погрузчике',start,arm?[
    ['Навести','Поворотная опора ориентирует стрелу со сменным молотком.',{yaw:-90}],
    ['Опустить','Стрела меняет положение, головка удерживает заданный наклон.',{yaw:-90,arm:-6,wrist:84}],
    ['Поднять','Рабочий орган возвращается к поднятому положению.',{yaw:-90}],
    ['Вернуться','Опора возвращается. Удары и разрушение материала не моделируются.',{}]
  ]:[
    ['Подвести','Поднятый погрузчик немного опускает сменный молоток.',{bucket:28}],
    ['Наклонить','Рабочий орган меняет наклон на оси ковша.',{bucket:28,tip:-8}],
    ['Выправить','Рабочий орган возвращается к исходному наклону.',{bucket:28}],
    ['Поднять','Погрузчик возвращается. Удары и разрушение материала не моделируются.',{}]
  ]);
}

const raisedStart={...demonstrations.gripper.start};
const sideApproach={yaw:-90,arm:-14,wrist:94,claw:24};
const sideReach={...sideApproach,arm:25};
const raisedRoute=make(1987,'raised-route','Схват и ковш: раздельное движение',raisedStart,[
  ['Отвести схват','При опущенном ковше стрела поворачивается в сторону.',sideApproach],
  ['Вывести схват','Стрела выходит в рабочее положение. Ковш ещё неподвижен.',sideReach],
  ['Поднять ковш','Подъём и наклон ковша начинаются после установки схвата.',{...sideReach,bucket:36,tip:25}],
  ['Опустить ковш','Сначала верните ковш, оставляя схват на месте.',sideReach],
  ['Отвести схват','Схват отходит после опускания ковша.',sideApproach],
  ['Вернуться','Обе системы возвращаются в исходное положение.',{}]
]);
raisedRoute.note='Отдельный маршрут цифровой модели, не историческая траектория. Проверены выбранные пары в отдельных положениях; пересечение в исходной стресс-позе сохраняется.';
const cycles1987={gripper:[gripper,loader(1987,'gripper')],'breaker-arm':[breaker('breaker-arm')],'breaker-loader':[breaker('breaker-loader')]};
// Keep the attached grapple clear of the raised loader throughout this cycle.
const workshopBreaker=[breaker('breaker-loader',{...demonstrations['breaker-loader'].start,yaw:90,arm:-14})];
const cycles1986=[grapple,loader(1986,'gripper')];
export function cyclesFor(year,tool='gripper',version=null) {
  if(year===1986 && ['photo-details','folds-frame','outer-faces','support-frames','lift-surfaces','outer-hardware','joint-marks','archive-audit','yoke-trial'].includes(version))return [cycles1986[1]];
  if(year===1987&&tool==='breaker-loader'&&['workshop','profile','profile-docking','cheek-profile','exterior','plate-edges','photo-details','snow-details','folds-frame','frame-snow','outer-faces','faces-snow','support-frames','supports-snow','lift-surfaces','outer-hardware','joint-marks','archive-audit','lift-surfaces-snow'].includes(version))return workshopBreaker;
  if(year===1987&&tool==='gripper'&&['baseline','jaw-only'].includes(version))return [...cycles1987.gripper,raisedRoute];
  return year===1986?cycles1986:cycles1987[tool]||cycles1987.gripper;
}

export function phaseProgress(cycle,index) {
  return cycle.stages.slice(0,index).reduce((sum,stage)=>sum+stage.seconds,0)/cycle.seconds;
}

// No object in the catalogue is mutated by scrubbing or playback.
export function sampleCycle(cycle,progress) {
  const t=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0;
  const elapsed=t*cycle.seconds;let offset=0,from=cycle.start;
  for(let i=0;i<cycle.stages.length;i++) {
    const stage=cycle.stages[i],last=i===cycle.stages.length-1;
    if(elapsed<offset+stage.seconds||last) {
      const fraction=Math.max(0,Math.min(1,(elapsed-offset)/stage.seconds));
      const blend=(1-Math.cos(Math.PI*fraction))/2;
      const pose=Object.fromEntries(Object.keys(from).map(key=>[key,from[key]+(stage.to[key]-from[key])*blend]));
      return {pose,index:i,stage,progress:t,finished:t===1};
    }
    offset+=stage.seconds;from=stage.to;
  }
}
