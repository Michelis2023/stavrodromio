'use strict';
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assetVersion = filename => createHash('sha256').update(readFileSync(join(__dirname, filename))).digest('hex').slice(0, 12);
const stylesheetVersion = assetVersion('site.css');
const editorVersion = assetVersion('editor.js');
const appVersion = assetVersion('app.js');
(function pages(module) {
const { storyTypes, settlements } = require('./story-fields.cjs');
const name = 'Σταυροδρόμι και Μαυράδα';
const subtitle = 'Κοινότητα Σταυροδρομίου · Δήμος Γορτυνίας';
const tagline = 'Ο τόπος μας, οι άνθρωποί μας, η ιστορία μας.';
const fallbackImage = '/og-image.png';
const shareCovers = require('./share-covers.json');
const socialBrandVersion = '5';
const sharePageVersion = '2';
const about = 'Ιστορία, μνήμη και ανεξάρτητο ρεπορτάζ για το Σταυροδρόμι και τη Μαυράδα Γορτυνίας.';
const sections = {
  reportaz: ['Ρεπορτάζ & Παρεμβάσεις','Έργα, αποφάσεις και ερωτήματα για την κοινότητα.'],
  history: ['Ιστορία & Μνήμη','Τεκμήρια, μαρτυρίες και η διαδρομή του χωριού.'],
  laografia: ['Λαογραφία & Πολιτισμός','Έθιμα, λέξεις και μνήμες της καθημερινής ζωής.'],
  autodioikisi: ['Αυτοδιοίκηση & Κοινωνία','Υποθέσεις της κοινότητας και η εξέλιξή τους.'],
  istories: ['Ιστορίες του τόπου μας','Αναμνήσεις, μαρτυρίες, παραδόσεις και λογοτεχνικά κείμενα.'],
};
const statuses = { pending:'Χωρίς απάντηση', tracking:'Σε παρακολούθηση', answered:'Απαντήθηκε' };
const pageCopy = {
  home: ['Αρχική', {
    title: ['Τίτλος γνωριμίας', 'Ο τόπος μας'],
    text: ['Κείμενο γνωριμίας', 'Γνωρίστε το Σταυροδρόμι και τη Μαυράδα μέσα από τα τοπωνύμια, τις παλιές μαρτυρίες και τα κείμενα για τη ζωή στην κοινότητα σήμερα.'],
    recent: ['Τίτλος πρόσφατων δημοσιεύσεων', 'Πρόσφατα κείμενα'],
    issue: ['Εισαγωγή Παρατηρητηρίου στην Αρχική', 'Τοπικές υποθέσεις και οι τελευταίες εξελίξεις τους.'],
    archiveTitle: ['Τίτλος επιλεγμένου κειμένου από το αρχείο', 'Από την Αλβάνιτσα στο Σταυροδρόμι'],
    archiveDate: ['Ημερομηνία επιλεγμένου τεκμηρίου', '1927-08-20'],
    archiveText: ['Περιγραφή επιλεγμένου κειμένου', 'Η μετονομασία του χωριού από Αλβάνιτσα σε Σταυροδρόμι δημοσιεύτηκε στο ΦΕΚ 179/1927.'],
    archiveLink: ['Σύνδεσμος επιλεγμένου κειμένου', 'https://pandektis.ekt.gr/pandektis/handle/10442/168564'],
  }],
  place: ['Ο τόπος μας', {
    title: ['Τίτλος σελίδας', 'Ο τόπος μας'],
    text: ['Εισαγωγή', 'Το Σταυροδρόμι και η Μαυράδα μέσα από την ιστορία και τις μνήμες της κοινότητας.'],
    village: ['Κείμενο για το Σταυροδρόμι', 'Το Σταυροδρόμι, γνωστό στις παλιές πηγές ως Αλβάνιτσα, ανήκει στη Δημοτική Ενότητα Τροπαίων. Το 1927 μετονομάστηκε σε Σταυροδρόμι.'],
    mavrada: ['Κείμενο για τη Μαυράδα', 'Η Μαυράδα συνδέεται με το Σταυροδρόμι μέσα από τις μνήμες της κοινότητας. Στη ρεματιά της σώζονται η παλιά βρύση και τα ερείπια του νερόμυλου.'],
  }],
  culture: ['Ιστορία & Πολιτισμός', {
    title: ['Τίτλος σελίδας', 'Ιστορία & Πολιτισμός'],
    text: ['Εισαγωγή', 'Ιστορικά τεκμήρια, τοπικά έθιμα και μνήμες από την καθημερινή ζωή.'],
  }],
  observatory: ['Παρατηρητήριο', {
    title: ['Τίτλος σελίδας', 'Παρατηρητήριο'],
    text: ['Εισαγωγή', 'Οι υποθέσεις της κοινότητας, οι απαντήσεις και όσα παραμένουν ανοιχτά.'],
  }],
  about: ['Σχετικά με την ιστοσελίδα', {
    title: ['Τίτλος σελίδας', 'Σχετικά με το Σταυροδρόμι και τη Μαυράδα'],
    text: ['Εισαγωγή', 'Ένας ανεξάρτητος χώρος καταγραφής, μνήμης και δημόσιου λόγου για την Κοινότητα Σταυροδρομίου.'],
  }],
  contact: ['Επικοινωνία', {
    title: ['Τίτλος σελίδας', 'Επικοινωνία'],
    text: ['Εισαγωγή', 'Στείλτε μας παρατηρήσεις, διορθώσεις, υλικό ή ερωτήματα για το Σταυροδρόμι και τη Μαυράδα.'],
  }],
  ...Object.fromEntries(Object.entries(sections).map(([id, [title, summary]]) =>
    [id, [title, { title: ['Τίτλος σελίδας', title], text: ['Εισαγωγή', summary] }]])),
};
const pageCopyPaths = { home:'/', place:'/o-topos-mas', culture:'/istoria-politismos', observatory:'/paratiritirio',
  about:'/sxetika.html', contact:'/epikoinonia.html' };
const pageCopyPath = key => pageCopyPaths[key] || '/' + key + '.html';
const pageCopyKind = field => field.endsWith('Link') ? 'url' : field.endsWith('Date') ? 'date' :
  field === 'title' || field.endsWith('Title') || field === 'recent' ? 'text' : 'textarea';
function siteCopy(state, key) {
  return Object.fromEntries(Object.entries(pageCopy[key][1]).map(([field, [, fallback]]) =>
    [field, state?.pageCopy?.[key]?.[field] ?? fallback]));
}
const link = id => '/' + id + '.html';
const articleUrl = id => '/article-' + encodeURIComponent(id) + '.html';
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paragraphs = text => text.split(/\n\s*\n/).map(paragraph => '<p>' + e(paragraph).replace(/\n/g, '<br>') + '</p>').join('');
const calendar = new Intl.DateTimeFormat('el-GR', { dateStyle:'long', timeZone:'Europe/Athens' });
const time = value => `<time datetime="${e(value)}">${calendar.format(new Date(value + 'T12:00:00Z'))}</time>`;
const allowed = new Set('p div span br hr h2 h3 h4 strong b em i u s ul ol li blockquote a img figure figcaption table thead tbody tr th td dl dt dd details summary sup sub'.split(' '));
const empty = new Set(['br','hr','img']);
const safeUrl = value => typeof value === 'string' && value.length <= 1600 && !/[\\\u0000-\u0020\u007f]/.test(value) && /^(?:\/(?!\/)|https:\/\/)/i.test(value);
function rich(nodes, depth = 0) {
  if (!Array.isArray(nodes) || depth > 30) return '';
  return nodes.map(node => {
    if (typeof node === 'string') return e(node);
    if (!node || !allowed.has(node.tag)) return '';
    let attr = '';
    if (node.tag === 'a' && (safeUrl(node.href) || typeof node.href === 'string' && /^#[a-z0-9_-]+$/i.test(node.href))) attr = ` href="${e(node.href)}" rel="noopener"`;
    if (node.tag === 'img') {
      if (!safeUrl(node.src)) return '';
      attr = ` src="${e(node.src)}" alt="${e(node.alt)}" loading="lazy"`;
    }
    return `<${node.tag}${attr}>` + (empty.has(node.tag) ? '' : rich(node.children, depth + 1) + `</${node.tag}>`);
  }).join('');
}
function videoEmbed(source) {
  const url = new URL(source);
  const { hostname: host, pathname: path, searchParams: query } = url;
  if (['youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
    const id = host === 'youtu.be' ? path.slice(1)
      : path === '/watch' ? query.get('v') : /^\/(?:shorts|live|embed)\/([\w-]+)\/?$/.exec(path)?.[1];
    if (/^[\w-]{11}$/.test(id ?? '')) return ['YouTube', 'https://www.youtube-nocookie.com/embed/' + id];
  }
  if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    const match = /^\/(?:video\/)?(\d+)(?:\/([a-z0-9]+))?\/?$/i.exec(path);
    if (match) {
      const hash = match[2] || query.get('h');
      return ['Vimeo', 'https://player.vimeo.com/video/' + match[1] + (/^[a-z0-9]+$/i.test(hash ?? '') ? '?h=' + hash : '')];
    }
  }
  if (['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com'].includes(host)) {
    const id = /^\/(?:watch\/?|video\.php)$/.test(path) ? query.get('v')
      : /^\/(?:reel|(?:[^/]+\/)?videos)\/(\d+)\/?$/.exec(path)?.[1];
    if (/^\d+$/.test(id ?? '')) {
      const canonical = 'https://www.facebook.com' + (/^\/(?:watch\/?|video\.php)$/.test(path) ? '/watch/?v=' + id : path);
      return ['Facebook', 'https://www.facebook.com/plugins/video.php?show_text=false&href=' + encodeURIComponent(canonical)];
    }
  }
  if (['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'].includes(host)) {
    const id = /^\/@[^/]+\/video\/(\d+)\/?$/.exec(path)?.[1];
    if (id) return ['TikTok', 'https://www.tiktok.com/player/v1/' + id];
  }
  return [];
}
function youtubePoster(embed) {
  return 'https://i.ytimg.com/vi/' + embed.split('/').at(-1) + '/hqdefault.jpg';
}
function linkedMedia(source, preview, title) {
  if (!safeUrl(source) || !/^https:\/\//i.test(source)) return '';
  const [provider, embed] = videoEmbed(source);
  const frame = provider === 'YouTube' ? youtubePoster(embed) : embed ? fallbackImage : '';
  const image = frame ? `<img src="${e(frame)}" alt="" loading="lazy" decoding="async">` : '';
  return `<div class="article-video"${embed && !preview ? ' data-reader-video-slide' : ''}>
    ${embed && !preview ? `<button type="button" class="video-play${frame ? ' video-play-preview' : ''}" data-video-embed="${e(embed)}" data-video-title="${e(title)}" data-provider="${e(provider)}" hidden>${image}Αναπαραγωγή από ${e(provider)}</button>` : image}
    ${embed && preview ? '<p>Η αναπαραγωγή εμφανίζεται μετά τη δημοσίευση, εφόσον το επιτρέπει η υπηρεσία.</p>' : ''}
    <a class="media-file-link" href="${e(source)}" target="_blank" rel="noopener noreferrer">${provider ? 'Προβολή στο ' + e(provider) : 'Άνοιγμα συνδέσμου · ' + e(new URL(source).hostname)}</a>
  </div>`;
}
function socialImage(origin, image) {
  const shareImage = new URL(safeUrl(image) ? image : fallbackImage, origin);
  if (shareImage.origin === origin && Object.hasOwn(shareCovers, shareImage.pathname)) {
    return new URL(shareCovers[shareImage.pathname], origin);
  }
  if (shareImage.origin === origin && shareImage.pathname === fallbackImage) {
    shareImage.searchParams.set('v', socialBrandVersion);
  }
  return shareImage;
}
function socialTags({ origin, url, canonical = url, title, summary, image, imageAlt, article, video }) {
  const cardTitle = title || name;
  const shareImage = socialImage(origin, image);
  const isSiteImage = shareImage.origin === origin && shareImage.pathname === fallbackImage;
  const shareAlt = isSiteImage ? 'Λογότυπο της ιστοσελίδας Σταυροδρόμι και Μαυράδα' : imageAlt;
  const imageExtension = /\.(jpe?g|png|webp)$/i.exec(shareImage.pathname)?.[1].toLowerCase();
  const imageType = imageExtension === 'jpg' ? 'jpeg' : imageExtension;
  return `<link rel="canonical" href="${e(canonical)}"><meta property="og:type" content="${article ? 'article' : 'website'}">
  <meta property="og:locale" content="el_GR"><meta property="og:site_name" content="${e(name)}"><meta property="og:url" content="${e(url)}">
  <meta property="og:title" content="${e(cardTitle)}"><meta property="og:description" content="${e(summary)}">
  <meta property="og:image" content="${e(shareImage.href)}"><meta property="og:image:secure_url" content="${e(shareImage.href)}">
  ${imageType ? `<meta property="og:image:type" content="image/${imageType}">` : ''}
  ${isSiteImage ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ''}
  ${shareAlt ? `<meta property="og:image:alt" content="${e(shareAlt)}">` : ''}
  ${imageType === 'webp' ? `<meta property="og:image" content="${e(socialImage(origin, fallbackImage).href)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ''}
  ${video ? `<meta property="og:video" content="${e(video)}"><meta property="og:video:secure_url" content="${e(video)}"><meta property="og:video:type" content="video/mp4">` : ''}
  <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(cardTitle)}">
  <meta name="twitter:description" content="${e(summary)}"><meta name="twitter:image" content="${e(shareImage.href)}">
  ${shareAlt ? `<meta name="twitter:image:alt" content="${e(shareAlt)}">` : ''}`;
}
function brandIcons(origin = '') {
  const version = '?v=' + socialBrandVersion;
  return `<link rel="icon" href="${e(origin + '/app-192.png' + version)}" type="image/png" sizes="192x192">
  <link rel="icon" href="${e(origin + '/favicon.svg' + version)}" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="${e(origin + '/app-192.png' + version)}">`;
}
function layout(body, { origin, p = '/', title, summary = about, image, imageAlt, video, article = false, privatePage = false, admin = false, shareUrl }) {
  const nav = [
    ['/','Αρχική', /^\/$/],
    ['/o-topos-mas','Ο τόπος μας', /^\/(?:o-topos-mas|sxetika\.html)/],
    ['/reportaz.html','Ενημέρωση', /^\/reportaz\.html$/],
    ['/istoria-politismos','Ιστορία & Πολιτισμός', /^\/(?:istoria-politismos|history\.html|laografia\.html|afieroma\/(?:history|laografia))/],
    ['/istories.html','Ιστορίες του τόπου μας', /^\/(?:istories\.html|steilte-istoria)$/],
    ['/autodioikisi.html','Αυτοδιοίκηση', /^\/(?:autodioikisi\.html|paratiritirio|afieroma\/autodioikisi)$/],
    ['/epikoinonia.html','Επικοινωνία', /^\/epikoinonia\.html$/],
  ];
  return `<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(title ? title + ' | ' + name : name)}</title><meta name="description" content="${e(summary)}">
  ${privatePage ? '<meta name="robots" content="noindex,nofollow">' :
  socialTags({ origin, url: shareUrl || origin + p, canonical: origin + p, title, summary, image, imageAlt, article, video }) +
  `<link rel="alternate" type="application/rss+xml" title="${e(name)}" href="${e(origin + '/rss.xml')}">`}
  ${!privatePage && p === '/' ? '<meta name="follow.it-verification-code" content="5rdQ8QEkX7UtSejdpg4p"/>' : ''}
  <meta name="theme-color" content="#243f32"><link rel="manifest" href="/app.webmanifest">${brandIcons()}
  <link rel="stylesheet" href="/site.css?v=${stylesheetVersion}"></head><body><a class="skip" href="#main">Μετάβαση στο περιεχόμενο</a>
  <header class="mast">
  <div class="brand wrap"><a href="/" class="wordmark">
  <img class="wordmark-emblem" src="/favicon.svg?v=${socialBrandVersion}" width="72" height="72" alt="">
  <span class="wordmark-copy">${e(name)}</span></a>
  <p>${e(tagline)}</p></div>
  <nav class="nav" aria-label="Κύριο μενού"><div class="wrap">${nav.map(([href,label,paths]) =>
    `<a href="${href}"${paths.test(p) ? (href === p ? ' aria-current="page"' : ' aria-current="location"') : ''}>${e(label)}</a>`).join('')}${!privatePage ? '<a class="nav-search" href="/arxeio#q">Αναζήτηση</a>' : ''}</div></nav></header>
  ${p === '/' && !privatePage ? `<aside class="village-weather" aria-label="Καιρός στο Σταυροδρόμι Γορτυνίας">
    <div class="wrap village-weather-inner">
      <span class="village-weather-title">Καιρός στο Σταυροδρόμι</span>
      <span class="village-weather-reading" data-village-weather role="status">Γίνεται λήψη των στοιχείων…</span>
      <a class="village-weather-source" href="https://open-meteo.com/">Open-Meteo</a>
    </div>
  </aside>` : ''}
  <main class="wrap main" id="main">${body}</main>
  <footer class="footer"><div class="wrap"><div><strong>${e(name)}</strong><p>Ανεξάρτητη ιστοσελίδα για το Σταυροδρόμι και τη Μαυράδα Γορτυνίας.</p></div>
  <div><a href="/o-topos-mas">Ο τόπος μας</a><a href="/sxetika.html">Σχετικά με την ιστοσελίδα</a><a href="/epikoinonia.html">Επικοινωνία</a><a href="/arxeio">Αρχείο</a><a href="/egkatastasi">Εγκατάσταση εφαρμογής</a><a href="/admin">Διαχείριση</a></div></div></footer>
  <script src="/app.js?v=${appVersion}" defer></script>
  ${admin ? `<script src="/editor.js?v=${editorVersion}" defer></script>` : ''}</body></html>`;
}
const sorted = all => Object.values(all).filter(item => !item.archived).sort((a,b) => b.date.localeCompare(a.date));
function publicationTime(item) {
  const published = Date.parse(item.publishedAt);
  return Number.isFinite(published) ? published : Date.parse(item.date + 'T12:00:00Z');
}
const xml = value => e(String(value ?? '').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, ''));
function rss(origin, all) {
  const items = Object.values(all).filter(item => !item.archived).map(item => ({
    item, published: publicationTime(item),
  }));
  const entries = items.sort((a, b) => b.published - a.published).map(({ item, published }) => {
    const address = xml(origin + articleUrl(item.id));
    const summary = xml('<p>' + e(item.summary) + '</p>');
    const date = Number.isFinite(published) ? '<pubDate>' + new Date(published).toUTCString() + '</pubDate>' : '';
    return '<item><title>' + xml(item.title) + '</title><link>' + address + '</link>' +
      '<guid>' + address + '</guid><description>' + summary + '</description>' + date + '</item>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>' +
    '<title>' + xml(name) + '</title><link>' + xml(origin + '/') + '</link>' +
    '<description>' + xml(about) + '</description><language>el</language>' +
    '<atom:link href="' + xml(origin + '/rss.xml') + '" rel="self" type="application/rss+xml"/>' +
    entries.join('\n') + '</channel></rss>\n';
}
const label = item => sections[item.sections[0]][0];
const photoAttrs = (image, eager) => image === '/images/dromos-kleistos-lagkadia.jpg'
  ? 'width="1935" height="1089" srcset="/images/parakampsi-640.webp 640w, /images/parakampsi-1280.webp 1280w" sizes="' +
      (eager ? '(max-width: 580px) 95vw, 850px' : '(max-width: 580px) 95vw, 380px') + '"'
  : '';
const photo = (item, eager = false) => item.image ? `<img src="${e(item.image)}" alt="${e(item.alt)}" ${photoAttrs(item.image, eager)} loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''} decoding="async">` : '';
const articleVideos = item => item?.videos ?? (item?.video ? [item.video] : []);
const articleAudios = item => item?.audios ?? [];
const articleLinks = item => item?.videoLinks ?? (item?.videoLink ? [item.videoLink] : []);
function thumbnail(item) {
  const firstVideo = articleVideos(item)[0];
  const frame = item.videoPosters?.[firstVideo] || item.videoPoster;
  const image = (item.heroVideo && frame) || item.image || item.gallery?.[0] || frame;
  const firstLink = articleLinks(item)[0];
  if (image || articleVideos(item).length || !safeUrl(firstLink) || !/^https:\/\//i.test(firstLink)) return image;
  const [provider, embed] = videoEmbed(firstLink);
  return provider === 'YouTube' ? youtubePoster(embed) : '';
}
function shareVideo(item, origin) {
  const src = articleVideos(item)[0];
  return /^\/uploads\/[a-f0-9]{64}\.mp4$/.test(src) && origin.startsWith('https://') ? origin + src : '';
}
function articleDescription(item) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
  const body = item.body?.replace(/<\/?(?:p|div|br|li|h[1-6])\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, entity) => entities[entity]);
  const clean = value => (value || '').replace(/\s+/g, ' ').trim();
  const deck = clean(item.deck);
  const title = clean(item.title);
  const lead = clean(item.summary);
  let bodyText = clean(body);
  for (const heading of [title, deck]) {
    if (heading && (bodyText === heading || bodyText.startsWith(heading + ' '))) {
      bodyText = bodyText.slice(heading.length).trimStart();
    }
  }
  const described = lead && lead !== title && lead !== deck ? lead : bodyText;
  const hasDistinctDeck = deck && described && !deck.startsWith(described) && !described.startsWith(deck);
  const trim = (value, limit) => value.length <= limit ? value :
    (value.slice(0, limit - 1).replace(/\s+\S*$/, '').trimEnd() || value.slice(0, limit - 1)) + '…';
  if (hasDistinctDeck) {
    const subtitle = trim(deck, 90);
    const separator = /[\p{P}]$/u.test(subtitle) ? ' ' : '. ';
    return subtitle + separator + trim(described, 200 - subtitle.length - separator.length);
  }
  const text = (described || deck || clean(body)) ||
    (articleVideos(item).length || articleLinks(item).length ? 'Δημοσίευση με βίντεο στην ιστοσελίδα Σταυροδρόμι και Μαυράδα.' : about);
  if (text.length <= 200) return text;
  const firstPart = text.slice(0, 200);
  const sentenceEnd = /[.!;…](?=\s|$)/gu;
  const complete = [...firstPart.matchAll(sentenceEnd)].at(-1);
  if (complete && complete.index >= 95) return firstPart.slice(0, complete.index + 1);
  return text.slice(0, 199).replace(/\s+\S*$/, '').trimEnd() + '…';
}
function renderShare(origin, articleOrigin, item, image) {
  const address = articleOrigin + articleUrl(item.id);
  const title = item.title;
  const summary = articleDescription(item);
  const imageAlt = item.image ? item.alt : image && !item.gallery?.length ? 'Καρέ του βίντεο' : '';
  return `<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(title)} | ${e(name)}</title>
  <meta name="description" content="${e(summary)}">
  ${socialTags({ origin, url: origin + articleShareAddress(item), title, summary, image, imageAlt, article: true, video: shareVideo(item, articleOrigin) })}
  ${brandIcons(articleOrigin)}
  <style>
  body{margin:0;background:#f6f3eb;color:#252820;font:1.15rem/1.55 Georgia,serif}
  main{box-sizing:border-box;max-width:44rem;margin:auto;padding:2rem 1.25rem}
  h1{font-size:clamp(1.75rem,5vw,2.75rem);line-height:1.15;margin:.65rem 0 1rem}
  a{color:#202e25} img{display:block;width:100%;height:auto;border-radius:.3rem}
  .read{display:inline-block;background:#202e25;color:#fff;padding:.7rem 1rem;border-radius:.3rem}
  </style>
  </head><body><main><a href="${e(articleOrigin + '/')}">${e(name)}</a>
  <h1>${e(title)}</h1>
  <img src="${e(socialImage(origin, image).href)}" alt="${e(imageAlt || '')}">
  <p>${e(summary)}</p><a class="read" href="${e(address)}">Διάβασε το άρθρο</a></main></body></html>`;
}
function articleShareAddress(item) {
  const revision = createHash('sha256').update(JSON.stringify([sharePageVersion, socialBrandVersion, item.title, articleDescription(item), thumbnail(item)])).digest('hex').slice(0, 16);
  return articleUrl(item.id) + '?preview=' + revision;
}
const cardThumbnails = new Map([
  ['/images/sxoleio/sxoleio-stavrodromio-2026.jpg', '/images/card-school-720.jpg'],
  ['/images/keraies-stavros/stauros-001.JPG', '/images/card-antennas-720.jpg'],
  ['/images/koimitirio/IMG_20260420_184806.jpg', '/images/card-cemetery-720.jpg'],
  ['/images/nero/IMG_20260420_181010.jpg', '/images/card-water-720.jpg'],
  ['/images/tsimento-01.jpg', '/images/card-concrete-720.jpg'],
]);
const cardPhoto = (item, eager) => {
  const originalImage = thumbnail(item);
  const image = (!eager && cardThumbnails.get(originalImage)) || originalImage;
  return photo({ image, alt: item.image ? item.alt : '' }, eager);
};
const head = (title, more = '') => `<div class="section-head"><h2>${e(title)}</h2>${more}</div>`;
const cards = items => items.length ? `<div class="cards">${items.map(item => `<article class="card">
  ${thumbnail(item) ? `<a class="card-photo" href="${articleUrl(item.id)}" tabindex="-1" aria-hidden="true">${cardPhoto(item)}</a>` : ''}
  <div class="card-copy"><div class="eyebrow">${e(label(item))}</div><h3><a href="${articleUrl(item.id)}">${e(item.title)}</a></h3>
  <p>${e(item.summary)}</p>${time(item.date)}</div></article>`).join('')}</div>` : '<p class="notice">Δεν βρέθηκαν κείμενα.</p>';
const issue = item => `<li><div><strong>${item.article ? `<a href="${articleUrl(item.article)}">${e(item.title)}</a>` : e(item.title)}</strong>
  ${time(item.date)}${item.update ? `<p>${e(item.update)}</p>` : ''}</div><span class="status ${e(item.status)}">${e(statuses[item.status])}</span></li>`;
const intro = (kicker,title,summary) => `<div class="page-intro"><div class="eyebrow">${e(kicker)}</div><h1>${e(title)}</h1><p>${e(summary)}</p></div>`;
const features = {
  history: 'Το Σταυροδρόμι μέσα στον χρόνο',
  laografia: 'Καθημερινή ζωή, έθιμα και μνήμες από το Σταυροδρόμι',
  autodioikisi: 'Ένα ζωντανό παρατηρητήριο του τόπου',
};
const options = values => Object.entries(values).map(([key,value]) => `<option value="${key}">${e(Array.isArray(value) ? value[0] : value)}</option>`).join('');
const normalize = value => value.toLocaleLowerCase('el').normalize('NFD').replace(/\p{M}/gu,'').replace(/ς/g,'σ').trim();
const searchEntities = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', laquo:'«', raquo:'»', ndash:'–', mdash:'—', hellip:'…' };
function articleSearchText(item) {
  const body = String(item.body ?? '')
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:p|div|h[1-6]|br|hr|li|blockquote|figure|figcaption|tr|td|th|dt|dd|summary)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (reference, entity) => {
      if (entity[0] !== '#') {
        const name = entity.toLowerCase();
        return Object.hasOwn(searchEntities, name) ? searchEntities[name] : reference;
      }
      const hex = entity[1].toLowerCase() === 'x';
      const point = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : reference;
    });
  return normalize([item.title, item.summary, item.byline, item.author, item.period,
    settlements[item.settlement], storyTypes[item.storyType], body].join(' ').replace(/\s+/g, ' '));
}

const newsletter = action => action ? `<section class="panel newsletter" aria-labelledby="newsletter-heading">
  <h2 id="newsletter-heading">Λάβε τις νέες δημοσιεύσεις με email</h2>
  <form action="${e(action)}" method="post">
    <label for="newsletter-email">Διεύθυνση email</label>
    <div class="newsletter-fields"><input id="newsletter-email" name="email" type="email" autocomplete="email" maxlength="254" required>
      <button type="submit">Εγγραφή</button></div>
  </form>
  <p>Το follow.it στέλνει το μήνυμα επιβεβαίωσης και τις ενημερώσεις. Σε κάθε email θα βρεις σύνδεσμο διαγραφής.</p>
</section>` : '';

function render(kind, params) {
  const { origin, p, all, state, article, category, q, local, preview, information, teamEnabled, rememberLogin, newsletterAction, commentsEnabled, commentAccounts, commentEmail, commentGoogle, readerBackend } = params;
  const rememberDevice = rememberLogin ? '<label><input type="checkbox" name="remember" checked> Να με θυμάσαι σε αυτή τη συσκευή</label>' : '';
  if (kind === 'install') return layout(`${intro('Σταυροδρόμι στο κινητό', 'Εγκατάσταση εφαρμογής', 'Άνοιξε το Σταυροδρόμι από το εικονίδιό του στην αρχική οθόνη.')}
    <div class="install-guide">
      <button type="button" id="install-app" hidden>Εγκατάσταση εφαρμογής</button>
      <p id="installed-app" role="status" hidden>Έχεις ανοίξει το Σταυροδρόμι ως εφαρμογή.</p>
      <section aria-labelledby="install-ios"><h2 id="install-ios">iPhone και iPad</h2><ol>
        <li>Άνοιξε το Σταυροδρόμι στο Safari.</li>
        <li>Πάτησε «Κοινή χρήση» και έπειτα «Προσθήκη στην οθόνη Αφετηρίας».</li>
        <li>Ενεργοποίησε το «Άνοιγμα ως εφαρμογής ιστού», αν εμφανίζεται, και πάτησε «Προσθήκη».</li>
      </ol></section>
      <section aria-labelledby="install-android"><h2 id="install-android">Android</h2><ol>
        <li>Άνοιξε το Σταυροδρόμι στο Chrome.</li>
        <li>Πάτησε τις τρεις τελείες και έπειτα «Εγκατάσταση εφαρμογής» ή «Προσθήκη στην αρχική οθόνη».</li>
        <li>Πάτησε «Εγκατάσταση» και άνοιξε την εφαρμογή από το εικονίδιό της.</li>
      </ol></section>
    </div>`, { origin, p:'/egkatastasi', title:'Εγκατάσταση εφαρμογής' });
  if (kind === 'home') {
    const copy = siteCopy(state, 'home');
    const items = sorted(all).sort((a,b) => publicationTime(b) - publicationTime(a));
    const lead = items.find(item => item.id === state.featured) || items[0];
    const recent = items.filter(item => item.id !== lead.id).slice(0,6);
    return layout(`<h1 class="sr-only">${e(name)}</h1>
      <section class="lead${thumbnail(lead) ? '' : ' lead-text'}">${thumbnail(lead) ? `<a class="lead-photo" href="${articleUrl(lead.id)}" tabindex="-1" aria-hidden="true">${cardPhoto(lead,true)}</a>` : ''}
      <div class="lead-copy"><div class="eyebrow">Κύριο θέμα · ${e(label(lead))}</div><h2><a href="${articleUrl(lead.id)}">${e(lead.title)}</a></h2>
      <p>${e(lead.summary)}</p>${time(lead.date)}<a class="text-link" href="${articleUrl(lead.id)}">Διάβασε το άρθρο ↗</a></div></section>
      <section class="village-intro" aria-labelledby="village-intro-title">
        <div class="village-intro-copy">
          <h2 id="village-intro-title">${e(copy.title)}</h2>
          ${paragraphs(copy.text)}
          <ul class="village-intro-links">
            <li><a href="/o-topos-mas">Γνωρίστε το Σταυροδρόμι και τη Μαυράδα</a></li>
            <li><a href="/steilte-istoria">Στείλτε μας την ιστορία σας</a></li>
          </ul>
        </div>
        <figure class="village-intro-photo">
          <img src="/images/card-school-720.jpg" alt="Το παλιό δημοτικό σχολείο του Σταυροδρομίου" loading="lazy" decoding="async">
          <figcaption>Το παλιό δημοτικό σχολείο</figcaption>
        </figure>
      </section>
      ${newsletterAction ? `<aside class="newsletter-banner" aria-label="Ενημερώσεις με email">
        <div><strong>Νέα από τον τόπο μας</strong><p>Λάβε τις νέες δημοσιεύσεις στο email σου.</p></div>
        <a href="#newsletter-heading">Εγγραφή με email <span aria-hidden="true">↓</span></a>
      </aside>` : ''}
      <div class="front-grid"><section>${head(copy.recent,'<a href="/arxeio">Όλο το αρχείο ↗</a>')}${cards(recent)}</section>
      <aside>${head('Παρατηρητήριο')}<div class="issue-panel">${paragraphs(copy.issue)}
      <ul class="issues">${state.issues.slice(0,4).map(issue).join('')}</ul><a class="text-link" href="/paratiritirio">Όλα τα ζητήματα ↗</a></div>
      <section class="archive-feature" aria-labelledby="popular-articles-title" data-popular-articles hidden>
        <h2 id="popular-articles-title">Δημοφιλέστερα άρθρα</h2>
        <ol></ol>
      </section>
      <section class="archive-feature" aria-labelledby="archive-feature-title">
        <h2 id="archive-feature-title">Από το αρχείο</h2>
        <article>
          ${time(copy.archiveDate)}
          <h3>${e(copy.archiveTitle)}</h3>
          ${paragraphs(copy.archiveText)}
          ${safeUrl(copy.archiveLink) ? `<a href="${e(copy.archiveLink)}">Δείτε την πηγή</a>` : ''}
        </article>
      </section></aside></div>
      ${newsletter(newsletterAction)}
      <section class="topics">${head('Θεματικές ενότητες')}<div class="topic-grid">${Object.keys(sections).map(id => {
        const { title, text } = siteCopy(state, id);
        return `<a href="${link(id)}"><h3>${e(title)}</h3><p>${e(text)}</p></a>`;
      }).join('')}</div></section>`, { origin });
  }
  if (kind === 'community' && p === '/o-topos-mas') {
    const { title, text: summary, village, mavrada } = siteCopy(state, 'place');
    return layout(`${intro(subtitle, title, summary)}
      <div class="reading place-guide">
        <section aria-labelledby="stavrodromi">
          <h2 id="stavrodromi">Σταυροδρόμι</h2>
          ${paragraphs(village)}
          <figure class="village-intro-photo"><img src="/images/card-school-720.jpg" alt="Το παλιό δημοτικό σχολείο του Σταυροδρομίου" loading="lazy" decoding="async"><figcaption>Το παλιό δημοτικό σχολείο</figcaption></figure>
          <p><a href="/sxetika.html#to-chorio">Οδηγός για το χωριό</a> · <a href="/afieroma/history">Ιστορικό αφιέρωμα</a></p>
        </section>
        <section aria-labelledby="mavrada">
          <h2 id="mavrada">Μαυράδα</h2>
          ${paragraphs(mavrada)}
          <p><a href="/afieroma/laografia">Λαογραφικό αφιέρωμα</a></p>
        </section>
        <section aria-labelledby="place-bibliography">
          <h2 id="place-bibliography">Βιβλιογραφία</h2>
          <p>Γεώργιος Ι. Μιχαλακόπουλος, <cite>Το Σταυροδρόμι Αρκαδίας και ο οικισμός Μαυράδας</cite>, τόμος Α΄, Χίος, 1998. <a href="https://vivl-spartis.lak.sch.gr/lakonian-bibliography-el/lakonian-catalogue-el/160-peloponissos?start=9">Καταχώριση στη βιβλιογραφία της Δημόσιας Κεντρικής Βιβλιοθήκης Σπάρτης</a>.</p>
        </section>
        <p><a href="/istories.html">Ιστορίες του τόπου μας</a> · <a href="/steilte-istoria">Στείλτε μας την ιστορία σας</a></p>
      </div>`, { origin, p, title, summary });
  }
  if (kind === 'community') {
    const { title, text: summary } = siteCopy(state, 'culture');
    const links = [['/history.html', 'Ιστορία & Μνήμη'], ['/laografia.html', 'Λαογραφία & Πολιτισμός'],
      ['/afieroma/history', 'Ιστορικό αφιέρωμα'], ['/afieroma/laografia', 'Λαογραφικό αφιέρωμα']];
    return layout(`${intro('', title, summary)}<div class="topic-grid">${links.map(([href, label]) =>
        `<a href="${e(href)}"><h2>${e(label)}</h2></a>`).join('')}</div>`, { origin, p, title, summary });
  }
  if (kind === 'submit-story') {
    const title = 'Στείλτε μας την ιστορία σας';
    const summary = 'Μοιραστείτε μια ανάμνηση, μια μαρτυρία ή ένα κείμενο για το Σταυροδρόμι και τη Μαυράδα.';
    return layout(`<p><a href="/istories.html">← Ιστορίες του τόπου μας</a></p>${intro('', title, summary)}
      ${params.storyEnabled ? `<form class="panel narrow" id="story-submission" method="post" action="/api/story-submissions">
        <label>Τίτλος <input name="title" maxlength="240" required></label>
        <label>Είδος κειμένου <select name="storyType" required><option value="" disabled hidden selected>Επιλέξτε είδος κειμένου</option>${options(storyTypes)}</select></label>
        <label>Όνομα ή ψευδώνυμο για δημοσίευση <input name="byline" maxlength="120" required></label>
        <label>Χρονολογία ή περίοδος <input name="period" maxlength="80"></label>
        <label>Η ιστορία σας <textarea name="body" rows="12" maxlength="12000" required></textarea></label>
        <label hidden>Ιστότοπος <input name="website" tabindex="-1" autocomplete="off"></label>
        <p id="story-privacy">Οι διαχειριστές θα διαβάσουν το κείμενο πριν αποφασίσουν αν θα δημοσιευτεί. Αποφύγετε τηλέφωνα, διευθύνσεις και ευαίσθητα στοιχεία τρίτων. Για διόρθωση ή ανάκληση, χρησιμοποιήστε τη σελίδα <a href="/epikoinonia.html">Επικοινωνία</a>.</p>
        <label class="story-consent"><input type="checkbox" name="consent" value="yes" required aria-describedby="story-privacy"> Έχω δικαίωμα να υποβάλω το κείμενο και συμφωνώ να δημοσιευτεί μαζί με το όνομα ή ψευδώνυμο που έδωσα, μετά από έγκριση.</label>
        <button type="submit">Αποστολή για έγκριση</button>
        <p role="status" id="story-submission-status"></p>
      </form>` : '<p>Η φόρμα υποβολής είναι προσωρινά μη διαθέσιμη. <a href="/epikoinonia.html">Επικοινωνήστε μαζί μας</a>.</p>'}`,
      { origin, p, title, summary, privatePage: true });
  }
  if (kind === 'archive') {
    const { title, text: summary } = category ? siteCopy(state, category) :
      { title: 'Αρχείο κειμένων', text: 'Δημοσιεύσεις ανά ενότητα. Η αναζήτηση περιλαμβάνει και το κείμενο των άρθρων.' };
    const { settlement, storyType } = params;
    const filterFields = q ? { q } : {};
    if (settlement) filterFields.oikismos = settlement;
    if (storyType) filterFields.eidos = storyType;
    const searchSuffix = Object.keys(filterFields).length ? '?' + new URLSearchParams(filterFields) : '';
    const query = normalize(q.replace(/\s+/g, ' '));
    const items = sorted(all).filter(item => (!category || item.sections.includes(category) || (category === 'istories' && item.storyType)) &&
      (!settlement || item.settlement === settlement || (settlement !== 'both' && item.settlement === 'both')) &&
      (!storyType || item.storyType === storyType) &&
      (!query || articleSearchText(item).includes(query)));
    const filter = (field, label, values, selected) => `<label>${label}<select name="${field}"><option value="">Όλα</option>
      ${Object.entries(values).map(([value, caption]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${e(caption)}</option>`).join('')}</select></label>`;
    return layout(`${intro('Κείμενα',title,summary)}
      ${category === 'istories' ? `<p><a class="text-link" href="${e((readerBackend || '') + '/steilte-istoria')}">Στείλτε μας την ιστορία σας ↗</a></p>` : ''}
      <form class="search" role="search" action="${e((readerBackend || '') + p)}"${readerBackend ? ' data-reader-search' : ''}><label class="sr-only" for="q">Αναζήτηση κειμένων</label>
      <input id="q" name="q" type="search" maxlength="100" placeholder="Αναζήτηση κειμένων" value="${e(q)}">
      ${readerBackend || (category && category !== 'istories') ? (storyType ? `<input type="hidden" name="eidos" value="${e(storyType)}">` : '') : filter('eidos', 'Είδος ιστορίας', storyTypes, storyType)}
      <button>Αναζήτηση</button></form>
      ${q || settlement || storyType ? `<p class="search-summary">Αποτελέσματα${q ? ' για «' + e(q) + '»' : ''} (${items.length}) · <a href="${e(p)}">Καθαρισμός αναζήτησης</a></p>` : ''}
      ${readerBackend ? '<p class="search-summary" data-reader-search-status role="status" hidden></p>' : ''}
      <div class="filters">${[['','Όλα'],...Object.entries(sections).map(([key,[label]]) => [key,label])].map(([id,label]) =>
      `<a href="${e((id ? link(id) : '/arxeio') + searchSuffix)}"${(category || '') === id ? ' aria-current="page"' : ''}>${e(label)}</a>`).join('')}</div>
      ${features[category] ? `<a class="feature-link" href="/afieroma/${category}"><span class="eyebrow">Αφιέρωμα</span><strong>${e(features[category])} ↗</strong></a>` : ''}
      ${items.length || !features[category] || q ? cards(items) : ''}`,
      { origin,p,title,summary });
  }
  if (kind === 'information') {
    const { title, summary, image, heading, body, sidebar } = information;
    const key = p === '/sxetika.html' ? 'about' : p === '/epikoinonia.html' ? 'contact' : '';
    const copy = key ? siteCopy(state, key) : null;
    const villageGuide = p === '/sxetika.html' ? `<section class="village-intro" id="to-chorio" aria-labelledby="village-guide-title">
      <div class="village-intro-copy">
        <h2 id="village-guide-title">Μια πρώτη γνωριμία με το Σταυροδρόμι</h2>
        <p>Το Σταυροδρόμι είναι χωριό της Γορτυνίας, στην Αρκαδία, και ανήκει στη Δημοτική Ενότητα Τροπαίων. Θα το συναντήσετε στις παλιές πηγές ως Αλβάνιτσα, το όνομα που είχε μέχρι τη μετονομασία του το 1927.</p>
        <ul>
          <li><strong>Η Αλβάνιτσα των παλιών χρόνων.</strong> Διαβάστε <a href="/afieroma/history">το ιστορικό αφιέρωμα</a> και δείτε <a href="https://pandektis.ekt.gr/pandektis/handle/10442/168564">την καταχώριση της μετονομασίας</a>.</li>
          <li><strong>Το παλιό δημοτικό σχολείο.</strong> Γνωρίστε <a href="/article-laografiko-mouseio-syllogos.html">την ιστορία του λαογραφικού υλικού του χωριού</a>.</li>
          <li><strong>Η ρεματιά της Μαυράδας.</strong> Διαβάστε για την παλιά βρύση και τον νερόμυλο στο <a href="/afieroma/laografia">λαογραφικό αφιέρωμα</a>.</li>
        </ul>
        <a class="text-link" href="https://www.openstreetmap.org/?mlat=37.705017&amp;mlon=21.951108#map=15/37.705017/21.951108">Δείτε το Σταυροδρόμι στον χάρτη</a>
      </div>
      <figure class="village-intro-photo">
        <img src="/images/card-school-720.jpg" alt="Το παλιό δημοτικό σχολείο του Σταυροδρομίου" loading="lazy" decoding="async">
        <figcaption>Το παλιό δημοτικό σχολείο</figcaption>
      </figure>
    </section>` : '';
    return layout(`${villageGuide}${copy ? intro('', copy.title, copy.text) : `<div class="page-intro">${heading}</div>`}
      <div class="information-page${sidebar ? ' front-grid' : ''}">
        <div class="information-body reading">${body}</div>
        ${sidebar ? `<aside class="information-sidebar" aria-label="Συμπληρωματικές πληροφορίες">${sidebar}</aside>` : ''}
      </div>`, { origin, p, title: copy?.title ?? title, summary: copy?.text ?? summary, image });
  }
  if (kind === 'issues') {
    const { title, text } = siteCopy(state, 'observatory');
    return layout(`${intro('Αυτοδιοίκηση', title, text)}
      <div class="observatory">${Object.entries(statuses).map(([status,label]) => {
      const items = state.issues.filter(item => item.status === status).sort((a,b) => b.date.localeCompare(a.date));
      return `<section>${head(label)}<ul class="issues">${items.map(issue).join('') || '<li>Κανένα ζήτημα.</li>'}</ul></section>`;
      }).join('')}</div>`, { origin, p, title, summary: text });
  }
  if (kind === 'article') {
    const address = articleUrl(article.id);
    const shareUrl = readerBackend ? origin + articleShareAddress(article) : '';
    const facebook = shareUrl ? 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl)
      : '/koinopoiisi/facebook/' + encodeURIComponent(article.id);
    const related = sorted(all).filter(item => item.id !== article.id &&
      (item.sections.includes(article.sections[0]) || (article.storyType && (item.storyType === article.storyType ||
        (article.settlement && item.storyType && item.settlement === article.settlement))))).slice(0,3);
    const coverImage = article.hero ? article.image || article.gallery?.[0] : '';
    const gallery = (article.gallery ?? []).filter(src => src !== coverImage);
    const poster = thumbnail(article);
    const videos = articleVideos(article);
    const audios = articleAudios(article);
    const mediaLinks = articleLinks(article);
    const leadVideo = article.heroVideo ? videos[0] : '';
    const words = article.body?.replace(/<[^>]*>|&(?:#\d+|#x[0-9a-f]+|[a-z]+);/gi, ' ')
      .match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
    const readingMinutes = Math.ceil(words / 200);
    const videoFrame = (src, index) => article.videoPosters?.[src] || (index === 0 ? article.videoPoster : '') || fallbackImage;
    const videoPlayer = (src, index) => `<div class="article-video" data-reader-video-slide>
      <video controls playsinline preload="none" aria-label="Βίντεο${videos.length > 1 ? ' ' + (index + 1) : ''}" src="${e(src)}" poster="${e(videoFrame(src, index))}">Ο περιηγητής σου δεν υποστηρίζει αναπαραγωγή βίντεο.</video>
      ${preview ? '' : `<a class="media-file-link" href="${e(src)}">Άνοιγμα αρχείου βίντεο${videos.length > 1 ? ' ' + (index + 1) : ''}</a>`}
    </div>`;
    return layout(`<article class="story"><header class="story-head"><a class="eyebrow" href="${link(article.sections[0])}">${e(label(article))}</a>
      <h1>${e(article.title)}</h1>${article.deck ? `<p class="deck">${e(article.deck)}</p>` : ''}
      <p class="byline">${time(article.date)}${article.byline || article.author ? ' · ' + e(article.byline || article.author) : ''}${article.sourceLine ? ' · ' + e(article.sourceLine) : ''}
      ${article.updated ? `<br>Επικαιροποίηση ${time(article.updated)}` : ''}</p>
      ${[storyTypes[article.storyType], settlements[article.settlement], article.period].some(Boolean)
        ? `<p class="byline">${[storyTypes[article.storyType], settlements[article.settlement], article.period].filter(Boolean).map(e).join(' · ')}</p>` : ''}
      ${readingMinutes ? `<p class="byline">Χρόνος ανάγνωσης · ${readingMinutes} ${readingMinutes === 1 ? 'λεπτό' : 'λεπτά'}</p>` : ''}
      ${article.archived ? '<p class="notice">Προγενέστερη εκδοχή. <a href="/article-gortynias-parakampsi-lagkadia.html">Νεότερη δημοσίευση</a></p>' : ''}</header>
      ${coverImage ? `<figure class="hero-figure">${photo({ image: coverImage, alt: article.alt || 'Φωτογραφία εξωφύλλου' },true)}${article.caption ? '<figcaption>' + e(article.caption) + '</figcaption>' : ''}</figure>` : ''}
      ${leadVideo ? `<div class="article-media article-lead-video">${videos.map(videoPlayer).join('')}</div>` : ''}
      ${article.body ? `<label class="reading-size story-head" hidden>Μέγεθος γραμμάτων <select data-reading-size aria-controls="article-text"><option value="small">Μικρό</option><option value="normal" selected>Κανονικό</option><option value="large">Μεγάλο</option><option value="larger">Μεγαλύτερο</option></select></label><div id="article-text" class="reading article-body">${article.body.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"')}</div>` : ''}
      ${videos.length && !leadVideo ? `<section class="article-media" aria-labelledby="article-video">
        <h2 id="article-video">Βίντεο</h2>
        ${videos.map(videoPlayer).join('')}
      </section>` : ''}
      ${audios.length ? `<section class="article-media" aria-labelledby="article-audio">
        <h2 id="article-audio">Ήχος και podcast</h2>
        ${audios.map((src, index) => {
          const label = 'Αρχείο ήχου' + (audios.length > 1 ? ' ' + (index + 1) : '');
          return `<div class="article-audio">
            <audio controls preload="none" aria-label="${label}" src="${e(src)}">Ο περιηγητής σου δεν υποστηρίζει αναπαραγωγή ήχου.</audio>
            ${preview ? '' : `<a class="media-file-link" href="${e(src)}">Άνοιγμα: ${label}</a>`}
          </div>`;
        }).join('')}
      </section>` : ''}
      ${mediaLinks.length ? `<section class="article-media" aria-labelledby="article-external-video">
        <h2 id="article-external-video">Σύνδεσμοι</h2>
        ${mediaLinks.map(url => linkedMedia(url, preview, article.title)).join('')}
      </section>` : ''}
      ${gallery.length ? `<section class="article-media" aria-labelledby="article-gallery">
        <h2 id="article-gallery">Φωτογραφίες</h2>
        <div class="article-gallery">${gallery.map((src, i) => `<figure><img src="${e(src)}" alt="Φωτογραφία ${i + 1} από τη δημοσίευση" loading="lazy" decoding="async"></figure>`).join('')}</div>
      </section>` : ''}
      ${article.sourceNotes && !preview ? `<details class="source-notes"><summary>Στοιχεία της αρχικής δημοσίευσης</summary><div class="source-notes-grid">${article.sourceNotes}</div></details>` : ''}
      ${preview ? '' : `<div class="story-actions"><a href="${link(article.sections[0])}">Πίσω στην ενότητα</a>
        <a href="${e(facebook)}" target="_blank" rel="noopener">Κοινοποίηση στο Facebook</a>
        <details class="article-share" data-article-share data-title="${e(article.title)}"${shareUrl ? '' : ` data-share-endpoint="/koinopoiisi/${encodeURIComponent(article.id)}"`}>
          <summary>Κοινοποίηση</summary>
          <div class="article-share-options">
            <button type="button" data-native-share hidden disabled>Κοινοποίηση σε εφαρμογή</button>
            <button type="button" class="secondary" data-copy-link hidden disabled>Αντιγραφή συνδέσμου</button>
            <button type="button" class="secondary" data-retry-share hidden>Δοκίμασε ξανά</button>
            <label>Σύνδεσμος με προεπισκόπηση <input type="url" readonly${shareUrl ? ` value="${e(shareUrl)}"` : ' disabled'}></label>
            <p role="status"></p>
          </div>
        </details></div>`}</article>
      ${readerBackend ? `<section class="article-comments" aria-labelledby="comments-heading"><h2 id="comments-heading">Σχόλια</h2>
        <a href="${e(readerBackend + address + '#comments-heading')}">Δες τα σχόλια ή γράψε το δικό σου</a></section>` : ''}
      ${!preview && commentsEnabled ? `<section class="article-comments" aria-labelledby="comments-heading" data-comments="/api/comments/${e(encodeURIComponent(article.id))}">
        <h2 id="comments-heading">Σχόλια</h2>
        <div data-comment-list></div>
        ${commentGoogle ? `<div data-comment-google>
          <p>Το όνομα από το προφίλ Google εμφανίζεται δίπλα στα σχόλια. Το email μένει ιδιωτικό.</p>
          <a href="/api/comments/auth/google?article=${encodeURIComponent(article.id)}">Σύνδεση με Google</a>
        </div>` : ''}
        ${commentEmail ? `<form method="post" data-comment-login hidden>
          <h3>Σύνδεση για σχόλια</h3>
          <p>Στην πρώτη εγγραφή συμπλήρωσε το ονοματεπώνυμό σου. Θα εμφανίζεται δίπλα στα σχόλια. Το email σου μένει ιδιωτικό.</p>
          <label>Email <input type="email" name="email" autocomplete="email" required maxlength="254"></label>
          <label>Όνομα <input name="first" autocomplete="given-name" maxlength="45"></label>
          <label>Επώνυμο <input name="last" autocomplete="family-name" maxlength="45"></label>
          <button type="submit">Στείλε κωδικό στο email μου</button>
        </form>
        <form method="post" data-comment-verify hidden>
          <label>Κωδικός email <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
          <button type="submit">Επιβεβαίωση και σύνδεση</button>
          <button type="button" class="secondary" data-comment-back>Νέος κωδικός</button>
        </form>` : ''}
        ${commentAccounts ? '<div data-comment-reader hidden><span></span> <button type="button" class="secondary">Αποσύνδεση</button></div>' : ''}
        <form method="post" data-comment-form hidden>
          <p>Το σχόλιό σου δημοσιεύεται αμέσως. Η διαχείριση αφαιρεί προσβολές, απειλές, προτροπές σε βία, ανεπιθύμητη διαφήμιση και προσωπικά στοιχεία τρίτων.</p>
          ${commentAccounts ? '' : '<label>Όνομα ή ψευδώνυμο <input name="name" required maxlength="60"></label>'}
          <label>Σχόλιο <textarea name="body" required maxlength="2000" rows="4"></textarea></label>
          <label hidden>Ιστότοπος <input name="website" tabindex="-1" autocomplete="off"></label>
          <button type="submit">Υποβολή σχολίου</button>
        </form>
        <p role="status" data-comment-status></p>
        <noscript><p>Ενεργοποίησε τη JavaScript για να δεις ή να υποβάλεις σχόλια.</p></noscript>
      </section>` : ''}
      ${preview ? '' : newsletter(newsletterAction)}
      ${related.length ? '<section class="topics">' + head('Σχετικά κείμενα') + cards(related) + '</section>' : ''}`,
      { origin,p:address,title:article.title,summary:articleDescription(article),image:poster,imageAlt:article.image && poster === article.image ? article.alt : poster && !article.gallery?.includes(poster) ? 'Εικόνα προεπισκόπησης του βίντεο' : '',video:shareVideo(article, origin),article:true,privatePage:preview,shareUrl });
  }
  if (kind === 'admin') return layout(`${intro('Σύνταξη','Διαχείριση','Κείμενα, ιστορίες και υποθέσεις του Παρατηρητηρίου.')}
    <p id="feedback" role="status" aria-live="polite"></p>
    <button type="button" id="retry-session" class="secondary" hidden>Δοκίμασε ξανά</button>
    <noscript><p>Ενεργοποίησε τη JavaScript για να ανοίξεις τη Διαχείριση.</p></noscript>
    <section class="panel narrow" id="login-panel" hidden><h2 id="login-heading">Σύνδεση διαχειριστή</h2><form id="login" method="post" action="/api/admin/login">
    ${local ? '' : '<input id="owner-username" type="text" name="username" value="Michelis2023" autocomplete="username" hidden>'}
    <label>${local ? 'Κωδικός δοκιμής' : 'Κλειδί πρόσβασης GitHub'}<input type="password" id="key" name="password" maxlength="300" required autocomplete="${local ? 'off' : 'current-password'}"></label>
    ${local ? '' : '<p>Χρησιμοποίησε κλειδί περιορισμένο στο αποθετήριο stavrodromio, με άδεια Contents: Read and write.</p>'}
    ${rememberDevice}
    <button>Σύνδεση</button></form>
    <form id="team-login" hidden>
      <label>Email <input type="email" name="email" required maxlength="254" autocomplete="username"></label>
      <label>Κωδικός <input type="password" name="password" required maxlength="128" autocomplete="current-password"></label>
      ${rememberDevice}
      <button>Σύνδεση</button>
    </form>
    <form id="team-accept" hidden>
      <label>Email πρόσκλησης <input type="email" name="email" required maxlength="254" autocomplete="username"></label>
      <label>Νέος κωδικός <input type="password" name="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
      ${rememberDevice}
      <p>Χρησιμοποίησε τουλάχιστον 12 χαρακτήρες.</p><button>Αποδοχή πρόσκλησης</button>
    </form>
    ${teamEnabled ? '<button id="login-switch" class="secondary" type="button">Σύνδεση συνδιαχειριστή</button>' : ''}
    </section>
    <div id="desk" hidden><p id="editor-role"></p>
    <details id="traffic-panel" class="panel team-panel" hidden>
      <summary>Επισκεψιμότητα</summary>
      <p id="traffic-status" role="status"></p>
      <div id="traffic-report"></div>
    </details>
    <details id="page-copy-panel" class="panel team-panel">
      <summary>Κείμενα σελίδων</summary>
      <form id="page-copy-form" class="narrow" method="post" action="/api/admin/page-copy">
        <label for="page-copy-select">Σελίδα ή ενότητα</label>
        <select id="page-copy-select"><option value="" disabled hidden selected>Επίλεξε σελίδα</option>
          ${Object.entries(pageCopy).map(([key,[label]]) => `<option value="${key}">${e(label)}</option>`).join('')}
        </select>
        <div id="page-copy-fields"></div>
        <div class="toolbar" id="page-copy-actions" hidden>
          <button type="submit">Αποθήκευση και δημοσίευση</button>
          <button type="button" id="page-copy-discard">Ακύρωση αλλαγών</button>
          <a id="page-copy-view" target="_blank" rel="noopener">Προβολή σελίδας</a>
        </div>
        <p id="page-copy-status" role="status"></p>
      </form>
    </details>
    ${params.storyEnabled ? `<details id="editorial-queue" class="panel team-panel">
      <summary>Υποβολές αναγνωστών και πρόχειρα</summary>
      <button id="refresh-editorial" type="button" class="secondary">Ανανέωση λίστας</button>
      <p id="editorial-status" role="status"></p><ul id="editorial-list" class="team-list"></ul>
    </details>` : ''}
    ${commentsEnabled ? `<details id="moderation" class="panel team-panel">
      <summary>Έλεγχος σχολίων</summary>
      <button id="refresh-comments" type="button" class="secondary">Ανανέωση σχολίων</button>
      <p id="moderation-status" role="status"></p><div id="moderation-list"></div>
    </details>` : ''}
    <details id="mobile-publishing" class="panel team-panel" hidden>
      <summary>Δημοσίευση από το κινητό</summary>
      <p id="mobile-publishing-text"></p>
    </details>
    <details id="team-panel" class="panel team-panel" hidden>
      <summary>Συνδιαχειριστές</summary>
      <p id="team-status" role="status" aria-live="polite"></p>
      <div id="team-controls" hidden>
        <form id="team-invite" class="narrow">
          <label>Όνομα υπογραφής <input name="name" required maxlength="120"></label>
          <label>Email συνεργάτη <input name="email" type="email" required maxlength="254"></label>
          <button>Δημιουργία πρόσκλησης</button>
        </form>
        <div id="team-invite-result" hidden>
          <label>Ιδιωτικός σύνδεσμος πρόσκλησης <input id="team-invite-link" readonly></label>
          <button id="team-copy" type="button" class="secondary">Αντιγραφή συνδέσμου</button>
          <p>Στείλε τον σύνδεσμο ιδιωτικά στον συνεργάτη σου. Ισχύει για 7 ημέρες και μία εγγραφή.</p>
        </div>
        <h3>Ενεργοί συνεργάτες</h3><ul id="team-accounts" class="team-list"></ul>
        <h3>Προσκλήσεις σε αναμονή</h3><ul id="team-pending" class="team-list"></ul>
      </div>
    </details><div class="desk-top">
      <button id="new-text" type="button">Νέο κείμενο</button>
      <button id="logout" class="secondary" type="button">Αποσύνδεση</button>
    </div>
    <div class="editor-grid"><section class="panel"><h2 id="edit-title">Νέο κείμενο</h2>
    <label for="publication-section">Τι θέλεις να δημοσιεύσεις;</label>
    <select id="publication-section"><option value="" disabled hidden selected>Επίλεξε ενότητα</option>${options(sections)}<option value="paratiritirio">Παρατηρητήριο</option></select>
    <form id="article-form" hidden>
    <input type="hidden" name="category">
    <label>Τίτλος <input name="title" required maxlength="240"></label>
    <label>Ημερομηνία <input type="date" name="date" required></label>
    <label>Συντάκτης <input name="author" maxlength="120"></label>
    <details id="editor-publication-details" class="media-options">
      <summary>Είδος, τόπος και συντελεστές</summary>
      <div class="form-grid">
      <label>Είδος ιστορίας <select name="storyType"><option value="">Χωρίς είδος ιστορίας</option>${options(storyTypes)}</select></label>
      <label>Τόπος αναφοράς (προαιρετικό) <select name="settlement"><option value="">Χωρίς ειδική αναφορά</option>${options(settlements)}</select></label>
      <label>Συγγραφέας ή αφηγητής <input name="byline" maxlength="120"></label>
      <label>Χρονολογία ή περίοδος <input name="period" maxlength="80"></label>
      </div>
    </details>
    <label><span id="summary-label">Σύντομη περιγραφή</span> <textarea name="summary" rows="2" maxlength="800" aria-labelledby="summary-label" aria-describedby="summary-help"></textarea><small id="summary-help">Προαιρετική. Εμφανίζεται στο αρχείο και στην προεπισκόπηση κοινοποίησης.</small></label>
    <label><span id="deck-label">Εισαγωγή κειμένου</span> <textarea name="deck" rows="3" maxlength="2400" aria-labelledby="deck-label" aria-describedby="deck-help"></textarea><small id="deck-help">Προαιρετική. Εμφανίζεται κάτω από τον τίτλο.</small></label>
    <fieldset class="editor-media" aria-label="Υλικό άρθρου">
      <details id="media-add">
        <summary>Προσθήκη υλικού</summary>
        <div class="media-add-fields">
          <label>Φωτογραφίες, βίντεο και αρχεία ήχου <input type="file" id="media-files" multiple accept="image/jpeg,image/png,image/webp,video/mp4,.mp4,audio/mpeg,audio/mp4,audio/wav,.mp3,.m4a,.wav" aria-describedby="media-file-help">
          <small id="media-file-help">Φωτογραφίες JPG, PNG ή WebP έως 10 MB. Βίντεο MP4 και ήχος MP3, M4A ή WAV έως 48 MB ανά αρχείο.</small></label>
          <label>Ή επικόλλησε σύνδεσμο <input id="media-link-url" type="url" maxlength="1600" inputmode="url" placeholder="https://…"></label>
          <button id="media-link-save" type="button" class="secondary">Προσθήκη συνδέσμου</button>
          <p id="media-add-error" role="status"></p>
        </div>
      </details>
      <section id="editor-media-panel" aria-label="Διαχείριση αρχείων" hidden>
        <input id="media-replace" type="file" hidden>
        <p class="editor-media-help">Η πρώτη φωτογραφία γίνεται εξώφυλλο. Πάτησε μια μικρογραφία για προεπισκόπηση.</p>
        <ul id="editor-media-items" class="editor-gallery"></ul>
        <details class="media-options">
          <summary>Ενέργειες αρχείων</summary>
          <div class="toolbar media-toolbar" role="group" aria-label="Ενέργειες αρχείων">
            <button type="button" data-media-action="all">Επιλογή όλων</button>
            <button type="button" data-media-action="none">Καθαρισμός επιλογής</button>
            <button type="button" data-media-action="remove">Αφαίρεση επιλεγμένων</button>
            <button type="button" data-media-action="keep">Διατήρηση μόνο επιλεγμένων</button>
            <button type="button" data-media-action="undo">Αναίρεση αφαιρέσεων και αντικαταστάσεων</button>
          </div>
          <p id="editor-media-count" class="editor-media-help" role="status"></p>
        </details>
      </section>
      <details id="media-cover-options" class="media-options">
        <summary>Ρυθμίσεις εξωφύλλου</summary>
        <label>Διεύθυνση εικόνας <input name="image" maxlength="1600"></label>
        <div class="form-grid"><label>Περιγραφή εικόνας <input name="alt" maxlength="300"></label><label>Λεζάντα <input name="caption" maxlength="500"></label></div>
        <label><input type="checkbox" name="hero"> Εξώφυλλο μέσα στη δημοσίευση</label>
      </details>
    </fieldset>
    <div class="toolbar"><label><input type="checkbox" name="featured"> Κύριο θέμα της αρχικής</label></div>
    <span id="body-label">Κυρίως κείμενο</span>
    <p class="editor-media-help">Άφησέ το κενό για δημοσίευση μόνο με φωτογραφίες ή βίντεο.</p>
    <div class="toolbar" role="group" aria-label="Μορφοποίηση κειμένου"><button type="button" data-format="bold">Έντονα</button>
    <button type="button" data-format="italic">Πλάγια</button><button type="button" data-format="formatBlock" data-value="h2">Μεσότιτλος</button>
    <button type="button" data-format="formatBlock" data-value="p">Παράγραφος</button><button type="button" data-format="insertUnorderedList">Λίστα</button>
    <button type="button" data-format="createLink">Σύνδεσμος</button>
    <button type="button" data-format="unlink">Αφαίρεση συνδέσμου</button></div>
    <div id="body-editor" class="reading" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="body-label"></div>
    <div id="upload-status" hidden>
      <p id="upload-message" role="status"></p>
      <progress id="upload-progress" max="100" aria-label="Πρόοδος μεταφόρτωσης αρχείου" hidden></progress>
      <span id="upload-percent" aria-hidden="true"></span>
    </div>
    <div class="toolbar"><button type="button" id="preview" class="secondary">Προεπισκόπηση</button>
      ${params.storyEnabled ? '<button type="button" id="save-draft" class="secondary">Αποθήκευση πρόχειρου</button>' : ''}
      <button id="publish">Δημοσίευση</button></div></form>
    <form id="issue-form" hidden>
    <label>Υπόθεση <select id="issue-select"></select></label><label>Τίτλος <input name="title" required maxlength="240"></label>
    <div class="form-grid"><label>Κατάσταση <select name="status">${options(statuses)}</select></label><label>Ημερομηνία <input name="date" type="date" required></label></div>
    <label>Σχετικό άρθρο <select id="issue-article" name="article"></select></label>
    <label>Νεότερη ενημέρωση <textarea name="update" rows="3" maxlength="2000"></textarea></label><button>Αποθήκευση στο Παρατηρητήριο</button></form></section>
    <aside class="panel editor-library"><h2>Δημοσιεύσεις</h2>
      <label for="editor-search">Αναζήτηση δημοσιεύσεων</label>
      <input id="editor-search" type="search" maxlength="100">
      <p id="editor-empty" role="status" hidden>Δεν βρέθηκαν δημοσιεύσεις.</p>
      <div id="article-list" class="editor-list"></div>
    </aside></div></div>
    <dialog id="media-preview-dialog" aria-labelledby="media-preview-title">
      <div class="media-preview-bar"><strong id="media-preview-title"></strong><button type="button" id="close-media-preview" class="secondary">Κλείσιμο</button></div>
      <div id="media-preview-content"></div>
    </dialog>
    <dialog id="preview-dialog"><div><button id="close-preview" class="secondary">Κλείσιμο</button></div><iframe title="Προεπισκόπηση άρθρου" id="preview-frame" sandbox="allow-same-origin"></iframe></dialog>`,
    { origin,p:'/admin',title:'Διαχείριση',admin:true,privatePage:true });
  return layout(`${intro('Σταυροδρόμι','Η σελίδα δεν είναι διαθέσιμη','Δες τα διαθέσιμα κείμενα στο αρχείο.')}<a href="/arxeio">Αρχείο κειμένων</a>`,
    { origin,title:'Η σελίδα δεν είναι διαθέσιμη',privatePage:true });
}
module.exports = { render, renderShare, rss, sections, statuses, pageCopy, pageCopyPath, pageCopyKind, siteCopy, articleUrl, articleShareAddress, articleVideos, articleAudios, articleLinks, thumbnail, rich, safeUrl, stylesheetVersion, appVersion, editorVersion };
})(module);
