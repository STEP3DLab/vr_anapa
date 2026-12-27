// One searchable directory across the laboratory, including static studies.
export function destinations(year) {
  const model='./1987.html?model='+year, desk=model+'&view=desk', clear=desk+'&task=clear';
  return [
    ['Лаборатория',[
      ['Главная','./','Модели и управление'],
      ['Открыть в 3D',model,'Ракурсы и механизмы'],
      ['Фото и 3D',model+'&view=compare','Наложение снимков'],
      ['Фотоархив','./#archive','Оригиналы 1986–1987'],
      ['Пост оператора',desk,'Пульт и мониторы']
    ]],
    ['Симулятор',[
      ['Расчистка кровли',clear,'Управление · ковш и захват обломков'],
      ['Автопоказ с пульта',clear+'&auto=1&post=1','Смотреть расчистку'],
      ['Кабель питания',clear+'&camera=wire&auto=1','Подача и натяжение'],
      ['Радиационная разведка',desk+'&task=survey','Дозиметр · рентгены и доза'],
      ['Башня ВТ-2',clear+'&camera=tower','Общий вид ЧАЭС'],
      ['Пост в VR','./operator.html?model='+year,'Виртуальная реальность'],
      ['Ракурсы поста','./operator-stills.html','Обзор оборудования']
    ]],
    ['История и исследования',[
      ['Работа на кровле','./operations.html','Шесть этапов работ'],
      ['Сверка по снимкам','./photo-observations.html','Детали на фотографиях'],
      ['От кадра к модели','./photo-check.html','Фотографии и проекции'],
      ['Параметры машин','./parameter-study.html','Размеры и источники'],
      ['Камеры КТП-63','./camera-study.html','Корпус и опоры'],
      ['Движение механизмов','./motion-study.html','Кинематика'],
      ['Геометрия','./geometry-audit.html','Контроль размеров'],
      ['Грейфер и опора','./joint-audit.html','Узлы стрелы'],
      ['Состав моделей','./parts-audit.html','Сверка деталей'],
      ['Варианты сборки','./variants-audit.html','Различия исполнений'],
      ['Прототипы','./prototypes.html','Разработка моделей']
    ]],
    ['Материалы',[
      ['Файлы проекта','./#project-files','Скачать модели и документы'],
      ['Личная папка','./#my-folder','Заметки и вложения'],
      ['Паспорта машин','./#passports','Технические данные'],
      ['История версий','./#versions','Изменения проекта'],
      ['Выпуск моделей','./release.html','Проверки'],
      ['Выставочный лист','./showcase.html','Печать']
    ]]
  ];
}
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/[-–‑]/g,' ');
export function search(year,query){
  const words=normalize(query).trim().split(/\s+/).map(w=>w.replace(/^([а-я]{4,}?)(ами|ов|ы|а|у|и|я|е)$/, '$1'));
  return destinations(year).map(([group,items])=>[group,items.filter(([name,,hint])=>{
    const row=normalize(group+' '+name+' '+hint);
    return words.every(w=>row.includes(w));
  })]).filter(([,items])=>items.length);
}
