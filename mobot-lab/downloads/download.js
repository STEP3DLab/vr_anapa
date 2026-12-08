const allowedNames = new Set([
  'mobot-photo-archive-20261114.zip',
  'mobot-research-sources.zip'
]);
const maxPartBytes = 7340032;
const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
const size = bytes => number.format(bytes / 1000000) + ' МБ';
const validHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
let preparedURL = null;
let controller = null;
let busy = false;
// Verified chunks belong to this one selected archive and this page visit only.
const verified = new Map();
let visit = 0;
const verifiedBytes = () => [...verified.values()].reduce((sum, bytes) => sum + bytes.length, 0);

class DownloadError extends Error {}

function validateFile(file) {
  if (!file || !allowedNames.has(file.name) || typeof file.label !== 'string' ||
      typeof file.description !== 'string' || !Number.isSafeInteger(file.bytes) ||
      file.bytes < 1 || file.bytes > 100000000 || !validHash(file.sha256) ||
      !Array.isArray(file.parts) || !file.parts.length || file.parts.length > 32) {
    throw new DownloadError('Список материалов повреждён. Обновите страницу и повторите попытку.');
  }
  let total = 0;
  for (const [index, part] of file.parts.entries()) {
    const expectedName = file.name + '.part' + String(index + 1).padStart(2, '0');
    if (part.name !== expectedName || !Number.isSafeInteger(part.bytes) ||
        part.bytes < 1 || part.bytes > maxPartBytes || !validHash(part.sha256)) {
      throw new DownloadError('Список материалов повреждён. Обновите страницу и повторите попытку.');
    }
    total += part.bytes;
  }
  if (total !== file.bytes) {
    throw new DownloadError('Размер ZIP не совпадает с описанием. Обновите страницу и повторите попытку.');
  }
  return file;
}

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function setStatus(message, error = false) {
  $('downloadStatus').textContent = message;
  $('downloadStatus').classList.toggle('error', error);
}

async function readPart(part, signal, received) {
  // Every name has been checked against the selected manifest entry. No URL
  // supplied by the query string can become a fetch destination.
  const response = await fetch(new URL(part.name, import.meta.url), {signal, cache: 'no-store'});
  if (!response.ok) {
    throw new DownloadError('Не удалось получить файл. Проверьте соединение и повторите загрузку.');
  }
  const bytes = new Uint8Array(part.bytes);
  let offset = 0;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    let completed = false;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) { completed = true; break; }
        if (offset + value.byteLength > bytes.byteLength) {
          throw new DownloadError('Размер полученного файла не совпал с ожидаемым. Повторите загрузку.');
        }
        bytes.set(value, offset);
        offset += value.byteLength;
        received(value.byteLength);
      }
    } finally {
      if (!completed) await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } else {
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength !== bytes.byteLength) {
      throw new DownloadError('Размер полученного файла не совпал с ожидаемым. Повторите загрузку.');
    }
    bytes.set(data); offset = data.byteLength; received(offset);
  }
  if (offset !== part.bytes || await digest(bytes) !== part.sha256) {
    throw new DownloadError('Проверка целостности не пройдена. Повторите загрузку при устойчивом соединении.');
  }
  return bytes;
}

async function download(file) {
  if (busy) return;
  if (preparedURL) { $('save').click(); return; }
  if (!globalThis.crypto?.subtle) {
    setStatus('Для проверки ZIP откройте эту страницу по защищённой HTTPS-ссылке в современном браузере.', true);
    return;
  }
  busy = true;
  controller = new AbortController();
  const activeController = controller;
  const activeVisit = visit;
  const button = $('download');
  button.disabled = true; button.textContent = 'Загружается…';
  $('progressArea').hidden = false; $('saveHint').hidden = true;
  let receivedBytes = verifiedBytes(), lastPaint = 0, nextPart = 0;
  $('progress').max = file.bytes; $('progress').value = receivedBytes;
  $('progressCopy').textContent = 'Получено ' + (receivedBytes ? size(receivedBytes) : '0') + ' из ' + size(file.bytes);
  setStatus(receivedBytes ? 'Загружаются недостающие части ZIP.' :
    'Загружается ZIP. Проверка целостности выполнится автоматически.');
  const received = count => {
    if (activeController.signal.aborted) return;
    receivedBytes += count;
    const now = performance.now();
    if (now - lastPaint < 120 && receivedBytes < file.bytes) return;
    lastPaint = now;
    $('progress').value = receivedBytes;
    $('progressCopy').textContent = 'Получено ' + size(receivedBytes) + ' из ' + size(file.bytes);
  };
  const worker = async () => {
    while (!activeController.signal.aborted) {
      const index = nextPart++;
      if (index >= file.parts.length) return;
      if (verified.has(index)) continue;
      const bytes = await readPart(file.parts[index], activeController.signal, received);
      if (!activeController.signal.aborted) verified.set(index, bytes);
    }
  };
  const workers = [worker(), worker()];
  try {
    try { await Promise.all(workers); }
    catch (error) {
      activeController.abort();
      await Promise.allSettled(workers);
      throw error;
    }
    if (activeController.signal.aborted) return;
    button.textContent = 'Проверяется ZIP…';
    setStatus('Проверяется целостность полного ZIP…');
    const whole = new Uint8Array(file.bytes);
    let offset = 0;
    for (let index = 0; index < file.parts.length; index++) {
      const bytes = verified.get(index);
      if (!bytes) break;
      whole.set(bytes, offset); offset += bytes.byteLength;
    }
    if (offset !== file.bytes || await digest(whole) !== file.sha256) {
      verified.clear();
      throw new DownloadError('Проверка целостности ZIP не пройдена. Повторите загрузку.');
    }
    if (activeController.signal.aborted) return;
    verified.clear();
    preparedURL = URL.createObjectURL(new Blob([whole], {type: 'application/zip'}));
    const save = $('save');
    save.href = preparedURL; save.download = file.name; save.hidden = false;
    $('progress').value = file.bytes;
    $('progressCopy').textContent = size(file.bytes) + ' · целостность подтверждена';
    button.textContent = 'Скачать ZIP ещё раз';
    setStatus('ZIP проверен и подготовлен к сохранению.');
    $('saveHint').hidden = false;
    save.click();
  } catch (error) {
    if (activeVisit !== visit) return;
    const kept = verifiedBytes();
    $('progress').value = kept;
    $('progressCopy').textContent = kept ? 'Уже проверено ' + size(kept) + ' из ' + size(file.bytes) : 'Проверенных частей пока нет.';
    const message = error instanceof DownloadError ? error.message : 'Загрузка прервалась. Проверьте соединение.';
    setStatus(message + (kept ? ' Проверенные части повторно не скачиваются, пока страница открыта.' : ''), true);
    button.textContent = kept ? 'Продолжить загрузку' : 'Повторить загрузку';
  } finally {
    busy = false; button.disabled = false;
    if (controller === activeController) controller = null;
  }
}

function showChoices(files) {
  const host = $('choices');
  for (const file of files) {
    const anchor = document.createElement('a');
    anchor.href = './?file=' + encodeURIComponent(file.name);
    const title = document.createElement('strong'); title.textContent = file.label;
    const meta = document.createElement('span'); meta.textContent = 'ZIP · ' + size(file.bytes);
    anchor.append(title, meta); host.append(anchor);
  }
  host.hidden = false;
}

async function initialise() {
  try {
    const response = await fetch(new URL('./manifest.json', import.meta.url), {cache: 'no-store'});
    if (!response.ok) throw new Error('manifest');
    const manifest = await response.json();
    if (!Array.isArray(manifest.files)) throw new Error('manifest');
    const files = manifest.files.map(validateFile);
    if (new Set(files.map(file => file.name)).size !== files.length) throw new Error('manifest');
    const requested = new URLSearchParams(location.search).get('file');
    const file = allowedNames.has(requested) ? files.find(item => item.name === requested) : null;
    if (!file) {
      $('pageStatus').textContent = requested ? 'Этот комплект не найден. Выберите один из доступных материалов.' : 'Выберите комплект для скачивания.';
      showChoices(files);
      return;
    }
    document.title = file.label + ' — материалы «Мобот»';
    $('pageTitle').textContent = file.label;
    $('description').textContent = file.description;
    $('fileSize').textContent = 'ZIP · ' + size(file.bytes);
    $('fileCard').hidden = false; $('pageStatus').hidden = true;
    $('download').disabled = false;
    $('download').onclick = () => download(file);
  } catch (error) {
    $('pageStatus').classList.add('error');
    $('pageStatus').textContent = error instanceof DownloadError ? error.message :
      'Не удалось загрузить список материалов. Проверьте соединение и обновите страницу.';
  }
}

window.addEventListener('pagehide', () => {
  visit++;
  controller?.abort();
  verified.clear();
  $('progressArea').hidden = true;
  $('progress').value = 0;
  setStatus('');
  if (preparedURL) { URL.revokeObjectURL(preparedURL); preparedURL = null; }
  $('save').hidden = true; $('save').removeAttribute('href'); $('saveHint').hidden = true;
  $('download').textContent = 'Скачать ZIP';
});
initialise();

// The two public, audited GLBs; this package does not include research archives
// or private photographs. readPart checks the exact byte count and SHA-256.
const modelPair = [
  {name:'mobot-1986-v29a.glb',bytes:2413280,sha256:'4bb403b5c7e785784e1068eee359f95d9fc9cd33bdf9a68a6687e2ac7ce38e37'},
  {name:'mobot-1987-v41.glb',bytes:4054076,sha256:'f454ac854312affb8594c252d1f8e0b798cce42055220ae5a78592a4cc70f8af'}
];
const modelPairName='mobot-models-1986-v29a-1987-v41.zip';
const modelPairNote=[
  'Два «Мобота» · цифровые реконструкции Технопарка РГСУ',
  '',
  'mobot-1986-v29a.glb — Мобот-Ч-ХВ (1986), 70,40/100 по 57 из 61 проверяемой позиции.',
  'mobot-1987-v41.glb — Мобот-Ч-ХВ-2 (1987), 70,41/100 по 63 из 66 проверяемых позиций.',
  '',
  'Для Blender: Файл → Импорт → glTF 2.0 (.glb/.gltf).',
  'GLB содержит геометрию, а не исходники Blender или заводские чертежи.',
  'Размеры и положения непроверенных узлов условны. Общий физический масштаб не установлен.',
  'Не использовать в качестве производственной документации.',
  '',
  'Исторические машины разработаны в МВТУ им. Н. Э. Баумана. Архивные материалы: СКТБ ПР и архив А. Ф. Батанова.',
  'Цифровая реконструкция: Проектный центр «Технопарк РГСУ».',
  'Сверка и источники: https://step3dlab.github.io/vr_anapa/mobot-lab/variants-audit.html#archive-audit',
  'Обе модели в браузере: https://step3dlab.github.io/vr_anapa/mobot-lab/?compare=1&pair=archive-audit',
  '',
  'SHA-256 исходных файлов:',
  ...modelPair.map(file=>file.sha256+'  '+file.name),
  ''
].join('\r\n');

// ZIP store format: fixed file names, no external dependencies, no compression.
// GLBs remain bit-for-bit identical to the individually downloadable files.
function zipStored(entries) {
  const encoder=new TextEncoder(), crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let bit=0;bit<8;bit++)i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  const crc32=bytes=>{
    let x=0xffffffff;
    for(const b of bytes)x=(x>>>8)^crcTable[(x^b)&255];
    return (x^0xffffffff)>>>0;
  };
  const views=(length)=>{const bytes=new Uint8Array(length);return [bytes,new DataView(bytes.buffer)];};
  const date=((2026-1980)<<9)|(12<<5)|9;
  const members=[],directory=[];let offset=0,totalCentral=0;
  for(const {name,bytes} of entries){
    const n=encoder.encode(name),crc=crc32(bytes);
    const [local,l]=views(30+n.length);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x0800,true);
    l.setUint16(12,date,true);l.setUint32(14,crc,true);
    l.setUint32(18,bytes.length,true);l.setUint32(22,bytes.length,true);l.setUint16(26,n.length,true);
    local.set(n,30);members.push(local,bytes);
    const [central,c]=views(46+n.length);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);
    c.setUint16(14,date,true);c.setUint32(16,crc,true);
    c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,n.length,true);
    c.setUint32(42,offset,true);central.set(n,46);directory.push(central);
    offset+=local.length+bytes.length;totalCentral+=central.length;
  }
  const [end,e]=views(22);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);
  e.setUint16(10,entries.length,true);e.setUint32(12,totalCentral,true);e.setUint32(16,offset,true);
  return new Blob([...members,...directory,end],{type:'application/zip'});
}

function setupModelPairDownload() {
  const button=$('pairDownload'),save=$('pairSave'),result=$('pairStatus');
  if(!button||!save||!result||!globalThis.crypto?.subtle)return;
  let zipURL=null,active=null;
  button.hidden=false;
  window.addEventListener('pagehide',()=>{
    active?.abort();
    if(zipURL)URL.revokeObjectURL(zipURL);
    zipURL=null;save.hidden=true;save.removeAttribute('href');
  });
  button.addEventListener('click',async()=>{
    if(zipURL){save.click();return;}
    if(active)return;
    active=new AbortController();
    const job=active;
    button.disabled=true;result.classList.remove('error');result.textContent='Загружаем обе модели и проверяем файлы…';
    try{
      const parts=await Promise.all(modelPair.map(async file=>({name:file.name,
        bytes:await readPart(file,job.signal,()=>{})})));
      if(job.signal.aborted)return;
      const note={name:'README-RU.txt',bytes:new TextEncoder().encode(modelPairNote)};
      zipURL=URL.createObjectURL(zipStored([...parts,note]));
      save.href=zipURL;save.download=modelPairName;save.hidden=false;
      result.textContent='Обе версии проверены. Если загрузка не началась, нажмите «Сохранить ZIP».';
      button.textContent='Скачать ZIP ещё раз';save.click();
    }catch(error){
      if(!job.signal.aborted){
        result.classList.add('error');
        result.textContent='ZIP не собран: не удалось получить или проверить одну из моделей. Можно повторить или скачать файлы по отдельности.';
      }
    }finally{
      job.abort();
      if(active===job){active=null;button.disabled=false;}
    }
  });
}
setupModelPairDownload();
