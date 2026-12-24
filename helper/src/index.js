// The private helper: checks prices on a schedule, keeps their history, and answers only to your access code.
export { Shelf } from './shelf.js';

const digest = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
const shelf = (env) => env.SHELF.get(env.SHELF.idFromName('me'));
const ask = (env, path, method = 'POST', body) => shelf(env).fetch(new Request('https://shelf' + path, { method, ...(body ? { body } : {}) }));

export default {
  async fetch(request, env) {
    const headers = {
      'Access-Control-Allow-Origin': env.APP_ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, DELETE',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin',
    };
    const say = (status, error) => Response.json({ error }, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (!env.ACCESS_CODE || env.ACCESS_CODE.length < 32) return say(503, 'Add the ACCESS_CODE secret in Cloudflare (at least 32 characters).');
      const given = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
      // The right code always works, so strangers guessing can never lock you out.
      if (!(await sameSecret(given, env.ACCESS_CODE))) {
        const who = encodeURIComponent(request.headers.get('CF-Connecting-IP') || 'unknown');
        const { ok } = await (await ask(env, `/guess?who=${who}`)).json();
        return ok ? say(401, 'Wrong access code.') : say(429, 'Too many wrong codes. Wait an hour.');
      }
      const { pathname } = new URL(request.url);
      if (['/guess', '/tick'].includes(pathname)) return say(404, 'Not found.');
      if (Number(request.headers.get('Content-Length') || 0) > 8_000_000) return say(413, 'Too large.');
      const res = await ask(env, pathname, request.method, request.method === 'POST' ? await request.text() : null);
      return new Response(res.body, { status: res.status, headers: { ...headers, 'Content-Type': res.headers.get('Content-Type') || 'application/json', ...(res.ok && res.headers.get('Cache-Control') ? { 'Cache-Control': res.headers.get('Cache-Control') } : {}) } });
    } catch {
      return say(500, 'The helper had a problem. Try again.');
    }
  },
  async scheduled(_event, env, ctx) { ctx.waitUntil(ask(env, '/tick').then((r) => r.text())); },
};
