const $ = id => document.getElementById(id);
const create = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

let photos = [], photo = null, selected = null, loading = false;

function writeLocation() {
  const url = new URL(location.href);
  url.searchParams.set('photo', photo.id);
  url.searchParams.set('detail', selected.id);
  history.replaceState(null, '', url);
}

function announce() {
  $('selectionAnnouncement').textContent = `${photo.title}. Деталь ${photo.observations.indexOf(selected) + 1} из ${photo.observations.length}: ${selected.title}. Увеличенный фрагмент и описание открыты ниже.`;
}

function cropForRegion(region, width, height) {
  const [left, top, right, bottom] = region;
  const aspect = 1.5;
  let cropWidth = Math.max((right - left) * 1.45, (bottom - top) * 1.5 * aspect);
  cropWidth = Math.min(cropWidth, width, height * aspect);
  const cropHeight = cropWidth / aspect;
  const x = Math.max(0, Math.min(width - cropWidth, (left + right - cropWidth) / 2));
  const y = Math.max(0, Math.min(height - cropHeight, (top + bottom - cropHeight) / 2));
  return {x, y, width: cropWidth, height: cropHeight};
}

function selectObservation(id, {updateURL = true, notify = true} = {}) {
  selected = photo.observations.find(item => item.id === id) || photo.observations[0];
  const index = photo.observations.indexOf(selected);
  document.querySelectorAll('[data-observation]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.observation === selected.id));
  });
  $('observationTitle').textContent = selected.title;
  $('observationNumber').textContent = `${String(index + 1).padStart(2, '0')} / ${String(photo.observations.length).padStart(2, '0')}`;
  $('observationVisible').textContent = selected.visible;
  $('observationUnknown').textContent = selected.unknown;
  $('observationCompare').href = photo.comparison;
  $('observationCompare').setAttribute('aria-label', `Сверить с 3D: ${photo.title}`);

  const crop = cropForRegion(selected.region, photo.width, photo.height);
  const image = $('observationCrop');
  image.style.width = `${photo.width / crop.width * 100}%`;
  image.style.left = `${-crop.x / crop.width * 100}%`;
  image.style.top = `${-crop.y / crop.height * 100}%`;
  image.alt = `${selected.title}. Увеличенный фрагмент: ${photo.title}.`;
  const nextImage = new URL(photo.fullImage, location.href).href;
  if (image.src !== nextImage) {
    $('cropLoadError').hidden = true;
    image.src = photo.fullImage;
  }
  const [left, top, right, bottom] = selected.region;
  Object.assign($('cropRegion').style, {
    left: `${(left - crop.x) / crop.width * 100}%`,
    top: `${(top - crop.y) / crop.height * 100}%`,
    width: `${(right - left) / crop.width * 100}%`,
    height: `${(bottom - top) / crop.height * 100}%`
  });
  if (updateURL) writeLocation();
  if (notify) announce();
}

function selectPhoto(id, observationId, {updateURL = true, notify = true} = {}) {
  photo = photos.find(item => item.id === id) || photos[0];
  document.querySelectorAll('[data-photo]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.photo === photo.id)));
  $('selectedPhotoTitle').textContent = photo.title;
  $('selectedPhotoCredit').textContent = photo.credit;
  $('selectedPhotoDescription').textContent = photo.description;
  $('selectedPhotoCount').textContent = `${String(photos.indexOf(photo) + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
  $('observationCanvas').style.setProperty('--photo-ratio', `${photo.width} / ${photo.height}`);
  const image = $('observationPhoto');
  image.alt = photo.alt;
  image.src = photo.image;
  $('selectedPhotoOriginal').href = photo.fullImage;
  $('selectedPhotoOriginal').setAttribute('aria-label', `Открыть полный кадр: ${photo.title}`);
  $('selectedPhotoSource').href = photo.source;
  $('selectedPhotoSource').setAttribute('aria-label', photo.sourceLabel);

  const hotspotFragment = document.createDocumentFragment();
  const listFragment = document.createDocumentFragment();
  photo.observations.forEach((item, index) => {
    const hotspot = create('button', 'obs-hotspot');
    hotspot.type = 'button';
    hotspot.dataset.observation = item.id;
    hotspot.setAttribute('aria-label', `Деталь ${index + 1}: ${item.title}. Увеличить фрагмент.`);
    hotspot.setAttribute('aria-controls', 'observationDetail');
    hotspot.setAttribute('aria-pressed', 'false');
    const [left, top, right, bottom] = item.region;
    Object.assign(hotspot.style, {
      left: `${left / photo.width * 100}%`,
      top: `${top / photo.height * 100}%`,
      width: `${(right - left) / photo.width * 100}%`,
      height: `${(bottom - top) / photo.height * 100}%`
    });
    const marker = create('span', '', String(index + 1));
    marker.setAttribute('aria-hidden', 'true');
    hotspot.append(marker);
    hotspotFragment.append(hotspot);

    const choice = create('button', 'obs-detail-choice');
    choice.type = 'button';
    choice.dataset.observation = item.id;
    choice.setAttribute('aria-controls', 'observationDetail');
    choice.setAttribute('aria-pressed', 'false');
    const number = create('span', 'obs-choice-number', String(index + 1).padStart(2, '0'));
    number.setAttribute('aria-hidden', 'true');
    choice.append(number, create('span', '', item.title));
    listFragment.append(choice);
  });
  $('photoHotspots').replaceChildren(hotspotFragment);
  $('detailChoices').replaceChildren(listFragment);
  selectObservation(observationId, {updateURL, notify});
}

function readLocation({notify = false} = {}) {
  const query = new URLSearchParams(location.search);
  selectPhoto(query.get('photo'), query.get('detail'), {updateURL: false, notify});
}

function moveSelection(direction) {
  if (!photo) return;
  const index = photo.observations.indexOf(selected);
  const next = photo.observations[(index + direction + photo.observations.length) % photo.observations.length];
  selectObservation(next.id);
}

function activateObservation(event) {
  const button = event.target.closest('button[data-observation]');
  if (!button || !photo) return;
  selectObservation(button.dataset.observation);
  if (event.detail > 0 && matchMedia('(max-width: 860px)').matches) {
    $('observationDetail').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
}

function navigateButtons(event, selector) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
  const buttons = [...event.currentTarget.querySelectorAll(selector)];
  const focused = buttons.indexOf(document.activeElement);
  if (focused < 0) return;
  let next;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (focused + 1) % buttons.length;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (focused - 1 + buttons.length) % buttons.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else return;
  event.preventDefault();
  buttons[next].focus();
}

function validateData(data) {
  if (!Array.isArray(data.photos) || !data.photos.length) throw new Error('Missing photographs');
  for (const item of data.photos) {
    if (!item.id || !(item.width > 0) || !(item.height > 0) || !item.image || !item.fullImage || !item.comparison || !Array.isArray(item.observations) || !item.observations.length) throw new Error('Incomplete photograph');
    for (const observation of item.observations) {
      const region = observation.region;
      if (!observation.id || !observation.title || !observation.visible || !observation.unknown || !Array.isArray(region) || region.length !== 4 || !region.every(Number.isFinite) || region[0] < 0 || region[1] < 0 || region[2] > item.width || region[3] > item.height || region[0] >= region[2] || region[1] >= region[3]) throw new Error('Invalid observation');
    }
  }
  return data.photos;
}

async function load() {
  if (loading) return;
  loading = true;
  $('observationsLoading').hidden = false;
  $('observationsError').hidden = true;
  $('staticPhotoLinks').hidden = true;
  try {
    const response = await fetch('./data/photo-observations.json');
    if (!response.ok) throw new Error(`Archive data: ${response.status}`);
    photos = validateData(await response.json());
    const choices = document.createDocumentFragment();
    photos.forEach(item => {
      const button = create('button', 'obs-photo-choice');
      button.type = 'button';
      button.dataset.photo = item.id;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-controls', 'observationCanvas');
      const thumb = create('img');
      thumb.src = item.image;
      thumb.alt = '';
      thumb.width = 78;
      thumb.height = 60;
      const labels = create('span');
      labels.append(create('strong', '', item.shortTitle), create('small', '', item.credit));
      button.append(thumb, labels);
      choices.append(button);
    });
    $('photoChoices').replaceChildren(choices);
    readLocation();
    $('observationsContent').hidden = false;
  } catch (error) {
    $('observationsContent').hidden = true;
    $('observationsError').hidden = false;
    $('staticPhotoLinks').hidden = false;
    console.error('Не удалось открыть архивные наблюдения:', error);
  } finally {
    loading = false;
    $('observationsLoading').hidden = true;
  }
}

$('photoChoices').addEventListener('click', event => {
  const button = event.target.closest('[data-photo]');
  if (button) selectPhoto(button.dataset.photo, selected?.id);
});
for (const id of ['photoHotspots', 'detailChoices']) {
  $(id).addEventListener('click', activateObservation);
  $(id).addEventListener('keydown', event => navigateButtons(event, '[data-observation]'));
}
$('photoChoices').addEventListener('keydown', event => navigateButtons(event, '[data-photo]'));
$('previousObservation').addEventListener('click', () => moveSelection(-1));
$('nextObservation').addEventListener('click', () => moveSelection(1));
$('retryObservations').addEventListener('click', load);
$('observationCrop').addEventListener('error', () => { $('cropLoadError').hidden = false; });
$('observationCrop').addEventListener('load', () => { $('cropLoadError').hidden = true; });
window.addEventListener('popstate', () => { if (photos.length) readLocation({notify: true}); });
load();
