// Deals, Items and Flights, and the sheets that open from them.
import { el, btn, field, textBox, moneyBox, readMoney, pickOne, tick, seg, priceText, dollars, ago, openLink, sheet, closeSheet, actions, run, toast, icon, badge, card, priceLine, topInterests, budgetSlider } from './ui.js';
import { priceChart, spark, shortDay, gauge } from './chart.js';
import { AIRPORTS } from './airports.js';
import { recall, keep } from './store.js';

let app; // { state, api(path, body, method), redraw(), sample }
export const useApp = (a) => { app = a; };
const view = { areas: [], but: false, kinds: [], max: 0, off: 0, show: 'items', other: false, sort: 'cut', find: null, length: null, where: 'all', shown: 40 };
const TRIP = { weekend: 'Weekend', week: 'One week', two: 'Two weeks' };
export const VIBE = { any: 'Anywhere', beaches: 'Beaches', outdoors: 'Outdoors', skiing: 'Skiing', history: 'History', museums: 'Museums' };
const send = async (path, body, method) => { const next = await app.api(path, body, method); if (next?.config) { app.state = next; app.redraw(); } return next; };
const headerBar = (title, ...right) => el('header', {}, el('h1', title), ...right);
const heading = (text, small) => el('div', { className: 'section' }, el('h2', text), small ? el('small', small) : null);
const panel = (title, text, ...more) => el('div', { className: 'panel' }, el('h2', title), text ? el('p', text) : null, ...more);
const list = (rows) => el('div', { className: 'shelf' }, rows);
const areaName = (id) => app.state.config.interests.find((a) => a.id === id)?.name;
const shown = () => topInterests(app.state.config.interests);
// The types inside an interest, with those of any interest tucked inside it first.
const kindsOf = (id) => { const all = app.state.config.interests; return [...new Set([...all.filter((a) => a.in === id), ...all.filter((a) => a.id === id)].flatMap((a) => (a.kinds || []).map((k) => `${id}/${k.name}`)))]; };
const kindName = (key) => key.slice(key.indexOf('/') + 1);
// Tells the helper what you tapped, so better matches come first. If it doesn't get through, nothing is lost.
const learned = (what, d) => { if (app.state.config.learn !== false) app.api('/act', { what, title: d.title || d.name, areas: d.areas || (d.area ? [d.area] : []) }).catch(() => {}); };
const leavesText = (r) => r.leaves || r.from.split(',')[0];
const codes = (from) => from.split(',').join(', ').replace(/, (?=\w+$)/, ' or ');
const stopsText = (n) => (n === null || n === undefined ? '' : n === 0 ? 'Nonstop' : n === 1 ? '1 stop' : `${n} stops`);
const hoursText = (m) => (m ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : '');
const datesText = (out, back) => (out ? (back ? `${shortDay(out)} to ${shortDay(back)}` : `${shortDay(out)}, one way`) : '');
const comma = (...parts) => parts.filter(Boolean).join(', ');
// Two trusted stores need a word of warning. Jomashop sells real goods from outside the brands' own dealers.
// Chrono24 is a marketplace, so the seller and the condition differ with each listing.
export const caution = (store) => (/^\s*(?:www\.)?jomashop(?:\.com)?\s*$/i.test(store || '') ? 'no manufacturer warranty' : /^\s*(?:www\.)?chrono24\b/i.test(store || '') ? 'marketplace seller, may be pre-owned' : '');
const cautionLine = (store) => { const c = caution(store); return c ? el('small', { className: 'note-line whole' }, c[0].toUpperCase() + c.slice(1)) : null; };

// ---- Pictures ----
// Small ones load only as they come into view. One that's already loaded shows at once, so lists don't flicker.
const watcher = 'IntersectionObserver' in globalThis ? new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { watcher.unobserve(e.target); e.target.load(); } }), { rootMargin: '300px' }) : null;
function photo(kind, id, has, glyph = 'tag', className = 'thumb') {
  const box = el('span', { className }, icon(glyph));
  if (!has) return box;
  const put = (src) => { const img = el('img', { alt: '', onload: () => { box.classList.add('ready'); box.classList.toggle('wide', img.naturalWidth >= img.naturalHeight * 1.5); }, onerror: () => img.remove() }); img.src = src; box.append(img); };
  const ready = app.pictureNow(kind, id);
  if (ready) { put(ready); return box; }
  box.load = () => app.picture(kind, id).then(put, () => {});
  if (watcher) watcher.observe(box); else box.load();
  return box;
}
// The big one in a sheet. If there isn't one after all, its space closes up.
function picturePart(kind, id, title) {
  const box = el('div', { className: 'picture' });
  const gone = () => box.remove();
  app.picture(kind, id).then((src) => { const img = el('img', { alt: title, onload: () => box.classList.add('ready'), onerror: gone }); img.src = src; box.append(img); }, gone);
  return box;
}

// ---- Rows ----
const usualOff = (x) => (x.verdict.usual && x.price < x.verdict.usual ? Math.round((1 - x.price / x.verdict.usual) * 100) : 0);
// A drop is only shown as a badge once there's enough history to call it one.
const drop = (x) => (x.verdict.good && x.verdict.seen >= app.state.enough ? usualOff(x) : 0);
const itemFace = (i) => {
  const best = i.offers.find((o) => !o.out);
  return { photo: photo('item', i.id, i.pic, 'tag', 'thumb'), title: i.name, price: i.price, good: i.verdict.good, off: drop(i), sure: true, was: drop(i) ? i.verdict.usual : null, extra: drop(i) ? null : spark(i.history), note: i.price && !drop(i) ? i.verdict.text : null, meta: best ? comma(best.store, ago(best.at), caution(best.store)) : i.searched || i.paged ? 'No match found yet. Tap to adjust.' : 'Waiting for its first check', onclick: () => openItem(i.id) };
};
const routeName = (r) => `${leavesText(r)} to ${r.name || AIRPORTS[r.to] || r.to}`;
// A flight you follow borrows the picture of the same place from the cheap trips, if there is one.
const placePhoto = (code) => { const t = Object.values(app.state.trips).flatMap((x) => x.rows).find((x) => x.code === code && x.pic); return t ? photo('trip', tripKey(t), true, 'plane', 'thumb view') : coded(photo('', '', false, 'plane', 'thumb view'), code); };
// A place with no photo shows its airport code, never an empty box.
const coded = (box, code) => { if (code) box.append(el('b', { ariaHidden: 'true' }, code)); return box; };
const routeFace = (r) => ({ photo: placePhoto(r.to), title: routeName(r), price: r.price, good: r.verdict.good, extra: spark(r.history), note: r.past ? 'This trip has passed' : r.price ? r.verdict.text : r.none ? 'No flights found for these dates' : 'Waiting for its first check', meta: comma(datesText(r.out, r.back), r.price ? stopsText(r.stops).toLowerCase() : ''), onclick: () => openRoute(r.id) });
const tripKey = (t) => `${t.length}:${t.code}`;
// A place, as one full photo with the words on it.
function placeTile({ kind, id, pic, name, code, price, off, good, note, meta, onclick }) {
  const box = coded(photo(kind, id, pic, 'plane', 'view'), code);
  return el('button', { type: 'button', className: 'place' + (good ? ' good' : ''), onclick }, box, badge(off, true), el('span', { className: 'words' }, el('strong', name), priceLine({ price, tag: 'See the fare' }), note ? el('small', { className: 'note-line' }, note) : null, el('small', meta)));
}
const tripTile = (t) => placeTile({ kind: 'trip', id: tripKey(t), pic: t.pic, name: comma(t.name, t.country === 'United States' ? '' : t.country), code: t.code, price: t.price, off: drop(t), good: t.verdict.good, note: t.verdict.why === 'target' ? t.verdict.text : null, meta: comma(datesText(t.out, t.back), stopsText(t.stops).toLowerCase()), onclick: () => openTrip(t) });
const cut = (d) => (d.was > d.price ? Math.round((1 - d.price / d.was) * 100) : 0);
const proofText = (d) => (d.proof === 'seen' ? `Haggle saw it at ${dollars(d.was)}` : d.proof === 'post' ? (d.low ? `${d.source} found it ${dollars(Math.round((d.was - d.price) * 100) / 100)} cheaper than elsewhere` : `${d.source} says it was ${dollars(d.was)}`) : d.was ? `The store says it was ${dollars(d.was)}` : d.badge || null);
const dealFace = (d) => ({ photo: photo('deal', d.id, d.pic, 'tag', 'thumb'), title: d.title, price: d.price, tag: 'See the sale', was: d.low ? null : d.was, off: cut(d), less: d.low, sure: d.proof === 'seen', good: d.proof === 'seen', note: d.terms || (d.plain ? 'No brand Haggle recognizes' : d.like ? `Like the ${d.why.join(' and ')} deals you open` : d.badge) || null, meta: comma(d.seller && d.seller !== d.source ? `${d.seller} on ${d.source}` : d.source, ago(d.at), caution(d.seller || d.source)), onclick: () => openDeal(d) });

// With no photo, the tile says who made it.
const named = (box, d) => { if (!d.pic) { box.replaceChildren(el('b', { ariaHidden: 'true' }, d.brand || d.seller || d.source || '')); } return box; };
// The day's best deal, as wide as the page.
const poster = (d) => el('button', { type: 'button', className: 'poster' + (d.proof === 'seen' ? ' good' : ''), onclick: () => openDeal(d) },
  el('span', { className: 'off' }, el('b', `${cut(d)}%`), el('span', d.low ? 'less than elsewhere' : 'off, the biggest discount right now')), photo('deal', d.id, true, 'tag', 'scene'),
  el('span', { className: 'words' }, el('strong', d.title), priceLine({ price: d.price, was: d.low ? null : d.was }), el('small', comma(d.seller && d.seller !== d.source ? `${d.seller} on ${d.source}` : d.source, ago(d.at), caution(d.seller || d.source)))));

// One product in the grid: a big photo with the discount on it, then the price, the name and who sells it.
const product = (d) => el('button', { type: 'button', className: 'product' + (d.proof === 'seen' ? ' good' : ''), onclick: () => openDeal(d) },
  named(photo('deal', d.id, d.pic, 'tag', 'shot'), d), badge(cut(d), d.proof === 'seen', d.low),
  el('span', { className: 'words' }, priceLine({ price: d.price, was: d.low ? null : d.was }), el('strong', d.title), d.terms ? el('small', { className: 'note-line' }, d.terms) : null, cautionLine(d.seller || d.source), el('small', d.seller || d.source)));

// ---- Deals ----
// Says what was looked at and why nothing is showing, so an empty screen is never a mystery.
function emptyDeals(s) {
  if (app.looking) return null;
  const look = btn(s.feeds.length ? 'Look again' : 'Look for deals now', () => run(look, () => send('/feeds', {})), 'quiet');
  if (!s.feeds.length) return panel('Not checked yet', 'Haggle reads the latest deal posts every three hours. You can also look now, which is free.', look);
  const read = s.feeds.filter((f) => f.ok);
  if (!read.length) return panel('Couldn’t read any deal sites', 'They may be busy or turning the helper away. Settings, under Searches, shows what each one said.', look);
  const others = s.deals.length;
  return panel('No matches in your interests yet', others ? `Haggle has ${others} other recent ${others === 1 ? 'deal' : 'deals'} outside your interests. Your favorites are searched most often.` : 'Deal posts are read every three hours, and your favorites are searched most often.', others ? btn('Show everything', () => { change({ ...BLANK, other: true }); app.redraw(); }, 'quiet') : null, look);
}
// One line at the top when something you track is worth buying. The products come right after it.
function goodNow(s) {
  const good = s.items.filter((i) => i.verdict.good);
  if (!good.length) return null;
  const b = btn('', () => (good.length === 1 ? openItem(good[0].id) : app.go('items')), 'tip');
  b.append(photo('item', good[0].id, good[0].pic, 'tag', 'thumb'), el('span', {}, el('strong', good.length === 1 ? good[0].name : `${good.length} things you track`), el('small', good.length === 1 ? `Good price now, ${dollars(good[0].price)}` : 'At a good price now')), icon('next'));
  return b;
}
// ---- Choosing which deals to show ----
const SORTS = [['cut', 'Biggest discount'], ['best', 'Picked for you'], ['new', 'Newest'], ['low', 'Lowest price']];
// With `but` on, every interest is picked except the ones in `areas`.
const BLANK = { areas: [], but: false, kinds: [], max: 0, off: 0, show: 'items', other: false };
// What you chose last time is kept on the phone.
export async function loadView() { const v = await recall('view'); if (v) for (const k of ['sort', ...Object.keys(BLANK)]) if (k in v) view[k] = v[k]; }
const change = (part) => { Object.assign(view, part, { shown: 40 }); keep('view', Object.fromEntries(['sort', ...Object.keys(BLANK)].map((k) => [k, view[k]]))).catch(() => {}); };
const wordsIn = (v) => (v || '').toLowerCase().split(/\s+/).filter(Boolean);
// How good the discount is. When two are level, one Haggle saw itself goes first. A store's own claim only counts up to 60%.
export const size = (d) => (cut(d) < 1 ? 0 : d.proof === 'seen' ? cut(d) + 0.5 : Math.min(cut(d), d.proof === 'post' ? 75 : 60));
// No interests picked shows them all. With some left out, a deal goes only when every interest it's in is left out.
// Types only narrow the interest they belong to. Store-wide sales have no type, so they aren't narrowed.
const inKind = (d, a, kinds) => { const mine = (kinds || []).filter((k) => k.startsWith(`${a}/`)); return !mine.length || d.sale || mine.some((k) => d.kinds?.includes(k)); };
export const inArea = (d, { areas, but, other, kinds }) => (areas.length && !but ? !d.plain && areas.some((a) => d.areas.includes(a) && inKind(d, a, kinds))
  : !(d.areas.length && d.areas.every((a) => areas.includes(a))) && (other || (!d.plain && (d.areas.length > 0 || d.like))));
const passes = (d, only, kind) => !!d.sale === (view.show === 'sales') && inArea(d, only ? { areas: [only], kinds: kind ? [kind] : [] } : view) && (view.show === 'sales' || ((!view.max || (d.price > 0 && d.price <= view.max)) && cut(d) >= view.off));
function chosen(s, words) {
  // Searching looks through everything, whatever the filter says.
  const deals = s.deals.filter((d) => (words.length ? words.every((w) => `${d.title} ${d.seller || ''} ${d.source}`.toLowerCase().includes(w)) : passes(d)));
  if (view.sort === 'cut') deals.sort((a, b) => size(b) - size(a));
  if (view.sort === 'new') deals.sort((a, b) => b.at - a.at);
  if (view.sort === 'low') deals.sort((a, b) => (a.price || 1e9) - (b.price || 1e9));
  return deals;
}
const filterCount = () => (view.max ? 1 : 0) + (view.off ? 1 : 0) + (view.show === 'sales' ? 1 : 0) + (view.other ? 1 : 0) + view.areas.length + view.kinds.length;
const picked = (id) => view.but !== view.areas.includes(id);
// Picking the last one is the same as Select all, and dropping the last one the same as Deselect all.
export function flip({ areas, but }, id, all) {
  const next = areas.includes(id) ? areas.filter((x) => x !== id) : [...areas, id];
  return all.every((x) => next.includes(x)) ? { areas: [], but: !but } : { areas: next, but };
}
// Types go when the interest they belong to is no longer picked.
const tidyKinds = ({ areas, but }) => view.kinds.filter((k) => !but && areas.some((a) => kindsOf(a).includes(k)));
const toggleArea = (id) => { const next = flip(view, id, shown().map((a) => a.id)); change({ ...next, kinds: tidyKinds(next) }); };
const toggleKind = (key) => change({ kinds: view.kinds.includes(key) ? view.kinds.filter((k) => k !== key) : [...view.kinds, key] });
// Only types with something in them now, plus any you've picked.
const kindChips = (id, after) => kindsOf(id).map((k) => [k, app.state.deals.filter((d) => passes(d, id, k)).length]).filter(([k, n]) => n || view.kinds.includes(k)).map(([k, n]) => chip(kindName(k), n, view.kinds.includes(k), () => { toggleKind(k); after(); }));
// The most any picked interest is set to spend, or null if one has no limit.
const topBudget = () => { const on = app.state.config.interests.filter((a) => picked(outerId(a)) || (!view.areas.length && !view.but)); return on.length && on.every((a) => a.max) ? Math.max(...on.map((a) => a.max)) : null; };
const outerId = (a) => (app.state.config.interests.some((x) => x.id === a.in) ? a.in : a.id);
// Choosing a filter further down the list brings you back to its first result.
const backUp = () => { const r = document.querySelector('#results'); const top = r ? r.getBoundingClientRect().top + scrollY - 130 : 0; if (r && scrollY > top) scrollTo(0, Math.max(0, top)); };
const chip = (name, n, on, act) => { const b = btn('', act); b.append(name, n ? el('small', String(n)) : ''); b.setAttribute('aria-pressed', String(on)); return b; };

function openFilter() {
  const s = app.state;
  const show = btn('', closeSheet, '');
  const areas = el('div', { className: 'chips wrap', role: 'group', ariaLabel: 'Interests' });
  const every = btn('', () => { change({ areas: [], but: !(view.but && !view.areas.length), kinds: [] }); update(); drawPrice(); }, 'slim quiet');
  const hint = el('small');
  const kinds = el('div');
  const price = el('div');
  const draw = () => {
    every.textContent = view.but && !view.areas.length ? 'Deselect all' : 'Select all';
    // Always one line, so nothing moves under your finger.
    hint.textContent = view.but ? 'Tap any you don’t want to see.' : view.areas.length ? 'Only the ones you picked show.' : 'Pick one to choose types within it.';
    areas.replaceChildren(...shown().map((a) => chip(a.name, s.deals.filter((d) => passes(d, a.id)).length, picked(a.id), () => { toggleArea(a.id); update(); drawPrice(); })));
    kinds.replaceChildren(...(view.but ? [] : shown().filter((a) => view.areas.includes(a.id))).flatMap((a) => { const row = kindChips(a.id, update); return row.length ? [el('div', { className: 'field' }, el('span', `${a.name} types`), el('div', { className: 'chips wrap', role: 'group', ariaLabel: `${a.name} types` }, row))] : []; }));
    const n = s.deals.filter((d) => passes(d)).length;
    show.textContent = n ? `Show ${n} ${view.show === 'sales' ? (n === 1 ? 'sale' : 'sales') : n === 1 ? 'deal' : 'deals'}` : 'Nothing matches yet';
  };
  const update = () => { draw(); app.redraw(); };
  // It stops at your own budget, since nothing over that is shown anyway.
  const drawPrice = () => { const cap = topBudget(); price.replaceChildren(budgetSlider(view.max || null, { label: 'Price', cap, top: cap ? `Up to your budget, ${dollars(cap)}` : 'Any price within your budgets', onmove: (v) => { change({ max: v || 0 }); draw(); }, ondone: () => app.redraw() }).node); };
  const row = (label, key, options) => el('div', { className: 'field' }, el('span', label), seg(options.map(([v, t]) => [String(v), t]), String(view[key]), (v) => { change({ [key]: typeof BLANK[key] === 'number' ? Number(v) : v }); update(); }, label));
  const other = tick('Include everything else', view.other, 'Other topics, and brands Haggle doesn’t know');
  other.input.onchange = () => { change({ other: other.input.checked }); update(); };
  draw();
  drawPrice();
  sheet('Filter deals', el('div', { className: 'field' }, el('div', { className: 'field-top' }, el('span', 'Interests'), every), areas, hint), kinds, price,
    row('Discount', 'off', [[0, 'Any'], [20, '20%+'], [35, '35%+'], [50, '50%+']]),
    row('Show', 'show', [['items', 'Single products'], ['sales', 'Store-wide sales']]), other,
    actions(btn('Clear', () => { change({ ...BLANK }); app.redraw(); openFilter(); }, 'quiet'), show));
}

export function drawDeals() {
  const s = app.state;
  const fresh = s.alerts.filter((a) => !a.seen).length;
  const top = goodNow(s);
  // An interest you've since removed can't stay in the filter.
  view.areas = view.areas.filter((id) => areaName(id));
  view.kinds = tidyKinds(view);
  const words = wordsIn(view.find);
  const one = shown().filter((a) => picked(a.id));
  const rates = words.length || one.length !== 1 ? [] : s.rates.filter((r) => r.area === one[0].id && (!view.kinds.length || view.kinds.includes(r.kind)));
  const bell = btn('', openAlerts, 'round tool', fresh ? `Alerts, ${fresh} new` : 'Alerts'); bell.append(icon('bell'), fresh ? el('i', String(fresh)) : '');
  const finder = btn('', () => { view.find = view.find === null ? '' : null; app.redraw(); document.querySelector('#find')?.focus(); }, 'round tool', view.find === null ? 'Search deals' : 'Close search'); finder.append(icon(view.find === null ? 'search' : 'close'));
  const checked = Math.max(s.ticked || 0, ...s.feeds.map((f) => f.at || 0));
  const results = el('div', { id: 'results' }, resultList(chosen(s, words), words, s));
  const box = view.find === null ? null : textBox(view.find, { id: 'find', type: 'search', placeholder: 'Search every deal', ariaLabel: 'Search every deal', enterKeyHint: 'search' });
  // Only the results change while you type, so the keyboard stays up.
  if (box) box.addEventListener('input', () => { view.find = box.value; const w = wordsIn(box.value); results.replaceChildren(...resultList(chosen(s, w), w, s).flat(3).filter(Boolean)); });
  const n = filterCount();
  const filter = btn('', openFilter, 'filter', n ? `Filter, ${n} on` : 'Filter'); filter.append(icon('filter'), n ? el('i', String(n)) : 'Filter');
  const counts = shown().map((a) => [a, s.deals.filter((d) => passes(d, a.id)).length]).filter(([a, c]) => c || view.areas.includes(a.id));
  const row = el('div', { className: 'chips', role: 'group', ariaLabel: 'Show deals for' }, filter, chip('All', 0, !view.areas.length, () => { change({ areas: [], but: false, kinds: [] }); app.redraw(); backUp(); }), counts.map(([a, c]) => chip(a.name, c, picked(a.id), () => { toggleArea(a.id); app.redraw(); backUp(); })));
  // Tapping one redraws the row, so it's put back where you'd scrolled it.
  row.onscroll = () => { view.chipsAt = row.scrollLeft; };
  const chipsAt = view.chipsAt || 0;
  // With one interest picked, its types get a row of their own.
  const types = !view.but && view.areas.length === 1 ? kindChips(view.areas[0], () => { app.redraw(); backUp(); }) : [];
  const typeRow = types.length > 1 || view.kinds.length ? el('div', { className: 'chips types', role: 'group', ariaLabel: `${areaName(view.areas[0])} types` }, types) : null;
  if (typeRow) typeRow.onscroll = () => { view.typesAt = typeRow.scrollLeft; };
  const typesAt = view.typesFor === view.areas[0] ? view.typesAt || 0 : 0;
  view.typesFor = view.areas[0];
  queueMicrotask(() => { row.scrollLeft = chipsAt; if (typeRow) typeRow.scrollLeft = typesAt; });
  return [
    el('header', {}, el('div', {}, el('h1', 'Deals'), checked ? el('small', `Updated ${ago(checked)}`) : null), el('div', { className: 'tools' }, finder, bell)),
    box,
    words.length ? null : top,
    app.looking ? panel('Setting up for the first time', app.looking.of ? `Searching stores for each of your interests, ${app.looking.of - s.toStart} of ${app.looking.of} done. You can leave this open for a minute or two.` : 'Reading the latest deals…', app.looking.of ? el('p', { className: 'small' }, 'This happens once. After this, updates run on a schedule, and opening the app never uses a search.') : null) : null,
    words.length ? heading('Search results') : el('div', { className: 'bar' }, row, typeRow),
    rates.length ? ratesPart(rates) : null,
    results,
  ];
}
function sortBar(n) {
  const sort = pickOne(SORTS, view.sort); sort.className = 'sort'; sort.setAttribute('aria-label', 'Sort by'); sort.onchange = () => { change({ sort: sort.value }); app.redraw(); };
  return el('div', { className: 'section' }, el('h2', view.show === 'sales' ? 'Store-wide sales' : `${n} ${n === 1 ? 'deal' : 'deals'}`), sort);
}
function resultList(deals, words, s) {
  if (!deals.length && words.length) return [panel('No deals match that', 'Haggle can look for it in stores and watch its price instead.', trackBtn(() => view.find, 'Find it and track it'))];
  if (!deals.length) return [filterCount() && s.deals.length ? panel('Nothing matches this filter', view.show === 'sales' ? 'No store-wide sales in these interests right now.' : 'Try a smaller discount, a higher price, or more interests or types.', btn('Clear filter', () => { change({ ...BLANK }); app.redraw(); }, 'quiet')) : emptyDeals(s)];
  const ranked = !words.length && view.sort === 'cut' && view.show === 'items';
  const shown = deals.slice(0, view.shown);
  const lead = ranked && shown[0].pic && size(shown[0]) >= 20 ? shown[0] : null;
  const rest = lead ? shown.slice(1) : shown;
  const off = ranked ? rest.filter((d) => size(d)) : rest;
  const flat = ranked ? rest.filter((d) => !size(d)) : [];
  // Products get the photo grid. Sales have long names and nothing to compare, so they stay a list.
  const grid = (rows) => (rows.length ? el('div', { className: 'grid' }, rows.map(product)) : null);
  return [lead ? poster(lead) : null, words.length ? null : sortBar(deals.length),
    view.show === 'sales' && !words.length ? list(rest.map((d) => card(dealFace(d)))) : grid(off),
    flat.length ? [heading('No discount given', 'Good brands, price only'), grid(flat)] : null,
    deals.length > view.shown ? btn(`Show ${Math.min(40, deals.length - view.shown)} more`, () => { view.shown += 40; app.redraw(); }, 'quiet wide') : null];
}
const ratesPart = (rates) => el('details', { className: 'panel rates' }, el('summary', {}, el('h2', 'What things usually cost')), rates.map((r) => {
  const now = r.history.at(-1)[1]; const first = r.history[0][1]; const by = Math.round((now / first - 1) * 100);
  return el('button', { type: 'button', className: 'offer', onclick: () => openRate(r) }, el('span', {}, el('b', r.name), el('small', r.history.length < 2 || Math.abs(by) < 3 ? 'Typical price' : `Typical price, ${by > 0 ? 'up' : 'down'} ${Math.abs(by)}% since ${shortDay(r.history[0][0])}`)), priceText(Math.round(now)));
}));

// Where to start for something you'd like but haven't picked: well reviewed, at trusted stores, at a fair price.
function openRate(r) {
  const now = r.history.at(-1)[1];
  sheet(r.name[0].toUpperCase() + r.name.slice(1), el('div', { className: 'big' }, priceText(Math.round(now)), el('p', {}, 'Typical price at trusted stores', el('small', `Checked ${shortDay(r.history.at(-1)[0])}`))),
    heading('Good brands, well reviewed, near that price'),
    r.picks.length ? r.picks.map((o) => el('div', { className: 'offer' }, el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', onclick: () => learned('go', { title: o.title, area: r.area }) }, el('b', o.title), el('small', comma(o.store, `${o.rating} stars from ${o.reviews.toLocaleString('en-US')}`, caution(o.store)))), priceText(o.price), btn('+', () => addItem({ name: o.title, area: r.area, like: r.name }), 'round', `Track ${o.title}`))) : el('p', { className: 'small' }, 'Nothing from a good brand had enough reviews last time. It’s checked again on its next turn.'));
}

const avoid = (brand, after) => btn(`No more ${brand}`, async (e) => { if (confirm(`Stop recommending ${brand}? You can undo this in Settings, under Good brands.`) && await run(e.target, () => send('/brands', { avoid: brand }))) { after(); toast(`${brand} won’t be recommended`); } }, 'quiet');

function openDeal(d, back) {
  learned('open', d);
  const go = openLink('Open deal', d.link);
  go.addEventListener('click', () => learned('go', d));
  // The search belongs to the interest that asked for it, which may sit inside the one shown.
  const asked = app.state.config.interests.find((a) => a.finds.includes(d.find))?.id;
  const again = d.find && !d.pic && asked ? btn('Load picture, uses 1 search', () => run(again, async () => { await send(`/areas/${asked}`, { find: d.find }); const now = app.state.deals.find((x) => x.id === d.id); if (now?.pic) openDeal(now, back); else { again.remove(); toast('No picture for this one'); } }), 'quiet wide gap-below') : null;
  sheet(d.title,
    d.pic ? picturePart('deal', d.id, d.title) : again,
    el('div', { className: 'facts' + (d.proof === 'seen' ? ' good' : '') }, priceLine({ price: d.price, tag: 'See the sale', was: d.low ? null : d.was, off: cut(d), less: d.low, sure: d.proof === 'seen' }), el('small', comma(proofText(d), d.find || !d.source ? `at ${d.source}` : d.seller && d.seller !== d.source ? `${d.seller}, posted on ${d.source}` : d.source, ago(d.at), caution(d.seller || d.source)))),
    d.terms ? el('p', d.terms) : null,
    d.about ? el('p', { className: 'about' }, d.about.length >= 500 ? `${d.about.replace(/\s+\S*$/, '')}…` : d.about, el('small', `From ${d.source}`)) : null,
    d.proof === 'store' ? el('p', { className: 'small' }, 'That earlier price is the store’s own claim. Haggle hasn’t seen it charge that much, so the badge stays gray.') : null,
    d.about && !d.fare && !d.find ? el('p', { className: 'small' }, 'Posted deals can end at any time. Check the price on the store’s page.') : null,
    d.brand || d.fare ? null : d.plain ? el('p', { className: 'small' }, 'This title doesn’t name a brand on your good list, so it only shows when the filter includes everything else.') : null,
    d.gone ? el('p', { className: 'small' }, 'This post is no longer listed, so the deal may be over.') : null,
    el('div', { className: 'row' }, back ? btn('Back', back, 'quiet') : null, d.fare || d.sale ? null : btn('Track this item', () => addItem({ name: d.title, area: d.areas[0] }), 'quiet'), btn('Hide', async (e) => { if (await run(e.target, () => send('/hide', { id: d.id }))) { closeSheet(); learned('hide', d); } }, 'quiet'), d.brand ? avoid(d.brand, closeSheet) : null),
    actions(go));
}

// A deal named in an alert. The one in your list is used if it's still there, since it knows more.
const alertDeal = (d, back) => { const now = app.state.deals.find((x) => x.id === d.id) || d; return el('button', { type: 'button', className: 'entry find', onclick: () => openDeal(now, back) }, photo('deal', d.id, d.pic), el('span', {}, now.title, el('small', comma(d.gone ? 'May be over' : cut(now) ? `${cut(now)}% ${now.low ? 'less' : 'off'}` : null, now.seller || now.source))), now.price > 0 ? priceText(now.price) : null); };
// One alert's deals. False if this phone hasn't heard of that alert yet.
export function openAlert(id) {
  const a = app.state.alerts.find((x) => x.id === id);
  if (!a) return false;
  const again = () => openAlert(id);
  if (!a.deals?.length) openAlerts(); else if (a.deals.length === 1) openDeal(app.state.deals.find((x) => x.id === a.deals[0].id) || a.deals[0]); else sheet(a.title, el('p', { className: 'small' }, ago(a.at)), a.deals.map((d) => alertDeal(d, again)));
  if (!a.seen) send('/seen', {}).catch(() => {});
  return true;
}
export function openAlerts() {
  const { alerts } = app.state;
  sheet('Alerts', alerts.length ? alerts.map((a) => {
    if (a.deals?.length) return el('div', { className: 'news' }, el('h3', a.title), el('small', ago(a.at)), a.deals.slice(0, 3).map((d) => alertDeal(d, openAlerts)), a.deals.length > 3 ? btn(`See all ${a.deals.length}`, () => openAlert(a.id), 'quiet wide') : null);
    const go = a.kind === 'item' && app.state.items.some((i) => i.id === a.ref) ? () => openItem(a.ref) : a.kind === 'route' && app.state.routes.some((r) => r.id === a.ref) ? () => openRoute(a.ref) : () => { closeSheet(); app.go(a.kind === 'trip' ? 'flights' : 'deals'); };
    return btn('', go, 'entry').appendChild(el('span', {}, a.title, el('small', comma(a.text, ago(a.at))))).parentNode;
  }) : el('p', 'Nothing yet. You’ll see target prices, real drops and cheap fares here.'));
  if (alerts.some((a) => !a.seen)) send('/seen', {}).catch(() => {});
}

// ---- Items ----
export function drawItems() {
  const s = app.state;
  if (!s.items.length) return [headerBar('Items'), panel('Track your first item', 'Say what it is. Haggle finds it across stores, keeps its price history, and tells you when to buy.', sayBox())];
  const good = s.items.filter((i) => i.verdict.good);
  const rest = s.items.filter((i) => !i.verdict.good);
  return [el('header', {}, el('div', {}, el('h1', 'Items'), el('small', `${s.items.length} tracked${good.length ? `, ${good.length} at a good price` : ''}`))),
    sayBox(),
    good.length ? [heading('Time to buy'), list(good.map((i) => card(itemFace(i))))] : null, rest.length ? [heading(good.length ? 'Still watching' : 'Watching'), list(rest.map((i) => card(itemFace(i))))] : null];
}

// Where the price turns green. A flight goes by Google's usual range when there is one, just as its label does.
export const goodUnder = (x, enough) => { const under = x.range ? x.range[0] : x.verdict.seen >= enough ? x.verdict.usual * 0.9 : null; return x.target || under ? Math.max(x.target || 0, under || 0) : null; };
// What to do about a price, from what's been seen so far. It looks back, it doesn't predict.
function advice(x) {
  const v = x.verdict;
  if (!x.price) return null;
  const low = v.low ? ` It has been as low as ${dollars(v.low)}.` : '';
  if (v.why === 'target') return ['good', 'Buy now', 'It’s at your target.'];
  if (x.range) return x.level === 'low' ? ['good', 'Book it', `Fares for this trip are usually ${dollars(x.range[0])} to ${dollars(x.range[1])}.`] : x.level === 'high' ? ['wait', 'Wait if you can', `Fares for this trip are usually ${dollars(x.range[0])} to ${dollars(x.range[1])}.`] : ['ok', 'Fair price', `This is in the usual range, ${dollars(x.range[0])} to ${dollars(x.range[1])}.`];
  if (v.good) return ['good', 'Buy now', v.why === 'low' ? `It’s the lowest Haggle has seen, ${v.off}% under the usual ${dollars(v.usual)}.` : `It’s ${v.off}% under the usual ${dollars(v.usual)}.${low}`];
  if (v.why === 'new') return ['ok', 'Still learning', `Haggle needs ${app.state.enough} days of prices to judge this, and has ${v.seen}. Set a target to be told sooner.`];
  if (v.why === 'high') return ['wait', 'Wait if you can', `It’s ${-v.off}% over the usual ${dollars(v.usual)}.${low}`];
  if (v.why === 'dip') return ['ok', 'Decent price', `It’s a little under the usual ${dollars(v.usual)}.${low}`];
  return ['ok', 'No rush', `This is about what it usually costs.${low}`];
}
// The usual price gets its own mark only when it isn't practically the lowest or highest.
const between = (usual, past) => { const [a, b] = [Math.min(...past), Math.max(...past)]; return usual && (usual - a) / (b - a) > 0.15 && (usual - a) / (b - a) < 0.85; };
function advicePart(x, line) {
  const got = advice(x);
  const past = x.history.map(([, p]) => p);
  const good = goodUnder(x, app.state.enough);
  const band = x.range ? { low: Math.min(x.range[0] * 0.75, x.price), high: Math.max(x.range[1] * 1.2, x.price), good: x.range[0], marks: [[x.range[0], 'Usually from'], [x.range[1], 'to']] }
    : past.length >= app.state.enough && Math.max(...past) > Math.min(...past) ? { low: Math.min(...past), high: Math.max(...past), good, marks: [[Math.min(...past), 'Lowest'], ...(between(x.verdict.usual, past) ? [[x.verdict.usual, 'Usual']] : []), [Math.max(...past), 'Highest']] } : null;
  return el('div', { className: `advice ${got?.[0] || 'ok'}` }, el('div', { className: 'facts' + (x.verdict.good ? ' good' : '') }, priceLine({ price: x.price, was: drop(x) ? x.verdict.usual : null, off: drop(x), sure: true }), line ? el('small', line) : null),
    got ? el('p', {}, el('strong', got[1]), ' ', got[2]) : null, band && x.price ? gauge({ ...band, now: x.price }) : null);
}
function historyPart(x) {
  if (x.history.length < 2) return el('p', { className: 'small' }, x.price ? 'The price chart starts after a second day of checks.' : '');
  const reading = el('div', { className: 'reading' });
  const say = (day, p) => reading.replaceChildren(el('span', shortDay(day)), el('strong', dollars(p)));
  const good = goodUnder(x, app.state.enough);
  say(...x.history.at(-1));
  return el('div', {}, reading, priceChart(x.history, { good, onPick: say }), good ? el('p', { className: 'small key' }, `A good price is ${dollars(Math.round(good * 100) / 100)} or less`) : null,
    el('details', { className: 'more' }, el('summary', 'Show as a table'), el('table', {}, el('tbody', {}, [...x.history].reverse().slice(0, 60).map(([d, p]) => el('tr', {}, el('td', shortDay(d)), el('td', dollars(p))))))));
}

export function openItem(id) {
  const i = app.state.items.find((x) => x.id === id);
  if (!i) return;
  const best = i.offers.find((o) => !o.out);
  const offerRow = (o, similar) => el('div', { className: 'offer' },
    el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', onclick: () => learned('go', { title: similar ? o.title : i.name, area: i.area }) }, el('b', similar ? o.title : o.store), el('small', similar ? comma(o.store, o.rating ? `${o.rating} stars from ${o.reviews.toLocaleString('en-US')}` : '', caution(o.store)) : comma(o.own ? 'Your link' : o.title, caution(o.store), o.known === false ? 'not a store Haggle knows' : '', o.out ? 'out of stock' : ago(o.at)))),
    priceText(o.price),
    o.own ? null : btn('✕', async (e) => { if (await run(e.target, () => send(`/items/${id}/not`, { title: o.title }))) { openItem(id); toast('Removed. It won’t come back.'); } }, 'round', `Not right: ${o.title}`));
  sheet(i.name,
    i.pic ? picturePart('item', i.id, i.name) : null,
    advicePart(i, best ? comma(`at ${best.store}`, ago(best.at), caution(best.store)) : ''),
    i.target && !i.verdict.good && i.price ? el('p', { className: 'small' }, `Your target is ${dollars(i.target)}, ${dollars(Math.round((i.price - i.target) * 100) / 100)} away.`) : null,
    historyPart(i),
    heading('Where to buy'),
    i.offers.length ? i.offers.map((o) => offerRow(o)) : el('p', { className: 'small' }, i.missed && !i.unsure.length ? 'No store listing matched the full name. Try a shorter one, like brand and model only.' : i.unsure.length ? 'Only stores Haggle doesn’t vouch for had it.' : 'Not checked yet.'),
    !i.wide ? null : el('p', { className: 'small' }, i.sides?.amazon?.at ? `Amazon last checked ${ago(i.sides.amazon.at)}. It takes turns with other stores, and only counts what Amazon sells itself.` : 'Amazon gets checked next, within a few hours.'),
    i.pageNote ? el('p', { className: 'small' }, `Your link: ${i.pageNote}`) : null,
    i.similar.length || i.like ? heading('Similar options') : null,
    i.similar.length ? i.similar.map((o) => offerRow(o, true)) : i.like ? el('p', { className: 'small' }, `Searches for “${i.like}” about once a week, and shows only good brands at trusted stores.`) : null,
    i.unsure.length ? el('details', { className: 'more' }, el('summary', `${i.unsure.length} from stores Haggle doesn’t vouch for`), el('p', { className: 'small' }, 'These never set the price or send alerts. Trust a store only if you know it.'), i.unsure.map((o) => el('div', { className: 'offer' }, el('span', {}, o.store, el('small', o.title)), priceText(o.price), btn('Trust', async (e) => { if (confirm(`Count prices from ${o.store} from now on?`) && await run(e.target, () => send('/stores', { trust: o.store }))) { openItem(id); toast(`${o.store} now counts`); } }, 'quiet slim', `Trust ${o.store}`)))) : null,
    el('div', { className: 'row' }, btn('Check now', async (e) => { if (await run(e.target, () => send(`/items/${id}/check`, {}))) openItem(id); }, 'quiet'), btn('Edit', () => addItem(i), 'quiet')),
    best ? actions(openLink(`Open at ${best.store}`, best.link)) : null);
}

const isLink = (v) => /^https?:\/\/\S+$/i.test(v.trim());
export function addItem(start = {}) {
  const editing = !!start.id;
  if (!editing && !start.name) return addSheet('item');
  const name = textBox((start.name || '').trim(), { maxLength: 140 });
  const target = moneyBox(start.target);
  const like = textBox(start.like, { maxLength: 80, placeholder: editing ? 'None' : 'Worked out from the name' });
  const area = pickOne([['', 'None'], ...app.state.config.interests.map((a) => [a.id, a.name])], start.area || '');
  const url = textBox(start.url, { type: 'url', inputMode: 'url', autocapitalize: 'off', placeholder: 'Optional' });
  const wide = tick('Check other stores too', start.wide ?? true, 'Off watches only your link');
  const used = tick('Include used and refurbished', !!start.used);
  const quiet = tick('Send alerts for this', !start.quiet);
  const save = btn(editing ? 'Save changes' : 'Start tracking', (e) => run(e.target, async () => {
    const link = url.value.trim();
    if (link && !isLink(link)) throw new Error('That link should start with https://');
    const body = { name: name.value, target: readMoney(target), area: area.value, url: link || null, wide: wide.input.checked, used: used.input.checked, quiet: !quiet.input.checked };
    if (editing || like.value.trim()) body.like = like.value;
    const { id } = await send(editing ? `/items/${start.id}` : '/items', body);
    if (editing) { openItem(id); toast('Saved'); return; }
    closeSheet();
    app.go('items');
    toast('Tracking it. Checking stores now…');
    // The first check runs on its own, so the sheet doesn't hold you up.
    try { await send(`/items/${id}/check`, {}); openItem(id); } catch (err) { toast(err.message); }
  }));
  sheet(editing ? 'Edit item' : 'Track an item',
    start.price && !editing ? el('div', { className: 'big' }, priceText(start.price), el('p', `at ${start.store} now`)) : null,
    start.warning ? el('p', { className: 'problem' }, start.warning) : null,
    field('Name to search for', name, 'Brand, model and size work best. Leave out extra words.'),
    field('Tell me at or under', target, 'Real drops are flagged even without a target.'),
    field('Search for similar options', like, 'Like “golf balls” or “adjustable dumbbells”.'),
    field('Interest', area), field('Product link', url), wide, used, quiet,
    editing ? btn('Stop tracking', async (e) => { if (confirm(`Stop tracking ${start.name}? Its price history is deleted.`) && await run(e.target, () => send(`/items/${start.id}`, null, 'DELETE'))) { closeSheet(); toast('No longer tracked'); } }, 'danger wide') : null,
    actions(save));
}

// Say it, and it's found and tracked. Clear names go straight in. Vague ones show what they could mean.
async function trackSaid(said) {
  const v = (said || '').trim();
  if (v.length < 3) throw new Error('Say what you want first, like AirPods Pro 3.');
  if (isLink(v)) {
    let found = {};
    try { found = await app.api('/page', { url: v }); } catch (e) { found = { warning: `${e.message} Type the item’s name and Haggle will look for it across stores instead.` }; }
    addItem({ ...found, name: found.title || ' ', url: v, warning: found.warning && found.store === 'Amazon' ? found.warning : found.known === false ? `Haggle doesn’t know ${found.store}. Make sure it’s a real store before you buy there.` : found.warning || (found.price ? null : 'No price could be read from that page, so Haggle will look across stores by name.') });
    return;
  }
  const got = await send('/find', { q: v });
  if (got.choices) { openChoices(got); return; }
  tracked(got.id, got.already ? 'You’re already tracking this' : 'Found it. Now tracking.');
}
const tracked = (id, message) => { closeSheet(); app.go('items'); openItem(id); toast(message); };
const trackBtn = (read, label) => { const b = btn(label, () => run(b, () => trackSaid(read()))); return b; };
function sayBox() {
  const what = textBox('', { placeholder: 'AirPods Pro 3', ariaLabel: 'What do you want tracked?', autocapitalize: 'off', enterKeyHint: 'go' });
  const go = trackBtn(() => what.value, 'Track');
  what.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  return el('div', { className: 'say' }, el('div', { className: 'say-row' }, what, go), el('small', 'Type it or tap the keyboard’s mic. Add “under $200” to set a target.'));
}
function openChoices({ q, from, target, choices }) {
  const pick = (c) => el('button', { type: 'button', className: 'card', onclick: async (e) => {
    const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
    try { const { id } = await send('/items', { name: c.name, target, from }); tracked(id, 'Now tracking'); } catch (err) { toast(err.message); b.disabled = false; }
  } }, photo('find', c.id, c.pic), el('span', { className: 'words' }, el('strong', c.name), priceLine({ price: c.price }), el('small', comma(c.store, c.rating ? `${c.rating} stars from ${c.reviews.toLocaleString('en-US')}` : '', caution(c.store)))));
  sheet(choices.length ? 'Which one?' : 'Couldn’t find that', choices.length ? el('p', { className: 'small' }, `“${q}” could be any of these. Tap one to track it.`) : el('p', `No store Haggle trusts lists “${q}”. Check the spelling, or add the brand and model.`),
    list(choices.map(pick)), el('div', { className: 'row' }, btn(choices.length ? 'None of these' : 'Set it up by hand', () => addItem({ name: q, target }), 'quiet')));
}

export function addSheet(kind = 'item') {
  const what = textBox('', { placeholder: 'AirPods Pro 3', ariaLabel: 'What do you want tracked?', autocapitalize: 'off', enterKeyHint: 'go' });
  const next = trackBtn(() => what.value, 'Find it and track it');
  what.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); next.click(); } });
  const item = el('div', {}, field('What do you want tracked?', what, 'Just say it, with the brand and model if you know them. Add “under $200” to set a target. A product link works too.'),
    el('div', { className: 'row' }, btn('Paste', async () => { try { what.value = (await navigator.clipboard.readText()).trim(); } catch { toast('Press and hold in the box, then tap Paste.'); } }, 'quiet'), btn('More options', () => addItem({ name: isLink(what.value) ? ' ' : what.value.trim() || ' ', url: isLink(what.value) ? what.value.trim() : '' }), 'quiet')),
    el('p', { className: 'small' }, 'Finding something uses one search.'));
  const body = el('div');
  const choose = (k) => { body.replaceChildren(...(k === 'item' ? [item, actions(next)] : flightForm())); };
  sheet('Track something new', seg([['item', 'An item'], ['flight', 'A flight']], kind, choose, 'What to track'), body);
  choose(kind);
}

// ---- Flights ----
export const airportBox = (value, props = {}) => el('span', {}, textBox(value, { maxLength: 3, placeholder: 'LAX', autocapitalize: 'characters', ...props, className: 'code' }));
export const readCode = (box) => box.querySelector('input').value.toUpperCase().split(/[^A-Z]+/).filter(Boolean).join(',');
export const homeBox = (value) => airportBox((value || '').split(',').filter(Boolean).join(', '), { maxLength: 30, placeholder: 'JFK, LGA' });
const badCodes = (v) => !/^[A-Z]{3}(,[A-Z]{3})*$/.test(v);
function flightForm(r = {}) {
  const { config } = app.state;
  const from = homeBox(r.from || config.flights.from);
  const to = airportBox(r.to, { placeholder: 'HNL' });
  const out = el('input', { type: 'date', value: r.out || '' });
  const back = el('input', { type: 'date', value: r.back || '' });
  const target = moneyBox(r.target);
  const nonstop = tick('Nonstop only', r.nonstop ?? config.flights.nonstop);
  const quiet = tick('Send alerts for this', !r.quiet);
  const save = btn(r.id ? 'Save changes' : 'Follow this flight', () => run(save, async () => {
    const { id } = await send(r.id ? `/routes/${r.id}` : '/routes', { from: readCode(from), to: readCode(to), out: out.value, back: back.value || null, name: r.to === readCode(to) ? r.name : '', target: readMoney(target), nonstop: nonstop.input.checked, quiet: !quiet.input.checked });
    closeSheet();
    app.go('flights');
    toast('Following it. Checking fares now…');
    try { await send(`/routes/${id}/check`, {}); openRoute(id); } catch (err) { toast(err.message); }
  }));
  return [el('div', { className: 'duo' }, field('From', from), field('To', to), field('Leave', out), field('Return', back)), el('p', { className: 'small' }, 'Use 3-letter airport codes. From can be several nearby ones. Leave Return empty for one way.'), field('Tell me at or under', target, 'Google’s usual price range for the trip is used too.'), nonstop, quiet,
    r.id ? btn('Stop following', async (e) => { if (await run(e.target, () => send(`/routes/${r.id}`, null, 'DELETE'))) { closeSheet(); toast('No longer followed'); } }, 'danger wide') : null, actions(save)];
}

export function openRoute(id) {
  const r = app.state.routes.find((x) => x.id === id);
  if (!r) return;
  sheet(`${leavesText(r)} to ${r.name || AIRPORTS[r.to] || r.to}`,
    advicePart(r, r.none ? 'No flights found for these dates' : comma(r.airline, stopsText(r.stops).toLowerCase(), hoursText(r.minutes))),
    el('p', { className: 'small' }, comma(datesText(r.out, r.back), r.back ? 'round trip for one' : 'for one', r.searched ? `checked ${ago(r.searched)}` : '')),
    historyPart(r),
    el('div', { className: 'row' }, r.past ? null : btn('Check now', async (e) => { if (await run(e.target, () => send(`/routes/${id}/check`, {}))) openRoute(id); }, 'quiet'), btn('Edit', () => sheet('Edit flight', ...flightForm(r)), 'quiet')),
    r.link ? actions(openLink('Open in Google Flights', r.link)) : null);
}

function openTrip(t) {
  const { from } = app.state.config.flights;
  const follow = btn('Follow these dates', () => run(follow, async () => {
    const { id } = await send('/routes', { from, to: t.code, name: t.name, out: t.out, back: t.back });
    await send(`/routes/${id}/check`, {});
    openRoute(id);
  }), t.link ? 'quiet' : '');
  sheet(comma(t.name, t.country), t.pic ? picturePart('trip', `${t.length}:${t.code}`, t.name) : null, el('div', { className: 'facts' + (t.verdict.good ? ' good' : '') }, priceLine({ price: t.price, was: drop(t) ? t.verdict.usual : null, off: drop(t), sure: true }), el('small', comma(`Round trip from ${codes(from)}`, t.verdict.why === 'new' ? '' : t.verdict.text.toLowerCase()))),
    el('p', { className: 'small' }, comma(datesText(t.out, t.back), stopsText(t.stops).toLowerCase(), hoursText(t.minutes), t.airline)),
    el('p', { className: 'small' }, 'This is the cheapest it found for this trip length. Follow it to compare with Google’s usual range and get told if it drops. That uses one search.'),
    actions(t.out ? follow : null, t.link ? openLink('Open in Google', t.link) : null));
}

// "United: Los Angeles – Chicago (and vice versa). $197 (Basic Economy) / $317 (Regular Economy)" as a place, airline and price.
export function readFare(title, cities = []) {
  const [, airline, a, b] = /^([^:]{2,40}):\s*(.+?)\s+[–—-]\s+(.+?)(?:\s*\(and vice versa\))?(?:\.\s|\s*\$|$)/i.exec(title) || [];
  if (!b) return { place: title.replace(/\.\s*\$.*$/, ''), airline: '', regular: null };
  return { place: cities.some((c) => b.startsWith(c)) ? a : b.replace(/[.\s]+$/, ''), airline, regular: /\$([\d,]+)\s*\((?:regular|main)/i.exec(title)?.[1] || null, basic: /basic economy/i.test(title) };
}
// Each place once, at its lowest fare.
function fareTiles(posts, cities) {
  const best = new Map();
  for (const p of posts) { const f = readFare(p.title, cities); const had = best.get(f.place); if (!had || (p.price || 1e9) < (had.p.price || 1e9)) best.set(f.place, { p, f }); }
  return [...best.values()].sort((a, b) => (a.p.price || 1e9) - (b.p.price || 1e9)).slice(0, 24).map(({ p, f }) => placeTile({ kind: 'deal', id: p.id, pic: p.pic, name: f.place, price: p.price, note: f.basic && f.regular ? `Basic. Regular is $${f.regular}` : f.basic ? 'Basic economy' : null, meta: comma(f.airline, ago(p.at)), onclick: () => openDeal({ ...p, title: f.airline ? `${f.place} on ${f.airline}` : f.place, fare: true, source: 'The Flight Deal', areas: [] }) }));
}

export function drawFlights() {
  const s = app.state;
  const { flights: f } = s.config;
  if (!f.from) {
    const box = homeBox('');
    const go = btn('Find cheap trips', () => run(go, async () => {
      if (badCodes(readCode(box))) throw new Error('Use 3-letter airport codes, like JFK or JFK, LGA.');
      await send('/config', { flights: { from: readCode(box) } });
      await findTrips();
    }), 'wide');
    return [headerBar('Flights'), el('div', { className: 'panel' }, el('h2', 'Where do you fly from?'), el('p', 'Haggle looks for the cheapest places to go over the next six months, and learns what each one usually costs.'), field('Home airport codes', box, 'Add every airport you’d drive to. They’re searched together.'), go), s.routes.length ? [heading('Flights you follow'), list(s.routes.map((r) => card(routeFace(r))))] : null].flat();
  }
  const home = f.from.split(',');
  const cities = home.map((x) => AIRPORTS[x]).filter(Boolean);
  const posts = fareTiles(s.fares.filter((p) => p.local || cities.some((x) => p.title.includes(x))), cities);
  const kinds = [...f.lengths.map((l) => [l, TRIP[l]]), ...(posts.length ? [['posts', 'Fare sales']] : [])];
  if (!kinds.some(([k]) => k === view.length)) view.length = f.lengths[0];
  const sales = view.length === 'posts';
  const t = s.trips[view.length];
  const rows = (t?.rows || []).filter((x) => view.where === 'all' || (view.where === 'us') === (x.country === 'United States')).sort((a, b) => b.verdict.good - a.verdict.good || a.price - b.price);
  const look = btn(t ? 'Look again' : 'Look now', () => run(look, () => findTrips(view.length)), 'quiet slim');
  return [
    headerBar('Flights', el('small', `From ${home.length === 1 && cities[0] ? cities[0] : codes(f.from)}`)),
    s.routes.length ? [heading('Flights you follow'), list(s.routes.map((r) => card(routeFace(r))))] : null,
    heading('Cheap trips', sales ? 'From The Flight Deal' : t ? `${VIBE[t.vibe] || VIBE.any}, ${ago(t.at)}` : ''),
    kinds.length > 1 ? seg(kinds, view.length, (v) => { view.length = v; app.redraw(); }, 'Trip length') : null,
    el('p', { className: 'small' }, sales ? 'Airline sales good for many dates. Open one to see which.' : 'Google’s lowest price for a trip this long, with its exact dates.'),
    t ? el('div', { className: 'chips', role: 'group', ariaLabel: 'Where' }, [['all', 'Anywhere'], ['us', 'US'], ['far', 'Abroad']].map(([v, name]) => chip(name, 0, view.where === v, () => { view.where = v; app.redraw(); }))) : null,
    sales ? el('div', { className: 'tiles' }, posts) : rows.length ? el('div', { className: 'tiles' }, rows.slice(0, 40).map(tripTile)) : panel(t ? 'Nothing in this group' : 'No trips yet', t ? 'Try All, or another trip length in Settings.' : 'This runs every couple of days. You can also look now, which uses one search.'),
    sales ? null : el('div', { className: 'row' }, look, btn('Trip options', () => app.go('settings', 'flights'), 'quiet slim')),
  ].flat();
}
export const findTrips = (length) => send('/trips', { length });
