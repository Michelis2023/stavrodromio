'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('node:http');
const { villageWeather } = require('./weather.cjs');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { randomBytes, createHash, createCipheriv, createDecipheriv, hkdfSync } = require('node:crypto');
const { render, rss, sections, statuses, pageCopy, pageCopyPath, pageCopyKind, siteCopy, articleUrl, articleShareAddress,
  articleVideos, articleAudios, articleLinks, rich, safeUrl, stylesheetVersion, appVersion, editorVersion } = require('./pages.cjs');
const { createTeam } = require('./team.cjs');
const { createComments } = require('./comments.cjs');
const { createTraffic } = require('./traffic.cjs');
const { storyTypes, settlements } = require('./story-fields.cjs');
const { createCommentAuth } = require('./comment-auth.cjs');
const { createGoogleCommentAuth } = require('./comment-google.cjs');
const original = require('./original.json');
const baseline = require('./baseline.json');
const publicSnapshot = require('./public-snapshot.json');
const repo = 'Michelis2023/stavrodromio';
const branch = 'stavrodromio-content';
const raw = 'https://raw.githubusercontent.com/' + repo + '/' + branch;
const repoApi = '/repos/' + repo;
const shareOrigin = 'https://stavrodromio-koinotita-share.onrender.com';
const sourceRoot = path.resolve(__dirname, '..');
const local = process.env.STAVRODROMIO_TEST_FILE;
const readerBackend = local ? process.env.STAVRODROMIO_READER_BACKEND : '';
const newsletterConfig = process.env.STAVRODROMIO_NEWSLETTER_ACTION || '';
const newsletterAction = /^https:\/\/api\.follow\.it\/subscription-form\/[A-Za-z0-9+\/_=-]+\/\d+$/.test(newsletterConfig) ? newsletterConfig : '';
const secure = !!process.env.RENDER || process.env.PUBLIC_ORIGIN?.startsWith('https:');
const team = createTeam({ repoApi, repository: 'stavrodromio', local });
const sessions = new Map();
const attempts = new Map();
const maxAge = 6 * 3600;
const rememberedAge = 90 * 24 * 3600;
const sessionRoot = process.env.STAVRODROMIO_TEAM_KEY || '';
const sessionCookieKey = (secure || local) && /^[a-f0-9]{64}$/i.test(sessionRoot)
  ? hkdfSync('sha256', Buffer.from(sessionRoot, 'hex'), '', 'stavrodromio-admin-session-v1', 32)
  : null;
const comments = createComments({
  local, enabled: team.enabled, key: sessionCookieKey && Buffer.from(sessionRoot, 'hex'),
  repoApi, gh, serviceToken: team.serviceToken,
});
const editorial = createComments({
  local, enabled: team.enabled, key: sessionCookieKey && Buffer.from(sessionRoot, 'hex'),
  repoApi, gh, serviceToken: team.serviceToken, store: 'editorial-queue',
});
const traffic = createTraffic(createComments({
  local, enabled:team.enabled, key:sessionCookieKey && Buffer.from(sessionRoot, 'hex'),
  repoApi, gh, serviceToken:team.serviceToken, store:'traffic',
}));
setInterval(() => traffic.flush().catch(error =>
  console.warn('Traffic storage write failed:', error.status || error.code || error.name)), 5 * 60 * 1000).unref();
const communityPaths = ['/o-topos-mas', '/istoria-politismos'];
const commentAuth = createCommentAuth({
  key: sessionCookieKey && Buffer.from(sessionRoot, 'hex'), secure, comments,
  apiKey: process.env.STAVRODROMIO_BREVO_API_KEY, sender: process.env.STAVRODROMIO_COMMENT_SENDER,
});
const googleCommentAuth = createGoogleCommentAuth({
  key: sessionCookieKey && Buffer.from(sessionRoot, 'hex'), secure, comments,
  clientId: process.env.STAVRODROMIO_GOOGLE_CLIENT_ID,
  clientSecret: process.env.STAVRODROMIO_GOOGLE_CLIENT_SECRET,
});
const commentAccounts = commentAuth.enabled || googleCommentAuth.enabled;
const commentNotification = process.env.STAVRODROMIO_COMMENT_NOTIFICATION_FORM || 'https://formspree.io/f/xbdqagyk';
async function notifyComment(origin, article) {
  if (!/^https:\/\/formspree\.io\/f\/[a-z0-9]+$/.test(commentNotification)) return;
  try {
    const response = await fetch(commentNotification, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: origin + '/' },
      body: JSON.stringify({
        subject: 'Νέο σχόλιο στο Σταυροδρόμι',
        message: 'Άρθρο: ' + article.title + '\n' + origin + articleUrl(article.id) +
          '\n\nΈλεγχος σχολίων: ' + origin + '/admin#moderation',
      }),
    });
    if (!response.ok) console.warn('Comment email rejected:', response.status);
  } catch (cause) {
    console.warn('Comment email unavailable:', cause.name);
  }
}
let cache = { state: publicSnapshot, until: 0 };
let pending;
const publicCacheHeaders = { 'Cache-Control': 'public, max-age=15, stale-while-revalidate=30' };
const hash = value => createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
const queueLocked = item => item.publishing?.until > Date.now();
const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,95}$/.test(value);
const failure = (status, message) => Object.assign(new Error(message), { status });
const known = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
const merged = state => {
  const all = { ...original };
  for (const [id, item] of Object.entries(state.articles)) {
    all[id] = { ...all[id], ...item, id };
    if (item.blocks) all[id].body = rich(item.blocks);
  }
  const literaryEntry = all['keimeno-acfea1f46f7006f0'];
  if (literaryEntry && literaryEntry.storyType === undefined) {
    literaryEntry.storyType = 'literature';
    literaryEntry.settlement ??= 'stavrodromi';
  }
  return all;
};

async function gh(resource, token, method = 'GET', body, timeout = 15000) {
  const response = await fetch('https://api.github.com' + resource, {
    method, redirect: 'error', signal: AbortSignal.timeout(timeout),
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Stavrodromio-CMS', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.ok) return response.json();
  if (response.status === 429 || (response.status === 403 &&
      (response.headers.has('retry-after') || response.headers.get('x-ratelimit-remaining') === '0'))) {
    throw failure(429, 'Το GitHub περιόρισε προσωρινά τα αιτήματα. Δοκίμασε ξανά σε λίγα λεπτά.');
  }
  if (response.status === 401) {
    throw failure(401, 'Το GitHub δεν δέχτηκε το κλειδί πρόσβασης. Συνδέσου ξανά με ενεργό κλειδί.');
  }
  if (response.status === 403 || response.status === 404) {
    const message = method === 'GET'
      ? 'Έλεγξε ότι το κλειδί GitHub έχει πρόσβαση στο αποθετήριο stavrodromio.'
      : 'Το GitHub δεν επέτρεψε την εγγραφή στο αποθετήριο stavrodromio. Αν συνδέεσαι ως ιδιοκτήτης, έλεγξε ότι το κλειδί σου έχει άδεια Contents → Read and write για το συγκεκριμένο αποθετήριο.';
    throw failure(response.status, message);
  }
  if ([409, 413, 422].includes(response.status)) {
    const blob = method === 'POST' && resource === repoApi + '/git/blobs';
    const ref = method === 'PATCH' && resource === repoApi + '/git/refs/heads/' + branch;
    const details = await response.json().catch(() => null);
    const fields = Array.isArray(details?.errors) ? details.errors : [];
    const tooLarge = blob && (response.status === 413 || fields.some(item => item?.code === 'too_large') ||
      /too large|exceeds?.{0,40}(?:size|limit|bytes)|maximum.{0,20}(?:size|bytes)/i.test(details?.message || '') ||
      fields.some(item => /too large|size limit|exceeds?.{0,20}bytes/i.test(item?.message || '')));
    console.warn('GitHub storage rejected:', blob ? 'file' : ref ? 'branch' : 'publication', response.status, tooLarge ? 'size' : 'validation');
    if (tooLarge) throw failure(413, 'Το GitHub απέρριψε το αρχείο λόγω μεγέθους. Δοκίμασε μικρότερο αρχείο.');
    if (blob) throw failure(422, 'Το GitHub απέρριψε την αποθήκευση του αρχείου. Το άρθρο παραμένει ανοιχτό με τις αλλαγές σου.');
    if (ref) throw Object.assign(failure(409, 'Το GitHub δεν δέχτηκε την ενημέρωση του αποθετηρίου. Οι αλλαγές σου παραμένουν στη φόρμα.'), { refRejected: true });
    throw failure(422, 'Το GitHub απέρριψε την αποθήκευση της δημοσίευσης. Οι αλλαγές σου παραμένουν στη φόρμα.');
  }
  throw failure(502, 'Το GitHub δεν ολοκλήρωσε την αποθήκευση. Δοκίμασε ξανά.');
}

function readLocal() {
  try { return JSON.parse(fs.readFileSync(local, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return baseline; throw error; }
}

async function publicState(articleId) {
  if (local) return readLocal();
  if (Date.now() < cache.until) return cache.state;
  if (!pending) {
    const previous = cache;
    pending = (async () => {
      try {
        const result = await fetch(raw + '/dynamic-content.json?v=' + Math.floor(Date.now() / 45000), {
          signal: AbortSignal.timeout(2600),
        });
        if (!result.ok) throw Error('Unavailable');
        const state = await result.json();
        if (!state.articles || !Array.isArray(state.issues)) throw Error('Invalid content');
        if (cache === previous) cache = { state, until: Date.now() + 45000 };
      } catch {
        if (cache === previous) cache = { state: cache.state, until: Date.now() + 8000 };
      }
      return cache.state;
    })().finally(() => { pending = null; });
  }
  if (articleId && !known(cache.state.articles, articleId) && !known(original, articleId)) return pending;
  return cache.state;
}

async function head(token) {
  const ref = await gh(repoApi + '/git/ref/heads/' + branch, token);
  const sha = ref.object.sha;
  const [file, commit] = await Promise.all([
    gh(repoApi + '/contents/dynamic-content.json?ref=' + sha, token),
    gh(repoApi + '/git/commits/' + sha, token),
  ]);
  return { sha, tree: commit.tree.sha, state: JSON.parse(Buffer.from(file.content, 'base64')) };
}

const adminState = async token => local ? readLocal() : (await head(token)).state;

async function save(token, update, message, files = []) {
  const uploads = new Map(files.map(file => [file.path, file]));
  if (local) {
    const state = update(readLocal());
    for (const file of uploads.values()) {
      const destination = path.join(path.dirname(local), file.path);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, file.bytes);
    }
    fs.writeFileSync(local + '.tmp', JSON.stringify(state));
    fs.renameSync(local + '.tmp', local);
    return state;
  }
  let current = await head(token);
  for (let attempt = 0; ; attempt++) {
    const state = update(current.state);
    const data = JSON.stringify(state, null, 2);
    if (Buffer.byteLength(data) > 900000) throw failure(413, 'Το αρχείο δημοσιεύσεων έφτασε στο όριο αποθήκευσης.');
    const tree = [{ path: 'dynamic-content.json', mode: '100644', type: 'blob', content: data }];
    for (const file of uploads.values()) {
      file.sha ??= (await gh(repoApi + '/git/blobs', token, 'POST', { content: file.bytes.toString('base64'), encoding: 'base64' })).sha;
      tree.push({ path: file.path, mode: '100644', type: 'blob', sha: file.sha });
    }
    const nextTree = await gh(repoApi + '/git/trees', token, 'POST', { base_tree: current.tree, tree });
    const commit = await gh(repoApi + '/git/commits', token, 'POST', { message, tree: nextTree.sha, parents: [current.sha] });
    try {
      await gh(repoApi + '/git/refs/heads/' + branch, token, 'PATCH', { sha: commit.sha, force: false });
    } catch (error) {
      if (!error.refRejected || attempt) throw error;
      const latest = await head(token);
      if (latest.sha === current.sha) throw error;
      current = latest;
      continue;
    }
    cache = { state, until: Date.now() + 45000 };
    return state;
  }
}

function cover(value) {
  if (!value) return null;
  const match = typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw failure(400, 'Διάλεξε εικόνα JPG, PNG ή WebP.');
  const [, format, base64] = match;
  const bytes = Buffer.from(base64, 'base64');
  if (!validPhoto(format, bytes) || bytes.length > 3 * 1024 * 1024) throw failure(400, 'Διάλεξε έγκυρη εικόνα έως 3 MB.');
  return mediaFile(format === 'jpeg' ? 'jpg' : format, bytes);
}
function validPhoto(format, bytes) {
  return format === 'jpeg' ? bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
    : format === 'png' ? bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
}
function mediaFile(extension, bytes) {
  return { bytes, path: 'uploads/' + createHash('sha256').update(bytes).digest('hex') + '.' + extension };
}
function validVideo(bytes) {
  return bytes.length >= 16 && bytes.toString('ascii', 4, 8) === 'ftyp';
}

const audioFormats = {
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
};
const audioTypes = Object.fromEntries(Object.entries(audioFormats).map(([type, format]) => [format, type]));
function validAudio(format, bytes) {
  if (format === 'mp3') {
    return bytes.length >= 4 && ((bytes.length >= 10 && bytes.toString('ascii', 0, 3) === 'ID3' &&
      bytes[3] >= 2 && bytes[3] <= 4 && bytes.subarray(6, 10).every(byte => byte < 128)) ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x18) !== 0x08 &&
        (bytes[1] & 0x06) === 0x02 && (bytes[2] >>> 4) !== 15 && (bytes[2] & 0x0c) !== 0x0c));
  }
  if (format === 'wav') {
    return bytes.length >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
  }
  return validVideo(bytes);
}

const maxPhotoBytes = 10 * 1024 * 1024;
const maxVideoBytes = 48 * 1024 * 1024;
let activeUploads = 0;
async function stageMedia(req, token, session) {
  const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', ...audioFormats };
  const type = req.headers['content-type'];
  if (!known(formats, type)) throw failure(415, 'Διάλεξε φωτογραφία JPG, PNG ή WebP, βίντεο MP4 ή ήχο MP3, M4A ή WAV.');
  const format = formats[type];
  const kind = type.split('/')[0];
  const limit = kind === 'image' ? maxPhotoBytes : maxVideoBytes;
  if (Number(req.headers['content-length']) > limit) {
    throw failure(413, kind === 'image' ? 'Η φωτογραφία ξεπερνά τα 10 MB.' : 'Το αρχείο ήχου ή βίντεο ξεπερνά τα 48 MB.');
  }
  if (activeUploads) throw failure(429, 'Η μεταφόρτωση είναι προσωρινά απασχολημένη. Δοκίμασε ξανά σε λίγο.');
  activeUploads++;
  try {
    const bytes = await requestBytes(req, limit);
    const valid = kind === 'image' ? validPhoto(format, bytes) : kind === 'audio' ? validAudio(format, bytes) : validVideo(bytes);
    if (!valid) throw failure(400, 'Το αρχείο δεν ταιριάζει με τον τύπο που επέλεξες.');
    const file = mediaFile(format === 'jpeg' ? 'jpg' : format, bytes);
    const uploadId = randomBytes(16).toString('hex');
    const blob = local ? file : { path: file.path, sha: (await gh(repoApi + '/git/blobs', token, 'POST',
      { content: bytes.toString('base64'), encoding: 'base64' }, 90000)).sha };
    (session.uploads ??= new Map()).set(uploadId, { ...blob, kind });
    return { uploadId };
  } finally {
    activeUploads--;
  }
}

function referencedMedia(input, resolve) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.gallery)) throw failure(400, 'Έλεγξε τα αρχεία της δημοσίευσης.');
  const image = input.cover ? resolve(input.cover, 'image') : null;
  const poster = input.poster ? resolve(input.poster, 'image') : null;
  const posterRefs = input.posters ?? [];
  if (!Array.isArray(posterRefs) || posterRefs.length > 100 || posterRefs.some(pair => !Array.isArray(pair) || pair.length !== 2)) {
    throw failure(400, 'Έλεγξε τις εικόνες προεπισκόπησης των βίντεο.');
  }
  const posters = posterRefs.map(([reference, value]) => [reference, resolve(value, 'image')]);
  const gallery = input.gallery.map(value => resolve(value, 'image'));
  const appendVideos = Object.hasOwn(input, 'videos');
  const videoRefs = appendVideos ? input.videos : input.video ? [input.video] : [];
  if (!Array.isArray(videoRefs)) throw failure(400, 'Έλεγξε τα βίντεο της δημοσίευσης.');
  const videos = videoRefs.map(value => resolve(value, 'video'));
  const audioRefs = input.audios ?? [];
  if (!Array.isArray(audioRefs)) throw failure(400, 'Έλεγξε τα αρχεία ήχου της δημοσίευσης.');
  const audios = audioRefs.map(value => resolve(value, 'audio'));
  return { image, poster, posters, gallery, videos, audios, appendVideos,
    files: [image, poster, ...posters.map(([, file]) => file), ...gallery, ...videos, ...audios].filter(Boolean) };
}
function previewFile(value, origin) {
  const prefix = 'blob:' + origin + '/';
  if (typeof value !== 'string' || !value.startsWith(prefix) || !/^[a-f0-9-]{36}$/i.test(value.slice(prefix.length))) {
    throw failure(400, 'Η προεπισκόπηση του αρχείου δεν είναι διαθέσιμη.');
  }
  return { src: value };
}

const maxUploadBytes = 20 * 1024 * 1024;
function articleUploads(input) {
  const image = cover(input.upload);
  const uploads = input.galleryUploads ?? [];
  if (!Array.isArray(uploads) || uploads.some(value => !value)) {
    throw failure(400, 'Έλεγξε τις φωτογραφίες της συλλογής.');
  }
  const gallery = uploads.map(cover);
  let video = null;
  if (input.videoUpload) {
    const match = typeof input.videoUpload === 'string' && /^data:video\/mp4;base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.videoUpload);
    const bytes = match && Buffer.from(match[1], 'base64');
    if (!bytes || bytes.length > 15 * 1024 * 1024 || !validVideo(bytes)) {
      throw failure(400, 'Διάλεξε έγκυρο βίντεο MP4 έως 15 MB.');
    }
    video = mediaFile('mp4', bytes);
  }
  const files = [image, ...gallery, video].filter(Boolean);
  if (files.reduce((size, file) => size + file.bytes.length, 0) > maxUploadBytes) {
    throw failure(413, 'Τα νέα αρχεία της δημοσίευσης ξεπερνούν συνολικά τα 20 MB.');
  }
  return { image, gallery, videos: video ? [video] : [], files };
}

function field(value, limit, required = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > limit || (required && !text)) throw failure(400, 'Έλεγξε τα υποχρεωτικά πεδία και το μήκος τους.');
  return text;
}
function date(value) {
  const d = typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && new Date(value + 'T12:00:00Z');
  if (!d || !Number.isFinite(+d) || d.toISOString().slice(0, 10) !== value) throw failure(400, 'Συμπλήρωσε έγκυρη ημερομηνία.');
  return value;
}
function mediaLink(value) {
  const source = field(value, 1600);
  if (!source) return '';
  let url;
  try { url = new URL(source); } catch { /* reported below */ }
  if (safeUrl(source) && url?.protocol === 'https:' && !url.username && !url.password && !url.port) return url.href;
  throw failure(400, 'Βάλε έγκυρο σύνδεσμο με https://.');
}
function orderedMedia(order, existing, added) {
  const knownSources = new Set(existing);
  const requested = Array.isArray(order) ? order.map(item =>
    Number.isInteger(item) ? added[item] : knownSources.has(item) ? item : null) : [];
  return [...new Set([...requested.filter(Boolean), ...existing, ...added])];
}
function articleInput(input, existing, uploads, id, draft = false) {
  const { image, poster, posters = [], gallery, videos, audios = [], appendVideos } = uploads;
  const title = field(input.title, 240, true);
  if (!known(sections, input.category)) throw failure(400, 'Διάλεξε ενότητα.');
  const imageUrl = field(input.image, 1600);
  if (!image && imageUrl && !safeUrl(imageUrl)) throw failure(400, 'Έλεγξε τη διεύθυνση της εικόνας.');
  const removed = new Set(Array.isArray(input.removeGallery) ? input.removeGallery : []);
  const source = file => file.src ?? '/' + file.path;
  const keptPhotos = (existing?.gallery ?? []).filter(src => !removed.has(src));
  if (existing?.image && (image || imageUrl !== existing.image) && input.mediaOrder?.gallery?.includes?.(existing.image) &&
      !removed.has(existing.image) && safeUrl(existing.image)) keptPhotos.push(existing.image);
  const photos = orderedMedia(input.mediaOrder?.gallery, keptPhotos, gallery.map(source));
  const newVideos = videos.map(source);
  const previousLinks = articleLinks(existing);
  if (input.videoLinks !== undefined && !Array.isArray(input.videoLinks)) throw failure(400, 'Έλεγξε τους συνδέσμους της δημοσίευσης.');
  const links = input.videoLinks === undefined
    ? !appendVideos && newVideos.length ? [] : input.videoLink === undefined ? previousLinks : [mediaLink(input.videoLink), ...previousLinks.slice(1)]
    : input.videoLinks.map(mediaLink);
  const videoLinks = [...new Set(links.filter(Boolean))];
  const externalVideo = videoLinks[0] || '';
  const removedVideos = new Set(Array.isArray(input.removeVideos) ? input.removeVideos : []);
  const keepExisting = input.removeVideo !== true && (appendVideos || (!newVideos.length && !externalVideo));
  const keptVideos = keepExisting ? articleVideos(existing).filter(src => !removedVideos.has(src)) : [];
  const allVideos = orderedMedia(input.mediaOrder?.videos, keptVideos, newVideos);
  const removedAudios = new Set(Array.isArray(input.removeAudios) ? input.removeAudios : []);
  const keptAudios = articleAudios(existing).filter(src => !removedAudios.has(src));
  const allAudios = orderedMedia(input.mediaOrder?.audios, keptAudios, audios.map(source));
  const firstVideo = allVideos[0];
  const previousFirst = articleVideos(existing)[0];
  const frameByVideo = new Map(allVideos.flatMap(video => {
    const frame = existing?.videoPosters?.[video] || (video === previousFirst ? existing?.videoPoster : '');
    return frame ? [[video, frame]] : [];
  }));
  if (firstVideo && poster) frameByVideo.set(firstVideo, source(poster));
  for (const [reference, frame] of posters) {
    const video = Number.isInteger(reference) ? newVideos[reference] : reference;
    if (!allVideos.includes(video)) throw failure(400, 'Το καρέ δεν αντιστοιχεί σε βίντεο του άρθρου.');
    frameByVideo.set(video, source(frame));
  }
  const fields = { title, date: date(input.date), author: field(input.author, 120), summary: field(input.summary, 800),
    deck: field(input.deck, 2400), image: image ? source(image) : imageUrl,
    gallery: photos, audios: allAudios, videos: allVideos, video: firstVideo || '', videoLink: externalVideo, videoLinks,
    videoPosters: Object.fromEntries(frameByVideo), videoPoster: frameByVideo.get(firstVideo) || '',
    heroVideo: !!firstVideo && (input.heroVideo ?? existing?.heroVideo) === true,
    sections: existing?.sections[0] === input.category ? existing.sections : [input.category],
    hero: input.hero === true, alt: field(input.alt, 300), caption: field(input.caption, 500) };
  for (const [key, values] of [['storyType', storyTypes], ['settlement', settlements]]) {
    const value = input[key] ?? existing?.[key] ?? '';
    if (value !== '' && !known(values, value)) throw failure(400, 'Έλεγξε το είδος και τον οικισμό.');
    if (input[key] !== undefined || existing?.[key]) fields[key] = value;
  }
  for (const [key, max] of [['byline', 120], ['period', 80]]) {
    if (input[key] !== undefined) fields[key] = field(input[key], max);
  }
  if (input.blocks !== undefined) {
    if (!Array.isArray(input.blocks) || JSON.stringify(input.blocks).length > 300000) throw failure(400, 'Το κείμενο ξεπερνά το όριο.');
    fields.blocks = input.blocks;
  }
  const body = fields.blocks ? rich(fields.blocks) : existing?.body || '';
  const hasBody = /<img\b[^>]*\bsrc=/i.test(body) || !!body.replace(/<[^>]*>/g, '').replace(/&nbsp;|\u00a0/g, ' ').trim();
  const hasPhotos = fields.image || photos.length > 0;
  const hasVideo = allVideos.length > 0;
  const hasAudio = allAudios.length > 0;
  const hasLinks = videoLinks.length > 0;
  const hasMedia = hasVideo || hasAudio || hasLinks;
  if (!draft && !hasBody && !fields.deck && !hasPhotos && !hasMedia) {
    throw failure(400, 'Πρόσθεσε κείμενο, φωτογραφία, βίντεο, ήχο ή σύνδεσμο για να δημοσιεύσεις.');
  }
  if (!hasBody && !fields.deck && fields.image && !photos.length && !hasMedia) fields.hero = true;
  if (!fields.summary) {
    const media = [hasPhotos && 'Φωτογραφίες', hasVideo && 'Βίντεο', hasAudio && 'Ηχητικά αρχεία', hasLinks && 'Σύνδεσμοι'].filter(Boolean);
    fields.summary = fields.deck.slice(0, 300) || (hasBody ? title : media.join(', ') + ' από το Σταυροδρόμι.');
  }
  return { fields, item: { ...existing, ...fields, id, body } };
}
function editablePage(state, key) {
  const values = siteCopy(state, key);
  return {
    path: pageCopyPath(key), rev: hash(state.pageCopy?.[key]),
    fields: Object.entries(pageCopy[key][1]).map(([name, [label]]) => ({
      name, label, value: values[name], type: pageCopyKind(name),
    })),
  };
}
const dashboard = (state, user) => ({ featured: state.featured, user,
  pages: Object.fromEntries(Object.keys(pageCopy).map(key => [key, editablePage(state, key)])),
  mobileHelp: 'Άνοιξε την εφαρμογή και μπες στη Διαχείριση. Πάτησε «Νέο κείμενο» και επίλεξε ενότητα. Μπορείς να γράψεις, να προσθέσεις φωτογραφίες, βίντεο ή ήχο από το κινητό και να επικολλήσεις συνδέσμους. Η δημοσίευση χρειάζεται σύνδεση στο διαδίκτυο.',
  articles: Object.values(merged(state)).map(({ blocks, sourceNotes, ...item }) => ({ ...item, rev: hash(state.articles[item.id]) })),
  issues: state.issues.map(item => ({ ...item, rev: hash(item) })),
});

function respond(res, code, body, type, headers = {}) {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...(secure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    ...headers });
  res.end(body);
}
const js = (res, code, value, headers) => respond(res, code, JSON.stringify(value), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store', ...headers });
const html = (res, code, value, extra) => {
  const req = res.req;
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const article = /^\/article-([a-z0-9-]+)\.html$/.exec(pathname);
  if (code === 200 && pathname !== '/admin' && req.method === 'GET' &&
      req.headers['sec-gpc'] !== '1' && req.headers.dnt !== '1') traffic.count(article?.[1]);
  return respond(res, code, value, 'text/html; charset=utf-8', {
  'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://api.open-meteo.com; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https: data: blob:; media-src 'self' data: blob:; frame-src 'self' blob: https://www.youtube-nocookie.com https://www.facebook.com https://player.vimeo.com https://www.tiktok.com; frame-ancestors 'self'; form-action 'self' https://formspree.io" +
    (newsletterAction ? ' https://api.follow.it https://follow.it' : '') + "; base-uri 'none'; object-src 'none'",
    ...extra,
  });
};
const cookie = (id, age) => 'stavrodromio=' + id + '; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=' + age + (secure ? '; Secure' : '');
async function requestBody(req, max = 5000000) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw failure(415, 'Μη υποστηριζόμενη μορφή αιτήματος.');
  const body = await requestBytes(req, max);
  try {
    const value = JSON.parse(body);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* invalid JSON */ }
  throw failure(400, 'Το αίτημα δεν διαβάστηκε.');
}
async function requestBytes(req, max) {
  if (Number(req.headers['content-length']) > max) throw failure(413, 'Το αίτημα ξεπερνά το όριο.');
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > max) throw failure(413, 'Το αίτημα ξεπερνά το όριο.');
    parts.push(part);
  }
  return Buffer.concat(parts, bytes);
}

function limitSignIn(req) {
  const address = process.env.RENDER ? (req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() : req.socket.remoteAddress;
  const previous = attempts.get(address);
  const entry = previous?.until > Date.now() ? previous : { count: 0, until: Date.now() + 600000 };
  if (++entry.count > 10) throw failure(429, 'Πολλές προσπάθειες. Δοκίμασε σε λίγα λεπτά.');
  attempts.set(address, entry);
}
function rememberedCookie(session) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', sessionCookieKey, nonce);
  const bytes = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
  const sealed = [nonce, cipher.getAuthTag(), bytes].map(part => part.toString('base64url')).join('.');
  return cookie(sealed, rememberedAge);
}

function readRememberedCookie(value) {
  if (!sessionCookieKey || !value || !/^[\w-]{16}\.[\w-]{22}\.[\w-]{1,600}$/.test(value)) return null;
  try {
    const [nonce, tag, bytes] = value.split('.').map(part => Buffer.from(part, 'base64url'));
    if (tag.length !== 16) return null;
    const decipher = createDecipheriv('aes-256-gcm', sessionCookieKey, nonce, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    const data = JSON.parse(Buffer.concat([decipher.update(bytes), decipher.final()]));
    return data.until > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function endSession(id, remembered) {
  if (remembered) {
    const until = Date.now() + rememberedAge * 1000;
    sessions.set(id, { revoked: true, until });
  } else {
    sessions.delete(id);
  }
}

function newSession(res, previous, remembered, session, persist = false) {
  const key = randomBytes(32).toString('hex');
  endSession(previous, remembered);
  if (persist && sessionCookieKey) {
    const identity = session.user.role === 'owner' ? { token: session.token } : { member: session.user.id };
    const value = rememberedCookie({ key, ...identity, until: Date.now() + rememberedAge * 1000 });
    return js(res, 200, { ok: true }, { 'Set-Cookie': value });
  }
  sessions.set(key, { ...session, until: Date.now() + maxAge * 1000 });
  return js(res, 200, { ok: true }, { 'Set-Cookie': cookie(key, maxAge) });
}
const ownerUser = { role: 'owner', name: 'Μιχαήλ Σωτηρίου Μιχαλακόπουλος' };

async function trafficArticles(entries, limit) {
  const articles = merged(await publicState());
  return entries.filter(([id]) => known(articles,id) && !articles[id].archived)
    .slice(0,limit).map(([id,total]) => ({ path:articleUrl(id), title:articles[id].title, total }));
}

async function admin(req, res, p, origin) {
  const post = req.method === 'POST';
  if (!post && req.method !== 'GET') throw failure(405, 'Μη επιτρεπτό αίτημα.');
  if (post && req.headers.origin !== origin) throw failure(403, 'Μη επιτρεπτή προέλευση.');
  const value = req.headers.cookie?.match(/(?:^|;\s*)stavrodromio=([^;]*)(?:;|$)/)?.[1];
  const remembered = readRememberedCookie(value);
  const id = remembered ? 'remembered:' + remembered.key : /^[a-f0-9]{64}$/.test(value) ? value : null;
  if (p === 'login' && post) {
    limitSignIn(req);
    const { token, remember } = await requestBody(req, 1024);
    if (local) {
      if (!process.env.STAVRODROMIO_TEST_PASSWORD || token !== process.env.STAVRODROMIO_TEST_PASSWORD) throw failure(401, 'Ο κωδικός δεν έγινε δεκτός.');
    } else {
      if (typeof token !== 'string' || !/^github_pat_[A-Za-z0-9_]{40,250}$/.test(token)) throw failure(401, 'Χρειάζεται κλειδί περιορισμένης πρόσβασης GitHub.');
      const owner = await gh('/user', token);
      if (owner.id !== 131882462) throw failure(401, 'Η σύνδεση επιτρέπεται μόνο στον ιδιοκτήτη.');
      await gh(repoApi + '/git/ref/heads/' + branch, token);
    }
    return newSession(res, id, remembered, { token, user: ownerUser }, remember === true);
  }
  if ((p === 'team-login' || p === 'team-accept') && post) {
    limitSignIn(req);
    const input = await requestBody(req, 2048);
    const token = await team.serviceToken();
    const state = await adminState(token);
    if (p === 'team-login') {
      const user = await team.signIn(state, input);
      return newSession(res, id, remembered, { user }, input.remember === true);
    }
    team.checkInvite(state, input);
    const verifier = await team.newPassword(input.password);
    const accountId = randomBytes(16).toString('hex');
    const saved = await save(token, current => team.redeem(current, input, verifier, accountId), 'Activate an editorial invitation');
    return newSession(res, id, remembered, { user: team.requireMember(saved, accountId) }, input.remember === true);
  }
  if (p === 'logout' && post) {
    endSession(id, remembered);
    return js(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  }
  let session = sessions.get(id);
  if (session?.revoked) throw failure(401, 'Χρειάζεται σύνδεση διαχειριστή.');
  if (remembered && (!session || session.until < Date.now())) {
    const user = remembered.member ? { role: 'coadmin', id: remembered.member } : ownerUser;
    session = { token: remembered.token, user, until: Date.now() + maxAge * 1000 };
    sessions.set(id, session);
  }
  if (!session || session.until < Date.now()) throw failure(401, 'Χρειάζεται σύνδεση διαχειριστή.');
  const owner = session.user.role === 'owner';
  if (p === 'traffic' && !post) {
    if (!owner) throw failure(403, 'Η επισκεψιμότητα εμφανίζεται στον ιδιοκτήτη.');
    const report = await traffic.report();
    if (!report.enabled) return js(res, 200, report);
    return js(res, 200, { ...report, articles:await trafficArticles(report.articles,10) });
  }
  if (['team','team-invite','team-remove'].includes(p)) {
    if (!owner) throw failure(403, 'Μόνο ο ιδιοκτήτης διαχειρίζεται συνεργάτες.');
    if (p === 'team' && !post) {
      if (!team.enabled) return js(res, 200, { enabled: false });
      return js(res, 200, { enabled: true, ...team.ownerView(await adminState(session.token)) });
    }
    if (!post || p === 'team') throw failure(405, 'Μη επιτρεπτό αίτημα.');
    const input = await requestBody(req, 2048);
    if (p === 'team-invite') {
      await team.serviceToken();
      const secret = randomBytes(32).toString('base64url');
      const state = await save(session.token, current => team.newInvite(current, input, secret), 'Create an editorial invitation');
      return js(res, 200, { enabled: true, ...team.ownerView(state), link: origin + '/admin#invite=' + secret });
    }
    const state = await save(session.token, current => team.remove(current, input.id), 'Revoke editorial access');
    for (const [key, value] of sessions) {
      if (value.user?.id && value.user.id === input.id) sessions.delete(key);
    }
    return js(res, 200, { enabled: true, ...team.ownerView(state) });
  }
  const token = owner ? session.token : await team.serviceToken();
  const currentUser = state => owner ? session.user : team.requireMember(state, session.user.id);
  const articleData = (input, existing, uploads, id, state, draft = false) => {
    const user = currentUser(state);
    const data = user.role === 'owner' ? input : { ...input, author: existing ? existing.author : user.name };
    return articleInput(data, existing, uploads, id, draft);
  };
  if (p === 'state' && !post) {
    const state = await adminState(token);
    const user = currentUser(state);
    let headers;
    if (remembered && remembered.until - Date.now() < (rememberedAge - 86400) * 1000 && sessions.get(id) === session) {
      const until = Date.now() + rememberedAge * 1000;
      headers = { 'Set-Cookie': rememberedCookie({ ...remembered, until }) };
    }
    return js(res, 200, dashboard(state, user), headers);
  }
  if (p === 'comments') {
    if (!comments.enabled) throw failure(503, 'Τα σχόλια δεν είναι διαθέσιμα.');
    if (!owner) currentUser(await adminState(token));
    if (!post) return js(res, 200, { items: await comments.moderationList() });
    const { id } = await requestBody(req, 1024);
    return js(res, 200, { items: await comments.remove(id) });
  }
  if (p === 'editorial-queue') {
    if (!editorial.enabled) throw failure(503, 'Οι ιδιωτικές υποβολές δεν είναι διαθέσιμες.');
    const state = await adminState(token);
    currentUser(state);
    if (post) {
      const { id, queueRev } = await requestBody(req, 1024);
      if (!/^[a-f0-9]{32}$/.test(id)) throw failure(400, 'Μη έγκυρη υποβολή.');
      await editorial.mutate(items => {
        const item = items.find(item => item.id === id);
        if (!item) return items;
        if ((!known(state.articles, 'keimeno-' + id) && queueLocked(item)) || hash(item.fields) !== queueRev) {
          throw failure(409, 'Η υποβολή έχει αλλάξει. Ανανέωσε τη λίστα.');
        }
        return items.filter(item => item.id !== id);
      });
    }
    const items = (await editorial.list()).map(item => ({
      id: item.id, kind: item.kind, created: item.created, queueRev: hash(item.fields),
      fields: { ...item.fields, body: rich(item.fields.blocks || []) },
      published: known(state.articles, 'keimeno-' + item.id), publishing: queueLocked(item),
    }));
    return js(res, 200, { items });
  }
  if (!post) throw failure(404, 'Η διεύθυνση δεν βρέθηκε.');
  if (p === 'stage-media') {
    if (!owner) currentUser(await adminState(token));
    return js(res, 200, await stageMedia(req, token, session));
  }
  const input = await requestBody(req, p === 'article' || p === 'preview' ? 29 * 1024 * 1024 : p === 'draft' ? 360000 : undefined);
  if (p === 'draft') {
    if (!editorial.enabled) throw failure(503, 'Τα πρόχειρα δεν είναι διαθέσιμα.');
    if (input.id) throw failure(400, 'Τα πρόχειρα αφορούν νέες δημοσιεύσεις.');
    const state = await adminState(token);
    const id = input.queueId || randomBytes(16).toString('hex');
    if (!/^[a-f0-9]{32}$/.test(id)) throw failure(400, 'Μη έγκυρο πρόχειρο.');
    const { fields } = articleData(input, null, articleUploads({}), id, state, true);
    const queueRev = hash(fields);
    await editorial.mutate(items => {
      const item = items.find(item => item.id === id);
      if (input.queueId && (!item || queueLocked(item) || hash(item.fields) !== input.queueRev)) throw failure(409, 'Το πρόχειρο έχει αλλάξει. Ανανέωσε τη λίστα.');
      if (known(state.articles, 'keimeno-' + id)) throw failure(409, 'Το κείμενο έχει ήδη δημοσιευτεί.');
      return [...items.filter(item => item.id !== id), { ...item, kind: item?.kind || 'draft', id,
        created: item?.created || new Date().toISOString(), fields }];
    });
    return js(res, 200, { id, queueRev });
  }
  if (p === 'article' || p === 'preview') {
    const used = [];
    const uploads = p === 'preview' && input.previewMedia
      ? referencedMedia(input.previewMedia, value => previewFile(value, origin))
      : p === 'article' && input.stagedMedia
        ? referencedMedia(input.stagedMedia, (uploadId, kind) => {
          const file = session.uploads?.get(uploadId);
          if (!file || file.kind !== kind) throw failure(410, 'Η μεταφόρτωση έληξε. Τα αρχεία θα σταλούν ξανά.');
          used.push(uploadId);
          return file;
        })
        : articleUploads(input);
    const queueId = input.queueId;
    if (queueId && (!editorial.enabled || !/^[a-f0-9]{32}$/.test(queueId) || input.id)) throw failure(400, 'Μη έγκυρη υποβολή.');
    const id = input.id || 'keimeno-' + (queueId || randomBytes(8).toString('hex'));
    if (!validId(id)) throw failure(400, 'Μη έγκυρη διεύθυνση άρθρου.');
    if (p === 'preview') {
      const state = await adminState(token);
      const all = merged(state);
      const { item } = articleData(input, known(all, id) ? all[id] : null, uploads, id, state);
      if (!input.previewMedia) {
        if (uploads.image) item.image = input.upload;
        const inlinePhotos = new Map(uploads.gallery.map((file, index) => ['/' + file.path, input.galleryUploads[index]]));
        item.gallery = item.gallery.map(src => inlinePhotos.get(src) ?? src);
        if (uploads.videos.length) item.videos = [input.videoUpload];
      }
      return html(res, 200, render('article', { origin, article: item, all: {}, preview: true }), { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    }
    const claim = queueId && { key: randomBytes(16).toString('hex'), until: Date.now() + 10 * 60_000 };
    if (claim) await editorial.mutate(items => {
      const queued = items.find(item => item.id === queueId);
      if (!queued || queueLocked(queued) || hash(queued.fields) !== input.queueRev) {
        throw failure(409, 'Η υποβολή έχει αλλάξει. Ανανέωσε τη λίστα.');
      }
      return items.map(item => item === queued ? { ...item, publishing: claim } : item);
    });
    const publish = () => save(token, state => {
      const all = merged(state);
      const existing = known(all, id) ? all[id] : null;
      if (input.id && (!existing || input.rev !== hash(state.articles[id]))) throw failure(409, 'Το άρθρο έχει ήδη αλλάξει. Άνοιξέ το ξανά.');
      if (!input.id && existing) throw failure(409, 'Η διεύθυνση υπάρχει ήδη.');
      if (input.featured && existing?.archived) throw failure(400, 'Η προγενέστερη εκδοχή δεν γίνεται κύριο θέμα.');
      const { fields } = articleData(input, existing, uploads, id, state);
      if (!existing) fields.publishedAt = new Date().toISOString();
      return { ...state, articles: { ...state.articles, [id]: { ...state.articles[id], ...fields } },
        featured: input.featured ? id : state.featured === id ? null : state.featured };
    }, 'Publish article: ' + id, uploads.files);
    let state;
    try {
      state = await publish();
    } finally {
      if (claim) await editorial.mutate(items => items.flatMap(item => {
        if (item.id !== queueId || item.publishing?.key !== claim.key) return [item];
        return state ? [] : [{ ...item, publishing: undefined }];
      })).catch(() => {
        console.warn('Editorial queue claim could not be cleared');
      });
    }
    for (const uploadId of used) session.uploads.delete(uploadId);
    return js(res, 200, { ...dashboard(state, currentUser(state)), id, path: articleUrl(id) });
  }
  if (p === 'issue') {
    const id = input.id || randomBytes(8).toString('hex');
    const state = await save(token, state => {
      currentUser(state);
      const index = state.issues.findIndex(item => item.id === id);
      if (input.id && (index < 0 || input.rev !== hash(state.issues[index]))) throw failure(409, 'Η υπόθεση έχει ήδη αλλάξει.');
      if (!known(statuses, input.status)) throw failure(400, 'Διάλεξε κατάσταση.');
      const article = field(input.article, 96);
      if (article && !known(merged(state), article)) throw failure(400, 'Διάλεξε υπαρκτό άρθρο.');
      const item = { id, title: field(input.title, 240, true), date: date(input.date), status: input.status, article, update: field(input.update, 2000) };
      const issues = state.issues.slice();
      if (index < 0) issues.unshift(item);
      else issues[index] = item;
      return { ...state, issues };
    }, 'Update observatory');
    return js(res, 200, { ...dashboard(state, currentUser(state)), id });
  }
  if (p === 'page-copy') {
    const { key, values, rev } = input;
    if (!known(pageCopy, key) || !values || typeof values !== 'object' || Array.isArray(values)) {
      throw failure(400, 'Διάλεξε σελίδα και συμπλήρωσε τα πεδία της.');
    }
    const fields = Object.fromEntries(Object.keys(pageCopy[key][1]).map(name => {
      const type = pageCopyKind(name);
      const value = type === 'date' ? date(values[name]) :
        field(values[name], type === 'text' ? 240 : type === 'url' ? 1600 : 6000, type !== 'url');
      if (type === 'url' && value && !safeUrl(value)) throw failure(400, 'Χρησιμοποίησε σύνδεσμο HTTPS ή εσωτερική διαδρομή.');
      return [name, value];
    }));
    const state = await save(token, current => {
      currentUser(current);
      if (rev !== hash(current.pageCopy?.[key])) throw failure(409, 'Η σελίδα έχει ήδη αλλάξει. Άνοιξέ την ξανά πριν αποθηκεύσεις.');
      return { ...current, pageCopy: { ...current.pageCopy, [key]: fields } };
    }, 'Update page content: ' + key);
    return js(res, 200, editablePage(state, key));
  }
  throw failure(404, 'Η διεύθυνση δεν βρέθηκε.');
}
const mimes = { '.webmanifest':'application/manifest+json; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.jpg':'image/jpeg',
  '.woff2':'font/woff2', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.gif':'image/gif', '.svg':'image/svg+xml', '.pdf':'application/pdf' };
function asset(res, p, directory, age = 3600) {
  const filename = path.resolve(directory, '.' + p);
  const type = mimes[path.extname(filename).toLowerCase()];
  if (!type || !filename.startsWith(directory + path.sep)) return false;
  try {
    if (!fs.statSync(filename).isFile()) return false;
    respond(res, 200, fs.readFileSync(filename), type, { 'Cache-Control': 'public, max-age=' + age });
    return true;
  } catch (error) { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false; throw error; }
}

const mediaHeaders = type => ({ 'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes' });
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || !size || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end ? { start, end } : null;
}
function mediaResponse(req, res, headers, size, open) {
  const range = req.method === 'GET' && req.headers.range ? byteRange(req.headers.range, size) : undefined;
  if (range === null) {
    res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + size });
    return res.end();
  }
  const responseHeaders = { ...headers, 'Content-Length': range ? range.end - range.start + 1 : size };
  if (range) responseHeaders['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + size;
  res.writeHead(range ? 206 : 200, responseHeaders);
  return req.method === 'HEAD' ? res.end() : pipeline(open(range), res);
}
async function* sliceMedia(body, range) {
  let offset = 0;
  for await (const chunk of body) {
    const next = offset + chunk.length;
    if (next > range.start) {
      yield chunk.subarray(Math.max(0, range.start - offset), range.end + 1 - offset);
    }
    if (next > range.end) return;
    offset = next;
  }
}
async function uploadedMedia(req, res, p, type) {
  const headers = mediaHeaders(type);
  if (local) {
    const filename = path.join(path.dirname(local), p);
    const file = await fs.promises.stat(filename).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!file?.isFile()) return respond(res, 404, 'Not found', 'text/plain; charset=utf-8');
    return mediaResponse(req, res, headers, file.size, range => fs.createReadStream(filename, range));
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  res.once('close', () => controller.abort());
  const range = req.method === 'GET' ? req.headers.range : undefined;
  const upstream = await fetch(raw + p, {
    method: req.method, headers: { 'Accept-Encoding': 'identity', ...(range ? { Range: range } : {}) }, signal: controller.signal,
  }).finally(() => clearTimeout(timeout));
  if (upstream.status === 404) {
    await upstream.body?.cancel();
    return respond(res, 404, 'Not found', 'text/plain; charset=utf-8');
  }
  if (upstream.status === 416) {
    await upstream.body?.cancel();
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) headers['Content-Range'] = contentRange;
    res.writeHead(416, headers);
    return res.end();
  }
  if (!upstream.ok) {
    await upstream.body?.cancel();
    throw failure(502, 'Το αρχείο δεν είναι διαθέσιμο προσωρινά.');
  }
  if (range && upstream.status === 200) {
    const length = Number(upstream.headers.get('content-length'));
    const encoding = upstream.headers.get('content-encoding');
    if (upstream.body && length > 0 && (!encoding || encoding === 'identity')) {
      if (!byteRange(range, length)) await upstream.body.cancel();
      return mediaResponse(req, res, headers, length, part => Readable.from(sliceMedia(upstream.body, part)));
    }
    const bytes = Buffer.from(await upstream.arrayBuffer());
    return mediaResponse(req, res, headers, bytes.length, part => Readable.from(part ? bytes.subarray(part.start, part.end + 1) : bytes));
  }
  for (const key of ['content-range', 'content-length']) {
    const value = upstream.headers.get(key);
    if (value) headers[key] = value;
  }
  res.writeHead(upstream.status, headers);
  return upstream.body ? pipeline(Readable.fromWeb(upstream.body), res) : res.end();
}

function informationPage(source) {
  const main = source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)[1];
  const sidebar = source.match(/<aside class="right-col">([\s\S]*?)<\/aside>/i)?.[1];
  // The contact and civic pages put their right column inside <main>.
  const split = /<\/section>\s*(?:<!--[^>]*-->\s*)?<section>\s*(?=<div class="right-col-section">)/.exec(main);
  const right = sidebar || (split && main.slice(split.index + split[0].length).replace(/<\/section>\s*$/, ''));
  const left = (split ? main.slice(0, split.index) : main)
    .replace(/^\s*(?:<!--[^>]*-->\s*)?<section>\s*/, '');
  const header = left.match(/<div class="section-header">([\s\S]*?<\/p>)\s*<\/div>/);
  const title = header[1].match(/<h2 class="section-title">([^<]+)<\/h2>/)[1];
  const summary = source.match(/<meta name="description" content="([^"]*)"/)?.[1];
  const content = markup => markup
    .replace(/\sstyle="[^"]*"/g, '')
    .replace(/\b(href|src)="((?:images\/[^"]+)|(?:[a-z0-9-]+\.html(?:#[^"]*)?))"/g, '$1="/$2"');
  return {
    title, summary,
    heading: header[1].replace('class="section-kicker"', 'class="eyebrow"')
      .replace('<h2 class="section-title">', '<h1>').replace('</h2>', '</h1>'),
    body: content(left.replace(header[0], '')).replace(/<(\/?)h([34])\b/g, (_, closing, level) => '<' + closing + 'h' + (Number(level) - 1)),
    sidebar: right ? content(right) : '',
  };
}

const route = async (req, res) => {
  let p = '/';
  const origin = new URL(process.env.PUBLIC_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + (req.socket.localPort || 4173)).origin;
  try {
    const url = new URL(req.url, origin);
    try { p = decodeURIComponent(url.pathname); }
    catch { throw failure(400, 'Μη έγκυρη διεύθυνση.'); }
    if (p === '/api/story-submissions') {
      if (req.method !== 'POST') return js(res, 405, { error: 'Μη επιτρεπτό αίτημα.' }, { Allow: 'POST' });
      if (req.headers.origin !== origin) throw failure(403, 'Μη επιτρεπτή προέλευση.');
      if (!editorial.enabled) throw failure(503, 'Η φόρμα υποβολής δεν είναι διαθέσιμη.');
      const input = await requestBody(req, 100000);
      if (input.consent !== 'yes' || input.website || !/^[a-f0-9]{32}$/.test(input.id) ||
          !known(storyTypes, input.storyType)) {
        throw failure(400, 'Συμπλήρωσε το είδος του κειμένου και τη συγκατάθεση.');
      }
      const address = process.env.RENDER ? (req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() : req.socket.remoteAddress;
      editorial.limit(address);
      const created = new Date().toISOString();
      const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Athens' }).format(new Date(created));
      const blocks = field(input.body, 12000, true).replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/)
        .map(paragraph => ({ tag: 'p', children: paragraph.split('\n').flatMap((line, index) =>
          index ? [{ tag: 'br' }, line] : [line]) }));
      const fields = { title: field(input.title, 240, true), byline: field(input.byline, 120, true),
        period: field(input.period, 80), storyType: input.storyType,
        sections: ['istories'], date: localDate, blocks };
      // Older open forms may still send the optional place metadata.
      if (known(settlements, input.settlement)) fields.settlement = input.settlement;
      await editorial.mutate(items => items.some(item => item.id === input.id) ? items :
        [...items, { id: input.id, created, consentAt: created, kind: 'submission', fields }]);
      return js(res, 201, { ok: true });
    }
    if (p === '/api/popular' && req.method === 'GET') {
      try {
        const report = await traffic.report();
        const articles = report.enabled ? await trafficArticles(report.articles,3) : [];
        return js(res, 200, { articles:articles.map(({ path,title }) => ({ path,title })) },
          { 'Cache-Control':'public, max-age=120' });
      } catch {
        return js(res, 503, { error:'Η λίστα δημοφιλών άρθρων δεν είναι διαθέσιμη προσωρινά.' });
      }
    }
    if (p === '/api/weather/stavrodromi') {
      if (req.method !== 'GET') return js(res, 405, { error:'Μη επιτρεπτό αίτημα.' }, { Allow:'GET' });
      try {
        return js(res, 200, await villageWeather(), { 'Cache-Control':'public, max-age=60' });
      } catch {
        return js(res, 503, { error:'Τα στοιχεία καιρού δεν είναι προσωρινά διαθέσιμα.' });
      }
    }
    if (p.startsWith('/api/admin/')) return await admin(req, res, p.slice('/api/admin/'.length), origin);
    if (p.startsWith('/api/comments/')) {
      if (!comments.enabled) throw failure(503, 'Τα σχόλια δεν είναι διαθέσιμα.');
      const id = p.slice('/api/comments/'.length);
      if (req.method === 'POST' && req.headers.origin !== origin) throw failure(403, 'Μη επιτρεπτή προέλευση.');
      const address = process.env.RENDER ? (req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() : req.socket.remoteAddress;
      if (id.startsWith('auth/')) {
        if (id === 'auth/google' || id === 'auth/google/callback') {
          if (!googleCommentAuth.enabled) throw failure(503, 'Η σύνδεση Google δεν είναι διαθέσιμη.');
          if (req.method !== 'GET') throw failure(405, 'Μη επιτρεπτό αίτημα.');
          const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
          if (id === 'auth/google') {
            const start = googleCommentAuth.start(origin, url.searchParams.get('article'));
            if (!start) throw failure(400, 'Μη έγκυρη διεύθυνση άρθρου.');
            res.writeHead(303, { ...headers, Location: start.url, 'Set-Cookie': start.cookie });
            return res.end();
          }
          const state = googleCommentAuth.read(req, url.searchParams.get('state'));
          if (!state) return js(res, 400, { error: 'Η σύνδεση έληξε. Άνοιξε το άρθρο και δοκίμασε ξανά.' },
            { ...headers, 'Set-Cookie': googleCommentAuth.clear() });
          const address = articleUrl(state.article);
          const cookies = [googleCommentAuth.clear()];
          let result = '';
          try {
            const reader = await googleCommentAuth.finish(origin, url.searchParams.get('code'), state.verifier);
            cookies.push(commentAuth.cookie(reader));
          } catch {
            result = '?comment-login=failed';
          }
          res.writeHead(303, { ...headers, Location: address + result + '#comments-heading', 'Set-Cookie': cookies });
          return res.end();
        }
        if (id === 'auth/logout' && commentAccounts && req.method === 'POST') {
          return js(res, 200, { ok: true }, { 'Set-Cookie': commentAuth.cookie() });
        }
        if (!commentAuth.enabled) throw failure(503, 'Η σύνδεση αναγνωστών δεν είναι διαθέσιμη.');
        if (req.method !== 'POST') throw failure(405, 'Μη επιτρεπτό αίτημα.');
        const input = await requestBody(req, 2048);
        if (id === 'auth/request') return js(res, 200, { challenge: await commentAuth.request(input, address) });
        if (id === 'auth/verify') {
          const reader = await commentAuth.verify(input);
          return js(res, 200, { reader: reader.name }, { 'Set-Cookie': commentAuth.cookie(reader) });
        }
        throw failure(404, 'Η διεύθυνση δεν βρέθηκε.');
      }
      if (!validId(id)) throw failure(404, 'Το άρθρο δεν βρέθηκε.');
      const all = merged(await publicState(id));
      if (!known(all, id)) throw failure(404, 'Το άρθρο δεν βρέθηκε.');
      if (req.method === 'GET') return js(res, 200, { items: await comments.published(id),
        reader: commentAccounts ? (await commentAuth.reader(req))?.name ?? null : undefined });
      if (req.method !== 'POST') throw failure(405, 'Μη επιτρεπτό αίτημα.');
      const reader = commentAccounts ? await commentAuth.reader(req) : null;
      if (commentAccounts && !reader) throw failure(401, 'Συνδέσου με επιβεβαιωμένο email για να σχολιάσεις.');
      const { created, items } = await comments.submit(id, await requestBody(req, 12000), address, reader);
      if (created) await notifyComment(origin, all[id]);
      return js(res, 201, { items });
    }
    if (!['GET','HEAD'].includes(req.method)) throw failure(405, 'Μη επιτρεπτό αίτημα.');
    if (p === '/healthz') return js(res, 200, { ok: true });
    if (p === '/robots.txt') return respond(res, 200, 'User-agent: *\nDisallow: /admin\nDisallow: /api/admin/\nSitemap: ' + origin + '/sitemap.xml\n', 'text/plain; charset=utf-8');
    const share = /^\/koinopoiisi\/(?:(facebook)\/)?([a-z0-9][a-z0-9-]{0,95})$/.exec(p);
    if (share) {
      const [, facebook, id] = share;
      const all = merged(await publicState(id));
      if (!known(all, id)) throw failure(404, 'Το άρθρο δεν βρέθηκε.');
      const address = articleUrl(id);
      const shareUrl = shareOrigin + articleShareAddress(all[id]);
      let target = origin + address;
      if (!local) {
        const ready = await fetch(shareUrl, {
          redirect: 'error', signal: AbortSignal.timeout(3500),
        }).then(async result => {
          if (!result.ok) return false;
          const markup = await result.text();
          return markup.includes('<meta property="og:url" content="' + shareUrl + '">') &&
            ['title', 'description', 'image'].every(field =>
              new RegExp('<meta property="og:' + field + '" content="[^"]+">').test(markup));
        })
          .catch(() => false);
        if (ready) target = shareUrl;
      }
      if (!facebook) return js(res, 200, { url: target });
      res.writeHead(302, { Location: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(target), 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (p === '/index.html' || p === '/masthead.html' || p === '/stavrodromio' || p.startsWith('/stavrodromio/')) {
      const next = p === '/index.html' || p === '/masthead.html' ? '/' : p.slice('/stavrodromio'.length) || '/';
      if (next.startsWith('//') || next.includes('\\')) throw failure(404, 'Η σελίδα δεν βρέθηκε.');
      res.writeHead(308, { Location: encodeURI(next) + url.search }); return res.end();
    }
    if (p === '/site.css') return asset(res, p, __dirname, url.searchParams.get('v') === stylesheetVersion ? 31536000 : 0);
    if (p === '/app.js' || p === '/editor.js') {
      const version = p === '/app.js' ? appVersion : editorVersion;
      return asset(res, p, __dirname, url.searchParams.get('v') === version ? 31536000 : 0);
    }
    if (['/favicon.svg', '/app.webmanifest', '/app-192.png', '/app-512.png'].includes(p)) return asset(res, p, __dirname);
    if (/^\/fonts\/source-serif-4-005-(?:roman|italic)\.woff2$/.test(p) && asset(res, p, __dirname, 31536000)) return;
    if (p === '/images/history/stavrodromi-plateia.jpg' || p === '/images/laografia/plateia-kai-giorti.jpg') {
      res.writeHead(308, { Location: '/og-image.png' }); return res.end();
    }
    if (p === '/og-image.png' || /^\/images\/[A-Za-z0-9._% /()-]+$/.test(p)) {
      if (!p.split('/').includes('..') && asset(res, p, sourceRoot)) return;
      return respond(res, 404, 'Not found', 'text/plain; charset=utf-8');
    }
    const mediaFormat = /^\/uploads\/[a-f0-9]{64}\.(mp4|mp3|m4a|wav)$/.exec(p)?.[1];
    if (mediaFormat) return await uploadedMedia(req, res, p, audioTypes[mediaFormat] || 'video/mp4');
    if (/^\/uploads\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(p)) {
      if (local && asset(res, p, path.resolve(path.dirname(local)), 31536000)) return;
      if (!local) {
        try {
          const image = await fetch(raw + p, { signal: AbortSignal.timeout(8000) });
          if (image.ok) return respond(res, 200, Buffer.from(await image.arrayBuffer()), mimes[path.extname(p)], { 'Cache-Control': 'public, max-age=31536000, immutable' });
          if (image.status !== 404) return respond(res, 502, 'Image unavailable', 'text/plain; charset=utf-8');
        } catch {
          return respond(res, 502, 'Image unavailable', 'text/plain; charset=utf-8');
        }
      }
      return respond(res, 404, 'Not found', 'text/plain; charset=utf-8');
    }
    if (p === '/admin') return html(res, 200, render('admin', { origin, local, teamEnabled: team.enabled, rememberLogin: !!sessionCookieKey, commentsEnabled: comments.enabled, storyEnabled: editorial.enabled }), { 'Cache-Control': 'no-store' });
    if (p === '/steilte-istoria') return html(res, 200, render('submit-story', { origin, p, storyEnabled: editorial.enabled }));
    const formerSettlement = /^\/oikismoi\/(stavrodromi|mavrada)\/?$/.exec(p)?.[1];
    if (formerSettlement) {
      res.writeHead(308, { Location: '/o-topos-mas' + url.search + '#' + formerSettlement });
      return res.end();
    }
    if (communityPaths.includes(p)) return html(res, 200, render('community', { origin, p, state: await publicState() }), publicCacheHeaders);
    if (p === '/egkatastasi') return html(res, 200, render('install', { origin }), publicCacheHeaders);
    const informationName = /^\/(sxetika|epikoinonia)\.html$/.exec(p)?.[1]
      || /^\/afieroma\/(history|laografia|autodioikisi)$/.exec(p)?.[1];
    if (informationName) {
      const source = fs.readFileSync(path.join(sourceRoot, informationName + '.html'), 'utf8');
      const state = p.startsWith('/afieroma/') ? undefined : await publicState();
      return html(res, 200, render('information', { origin, p, state, information: informationPage(source) }), publicCacheHeaders);
    }
    const id = /^\/article-([a-z0-9-]+)\.html$/.exec(p)?.[1];
    const state = await publicState(id);
    const all = merged(state);
    if (p === '/rss.xml') {
      return respond(res, 200, rss(origin, all), 'application/rss+xml; charset=utf-8', { 'Cache-Control': 'public, max-age=45' });
    }
    if (p === '/sitemap.xml') {
      const paths = ['/', '/arxeio', '/paratiritirio', '/egkatastasi', '/sxetika.html', '/epikoinonia.html',
        ...Object.keys(sections).map(key => '/' + key + '.html'), ...communityPaths,
        '/afieroma/history', '/afieroma/laografia', '/afieroma/autodioikisi',
        ...Object.keys(all).filter(id => !all[id].archived).map(articleUrl)];
      const urls = paths.map(path => '<url><loc>' + origin + path + '</loc></url>').join('');
      return respond(res, 200, '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>', 'application/xml; charset=utf-8');
    }
    const params = { origin, all, state, p, newsletterAction, readerBackend };
    if (p === '/') return html(res, 200, render('home', params), publicCacheHeaders);
    if (p === '/paratiritirio') return html(res, 200, render('issues', params), publicCacheHeaders);
    const category = /^\/(reportaz|history|laografia|autodioikisi|istories)\.html$/.exec(p)?.[1];
    if (category || p === '/arxeio') {
      const settlement = url.searchParams.get('oikismos');
      const storyType = url.searchParams.get('eidos');
      return html(res, 200, render('archive', { ...params, category, q: (url.searchParams.get('q') || '').slice(0, 100),
        settlement: known(settlements, settlement) ? settlement : '', storyType: known(storyTypes, storyType) ? storyType : '',
      }), publicCacheHeaders);
    }
    if (known(all, id)) return html(res, 200, render('article', { ...params, article: all[id],
      commentsEnabled: comments.enabled, commentAccounts, commentEmail: commentAuth.enabled,
      commentGoogle: googleCommentAuth.enabled }), publicCacheHeaders);
    return html(res, 404, render('missing', { origin }));
  } catch (error) {
    if (res.headersSent || res.destroyed) return res.destroy();
    const status = error.status || 500;
    if (status >= 500 && !error.status) console.error('Request failed:', error.name, error.code || '');
    const message = error.status ? error.message : 'Παρουσιάστηκε πρόβλημα. Δοκίμασε ξανά.';
    if (p.startsWith('/api/admin/') || p.startsWith('/api/comments/') || p === '/api/story-submissions') return js(res, status, { error: message });
    return html(res, status, render('missing', { origin }));
  }
};
const sweep = setInterval(() => {
  for (const collection of [sessions, attempts]) {
    for (const [key, entry] of collection) if (entry.until < Date.now()) collection.delete(key);
  }
}, 60000);
sweep.unref();
if (require.main === module) {
  createServer(route).listen(Number(process.env.PORT || 4173), '0.0.0.0', () => {
    console.log('Stavrodromio ready');
    if (!local) void publicState();
    if (!local && process.env.RENDER === 'true') {
      const healthUrl = new URL('/healthz', process.env.RENDER_EXTERNAL_URL || 'https://stavrodromio-koinotita.onrender.com');
      setInterval(async () => {
        try {
          const response = await fetch(healthUrl, { signal: AbortSignal.timeout(8000) });
          await response.body?.cancel();
          if (!response.ok) throw new Error('HTTP ' + response.status);
          console.log('[self-ping] OK');
        } catch (error) {
          console.warn('[self-ping] Failed:', error.message);
        }
      }, 14 * 60 * 1000).unref();
    }
  });
}
module.exports = { route, cover };
