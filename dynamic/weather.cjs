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
let current;
let expires = 0;
let retryAfter = 0;
let pending;

async function loadWeather() {
  const response = await fetch(endpoint, { signal:AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Weather provider unavailable');
  const { current:data } = await response.json();
  if (!Number.isFinite(data?.temperature_2m) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.time)) {
    throw new Error('Incomplete weather data');
  }
  current = { temperature:data.temperature_2m, label:conditions.get(data.weather_code) || 'Συνθήκες άγνωστες', time:data.time.slice(11) };
  expires = Date.now() + 5 * 60 * 1000;
  return current;
}

async function villageWeather() {
  if (Date.now() < expires) return current;
  if (Date.now() < retryAfter) throw new Error('Weather provider unavailable');
  pending ??= loadWeather().catch(error => {
    retryAfter = Date.now() + 60000;
    throw error;
  }).finally(() => { pending = undefined; });
  return pending;
}

module.exports = { villageWeather };
