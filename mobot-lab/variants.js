import {machines} from './catalog.js';
import {makeMobot1986V8Lab} from './models/mobot-ch-hv-1986-v8-lab-model.js';
import {makeMobot1986V9Lab} from './models/mobot-ch-hv-1986-v9-cover-lab-model.js';
import {makeMobot1986V10Lab} from './models/mobot-ch-hv-1986-v10-cover-only-lab-model.js';
import {makeMobot1986V11Lab} from './models/mobot-ch-hv-1986-v11-rim-tone-lab-model.js';
import {makeMobot1986V12Lab} from './models/mobot-ch-hv-1986-v12-cover-ring-lab-model.js';
import {makeMobot1986V13Lab} from './models/mobot-ch-hv-1986-v13-camera-cheek-lab-model.js';
import {makeMobot1986V14Lab} from './models/mobot-ch-hv-1986-v14-hood-silhouette-lab-model.js';
import {makeMobot1986V15Lab} from './models/mobot-ch-hv-1986-v15-jaw-marks-lab-model.js';
import {makeMobot1986V16Lab} from './models/mobot-ch-hv-1986-v16-front-lab-model.js';
import {makeMobot as make1987} from './models/mobot-engineering-v25-jaw-edge-lab-model.js';

import {makeMobotV26Lab} from './models/mobot-engineering-v26-bucket-lab-model.js';
import {makeMobotV27Lab} from './models/mobot-engineering-v27-jaw-only-lab-model.js';
import {makeMobotV28Lab} from './models/mobot-engineering-v28-docking-lab-model.js';

import {makeMobot1986V17Lab} from './models/mobot-ch-hv-1986-v17-workshop-lab-model.js';
import {makeMobotV29Lab} from './models/mobot-engineering-v29-workshop-lab-model.js';

import {makeMobot1986V18Lab} from './models/mobot-ch-hv-1986-v18-profile-model.js';
import {makeMobotV31Lab} from './models/mobot-engineering-v31-cheek-model.js';
import {makeMobotV30Lab} from './models/mobot-engineering-v30-profile-model.js';

import {makeMobot1986V19Lab} from './models/mobot-ch-hv-1986-v19-mast-model.js';
import {makeMobotV32Lab} from './models/mobot-engineering-v32-field-model.js';

import {makeMobot1986V20Lab} from './models/mobot-ch-hv-1986-v20-bucket-model.js';
import {makeMobotV33Lab} from './models/mobot-engineering-v33-jaw-model.js';

import {makeHeelTrial} from './models/mobot-ch-hv-1986-heel-trial.js';

import {makeMobot1986V22Lab} from './models/mobot-ch-hv-1986-v22-ribs.js';
import {makeMobotV34Lab} from './models/mobot-engineering-v34-jaw-break.js';

import {makeMobot1986V23a} from './models/mobot-ch-hv-1986-v23a-folds.js';
import {makeMobotV35} from './models/mobot-engineering-v35-frame.js';

import {makeMobot1986V24} from './models/mobot-ch-hv-1986-v24-cover.js';
import {makeMobotV36} from './models/mobot-engineering-v36-journal.js';

import {makeMobot1986V25a} from './models/mobot-ch-hv-1986-v25a-yoke.js';
import {makeMobotV37} from './models/mobot-engineering-v37-carrier.js';

import {makeMobot1986V26a} from './models/mobot-ch-hv-1986-v26a-relief.js';
import {makeMobotV38} from './models/mobot-engineering-v38-tilt.js';

import {makeMobot1986V27a} from './models/mobot-ch-hv-1986-v27a-mast.js';
import {makeMobotV39} from './models/mobot-engineering-v39-shoes.js';

import {makeMobot1986V28a} from './models/mobot-ch-hv-1986-v28a-link.js';
import {makeMobotV40} from './models/mobot-engineering-v40-flange.js';

import {makeMobot1986V29a} from './models/mobot-ch-hv-1986-v29a-sleeve.js';
import {makeMobotV41} from './models/mobot-engineering-v41-wheel-faces.js';
import {connectBoom} from './models/boom-continuity.js';

function makeBoomDemo(T){
  const model=makeMobot1986V29a(T);
  model.mechanisms.boomJoint=connectBoom(T,model);
  model.root.name='Мобот-Ч-ХВ / v29a-motion';
  Object.assign(model.root.userData,{version:'1986-v29a-motion',geometryFrom:'v29a-lab',historicalDriveVerified:false,experimental:true});
  return model;
}

// One registry for the accepted exhibits and the dated research candidates.
// An experimental shape is always a separate choice, never a silent promotion.
export const variants = {
  1986: [
    {id:'baseline',code:'v7',label:'v7 · базовая',description:'Принятая исследовательская модель. Размеры и скрытое устройство остаются условными.',create:machines[1986].create},
    {id:'trial',code:'v8-lab',label:'v8-lab · подвес грейфера',description:'Опытная версия: открытая часть подвеса удлинена на 0,03 условной единицы относительно v7. Это гипотеза по двум снимкам.',create:T=>makeMobot1986V8Lab(T)},
    {id:'cover',code:'v9-lab',label:'v9-lab · крышка колеса',description:'На крышке правого заднего колеса добавлены шесть выступов по снимку. Их форма и высота приблизительны. Подвес сохранён из v8.',create:makeMobot1986V9Lab},
    {id:'cover-only',code:'v10-lab',label:'v10-lab · только правая крышка',description:'v7 и шесть выступов на правой задней крышке. Подвес и остальная геометрия из v7; размеры выступов не подтверждены.',create:makeMobot1986V10Lab},
    {id:'rim-tone',code:'v11-lab',label:'v11-lab · тон катков',description:'Сборка v10 с уточнённым контрастом закраины и диска нижних катков. Геометрия не менялась; исторический цвет не установлен.',create:makeMobot1986V11Lab},
    {id:'cover-ring',code:'v12-lab',label:'v12-lab · положение выступов крышки',description:'Сборка v11: смещены только шесть существующих выступов правой крышки. Подбор по одному фото, форма и размеры выступов неизвестны.',create:makeMobot1986V12Lab},
    {id:'camera-cheek',code:'v13-lab',label:'v13-lab · наружная щека камеры',description:'v12 и уточнённый видимый контур одной щеки опоры. По одному фото, без пересмотра оси, толщины и противоположной стороны.',create:makeMobot1986V13Lab},
    {id:'hood-silhouette',code:'v14-lab',label:'v14-lab · силуэт кожуха',description:'v13 и укороченная передняя дуга заднего кожуха. Шасси, высота и поперечная ширина не менялись. Два фото, без физического обмера.',create:makeMobot1986V14Lab},
    {id:'jaw-marks',code:'v15-lab',label:'v15-lab · видимые щёки грейфера',description:'v14 с более светлой наружной поверхностью двух щёк и четырьмя тёмными отметками по архиву. Положение условное, это не отверстия и не подтверждённый крепёж. Оси, контуры и движение не изменены.',create:makeMobot1986V15Lab},
    {id:'front-equipment',code:'v16-lab',label:'v16-lab · приборы у ковша',description:'На основе v15 увеличены два светлых диска у ковша. Низкий цилиндр с тёмным торцом перенесён к краю настила. Компоновка сверена по двум фотографиям первой машины.',create:makeMobot1986V16Lab},
    {id:'workshop',code:'v17-lab',label:'v17-lab · катки и погрузчик',description:'По фотографии испытания с грунтом уточнены катки, наружные рычаги и подъёмные приводы. На стреле видны ребристые элементы и петля кабеля, на кожухе — знак и верхняя проушина.',create:makeMobot1986V17Lab},
    {id:'profile',code:'v18-lab',label:'v18-lab · подвес и оголовок',description:'Подвес, концевые щёки стрелы и задняя проушина по рис. 6, 9 и ангарному кадру. Геометрия верхней опоры остаётся приближённой.',create:makeMobot1986V18Lab},
    {id:'exterior',code:'v19-lab',label:'v19-lab · стойка и рамка грейфера',description:'Кромка верхней плиты стойки, подвес и траверса грейфера, проушина кожуха. Положение стойки на поднятой стреле остаётся приблизительным.',create:makeMobot1986V19Lab},
    {id:'plate-edges',code:'v20-lab',label:'v20-lab · боковины ковша',description:'Прямой участок от задней стенки до перегиба и наклон нижней окантовки проверены на опущенном и нагруженном ковшах.',create:makeMobot1986V20Lab},
    {id:'heel-trial',code:'v21-exp',label:'v21-exp · опыт зазора пяты',description:'Исследование стыка стрелы со стойкой. Зазор и внутренняя раскосовка условны. Ползунок показывает испытание цифровой сборки.',create:makeHeelTrial},
    {id:'photo-details',code:'v22-lab',label:'v22-lab · рёбра грейфера',description:'Два поперечных ребра расположены на сгибах наружного листа. Верхняя стрела показана в двух положениях по фотографиям. Выберите снимок над пультом.',create:makeMobot1986V22Lab},
    {id:'folds-frame',code:'v23a-lab',label:'v23a-lab · стенки грейфера и подвес',description:'Плоская часть листа между двумя сгибами стала выше. Наружная втулка под поясом подвеса сверена с ангарным кадром. Две позы верхней стрелы доступны по снимкам.',create:makeMobot1986V23a},
    {id:'outer-faces',code:'v24-lab',label:'v24-lab · задняя крышка ходовой',description:'Правый задний диск, обечайка и слабая отметка в центре сверены в ангаре и на рис. 6. Две позы верхней стрелы доступны по фотографиям.',create:makeMobot1986V24},
    {id:'support-frames',code:'v25a-lab',label:'v25a-lab · диски катков и петля стрелы',description:'Диаметр наружных дисков правого борта и ширина петли у оголовка сверены в ангаре и на рис. 6. На рис. 9 верх петли смещён. При переносе позы стрела принимает ближайшее из двух положений по снимкам.',create:makeMobot1986V25a},
    {id:'lift-surfaces',code:'v26a-lab',rating:{sum:4010,scored:57,total:61},label:'v26a-lab · рельеф над поясами стрелы',description:'Шаг рёбер двух наружных полос сверён в ангаре и на рис. 6. Стрела доступна в положениях, снятых в архиве.',create:makeMobot1986V26a},
    {id:'outer-hardware',code:'v27a-lab',rating:{sum:4010,scored:57,total:61},label:'v27a-lab · корпус за стойкой',description:'При опущенной стреле за стойкой видны гильза, обойма и тонкий стержень. Два отдельных снимка подтверждают наружную форму. Назначение и поперечное положение ещё исследуются.',create:makeMobot1986V27a},
    {id:'joint-marks',code:'v28a-lab',rating:{sum:4011,scored:57,total:61},label:'v28a-lab · нижняя планка за стойкой',description:'В двух положениях с низкой стрелой видны планка и круглый торец под гильзой. Скрытый шарнир и ход стрелы остаются открытыми вопросами.',create:makeMobot1986V28a},
    {id:'archive-audit',code:'v29a-lab',rating:{sum:4013,scored:57,total:61},label:'v29a-lab · шейка подвеса',description:'Уточнены высота подвеса грейфера и две закраины на его шейке. Сверены три независимых кадра. Положение всей стойки при поднятой стреле остаётся приблизительным.',create:makeMobot1986V29a},
    {id:'boom-demo',code:'v29a-motion',label:'v29a-motion · подвижная стрела',description:'Учебная кинематическая схема на базе v29a: плавный подъём стрелы 0–32°, подвижная серьга, гильза и шток. Исторические ось и привод не подтверждены; архивная v29a сохранена отдельно.',create:makeBoomDemo},
    {id:'yoke-trial',code:'v25a-exp',label:'v25a-exp · опыт с опорой камеры',description:'Положение цапфы относительно полки уточнено по ангарному снимку. В поднятой позе расхождение торца камеры увеличилось. Опыт показан отдельно.',create:T=>makeMobot1986V25a(T,{yokeTrial:true})}
  ],
  1987: [
    {id:'baseline',code:'v23',label:'v23 · базовая',description:'Принятая исследовательская модель. Устройство приводов и профиль траков восстановлены приближённо.',create:machines[1987].create},
    {id:'trial',code:'v24b-lab',label:'v24b-lab · приводы',description:'Опытная версия: корпуса и штоки приводов сохраняют длину. Это не устраняет пересечения инструмента с приводами погрузчика; пульт предупреждает о найденном контакте.',create:T=>make1987(T,'mobile')},
    {id:'jaw',code:'v25-lab',label:'v25-lab · приводы и схват',description:'Опытная версия: приводы v24b и приблизительные выемки схвата по фото. Известные пересечения с приводами сохраняются; историческая геометрия не подтверждена.',create:T=>make1987(T,'mobile',{jawEdgeTrial:true})},
    {id:'bucket',code:'v26-lab',label:'v26-lab · профиль ковша',description:'Опытная сборка от v23: плоский профиль 0,625, перенос оси наклона и согласованные рычаги. Ширина сохранена; привод наклона неизвестен. Размеры и пределы не подтверждены; вне учебных циклов возможны дополнительные пересечения условной опоры. Известный контакт схвата с приводом не устранён.',create:T=>makeMobotV26Lab(T)},
    {id:'jaw-only',code:'v27-lab',label:'v27-lab · только выемки губок',description:'v23 с выемками и примыкающей полосой губок из v25. Приводы и ковш без изменений, размеры выемок условны.',create:T=>makeMobotV27Lab(T)},
    {id:'docking',code:'v28-lab',label:'v28-lab · стыковочная воронка',description:'Исполнение с открытой стыковочной воронкой на наклонных опорах. На кормовом кожухе видны поперечная дуга и две полосы штрихов. Исходная модель для этой сборки — v27.',create:T=>makeMobotV28Lab(T)},
    {id:'workshop',code:'v29-lab',label:'v29-lab · стендовая оснастка',description:'На погрузчике молоток расположен вдоль щеки ковша. Грейфер остаётся на стреле. По стендовым снимкам уточнены внутренние полосы ковша, крайние колёса и наружные корпуса.',create:makeMobotV29Lab},
    {id:'profile',code:'v30-lab',label:'v30-lab · ковш перед отправкой',description:'Грейфер и ковш по двум видам СКТБ. Молотки открывают отдельные стендовые комплектации v29.',create:T=>makeMobotV30Lab(T)},
    {id:'cheek-profile',code:'v31-lab',label:'v31-lab · контур ковша',description:'Полевой ковш с сохранённой формой боковины. Положение угла, перегиба и пятки сверено на снегу, отношение четырёх углов проверено на двух дополнительных снимках.',create:makeMobotV31Lab},
    {id:'exterior',code:'v32-lab',label:'v32-lab · кромка ковша и хомуты',description:'Полевая машина с грейфером. Проверены выступ носка кромки ковша и два хомута бокового цилиндра. Задняя ось подъёма скрыта гусеницей.',create:makeMobotV32Lab},
    {id:'plate-edges',code:'v33-lab',label:'v33-lab · профиль губок',description:'Нижний наружный угол широкой губки проверен по трём фотографиям полевой машины. Оси звеньев и раскрытие остаются приблизительными.',create:makeMobotV33Lab},
    {id:'photo-details',code:'v34-lab',label:'v34-lab · губки и знак на крышке',description:'Исполнение перед отправкой. На верхней крышке виден светлый знак с лучом. Наружная кромка губки доходит до уровня нижнего пальца. У переднего погрузчика два движения: подъём рычагов и поворот ковша. Углы и положение скрытых осей приблизительны.',create:makeMobotV34Lab},
    {id:'snow-details',code:'v34-snow',label:'v34-snow · зимняя маркировка',description:'По снимкам СКТБ № 3 и 4 показан отдельный светлый знак на видимом борту. Диски катков зимой отличались, их форма в этом варианте приблизительна. Отдельная численная оценка не присвоена.',create:T=>makeMobotV34Lab(T,{snow:true})},
    {id:'folds-frame',code:'v35-lab',label:'v35-lab · окно и полка стойки',description:'Исполнение перед отправкой. На боковой полке видны четыре головки, у передней стенки окна закруглён нижний угол. Боковые виды до отправки и на снегу показывают противоположные щёки.',create:makeMobotV35},
    {id:'frame-snow',code:'v35-snow',label:'v35-snow · стойка на зимнем кадре',description:'Полевой схват, опора и зимние знаки на видимом борту. Оснащение стенда выбирается отдельно.',create:T=>makeMobotV35(T,{snow:true})},
    {id:'outer-faces',code:'v36-lab',label:'v36-lab · торец цапфы ковша',description:'Перед отправкой. Видимый наружный торец у нижнего края боковины уточнён по двум положениям ковша. Ось остаётся на месте.',create:makeMobotV36},
    {id:'faces-snow',code:'v36-snow',label:'v36-snow · цапфа на зимнем кадре',description:'Наружный торец цапфы, маркировка и тёмные середины катков на видимом борту. Отверстия во фланцах и дальний борт требуют отдельных снимков.',create:T=>makeMobotV36(T,{snow:true})},
    {id:'support-frames',code:'v37-lab',label:'v37-lab · профиль рычага и полки стойки',description:'Перед отправкой. Уточнены выступ передней части ближнего рычага погрузчика и длина обеих опорных полок. Положение задней оси подъёма условно.',create:makeMobotV37},
    {id:'supports-snow',code:'v37-snow',label:'v37-snow · рычаг на зимнем кадре',description:'Зимнее исполнение с отдельной маркировкой корпуса и катков. На фото № 4 перегиб рычага угловатее, чем на модели.',create:T=>makeMobotV37(T,{snow:true})},
    {id:'lift-surfaces',code:'v38-lab',rating:{sum:4432,scored:63,total:66},label:'v38-lab · привод наклона ковша',description:'Исполнение перед отправкой. У наружного привода ковша уточнены длина гильзы, верхняя крышка и видимый отрезок провода. Положение осей приблизительно.',create:makeMobotV38},
    {id:'outer-hardware',code:'v39-lab',rating:{sum:4433,scored:63,total:66},label:'v39-lab · наружные торцы траков',description:'На ближней гусенице видны светлые закруглённые концы поперечных рёбер. Форма проверена в двух разных положениях машины в помещении.',create:makeMobotV39},
    {id:'joint-marks',code:'v40-lab',rating:{sum:4433,scored:63,total:66},label:'v40-lab · отметки бокового рычага',description:'Шесть видимых отметок сверены по двум положениям ковша. На поднятом рычаге вся группа ещё смещена относительно катков.',create:makeMobotV40},
    {id:'archive-audit',code:'v41-lab',rating:{sum:4436,scored:63,total:66},label:'v41-lab · колёса перед отправкой',description:'На ближнем борту цеховой машины уточнены тёмные ободы и светлая крышка заднего колеса. Стендовые варианты сохраняют собственные диски.',create:makeMobotV41},
    {id:'lift-surfaces-snow',code:'v38-snow',label:'v38-snow · привод на зимнем кадре',description:'Зимняя комплектация по снимку СКТБ № 4. Короткий видимый отрезок провода уходит за корпус привода.',create:T=>makeMobotV38(T,{snow:true})},
    {id:'profile-docking',code:'v30-docking-lab',label:'v30 · оснастка со стыковочной воронкой',description:'Отдельное исполнение на S12 и S26. Ковш и посадка воронки унаследованы от v29.',create:T=>makeMobotV30Lab(T,{docking:true})}
  ]
};

export function getVariant(year,id='baseline') {
  return variants[year].find(item=>item.id===id)||variants[year][0];
}

export function modelDefinition(year,id) {
  const revision=getVariant(year,id);
  const initial=['snow-details','frame-snow','faces-snow','supports-snow','lift-surfaces-snow'].includes(revision.id)?{...machines[year].initial,yaw:180,arm:-1,claw:4,bucket:0,tip:0}:machines[year].initial;
  return {...machines[year],initial,code:revision.code,create:revision.create,revision};
}
