'use strict';

const { randomUUID } = require('node:crypto');

function createTraffic(storage, { now = () => new Date() } = {}) {
  const formatDay = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Athens' });
  let pending = new Map();
  let batch;
  let writing;

  function prune(days) {
    const cutoff = formatDay.format(new Date(now().getTime() - 29 * 86400000));
    return days.filter(day => day.date >= cutoff);
  }

  function add(days, increments) {
    const merged = new Map(days.map(day => [day.date, { ...day, articles:{ ...day.articles } }]));
    for (const [date, counts] of increments) {
      const row = merged.get(date) ?? { date, total:0, articles:{} };
      row.total += counts.total;
      for (const [id, views] of counts.articles) {
        row.articles[id] = (Object.hasOwn(row.articles, id) ? row.articles[id] : 0) + views;
      }
      merged.set(date, row);
    }
    return prune([...merged.values()]);
  }

  function count(article) {
    if (!storage.enabled) return;
    const date = formatDay.format(now());
    const row = pending.get(date) ?? { total:0, articles:new Map() };
    row.total++;
    if (article) row.articles.set(article, (row.articles.get(article) ?? 0) + 1);
    pending.set(date, row);
  }

  function flush() {
    if (writing) return writing;
    if (!batch && pending.size) {
      batch = { id:randomUUID(), days:pending };
      pending = new Map();
    }
    if (!batch) return Promise.resolve();
    const current = batch;
    writing = storage.mutate(items => {
      const previous = items[0] ?? { days:[], applied:[] };
      if (previous.applied.includes(current.id)) return items;
      return [{ days:add(previous.days, current.days), applied:[...previous.applied.slice(-99), current.id] }];
    }).then(() => { batch = undefined; }).finally(() => { writing = undefined; });
    return writing;
  }

  async function report() {
    if (!storage.enabled) return { enabled:false };
    const [saved = { days:[], applied:[] }] = await storage.list();
    const days = add(batch && !saved.applied.includes(batch.id) ? add(saved.days,batch.days) : saved.days, pending);
    const articles = new Map();
    for (const day of days) {
      for (const [id, total] of Object.entries(day.articles)) articles.set(id, (articles.get(id) ?? 0) + total);
    }
    return {
      enabled:true,
      total:days.reduce((sum, day) => sum + day.total, 0),
      days:days.sort((a,b) => b.date.localeCompare(a.date)).map(({ date,total }) => ({ date,total })),
      articles:[...articles].sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    };
  }

  return { count, flush, report };
}

module.exports = { createTraffic };
