// Start-up, the tabs, and talking to the helper.
import { $, el, btn, toast, readySheets, closeSheet, ago } from './ui.js';
import { recall, keep } from './store.js';
import { useApp, drawDeals, drawItems, drawFlights, addSheet, openItem, openRoute, openAlert, openAlerts, findTrips, loadView } from './screens.js';
import { drawSettings } from './settings.js';
import { openSetup, mergeSetup } from './setup.js';
import { sampleState, sampleApi, samplePicture } from './demo.js';

const TABS = { deals: drawDeals, items: drawItems, flights: drawFlights, settings: () => drawSettings(app, app.focus) };
let tab = 'deals';
let offline = '';

async function callHelper(path, body, method) {
  const [url, code] = await Promise.all([recall('url'), recall('code')]);
  let res;
  try {
    res = await fetch(url + path, { method: method || (body ? 'POST' : 'GET'), headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(90000) });
  } catch (e) {
    throw Object.assign(new Error(navigator.onLine === false ? 'You’re offline. Try again when you have a connection.' : e.name === 'TimeoutError' ? 'That took too long. Try again in a minute.' : 'Couldn’t reach your helper. Check your connection and its address in Settings.'), { lost: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Helper error ${res.status}.`);
  if (data.config) keep('state', data).catch(() => {});
  return data;
}

// Pictures come through the helper, so stores never see you looking. Kept in memory while the app is open.
const pictures = new Map();
const loaded = new Map();
async function getPicture(kind, id) {
  const key = `${kind}/${encodeURIComponent(id)}`;
  if (!pictures.has(key)) {
    const load = async () => {
      const [url, code] = await Promise.all([recall('url'), recall('code')]);
      const res = await fetch(`${url}/picture/${key}`, { headers: { Authorization: `Bearer ${code}` }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error('No picture');
      return URL.createObjectURL(await res.blob());
    };
    // A picture that failed is remembered too, so scrolling past it doesn't keep asking.
    pictures.set(key, load().then((u) => { loaded.set(key, u); return u; }));
    if (pictures.size > 260) { const [old, made] = pictures.entries().next().value; pictures.delete(old); loaded.delete(old); made.then((u) => setTimeout(() => URL.revokeObjectURL(u), 60000), () => {}); }
  }
  return pictures.get(key);
}

const app = {
  state: null, sample: true, focus: null,
  pictureNow: (kind, id) => (app.sample ? null : loaded.get(`${kind}/${encodeURIComponent(id)}`)),
  picture: (kind, id) => (app.sample ? samplePicture(kind, id) : getPicture(kind, id)),
  api: (...args) => (app.sample ? sampleApi(app, ...args) : callHelper(...args)),
  redraw() {
    $('view').replaceChildren(...TABS[tab]().flat(3).filter(Boolean));
    app.focus = null;
    for (const b of document.querySelectorAll('nav [data-tab]')) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    drawNotice();
  },
  go(to, focus) { closeSheet(); tab = to; app.focus = focus || null; app.redraw(); scrollTo(0, 0); },
  async connect() { const got = await callHelper('/ping'); app.sample = false; return got; },
  // Loads your locked setup if there's a newer one. code is given only when you've just typed it.
  async loadSetup(code) {
    const [saved, seen, blocks] = await Promise.all([recall('setupCode'), recall('setupSeen'), recall('setupBlocks')]);
    const use = code || saved;
    if (!use || app.sample) return 0;
    const res = await fetch('setup.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('Couldn’t get your setup. Check your connection and try again.');
    const box = await res.json();
    // Versions of the app before 21 read a setup without its list of brands to block, so that part is read once more.
    const last = code ? 0 : blocks ? seen || 0 : Math.min(seen || 0, 25);
    if (box.v <= last) return 0;
    const setup = await openSetup(box, use);
    const blank = !app.state.config.flights.from;
    app.state = await callHelper('/config', mergeSetup(app.state.config, setup, last));
    await keep('setupCode', use);
    await keep('setupSeen', box.v);
    await keep('setupBlocks', true);
    app.redraw();
    if (blank && app.state.ready.search) findTrips().catch(() => {});
    return app.state.config.interests.length;
  },
  newSetup() { return app.loadSetup().then((n) => { if (n) toast('Your interests were updated'); }, () => {}); },
  // Only the very first time: read the deal posts (free), then search each interest once. The helper remembers it's
  // done, so opening the app again never searches anything. After this, everything runs on the schedule.
  async firstLook() {
    if (app.sample || !app.state || app.looking || (app.state.feeds.length && !app.state.toStart)) return;
    app.looking = { of: app.state.toStart || 0 };
    const show = () => { if (['deals', 'flights'].includes(tab) && !document.activeElement?.matches('input, select, textarea')) app.redraw(); };
    show();
    try {
      if (!app.state.feeds.length) { app.state = await callHelper('/feeds', {}); app.looking.of = app.state.toStart || 0; show(); }
      for (let n = 0; app.state.toStart && n < 12; n++) { const before = app.state.toStart; app.state = await callHelper('/start', {}); show(); if (app.state.toStart >= before) break; }
    } catch (e) { toast(e.message); } finally { app.looking = null; show(); }
  },
  async refresh() {
    try { app.state = await app.api('/state'); offline = ''; } catch (e) { offline = e.message; if (!app.state) throw e; }
    app.redraw();
    app.firstLook();
  },
};
useApp(app);

function drawNotice() {
  const s = app.state;
  const first = (text, label, act) => el('p', { className: 'note' }, el('span', text), label ? btn(label, act, 'slim') : null);
  $('notice').replaceChildren(...[
    app.sample ? first('These are made-up sample prices. Connect your helper to track real ones.', 'Connect', () => app.go('settings', 'helper')) : null,
    offline ? first(`${offline} Showing prices from ${ago(s.now)}.`) : null,
    !app.sample && !s.ready.search && tab !== 'settings' ? first('Add your SerpApi key to search stores and flights.', 'How', () => app.go('settings', 'searches')) : null,
  ].filter(Boolean));
}

// Opens what a notification is about. False when this phone hasn't heard of that alert yet, unless it's the last try.
const follow = (hash, last = true) => {
  const [, kind, id] = /^#(item|route|flights|deals|alerts|alert)(?:=([\w-]+))?$/.exec(hash || '') || [];
  if (!kind) return true;
  if (kind === 'alert' && !last && !app.state.alerts.some((a) => a.id === id)) return false;
  app.go({ item: 'items', route: 'flights', alert: 'deals', alerts: 'deals' }[kind] || kind);
  if (kind === 'item') openItem(id); else if (kind === 'route') openRoute(id); else if (kind === 'alerts' || (kind === 'alert' && !openAlert(id))) openAlerts();
  history.replaceState(null, '', './');
  return true;
};

(async () => {
  readySheets();
  await loadView();
  $('install').hidden = navigator.standalone !== false;
  document.querySelectorAll('nav [data-tab]').forEach((b) => { b.onclick = () => app.go(b.dataset.tab); });
  $('add').onclick = () => addSheet();
  navigator.storage?.persist?.().catch(() => {});
  app.sample = !((await recall('url')) && (await recall('code')));
  app.state = app.sample ? sampleState() : (await recall('state')) || null;
  const link = location.hash;
  let done = false;
  if (app.state) { app.redraw(); done = follow(link, app.sample); }
  if (!app.sample) {
    try { await app.refresh(); if (!done) follow(link); app.newSetup(); } catch (e) {
      // Connected before, but nothing is saved here yet and the helper can't be reached.
      $('view').replaceChildren(el('header', {}, el('h1', 'Haggle')), el('div', { className: 'panel' }, el('h2', 'Can’t load your prices'), el('p', e.message), btn('Try again', () => location.reload())));
    }
  }
})();

let left = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { left = Date.now(); return; }
  if (!app.sample && app.state && Date.now() - left > 60000 && !$('sheet').open && !document.activeElement?.matches('input, select, textarea')) app.refresh().then(app.newSetup).catch(() => {});
});

// A new version downloads in the background, then takes over: at once if you've only just opened the app
// and aren't in the middle of something, otherwise when you tap Reload.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const workers = navigator.serviceWorker;
  const firstVisit = !workers.controller;
  workers.addEventListener('message', (e) => { if (e.data?.open !== undefined && app.state) app.refresh().then(() => follow(e.data.open), () => {}); });
  workers.addEventListener('controllerchange', () => {
    if (firstVisit) return;
    const busy = document.querySelector('dialog[open]') || document.activeElement?.matches('input, select, textarea');
    if (performance.now() < 15000 && !busy) location.reload(); else { $('update').hidden = false; $('update').querySelector('button').onclick = () => location.reload(); }
  });
  workers.register('sw.js').then((reg) => document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); })).catch(() => {});
}
