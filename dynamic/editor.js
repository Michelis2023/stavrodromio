'use strict';
(function editor() {
const $ = id => document.getElementById(id);
const form = $('article-form');
const editor = $('body-editor');
const issueForm = $('issue-form');
const dialog = $('preview-dialog');
const mediaPanel = $('editor-media-panel');
const mediaList = $('editor-media-items');
const mediaFiles = $('media-files');
const mediaReplace = $('media-replace');
const mediaLink = $('media-link-url');
const inviteCode = new URLSearchParams(window.location.hash.slice(1)).get('invite');
let loginMode = inviteCode ? 'accept' : 'owner';
let state;
let selected;
let initialHtml = '';
let dirty = false;
let busy = false;
let copyDirty = false;
let copyKey = '';
let copyRevision;
let stagedFiles = new WeakMap();
let mediaRows = [];
let replacingMedia = null;
let editingMediaLink = null;
const previewUrls = new Set();
const mediaObjectUrls = new Map();
const capturedPosters = new Map();
let coverVideo = false;
const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Athens'}).format(new Date());
function feedback(message, error = false) {
  $('feedback').textContent = message;
  $('feedback').classList.toggle('error', error);
}
function uploadNotice(message, progress, error = false) {
  const panel = $('upload-status');
  const bar = $('upload-progress');
  panel.hidden = !message;
  panel.classList.toggle('error', error);
  $('upload-message').textContent = message;
  bar.hidden = progress === undefined;
  uploadPercent(progress);
}
function uploadPercent(percent) {
  const bar = $('upload-progress');
  if (percent == null) bar.removeAttribute('value');
  else bar.value = percent;
  $('upload-percent').textContent = percent == null ? '' : percent + '%';
}
async function api(endpoint, data) {
  const response = await fetch('/api/admin/' + endpoint, data === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Object.assign(new Error(error.error || 'Το αίτημα δεν ολοκληρώθηκε.'), { status: response.status });
  }
  return endpoint === 'preview' ? response.text() : response.json();
}
async function uploadFile(file, type, label) {
  if (stagedFiles.has(file)) return stagedFiles.get(file);
  uploadNotice('Μεταφόρτωση αρχείου ' + label, 0);
  const uploadId = await new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.upload.addEventListener('progress', event => {
      if (event.lengthComputable && event.total > 0) uploadPercent(Math.floor(100 * event.loaded / event.total));
    });
    request.upload.addEventListener('load', () => {
      uploadNotice('Το αρχείο στάλθηκε. Αναμονή επιβεβαίωσης για το αρχείο ' + label, null);
    });
    request.addEventListener('load', () => {
      const result = request.response;
      if (request.status >= 200 && request.status < 300 && typeof result?.uploadId === 'string') {
        resolve(result.uploadId);
      } else {
        reject(Object.assign(new Error(result?.error || 'Η μεταφόρτωση δεν ολοκληρώθηκε.'), { status: request.status }));
      }
    });
    request.addEventListener('error', () => reject(new Error('Η σύνδεση διακόπηκε κατά τη μεταφόρτωση. Δοκίμασε ξανά.')));
    request.addEventListener('abort', () => reject(new Error('Η μεταφόρτωση διακόπηκε. Δοκίμασε ξανά.')));
    request.open('POST', '/api/admin/stage-media');
    request.responseType = 'json';
    request.setRequestHeader('Content-Type', type);
    request.send(file);
  });
  stagedFiles.set(file, uploadId);
  return uploadId;
}
function showLogin() {
  $('desk').hidden = true;
  $('mobile-publishing').hidden = true;
  $('mobile-publishing').open = false;
  $('mobile-publishing-text').textContent = '';
  $('login-panel').hidden = false;
  $('login').hidden = loginMode !== 'owner';
  $('team-login').hidden = loginMode !== 'team';
  $('team-accept').hidden = loginMode !== 'accept';
  $('login-heading').textContent = {
    owner: 'Σύνδεση ιδιοκτήτη', team: 'Σύνδεση συνδιαχειριστή', accept: 'Αποδοχή πρόσκλησης',
  }[loginMode];
  const switcher = $('login-switch');
  if (switcher) switcher.textContent = loginMode === 'owner' ? 'Σύνδεση συνδιαχειριστή' : 'Σύνδεση ιδιοκτήτη';
}
async function run(action, button) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  feedback('');
  try { await action(); }
  catch (error) {
    if (error.status === 401 && !$('desk').hidden) showLogin();
    feedback(error.message, true);
  } finally {
    busy = false;
    if (button) button.disabled = false;
  }
}
async function restoreSession() {
  const retry = $('retry-session');
  retry.hidden = true;
  feedback('Έλεγχος αποθηκευμένης σύνδεσης…');
  try {
    activate(await api('state'));
    feedback('');
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      const needsLogin = error.message === 'Χρειάζεται σύνδεση διαχειριστή.';
      feedback(needsLogin ? '' : error.message, !needsLogin);
      return;
    }
    feedback('Ο έλεγχος σύνδεσης δεν ολοκληρώθηκε. Δοκίμασε ξανά σε λίγο.', true);
    retry.hidden = false;
  }
}
function sorted() { return state.articles.slice().sort((a,b) => b.date.localeCompare(a.date)); }
const normalizeSearch = value => value.toLocaleLowerCase('el').normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ').trim();
function articles() {
  const list = $('article-list');
  const query = normalizeSearch($('editor-search').value);
  const matches = sorted().filter(item => !query || normalizeSearch([item.title, item.author, item.byline].join(' ')).includes(query));
  $('editor-empty').hidden = matches.length > 0;
  list.replaceChildren(...matches.map(item => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = item.title;
    b.setAttribute('aria-pressed', String(selected?.id === item.id));
    b.addEventListener('click', () => {
      if (busy || !confirmChange()) return;
      openArticle(item);
      form.elements.title.focus();
    });
    return b;
  }));
}
function confirmChange() { return !dirty || window.confirm('Υπάρχουν μη αποθηκευμένες αλλαγές. Θέλεις να συνεχίσεις;'); }
function mediaRow(kind, title, { src, file } = {}) {
  const element = document.createElement('li');
  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'media-checkbox';
  label.append(checkbox, title);
  const photo = kind === 'cover' || kind === 'gallery';
  const preview = document.createElement('button');
  preview.type = 'button';
  preview.className = 'media-preview secondary';
  preview.setAttribute('aria-label', 'Προεπισκόπηση · ' + title);
  if (photo) {
    const image = document.createElement('img');
    image.src = src || mediaFileUrl(file);
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    preview.append(image);
  } else {
    preview.textContent = 'Προβολή';
  }
  const status = document.createElement('small');
  const header = document.createElement('div');
  header.className = 'media-row-heading';
  header.append(preview, label);
  element.append(header, status);
  const actions = document.createElement('details');
  actions.className = 'media-row-actions';
  const summary = document.createElement('summary');
  summary.textContent = 'Επεξεργασία';
  summary.setAttribute('aria-label', 'Επεξεργασία · ' + title);
  const controls = document.createElement('div');
  controls.className = 'toolbar';
  const row = { element, checkbox, status, actions, kind, title, src, file, removed: false };
  preview.addEventListener('click', () => {
    if (row.kind === 'link') window.open(row.src, '_blank', 'noopener,noreferrer');
    else showMediaPreview(row, photo);
  });
  const quick = document.createElement('div');
  quick.className = 'media-quick';
  row.quick = quick;
  const action = (title, handler, container = controls) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = title;
    button.addEventListener('click', () => { if (!busy) handler(); });
    container.append(button);
    return button;
  };
  if (kind !== 'cover') {
    row.up = action('↑ Πάνω', () => moveMediaRow(row, -1), quick);
    row.down = action('↓ Κάτω', () => moveMediaRow(row, 1), quick);
  }
  if (kind === 'gallery') row.cover = action('Εξώφυλλο', () => chooseCoverPhoto(row), quick);
  if (kind === 'videos') row.cover = action('Στην κορυφή', () => chooseCoverVideo(row), quick);
  action(kind === 'link' ? 'Αλλαγή συνδέσμου' : 'Αντικατάσταση', () => editMediaRow(row));
  action('Αφαίρεση', () => {
    setMediaRemoved(row, true);
    updateMediaActions();
    dirty = true;
  });
  actions.append(summary, controls);
  element.append(quick, actions);
  return row;
}
function mediaFileUrl(file, type = file.type) {
  if (!mediaObjectUrls.has(file)) mediaObjectUrls.set(file, URL.createObjectURL(type === file.type ? file : file.slice(0, file.size, type)));
  return mediaObjectUrls.get(file);
}
function showMediaPreview(row, photo) {
  const item = document.createElement(photo ? 'img' : row.kind === 'audios' ? 'audio' : 'video');
  item.src = row.src || (row.kind === 'audios'
    ? mediaFileUrl(row.file, audioType(row.file)) : mediaFileUrl(row.file));
  if (photo) item.alt = row.title;
  else {
    if (row.kind === 'videos') {
      const poster = selected?.videoPosters?.[row.src] ||
        (row.src === (selected?.videos?.[0] || selected?.video) ? selected?.videoPoster : '');
      if (poster) item.poster = poster;
      item.playsInline = true;
    }
    item.controls = true;
    item.preload = 'metadata';
  }
  $('media-preview-title').textContent = row.title;
  $('media-preview-content').replaceChildren(item);
  $('media-preview-dialog').showModal();
}
$('close-media-preview').addEventListener('click', () => $('media-preview-dialog').close());
$('media-preview-dialog').addEventListener('close', () => $('media-preview-content').replaceChildren());
function updateMediaActions() {
  const active = mediaRows.filter(row => !row.removed);
  const cover = active.find(row => row.kind === 'cover') || active.find(row => row.src && row.src === form.elements.image.value.trim()) ||
    active.find(row => row.kind === 'gallery');
  const video = coverVideo && active.find(row => row.kind === 'videos');
  for (const row of mediaRows) {
    const peers = active.filter(item => item.kind === row.kind);
    const index = peers.indexOf(row);
    row.quick.hidden = row.removed || !row.quick.childElementCount;
    if (row.up) row.up.setAttribute('aria-disabled', String(index <= 0));
    if (row.down) row.down.setAttribute('aria-disabled', String(index < 0 || index === peers.length - 1));
    const chosen = row === cover || row === video;
    if (row.cover) row.cover.setAttribute('aria-pressed', String(chosen && (row.kind === 'videos' || form.elements.hero.checked)));
    row.status.textContent = row.removed ? 'Προς αφαίρεση'
      : chosen ? row === video ? 'Βίντεο στην κορυφή' : 'Εικόνα εξωφύλλου' : '';
  }
  const selectedRows = active.filter(row => row.checkbox.checked);
  const removed = mediaRows.length - active.length;
  $('editor-media-count').textContent = selectedRows.length + ' επιλεγμένα · ' + removed + ' προς αφαίρεση';
  const buttons = mediaPanel.querySelectorAll('[data-media-action]');
  for (const button of buttons) {
    const action = button.dataset.mediaAction;
    button.disabled = action === 'all' ? !active.length : action === 'undo' ? !removed
      : !selectedRows.length;
  }
}
function renderMediaList() {
  mediaList.replaceChildren(...['cover', 'gallery', 'videos', 'audios', 'link'].flatMap(kind => mediaRows.filter(row => row.kind === kind).map(row => row.element)));
  mediaPanel.hidden = !mediaRows.length;
  updateMediaActions();
}
function updateCoverRow() {
  const src = form.elements.image.value.trim();
  mediaRows = mediaRows.filter(row => row.kind !== 'cover' || row.file);
  if (/^(?:\/(?!\/)|https:\/\/)/i.test(src) && !mediaRows.some(row => row.kind === 'gallery' && row.src === src && !row.removed)) {
    mediaRows.unshift(mediaRow('cover', 'Εξώφυλλο', { src }));
  }
  renderMediaList();
}
function showArticleMedia(item) {
  const photos = item?.gallery ?? [];
  const videos = item?.videos ?? (item?.video ? [item.video] : []);
  const links = item?.videoLinks ?? (item?.videoLink ? [item.videoLink] : []);
  mediaRows = [
    ...photos.map((src, index) => mediaRow('gallery', 'Φωτογραφία ' + (index + 1), { src })),
    ...videos.map((src, index) => mediaRow('videos', 'Βίντεο ' + (index + 1), { src })),
    ...(item?.audios ?? []).map((src, index) => mediaRow('audios', 'Αρχείο ήχου ' + (index + 1), { src })),
    ...links.map(src => mediaRow('link', src, { src })),
  ];
  updateCoverRow();
}
const audioMime = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };
const audioAccept = Object.entries(audioMime).flatMap(([extension, type]) => [type, '.' + extension]).join(',');
function audioType(file) {
  const extension = file.name.split('.').at(-1).toLowerCase();
  if (Object.hasOwn(audioMime, extension)) return audioMime[extension];
  if (file.type === 'audio/x-m4a') return audioMime.m4a;
  if (file.type === 'audio/x-wav' || file.type === 'audio/wave') return audioMime.wav;
  return Object.values(audioMime).find(type => type === file.type);
}
function mediaFileKind(file) {
  const kind = audioType(file) ? 'audios' : file.type === 'video/mp4' || /\.mp4$/i.test(file.name) ? 'videos' : 'gallery';
  if (kind === 'gallery') photoType(file);
  const limit = kind === 'gallery' ? 10 : 48;
  if (file.size > limit * 1024 * 1024) throw Error('μέγιστο μέγεθος ' + limit + ' MB');
  if (!file.size) throw Error('το αρχείο είναι κενό');
  return kind;
}
function addMediaFiles() {
  const added = [];
  const rejected = [];
  for (const file of mediaFiles.files) {
    try {
      added.push(mediaRow(mediaFileKind(file), file.name, { file }));
    } catch (error) {
      rejected.push(file.name + ' (' + error.message + ')');
    }
  }
  mediaFiles.value = '';
  if (added.length) {
    mediaRows.push(...added);
    dirty = true;
    renderMediaList();
  }
  $('media-add-error').textContent = rejected.length ? 'Αρχεία που δεν προστέθηκαν · ' + rejected.join(', ') : '';
}
function moveMediaRow(row, direction) {
  const peers = mediaRows.filter(item => !item.removed && item.kind === row.kind);
  const neighbor = peers[peers.indexOf(row) + direction];
  if (!neighbor) return;
  const from = mediaRows.indexOf(row);
  const to = mediaRows.indexOf(neighbor);
  [mediaRows[from], mediaRows[to]] = [mediaRows[to], mediaRows[from]];
  renderMediaList();
  (direction < 0 ? row.up : row.down).focus();
  dirty = true;
}
function chooseCoverPhoto(photo) {
  const current = form.elements.image.value.trim();
  const changed = current ? current !== photo.src : mediaRows.find(row => row.kind === 'gallery' && !row.removed) !== photo;
  if (current && current !== photo.src && !mediaRows.some(row => row.kind === 'gallery' && row.src === current && !row.removed)) {
    const oldCover = mediaRows.find(row => row.kind === 'cover' && row.src === current && !row.removed);
    if (oldCover) mediaRows.push(mediaRow('gallery', 'Προηγούμενο εξώφυλλο', { src: current }));
  }
  form.elements.image.value = '';
  form.elements.hero.checked = true;
  if (changed) {
    form.elements.alt.value = '';
    form.elements.caption.value = '';
  }
  mediaRows = mediaRows.flatMap(row => {
    if (row.kind !== 'cover') return [row];
    return row.file && !row.removed ? [mediaRow('gallery', row.file.name, { file: row.file })] : [];
  });
  mediaRows.splice(mediaRows.indexOf(photo), 1);
  mediaRows.unshift(photo);
  photo.checkbox.checked = false;
  updateCoverRow();
  photo.cover.focus();
  dirty = true;
}
function chooseCoverVideo(row) {
  const index = mediaRows.findIndex(item => item.kind === 'videos' && !item.removed);
  coverVideo = !coverVideo || mediaRows[index] !== row;
  if (coverVideo) {
    mediaRows.splice(mediaRows.indexOf(row), 1);
    mediaRows.splice(index, 0, row);
  }
  renderMediaList();
  row.cover.focus();
  dirty = true;
}
function editMediaRow(row) {
  if (row.kind === 'link') {
    editingMediaLink = row;
    mediaLink.value = row.src;
    mediaLink.setCustomValidity('');
    $('media-add').open = true;
    $('media-link-save').textContent = 'Αποθήκευση συνδέσμου';
    mediaLink.focus();
    return;
  }
  replacingMedia = row;
  mediaReplace.accept = row.kind === 'audios' ? audioAccept
    : row.kind === 'videos' ? 'video/mp4,.mp4' : 'image/jpeg,image/png,image/webp';
  mediaReplace.value = '';
  mediaReplace.click();
}
function saveMediaLink() {
  const value = mediaLink.value.trim();
  if (!value) return;
  let url;
  try { url = new URL(value); } catch { /* handled below */ }
  if (url?.protocol !== 'https:' || url.username || url.password || url.port) {
    const message = 'Βάλε έγκυρο σύνδεσμο με https://.';
    mediaLink.setCustomValidity(message);
    $('media-add').open = true;
    mediaLink.reportValidity();
    throw Error(message);
  }
  const row = mediaRow('link', url.href, { src: url.href });
  const index = mediaRows.indexOf(editingMediaLink);
  if (index < 0) mediaRows.push(row);
  else mediaRows[index] = row;
  resetMediaLink();
  renderMediaList();
  dirty = true;
}
function resetMediaLink() {
  editingMediaLink = null;
  mediaLink.value = '';
  mediaLink.setCustomValidity('');
  $('media-link-save').textContent = 'Προσθήκη συνδέσμου';
}
function setMediaRemoved(row, removed) {
  row.removed = removed;
  row.checkbox.checked = false;
  row.checkbox.disabled = removed;
  row.actions.hidden = removed;
  row.element.classList.toggle('media-removed', removed);
  row.status.textContent = removed ? 'Προς αφαίρεση' : '';
  if (removed && editingMediaLink === row) resetMediaLink();
}
mediaPanel.addEventListener('click', event => {
  const button = event.target.closest('[data-media-action]');
  if (!button || busy) return;
  const active = mediaRows.filter(row => !row.removed);
  const checked = active.filter(row => row.checkbox.checked);
  switch (button.dataset.mediaAction) {
    case 'all':
    case 'none':
      for (const row of active) row.checkbox.checked = button.dataset.mediaAction === 'all';
      break;
    case 'remove':
    case 'keep':
      for (const row of active) {
        if (row.checkbox.checked === (button.dataset.mediaAction === 'remove')) setMediaRemoved(row, true);
      }
      dirty = true;
      break;
    case 'undo':
      mediaRows = mediaRows.filter(row => !row.replaces);
      for (const row of mediaRows) if (row.removed) setMediaRemoved(row, false);
      renderMediaList();
      dirty = true;
      break;
  }
  updateMediaActions();
});
mediaFiles.addEventListener('change', addMediaFiles);
mediaReplace.addEventListener('change', () => {
  const file = mediaReplace.files[0];
  const row = replacingMedia;
  replacingMedia = null;
  if (!file || !row || row.removed) return;
  try {
    const kind = mediaFileKind(file);
    if (kind !== (row.kind === 'cover' ? 'gallery' : row.kind)) throw Error('Διάλεξε αρχείο του ίδιου τύπου.');
    const title = row.kind === 'cover' ? 'Εξώφυλλο · ' + file.name : file.name;
    const replacement = mediaRow(row.kind, title, { file });
    replacement.replaces = row.replaces || row;
    setMediaRemoved(row, true);
    mediaRows.splice(mediaRows.indexOf(row), row.replaces ? 1 : 0, replacement);
    renderMediaList();
    dirty = true;
    feedback('');
  } catch (error) {
    feedback(error.message, true);
  }
});
mediaLink.addEventListener('input', () => mediaLink.setCustomValidity(''));
mediaLink.addEventListener('invalid', () => { $('media-add').open = true; });
mediaLink.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  $('media-link-save').click();
});
$('media-link-save').addEventListener('click', event => run(async () => saveMediaLink(), event.currentTarget));
form.elements.image.addEventListener('change', updateCoverRow);
form.elements.hero.addEventListener('change', updateMediaActions);
let queuedArticle = null;
let section = '';
let selectedIssue = '';
function showSection(value) {
  section = value;
  $('publication-section').value = value;
  form.hidden = !value || value === 'paratiritirio';
  issueForm.hidden = value !== 'paratiritirio';
  if (value === 'istories') $('editor-publication-details').open = true;
}
function openArticle(item = null, queued = null) {
  queuedArticle = queued;
  selected = item;
  form.reset();
  uploadNotice('');
  $('media-add-error').textContent = '';
  $('media-add').open = false;
  $('media-cover-options').open = false;
  replacingMedia = null;
  resetMediaLink();
  for (const url of mediaObjectUrls.values()) URL.revokeObjectURL(url);
  mediaObjectUrls.clear();
  capturedPosters.clear();
  coverVideo = item?.heroVideo === true;
  for (const key of ['title','summary','author','deck','image','alt','caption','storyType','settlement','byline','period']) form.elements[key].value = item?.[key] ?? '';
  if (!item?.author) form.elements.author.value = state.user.name;
  form.elements.author.readOnly = state.user.role !== 'owner';
  form.elements.category.value = item?.sections[0] || '';
  $('editor-publication-details').open = !!(item?.storyType || item?.settlement || item?.byline || item?.period);
  showSection(form.elements.category.value);
  form.elements.date.value = item?.date || today();
  form.elements.hero.checked = item?.hero ?? true;
  showArticleMedia(item);
  form.elements.featured.checked = state.featured === item?.id;
  form.elements.featured.disabled = !!item?.archived;
  editor.innerHTML = item?.body || '';
  initialHtml = editor.innerHTML;
  $('edit-title').textContent = item ? 'Επεξεργασία κειμένου' : 'Νέο κείμενο';
  $('publish').textContent = queued?.kind === 'submission' ? 'Έγκριση και δημοσίευση' : item?.id ? 'Αποθήκευση αλλαγών' : 'Δημοσίευση';
  if ($('save-draft')) $('save-draft').hidden = !!item?.id;
  dirty = false;
  articles();
}
function options(element, title, entries, selected) {
  element.replaceChildren(new Option(title, ''), ...entries.map(item => new Option(item.title,item.id)));
  element.value = selected || '';
}
function openIssue(id) {
  selectedIssue = id || '';
  const item = state.issues.find(i => i.id === id);
  const fields = issueForm.elements;
  fields.title.value = item?.title || '';
  fields.status.value = item?.status || 'pending';
  fields.date.value = item?.date || today();
  fields.article.value = item?.article || '';
  fields.update.value = item?.update || '';
}
function updateIssues(id) {
  options($('issue-select'), 'Νέα υπόθεση', state.issues, id);
  options($('issue-article'), 'Χωρίς σύνδεσμο', sorted());
  openIssue(id);
}
function activate(data) {
  const sameUser = state?.user.role === data.user.role && state.user.id === data.user.id;
  const resume = dirty && sameUser;
  state = data;
  if (!sameUser || !copyDirty) openPageCopy(sameUser ? copyKey : '');
  $('login-panel').hidden = true;
  $('desk').hidden = false;
  $('mobile-publishing-text').textContent = data.mobileHelp || '';
  $('mobile-publishing').hidden = !data.mobileHelp;
  $('editor-role').textContent = (data.user.role === 'owner' ? 'Ιδιοκτήτης' : 'Συνδιαχειριστής') + ' · ' + data.user.name;
  $('traffic-panel').hidden = data.user.role !== 'owner';
  $('traffic-panel').open = false;
  $('traffic-report').replaceChildren();
  $('traffic-status').textContent = '';
  $('team-panel').hidden = data.user.role !== 'owner';
  $('team-panel').open = false;
  clearTeam();
  if ($('moderation') && location.hash === '#moderation') $('moderation').open = true;
  if (resume) {
    articles();
    feedback('Η σύνδεση ανανεώθηκε. Οι αλλαγές διατηρήθηκαν.');
    (issueForm.hidden ? form : issueForm).elements.title.focus();
  } else {
    openArticle();
    updateIssues();
  }
}
function blocks(node) {
  if (node.nodeType === Node.TEXT_NODE) return [node.textContent];
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const raw = node.tagName.toLowerCase();
  if (['script','style','iframe','object'].includes(raw)) return [];
  const tag = raw === 'h1' ? 'h2' : raw === 'font' ? 'span' : raw;
  const children = Array.from(node.childNodes).flatMap(blocks);
  if (!'p div span br hr h2 h3 h4 strong b em i u s ul ol li blockquote a img figure figcaption table thead tbody tr th td dl dt dd details summary sup sub'.split(' ').includes(tag)) return children;
  const block = { tag, children };
  if (tag === 'a') block.href = node.getAttribute('href');
  if (tag === 'img') { block.src = node.getAttribute('src'); block.alt = node.getAttribute('alt'); }
  return [block];
}
function photoType(file) {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file.type;
  const extension = file.name.split('.').at(-1).toLowerCase();
  const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  if (!Object.hasOwn(types, extension)) throw Error('Διάλεξε φωτογραφίες JPG, PNG ή WebP.');
  return types[extension];
}
function payload() {
  saveMediaLink();
  const fields = form.elements;
  const formData = new FormData(form);
  const data = Object.fromEntries(formData);
  const removed = mediaRows.filter(row => row.removed);
  data.removeGallery = removed.filter(row => row.kind === 'gallery' && row.src).map(row => row.src);
  data.removeVideos = removed.filter(row => row.kind === 'videos' && row.src).map(row => row.src);
  data.removeAudios = removed.filter(row => row.kind === 'audios' && row.src).map(row => row.src);
  const active = mediaRows.filter(row => !row.removed);
  data.videoLinks = active.filter(row => row.kind === 'link').map(row => row.src);
  const orderFor = kind => {
    let index = 0;
    return active.filter(row => row.kind === kind).map(row => row.src || index++);
  };
  data.mediaOrder = { gallery: orderFor('gallery'), videos: orderFor('videos'), audios: orderFor('audios') };
  if (removed.some(row => (row.kind === 'cover' || row.kind === 'gallery') && row.src === data.image.trim())) data.image = '';
  data.id = selected?.id;
  data.rev = selected?.rev;
  data.queueId = queuedArticle?.id;
  data.queueRev = queuedArticle?.queueRev;
  data.hero = fields.hero.checked;
  data.heroVideo = coverVideo && active.some(row => row.kind === 'videos');
  data.featured = fields.featured.checked;
  if (!selected?.id || editor.innerHTML !== initialHtml) data.blocks = Array.from(editor.childNodes).flatMap(blocks);
  const filesFor = kind => mediaRows.filter(row => row.kind === kind && row.file && !row.removed).map(row => row.file);
  const [cover] = filesFor('cover');
  const gallery = filesFor('gallery');
  const videos = filesFor('videos');
  const audios = filesFor('audios');
  const photos = cover ? [cover, ...gallery] : gallery;
  if (photos.some(file => file.size > 10 * 1024 * 1024)) throw Error('Κάθε φωτογραφία χωρά έως 10 MB.');
  if (videos.some(file => (!/\.mp4$/i.test(file.name) && file.type !== 'video/mp4') || file.size > 48 * 1024 * 1024)) {
    throw Error('Διάλεξε αρχεία MP4 έως 48 MB το καθένα.');
  }
  photos.forEach(photoType);
  return { data, files: { cover, gallery, videos, audios, posters: [] } };
}
async function mapFiles(files, use) {
  const media = { gallery: [], videos: [], audios: [] };
  if (files.cover) media.cover = await use(files.cover, photoType(files.cover));
  media.posters = [];
  for (const [reference, file] of files.posters) media.posters.push([reference, await use(file, 'image/jpeg')]);
  for (const file of files.gallery) media.gallery.push(await use(file, photoType(file)));
  for (const file of files.videos) media.videos.push(await use(file, 'video/mp4'));
  for (const file of files.audios) media.audios.push(await use(file, audioType(file)));
  return media;
}
async function captureVideoPoster(source) {
  const objectUrl = typeof source === 'string' ? '' : URL.createObjectURL(source);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  let timer;
  let captured = false;
  try {
    return await new Promise(resolve => {
      timer = setTimeout(() => resolve(null), 6500);
      video.addEventListener('error', () => resolve(null), { once:true });
      const sample = document.createElement('canvas');
      sample.width = 32;
      sample.height = 18;
      const probe = sample.getContext('2d', { willReadFrequently: true });
      const times = [0.2, 0.65, 1.2, 2.4];
      let next = 0;
      const capture = () => {
        try {
          if (captured || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
          probe.drawImage(video, 0, 0, sample.width, sample.height);
          const pixels = probe.getImageData(0, 0, sample.width, sample.height).data;
          let lit = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) >= 26) lit++;
          }
          if (lit < sample.width * sample.height / 20) {
            const time = times[next++];
            if (time !== undefined && time < video.duration) video.currentTime = time;
            else resolve(null);
            return;
          }
          captured = true;
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 1200 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(blob => resolve(blob ? new File([blob], 'Καρέ βίντεο.jpg', { type:'image/jpeg' }) : null), 'image/jpeg', 0.85);
        } catch {
          resolve(null);
        }
      };
      video.addEventListener('seeked', capture);
      video.addEventListener('loadeddata', () => { if (!video.seeking) capture(); }, { once:true });
      video.src = objectUrl || source;
    });
  } finally {
    clearTimeout(timer);
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
async function sharingImageFile(file, limit) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return jpeg && jpeg.type === 'image/jpeg' && jpeg.size <= limit
      ? new File([jpeg], file.name.replace(/\.webp$/i, '') + '.jpg', { type:'image/jpeg' })
      : file;
  } finally {
    bitmap.close();
  }
}

async function prepareArticleMedia(data, files) {
  const cover = files.cover || (!data.image ? files.gallery[0] : null);
  if (cover && photoType(cover) === 'image/webp') {
    const jpeg = await sharingImageFile(cover, 10 * 1024 * 1024).catch(() => cover);
    if (files.cover) files.cover = jpeg;
    else files.gallery[0] = jpeg;
  }
  const rows = mediaRows.filter(row => !row.removed && row.kind === 'videos');
  const pending = rows.flatMap((row, index) => {
    if (row.src && (selected?.videoPosters?.[row.src] ||
        (selected?.videoPoster && row.src === (selected.videos?.[0] || selected.video)))) return [];
    if (!row.file && !/^\/uploads\/[a-f0-9]{64}\.mp4$/.test(row.src || '')) return [];
    return [[data.mediaOrder.videos[index], row.src || row.file]];
  });
  if (pending.length) uploadNotice('Ετοιμάζονται οι εικόνες προεπισκόπησης των βίντεο…', null);
  for (let index = 0; index < pending.length; index += 3) {
    const batch = await Promise.all(pending.slice(index, index + 3).map(async ([reference, source]) => {
      const file = capturedPosters.get(source) || await captureVideoPoster(source).catch(() => null);
      if (file) capturedPosters.set(source, file);
      return [reference, file];
    }));
    files.posters.push(...batch.filter(([, file]) => file));
  }
}
function previewFile(file, type) {
  const url = URL.createObjectURL(type === file.type ? file : file.slice(0, file.size, type));
  previewUrls.add(url);
  return url;
}
function clearPreview() {
  for (const url of previewUrls) URL.revokeObjectURL(url);
  previewUrls.clear();
}
async function publishArticle(data, files) {
  await prepareArticleMedia(data, files);
  const count = files.gallery.length + Number(!!files.cover) + files.posters.length + files.videos.length + files.audios.length;
  const submit = async () => {
    let index = 0;
    const stagedMedia = await mapFiles(files, async (file, type) => {
      const label = (++index) + ' από ' + count + ' (' + file.name + ')';
      const uploadId = await uploadFile(file, type, label);
      uploadNotice('Επιβεβαιώθηκαν ' + index + ' από ' + count + ' αρχεία.', 100);
      return uploadId;
    });
    uploadNotice((count ? 'Μεταφορτώθηκαν όλα τα αρχεία. ' : '') + 'Αποθήκευση δημοσίευσης…', null);
    return api('article', { ...data, stagedMedia });
  };
  try {
    return await submit();
  } catch (error) {
    if (error.status !== 410) throw error;
    stagedFiles = new WeakMap();
    return submit();
  }
}

function clearTeam() {
  $('team-controls').hidden = true;
  $('team-invite-result').hidden = true;
  $('team-invite-link').value = '';
  $('team-invite').reset();
  $('team-accounts').replaceChildren();
  $('team-pending').replaceChildren();
  $('team-status').textContent = '';
}
function showTeam(data) {
  $('team-controls').hidden = !data.enabled;
  $('team-status').textContent = data.enabled ? '' : 'Εκκρεμεί η σύνδεση της εφαρμογής GitHub για τις προσκλήσεις.';
  if (!data.enabled) return;
  const date = new Intl.DateTimeFormat('el-GR', { dateStyle: 'medium', timeZone: 'Europe/Athens' });
  function rows(list, pending) {
    if (!list.length) {
      const li = document.createElement('li');
      li.textContent = pending ? 'Καμία ενεργή πρόσκληση.' : 'Κανένας ενεργός συνεργάτης.';
      return [li];
    }
    return list.map(item => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = item.name + ' · ' + item.email + (pending ? ' · Λήγει ' + date.format(item.expires) : '');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = pending ? 'Ακύρωση πρόσκλησης' : 'Ανάκληση πρόσβασης';
      button.addEventListener('click', () => {
        if (!window.confirm((pending ? 'Να ακυρωθεί η πρόσκληση για ' : 'Να ανακληθεί η πρόσβαση του χρήστη ') + item.email + ';')) return;
        run(async () => {
          const next = await api('team-remove', { id: item.id });
          showTeam(next);
          $('team-invite-result').hidden = true;
          $('team-invite-link').value = '';
          $('team-status').textContent = pending ? 'Η πρόσκληση ακυρώθηκε.' : 'Η πρόσβαση ανακλήθηκε.';
        }, button);
      });
      li.append(label, button);
      return li;
    });
  }
  $('team-accounts').replaceChildren(...rows(data.accounts, false));
  $('team-pending').replaceChildren(...rows(data.invites, true));
}
const trafficPanel = $('traffic-panel');
trafficPanel.addEventListener('toggle', async () => {
  if (!trafficPanel.open) return;
  const status = $('traffic-status');
  const output = $('traffic-report');
  status.textContent = 'Φόρτωση της επισκεψιμότητας…';
  output.replaceChildren();
  try {
    const data = await api('traffic');
    if (!trafficPanel.open || state?.user.role !== 'owner') return;
    if (!data.enabled) {
      status.textContent = 'Η μόνιμη αποθήκευση των προβολών δεν έχει ενεργοποιηθεί.';
      return;
    }
    const number = new Intl.NumberFormat('el-GR');
    const date = new Intl.DateTimeFormat('el-GR', { timeZone:'UTC', dateStyle:'medium' });
    const main = document.createElement('h2');
    main.textContent = 'Προβολές τελευταίων 30 ημερών';
    const total = document.createElement('p');
    total.textContent = number.format(data.total) + ' προβολές σελίδων από την ενεργοποίηση του πίνακα.';
    const daily = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Ανάλυση ανά ημέρα';
    const days = document.createElement('ul');
    for (const day of data.days) {
      const item = document.createElement('li');
      item.textContent = date.format(new Date(day.date)) + ' · ' + number.format(day.total);
      days.append(item);
    }
    daily.append(summary,days);
    const top = document.createElement('h2');
    top.textContent = 'Δημοφιλέστερες δημοσιεύσεις';
    const list = document.createElement('ol');
    for (const row of data.articles) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = row.path;
      link.textContent = row.title;
      item.append(link, ' · ' + number.format(row.total) + ' προβολές');
      list.append(item);
    }
    const empty = document.createElement('p');
    empty.textContent = 'Δεν έχουν καταγραφεί ακόμη προβολές δημοσιεύσεων.';
    output.append(main,total,daily,top,data.articles.length ? list : empty);
    status.textContent = '';
  } catch {
    status.textContent = 'Η επισκεψιμότητα δεν είναι διαθέσιμη αυτή τη στιγμή.';
  }
});
const moderation = $('moderation');
if (moderation) {
  const list = $('moderation-list');
  const status = $('moderation-status');
  const refresh = $('refresh-comments');
  function showComments(items) {
    list.replaceChildren();
    status.textContent = items.length ? '' : 'Δεν υπάρχουν σχόλια.';
    for (const item of items.slice().reverse()) {
      const row = document.createElement('article');
      row.className = 'comment-entry';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const article = document.createElement('a');
      article.href = '/article-' + encodeURIComponent(item.article) + '.html';
      article.textContent = state.articles.find(entry => entry.id === item.article)?.title || 'Άνοιγμα άρθρου';
      const info = document.createElement('p');
      info.append(name, ' · ', article);
      const body = document.createElement('p');
      body.textContent = item.body;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = 'Διαγραφή σχολίου';
      remove.addEventListener('click', () => {
        if (!window.confirm('Να διαγραφεί αυτό το σχόλιο;')) return;
        run(async () => {
          showComments((await api('comments', { id: item.id })).items);
          status.textContent = 'Το σχόλιο διαγράφηκε.';
          refresh.focus();
        }, remove);
      });
      row.append(info, body, remove);
      list.append(row);
    }
  }
  const loadComments = () => run(async () => showComments((await api('comments')).items), refresh);
  moderation.addEventListener('toggle', () => { if (moderation.open) loadComments(); });
  refresh.addEventListener('click', loadComments);
}

$('team-panel').addEventListener('toggle', () => {
  if ($('team-panel').open) run(async () => showTeam(await api('team')));
});
$('team-invite').addEventListener('submit', event => {
  event.preventDefault();
  run(async () => {
    const data = await api('team-invite', Object.fromEntries(new FormData(event.target)));
    showTeam(data);
    event.target.reset();
    $('team-invite-link').value = data.link;
    $('team-invite-result').hidden = false;
  }, event.submitter);
});
$('team-copy').addEventListener('click', async () => {
  const link = $('team-invite-link');
  try {
    await navigator.clipboard.writeText(link.value);
    $('team-status').textContent = 'Ο σύνδεσμος αντιγράφηκε.';
  } catch {
    link.select();
    $('team-status').textContent = 'Αντίγραψε τον επιλεγμένο σύνδεσμο.';
  }
});
$('login-switch')?.addEventListener('click', () => {
  if (busy) return;
  loginMode = loginMode === 'owner' ? 'team' : 'owner';
  showLogin();
});
for (const mode of ['team-login', 'team-accept']) {
  $(mode).addEventListener('submit', event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    data.remember = event.target.elements.remember?.checked === true;
    if (mode === 'team-accept') data.code = inviteCode;
    event.target.elements.password.value = '';
    run(async () => {
      await api(mode, data);
      if (mode === 'team-accept') history.replaceState(null, '', location.pathname + location.search);
      loginMode = 'team';
      activate(await api('state'));
    }, event.submitter);
  });
}

$('login').addEventListener('submit', event => {
  event.preventDefault();
  const key = $('key');
  const token = key.value;
  const remember = event.target.elements.remember?.checked === true;
  run(async () => {
    try {
      await api('login', { token, remember });
      activate(await api('state'));
    } finally {
      key.value = '';
    }
  }, event.submitter);
});
$('logout').addEventListener('click', event => {
  if (!confirmChange() || !confirmCopyChange()) return;
  run(async () => {
    await api('logout',{});
    editor.replaceChildren();
    state = null;
    openPageCopy('');
    selected = null;
    dirty = false;
    clearTeam();
    showLogin();
  }, event.currentTarget);
});
$('new-text').addEventListener('click', () => {
  if (busy || !confirmChange()) return;
  openArticle();
  $('publication-section').focus();
});
$('editor-search').addEventListener('input', articles);
$('publication-section').addEventListener('change', event => {
  const value = event.target.value;
  const switchForm = value === 'paratiritirio' || section === 'paratiritirio' || !value;
  if (busy || (switchForm && !confirmChange())) {
    event.target.value = section;
    return;
  }
  if (switchForm) openArticle();
  showSection(value);
  if (value === 'paratiritirio') updateIssues();
  else {
    form.elements.category.value = value;
    if (selected) dirty = true;
  }
});
form.addEventListener('input', event => {
  if (event.target.matches('.media-checkbox')) updateMediaActions();
  else dirty = true;
});
editor.addEventListener('paste', event => {
  event.preventDefault();
  document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
});
editor.addEventListener('drop', event => event.preventDefault());
form.querySelectorAll('[data-format]').forEach(button => {
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => {
    editor.focus();
    let value = button.dataset.value;
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const link = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('a');
    const currentLink = link && editor.contains(link) ? link : null;
    if (button.dataset.format === 'createLink') {
      value = window.prompt('Διεύθυνση συνδέσμου (https://)', currentLink?.getAttribute('href') || '');
      if (!value || !/^(https:\/\/|\/(?!\/))/.test(value)) return;
      if (currentLink) {
        currentLink.setAttribute('href', value);
        dirty = true;
        return;
      }
    }
    if (currentLink && button.dataset.format === 'unlink') {
      const range = document.createRange();
      range.selectNodeContents(currentLink);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    document.execCommand(button.dataset.format, false, value);
    dirty = true;
  });
});
$('preview').addEventListener('click', event => {
  if (!form.reportValidity()) return;
  run(async () => {
    clearPreview();
    const { data, files } = payload();
    try {
      await prepareArticleMedia(data, files);
      const previewMedia = await mapFiles(files, previewFile);
      uploadNotice('');
      $('preview-frame').srcdoc = await api('preview', { ...data, previewMedia });
      dialog.showModal();
    } catch (error) {
      uploadNotice('');
      clearPreview();
      throw error;
    }
  }, event.currentTarget);
});
$('close-preview').addEventListener('click', () => dialog.close());
const editorialQueue = $('editorial-queue');
if (editorialQueue) {
  const status = $('editorial-status');
  function showQueue(items) {
    status.textContent = items.length ? '' : 'Δεν υπάρχουν εκκρεμείς υποβολές ή πρόχειρα.';
    $('editorial-list').replaceChildren(...items.map(item => {
      const row = document.createElement('li');
      const open = document.createElement('button');
      open.type = 'button';
      open.textContent = (item.kind === 'submission' ? 'Υποβολή · ' : 'Πρόχειρο · ') + item.fields.title;
      open.disabled = item.published || item.publishing;
      open.addEventListener('click', () => {
        if (busy || !confirmChange()) return;
        openArticle(item.fields, item);
        form.elements.title.focus();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.disabled = item.publishing && !item.published;
      remove.textContent = item.kind === 'submission' && !item.published ? 'Απόρριψη' : 'Αφαίρεση από τη λίστα';
      remove.addEventListener('click', () => {
        if (!window.confirm('Να αφαιρεθεί αυτό το κείμενο από τη λίστα;')) return;
        run(async () => {
          const data = await api('editorial-queue', { id: item.id, queueRev: item.queueRev });
          if (queuedArticle?.id === item.id) openArticle();
          showQueue(data.items);
        }, remove);
      });
      row.append(open, remove);
      return row;
    }));
  }
  const refresh = async () => {
    status.textContent = 'Φόρτωση…';
    try { showQueue((await api('editorial-queue')).items); }
    catch (error) { status.textContent = error.message; }
  };
  editorialQueue.addEventListener('toggle', () => { if (editorialQueue.open) void refresh(); });
  $('refresh-editorial').addEventListener('click', refresh);
  $('save-draft').addEventListener('click', event => {
    if (!form.reportValidity()) return;
    run(async () => {
      const { data, files } = payload();
      if (files.cover || files.gallery.length || files.videos.length || files.audios.length) {
        throw Error('Για αποθήκευση πρόχειρου αφαίρεσε τα τοπικά αρχεία. Μπορείς να τα προσθέσεις ξανά στη δημοσίευση.');
      }
      queuedArticle = { ...queuedArticle, kind: queuedArticle?.kind || 'draft', ...await api('draft', data) };
      dirty = false;
      feedback('Το πρόχειρο αποθηκεύτηκε.');
      if (editorialQueue.open) await refresh();
    }, event.currentTarget);
  });
}
dialog.addEventListener('close', () => {
  $('preview-frame').removeAttribute('srcdoc');
  clearPreview();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  run(async () => {
    const selectedIssue = $('issue-select').value;
    const controls = [...form.children].filter(element => element.id !== 'upload-status' && !element.inert);
    try {
      const { data, files } = payload();
      for (const control of controls) control.inert = true;
      state = await publishArticle(data, files);
    } catch (error) {
      uploadNotice(error.message, undefined, true);
      throw error;
    } finally {
      for (const control of controls) control.inert = false;
    }
    openArticle(state.articles.find(a => a.id === state.id));
    if (editorialQueue?.open) $('refresh-editorial').click();
    updateIssues(selectedIssue);
    uploadNotice('Το άρθρο αποθηκεύτηκε.');
    feedback('Το άρθρο αποθηκεύτηκε. ');
    const a = document.createElement('a');
    a.href = state.path;
    a.textContent = 'Δες τη δημοσίευση';
    const share = document.createElement('a');
    share.href = '/koinopoiisi/facebook/' + encodeURIComponent(state.id);
    share.textContent = 'Κοινοποίηση στο Facebook';
    share.target = '_blank';
    share.rel = 'noopener';
    $('feedback').append(a, ' · ', share);
  }, event.submitter);
});
$('issue-select').addEventListener('change', event => {
  if (busy || !confirmChange()) {
    event.currentTarget.value = selectedIssue;
    return;
  }
  openIssue(event.currentTarget.value);
  dirty = false;
});
issueForm.addEventListener('input', event => {
  if (event.target.id !== 'issue-select') dirty = true;
});
issueForm.addEventListener('submit', event => {
  event.preventDefault();
  run(async () => {
    const data = Object.fromEntries(new FormData(issueForm));
    const issue = state.issues.find(i => i.id === $('issue-select').value);
    data.id = issue?.id;
    data.rev = issue?.rev;
    state = await api('issue',data);
    updateIssues(state.id);
    dirty = false;
    feedback('Η ενημέρωση αποθηκεύτηκε στο Παρατηρητήριο.');
  }, event.submitter);
});
const copyForm = $('page-copy-form');
const copySelect = $('page-copy-select');
const copyFields = $('page-copy-fields');
const copyStatus = $('page-copy-status');
function openPageCopy(key) {
  copyKey = key;
  copyDirty = false;
  copySelect.value = key;
  const page = state?.pages?.[key];
  copyRevision = page?.rev;
  copyFields.replaceChildren(...(page?.fields ?? []).map(field => {
    const label = document.createElement('label');
    label.textContent = field.label;
    const input = document.createElement(field.type === 'textarea' ? 'textarea' : 'input');
    if (field.type === 'textarea') input.rows = 3;
    else input.type = field.type === 'url' ? 'text' : field.type;
    if (field.type === 'url') input.inputMode = 'url';
    input.name = field.name;
    input.required = field.type !== 'url';
    input.maxLength = field.type === 'textarea' ? 6000 : field.type === 'url' ? 1600 : 240;
    input.value = field.value;
    label.append(input);
    return label;
  }));
  $('page-copy-actions').hidden = !page;
  if (page) $('page-copy-view').href = page.path;
  copyStatus.textContent = '';
}
const confirmCopyChange = () => !copyDirty || window.confirm('Υπάρχουν μη αποθηκευμένες αλλαγές στη σελίδα. Θέλεις να συνεχίσεις;');
copySelect.addEventListener('change', () => {
  if (busy || !confirmCopyChange()) { copySelect.value = copyKey; return; }
  openPageCopy(copySelect.value);
});
copyFields.addEventListener('input', () => { copyDirty = true; });
$('page-copy-discard').addEventListener('click', event => {
  if (!confirmCopyChange()) return;
  run(async () => {
    const latest = await api('state');
    state.pages = latest.pages;
    openPageCopy(copyKey);
  }, event.currentTarget);
});
copyForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!copyKey) return;
  run(async () => {
    const key = copyKey;
    const values = Object.fromEntries(new FormData(copyForm));
    copyForm.inert = true;
    try {
      state.pages[key] = await api('page-copy', { key, values, rev: copyRevision });
      openPageCopy(key);
      copyStatus.textContent = 'Οι αλλαγές δημοσιεύτηκαν.';
    } catch (error) {
      copyStatus.textContent = error.message;
      throw error;
    } finally {
      copyForm.inert = false;
    }
  }, event.submitter);
});
window.addEventListener('beforeunload', event => {
  if (dirty || copyDirty) { event.preventDefault(); event.returnValue = true; }
});
$('retry-session').addEventListener('click', restoreSession);
if (inviteCode) showLogin();
else void restoreSession();
})();
