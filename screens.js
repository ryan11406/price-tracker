// Deals, Items and Flights, and the sheets that open from them.
import { el, btn, field, textBox, moneyBox, readMoney, pickOne, tick, seg, priceText, dollars, ago, openLink, sheet, closeSheet, actions, run, toast, icon, badge, card, priceLine } from './ui.js';
import { priceChart, spark, shortDay, gauge } from './chart.js';
import { AIRPORTS } from './airports.js';

let app; // { state, api(path, body, method), redraw(), sample }
export const useApp = (a) => { app = a; };
const view = { area: 'mine', sort: 'best', find: null, length: null, where: 'all', shown: 40 };
const TRIP = { weekend: 'Weekend', week: 'One week', two: 'Two weeks' };
export const VIBE = { any: 'Anywhere', beaches: 'Beaches', outdoors: 'Outdoors', skiing: 'Skiing', history: 'History', museums: 'Museums' };
const send = async (path, body, method) => { const next = await app.api(path, body, method); if (next?.config) { app.state = next; app.redraw(); } return next; };
const headerBar = (title, ...right) => el('header', {}, el('h1', title), ...right);
const heading = (text, small) => el('div', { className: 'section' }, el('h2', text), small ? el('small', small) : null);
const panel = (title, text, ...more) => el('div', { className: 'panel' }, el('h2', title), text ? el('p', text) : null, ...more);
const list = (rows) => el('div', { className: 'shelf' }, rows);
const areaName = (id) => app.state.config.interests.find((a) => a.id === id)?.name;
// Tells the helper what you tapped, so better matches come first. If it doesn't get through, nothing is lost.
const learned = (what, d) => { if (app.state.config.learn !== false) app.api('/act', { what, title: d.title || d.name, areas: d.areas || (d.area ? [d.area] : []) }).catch(() => {}); };
const leavesText = (r) => r.leaves || r.from.split(',')[0];
const codes = (from) => from.split(',').join(', ').replace(/, (?=\w+$)/, ' or ');
const stopsText = (n) => (n === null || n === undefined ? '' : n === 0 ? 'Nonstop' : n === 1 ? '1 stop' : `${n} stops`);
const hoursText = (m) => (m ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : '');
const datesText = (out, back) => (out ? (back ? `${shortDay(out)} to ${shortDay(back)}` : `${shortDay(out)}, one way`) : '');
const comma = (...parts) => parts.filter(Boolean).join(', ');

// ---- Pictures ----
// Small ones load only as they come into view. One that's already loaded shows at once, so lists don't flicker.
const watcher = 'IntersectionObserver' in globalThis ? new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { watcher.unobserve(e.target); e.target.load(); } }), { rootMargin: '300px' }) : null;
function photo(kind, id, has, glyph = 'tag', className = 'thumb') {
  const box = el('span', { className }, icon(glyph));
  if (!has) return box;
  const put = (src) => { const img = el('img', { alt: '', onload: () => box.classList.add('ready'), onerror: () => img.remove() }); img.src = src; box.append(img); };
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
  return { photo: photo('item', i.id, i.pic), title: i.name, price: i.price, good: i.verdict.good, off: drop(i), sure: true, was: drop(i) ? i.verdict.usual : null, extra: drop(i) ? null : spark(i.history), note: i.price && !drop(i) ? i.verdict.text : null, meta: best ? comma(best.store, ago(best.at)) : i.searched || i.paged ? 'No match found yet. Tap to adjust.' : 'Waiting for its first check', onclick: () => openItem(i.id) };
};
const routeName = (r) => `${leavesText(r)} to ${r.name || AIRPORTS[r.to] || r.to}`;
// A flight you follow borrows the picture of the same place from the cheap trips, if there is one.
const placePhoto = (code) => { const t = Object.values(app.state.trips).flatMap((x) => x.rows).find((x) => x.code === code && x.pic); return t ? photo('trip', tripKey(t), true, 'plane', 'thumb view') : photo('', '', false, 'plane'); };
const routeFace = (r) => ({ photo: placePhoto(r.to), title: routeName(r), price: r.price, good: r.verdict.good, extra: spark(r.history), note: r.past ? 'This trip has passed' : r.price ? r.verdict.text : r.none ? 'No flights found for these dates' : 'Waiting for its first check', meta: comma(datesText(r.out, r.back), r.price ? stopsText(r.stops).toLowerCase() : ''), onclick: () => openRoute(r.id) });
const tripKey = (t) => `${t.length}:${t.code}`;
const tripTile = (t) => el('button', { type: 'button', className: 'tile' + (t.verdict.good ? ' good' : ''), onclick: () => openTrip(t) }, photo('trip', tripKey(t), t.pic, 'plane', 'scene'),
  el('span', { className: 'words' }, el('strong', comma(t.name, t.country === 'United States' ? '' : t.country)), priceLine({ price: t.price, off: drop(t), sure: true }), t.verdict.why === 'target' ? el('small', { className: 'note-line' }, t.verdict.text) : null, el('small', comma(datesText(t.out, t.back), stopsText(t.stops).toLowerCase()))));
const cut = (d) => (d.was > d.price ? Math.round((1 - d.price / d.was) * 100) : 0);
const proofText = (d) => (d.proof === 'seen' ? `Haggle saw it at ${dollars(d.was)}` : d.was ? `The store says it was ${dollars(d.was)}` : d.badge || null);
const dealFace = (d) => ({ photo: photo('deal', d.id, d.pic), title: d.title, price: d.price, tag: 'See the sale', was: d.was, off: cut(d), sure: d.proof === 'seen', good: d.proof === 'seen', note: d.like ? `Like the ${d.why.join(' and ')} deals you open` : d.plain ? 'No brand Haggle recognizes' : d.badge || null, meta: comma(d.seller && d.seller !== d.source ? `${d.seller} on ${d.source}` : d.source, ago(d.at)), onclick: () => openDeal(d) });

// ---- Deals ----
// Says what was looked at and why nothing is showing, so an empty screen is never a mystery.
function emptyDeals(s) {
  if (app.looking) return null;
  const look = btn(s.feeds.length ? 'Look again' : 'Look for deals now', () => run(look, () => send('/feeds', {})), 'quiet');
  if (!s.feeds.length) return panel('Not checked yet', 'Haggle reads the latest deal posts every three hours. You can also look now, which is free.', look);
  const read = s.feeds.filter((f) => f.ok);
  if (!read.length) return panel('Couldn’t read any deal sites', 'They may be busy or turning the helper away. Settings, under Searches, shows what each one said.', look);
  const others = s.deals.length;
  return panel(view.area === 'mine' ? 'No matches in your interests yet' : 'Nothing here yet', others && view.area !== 'all' ? `Haggle has ${others} other recent ${others === 1 ? 'deal' : 'deals'} under Everything. Your favorites are searched most often.` : 'Deal posts are read every three hours, and your favorites are searched most often.', others && view.area !== 'all' ? btn('Show everything', () => { view.area = 'all'; app.redraw(); }, 'quiet') : null, look);
}
// The strip at the top: whatever you already track that's at a good price, biggest drop first.
function goodNow(s) {
  const size = (x) => x.verdict.off ?? usualOff(x);
  const small = (face, key) => [key, () => { const { extra, meta, ...f } = face(); return card(f); }];
  return [...s.items.filter((i) => i.verdict.good).map((i) => small(() => itemFace(i), size(i))), ...s.routes.filter((r) => r.verdict.good && !r.past).map((r) => small(() => routeFace(r), size(r))),
    ...Object.values(s.trips).flatMap((t) => t.rows).filter((t) => t.verdict.good).sort((a, b) => size(b) - size(a)).slice(0, 4).map((t) => [size(t), () => card({ photo: photo('trip', tripKey(t), t.pic, 'plane', 'thumb view'), title: t.name, price: t.price, good: true, off: drop(t), sure: true, note: drop(t) ? null : t.verdict.text, onclick: () => openTrip(t) })])]
    .sort((a, b) => b[0] - a[0]).slice(0, 10).map(([, make]) => make());
}
export function drawDeals() {
  const s = app.state;
  const fresh = s.alerts.filter((a) => !a.seen).length;
  const top = goodNow(s);
  if (!['mine', 'all'].includes(view.area) && !areaName(view.area)) view.area = 'mine';
  const fits = (d, area) => (area === 'all' ? true : d.plain ? false : area === 'mine' ? d.areas.length || d.like : d.areas.includes(area));
  const pick = (id, name) => { const n = s.deals.filter((d) => fits(d, id)).length; const b = btn('', () => { view.area = id; view.shown = 40; app.redraw(); }); b.append(name, n ? el('small', String(n)) : ''); b.setAttribute('aria-pressed', String(view.area === id)); return b; };
  const words = (view.find || '').toLowerCase().split(/\s+/).filter(Boolean);
  // Searching looks through everything, not just the interest you're on.
  const deals = s.deals.filter((d) => (words.length ? words.every((w) => `${d.title} ${d.seller || ''} ${d.source}`.toLowerCase().includes(w)) : fits(d, view.area)));
  if (view.sort === 'new') deals.sort((a, b) => b.at - a.at);
  const rates = words.length ? [] : s.rates.filter((r) => r.area === view.area);
  const lead = !words.length && view.sort === 'best' && deals[0]?.pic && deals[0].worth >= 3.5 ? deals[0] : null;
  const rest = lead ? deals.slice(1) : deals;
  const bell = btn('', openAlerts, 'round tool', fresh ? `Alerts, ${fresh} new` : 'Alerts'); bell.append(icon('bell'), fresh ? el('i', String(fresh)) : '');
  const finder = btn('', () => { view.find = view.find === null ? '' : null; app.redraw(); document.querySelector('#find')?.focus(); }, 'round tool', view.find === null ? 'Search deals' : 'Close search'); finder.append(icon(view.find === null ? 'search' : 'close'));
  const checked = Math.max(s.ticked || 0, ...s.feeds.map((f) => f.at || 0));
  const results = el('div', {}, resultList(deals, lead, rest, words, s));
  const box = view.find === null ? null : textBox(view.find, { id: 'find', type: 'search', placeholder: 'Search every deal', ariaLabel: 'Search every deal', enterKeyHint: 'search' });
  // Only the results change while you type, so the keyboard stays up.
  if (box) box.addEventListener('input', () => { view.find = box.value; const w = box.value.toLowerCase().split(/\s+/).filter(Boolean); const hits = s.deals.filter((d) => (w.length ? w.every((x) => `${d.title} ${d.seller || ''} ${d.source}`.toLowerCase().includes(x)) : fits(d, view.area))); results.replaceChildren(...resultList(hits, null, hits, w, s).flat(3).filter(Boolean)); });
  const sort = btn(view.sort === 'best' ? 'Best first' : 'Newest first', () => { view.sort = view.sort === 'best' ? 'new' : 'best'; view.shown = 40; app.redraw(); }, 'sort', `Sorted ${view.sort === 'best' ? 'best' : 'newest'} first. Tap to change.`);
  return [
    el('header', {}, el('div', {}, el('h1', 'Deals'), checked ? el('small', `Updated ${ago(checked)}`) : null), el('div', { className: 'tools' }, finder, bell)),
    box,
    words.length || !top.length ? null : [heading('Good prices right now', 'From what you track'), el('div', { className: 'strip' }, top)],
    app.looking ? panel('Setting up for the first time', app.looking.of ? `Searching stores for each of your interests, ${app.looking.of - s.toStart} of ${app.looking.of} done. You can leave this open for a minute or two.` : 'Reading the latest deals…', app.looking.of ? el('p', { className: 'small' }, 'This happens once. After this, updates run on a schedule, and opening the app never uses a search.') : null) : null,
    el('div', { className: 'section' }, el('h2', words.length ? 'Search results' : 'Found for you'), deals.length > 1 && !words.length ? sort : null),
    words.length ? null : el('div', { className: 'chips', role: 'group', ariaLabel: 'Show deals for' }, pick('mine', 'My interests'), s.config.interests.map((a) => pick(a.id, a.name)), pick('all', 'Everything')),
    rates.length ? ratesPart(rates) : null,
    results,
  ];
}
function resultList(deals, lead, rest, words, s) {
  if (!deals.length) return [words.length ? panel('No deals match that', 'Try fewer words. To watch for something in particular, tap + and track it.') : emptyDeals(s)];
  return [lead ? card({ ...dealFace(lead), photo: photo('deal', lead.id, true, 'tag', 'scene'), big: lead.proof === 'seen' ? 'Best drop right now' : 'Top deal right now' }) : null,
    list(rest.slice(0, view.shown).map((d) => card(dealFace(d)))),
    rest.length > view.shown ? btn(`Show ${Math.min(40, rest.length - view.shown)} more`, () => { view.shown += 40; app.redraw(); }, 'quiet wide') : null];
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
    r.picks.length ? r.picks.map((o) => el('div', { className: 'offer' }, el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', onclick: () => learned('go', { title: o.title, area: r.area }) }, el('b', o.title), el('small', comma(o.store, `${o.rating} stars from ${o.reviews.toLocaleString('en-US')}`))), priceText(o.price), btn('+', () => addItem({ name: o.title, area: r.area, like: r.name }), 'round', `Track ${o.title}`))) : el('p', { className: 'small' }, 'Nothing from a good brand had enough reviews last time. It’s checked again on its next turn.'));
}

const avoid = (brand, after) => btn(`No more ${brand}`, async (e) => { if (confirm(`Stop recommending ${brand}? You can undo this in Settings, under Good brands.`) && await run(e.target, () => send('/brands', { avoid: brand }))) { after(); toast(`${brand} won’t be recommended`); } }, 'quiet');

function openDeal(d) {
  learned('open', d);
  const go = openLink('Open deal', d.link);
  go.addEventListener('click', () => learned('go', d));
  const again = d.find && !d.pic && d.areas[0] ? btn('Load picture, uses 1 search', () => run(again, async () => { await send(`/areas/${d.areas[0]}`, { find: d.find }); const now = app.state.deals.find((x) => x.id === d.id); if (now?.pic) openDeal(now); else { again.remove(); toast('No picture for this one'); } }), 'quiet wide gap-below') : null;
  sheet(d.title,
    d.pic ? picturePart('deal', d.id, d.title) : again,
    el('div', { className: 'facts' + (d.proof === 'seen' ? ' good' : '') }, priceLine({ price: d.price, tag: 'See the sale', was: d.was, off: cut(d), sure: d.proof === 'seen' }), el('small', comma(proofText(d), d.find || !d.source ? `at ${d.source}` : d.seller && d.seller !== d.source ? `${d.seller}, posted on ${d.source}` : d.source, ago(d.at)))),
    d.about ? el('p', { className: 'about' }, d.about.length >= 500 ? `${d.about.replace(/\s+\S*$/, '')}…` : d.about, el('small', `From ${d.source}`)) : null,
    d.proof === 'store' ? el('p', { className: 'small' }, 'That earlier price is the store’s own claim. Haggle hasn’t seen it charge that much, so the badge stays gray.') : null,
    d.about && d.source !== 'The Flight Deal' && !d.find ? el('p', { className: 'small' }, 'Posted deals can end at any time. Check the price on the store’s page.') : null,
    d.brand ? null : d.plain ? el('p', { className: 'small' }, 'This title doesn’t name a brand on your good list, so it only shows under Everything.') : null,
    el('div', { className: 'row' }, btn('Track this item', () => addItem({ name: d.title.replace(/\s+(for|from|at)\s+\$.*$/i, '').replace(/\s*\$[\d,.]+.*$/, ''), area: d.areas[0] }), 'quiet'), btn('Hide', async (e) => { if (await run(e.target, () => send('/hide', { id: d.id }))) { closeSheet(); learned('hide', d); } }, 'quiet'), d.brand ? avoid(d.brand, closeSheet) : null),
    actions(go));
}

export function openAlerts() {
  const { alerts } = app.state;
  sheet('Alerts', alerts.length ? alerts.map((a) => {
    const go = a.kind === 'item' && app.state.items.some((i) => i.id === a.ref) ? () => openItem(a.ref) : a.kind === 'route' && app.state.routes.some((r) => r.id === a.ref) ? () => openRoute(a.ref) : () => { closeSheet(); app.go(a.kind === 'trip' ? 'flights' : 'deals'); };
    return btn('', go, 'entry').appendChild(el('span', {}, a.title, el('small', comma(a.text, ago(a.at))))).parentNode;
  }) : el('p', 'Nothing yet. You’ll see target prices, real drops and cheap fares here.'));
  if (alerts.some((a) => !a.seen)) send('/seen', {}).catch(() => {});
}

// ---- Items ----
export function drawItems() {
  const s = app.state;
  if (!s.items.length) return [headerBar('Items'), panel('Track your first item', 'Paste a product link or type its name. Haggle finds it across stores, keeps its price history, and tells you when to buy.', btn('Track an item', () => addItem()))];
  const good = s.items.filter((i) => i.verdict.good);
  const rest = s.items.filter((i) => !i.verdict.good);
  return [el('header', {}, el('div', {}, el('h1', 'Items'), el('small', `${s.items.length} tracked${good.length ? `, ${good.length} at a good price` : ''}`))),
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
    el('a', { href: o.link, target: '_blank', rel: 'noopener noreferrer', onclick: () => learned('go', { title: similar ? o.title : i.name, area: i.area }) }, el('b', similar ? o.title : o.store), el('small', similar ? comma(o.store, o.rating ? `${o.rating} stars from ${o.reviews.toLocaleString('en-US')}` : '') : comma(o.own ? 'Your link' : o.title, o.known === false ? 'not a store Haggle knows' : '', o.out ? 'out of stock' : ago(o.at)))),
    priceText(o.price),
    o.own ? null : btn('✕', async (e) => { if (await run(e.target, () => send(`/items/${id}/not`, { title: o.title }))) { openItem(id); toast('Removed. It won’t come back.'); } }, 'round', `Not right: ${o.title}`));
  sheet(i.name,
    i.pic ? picturePart('item', i.id, i.name) : null,
    advicePart(i, best ? `at ${best.store}, ${ago(best.at)}` : ''),
    i.target && !i.verdict.good && i.price ? el('p', { className: 'small' }, `Your target is ${dollars(i.target)}, ${dollars(Math.round((i.price - i.target) * 100) / 100)} away.`) : null,
    historyPart(i),
    heading('Where to buy'),
    i.offers.length ? i.offers.map((o) => offerRow(o)) : el('p', { className: 'small' }, i.missed && !i.unsure.length ? 'No store listing matched the full name. Try a shorter one, like brand and model only.' : i.unsure.length ? 'Only stores Haggle doesn’t vouch for had it.' : 'Not checked yet.'),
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

export function addSheet(kind = 'item') {
  const what = textBox('', { placeholder: 'https://… or a name', ariaLabel: 'Link or item name', autocapitalize: 'off', enterKeyHint: 'next' });
  const next = btn('Next', () => run(next, async () => {
    const v = what.value.trim();
    if (v.length < 3) throw new Error('Paste a link or type a name first.');
    if (!isLink(v)) { addItem({ name: v }); return; }
    let found = {};
    try { found = await app.api('/page', { url: v }); } catch (e) { found = { warning: `${e.message} Type the item’s name and Haggle will look for it across stores instead.` }; }
    addItem({ ...found, name: found.title || ' ', url: v, warning: found.known === false ? `Haggle doesn’t know ${found.store}. Make sure it’s a real store before you buy there.` : found.warning || (found.price ? null : 'No price could be read from that page, so Haggle will look across stores by name.') });
  }));
  what.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); next.click(); } });
  const item = el('div', {}, field('What do you want to track?', what, 'Paste a product link, or type the brand and model.'),
    btn('Paste from clipboard', async () => { try { what.value = (await navigator.clipboard.readText()).trim(); } catch { toast('Press and hold in the box, then tap Paste.'); } }, 'quiet wide'));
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
  if (!f.lengths.includes(view.length)) view.length = f.lengths[0];
  const t = s.trips[view.length];
  const rows = (t?.rows || []).filter((x) => view.where === 'all' || (view.where === 'us') === (x.country === 'United States')).sort((a, b) => b.verdict.good - a.verdict.good || a.price - b.price);
  const home = f.from.split(',');
  const cities = home.map((x) => AIRPORTS[x]).filter(Boolean);
  const posts = s.fares.filter((p) => p.local || cities.some((x) => p.title.includes(x)));
  const look = btn(t ? 'Look again' : 'Look now', () => run(look, () => findTrips(view.length)), 'quiet slim');
  return [
    headerBar('Flights', el('small', `From ${home.length === 1 && cities[0] ? cities[0] : codes(f.from)}`)),
    s.routes.length ? [heading('Flights you follow'), list(s.routes.map((r) => card(routeFace(r))))] : null,
    heading('Cheapest trips', t ? `${VIBE[t.vibe] || VIBE.any}, ${ago(t.at)}` : ''),
    f.lengths.length > 1 ? seg(f.lengths.map((l) => [l, TRIP[l]]), view.length, (v) => { view.length = v; app.redraw(); }, 'Trip length') : null,
    t ? seg([['all', 'All'], ['us', 'US'], ['far', 'Abroad']], view.where, (v) => { view.where = v; app.redraw(); }, 'Where') : null,
    rows.length ? el('div', { className: 'tiles' }, rows.slice(0, 40).map(tripTile)) : panel(t ? 'Nothing in this group' : 'No trips yet', t ? 'Try All, or another trip length in Settings.' : 'This runs every couple of days. You can also look now, which uses one search.'),
    el('div', { className: 'row' }, look, btn('Trip options', () => app.go('settings', 'flights'), 'quiet slim')),
    posts.length ? [heading('Fare deals', 'Posted on The Flight Deal'), list(posts.slice(0, 12).map((p) => card({ photo: photo('deal', p.id, p.pic, 'plane'), title: p.title.replace(/\.\s*\$.*$/, ''), price: p.price, tag: 'See the fare', note: /basic economy/i.test(p.title) ? 'Lowest price is basic economy' : null, meta: ago(p.at), onclick: () => openDeal({ ...p, source: 'The Flight Deal', areas: [] }) })))] : null,
  ].flat();
}
export const findTrips = (length) => send('/trips', { length });
