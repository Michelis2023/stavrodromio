'use strict';

const endpoint = new URL('https://api.open-meteo.com/v1/forecast');
endpoint.search = new URLSearchParams({
  latitude:37.704671,
  longitude:21.951611,
  current:'temperature_2m,weather_code',
  timezone:'Europe/Athens',
  forecast_days:1,
});
const conditions = new Map([
  [0,'Αίθριος ουρανός'], [1,'Κυρίως αίθριος ουρανός'], [2,'Μερική νέφωση'], [3,'Συννεφιά'],
  [45,'Ομίχλη'], [48,'Ομίχλη με πάχνη'], [51,'Ασθενής ψιχάλα'], [53,'Ψιχάλα'], [55,'Έντονη ψιχάλα'],
  [56,'Παγωμένη ψιχάλα'], [57,'Παγωμένη ψιχάλα'], [61,'Ασθενής βροχή'], [63,'Βροχή'], [65,'Ισχυρή βροχή'],
  [66,'Παγωμένη βροχή'], [67,'Παγωμένη βροχή'], [71,'Ασθενής χιονόπτωση'], [73,'Χιονόπτωση'],
  [75,'Έντονη χιονόπτωση'], [77,'Χιονόκοκκοι'], [80,'Ασθενείς μπόρες'], [81,'Μπόρες'], [82,'Ισχυρές μπόρες'],
  [85,'Μπόρες χιονιού'], [86,'Ισχυρές μπόρες χιονιού'], [95,'Καταιγίδα'], [96,'Καταιγίδα με χαλάζι'], [99,'Καταιγίδα με χαλάζι'],
]);
const backupEndpoint = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.7047&lon=21.9516';
const athensTime = new Intl.DateTimeFormat('el-GR', {
  timeZone:'Europe/Athens', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
let current;
let expires = 0;
let retryAfter = 0;
let pending;

async function openMeteo() {
  const response = await fetch(endpoint, { signal:AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error('Weather provider unavailable');
  const { current:data } = await response.json();
  if (!Number.isFinite(data?.temperature_2m) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.time)) {
    throw new Error('Incomplete weather data');
  }
  return { read:() => ({ temperature:data.temperature_2m, label:conditions.get(data.weather_code) || 'Συνθήκες άγνωστες',
    time:data.time.slice(11), source:'open-meteo' }), expiresAt:Date.now() + 5 * 60_000 };
}

async function metNorway() {
  const response = await fetch(backupEndpoint, {
    headers:{ 'User-Agent':'Stavrodromio/1.0 (+https://stavrodromio-koinotita.onrender.com/epikoinonia.html)' },
    signal:AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Backup weather provider unavailable');
  const { properties } = await response.json();
  const expiresAt = Math.max(Date.now() + 3 * 60 * 60_000, Date.parse(response.headers.get('expires')) || 0);
  return { read:() => readMetForecast(properties?.timeseries), expiresAt };
}

function readMetForecast(timeseries) {
  const now = Date.now();
  const nearby = timeseries?.reduce((closest, entry) => {
    const distance = Math.abs(Date.parse(entry.time) - now);
    return distance < closest.distance ? { entry, distance } : closest;
  }, { distance:Infinity });
  const temperature = nearby?.entry?.data?.instant?.details?.air_temperature;
  if (!Number.isFinite(temperature) || nearby.distance > 3 * 60 * 60_000) {
    throw new Error('Incomplete backup weather data');
  }
  const { entry } = nearby;
  const symbol = entry.data.next_1_hours?.summary?.symbol_code || '';
  const label = /thunder/.test(symbol) ? 'Καταιγίδα' :
    /sleet/.test(symbol) ? 'Χιονόνερο' :
    /snow/.test(symbol) ? 'Χιόνι' :
    /rain/.test(symbol) ? 'Βροχή' :
    /fog/.test(symbol) ? 'Ομίχλη' :
    /partlycloudy/.test(symbol) ? 'Μερική νέφωση' :
    /cloudy/.test(symbol) ? 'Συννεφιά' :
    /fair|clearsky/.test(symbol) ? 'Αίθριος ουρανός' : 'Συνθήκες άγνωστες';
  return { temperature, label, time:athensTime.format(new Date(entry.time)), source:'met-norway' };
}

async function loadWeather() {
  const { read, expiresAt } = await openMeteo().catch(metNorway);
  const reading = read();
  current = read;
  expires = expiresAt;
  return reading;
}

async function villageWeather() {
  if (Date.now() < expires) return current();
  if (Date.now() < retryAfter) throw new Error('Weather provider unavailable');
  pending ??= loadWeather().catch(error => {
    retryAfter = Date.now() + 60000;
    throw error;
  }).finally(() => { pending = undefined; });
  return pending;
}

module.exports = { villageWeather };
