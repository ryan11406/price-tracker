// A stand-in for Cloudflare's storage and for every site the helper talks to.
import worker, { Shelf } from '../helper/src/index.js';
export const CODE = 'x'.repeat(40);
export function makeEnv(extra = {}) {
  const map = new Map();
  const storage = {
    get: async (k) => structuredClone(map.get(k)), put: async (k, v) => void map.set(k, structuredClone(v)), delete: async (k) => map.delete(k), deleteAll: async () => map.clear(),
    list: async ({ prefix = '' } = {}) => new Map([...map].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, structuredClone(v)])),
  };
  const env = { map, ACCESS_CODE: CODE, SERPAPI_KEY: 'k', APP_ORIGIN: 'https://ryan11406.github.io', APP_URL: 'https://ryan11406.github.io/price-tracker/', ...extra };
  env.shelf = new Shelf({ storage }, env);
  env.SHELF = { idFromName: () => 1, get: () => env.shelf };
  return env;
}
export async function call(env, path, { code = CODE, body, method = body ? 'POST' : 'GET' } = {}) {
  const res = await worker.fetch(new Request('https://h.example.workers.dev' + path, { method, headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }), env);
  return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
}
export const shop = (...rows) => ({ shopping_results: rows.map(([title, price, source, more = {}], i) => ({ position: i + 1, title, product_id: `${source}-${title}`, product_link: 'https://www.google.com/search?ibp=oshop&q=x', source, price: `$${price}`, extracted_price: price, rating: 4.6, reviews: 400, ...more })) });
export const rss = (...rows) => `<?xml version="1.0"?><rss><channel><title>x</title>${rows.map(([title, link, at = new Date().toUTCString()]) => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${at}</pubDate><description>About &amp; it</description></item>`).join('')}</channel></rss>`;
// Answers by matching the address. Every request is recorded.
export async function online(answers, run) {
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, init) => {
    url = String(url); asked.push({ url, init });
    for (const [part, reply] of answers) if (url.includes(part)) { const r = typeof reply === 'function' ? await reply(new URL(url), init) : reply; return r instanceof Response ? r : typeof r === 'string' ? new Response(r, { headers: { 'Content-Type': 'text/html' } }) : Response.json(r); }
    // Amazon has nothing unless a test says so.
    if (/engine=amazon\b/.test(url)) return Response.json({ organic_results: [] });
    return new Response('no', { status: 404 });
  };
  try { return await run(asked); } finally { globalThis.fetch = real; }
}
