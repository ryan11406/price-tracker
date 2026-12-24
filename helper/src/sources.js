// Everywhere prices come from: SerpApi (Google Shopping, Google Flights, Travel Explore), store pages, and public deal feeds.
export class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const AGENT = 'PersonalPriceTracker/1.0 (https://github.com/ryan11406/price-tracker)';
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', hellip: '…' };
export const plainText = (text) => String(text ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all;
  const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
}).replace(/\s+/g, ' ').trim();
const money = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : null; };
// Pictures are only ever taken from ordinary https addresses.
export const imageLink = (v) => { try { return publicPage(plainText(v)).href; } catch { return null; } };
export const webLink = (v) => { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) ? u.href : null; } catch { return null; } };

// ---- SerpApi ----
async function serp(env, params) {
  if (!env.SERPAPI_KEY) throw new Problem(503, 'Add the SERPAPI_KEY secret in Cloudflare to search stores and flights.');
  const res = await fetch(`https://serpapi.com/search.json?${new URLSearchParams({ ...(params.engine.startsWith('google') ? { gl: 'us', hl: 'en' } : {}), ...params, api_key: env.SERPAPI_KEY })}`, { signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!res) throw new Problem(504, 'The price search took too long. Try again.');
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Problem(502, 'SerpApi didn’t accept the key. Check SERPAPI_KEY in Cloudflare.');
  if (res.status === 429) throw new Problem(429, 'This month’s free searches are used up, or too many ran this hour.');
  // An empty search comes back as an "error" too.
  if (data.error && !/any results/i.test(data.error)) throw new Problem(502, 'The price search failed. Try again later.');
  if (!res.ok && !data.error) throw new Problem(502, `The price search failed (${res.status}).`);
  return data;
}

// Your real allowance. Asking doesn't use a search.
export async function account(env) {
  const res = await fetch(`https://serpapi.com/account.json?api_key=${encodeURIComponent(env.SERPAPI_KEY)}`, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  const left = Number(data?.total_searches_left ?? data?.plan_searches_left);
  return Number.isFinite(left) ? { left, limit: Number(data.searches_per_month) || 250, renews: /^\d{4}-\d{2}-\d{2}/.exec(data.plan_renewal_date || '')?.[0] || null } : null;
}

export async function shopping(env, q) {
  const data = await serp(env, { engine: 'google_shopping', q });
  const rows = [...(data.shopping_results || []), ...(data.categorized_shopping_results || []).flatMap((c) => c.shopping_results || [])];
  const seen = new Set();
  return rows.map((r) => ({
    id: String(r.product_id || `${r.source}|${r.title}`), title: plainText(r.title).slice(0, 200), price: money(r.extracted_price ?? r.price), was: money(r.extracted_old_price ?? r.old_price),
    store: plainText(r.source).slice(0, 60), link: webLink(r.link) || webLink(r.product_link), rating: Number(r.rating) || null, reviews: Number(r.reviews) || 0, used: !!r.second_hand_condition, image: imageLink(r.thumbnail || r.serpapi_thumbnail),
  })).filter((r) => { const key = `${r.id}|${r.store}`; if (!r.title || !r.price || !r.link || seen.has(key)) return false; seen.add(key); return true; });
}

// Amazon mostly stays out of Google Shopping in the US, so it's searched directly. This asks only for things Amazon itself
// sells, never its marketplace sellers, and the links open Amazon's own offer.
const AMAZON = 'ATVPDKIKX0DER';
export async function amazon(env, q) {
  const data = await serp(env, { engine: 'amazon', k: q, amazon_domain: 'amazon.com', language: 'en_US', emi: AMAZON });
  const seen = new Set();
  return (data.organic_results || []).map((r) => {
    const asin = /^[A-Z0-9]{10}$/.test(r.asin || '') ? r.asin : null;
    const title = plainText(r.title);
    const brand = plainText(r.brand);
    return {
      id: `amz-${asin}`, asin, title: (brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${title}` : title).slice(0, 200), price: money(r.extracted_price ?? r.price), was: money(r.extracted_old_price ?? r.old_price),
      store: 'Amazon', link: `https://www.amazon.com/dp/${asin}?smid=${AMAZON}`, rating: Number(r.rating) || null, reviews: Number(r.reviews) || 0, used: false, image: imageLink(r.thumbnail),
    };
  }).filter((r) => r.asin && r.title && r.price && !seen.has(r.asin) && seen.add(r.asin));
}
// Amazon turns away automated readers, but its links say which product it is.
export function amazonLink(link) {
  let u;
  try { u = new URL(link); } catch { return null; }
  if (!/(?:^|\.)amazon\.com$/i.test(u.hostname)) return null;
  const asin = /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i.exec(u.pathname + '/')?.[1]?.toUpperCase() || null;
  let name = '';
  try { name = decodeURIComponent(/^\/([^/]+)\/dp\//i.exec(u.pathname)?.[1] || '').replace(/-+/g, ' ').trim(); } catch { /* no name in it */ }
  return { asin, name };
}

export const LENGTHS = { weekend: 1, week: 2, two: 3 };
export const VIBES = { any: '', beaches: '/m/0b3yr', outdoors: '/g/11bc58l13w', skiing: '/m/071k0', history: '/m/03g3w', museums: '/m/09cmq' };
export async function explore(env, { from, length, vibe, nonstop }) {
  const data = await serp(env, { engine: 'google_travel_explore', departure_id: from, currency: 'USD', travel_duration: LENGTHS[length], ...(VIBES[vibe] ? { interest: VIBES[vibe] } : {}), ...(nonstop ? { stops: 1 } : {}) });
  return (data.destinations || []).map((d) => ({
    code: d.destination_airport?.code || null, name: plainText(d.name).slice(0, 60), country: plainText(d.country).slice(0, 60), price: money(d.flight_price),
    out: d.start_date || null, back: d.end_date || null, stops: Number.isFinite(d.number_of_stops) ? d.number_of_stops : null, minutes: Number(d.flight_duration) || null, airline: plainText(d.airline).slice(0, 40), link: webLink(d.link), image: imageLink(d.thumbnail),
  })).filter((d) => d.code && d.name && d.price);
}

export async function flights(env, { from, to, out, back, nonstop }) {
  const data = await serp(env, { engine: 'google_flights', departure_id: from, arrival_id: to, outbound_date: out, ...(back ? { return_date: back, type: 1 } : { type: 2 }), currency: 'USD', ...(nonstop ? { stops: 1 } : {}) });
  const all = [...(data.best_flights || []), ...(data.other_flights || [])].map((f) => ({ price: money(f.price), airline: plainText(f.flights?.[0]?.airline).slice(0, 40), leaves: plainText(f.flights?.[0]?.departure_airport?.id).slice(0, 3) || null, stops: (f.flights?.length || 1) - 1, minutes: Number(f.total_duration) || null })).filter((f) => f.price);
  const best = all.sort((a, b) => a.price - b.price)[0];
  const i = data.price_insights || {};
  if (!best) return null;
  const range = Array.isArray(i.typical_price_range) && i.typical_price_range.length === 2 ? i.typical_price_range.map(money) : null;
  return {
    ...best, level: ['low', 'typical', 'high'].includes(i.price_level) ? i.price_level : null, range,
    history: (i.price_history || []).filter((p) => p?.[0] && money(p[1])).map(([at, p]) => [new Date(at * 1000).toISOString().slice(0, 10), money(p)]),
    link: webLink(data.search_metadata?.google_flights_url) || 'https://www.google.com/travel/flights',
  };
}

// ---- A store's own page ----
export function publicPage(link) {
  let url;
  try { url = new URL(String(link).trim()); } catch { throw new Problem(400, 'That link doesn’t look right.'); }
  if (url.protocol === 'http:') url.protocol = 'https:';
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !/\.[a-z][a-z-]+$/i.test(url.hostname) || /\.(local|internal|localhost|workers\.dev)$/i.test(url.hostname)) throw new Problem(400, 'Use an ordinary https link to a product page.');
  return url;
}

const typeIs = (node, ...names) => [node?.['@type']].flat().some((t) => names.includes(t));
function products(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return [];
  if (Array.isArray(node)) return node.flatMap((n) => products(n, depth + 1));
  if (typeIs(node, 'Product', 'ProductGroup', 'IndividualProduct')) return [node];
  return products([node['@graph'], node.mainEntity, node.mainEntityOfPage].filter(Boolean), depth + 1);
}

// Stores publish a tidy copy of the price for search engines. This reads that, and nothing hidden.
export function readProduct(html, link = '') {
  const variant = /[?&]variant=(\d+)/.exec(link)?.[1];
  for (let at = 0; (at = html.indexOf('application/ld+json', at)) >= 0;) {
    const start = html.indexOf('>', at) + 1;
    const end = html.indexOf('</script', start);
    if (!start || end < 0) break;
    at = end;
    let found = [];
    try { found = products(JSON.parse(html.slice(start, end))); } catch { continue; }
    for (const p of found) {
      const offers = [p.offers, ...[p.hasVariant].flat().map((v) => v?.offers)].flat(3).filter(Boolean).flatMap((o) => (o.offers ? [o.offers].flat() : [o]))
        .map((o) => ({ price: money(o.price ?? o.lowPrice ?? [o.priceSpecification].flat()[0]?.price), currency: o.priceCurrency || [o.priceSpecification].flat()[0]?.priceCurrency || 'USD', out: /OutOfStock|SoldOut|Discontinued/i.test(o.availability || ''), url: String(o.url || o['@id'] || '') })).filter((o) => o.price);
      if (!offers.length) continue;
      const mine = (variant && offers.filter((o) => o.url.includes(variant))) || [];
      const pick = (mine.length ? mine : offers).sort((a, b) => a.out - b.out || a.price - b.price)[0];
      return { title: plainText(p.name).slice(0, 200), image: [p.image].flat().map((x) => x?.url || x).find((x) => typeof x === 'string') || '', price: pick.price, currency: pick.currency, out: pick.out };
    }
  }
  const head = html.slice(0, 400000);
  const meta = (name) => {
    const tag = new RegExp(`<meta[^>]*(?:property|name|itemprop)=["']${name}["'][^>]*>`, 'i').exec(head)?.[0];
    return tag ? plainText(/content=["']([^"']*)/i.exec(tag)?.[1]) : '';
  };
  const title = meta('og:title') || plainText(/<title[^>]*>([^<]*)/i.exec(head)?.[1]);
  const price = money(meta('product:price:amount') || meta('og:price:amount') || meta('price'));
  return { title: title.slice(0, 200), image: meta('og:image'), price, currency: meta('product:price:currency') || meta('og:price:currency') || 'USD', out: /out/i.test(meta('product:availability') || meta('og:availability')) };
}

export async function page(link) {
  let url = publicPage(link);
  let res;
  for (let hop = 0; hop < 4; hop++) {
    try { res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { Accept: 'text/html', 'User-Agent': AGENT } }); } catch { throw new Problem(502, 'Couldn’t reach that store.'); }
    const next = res.status >= 300 && res.status < 400 && res.headers.get('Location');
    if (!next) break;
    url = publicPage(new URL(next, url).href);
  }
  // Stores may turn away automated readers. That is their choice, so there is no way around it here.
  if (!res.ok) throw new Problem(502, 'This store doesn’t let the helper read its pages.');
  if (!/html/i.test(res.headers.get('Content-Type') || '')) throw new Problem(400, 'That link isn’t a product page.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let html = '';
  for (let size = 0; size < 2_500_000;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    html += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  const got = readProduct(html, url.href);
  if (got.price && got.currency !== 'USD') throw new Problem(422, `That page is priced in ${String(got.currency).slice(0, 5)}, not dollars.`);
  let image = null;
  try { image = imageLink(new URL(plainText(got.image), url).href); } catch { /* no usable picture */ }
  return { ...got, image: got.image ? image : null, store: url.hostname.replace(/^(www|shop|store)\./, ''), link: url.href };
}

// ---- Public deal feeds, which these sites publish for readers like this one ----
// "$395 savings at $1,804 (Reg. $2,199)" costs $1,804, and used to cost $2,199.
export function titlePrice(title) {
  const all = [...title.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)].map((m) => ({ n: money(m[1]), before: title.slice(0, m.index).toLowerCase(), after: title.slice(m.index + m[0].length).toLowerCase() }));
  const was = all.find((p) => /(?:reg\.?|was|orig\.?|originally|list|msrp)\s*:?\s*$/.test(p.before));
  const real = all.filter((p) => p !== was && !/^\s*(?:million|billion|[km]\b|off|savings?|discount|value|gift|credit|less|cash ?back|rebate)\b/.test(p.after) && !/(?:save|saves|saving|worth|up to|extra|over)\s*$/.test(p.before));
  const pick = real[0];
  return { price: pick?.n ?? null, was: was?.n > pick?.n ? was.n : null };
}

export const DEAL_FEEDS = [
  { id: 'dn-new', name: 'DealNews, newest', link: 'https://www.dealnews.com/?rss=1&sort=time' },
  { id: 'dn-hot', name: 'DealNews, most popular', link: 'https://www.dealnews.com/?rss=1&sort=hotness' },
  { id: 'dn-pick', name: 'DealNews, editors’ picks', link: 'https://www.dealnews.com/f1682/Staff-Pick/?rss=1' },
  { id: 'toys', name: '9to5Toys', link: 'https://9to5toys.com/feed/' },
];
// DealNews has a feed per category. One is read only if an interest matches its topic words.
// sure means everything in it belongs to that interest, whatever the title says.
const topic = (id, name, path, about, sure = true) => ({ id: `dt-${id}`, name: `DealNews, ${name}`, link: `https://www.dealnews.com${path}?rss=1`, about, sure });
export const TOPIC_FEEDS = [
  topic('mens', 'men’s clothing', '/c202/Clothing-Accessories/f1/Mens/', 'mens'), topic('shoes', 'men’s shoes', '/c280/Clothing-Accessories/Shoes/f1/Mens/', 'mens'),
  topic('watch', 'watches', '/c436/Clothing-Accessories/Accessories/Watches/', 'automatic watch'), topic('tools', 'tools', '/c197/Home-Garden/Tools-Hardware/', 'tool set'),
  topic('light', 'flashlights', '/c648/Home-Garden/Tools-Hardware/Flashlights-Lighting/', 'flashlight', false), topic('golf', 'golf', '/c212/Sports-Fitness/Golf-Items/', 'golf'),
  topic('comp', 'computers', '/c39/Computers/', 'graphics card router', false), topic('elec', 'electronics', '/c142/Electronics/', 'headphones', false),
  topic('parts', 'PC parts', '/c93/Computers/Upgrades-Components/', 'graphics card', false), topic('drives', 'drives', '/c56/Computers/Storage/Hard-Drives/', 'nvme', false),
  topic('gym', 'exercise', '/c655/Sports-Fitness/Exercise-Equipment/', 'dumbbell'), topic('cook', 'kitchen', '/c201/Home-Garden/Kitchen/', 'cookware', false),
  topic('camp', 'camping', '/c298/Sports-Fitness/Camping-Outdoors/', 'fishing flashlight pocket knife', false), topic('hunt', 'hunting gear', '/c704/Sports-Fitness/Camping-Outdoors/Hunting-Gear/', 'holster ammo pocket knife', false),
  { id: 'dt-amz', name: 'DealNews, Amazon', link: 'https://www.dealnews.com/s313/Amazon/?rss=1', always: true },
  topic('sport', 'sports', '/c211/Sports-Fitness/', 'golf fishing dumbbell', false),
];

// Brand stores that publish their whole product list. Reading it is free, so these are checked every day.
export const BRAND_STORES = [
  { host: 'www.civivi.com', name: 'CIVIVI', about: 'folding knife' }, { host: 'www.keychron.com', name: 'Keychron', about: 'mechanical keyboard' },
  { host: 'www.taylorstitch.com', name: 'Taylor Stitch', about: 'mens' }, { host: 'longislandwatch.com', name: 'Long Island Watch', about: 'automatic watch', many: true },
  { host: 'www.gouletpens.com', name: 'Goulet Pens', about: 'fountain pen', many: true }, { host: 'bigidesign.com', name: 'Big Idea Design', about: 'edc' },
];
export const PAGE = 120;
const NOT_GOODS = /gift ?card|free ?gift|gift with|special price\)|warranty|protection plan|shipping (?:insurance|protection)|\bsample\b|donation|do not (?:delete|edit)|e-?gift|replacement part/i;
export async function storeList(host, pageNo = 1) {
  const res = await fetch(`${publicPage(`https://${host}/products.json`).href}?limit=${PAGE}&page=${pageNo}`, { signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json', 'User-Agent': AGENT } }).catch(() => null);
  if (!res) throw new Problem(502, 'No answer');
  if (!res.ok || !/json/i.test(res.headers.get('Content-Type') || '')) throw new Problem(502, 'This store doesn’t publish its product list.');
  const { products } = await res.json().catch(() => ({}));
  if (!Array.isArray(products)) throw new Problem(502, 'This store doesn’t publish its product list.');
  const rows = products.map((p) => {
    // The cheapest one you can actually buy today.
    const v = (p.variants || []).filter((x) => x.available !== false && money(x.price)).sort((a, b) => money(a.price) - money(b.price))[0];
    const title = plainText(p.title).replace(/[^\p{L}\p{N}\p{P}\p{S}\p{Z}]|\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!v || !title || money(v.price) < 5 || NOT_GOODS.test(`${p.title} ${p.handle} ${p.product_type}`)) return null;
    const was = money(v.compare_at_price);
    const src = imageLink(p.images?.[0]?.src || p.image?.src || '');
    return { id: `${host}/${p.handle}`.slice(0, 200), title, vendor: plainText(p.vendor).slice(0, 60), price: money(v.price), was: was > money(v.price) ? was : null, link: `https://${host}/products/${encodeURIComponent(p.handle)}`, image: src };
  }).filter(Boolean);
  return { rows, full: products.length >= PAGE };
}

// Read only when one of your interests asks for it. Everything in it belongs to that interest.
export const EXTRA_FEEDS = {
  gd: { id: 'gd', name: 'gun.deals', link: 'https://gun.deals/rss.xml', named: true },
  dp: { id: 'dp', name: 'Dappered', link: 'https://dappered.com/feed/', only: /sale|deal|steal/i },
};
export const sourceName = (id) => (id === 'toys' ? '9to5Toys' : EXTRA_FEEDS[id]?.name || 'DealNews');
const LA = ['LAX', 'BUR', 'SNA', 'ONT', 'LGB'];
export const fareFeed = (from) => (from.split(',').some((code) => LA.includes(code))
  ? { id: 'fd', name: 'The Flight Deal, Los Angeles', link: 'https://www.theflightdeal.com/category/flight-deals/lax/feed/', local: true }
  : { id: 'fd', name: 'The Flight Deal', link: 'https://www.theflightdeal.com/feed/' });

export function readFeed(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const tag = (name) => plainText(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`).exec(m[1])?.[1]);
    const title = tag('title').slice(0, 220);
    const link = webLink(tag('link'));
    if (!title || !link) continue;
    const at = Date.parse(tag('pubDate'));
    // Some feeds name the seller, as "Store: Brownells".
    const open = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    const image = imageLink(/<media:(?:content|thumbnail)\b[^>]*\burl=["']([^"']+)/i.exec(m[1])?.[1] || /<img\b[^>]*\bsrc=["']([^"']+)/i.exec(open)?.[1] || '');
    const seller = tag('dealnews:retailer') || plainText(/Store:\s*(?:<[^>]*>\s*)*([^<]{2,60})/.exec(open)?.[1]) || null;
    const ends = Date.parse(tag('dealnews:expires'));
    const said = titlePrice(title);
    const listed = money(tag('dealnews:price'));
    const topics = [...m[1].matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/g)].map((c) => plainText(c[1])).join(', ').slice(0, 300);
    out.push({ title, link, at: Number.isNaN(at) ? null : at, price: said.price ?? listed, was: said.was, text: plainText(plainText(/<description\b[^>]*>([\s\S]*?)<\/description>/.exec(m[1])?.[1])).slice(0, 500), seller, topics, image, ends: Number.isNaN(ends) ? null : ends, chosen: /^(?:1|true|yes|y)$/i.test(tag('dealnews:curatorPick')) });
    if (out.length >= 60) break;
  }
  return out;
}

export async function feed({ link, only }) {
  const res = await fetch(link, { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': AGENT } }).catch(() => null);
  if (!res) throw new Problem(502, 'No answer');
  if (!res.ok) throw new Problem(502, `Turned away (${res.status})`);
  const rows = readFeed(await res.text()).filter((r) => !only || only.test(r.topics) || only.test(r.title));
  if (!rows.length) throw new Problem(502, 'Nothing readable in it');
  return rows;
}

// Fetches one picture. The address always comes from a price source, never from a request.
export async function picture(link) {
  // Ask for a phone-sized copy where the site offers one.
  const url = publicPage(link);
  if (url.hostname === 'cdn.shopify.com') url.searchParams.set('width', '640');
  else if (Number(url.searchParams.get('w')) > 640) url.searchParams.set('w', '640');
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { Accept: 'image/*', 'User-Agent': AGENT } }).catch(() => null);
  const type = /^image\/(?:jpeg|jpg|png|webp|gif|avif)/i.exec(res?.headers.get('Content-Type') || '')?.[0];
  if (!res?.ok || !type || Number(res.headers.get('Content-Length') || 0) > 5_000_000) throw new Problem(404, 'No picture for this one.');
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > 5_000_000) throw new Problem(404, 'No picture for this one.');
  return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=604800' } });
}
