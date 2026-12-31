import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sampleState } from '../demo.js';
import { stepPath } from '../chart.js';
import { START } from '../helper/src/shelf.js';
import { makeEnv, call, online, shop } from './fake.mjs';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('every app file is kept for offline use', () => {
  const listed = [...read('sw.js').match(/FILES = \[(.*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const here = readdirSync(new URL('..', import.meta.url)).filter((f) => /\.(js|css|html|webmanifest|png|woff)$/.test(f) && f !== 'sw.js');
  assert.deepEqual(here.filter((f) => !listed.includes(f)), []);
  assert.deepEqual(listed.filter((f) => f !== './' && !here.includes(f)), []);
});

test('the sample has the same shape as the helper’s real answer', async () => {
  const env = makeEnv();
  const soon = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
  const real = await online([
    ['google_shopping', shop(['Tour golf balls', 40, 'Walmart'])], ['google_flights', { best_flights: [{ price: 300, flights: [{ airline: 'A' }] }] }],
    ['google_travel_explore', { destinations: [{ name: 'Rome', country: 'Italy', flight_price: 400, destination_airport: { code: 'FCO' } }] }],
  ], async () => {
    await call(env, '/config', { body: { flights: { from: 'LAX' } } });
    const a = await call(env, '/items', { body: { name: 'Tour golf balls' } });
    await call(env, `/items/${a.data.id}/check`, { body: {} });
    const r = await call(env, '/routes', { body: { from: 'LAX', to: 'HNL', out: soon } });
    await call(env, `/routes/${r.data.id}/check`, { body: {} });
    return (await call(env, '/trips', { body: { length: 'week' } })).data;
  });
  const fake = sampleState();
  const missing = (a, b) => Object.keys(b).filter((k) => !(k in a));
  assert.deepEqual(missing(real, fake), []);
  assert.deepEqual(missing(fake, real), []);
  assert.deepEqual(missing(real.items[0], fake.items[0]), []);
  assert.deepEqual(missing(real.routes[0], fake.routes[0]), []);
  assert.deepEqual(missing(real.trips.week.rows[0], fake.trips.week.rows[0]), []);
  assert.deepEqual(missing(real.config, fake.config).concat(missing(fake.config, START)), []);
});

test('the chart steps instead of sloping between checks', () => {
  assert.equal(stepPath([['a', 1], ['b', 2]], (d) => (d === 'a' ? 0 : 10), (p) => p), 'M0.0 1.0H10.0V2.0');
});

test('no keys or personal details in the repo, and the page allows only your helper', () => {
  assert.match(read('index.html'), /connect-src 'self' https:\/\/\*\.workers\.dev;/);
  for (const f of ['app.js', 'demo.js', 'settings.js', 'helper/wrangler.jsonc', 'helper/src/shelf.js']) assert.doesNotMatch(read(f), /AIza|[a-f0-9]{40,}/);
});

test('the chart’s good zone agrees with the green price', async () => {
  globalThis.document ??= {};
  const { goodUnder, readFare, size } = await import('../screens.js');
  assert.deepEqual(readFare('United: Los Angeles – Chicago (and vice versa). $197 (Basic Economy) / $317 (Regular Economy). Roundtrip', ['Los Angeles']), { place: 'Chicago', airline: 'United', regular: '317', basic: true });
  assert.equal(readFare('American: Washington D.C. – Los Angeles (and vice versa). $265', ['Los Angeles']).place, 'Washington D.C.');
  assert.ok(size({ price: 60, was: 100, proof: 'seen' }) > size({ price: 60, was: 100, proof: 'post' }) && size({ price: 5, was: 100, proof: 'store' }) === 60);
  const verdict = { usual: 340, seen: 9 };
  assert.equal(goodUnder({ verdict, range: [280, 450] }, 4), 280);
  assert.equal(goodUnder({ verdict }, 4), 306);
  assert.equal(goodUnder({ verdict: { usual: 340, seen: 2 } }, 4), null);
  assert.equal(goodUnder({ verdict: { usual: 340, seen: 2 }, target: 200 }, 4), 200);
});

test('the locked setup opens only with its code, updates what you left alone, and respects your changes', async () => {
  const { lockSetup, openSetup, mergeSetup } = await import('../setup.js');
  const a = (id, finds) => ({ id, name: id, level: 0, words: [id], skip: [], finds, extra: null });
  const setup = { versions: [[a('pens', ['pen']), a('bags', ['bag']), a('hats', ['hat'])], [a('pens', ['good pen']), a('bags', ['good bag']), a('hats', ['good hat']), a('lamps', ['lamp'])]], flights: { from: 'JFK' } };
  const box = await lockSetup(setup, 'ABCD-EFGH-JKMN-PQRS');
  assert.equal(box.v, 2);
  assert.ok(!JSON.stringify(box).includes('pens'));
  assert.deepEqual(await openSetup(box, 'abcd efgh jkmn pqrs'), setup);
  await assert.rejects(openSetup(box, 'ABCD-EFGH-JKMN-PQRT'), /didn’t work/);
  const finds = (r) => Object.fromEntries(r.interests.map((x) => [x.id, x.finds[0]]));
  // First time: the starters make way, and an older loaded version is brought up to date.
  assert.deepEqual(finds(mergeSetup({ interests: START.interests.filter((x) => x.id === 'food'), flights: { from: '' } }, setup)), { pens: 'good pen', bags: 'good bag', hats: 'good hat', lamps: 'lamp' });
  assert.deepEqual(finds(mergeSetup({ interests: setup.versions[0], flights: { from: 'LAX' } }, setup)), { pens: 'good pen', bags: 'good bag', hats: 'good hat', lamps: 'lamp' });
  // Later: bags was edited, hats was removed, and mine was added in the app.
  const later = mergeSetup({ interests: [a('pens', ['pen']), a('bags', ['my bag']), a('mine', ['mine'])], flights: { from: 'LAX' } }, setup, 1);
  assert.deepEqual(finds(later), { pens: 'good pen', bags: 'my bag', lamps: 'lamp', mine: 'mine' });
  assert.equal(later.flights, undefined);
  // Brands never to show: added once, even when an interest was edited, and not if you like one or took it off the list.
  const block = { ...setup, avoid: [[1, ['Old']], [2, ['Junk', 'Fine', 'Bad']]] };
  const mine = (brands) => mergeSetup({ interests: [a('bags', ['my bag'])], flights: { from: 'LAX' }, brands }, block, 1).brands;
  assert.deepEqual(mine({ strict: true, liked: ['fine'], avoided: ['junk'] }), { strict: true, liked: ['fine'], avoided: ['junk', 'Bad'] });
  assert.equal(mergeSetup({ interests: [], flights: { from: 'LAX' }, brands: { liked: [], avoided: [] } }, block, 2).brands, undefined);
});

test('interests can all be picked, then dropped one at a time', async () => {
  globalThis.document ??= {};
  const { flip, inArea } = await import('../screens.js');
  const all = ['golf', 'guns', 'tech'];
  const golf = { areas: ['golf'] }; const both = { areas: ['golf', 'tech'] }; const guns = { areas: ['guns'] }; const liked = { areas: [], like: true }; const stray = { areas: [], plain: true };
  const shown = (v) => [golf, both, guns, liked, stray].map((d) => (inArea(d, v) ? 1 : 0)).join('');
  assert.equal(shown({ areas: [], but: false }), '11110');
  assert.equal(shown({ areas: [], but: true }), '11110');
  let v = flip({ areas: [], but: true }, 'golf', all);
  assert.deepEqual(v, { areas: ['golf'], but: true });
  assert.equal(shown(v), '01110');
  assert.equal(shown({ ...v, other: true }), '01111');
  v = flip(v, 'tech', all);
  assert.equal(shown(v), '00110');
  assert.deepEqual(flip(v, 'guns', all), { areas: [], but: false });
  assert.deepEqual(flip(flip(v, 'tech', all), 'golf', all), { areas: [], but: true });
  assert.deepEqual(flip({ areas: ['golf', 'guns'], but: false }, 'tech', all), { areas: [], but: true });
  // A type narrows its own interest and leaves the others alone.
  const ball = { areas: ['golf'], kinds: ['golf/Balls'] };
  assert.deepEqual([['golf/Balls'], ['golf/Clubs'], ['tech/Audio'], []].map((kinds) => inArea(ball, { areas: ['golf'], but: false, kinds })), [true, false, true, true]);
  assert.equal(shown({ areas: ['guns'], but: false }), '00100');
});

test('Jomashop and Chrono24 prices carry a warning, and nobody else’s do', async () => {
  globalThis.document ??= {};
  const { caution } = await import('../screens.js');
  for (const s of ['Jomashop', 'JomaShop.com', 'www.jomashop.com']) assert.equal(caution(s), 'no manufacturer warranty', s);
  for (const s of ['Chrono24', 'Chrono24.com - Watch Dealer']) assert.equal(caution(s), 'marketplace seller, may be pre-owned', s);
  for (const s of ['Long Island Watch', 'Amazon', '', null]) assert.equal(caution(s), '', String(s));
});
