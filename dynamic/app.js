'use strict';

const storySubmission = document.querySelector('#story-submission');
if (storySubmission) {
  const status = document.querySelector('#story-submission-status');
  const submit = storySubmission.querySelector('button');
  let submissionId;
  storySubmission.addEventListener('input', () => { submissionId = undefined; });
  storySubmission.addEventListener('submit', async event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(storySubmission));
    submissionId ??= crypto.randomUUID().replace(/-/g, '');
    const id = submissionId;
    submit.disabled = true;
    status.textContent = 'Αποστολή…';
    try {
      const response = await fetch(storySubmission.action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Η αποστολή δεν ολοκληρώθηκε.');
      if (submissionId === id) {
        storySubmission.reset();
        submissionId = undefined;
      }
      status.textContent = 'Η ιστορία παραλήφθηκε και περιμένει έγκριση.';
    } catch (error) {
      status.textContent = error.message || 'Η αποστολή δεν ολοκληρώθηκε. Δοκιμάστε ξανά.';
    } finally {
      submit.disabled = false;
    }
  });
}

const villageWeather = document.querySelector('[data-village-weather]');
if (villageWeather) {
  const labels = new Map([
    [0,'Αίθριος ουρανός'], [1,'Κυρίως αίθριος ουρανός'], [2,'Μερική νέφωση'], [3,'Συννεφιά'],
    [45,'Ομίχλη'], [48,'Ομίχλη με πάχνη'], [51,'Ασθενής ψιχάλα'], [53,'Ψιχάλα'], [55,'Έντονη ψιχάλα'],
    [56,'Παγωμένη ψιχάλα'], [57,'Παγωμένη ψιχάλα'], [61,'Ασθενής βροχή'], [63,'Βροχή'], [65,'Ισχυρή βροχή'],
    [66,'Παγωμένη βροχή'], [67,'Παγωμένη βροχή'], [71,'Ασθενής χιονόπτωση'], [73,'Χιονόπτωση'],
    [75,'Έντονη χιονόπτωση'], [77,'Χιονόκοκκοι'], [80,'Ασθενείς μπόρες'], [81,'Μπόρες'], [82,'Ισχυρές μπόρες'],
    [85,'Μπόρες χιονιού'], [86,'Ισχυρές μπόρες χιονιού'], [95,'Καταιγίδα'], [96,'Καταιγίδα με χαλάζι'], [99,'Καταιγίδα με χαλάζι'],
  ]);
  const weatherQuery = new URLSearchParams({
    latitude:37.704671, longitude:21.951611, current:'temperature_2m,weather_code', timezone:'Europe/Athens', forecast_days:1,
  });
  const getWeather = (url, timeout = 7000) => fetch(url, { signal:AbortSignal.timeout(timeout), cache:"no-store" })
    .then(response => {
      if (!response.ok) throw new Error('Weather unavailable');
      return response.json();
    });
  const step = 15 * 60_000;
  const delay = 60_000;
  let lastRequest = 0;
  let timer;
  let pending = false;
  let lastReading;
  const weatherSource = villageWeather.parentElement.querySelector('.village-weather-source');

  async function refreshWeather() {
    if (pending) return;
    pending = true;
    lastRequest = Date.now();
    try {
      const reading = await getWeather('https://api.open-meteo.com/v1/forecast?' + weatherQuery)
        .then(({ current }) => {
          if (!Number.isFinite(current?.temperature_2m) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(current.time)) {
            throw new Error('Incomplete weather data');
          }
          return { temperature:current.temperature_2m, label:labels.get(current.weather_code) || 'Συνθήκες άγνωστες', time:current.time.slice(11) };
        })
        .catch(() => getWeather('/api/weather/stavrodromi', 12000));
      if (!Number.isFinite(reading?.temperature) || typeof reading.label !== 'string' || typeof reading.time !== 'string') {
        throw new Error('Incomplete weather data');
      }
      const degrees = document.createElement('strong');
      degrees.textContent = new Intl.NumberFormat('el-GR', { maximumFractionDigits:1 }).format(reading.temperature) + ' °C';
      const backup = reading.source === 'met-norway';
      weatherSource.href = backup ? 'https://www.met.no/en' : 'https://open-meteo.com/';
      weatherSource.textContent = backup ? 'MET Norway (CC BY 4.0)' : 'Open-Meteo';
      lastReading = (backup ? ' · Πρόγνωση · ' : ' · ') + reading.label + ' · ' + reading.time;
      villageWeather.replaceChildren(degrees, lastReading);
    } catch {
      const degrees = villageWeather.querySelector('strong');
      if (lastReading && degrees) {
        villageWeather.replaceChildren(degrees, lastReading + ' · Προηγούμενη ενημέρωση');
      } else {
        villageWeather.textContent = 'Τα στοιχεία καιρού δεν είναι προσωρινά διαθέσιμα.';
      }
    } finally {
      pending = false;
    }
  }

  function scheduleWeather() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    const latestSlot = Math.floor((now - delay) / step) * step + delay;
    if (navigator.onLine !== false && lastRequest < latestSlot) refreshWeather();
    timer = setTimeout(scheduleWeather, latestSlot + step - now);
  }

  if (navigator.onLine === false) {
    villageWeather.textContent = 'Τα στοιχεία καιρού δεν είναι προσωρινά διαθέσιμα.';
  }
  scheduleWeather();
  document.addEventListener('visibilitychange', scheduleWeather);
  window.addEventListener('online', () => { if (!document.hidden) refreshWeather(); });
}

const connection = navigator.connection;
if (!connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType)) {
  const prefetched = new Set();
  const prefetch = event => {
    if (event.type === 'pointerover' && event.pointerType !== 'mouse') return;
    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.target || anchor.hasAttribute('download') || prefetched.size >= 6) return;
    const url = new URL(anchor.href);
    if (url.origin !== location.origin || url.search || url.hash || url.pathname === location.pathname ||
        !/^\/(?:arxeio|paratiritirio|(?:reportaz|history|laografia|autodioikisi|article-[a-z0-9-]+)\.html)?$/.test(url.pathname) ||
        prefetched.has(url.href)) return;
    prefetched.add(url.href);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = url.href;
    document.head.append(hint);
  };
  document.addEventListener('pointerover', prefetch);
  document.addEventListener('focusin', prefetch);
}

for (const button of document.querySelectorAll('[data-video-embed]')) {
  button.hidden = false;
  button.addEventListener('click', () => {
    const player = document.createElement('iframe');
    player.className = 'article-external-video';
    player.dataset.provider = button.dataset.provider;
    player.title = 'Βίντεο: ' + button.dataset.videoTitle;
    player.allow = 'encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.tabIndex = 0;
    player.src = button.dataset.videoEmbed;
    button.hidden = true;
    button.after(player);
    player.focus();
  });
}

const readerSearch = document.querySelector('[data-reader-search]');
if (readerSearch) {
  const field = readerSearch.elements.q;
  const summary = document.querySelector('[data-reader-search-status]');
  const cards = [...document.querySelectorAll('main .cards .card')];
  const filters = [...document.querySelectorAll('.filters a')].map(link => ({ link, url: new URL(link.href) }));
  const normalize = value => value.toLocaleLowerCase('el').normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ').trim();
  function filter() {
    const q = (new URL(location.href).searchParams.get('q') || '').slice(0, 100);
    const match = normalize(q);
    field.value = q;
    let found = 0;
    for (const card of cards) {
      const title = card.querySelector('h3').textContent;
      const description = card.querySelector('p')?.textContent || '';
      card.hidden = !normalize(title + ' ' + description).includes(match);
      if (!card.hidden) found++;
    }
    summary.hidden = !q;
    summary.textContent = 'Αποτελέσματα για «' + q + '» (' + found + ')';
    for (const { link, url } of filters) {
      if (q) url.searchParams.set('q', q);
      else url.searchParams.delete('q');
      link.href = url.href;
    }
  }
  readerSearch.addEventListener('submit', event => {
    event.preventDefault();
    const url = new URL(location.href);
    if (field.value.trim()) url.searchParams.set('q', field.value.trim());
    else url.searchParams.delete('q');
    history.pushState(null, '', url);
    filter();
  });
  window.addEventListener('popstate', filter);
  filter();
}

for (const panel of document.querySelectorAll('[data-article-share]')) {
  const address = panel.querySelector('input');
  const share = panel.querySelector('[data-native-share]');
  const copy = panel.querySelector('[data-copy-link]');
  const retry = panel.querySelector('[data-retry-share]');
  const status = panel.querySelector('[role="status"]');
  const shareData = () => ({ title: panel.dataset.title, url: address.value });
  if (typeof navigator.share === 'function') {
    share.hidden = false;
    share.addEventListener('click', async () => {
      status.textContent = '';
      try {
        await navigator.share(shareData());
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Χρησιμοποίησε την αντιγραφή συνδέσμου για κοινοποίηση.';
      }
    });
  }
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.value);
      status.textContent = 'Ο σύνδεσμος αντιγράφηκε.';
    } catch {
      address.focus();
      address.select();
      status.textContent = 'Αντίγραψε τον επιλεγμένο σύνδεσμο.';
    }
  });
  if (!panel.dataset.shareEndpoint) {
    share.disabled = copy.disabled = false;
    continue;
  }
  let pending = false;
  async function prepareLink() {
    if (!panel.open || pending) return;
    pending = true;
    let ready = false;
    address.value = '';
    address.disabled = share.disabled = copy.disabled = true;
    if (retry) retry.hidden = true;
    status.textContent = 'Ετοιμάζεται η προεπισκόπηση του άρθρου…';
    try {
      for (let attempt = 0; attempt < 13 && panel.open; attempt++) {
        const result = await fetch(panel.dataset.shareEndpoint, { signal: AbortSignal.timeout?.(8000) });
        if (result.status === 202 || result.status >= 500) {
          if (attempt < 12) await new Promise(resolve => setTimeout(resolve, 4000));
          continue;
        }
        if (!result.ok) break;
        const { url } = await result.json();
        if (!url) break;
        address.value = url;
        ready = true;
        break;
      }
    } catch {
      // Keep sharing disabled until the preview service responds successfully.
    } finally {
      pending = false;
      address.disabled = share.disabled = copy.disabled = !ready || !panel.open;
      if (ready && typeof navigator.canShare === 'function') share.hidden = !navigator.canShare(shareData());
      if (retry) retry.hidden = ready;
      status.textContent = ready || !panel.open ? '' : 'Η προεπισκόπηση δεν είναι ακόμη έτοιμη.';
    }
  }
  panel.addEventListener('toggle', () => {
    if (panel.open) return prepareLink();
    address.disabled = share.disabled = copy.disabled = true;
    address.value = '';
  });
  retry?.addEventListener('click', prepareLink);
  prepareLink();
}

for (const section of document.querySelectorAll('[data-comments]')) {
  const form = section.querySelector('[data-comment-form]');
  const list = section.querySelector('[data-comment-list]');
  const status = section.querySelector('[data-comment-status]');
  const submit = form.querySelector('button');
  const login = section.querySelector('[data-comment-login]');
  const verify = section.querySelector('[data-comment-verify]');
  const readerLabel = section.querySelector('[data-comment-reader]');
  const google = section.querySelector('[data-comment-google]');
  const date = new Intl.DateTimeFormat('el-GR', { dateStyle: 'medium', timeZone: 'Europe/Athens' });
  let submissionId;

  function show(items) {
    list.replaceChildren();
    if (!items.length) list.textContent = 'Δεν υπάρχουν ακόμη σχόλια.';
    for (const item of items) {
      const row = document.createElement('article');
      row.className = 'comment-entry';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const time = document.createElement('time');
      time.dateTime = item.created;
      time.textContent = date.format(new Date(item.created));
      const body = document.createElement('p');
      body.textContent = item.body;
      row.append(name, time, body);
      list.append(row);
    }
  }
  function reader(name) {
    form.hidden = !!readerLabel && !name;
    if (!readerLabel) return;
    if (google) google.hidden = !!name;
    if (login) login.hidden = !!name;
    if (verify) verify.hidden = true;
    readerLabel.hidden = !name;
    readerLabel.querySelector('span').textContent = name || '';
  }
  async function commentRequest(url, data) {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error || 'Η αποστολή δεν ολοκληρώθηκε.'), { status: response.status });
    return result;
  }
  if (login) {
    let challenge;
    function authAction(form, action) {
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const button = event.submitter || form.querySelector('[type="submit"]');
        button.disabled = true;
        try {
          await action(Object.fromEntries(new FormData(form)));
        } catch (error) {
          status.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      });
    }
    authAction(login, async data => {
      status.textContent = 'Αποστολή κωδικού…';
      ({ challenge } = await commentRequest('/api/comments/auth/request', data));
      login.hidden = true;
      verify.hidden = false;
      verify.elements.code.focus();
      status.textContent = 'Έλεγξε το email σου και γράψε τον εξαψήφιο κωδικό.';
    });
    authAction(verify, async data => {
      const result = await commentRequest('/api/comments/auth/verify', { ...data, challenge });
      login.reset();
      verify.reset();
      reader(result.reader);
      form.elements.body.focus();
      status.textContent = 'Συνδέθηκες για να σχολιάσεις.';
    });
    verify.querySelector('[data-comment-back]').addEventListener('click', () => {
      verify.reset();
      reader(null);
      login.elements.email.focus();
      status.textContent = '';
    });
  }
  if (readerLabel) {
    readerLabel.querySelector('button').addEventListener('click', async () => {
      try {
        await commentRequest('/api/comments/auth/logout', {});
        reader(null);
        status.textContent = 'Αποσυνδέθηκες.';
      } catch (error) {
        status.textContent = error.message;
      }
    });
  }
  const endpoint = section.dataset.comments;
  if (!readerLabel) reader(null);
  status.textContent = 'Φόρτωση σχολίων…';
  const loaded = fetch(endpoint).then(async response => {
    if (!response.ok) throw new Error();
    const result = await response.json();
    show(result.items);
    reader(result.reader);
    status.textContent = google && new URLSearchParams(location.search).get('comment-login') === 'failed'
      ? 'Η σύνδεση Google δεν ολοκληρώθηκε. Δοκίμασε ξανά.' : '';
  }).catch(() => {
    reader(null);
    status.textContent = 'Τα σχόλια δεν φορτώθηκαν. Δοκίμασε ανανέωση της σελίδας.';
  });

  form.addEventListener('input', () => { submissionId = undefined; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    const fields = new FormData(form);
    submissionId ??= crypto.randomUUID().replace(/-/g, '');
    const id = submissionId;
    status.textContent = 'Αποστολή σχολίου…';
    try {
      await loaded;
      const result = await commentRequest(endpoint, { ...Object.fromEntries(fields), id });
      show(result.items);
      if (submissionId === id) {
        form.elements.body.value = '';
        submissionId = undefined;
      }
      status.textContent = 'Το σχόλιό σου δημοσιεύτηκε.';
    } catch (error) {
      if (error.status === 401 && readerLabel) reader(null);
      status.textContent = error.message || 'Η αποστολή δεν ολοκληρώθηκε. Δοκίμασε ξανά.';
    } finally {
      submit.disabled = false;
    }
  });
}

const install = document.querySelector('#install-app');
const installed = document.querySelector('#installed-app');
if (install && installed) {
  let prompt;
  installed.hidden = !(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event;
    install.hidden = false;
  });
  install.addEventListener('click', async () => {
    const current = prompt;
    prompt = undefined;
    install.hidden = true;
    if (current) await current.prompt();
  });
  window.addEventListener('appinstalled', () => {
    install.hidden = true;
    installed.textContent = 'Η εφαρμογή προστέθηκε στην αρχική οθόνη.';
    installed.hidden = false;
  });
}

const popularArticles = document.querySelector('[data-popular-articles]');
if (popularArticles) {
  fetch('/api/popular', { signal:AbortSignal.timeout(8000) })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (!data?.articles.length) return;
      const list = popularArticles.querySelector('ol');
      for (const article of data.articles) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        link.href = article.path;
        link.textContent = article.title;
        row.append(link);
        list.append(row);
      }
      popularArticles.hidden = false;
    }).catch(() => {});
}

const readingSize = document.querySelector('[data-reading-size]');
if (readingSize) {
  const articleText = document.getElementById(readingSize.getAttribute('aria-controls'));
  const storageKey = 'reading-font-size';
  const sizes = Array.from(readingSize.options, option => option.value);
  try {
    const savedSize = localStorage.getItem(storageKey);
    if (sizes.includes(savedSize)) readingSize.value = savedSize;
  } catch { /* The preference still works when storage is disabled. */ }
  articleText.dataset.readingSize = readingSize.value;
  readingSize.addEventListener('change', () => {
    articleText.dataset.readingSize = readingSize.value;
    try { localStorage.setItem(storageKey, readingSize.value); } catch { /* Storage is optional. */ }
  });
  readingSize.closest('label').hidden = false;
}

(() => {
  const regions = 'article.story, .village-intro-photo';
  const selector = 'img';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  const prepared = new WeakSet();
  const photoControls = new WeakMap();
  let dialog;
  let content;
  let close;
  let trigger;
  let navigation, previous, next, counter;
  let photos = [];
  let photoIndex = 0;
  let gesture;

  function showPhoto(step = 0) {
    if (!photos.length) return;
    const target = photoIndex + step;
    if (target < 0 || target >= photos.length) return;
    photoIndex = target;
    const photo = photos[photoIndex];
    const control = photoControls.get(photo);
    const enlarged = new Image();
    enlarged.src = control instanceof HTMLAnchorElement ? control.href : photo.src || photo.currentSrc;
    enlarged.alt = photo.alt;
    enlarged.referrerPolicy = photo.referrerPolicy;
    enlarged.draggable = false;
    enlarged.className = 'reader-media-slide';
    content.replaceChildren(enlarged);
    counter.textContent = (photoIndex + 1) + ' / ' + photos.length;
    previous.setAttribute('aria-disabled', String(photoIndex === 0));
    next.setAttribute('aria-disabled', String(photoIndex === photos.length - 1));
  }

  function galleryButton(text, label, step) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reader-media-step';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', () => showPhoto(step));
    return button;
  }

  function open(media, control) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'reader-media-dialog';
      dialog.setAttribute('aria-label', 'Μεγάλη προβολή πολυμέσων');
      close = document.createElement('button');
      close.type = 'button';
      close.className = 'reader-media-close';
      close.textContent = 'Κλείσιμο';
      close.addEventListener('click', () => dialog.close());
      content = document.createElement('div');
      content.className = 'reader-media-content';
      navigation = document.createElement('div');
      navigation.className = 'reader-media-navigation';
      navigation.setAttribute('role', 'group');
      navigation.setAttribute('aria-label', 'Πλοήγηση φωτογραφιών');
      previous = galleryButton('←', 'Προηγούμενη φωτογραφία', -1);
      next = galleryButton('→', 'Επόμενη φωτογραφία', 1);
      counter = document.createElement('span');
      counter.setAttribute('aria-live', 'polite');
      navigation.append(previous, counter, next);
      dialog.append(close, content, navigation);
      dialog.addEventListener('keydown', event => {
        if (photos.length < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        showPhoto(event.key === 'ArrowLeft' ? -1 : 1);
      });
      content.addEventListener('pointerdown', event => {
        if (photos.length < 2 || !event.isPrimary || event.button !== 0 ||
            !event.target.matches('.reader-media-slide')) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
        content.setPointerCapture(event.pointerId);
      });
      content.addEventListener('pointerup', event => {
        if (gesture?.id !== event.pointerId) return;
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        gesture = undefined;
        if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.25) showPhoto(dx < 0 ? 1 : -1);
      });
      content.addEventListener('pointercancel', () => { gesture = undefined; });
      document.body.append(dialog);
      dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => {
        content.replaceChildren();
        photos = [];
        gesture = undefined;
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        trigger = undefined;
      });
    }
    photos = [...media.closest(regions).querySelectorAll('img')].filter(photo => photoControls.has(photo));
    photoIndex = photos.indexOf(media);
    navigation.hidden = photos.length < 2;
    showPhoto();
    trigger = control;
    dialog.showModal();
    close.focus();
  }

  function prepare(media) {
    if (prepared.has(media) || !media.closest(regions) || media.closest('.card, button, .reader-media-dialog')) return;
    if (!media.getAttribute('src')) return;
    const link = media.closest('a[href]');
    if (link && link.href !== media.src && !/\.(?:avif|gif|jpe?g|png|webp)(?:[?#]|$)/i.test(link.href)) return;
    const control = link || media;
    photoControls.set(media, control);
    control.classList.add('reader-media-zoom');
    control.setAttribute('aria-haspopup', 'dialog');
    control.setAttribute('aria-label', ['Μεγέθυνση φωτογραφίας', media.alt].filter(Boolean).join(' — '));
    if (!link) {
      control.tabIndex = 0;
      control.setAttribute('role', 'button');
      control.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        open(media, control);
      });
    }
    control.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(media, control);
    });
    prepared.add(media);
  }

  function scan(node) {
    if (!(node instanceof Element) || node.closest('.reader-media-dialog')) return;
    if (node.matches(selector)) prepare(node);
    node.querySelectorAll(selector).forEach(prepare);
  }

  scan(document.body);
  new MutationObserver(records => {
    for (const record of records) record.addedNodes.forEach(scan);
  }).observe(document.body, { childList: true, subtree: true });
})();

(() => {
  const selector = '[data-reader-video-slide]';
  const initialized = new WeakSet();
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  function stopInline(slide) {
    slide.querySelector('video')?.pause();
    slide.querySelector('iframe')?.remove();
    const embed = slide.querySelector('[data-video-embed]');
    if (embed) embed.hidden = false;
    const youtube = slide.querySelector('details[data-youtube]');
    if (youtube) youtube.open = false;
  }

  function button(text, label = text) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = text;
    control.setAttribute('aria-label', label);
    return control;
  }

  function setup(first) {
    if (initialized.has(first) || first.previousElementSibling?.matches(selector)) return;
    const slides = [];
    for (let item = first; item?.matches(selector); item = item.nextElementSibling) slides.push(item);
    if (slides.length < 2) return;
    slides.forEach(item => initialized.add(item));

    const dialog = document.createElement('dialog');
    dialog.className = 'reader-video-fullscreen';
    dialog.setAttribute('aria-label', 'Βίντεο σε πλήρη οθόνη');
    const close = button('Κλείσιμο');
    close.className = 'reader-video-close';
    const stage = document.createElement('div');
    stage.className = 'reader-video-stage';
    const navigation = document.createElement('div');
    navigation.className = 'reader-video-navigation';
    navigation.setAttribute('role', 'group');
    navigation.setAttribute('aria-label', 'Πλοήγηση βίντεο');
    const previous = button('←', 'Προηγούμενο βίντεο');
    const next = button('→', 'Επόμενο βίντεο');
    const position = document.createElement('span');
    position.className = 'reader-video-position';
    position.setAttribute('aria-live', 'polite');
    position.title = 'Σύρετε αριστερά ή δεξιά για αλλαγή βίντεο';
    navigation.append(previous, position, next);
    dialog.append(close, stage, navigation);

    const times = new WeakMap();
    let active = 0;
    let trigger;
    let gesture;

    function clearPlayer() {
      const current = stage.querySelector('video');
      if (current) {
        times.set(slides[active], current.currentTime);
        current.pause();
      }
      stage.replaceChildren();
    }

    function show(index, resume = false) {
      if (index < 0 || index >= slides.length) return;
      clearPlayer();
      active = index;
      const slide = slides[index];
      const original = slide.querySelector('video[controls]');
      const embedded = slide.querySelector('[data-video-embed]')?.dataset.videoEmbed;
      const youtube = slide.querySelector('[data-youtube]')?.dataset.youtube;
      const frame = slide.querySelector('iframe');
      const address = embedded || frame?.src || (youtube ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(youtube) : '');
      stopInline(slide);

      if (original) {
        const video = original.cloneNode(true);
        video.removeAttribute('id');
        video.removeAttribute('autoplay');
        video.playsInline = true;
        video.preload = 'metadata';
        const time = times.get(slide) ?? original.currentTime;
        if (time > 0) video.addEventListener('loadedmetadata', () => {
          if (time < video.duration) video.currentTime = time;
        }, { once: true });
        stage.append(video);
        if (resume) video.play().catch(() => {});
      } else if (address) {
        const player = document.createElement('iframe');
        player.src = address;
        player.title = frame?.title || 'Βίντεο ' + (index + 1);
        player.allow = 'encrypted-media; picture-in-picture; fullscreen';
        player.allowFullscreen = true;
        player.referrerPolicy = 'strict-origin-when-cross-origin';
        stage.append(player);
      }
      position.textContent = 'Βίντεο ' + (index + 1) + ' / ' + slides.length;
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === slides.length - 1));
    }

    function finish() {
      if (document.fullscreenElement === dialog) document.exitFullscreen().catch(() => {});
      dialog.close();
    }

    close.addEventListener('click', finish);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      finish();
    });
    dialog.addEventListener('close', () => {
      clearPlayer();
      gesture = undefined;
      dialog.remove();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    });
    previous.addEventListener('click', () => show(active - 1));
    next.addEventListener('click', () => show(active + 1));
    dialog.addEventListener('keydown', event => {
      if (event.target.closest('video, iframe') || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      event.preventDefault();
      show(active + (event.key === 'ArrowLeft' ? -1 : 1));
    });

    position.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
      position.setPointerCapture(event.pointerId);
    });
    position.addEventListener('pointerup', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      gesture = undefined;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) show(active + (dx < 0 ? 1 : -1));
    });
    position.addEventListener('pointercancel', () => { gesture = undefined; });

    slides.forEach((slide, index) => {
      const open = button('Πλήρης οθόνη', 'Πλήρης οθόνη για το βίντεο ' + (index + 1));
      open.className = 'reader-video-open';
      open.setAttribute('aria-haspopup', 'dialog');
      open.addEventListener('click', () => {
        trigger = open;
        const original = slide.querySelector('video');
        const resume = original && !original.paused;
        if (resume) times.set(slide, original.currentTime);
        slides.filter(item => item !== slide).forEach(stopInline);
        document.body.append(dialog);
        dialog.showModal();
        show(index, resume);
        close.focus();
        dialog.requestFullscreen?.().catch(() => {});
      });
      slide.append(open);
    });
  }

  function scan(node) {
    if (!(node instanceof Element) || node.closest('.reader-video-fullscreen')) return;
    if (node.matches(selector)) setup(node);
    node.querySelectorAll(selector).forEach(setup);
  }

  scan(document.body);
  new MutationObserver(records => {
    for (const record of records) record.addedNodes.forEach(scan);
  }).observe(document.body, { childList: true, subtree: true });
})();
