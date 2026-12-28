// One searchable directory across the laboratory, including static studies.
export function destinations(year) {
  const model='./1987.html?model='+year, desk=model+'&view=desk', clear=desk+'&task=clear';
  return [
    ['Лаборатория',[
      ['Главная','./','Модели и управление','Мобот МоботЛаб ЧХВ Ч-ХВ ЧХВ2 Ч-ХВ-2'],
      ['Ч-ХВ · 1986','./?model=1986#modelView','Актуальная модель первой машины','Мобот ЧХВ ЧВХ Ч ВХ 1986'],
      ['Ч-ХВ-2 · 1987','./?model=1987#modelView','Актуальная модель второй машины','Мобот ЧХВ2 ЧВХ2 Ч ВХ 2 1987'],
      ['Открыть в 3D',model,'Ракурсы и механизмы','трехмерная модель 3д робот'],
      ['Фото и 3D',model+'&view=compare','Наложение снимков','фотосверка сравнение оригинал'],
      ['Сходство с оригиналами','./likeness.html','Фото и контрольные точки','оценка сходства точность проценты баллы до после фотосверка сравнение архив'],
      ['Фотоархив','./#archive','Оригиналы 1986–1987'],
      ['Пост оператора',desk,'Пульт и мониторы','операторская кабина управление']
    ]],
    ['Симулятор',[
      ['Все задания','./?model='+year+'&v=215#modes','Выбор машины и журнал прохождений'],
      ['Точная остановка','./operator.html?model='+year+'&practice=stop&v=215','35 см и возврат на исходную позицию'],
      ['Баланс на бордюре','./curb.html?model='+year+'&auto=1&angle=106&v=215','Сравнение при одном угле стрелы'],
      ['Расчистка кровли',clear,'Управление · ковш и захват обломков'],
      ['Автопоказ с пульта',clear+'&auto=1&post=1','Смотреть расчистку'],
      ['Кабель питания',clear+'&camera=wire&auto=1','Подача и натяжение'],
      ['Радиационная разведка',desk+'&task=survey','Дозиметр · рентгены и доза'],
      ['Переезд через бордюр','./curb.html?model='+year+'&auto=1&v=215','Автопоказ · поворот манипулятора','препятствие гусеницы центр тяжести стрела'],
      ['Бордюр вручную','./curb.html?model='+year+'&auto=0&v=215','Управление ходовой и стрелой','переезд через бордюр центр тяжести манипулятор'],
      ['Башня ВТ-2',clear+'&camera=tower','Общий вид ЧАЭС'],
      ['Пост в VR','./operator.html?model='+year,'Виртуальная реальность'],
      ['Ракурсы поста','./operator-stills.html','Обзор оборудования'],
      ['5 ракурсов без 3D','./downloads/mobot-compare-offline.html','Резервный показ','офлайн автономный без интернета статический']
    ]],
    ['История и исследования',[
      ['Работа на кровле','./operations.html','Шесть этапов работ'],
      ['Сверка по снимкам','./photo-observations.html','Детали на фотографиях'],
      ['От кадра к модели','./photo-check.html','Фотографии и проекции'],
      ['Параметры машин','./parameter-study.html','Размеры и источники'],
      ['Камеры КТП-63','./camera-study.html','Корпус и опоры','КТП63 КТП 63 ТВ камера'],
      ['Движение механизмов','./motion-study.html','Кинематика'],
      ['Геометрия','./geometry-audit.html','Контроль размеров'],
      ['Грейфер и опора','./joint-audit.html','Узлы стрелы','схват захват манипулятор'],
      ['Состав моделей','./parts-audit.html','Сверка деталей'],
      ['Варианты сборки','./variants-audit.html','Различия исполнений'],
      ['Прототипы','./prototypes.html','Разработка моделей']
    ]],
    ['Материалы',[
      ['Файлы проекта','./#project-files','Скачать модели и документы'],
      ['Личная папка','./#my-folder','Заметки и вложения'],
      ['Паспорта машин','./#passports','Технические данные'],
      ['История версий','./#versions','Изменения проекта'],
      ['Архив Батанова','./variants-audit.html#batanov-folder','Реестр архивных материалов','Ботанов Батанова фотографии'],
      ['Выпуск моделей','./release.html','Проверки'],
      ['Выставочный лист','./showcase.html','Печать']
    ]]
  ];
}
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/[-–‑]/g,' ');
export function search(year,query){
  const words=normalize(query).trim().split(/\s+/).map(w=>w.replace(/^([а-я]{4,}?)(ами|ов|ы|а|у|и|я|е)$/, '$1'));
  const compact=normalize(query).replace(/\s+/g,'').replace(/^мобот/,'');
  const preferred=/^(1986|чхв|чвх)$/.test(compact)?'./?model=1986#modelView':/^(1987|чхв2|чвх2)$/.test(compact)?'./?model=1987#modelView':null;
  return destinations(year).map(([group,items])=>[group,items.filter(([name,,hint,aliases=''])=>{
    const row=normalize(group+' '+name+' '+hint+' '+aliases);
    return words.every(w=>row.includes(w));
  }).sort((a,b)=>Number(b[1]===preferred)-Number(a[1]===preferred))]).filter(([,items])=>items.length);
}

