// A folder belongs to this browser profile and this installation of the lab.
const namespace = 'mobot-lab:' + new URL('./', import.meta.url).pathname;
const scope = document.getElementById('folderScope');
const note = document.getElementById('personalNote');
const noteState = document.getElementById('noteState');
const downloadNote = document.getElementById('downloadNote');
const files = document.getElementById('personalFiles');
const fileState = document.getElementById('fileState');
const fileList = document.getElementById('personalFileList');
const unsavedNotes = new Map();
const noteKey = folder => namespace + ':note:' + folder;
const sizeFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
let database;
let listRequest = 0;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function loadNote() {
  const key = noteKey(scope.value);
  if (unsavedNotes.has(key)) {
    note.value = unsavedNotes.get(key);
    noteState.textContent = 'Заметка только в этой вкладке. Сохраните TXT.';
  } else {
    try {
      note.value = localStorage.getItem(key) || '';
      noteState.textContent = note.value ? 'Сохранено в этом браузере' : 'Заметка сохраняется автоматически';
    } catch {
      note.value = '';
      noteState.textContent = 'Хранилище недоступно. Можно скачать TXT.';
    }
  }
  downloadNote.disabled = !note.value;
}

note.addEventListener('input', () => {
  const key = noteKey(scope.value);
  downloadNote.disabled = !note.value;
  try {
    if (note.value) localStorage.setItem(key, note.value);
    else localStorage.removeItem(key);
    unsavedNotes.delete(key);
    noteState.textContent = note.value ? 'Сохранено в этом браузере' : 'Заметка очищена';
  } catch {
    unsavedNotes.set(key, note.value);
    noteState.textContent = 'Заметка только в этой вкладке. Сохраните TXT.';
  }
});

window.addEventListener('storage', event => {
  if (event.key === noteKey(scope.value) || event.key === null) loadNote();
});
downloadNote.addEventListener('click', () => {
  download(new Blob([note.value], {type: 'text/plain;charset=utf-8'}), 'mobot-' + scope.value + '.txt');
});

// Resolve writes on commit so the list never announces a rolled-back attachment.
function transact(mode, work) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction('files', mode);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    let request;
    try {
      request = work(tx.objectStore('files'));
    } catch (error) {
      tx.abort();
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(request?.result);
  });
}

function readableSize(bytes) {
  if (bytes < 1000) return bytes + ' Б';
  if (bytes < 1000000) return sizeFormat.format(bytes / 1000) + ' КБ';
  return sizeFormat.format(bytes / 1000000) + ' МБ';
}

function fileRow(record) {
  const row = document.createElement('li');
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'file-name';
  open.textContent = record.name;
  open.setAttribute('aria-label', 'Скачать файл ' + record.name);
  open.addEventListener('click', () => download(record.blob, record.name));
  const size = document.createElement('span');
  size.className = 'file-size';
  size.textContent = readableSize(record.blob.size);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Удалить';
  remove.setAttribute('aria-label', 'Удалить файл ' + record.name);
  remove.addEventListener('click', async () => {
    if (!window.confirm('Удалить «' + record.name + '» из этой папки?')) return;
    try {
      await transact('readwrite', store => store.delete(record.id));
      if (scope.value === record.scope) {
        await showFiles('Файл удалён');
        files.focus();
      }
    } catch {
      if (scope.value === record.scope) fileState.textContent = 'Удалить файл не удалось.';
    }
  });
  row.append(open, size, remove);
  return row;
}

async function showFiles(message) {
  if (!database) return;
  const current = ++listRequest;
  const folder = scope.value;
  try {
    const records = await transact('readonly', store => store.index('scope').getAll(folder));
    if (current !== listRequest) return;
    fileList.replaceChildren(...records.map(fileRow));
    fileState.textContent = message || (records.length ? 'Файлов в папке — ' + records.length : 'Пока нет файлов');
  } catch {
    if (current === listRequest) fileState.textContent = 'Не удалось прочитать вложения.';
  }
}

files.addEventListener('change', async () => {
  const selected = Array.from(files.files);
  if (!selected.length) return;
  const folder = scope.value;
  files.value = '';
  fileState.textContent = 'Сохраняем вложения…';
  try {
    await transact('readwrite', store => {
      for (const file of selected) store.add({scope: folder, name: file.name, blob: file});
    });
    if (scope.value === folder) await showFiles('Добавлено файлов — ' + selected.length);
  } catch {
    if (scope.value === folder) fileState.textContent = 'Не удалось сохранить вложения. Проверьте свободное место и повторите.';
  }
});

// Keep each tab on its own working folder across reloads.
const currentFolderKey = namespace + ':current-folder';
try {
  const saved = sessionStorage.getItem(currentFolderKey);
  if (Array.from(scope.options).some(option => option.value === saved)) scope.value = saved;
} catch { /* The selector still works for this visit. */ }

scope.addEventListener('change', () => {
  try { sessionStorage.setItem(currentFolderKey, scope.value); } catch { /* In-memory selection remains usable. */ }
  loadNote();
  fileList.replaceChildren();
  if (database) {
    fileState.textContent = 'Открываем папку…';
    showFiles();
  }
});
loadNote();
document.getElementById('personalTools').hidden = false;

function openFiles() {
  try {
    const request = indexedDB.open(namespace + ':attachments', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('files', {keyPath: 'id', autoIncrement: true});
      store.createIndex('scope', 'scope');
    };
    request.onerror = () => { fileState.textContent = 'Браузер не разрешил хранить вложения.'; };
    request.onblocked = () => { fileState.textContent = 'Закройте другие вкладки лаборатории, чтобы открыть вложения.'; };
    request.onsuccess = () => {
      database = request.result;
      database.onversionchange = () => {
        database.close();
        database = undefined;
        files.disabled = true;
        ++listRequest;
        fileList.replaceChildren();
        fileState.textContent = 'Обновите страницу, чтобы открыть вложения.';
      };
      files.disabled = false;
      showFiles();
      window.addEventListener('focus', () => showFiles());
    };
  } catch {
    fileState.textContent = 'В этом браузере хранилище вложений недоступно.';
  }
}
openFiles();
