// Your watch list, its price history, and the schedule that keeps both current.
// Searches are the scarce part (250 a month free), so they are paced through the month and the most overdue goes first.
import { Problem, account, shopping, amazon, amazonLink, explore, flights, page, publicPage, picture, feed, fareFeed, sourceName, DEAL_FEEDS, TOPIC_FEEDS, EXTRA_FEEDS, BRAND_STORES, storeList, LENGTHS, VIBES, webLink } from './sources.js';
import { compare, rivalWords, believable, judge, note, median, areasFor, skipped, kindOf, telling, dealWorth, isUsed, shortName, tokens, ENOUGH } from './match.js';
import { tidyPost, oncePer } from './posts.js';
import { goodBrand, sameBrand, brandOf } from './brands.js';
import { trust, onMarket, plainName } from './trust.js';
import { makeKeys, send, realEndpoint } from './push.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const LIMITS = { items: 60, routes: 20, interests: 20 };
const OFFER_LIFE = 8 * DAY;
// Amazon and the other stores take turns, so having both costs no more searches than having one.
const SIDES = { stores: shopping, amazon };
const sideOf = (o) => o.side || 'stores';

// A first guess at what you're into. All of it can be changed in the app.
export const START = {
  interests: [
    { id: 'golf', name: 'Golf', words: ['golf', 'titleist', 'callaway', 'taylormade', 'srixon', 'footjoy', 'rangefinder', 'putter', 'wedge'], finds: ['golf balls dozen', 'golf rangefinder', 'golf shoes men', 'golf wedge'], skip: [], level: 0, extra: null },
    { id: 'gym', name: 'Gym', words: ['dumbbell', 'barbell', 'kettlebell', 'weight bench', 'squat rack', 'gym', 'treadmill', 'resistance band', 'weightlifting'], finds: ['adjustable dumbbells', 'weight bench', 'lifting shoes'], skip: [], level: 0, extra: null },
    { id: 'food', name: 'Food', words: ['protein powder', 'protein bar', 'whey', 'creatine', 'air fryer', 'food scale', 'meal prep', 'coffee', 'cookware'], finds: ['whey protein powder 5 lb', 'creatine monohydrate', 'kitchen scale'], skip: [], level: 0, extra: null },
    { id: 'tech', name: 'Tech', words: ['iphone', 'airpods', 'magsafe', 'fitbit', 'apple watch', 'ipad', 'headphones', 'earbuds', 'usb-c', 'monitor', 'ssd'], finds: ['wireless earbuds', 'portable charger magsafe'], skip: [], level: 0, extra: null },
  ],
  flights: { from: '', lengths: ['week'], vibe: 'any', nonstop: false, underHome: null, underAbroad: null },
  alerts: { items: true, flights: true, deals: false },
  learn: true,
  stores: { strict: true, trusted: [] },
  brands: { strict: true, liked: [], avoided: [] },
  watch: [],
  zone: 'America/Los_Angeles',
};

// ---- Checking what the app sends ----
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const price = (v) => { const n = Math.round(Number(v) * 100) / 100; return v !== null && v !== '' && n > 0 && n < 1e6 ? n : null; };
const words = (v, max) => [...new Set([v].flat().map((w) => text(w, 60)).filter(Boolean))].slice(0, max);
const airport = (v) => { const code = text(v, 4).toUpperCase(); return /^[A-Z]{3}$/.test(code) ? code : ''; };
// One search can leave from several airports, so nearby ones cost nothing extra.
const airports = (v) => [...new Set(text(v, 60).split(/[^A-Za-z]+/).map(airport).filter(Boolean))].slice(0, 5).join(',');
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v)) ? v : null);

export function cleanConfig(c = {}, was = START) {
  const f = { ...was.flights, ...(c.flights || {}) };
  let zone = c.zone || was.zone;
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { zone = START.zone; }
  const lengths = [f.lengths].flat().filter((l) => l in LENGTHS);
  return {
    interests: (Array.isArray(c.interests) ? c.interests : was.interests).slice(0, LIMITS.interests).map((a) => ({ id: text(a.id, 40).replace(/[^\w-]/g, '') || crypto.randomUUID().slice(0, 8), name: text(a.name, 30), words: words(a.words, 40), skip: words(a.skip || [], 20), finds: words(a.finds, 8), level: [-1, 0, 1].includes(Number(a.level)) ? Number(a.level) : 0, extra: a.extra in EXTRA_FEEDS ? a.extra : null, used: !!a.used, max: price(a.max), in: text(a.in, 40).replace(/[^\w-]/g, '') || null, kinds: (Array.isArray(a.kinds) ? a.kinds : []).slice(0, 8).map((k) => ({ name: text(k?.name, 30), words: words(k?.words || [], 40) })).filter((k) => k.name && k.words.length) })).filter((a) => a.name),
    flights: { from: airports(f.from), lengths: lengths.length ? lengths : ['week'], vibe: f.vibe in VIBES ? f.vibe : 'any', nonstop: !!f.nonstop, underHome: price(f.underHome), underAbroad: price(f.underAbroad) },
    alerts: Object.fromEntries(Object.entries({ ...was.alerts, ...(c.alerts || {}) }).filter(([k]) => k in START.alerts).map(([k, v]) => [k, !!v])),
    learn: c.learn === undefined ? was.learn !== false : !!c.learn,
    stores: { strict: (c.stores?.strict ?? was.stores?.strict) !== false, trusted: words(c.stores?.trusted ?? was.stores?.trusted ?? [], 80) },
    brands: { strict: (c.brands?.strict ?? was.brands?.strict) !== false, liked: words(c.brands?.liked ?? was.brands?.liked ?? [], 200), avoided: words(c.brands?.avoided ?? was.brands?.avoided ?? [], 200) },
    // Extra brand stores you asked it to read, by web address.
    watch: (Array.isArray(c.watch) ? c.watch : was.watch || []).map((w) => ({ host: text(w.host, 80).toLowerCase(), name: text(w.name, 60), area: text(w.area, 40) || null })).filter((w) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(w.host) && w.name).slice(0, 20),
    zone,
  };
}

const known = (rows) => Object.fromEntries(rows);
const ACTS = { open: 1, go: 3, track: 6, hide: -4 };
const faded = (v, now) => (v ? v[0] * 0.5 ** ((now - v[1]) / (45 * DAY)) : 0);
const gentle = (v) => Math.sign(v) * Math.log2(1 + Math.abs(v));
// Does this store count, by your rules?
const counts = (store, c) => c.stores?.strict === false || trust(store, c.stores?.trusted) === 'ok';
// Worth recommending: a store that counts, and a brand with a name to protect.
// An interest with a budget leaves out anything that costs more. A post with no price stays.
const inBudget = (ids, cost, interests) => ids.filter((id) => !(cost > interests.find((a) => a.id === id)?.max && interests.find((a) => a.id === id).max));
// One interest can sit inside another. It keeps its own searches and budget, and shows under the outer one.
const outer = (id, interests) => { const into = interests.find((a) => a.id === id)?.in; return interests.some((a) => a.id === into) ? into : id; };
// Settles which interests a deal is in, and which type it is in each. An interest with types only takes deals that are one
// of them. hint is what was searched for, used when the title itself doesn't say. own is a store you added by hand.
// A search for one brand says nothing about another brand it brings back, so there the title has to say.
const otherMaker = (hint, title) => { const [a, b] = [hint, title].map((t) => brandOf(t, { listing: true })?.toLowerCase().split(' ')[0]); return !!a && !!b && a !== b; };
function place({ hint, own, ...d }, interests) {
  const of = (id) => interests.find((a) => a.id === id);
  const ids = inBudget(d.areas, d.price, interests).filter((id) => !skipped(d.title, of(id)));
  if (d.areas.length && !ids.length) return [];
  const kinds = new Set();
  const other = otherMaker(hint, d.title);
  const kept = ids.filter((id) => {
    if (other && !own && !areasFor(d.title, [of(id)]).length) return false;
    if (d.sale || !of(id).kinds?.length) return true;
    const kind = kindOf(d.title, of(id)) || (other ? null : kindOf(hint, of(id)));
    if (kind) kinds.add(`${outer(id, interests)}/${kind}`);
    return kind || own;
  });
  return [{ ...d, areas: [...new Set(kept.map((id) => outer(id, interests)))], kinds: [...kinds], ...(ids.length && !kept.length ? { stray: true } : {}) }];
}
const worthy = (r, c) => counts(r.store, c) && goodBrand(r.title, c.brands, true).ok;
// What an interest searches for. No search is spent on a brand you never want to see.
const phrases = (a, c) => a.finds.filter((f) => !goodBrand(f, c.brands).avoided);
const itemImage = (i) => i?.offers?.find((o) => o.image)?.image || null;
const TRIP_DAYS = 3;
const routeHours = (r, now) => (Date.parse(r.out) - now < 75 * DAY ? 22 : 46);
const id8 = () => crypto.randomUUID().slice(0, 8);
const comma = (parts) => parts.filter(Boolean).join(', ');
const dollars = (n) => '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export class Shelf {
  constructor(ctx, env) { this.s = ctx.storage; this.env = env; this.busy = false; }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      const raw = request.method === 'POST' ? await request.text() : '';
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { throw new Problem(400, 'That didn’t arrive in one piece. Try again.'); }
      const out = await this.route(request.method, url.pathname, body ?? {}, url.searchParams);
      return out instanceof Response ? out : Response.json(out);
    } catch (e) {
      const mine = e instanceof Problem;
      return Response.json({ error: mine ? e.message : 'The helper had a problem. Try again.' }, { status: mine ? e.status : 500 });
    }
  }

  async route(method, path, body, query) {
    const [, head, id, act] = path.split('/');
    if (method === 'GET' && head === 'picture' && act) return picture(await this.pictureOf(id, decodeURIComponent(act)));
    const at = `${method} /${head}${id ? '/:id' : ''}${act ? `/${act}` : ''}`;
    switch (at) {
      case 'POST /guess': return { ok: await this.guess(query.get('who')) };
      case 'POST /tick': await this.tick(); return { ok: true };
      case 'GET /ping': return { ok: true, ready: { search: !!this.env.SERPAPI_KEY } };
      case 'GET /state': return this.state();
      case 'POST /config': { const old = await this.config(); const next = cleanConfig(body, old); await this.s.put('config', next); if (next.flights.from !== old.flights.from) await this.forgetTrips(); return this.state(); }
      case 'POST /page': {
        const amz = amazonLink(body.url);
        if (amz) return { title: amz.name || null, price: null, store: 'Amazon', known: true, link: body.url, warning: amz.name ? 'Amazon doesn’t let its pages be read, so Haggle will find this by name, at Amazon and other stores.' : 'That Amazon link doesn’t say what it is. Type the name, and Haggle will find it at Amazon and other stores.' };
        const got = await page(body.url); return { ...got, image: undefined, known: trust(got.store, (await this.config()).stores?.trusted) === 'ok' }; }
      case 'POST /brands': return this.setBrands(body);
      case 'POST /stores': return this.setStores(body);
      case 'POST /find': return this.find(body);
      case 'POST /items': return this.saveItem(null, body);
      case 'POST /items/:id': return this.saveItem(id, body);
      case 'POST /items/:id/check': await this.checkNow(id); return this.state();
      case 'POST /items/:id/not': return this.notThis(id, body);
      case 'DELETE /items/:id': await this.drop('item', id); return this.state();
      case 'POST /routes': return this.saveRoute(null, body);
      case 'POST /routes/:id': return this.saveRoute(id, body);
      case 'POST /routes/:id/check': await this.manual(() => this.checkRoute(id)); return this.state();
      case 'DELETE /routes/:id': await this.drop('route', id); return this.state();
      case 'POST /trips': await this.manual(async () => this.checkTrips(text(body.length, 10) in LENGTHS ? body.length : (await this.config()).flights.lengths[0])); return this.state();
      case 'POST /watch': return this.addStore(body);
      case 'DELETE /watch/:id': { const c = await this.config(); await this.s.put('config', cleanConfig({ watch: (c.watch || []).filter((w) => w.host !== decodeURIComponent(id)) }, c)); await this.s.delete(`shop:${decodeURIComponent(id)}`); return this.state(); }
      case 'POST /areas/:id': await this.manual(() => this.checkArea(id, false, text(body.find, 60))); return this.state();
      case 'POST /start': await this.firstRound(); return this.state();
      case 'POST /feeds': await this.readFeeds(); await this.newShops(); return this.state();
      case 'POST /hide': await this.s.put('hidden', [text(body.id, 300), ...((await this.s.get('hidden')) || [])].slice(0, 400)); return this.state();
      case 'POST /act': return this.act(body);
      case 'POST /taste': { const t = await this.taste(); delete t.words[text(body.forget, 40)]; await this.s.put('taste', t); return this.state(); }
      case 'DELETE /taste': await this.s.delete('taste'); return this.state();
      case 'POST /seen': { const list = (await this.s.get('alerts')) || []; await this.s.put('alerts', list.map((a) => ({ ...a, seen: true }))); return this.state(); }
      case 'GET /push': return { key: (await this.keys()).pub };
      case 'POST /push': return this.subscribe(body);
      case 'DELETE /push': await this.s.delete('subs'); return { ok: true };
      case 'GET /data': return this.dump();
      case 'POST /data': return this.load(body);
      case 'DELETE /data': await this.s.deleteAll(); return { ok: true };
      default: throw new Problem(404, 'Not found.');
    }
  }

  // Where a picture lives, looked up from what's already saved. The app only ever sends an id.
  async pictureOf(kind, id) {
    let link = null;
    if (kind === 'deal') {
      link = ((await this.s.get('posts')) || []).find((p) => p.id === id)?.image;
      for (const shop of link ? [] : await this.all('shop')) link ||= shop.finds.find((f) => f.id === id)?.image;
      for (const a of link ? [] : (await this.config()).interests) link ||= (await this.s.get(`area:${a.id}`))?.finds.find((f) => f.id === id)?.image;
    } else if (kind === 'find') link = (await this.s.get('find'))?.rows.find((r) => r.id === id)?.image;
    else if (kind === 'item') link = itemImage(await this.s.get(`item:${id}`));
    else if (kind === 'trip') { const [length, code] = id.split(':'); link = (await this.s.get(`trips:${length}`))?.rows.find((t) => t.code === code)?.image; }
    if (!link) throw new Problem(404, 'No picture for this one.');
    return link;
  }

  // ---- Small storage helpers ----
  async config() { return (await this.s.get('config')) || START; }
  async all(prefix) { return [...(await this.s.list({ prefix: prefix + ':' })).values()]; }
  day(zone, at = Date.now()) { return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at); }
  async guess(who) {
    const key = `guess:${who}`;
    const hour = Math.floor(Date.now() / HOUR);
    const row = await this.s.get(key);
    const count = row?.hour === hour ? row.count : 0;
    if (count < 20) await this.s.put(key, { hour, count: count + 1 });
    return count < 20;
  }
  async drop(kind, id) { await this.s.delete(`${kind}:${id}`); await this.s.delete(`hist:${id}`); }
  async forgetTrips() { for (const k of (await this.s.list({ prefix: 'trips:' })).keys()) await this.s.delete(k); await this.s.delete('triptold'); }

  // ---- Searches: counted, paced, with some kept back for when you tap Check now ----
  async budget() {
    const { zone } = await this.config();
    const today = this.day(zone);
    const saved = (await this.s.get('budget')) || {};
    const month = today.slice(0, 7);
    const b = { limit: saved.limit || 250, left: saved.left ?? saved.limit ?? 250, exact: saved.exact || 0, month, day: today, used: saved.day === today ? saved.used : 0 };
    // Until SerpApi confirms the real number, start each month fresh.
    if (saved.month && saved.month !== month && !(Date.now() - b.exact < 2 * DAY)) b.left = b.limit;
    b.renews = saved.renews || null;
    // Spend what's really left evenly until it renews, keeping some for when you tap Check now. Early on that's about
    // seven a day. If fewer were needed for a while, the rest gets used instead of expiring.
    const days = b.renews ? Math.ceil((Date.parse(`${b.renews}T12:00:00Z`) - Date.now()) / DAY) : 0;
    const spare = Math.min(25, b.limit * 0.1);
    b.perDay = days > 0 ? Math.max(1, Math.min(Math.ceil(b.limit / 10), Math.floor((b.left + b.used - spare) / days))) : Math.max(1, Math.floor((b.limit * 0.88) / 31));
    return b;
  }
  async spend(auto) { const b = await this.budget(); await this.s.put('budget', { ...b, left: Math.max(0, b.left - 1), used: b.used + (auto ? 1 : 0) }); }
  async refreshBudget() {
    if (!this.env.SERPAPI_KEY) return;
    const b = await this.budget();
    if (Date.now() - b.exact < 20 * HOUR) return;
    const real = await account(this.env);
    if (real) await this.s.put('budget', { ...(await this.budget()), ...real, exact: Date.now() });
  }
  async manual(work) {
    if (!this.env.SERPAPI_KEY) throw new Problem(503, 'Add the SERPAPI_KEY secret in Cloudflare to search stores and flights.');
    if ((await this.budget()).left <= 0) throw new Problem(429, 'This month’s free searches are used up. Store links are still checked every day.');
    // You're looking at the app, so what this finds is listed there without a notification too.
    this.byHand = true;
    try { await work(); } finally { this.byHand = false; }
  }
  async checkNow(id) {
    const item = await this.s.get(`item:${id}`);
    if (!item) throw new Problem(404, 'That item is gone.');
    if (item.url && !amazonLink(item.url)) await this.readStore(id);
    // A linked item still works with no search key.
    if (item.wide && (this.env.SERPAPI_KEY || !item.url)) await this.manual(() => this.checkItem(id));
  }

  // ---- Items ----
  async saveItem(id, body) {
    const old = id ? await this.s.get(`item:${id}`) : null;
    if (id && !old) throw new Problem(404, 'That item is gone.');
    if (!id && (await this.all('item')).length >= LIMITS.items) throw new Problem(400, `You can track up to ${LIMITS.items} items.`);
    const name = text(body.name ?? old?.name, 140);
    if (name.length < 3) throw new Problem(400, 'Give the item a name to search for.');
    const url = body.url === undefined ? old?.url || null : body.url ? publicPage(body.url).href : null;
    const renamed = old && old.name !== name;
    const item = {
      id: id || id8(), added: Date.now(), offers: [], unsure: [], similar: [], not: [], price: null, ...(old || {}),
      name, url, like: text(body.like ?? old?.like ?? rivalWords(name), 80), area: text(body.area ?? old?.area ?? (old ? '' : areasFor(name, (await this.config()).interests)[0]), 40) || null,
      target: body.target === undefined ? old?.target ?? null : price(body.target), used: !!(body.used ?? old?.used), quiet: !!(body.quiet ?? old?.quiet),
      // Off means: watch only the store you linked.
      wide: url && !amazonLink(url) ? !!(body.wide ?? old?.wide ?? true) : true,
    };
    if (renamed || (old && (old.url !== url || old.wide !== item.wide || old.used !== item.used))) { item.offers = []; item.unsure = []; item.similar = []; item.price = null; item.searched = 0; item.sides = {}; item.paged = 0; item.told = null; }
    if (renamed) await this.s.delete(`hist:${item.id}`);
    if (old && old.target !== item.target) item.told = null;
    if (old && old.like !== item.like) { item.liked = 0; item.similar = []; }
    await this.s.put(`item:${item.id}`, item);
    if (!old) await this.learn(item.name, item.area ? [item.area] : [], ACTS.track);
    // Picked from a search that just ran, so its results are used instead of searching again.
    const found = !old && body.from ? await this.s.get('find') : null;
    if (found && found.q === text(body.from, 140).toLowerCase() && Date.now() - found.at < DAY) await this.checkItem(item.id, false, found.rows);
    return { id: item.id, ...(await this.state()) };
  }

  // You say what you want, and this finds it. If the words clearly mean one product it's tracked at once.
  // If they could mean several, you get the choices. Either way that's one search.
  async find(body) {
    let q = text(body.q, 140).replace(/^(?:please\s+)?(?:(?:can you\s+)?(?:track|watch|find|follow|look for|get me)|i(?:'|’)?m looking for|i want(?: to (?:track|buy|get))?)\s+(?:me\s+)?/i, '').replace(/^(?:an?|the|some)\s+/i, '').replace(/[.!?]+$/, '');
    const cap = /[,\s]+(?:(?:for|at)\s+)?(?:under|below|less than|at most|max|up to)\s+\$?\s?(\d[\d,]*(?:\.\d+)?)(?:\s*(?:dollars|bucks))?$/i.exec(q);
    if (cap) q = q.slice(0, cap.index);
    const target = cap ? price(cap[1].replace(/,/g, '')) : null;
    if (q.length < 3 || !tokens(q).length) throw new Problem(400, 'Say what it is, like AirPods Pro 3.');
    const already = (await this.all('item')).find((i) => tokens(i.name).join(' ') === tokens(q).join(' '));
    if (already) return { id: already.id, already: true, ...(await this.state()) };
    const key = q.toLowerCase();
    let found = await this.s.get('find');
    if (!found || found.q !== key || Date.now() - found.at > DAY) {
      await this.manual(async () => { found = { q: key, at: Date.now(), rows: (await this.search(q, false)).slice(0, 60) }; });
      await this.s.put('find', found);
    }
    const c = await this.config();
    const rows = found.rows.filter((r) => counts(r.store, c) && (isUsed(q) || (!r.used && !isUsed(r.title))));
    const same = believable(rows.filter((r) => compare(q, r.title) === 'same'));
    // One product: everyone agrees on the maker, and the prices are in the same range.
    const maker = (t) => (brandOf(t, { extra: c.brands?.liked, listing: true }) || '').toLowerCase().replace(/^(?:apple.*|airpods|iphone|ipad|macbook)$/, 'apple');
    const makers = same.map((r) => maker(r.title));
    const top = [...new Set(makers)].filter(Boolean).sort((a, b) => makers.filter((m) => m === b).length - makers.filter((m) => m === a).length)[0];
    const prices = same.map((r) => r.price);
    const model = tokens(q).length >= 2;
    if (model && top && makers.filter((m) => m === top).length >= same.length * 0.7 && Math.max(...prices) <= Math.min(...prices) * 2) {
      // Your words, spelled the way the stores spell them.
      const spelled = new Map(same.flatMap((r) => r.title.split(/[\s,()]+/)).filter((w) => w !== w.toUpperCase() || /\d/.test(w) || w.length < 4).map((w) => [w.toLowerCase(), w]));
      const name = q.split(' ').map((w) => spelled.get(w.toLowerCase()) || w).join(' ');
      return this.saveItem(null, { name: name[0].toUpperCase() + name.slice(1), target, from: key });
    }
    const seen = new Set();
    const choices = [];
    for (const r of [...same, ...rows.filter((x) => !same.includes(x) && compare(q, x.title))].map((x, i) => [x, (compare(q, x.title) === 'same' ? 0 : 1) + (goodBrand(x.title, c.brands, true).ok ? 0 : 2), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([x]) => x)) {
      const name = shortName(r.title);
      const mark = tokens(name).join(' ');
      if (seen.has(mark)) continue;
      seen.add(mark);
      choices.push({ id: r.id, name, price: r.price, store: r.store, rating: r.rating, reviews: r.reviews, pic: !!r.image });
      if (choices.length >= 10) break;
    }
    return { q, from: key, target, choices };
  }

  // Moves a wrong match out, and keeps it out.
  async notThis(id, body) {
    const item = await this.s.get(`item:${id}`);
    if (!item) throw new Problem(404, 'That item is gone.');
    const gone = text(body.title, 200);
    item.not = [...new Set([gone, ...(item.not || [])])].slice(0, 60);
    item.offers = item.offers.filter((o) => o.title !== gone);
    item.unsure = (item.unsure || []).filter((o) => o.title !== gone);
    item.similar = item.similar.filter((o) => o.title !== gone);
    await this.s.put(`item:${id}`, item);
    await this.settle(item, false);
    return this.state();
  }

  // Your say on brands: like one to have it count, avoid one to never see it again.
  async setBrands(body) {
    const c = await this.config();
    const b = c.brands || START.brands;
    const names = [body.like, body.avoid, body.forget].filter(Boolean).map((n) => text(n, 60));
    const clear = (list) => list.filter((x) => !names.some((n) => sameBrand(n, x)));
    const next = { strict: body.strict ?? b.strict, liked: clear(b.liked), avoided: clear(b.avoided) };
    if (body.like) next.liked.unshift(text(body.like, 60));
    if (body.avoid) next.avoided.unshift(text(body.avoid, 60));
    await this.s.put('config', cleanConfig({ brands: next }, c));
    return this.state();
  }

  // Trust or drop a store, or turn the whole rule off. Every item is re-priced at once.
  async setStores(body) {
    const c = await this.config();
    const s = c.stores || START.stores;
    const drop = plainName(body.forget);
    const trusted = [...(body.trust ? [text(body.trust, 60)] : []), ...s.trusted.filter((t) => plainName(t) !== drop && plainName(t) !== plainName(body.trust))];
    await this.s.put('config', cleanConfig({ stores: { strict: body.strict ?? s.strict, trusted } }, c));
    for (const item of await this.all('item')) await this.settle(item, false);
    return this.state();
  }

  // Works out the best price from what's fresh, records it, and decides whether to tell you.
  async settle(item, fresh = true) {
    const now = Date.now();
    const c = await this.config();
    const { zone } = c;
    const today = this.day(zone, now);
    // Stores that don't count are set aside, never priced. The one you linked yourself always counts.
    const pool = [...item.offers, ...(item.unsure || [])].filter((o) => now - o.at < OFFER_LIFE);
    item.unsure = pool.filter((o) => !o.own && !counts(o.store, c)).sort((a, b) => a.price - b.price).slice(0, 8);
    item.offers = believable(pool.filter((o) => o.own || counts(o.store, c))).sort((a, b) => a.price - b.price).slice(0, 12);
    const best = item.offers.find((o) => !o.out) || null;
    item.price = best?.price ?? null;
    let history = (await this.s.get(`hist:${item.id}`)) || [];
    if (best && fresh) {
      history = note(history, today, item.price);
      await this.s.put(`hist:${item.id}`, history);
      // Only a price really seen on this check is worth telling you about.
      if (now - best.at < HOUR) await this.consider(item, judge(history, item.price, item.target, today), best);
    }
    // A check can take a while. If you deleted or renamed the item meanwhile, your change wins.
    const current = await this.s.get(`item:${item.id}`);
    if (!current || ['name', 'url', 'wide', 'used'].some((k) => current[k] !== item[k])) return;
    await this.s.put(`item:${item.id}`, { ...item, target: current.target, area: current.area, quiet: current.quiet, like: current.like, not: current.not });
  }

  async consider(item, verdict, best) {
    if (!verdict.good) { if (item.told && item.price > item.told.price * 1.05) item.told = null; return; }
    if (item.told && item.price >= item.told.price * 0.97) return;
    item.told = { price: item.price, at: Date.now() };
    const { alerts } = await this.config();
    await this.tell({ kind: 'item', ref: item.id, title: `${item.name}: ${dollars(item.price)}`, text: `${verdict.text} at ${best.store}`, link: best.link }, alerts.items && !item.quiet);
  }

  async readStore(id) {
    const item = await this.s.get(`item:${id}`);
    if (!item?.url) return;
    item.paged = Date.now();
    try {
      const got = await page(item.url);
      item.pageNote = got.price ? (got.out ? 'Out of stock' : null) : 'No price could be read from this page.';
      item.offers = item.offers.filter((o) => !o.own);
      if (got.price) item.offers.push({ title: got.title || item.name, price: got.price, store: got.store, link: item.url, image: got.image, own: true, out: got.out, at: Date.now() });
    } catch (e) { item.pageNote = e instanceof Problem ? e.message : 'The page couldn’t be read.'; }
    await this.settle(item);
  }

  async checkItem(id, auto, ready) {
    const item = await this.s.get(`item:${id}`);
    if (!item) throw new Problem(404, 'That item is gone.');
    const side = ready ? 'stores' : this.nextSide(item);
    const sides = item.sides || {};
    let rows = ready;
    try { rows ||= await this.search(item.name, auto, side); } catch (e) {
      // The other one gets the next turn, so trouble at one never holds up both.
      if (e.status !== 429) await this.s.put(`item:${id}`, { ...item, sides: { ...sides, [side]: { ...sides[side], at: Date.now() } } });
      throw e;
    }
    const now = Date.now();
    item.searched = now;
    const linked = amazonLink(item.url)?.asin;
    const not = new Set(item.not || []);
    const like = [];
    const same = [];
    for (const r of rows) {
      if (not.has(r.title) || (r.used && !item.used)) continue;
      const kind = linked && r.asin === linked ? 'same' : compare(item.name, r.title, { used: item.used });
      if (kind === 'same') same.push({ title: r.title, price: r.price, store: r.store, link: r.link, image: r.image, at: now, ...(side === 'amazon' ? { side } : {}) });
      else if (kind === 'similar') like.push(r);
    }
    // What the other one found last time still stands until its next turn.
    item.sides = { ...sides, [side]: { at: now, miss: same.length ? 0 : (sides[side]?.miss || 0) + 1 } };
    item.offers = [...item.offers.filter((o) => o.own || sideOf(o) !== side), ...(item.wide ? same : [])];
    if (side === 'stores') item.unsure = [];
    item.missed = !item.offers.length;
    await this.rivals(item, like, now);
    await this.settle(item);
  }

  // Whose turn it is. One that never has the item is asked less, and one with the best price a little more.
  nextSide(item) {
    const best = item.offers.find((o) => !o.out && !o.own);
    const wait = (side) => { const s = item.sides?.[side] || (side === 'stores' && item.searched ? { at: item.searched } : {}); return s.at ? (Date.now() - s.at) / ((s.miss >= 2 ? 4 : 1) * (best && sideOf(best) === side ? 1 : 1.25)) : Infinity; };
    return wait('amazon') > wait('stores') ? 'amazon' : 'stores';
  }

  // Similar things worth a look: rated well, sensible in price, cheapest first.
  async rivals(item, rows, now) {
    const c = await this.config();
    const own = item.offers.find((o) => !o.out)?.price ?? item.price;
    const list = new Map((item.similar || []).filter((o) => now - o.at < 21 * DAY).map((o) => [o.title, o]));
    for (const r of rows) if (worthy(r, c)) list.set(r.title, { title: r.title, price: r.price, store: r.store, link: r.link, rating: r.rating, reviews: r.reviews, at: now });
    const good = (o) => (o.rating >= 4 && o.reviews >= 20 ? 0 : 1);
    item.similar = [...list.values()].filter((o) => !(item.not || []).includes(o.title) && (!own || (o.price >= own * 0.3 && o.price <= own * 1.15))).sort((a, b) => good(a) - good(b) || a.price - b.price).slice(0, 10);
  }

  async checkRivals(id, auto) {
    const item = await this.s.get(`item:${id}`);
    if (!item?.like) return;
    const rows = (await this.search(item.like, auto)).filter((r) => !r.used && !isUsed(r.title) && compare(item.name, r.title) !== 'same' && compare(item.like, r.title));
    item.liked = Date.now();
    await this.rivals(item, rows, item.liked);
    await this.settle(item, false);
  }

  async search(q, auto, side = 'stores') { await this.spend(auto); return SIDES[side](this.env, q); }

  // ---- Interest areas: going rates, and real drops in them ----
  async checkArea(id, auto, again) {
    const c = await this.config();
    const mine = c.interests.find((a) => a.id === id);
    const area = mine && { ...mine, finds: phrases(mine, c) };
    if (!area?.finds.length) return;
    const { zone } = c;
    const guide = (await this.s.get(`area:${id}`)) || { at: 0, turn: 0, rates: {}, finds: [] };
    // again repeats one phrase, to fill in what an earlier search didn't save. It doesn't use up a turn.
    const q = area.finds.includes(again) ? again : area.finds[guide.turn % area.finds.length];
    // Amazon takes every other turn, and each phrase gets both in time. One Amazon has nothing for is left to the stores.
    const n = area.finds.length;
    const side = !again && !area.used && !guide.bare?.includes(q) && (guide.turn + (n % 2 ? 0 : Math.floor(guide.turn / n))) % 2 ? 'amazon' : 'stores';
    guide.turn += q === again ? 0 : 1;
    guide.at = Date.now();
    await this.s.put(`area:${id}`, guide);
    let found;
    try { found = await this.search(q, auto, side); } catch (e) {
      // Nothing was found out, so this one keeps its place in line.
      await this.s.put(`area:${id}`, { ...guide, at: again ? guide.at : 0, turn: guide.turn - (again ? 0 : 1) });
      throw e;
    }
    const rows = found.filter((r) => (area.used || (!r.used && !isUsed(r.title))) && !(area.max && r.price > area.max) && worthy(r, c) && compare(q, r.title, { used: !!area.used }) && !skipped(r.title, area));
    if (side === 'amazon' && !rows.length) guide.bare = [...new Set([q, ...(guide.bare || [])])].slice(0, 12);
    const seen = (await this.s.get(`seen:${id}`)) || {};
    const now = Date.now();
    const finds = guide.finds.filter((f) => now - f.at < 9 * DAY && !rows.some((r) => r.id === f.id));
    for (const r of rows) {
      const before = seen[r.id]?.[0];
      // Either this app saw it cost more, or the store claims it did. The app shows which.
      const fell = before && r.price <= before * 0.9;
      if (fell || (r.was && r.price <= r.was * 0.8)) finds.push({ id: r.id, title: r.title, price: r.price, was: fell ? before : r.was, proof: fell ? 'seen' : 'store', store: r.store, link: r.link, image: r.image, at: now, find: q });
      seen[r.id] = [Math.max(before && now - seen[r.id][1] < 60 * DAY ? before : 0, r.price), now];
    }
    guide.finds = finds.sort((a, b) => b.at - a.at).slice(0, 30);
    if (!again) guide.dry = finds.some((f) => f.at === now) ? 0 : (guide.dry || 0) + 1;
    const mid = rows.length >= 3 ? median(rows.map((r) => r.price)) : null;
    // Well-reviewed ones that don't cost more than usual: a sensible place to start.
    guide.picks = { ...known(Object.entries(guide.picks || {}).filter(([f]) => area.finds.includes(f))), ...(mid ? { [q]: { at: now, rows: believable(rows).filter((r) => r.rating >= 4.3 && r.reviews >= 50 && r.price <= mid * 1.1).sort((a, b) => b.rating * Math.log10(b.reviews) - a.rating * Math.log10(a.reviews)).slice(0, 4).map(({ title, price: p, store, link, rating, reviews }) => ({ title, price: p, store, link, rating, reviews })) } } : {}) };
    // The usual price is followed at the same place each time, so it doesn't jump about.
    if (mid && (side === 'stores' || !guide.rates[q]?.length)) guide.rates = known(area.finds.map((f) => [f, f === q ? note(guide.rates[f] || [], this.day(zone), mid, 40) : guide.rates[f] || []]));
    await this.s.put(`area:${id}`, guide);
    await this.s.put(`seen:${id}`, known(Object.entries(seen).sort((a, b) => b[1][1] - a[1][1]).slice(0, 400)));
  }

  // ---- Flights ----
  async saveRoute(id, body) {
    const old = id ? await this.s.get(`route:${id}`) : null;
    if (id && !old) throw new Problem(404, 'That flight is gone.');
    if (!id && (await this.all('route')).length >= LIMITS.routes) throw new Problem(400, `You can follow up to ${LIMITS.routes} flights.`);
    const { zone } = await this.config();
    const r = { id: id || id8(), added: Date.now(), price: null, ...(old || {}), from: airports(body.from ?? old?.from), to: airport(body.to ?? old?.to), out: date(body.out ?? old?.out), back: body.back === undefined ? old?.back ?? null : date(body.back), name: text(body.name ?? old?.name, 60), nonstop: !!(body.nonstop ?? old?.nonstop), target: body.target === undefined ? old?.target ?? null : price(body.target), quiet: !!(body.quiet ?? old?.quiet) };
    if (!r.from || !r.to || r.from.split(',').includes(r.to)) throw new Problem(400, 'Use two different 3-letter airport codes, like LAX and HNL.');
    if (!r.out || r.out <= this.day(zone)) throw new Problem(400, 'Pick a departure date in the future.');
    if (r.back && r.back < r.out) throw new Problem(400, 'The return has to be after you leave.');
    if (old && ['from', 'to', 'out', 'back', 'nonstop'].some((k) => old[k] !== r[k])) { Object.assign(r, { price: null, searched: 0, told: null, level: null, range: null }); await this.s.delete(`hist:${r.id}`); }
    if (old && old.target !== r.target) r.told = null;
    await this.s.put(`route:${r.id}`, r);
    return { id: r.id, ...(await this.state()) };
  }

  // Google's own view of the fare counts from day one. After that, so does what this app has seen.
  fareVerdict(r, history, today) {
    const mine = judge(history, r.price, r.target, today);
    if (!r.price || mine.why === 'target') return mine;
    const usual = r.range ? `Usually ${dollars(r.range[0])} to ${dollars(r.range[1])}` : null;
    if (r.level === 'low') return { ...mine, good: true, why: 'low', text: usual ? `Low. ${usual}` : 'Low for this trip' };
    if (r.level) return { ...mine, good: false, text: r.level === 'high' ? `High. ${usual || ''}`.trim() : usual || 'About the usual price' };
    return mine;
  }

  async checkRoute(id, auto) {
    const r = await this.s.get(`route:${id}`);
    if (!r) throw new Problem(404, 'That flight is gone.');
    await this.spend(auto);
    const got = await flights(this.env, r);
    const { zone, alerts } = await this.config();
    const today = this.day(zone);
    const current = await this.s.get(`route:${id}`);
    if (!current) return;
    Object.assign(current, { searched: Date.now(), none: !got, ...(got ? { price: got.price, leaves: got.leaves, airline: got.airline, stops: got.stops, minutes: got.minutes, level: got.level, range: got.range, link: got.link } : { price: null }) });
    if (got) {
      let history = (await this.s.get(`hist:${id}`)) || [];
      const have = new Set(history.map(([d]) => d));
      for (const [d, p] of got.history) if (!have.has(d) && d < today) history.push([d, p]);
      history = note(history, today, got.price);
      await this.s.put(`hist:${id}`, history);
      const v = this.fareVerdict(current, history, today);
      if (!v.good) { if (current.told && current.price > current.told.price * 1.05) current.told = null; }
      else if (!current.told || current.price < current.told.price * 0.97) {
        current.told = { price: current.price, at: Date.now() };
        await this.tell({ kind: 'route', ref: id, title: `${current.leaves || current.from.split(',')[0]} to ${current.name || current.to}: ${dollars(current.price)}`, text: v.text, link: current.link }, alerts.flights && !current.quiet);
      }
    }
    await this.s.put(`route:${id}`, current);
  }

  async checkTrips(length, auto) {
    const { flights: f, zone, alerts } = await this.config();
    if (!f.from) throw new Problem(400, 'Set your home airport first.');
    await this.spend(auto);
    const rows = await explore(this.env, { ...f, length });
    if ((await this.config()).flights.from !== f.from) return;
    const today = this.day(zone);
    const now = Date.now();
    const told = (await this.s.get('triptold')) || {};
    const news = [];
    const list = [];
    for (const t of rows) {
      const key = `fare:${f.from}:${length}:${t.code}`;
      const history = note((await this.s.get(key)) || [], today, t.price, 60);
      await this.s.put(key, history);
      const cap = t.country === 'United States' ? f.underHome : f.underAbroad;
      const verdict = judge(history, t.price, cap, today);
      if (verdict.why === 'target') verdict.text = `Under your ${dollars(cap)}`;
      list.push({ ...t, length, verdict });
      const mark = `${length}:${t.code}`;
      if (verdict.good && (!told[mark] || t.price < told[mark].price * 0.95 || now - told[mark].at > 21 * DAY)) { told[mark] = { price: t.price, at: now }; news.push({ ...t, verdict }); }
    }
    await this.s.put('triptold', told);
    await this.s.put(`trips:${length}`, { at: now, from: f.from, vibe: f.vibe, rows: list.sort((a, b) => a.price - b.price).slice(0, 80) });
    if (news.length) {
      news.sort((a, b) => a.price - b.price);
      await this.tell({ kind: 'trip', title: news.length === 1 ? `${news[0].name}: ${dollars(news[0].price)} round trip` : `${news.length} cheap trips from home`, text: news.length === 1 ? news[0].verdict.text : news.slice(0, 3).map((t) => `${t.name} ${dollars(t.price)}`).join(', '), link: news.length === 1 ? news[0].link : null }, alerts.flights);
    }
  }

  // ---- Deal posts ----
  async readFeeds() {
    const config = await this.config();
    const now = Date.now();
    const status = {};
    const fresh = [];
    const fare = fareFeed(config.flights.from);
    // Each category feed is read about every six hours.
    const topics = TOPIC_FEEDS.filter((f) => f.always || areasFor(f.about, config.interests).length);
    const before6 = (await this.s.get('feeds')) || {};
    const now6 = topics.filter((f) => !(now - (before6[f.id]?.at || 0) < 5 * HOUR));
    for (const f of topics) if (!now6.includes(f)) status[f.id] = before6[f.id];
    await Promise.all([...DEAL_FEEDS, ...now6, ...(config.flights.from ? [fare] : []), ...Object.values(EXTRA_FEEDS).filter((x) => config.interests.some((a) => a.extra === x.id))].map(async (f) => {
      try {
        const rows = await feed(f);
        rows.forEach((r) => fresh.push({ ...r, id: r.link, at: r.at || now, from: f.id, ...(f.sure ? { sure: [f.id] } : {}) }));
        status[f.id] = { name: f.name, at: now, ok: true, count: rows.length };
      } catch (e) { status[f.id] = { name: f.name, at: now, ok: false, note: e.message }; }
    }));
    const before = new Map(((await this.s.get('posts')) || []).map((p) => [p.id, p]));
    const added = [];
    // The same post can be in two feeds. The first one wins.
    for (const p of fresh) {
      const old = before.get(p.id);
      if (old && p.sure) old.sure = [...new Set([...(old.sure || []), ...p.sure])];
      if (old) for (const k of ['image', 'text', 'seller', 'price', 'ends', 'chosen', 'topics']) if (p[k] && k !== 'price') old[k] = p[k]; else if (k === 'price') old.price ??= p.price;
      if (!old) { before.set(p.id, p); added.push(p); } else if (/^(?:dn-new|dt-)/.test(old.from) && /^dn-(?:hot|pick)/.test(p.from)) old.from = p.from;
    }
    await this.s.put('posts', [...before.values()].filter((p) => now - p.at < 6 * DAY).sort((a, b) => b.at - a.at).slice(0, 520));
    await this.s.put('feeds', status);
    await this.s.put('feedsAt', now);
    await this.s.put('feedsV', 4);
    // Only single products are worth a notification.
    const found = added.filter((p) => p.from !== 'fd' && this.fair(p, config) && tidyPost(p, config.brands)?.sale === false && goodBrand(p.title, config.brands).ok && place({ title: p.title, price: p.price, areas: this.areasOf(p, config.interests) }, config.interests)[0]?.areas.length);
    // The best ones go first, and the alert remembers them, so each can be opened from it.
    const mine = oncePer(found.map((p) => this.brief(p, config)), new Set((await this.s.get('hidden')) || [])).sort((a, b) => (b.was ? 1 - b.price / b.was : 0) - (a.was ? 1 - a.price / a.was : 0) || b.at - a.at).slice(0, 20);
    const last = (await this.s.get('dealtold')) || 0;
    if (config.alerts.deals && mine.length && now - last > 20 * HOUR) {
      await this.s.put('dealtold', now);
      await this.tell({ kind: 'deal', title: mine.length === 1 ? 'A new deal in your interests' : `${mine.length} new deals in your interests`, text: comma([...mine.slice(0, 2).map((p) => `${p.title}${p.price > 0 ? ` ${dollars(p.price)}` : ''}`), mine.length > 2 ? `and ${mine.length - 2} more` : '']).slice(0, 180), deals: mine }, true);
    }
  }

  // One post as an alert keeps it: enough to show and open, even after the post is gone.
  brief(p, c) {
    const t = tidyPost(p, c.brands);
    return { ...t, id: p.id, price: p.price ?? null, link: p.link, at: p.at, source: sourceName(p.from), seller: p.seller || null, brand: goodBrand(p.title, c.brands).brand, plain: false, areas: place({ title: t.title, price: p.price, areas: this.areasOf(p, c.interests) }, c.interests)[0]?.areas || [] };
  }
  // The deals inside each alert, as they stand now. Alerts from before version 23 kept only text, so theirs are found by title.
  alertDeals(alerts, posts, hidden, c) {
    const now = new Map(posts.map((p) => [p.id, p]));
    return alerts.map((a) => {
      if (a.kind !== 'deal') return a;
      const named = a.deals ? [] : a.text.split(' / ').filter((t) => t.length > 12);
      const deals = a.deals || posts.filter((p) => p.from !== 'fd' && named.some((t) => p.title.startsWith(t)) && tidyPost(p, c.brands)).map((p) => this.brief(p, c));
      return { ...a, deals: deals.filter((d) => !hidden.has(d.id) && !goodBrand(d.title, c.brands).avoided).map((d) => ({ ...d, pic: !!now.get(d.id)?.image, about: now.get(d.id)?.text || null, gone: !now.has(d.id) })) };
    });
  }

  // Editors pick what goes in most of these feeds. Where members post, the seller has to be one that counts.
  fair(p, c) { return c.stores?.strict === false || (EXTRA_FEEDS[p.from]?.named ? !!p.seller && counts(p.seller, c) : !onMarket(`${p.title} ${p.seller || ''} ${p.text}`)); }
  areasOf(p, interests) { return [...new Set([...areasFor(p.title, interests), ...interests.filter((a) => a.extra && a.extra === p.from).map((a) => a.id), ...TOPIC_FEEDS.filter((f) => p.sure?.includes(f.id)).flatMap((f) => areasFor(f.about, interests)).filter((id) => !skipped(p.title, interests.find((a) => a.id === id)))])]; }

  // ---- Learning from what you tap ----
  // Opening a deal counts a little, going to the store more, tracking the most, and hiding counts against.
  // Old habits fade: a score halves every 45 days.
  async taste() { return (await this.s.get('taste')) || { words: {}, areas: {} }; }
  async learn(title, areas, weight) {
    if ((await this.config()).learn === false) return;
    const t = await this.taste();
    const now = Date.now();
    const add = (box, key) => { box[key] = [Math.max(-30, Math.min(60, faded(box[key], now) + weight)), now]; };
    for (const w of telling(title)) add(t.words, w);
    for (const a of areas) add(t.areas, a);
    t.words = known(Object.entries(t.words).filter(([, v]) => Math.abs(faded(v, now)) >= 0.5).sort((a, b) => Math.abs(faded(b[1], now)) - Math.abs(faded(a[1], now))).slice(0, 300));
    await this.s.put('taste', t);
  }
  async act(body) {
    const { interests } = await this.config();
    const weight = ACTS[body.what];
    if (!weight || !Object.hasOwn(ACTS, body.what)) throw new Problem(400, 'Unknown action.');
    await this.learn(text(body.title, 220), words(body.areas || [], 6).filter((id) => interests.some((a) => a.id === id)), weight);
    return { ok: true };
  }
  // The best deals go first. What you care about and how new it is settle the rest, and no one interest takes over the list.
  rank(deals, taste, c, now) {
    const on = c.learn !== false;
    const word = (w) => (on ? faded(taste.words[w], now) : 0);
    const level = known(c.interests.map((a) => [a.id, a.level * 1.5 + (on ? gentle(faded(taste.areas[a.id], now)) * 0.6 : 0)]));
    const rows = deals.map((d) => {
      const marks = telling(d.title).map((w) => [w, word(w)]).filter(([, v]) => v).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      const liked = marks.filter(([, v]) => v >= 3);
      // Nothing you listed, but close to things you keep going back to.
      const like = !d.areas.length && !d.plain && !d.stray && (liked.length >= 2 || liked.some(([, v]) => v >= 8));
      const score = (d.areas.length ? Math.max(...d.areas.map((id) => level[id] ?? 0)) : -1) + marks.slice(0, 3).reduce((t, [, v]) => t + gentle(v) * 0.7, 0) + dealWorth(d) * 1.2 - (now - d.at) / HOUR / 30;
      return { d: { ...d, worth: Math.round(dealWorth(d) * 10) / 10, like, why: like ? liked.slice(0, 2).map(([w]) => w) : null }, score, area: d.areas[0] || '' };
    }).sort((a, b) => b.score - a.score);
    const out = [];
    while (rows.length) {
      const last = out.slice(-4).map((r) => r.area);
      let best = 0;
      let top = -Infinity;
      for (let i = 0; i < Math.min(rows.length, 40); i++) { const v = rows[i].score - last.filter((a) => a && a === rows[i].area).length * 1.2; if (v > top) { top = v; best = i; } }
      out.push(rows.splice(best, 1)[0]);
    }
    return out.map((r) => r.d);
  }
  // Interests share about a third of the searches. The ones you care about come round sooner.
  // How many days between searches for each interest. They get whatever items and flights leave over, and never less than
  // a third. One you like more comes round more often, and so does one whose last search turned something up.
  async pace() {
    const c = await this.config();
    const budget = await this.budget();
    const taste = await this.taste();
    const now = Date.now();
    const today = this.day(c.zone, now);
    let others = c.flights.from ? c.flights.lengths.length / TRIP_DAYS : 0;
    for (const i of await this.all('item')) others += (i.wide ? 24 / this.itemHours(i, (await this.s.get(`hist:${i.id}`)) || [], now) : 0) + (i.like ? 1 / 7 : 0);
    for (const r of await this.all('route')) if (r.out > today) others += 24 / routeHours(r, now);
    const room = Math.max(budget.perDay * 0.35, budget.perDay - others);
    const weights = new Map();
    for (const a of c.interests) {
      if (!phrases(a, c).length) continue;
      const guide = await this.s.get(`area:${a.id}`);
      const luck = guide?.dry === undefined ? 0 : guide.dry === 0 ? 0.35 : guide.dry >= 2 ? -0.5 : 0;
      weights.set(a.id, 2 ** Math.max(-1.5, Math.min(1.5, a.level + luck + (c.learn === false ? 0 : gentle(faded(taste.areas[a.id], now)) / 4))));
    }
    const total = [...weights.values()].reduce((t, w) => t + w, 0);
    return new Map([...weights].map(([id, w]) => [id, Math.max(1, total / room / w)]));
  }
  // Steady prices are checked less often, and ones that move or are close to your target more often.
  itemHours(i, history, now) {
    // If the store's own page can be read, that's free every day, so searches only have to look for a better store.
    if (i.offers.some((o) => o.own && !o.out && now - o.at < 2 * DAY)) return 96;
    const last = history.slice(-6).map(([, p]) => p);
    if (last.length < 4 || (i.target && i.price && i.price <= i.target * 1.12)) return 22;
    const swing = Math.max(...last) / Math.min(...last) - 1;
    return swing >= 0.03 ? 22 : last.length >= 6 ? 66 : 44;
  }

  // ---- Brand stores ----
  stores(c) { return [...BRAND_STORES.map((s) => ({ ...s, areas: areasFor(s.about, c.interests) })), ...(c.watch || []).map((w) => ({ ...w, many: true, own: true, areas: w.area && c.interests.some((a) => a.id === w.area) ? [w.area] : [] }))].filter((s) => s.own || s.areas.length); }
  async addStore(body) {
    const url = publicPage(/^https?:/i.test(body.link || '') ? body.link : `https://${text(body.link, 100)}`);
    const c = await this.config();
    if (this.stores(c).some((s) => s.host.replace(/^www\./, '') === url.hostname.replace(/^www\./, ''))) throw new Problem(400, 'That store is already being read.');
    await storeList(url.hostname).catch((e) => { throw new Problem(422, e.message === 'No answer' ? 'Couldn’t reach that store.' : 'That store doesn’t publish its product list, so it can’t be read for free. You can still track single items from it.'); });
    await this.s.put('config', cleanConfig({ watch: [...(c.watch || []), { host: url.hostname, name: text(body.name, 60) || url.hostname.replace(/^www\./, ''), area: body.area }] }, c));
    await this.readShop(this.stores(await this.config()).find((s) => s.host === url.hostname));
    return this.state();
  }
  // Stores never read before get their first look right away.
  async newShops() { const have = new Set((await this.all('shop')).map((s) => s.host)); for (const s of this.stores(await this.config()).filter((x) => !have.has(x.host)).slice(0, 8)) await this.readShop(s); }
  // Reads one page of a store's list and compares every price with the last time.
  async readShop(shop) {
    const key = `shop:${shop.host}`;
    const saved = (await this.s.get(key)) || { page: 1, seen: {}, finds: [] };
    const c = await this.config();
    const now = Date.now();
    let got;
    try { got = await storeList(shop.host, saved.page); } catch (e) { await this.s.put(key, { ...saved, host: shop.host, name: shop.name, at: now, page: 1, note: e.message }); return; }
    const skip = c.interests.filter((a) => shop.areas.includes(a.id));
    const finds = saved.finds.filter((f) => now - f.at < 4 * DAY && !got.rows.some((r) => r.id === f.id));
    for (const r of got.rows) {
      if (skip.length && skip.every((a) => skipped(r.title, a))) continue;
      // A brand's own store only sells its own things. One with many brands has each checked.
      const named = shop.many ? `${r.vendor} ${r.title}` : `${shop.name} ${r.title}`;
      const title = r.title.toLowerCase().includes((shop.many ? r.vendor : shop.name).toLowerCase()) ? r.title : named;
      const before = saved.seen[r.id]?.[0];
      const fell = before && r.price <= before * 0.92;
      saved.seen[r.id] = [Math.max(before && now - saved.seen[r.id][1] < 60 * DAY ? before : 0, r.price), now];
      if (!(fell || (r.was && r.price <= r.was * 0.85)) || (shop.many && !shop.own && !goodBrand(title, c.brands, true).ok)) continue;
      finds.push({ id: r.id, title, price: r.price, was: fell ? before : r.was, proof: fell ? 'seen' : 'store', store: shop.name, link: r.link, image: r.image, at: now });
    }
    const page = got.full && saved.page < 6 ? saved.page + 1 : 1;
    await this.s.put(key, { host: shop.host, name: shop.name, at: now, page, note: null, count: got.rows.length, finds: finds.sort((a, b) => dealWorth(b) - dealWorth(a)).slice(0, 14), seen: known(Object.entries(saved.seen).sort((a, b) => b[1][1] - a[1][1]).slice(0, 900)) });
  }

  // ---- Alerts ----
  async tell(alert, push) {
    const row = { id: id8(), at: Date.now(), seen: false, ...alert };
    // Posts last six days, so older alerts let go of theirs.
    const older = ((await this.s.get('alerts')) || []).map((a) => (a.deals?.length && row.at - a.at > 7 * DAY ? { ...a, deals: [] } : a));
    await this.s.put('alerts', [row, ...older].slice(0, 60));
    const { deals: _d, ...short } = row;
    if (push && !this.byHand) await this.s.put('queue', [...((await this.s.get('queue')) || []), short].slice(-20));
  }
  async keys() {
    let keys = await this.s.get('vapid');
    if (!keys) { keys = await makeKeys(); await this.s.put('vapid', keys); }
    return keys;
  }
  async subscribe(body) {
    const sub = { endpoint: String(body.endpoint || ''), keys: { p256dh: text(body.keys?.p256dh, 200), auth: text(body.keys?.auth, 60) } };
    if (!realEndpoint(sub.endpoint) || !sub.keys.p256dh || !sub.keys.auth) throw new Problem(400, 'This phone didn’t give a usable notification address.');
    const subs = ((await this.s.get('subs')) || []).filter((x) => x.endpoint !== sub.endpoint);
    await this.s.put('subs', [sub, ...subs].slice(0, 4));
    const out = await send(sub, { title: 'Alerts are on', body: 'You’ll hear about target prices, real drops and cheap fares.', url: './' }, await this.keys(), this.env.APP_URL);
    if (out !== 'sent') throw new Problem(502, 'The test notification didn’t go through. Try again in a minute.');
    return { ok: true };
  }
  // Holds everything between 10 pm and 8 am where you are.
  async flush(now = Date.now()) {
    const queue = (await this.s.get('queue')) || [];
    const subs = (await this.s.get('subs')) || [];
    if (!queue.length) return;
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: (await this.config()).zone, hour: 'numeric', hourCycle: 'h23' }).format(now));
    if (hour >= 22 || hour < 8) return;
    await this.s.delete('queue');
    if (!subs.length) return;
    const list = queue.length > 3 ? [{ title: `${queue.length} price alerts`, text: queue.slice(0, 3).map((a) => a.title).join('\n') }] : queue;
    const keys = await this.keys();
    const gone = new Set();
    for (const a of list) for (const sub of subs) {
      if (gone.has(sub.endpoint)) continue;
      const to = a.kind === 'item' || a.kind === 'route' ? `#${a.kind}=${a.ref}` : a.kind === 'trip' ? '#flights' : a.kind === 'deal' ? `#alert=${a.id}` : '#alerts';
      if (await send(sub, { title: a.title, body: a.text, url: './' + to }, keys, this.env.APP_URL) === 'gone') gone.add(sub.endpoint);
    }
    if (gone.size) await this.s.put('subs', ((await this.s.get('subs')) || []).filter((x) => !gone.has(x.endpoint)));
  }

  // ---- The first round ----
  // Runs once, when a new helper has nothing yet: each interest and trip length is searched one time, a few per call.
  // Once it's finished it never runs again, however often the app is opened. Everything after that is the schedule's job.
  async waiting() {
    if (!this.env.SERPAPI_KEY || (await this.s.get('started'))) return [];
    const c = await this.config();
    const list = [];
    if (c.flights.from) for (const l of c.flights.lengths) if (!(await this.s.get(`trips:${l}`))) list.push(() => this.checkTrips(l));
    for (const a of c.interests) if (phrases(a, c).length && !(await this.s.get(`area:${a.id}`))?.at) list.push(() => this.checkArea(a.id));
    return list;
  }
  async firstRound() {
    if (this.busy) return;
    this.busy = true;
    try {
      const used = (await this.s.get('firstUsed')) || 0;
      const list = used < 25 ? await this.waiting() : [];
      await this.manual(async () => {
        for (const go of list.slice(0, 3)) { await this.s.put('firstUsed', ((await this.s.get('firstUsed')) || 0) + 1); await go(); }
      });
      if (list.length <= 3) await this.s.put('started', Date.now());
    } finally { this.busy = false; }
  }

  // ---- The schedule ----
  // Every search that could run, with how long it has waited against how often it should.
  async jobs(now = Date.now()) {
    const c = await this.config();
    const today = this.day(c.zone, now);
    const jobs = [];
    const later = (await this.s.get('later')) || {};
    const add = (key, last, every, run) => { if (later[key] > now) return; const due = (now - (last || 0)) / every; if (due >= 1) jobs.push({ due: last ? due : 1000 + due / 1e6, key, run }); };
    for (const i of await this.all('item')) {
      // A new item's first Amazon check comes right after its first store check.
      if (i.wide) add(`i${i.id}`, i.searched && !i.sides?.amazon ? 0 : i.searched, this.itemHours(i, (await this.s.get(`hist:${i.id}`)) || [], now) * HOUR, () => this.checkItem(i.id, true));
      if (i.like) add(`l${i.id}`, i.liked, 7 * DAY, () => this.checkRivals(i.id, true));
    }
    for (const r of await this.all('route')) if (r.out > today) add(`r${r.id}`, r.searched, routeHours(r, now) * HOUR, () => this.checkRoute(r.id, true));
    if (c.flights.from) for (const l of c.flights.lengths) add(`t${l}`, (await this.s.get(`trips:${l}`))?.at, TRIP_DAYS * DAY, () => this.checkTrips(l, true));
    for (const [id, days] of await this.pace()) add(`a${id}`, (await this.s.get(`area:${id}`))?.at, days * DAY, () => this.checkArea(id, true));
    return jobs.sort((a, b) => b.due - a.due);
  }

  async tick(now = Date.now()) {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.readFeeds();
      // Reading a store's page is free, so each linked item is read once a day.
      const pages = (await this.all('item')).filter((i) => i.url && !amazonLink(i.url) && now - (i.paged || 0) > 20 * HOUR).sort((a, b) => (a.paged || 0) - (b.paged || 0)).slice(0, 5);
      for (const i of pages) await this.readStore(i.id);
      // Two brand stores each time, longest wait first. Also free.
      const c = await this.config();
      const ages = new Map((await this.all('shop')).map((s) => [s.host, s.at]));
      for (const shop of this.stores(c).sort((a, b) => (ages.get(a.host) || 0) - (ages.get(b.host) || 0)).slice(0, 2)) await this.readShop(shop);
      if (this.env.SERPAPI_KEY) {
        await this.refreshBudget();
        const b = await this.budget();
        const room = Math.min(b.perDay - b.used, b.left - 15, Math.max(2, Math.ceil(b.perDay / 6)), 12);
        for (const job of (await this.jobs(now)).slice(0, Math.max(0, room))) {
          try { await job.run(); await this.s.delete('trouble'); } catch (e) {
            await this.s.put('trouble', e instanceof Problem ? e.message : 'A check failed. It will be tried again.');
            // One that keeps failing steps aside for the others.
            const wait = Object.fromEntries(Object.entries((await this.s.get('later')) || {}).filter(([, until]) => until > now));
            await this.s.put('later', { ...wait, [job.key]: now + 8 * HOUR });
            if (e.status === 429) break;
          }
        }
      }
      await this.flush(now);
      await this.s.put('ticked', now);
    } finally { this.busy = false; }
  }

  // ---- What the app sees ----
  async state() {
    const c = await this.config();
    const today = this.day(c.zone);
    const hists = await this.s.list({ prefix: 'hist:' });
    const hidden = new Set((await this.s.get('hidden')) || []);
    const items = (await this.all('item')).map((i) => {
      const history = hists.get(`hist:${i.id}`) || [];
      const { told, not, ...rest } = i;
      return { unsure: [], ...rest, similar: rest.similar.filter((o) => worthy(o, c)).map((o) => ({ ...o, brand: goodBrand(o.title, c.brands, true).brand })), pic: !!itemImage(i), offers: rest.offers.map(({ image: _i, ...o }) => ({ ...o, known: trust(o.store, c.stores?.trusted) === 'ok' })), history: history.slice(-180), verdict: judge(history, i.price, i.target, today) };
    }).sort((a, b) => b.verdict.good - a.verdict.good || (b.verdict.off || 0) - (a.verdict.off || 0) || b.added - a.added);
    const routes = (await this.all('route')).map(({ told, ...r }) => { const history = hists.get(`hist:${r.id}`) || []; return { ...r, past: r.out <= today, history: history.slice(-180), verdict: this.fareVerdict(r, history, today) }; }).sort((a, b) => a.past - b.past || (a.out < b.out ? -1 : 1));
    const posts = ((await this.s.get('posts')) || []).filter((p) => !(p.ends && p.ends < Date.now()));
    const allPosts = posts.filter((p) => p.from !== 'fd');
    const fairPosts = allPosts.filter((p) => this.fair(p, c));
    const judged = new Map(fairPosts.map((p) => [p.id, goodBrand(p.title, c.brands)]));
    const tidied = fairPosts.filter((p) => !judged.get(p.id).avoided).flatMap((p) => { const t = tidyPost(p, c.brands); return t ? [{ ...p, was: undefined, ...t }] : []; });
    const deals = oncePer(tidied, hidden).map(({ text: about, topics: _o, sure, image, ends: _e, chosen, seller, from, was, ...p }) => ({ ...p, ...(was ? { was } : {}), source: sourceName(from), seller: seller || null, brand: judged.get(p.id).brand, plain: !judged.get(p.id).ok, about: about || null, pic: !!image, pick: from === 'dn-hot' || from === 'dn-pick' || !!chosen, badge: { 'dn-pick': 'DealNews editors’ pick', 'dn-hot': 'Popular on DealNews' }[from] || (chosen ? 'DealNews editors’ pick' : null), areas: this.areasOf({ ...p, from, sure }, c.interests) }));
    const shops = new Map((await this.all('shop')).map((x) => [x.host, x]));
    const stores = this.stores(c).map((x) => ({ host: x.host, name: x.name, own: !!x.own, at: shops.get(x.host)?.at || null, note: shops.get(x.host)?.note || null, areas: x.areas }));
    for (const x of this.stores(c)) for (const f of shops.get(x.host)?.finds || []) if (!hidden.has(f.id) && !goodBrand(f.title, c.brands, true).avoided) deals.push({ ...f, image: undefined, pic: !!f.image, about: null, brand: goodBrand(f.title, c.brands, true).brand, plain: false, sale: false, terms: null, source: x.name, seller: x.name, pick: false, areas: x.areas, hint: x.about, own: !!x.own });
    const rates = [];
    for (const a of c.interests) {
      const guide = await this.s.get(`area:${a.id}`);
      if (!guide) continue;
      for (const f of guide.finds) if (!hidden.has(f.id) && a.finds.includes(f.find) && worthy(f, c)) deals.push({ ...f, image: undefined, pic: !!f.image, about: null, brand: goodBrand(f.title, c.brands, true).brand, plain: false, sale: false, terms: null, source: f.store, find: f.find, seller: f.store, pick: false, areas: [a.id], hint: f.find });
      for (const f of phrases(a, c)) if (guide.rates[f]?.length) rates.push({ area: outer(a.id, c.interests), kind: kindOf(f, a) && `${outer(a.id, c.interests)}/${kindOf(f, a)}`, name: f, history: guide.rates[f], picks: (guide.picks?.[f]?.rows || []).filter((r) => worthy(r, c) && !(a.max && r.price > a.max)) });
    }
    const city = fareFeed(c.flights.from);
    const trips = {};
    const taste = await this.taste();
    const now = Date.now();
    const budget = await this.budget();
    const strong = Object.entries(taste.words).map(([w, v]) => [w, faded(v, now)]).sort((a, b) => b[1] - a[1]);
    for (const l of Object.keys(LENGTHS)) { const t = await this.s.get(`trips:${l}`); if (t && c.flights.lengths.includes(l)) trips[l] = { ...t, rows: t.rows.map(({ image, ...r }) => ({ ...r, pic: !!image })) }; }
    return {
      now: Date.now(), config: c, items, routes, trips, rates, deals: this.rank(deals.flatMap((d) => place(d, c.interests)), taste, c, now).slice(0, 320),
      taste: { more: strong.filter(([, v]) => v >= 3).slice(0, 12).map(([w]) => w), less: strong.filter(([, v]) => v <= -3).slice(-8).map(([w]) => w) },
      fares: posts.filter((p) => p.from === 'fd' && !hidden.has(p.id)).map(({ from, seller: _s, topics: _p, sure: _q, image, text: about, ends: _n, chosen: _c, ...p }) => ({ ...p, about: about || null, pic: !!image, local: !!city.local })),
      alerts: this.alertDeals((await this.s.get('alerts')) || [], posts, hidden, c), budget, stores, every: known([...(await this.pace())].map(([id, d]) => [id, Math.round(d * 10) / 10])), feeds: (await this.s.get('feedsV')) === 4 ? Object.values((await this.s.get('feeds')) || {}) : [],
      ready: { search: !!this.env.SERPAPI_KEY, push: ((await this.s.get('subs')) || []).length > 0 }, ticked: (await this.s.get('ticked')) || null, trouble: (await this.s.get('trouble')) || null, toStart: (await this.waiting()).length, dropped: allPosts.length - fairPosts.length, unbranded: deals.filter((d) => d.plain).length, enough: ENOUGH,
    };
  }

  // ---- Backup. Notification keys and addresses stay here. ----
  async dump() {
    const skip = /^(vapid|subs|queue|guess:|budget|feeds|posts|trouble|feedsV|feedsAt|later|ticked|started|firstUsed|find$)/;
    return { app: 'haggle', v: 1, at: Date.now(), data: [...(await this.s.list()).entries()].filter(([k]) => !skip.test(k)) };
  }
  async load(box) {
    if (box?.app !== 'haggle' || box.v !== 1 || !Array.isArray(box.data)) throw new Problem(400, 'That isn’t a Haggle backup file.');
    const ok = /^(config|alerts|hidden|taste|triptold|dealtold|item:[\w-]+|route:[\w-]+|hist:[\w-]+|area:[\w-]+|seen:[\w-]+|shop:[\w.-]+|trips:\w+|fare:[A-Z,]{3,19}:\w+:[A-Z]{3})$/;
    const rows = box.data.filter((r) => Array.isArray(r) && r.length === 2 && ok.test(r[0]) && r[1] !== null && r[1] !== undefined);
    if (!rows.some(([k]) => k === 'config' || k.startsWith('item:'))) throw new Problem(400, 'This backup is empty.');
    for (const [k, v] of rows) {
      if (k.startsWith('item:') && (!v.id || !v.name || !Array.isArray(v.offers) || (v.url && !webLink(v.url)))) throw new Problem(400, 'This backup is damaged.');
    }
    // A file with settings only leaves what you already track alone.
    if (rows.some(([k]) => k.startsWith('item:') || k.startsWith('route:'))) for (const prefix of ['item:', 'route:', 'hist:']) for (const k of (await this.s.list({ prefix })).keys()) await this.s.delete(k);
    for (const [k, v] of rows) await this.s.put(k, k === 'config' ? cleanConfig(v) : v);
    return this.state();
  }
}
