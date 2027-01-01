import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../helper/src/index.js';
import { encrypt, unb64u, b64u, realEndpoint } from '../helper/src/push.js';
import { readProduct, readFeed, publicPage } from '../helper/src/sources.js';
import { makeEnv, call, shop, rss, online } from './fake.mjs';

const PRO = 'Titleist Pro V1 Golf Balls, 1 dozen';
const DAY = 86400000;
const noon = () => { const d = new Date(); d.setUTCHours(20, 17, 0, 0); return d.getTime(); };
const at = async (time, run) => { const real = Date.now; Date.now = () => time; try { return await run(); } finally { Date.now = real; } };

test('notifications are locked exactly as the published standard shows', async () => {
  const x = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const raw = unb64u(x);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33)), ext: true };
  const EC = { name: 'ECDH', namedCurve: 'P-256' };
  const keys = { publicKey: await crypto.subtle.importKey('jwk', jwk, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, true, ['deriveBits']) };
  const got = await encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { keys, salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64u(got), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('every door needs the access code, and inside doors stay shut', async () => {
  const env = makeEnv();
  for (const [method, path] of [['GET', '/ping'], ['GET', '/state'], ['POST', '/items'], ['POST', '/page'], ['DELETE', '/data'], ['GET', '/data'], ['POST', '/push'], ['POST', '/tick']]) assert.equal((await call(env, path, { method, code: 'nope', body: method === 'POST' ? {} : undefined })).status, 401, path);
  assert.equal((await call(env, '/tick', { body: {} })).status, 404);
  assert.equal((await call(env, '/ping')).status, 200);
  for (let i = 0; i < 25; i++) await call(env, '/ping', { code: 'bad' });
  assert.equal((await call(env, '/ping', { code: 'bad' })).status, 429);
  assert.equal((await call(env, '/ping')).status, 200, 'the right code still works');
  assert.equal((await call(makeEnv({ ACCESS_CODE: 'short' }), '/ping', { code: 'short' })).status, 503);
});

test('the helper only reads ordinary public pages', () => {
  for (const bad of ['http://localhost/x', 'https://10.0.0.1/', 'https://a:b@shop.com', 'https://shop.com:8080/', 'ftp://shop.com', 'https://x.workers.dev/', 'javascript:alert(1)', 'nope']) assert.throws(() => publicPage(bad), bad);
  assert.equal(publicPage('http://shop.com/a').href, 'https://shop.com/a');
  assert.equal(realEndpoint('https://web.push.apple.com/abc'), true);
  for (const bad of ['https://evil.com/push.apple.com', 'https://push.apple.com.evil.com/', 'http://web.push.apple.com/']) assert.equal(realEndpoint(bad), false, bad);
});

test('product pages: tidy data, variants, sold out, and plain tags', () => {
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const two = { '@type': 'Product', name: 'Putter &amp; Cover', offers: [{ price: '199.00', priceCurrency: 'USD', url: '/p?variant=11' }, { price: '249.00', priceCurrency: 'USD', url: '/p?variant=22' }] };
  assert.equal(readProduct(ld(two)).price, 199);
  assert.equal(readProduct(ld(two), 'https://s.com/p?variant=22').price, 249);
  assert.equal(readProduct(ld(two)).title, 'Putter & Cover');
  assert.deepEqual(readProduct(ld({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Product'], name: 'A', offers: { '@type': 'AggregateOffer', lowPrice: 20, priceCurrency: 'USD', availability: 'https://schema.org/OutOfStock' } }] })), { title: 'A', image: '', price: 20, currency: 'USD', out: true });
  assert.equal(readProduct('<script type="application/ld+json">{broken</script><meta content="54.99" property="product:price:amount"><meta property="og:title" content="Balls">').price, 54.99);
  assert.equal(readProduct('<title>Nothing here</title>').price, null);
});

test('feeds: prices, entities, and links that aren’t web links are skipped', () => {
  const rows = readFeed(rss(['Scandinavian: Los Angeles – Oslo, Norway. $451 (Basic Economy) / $1,501.50', 'https://f.com/a'], ['Bad', 'javascript:alert(1)']));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 451);
  assert.equal(rows[0].text, 'About & it');
});

test('an item: tracked, matched, split from similar ones, and wrong matches stay out', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop([PRO.replace(', 1 dozen', ''), 54.99, 'PGA TOUR Superstore'], ['Titleist Pro V1 Golf Balls White', 49.99, 'Dick\'s Sporting Goods'], ['Titleist Pro V1x Golf Balls', 48, 'Golf Galaxy'], ['Used Titleist Pro V1', 19, 'Ball Barn'], ['Case for Titleist Pro V1', 9, 'Junk'], ['Titleist Pro V1 Golf Balls Tour', 5, 'Scam']), ]], async (asked) => {
    const made = await call(env, '/items', { body: { name: PRO, target: '45' } });
    assert.equal(made.status, 200);
    const { data } = await call(env, `/items/${made.data.id}/check`, { body: {} });
    const [item] = data.items;
    assert.equal(item.price, 49.99);
    assert.equal(item.like, 'golf balls');
    assert.deepEqual(item.offers.map((o) => o.store), ['Dick\'s Sporting Goods', 'PGA TOUR Superstore']);
    assert.deepEqual(item.similar.map((o) => o.store), ['Golf Galaxy']);
    assert.equal(item.verdict.good, false);
    assert.equal(asked.length, 1);
    assert.equal(data.budget.left, 249);
    const after = await call(env, `/items/${item.id}/not`, { body: { title: 'Titleist Pro V1 Golf Balls White' } });
    assert.equal(after.data.items[0].price, 54.99);
    assert.equal((await call(env, `/items/${item.id}/check`, { body: {} })).data.items[0].price, 54.99);
    assert.equal((await call(env, `/items/${item.id}`, { method: 'DELETE' })).data.items.length, 0);
  });
});

test('a linked item is read from the store for free, even with no search key', async () => {
  const env = makeEnv({ SERPAPI_KEY: undefined });
  let price = 200;
  await online([['shop.example.com', () => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: 'Bench', offers: { price, priceCurrency: 'USD' } })}</script>`]], async () => {
    const { data: found } = await call(env, '/page', { body: { url: 'https://www.shop.example.com/bench' } });
    assert.deepEqual([found.title, found.price, found.store], ['Bench', 200, 'shop.example.com']);
    const { data } = await call(env, '/items', { body: { name: 'Rep Bench 5200', url: 'https://shop.example.com/bench' } });
    assert.equal((await call(env, `/items/${data.id}/check`, { body: {} })).data.items[0].price, 200);
    price = 150;
    await env.shelf.tick(Date.now() + DAY);
    assert.equal((await call(env, '/state')).data.items[0].price, 150);
  });
  await online([['shop.example.com', () => new Response('no', { status: 403 })]], async () => {
    assert.match((await call(env, '/page', { body: { url: 'https://shop.example.com/bench' } })).data.error, /doesn’t let the helper/);
  });
});

test('three weeks on the schedule: stays in the free allowance, spreads checks, and speaks up once per drop', async () => {
  const env = makeEnv();
  let price = 50;
  const searches = [];
  const start = noon() + DAY;
  await online([
    ['google_shopping', (u) => { searches.push(u.searchParams.get('q')); return shop(['Titleist Pro V1 Golf Balls', price, 'Dick\'s Sporting Goods'], ['Titleist Pro V1 Golf Balls White', price + 5, 'PGA TOUR Superstore'], ['Titleist Pro V1 Golf Balls Yellow', price + 3, 'Walmart']); }],
    ['google_travel_explore', () => { searches.push('explore'); return { destinations: [{ name: 'Oslo', country: 'Norway', flight_price: 700, start_date: '2027-03-01', end_date: '2027-03-08', number_of_stops: 1, destination_airport: { code: 'OSL' }, link: 'https://www.google.com/travel' }] }; }],
    ['account.json', () => new Response('no', { status: 500 })],
    ['dealnews', rss(['Titleist Golf Balls for $20', 'https://www.dealnews.com/a'])], ['theflightdeal', rss(['SAS: Los Angeles – Oslo, Norway. $451. Roundtrip', 'https://www.theflightdeal.com/a'])],
  ], async () => {
    await call(env, '/config', { body: { flights: { from: 'lax' } } });
    const ids = [];
    for (const name of [PRO, 'Titleist Pro V1 Golf Balls White']) ids.push((await call(env, '/items', { body: { name } })).data.id);
    const perDay = [];
    for (let d = 0; d < 21; d++) {
      if (d === 14) price = 38;
      const before = searches.length;
      for (let h = 0; h < 8; h++) await at(start + d * DAY + h * 3 * 3600000, () => env.shelf.tick(Date.now()));
      perDay.push(searches.length - before);
    }
    assert.ok(searches.length <= 21 * 7 + 7, `${searches.length} searches`);
    assert.ok(Math.max(...perDay) <= 14);
    assert.ok(searches.includes('explore') && searches.includes('golf balls') && searches.includes('adjustable dumbbells'));
    const { data } = await at(start + 21 * DAY, () => call(env, '/state'));
    assert.equal(data.items[0].price, 38);
    assert.equal(data.alerts.filter((a) => a.kind === 'item' && a.ref === ids[0]).length, 1, 'one alert for one drop');
    assert.match(data.alerts.find((a) => a.ref === ids[0]).text, /Lowest seen, 24% under usual/);
    assert.ok(data.rates.length > 3);
    assert.equal(data.trips.week.rows[0].code, 'OSL');
  });
});

test('failed searches step aside, and a used-up allowance stops everything but your links', async () => {
  const env = makeEnv();
  await online([['account.json', { total_searches_left: 0, searches_per_month: 250 }]], async (asked) => {
    await call(env, '/items', { body: { name: PRO } });
    await env.shelf.tick();
    assert.equal(asked.filter((a) => a.url.includes('search.json')).length, 0);
    const res = await call(env, '/trips', { body: {} });
    assert.equal(res.status, 429);
  });
});

test('flights: Google’s usual range counts at once, and home fares go under your own limits', async () => {
  const env = makeEnv();
  const soon = new Date(Date.now() + 60 * DAY).toISOString().slice(0, 10);
  const later = new Date(Date.now() + 67 * DAY).toISOString().slice(0, 10);
  await online([
    ['google_flights', { best_flights: [{ price: 420, total_duration: 340, flights: [{ airline: 'Hawaiian' }] }], other_flights: [{ price: 300, total_duration: 500, flights: [{ airline: 'Delta' }, { airline: 'Delta' }] }], price_insights: { price_level: 'low', typical_price_range: [380, 560], price_history: [[Math.floor(Date.now() / 1000) - 86400 * 3, 500]] }, search_metadata: { google_flights_url: 'https://www.google.com/travel/flights?x' } }],
    ['google_travel_explore', { destinations: [{ name: 'Denver', country: 'United States', flight_price: 90, destination_airport: { code: 'DEN' }, start_date: soon, end_date: later, number_of_stops: 0 }, { name: 'Rome', country: 'Italy', flight_price: 900, destination_airport: { code: 'FCO' } }, { name: 'No fare', country: 'X' }] }],
  ], async (asked) => {
    assert.equal((await call(env, '/routes', { body: { from: 'LAX', to: 'LAX', out: soon } })).status, 400);
    assert.equal((await call(env, '/routes', { body: { from: 'LAX', to: 'HNL', out: '2020-01-01' } })).status, 400);
    const { data } = await call(env, '/routes', { body: { from: 'lax', to: 'hnl', out: soon, back: later, name: 'Honolulu' } });
    const [r] = (await call(env, `/routes/${data.id}/check`, { body: {} })).data.routes;
    assert.deepEqual([r.price, r.stops, r.airline, r.verdict.good, r.verdict.text], [300, 1, 'Delta', true, 'Low. Usually $380 to $560']);
    assert.equal(r.history.length, 2);
    await call(env, '/config', { body: { flights: { from: 'LAX', underHome: 100, vibe: 'beaches' } } });
    const { trips } = (await call(env, '/trips', { body: { length: 'week' } })).data;
    assert.deepEqual(trips.week.rows.map((t) => [t.code, t.verdict.good]), [['DEN', true], ['FCO', false]]);
    assert.match(asked.at(-1).url, /interest=%2Fm%2F0b3yr/);
  });
});

test('interest areas: a drop this app saw is told apart from a store’s own claim', async () => {
  const env = makeEnv();
  let price = 100;
  await online([['google_shopping', () => shop(['Titleist Golf Balls Dozen A', price, 'Walmart'], ['Titleist Golf Balls Dozen B', 20, 'Walmart', { extracted_old_price: 40 }], ['Titleist Golf Balls Dozen C', 30, 'Walmart', { extracted_old_price: 31 }])]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'golf', name: 'Golf', words: ['golf'], finds: ['golf balls dozen'] }] } });
    await env.shelf.checkArea('golf');
    price = 70;
    // Amazon's turn, then the stores again.
    await env.shelf.checkArea('golf');
    await env.shelf.checkArea('golf');
    const { deals, rates } = (await call(env, '/state')).data;
    assert.deepEqual(deals.map((d) => [d.price, d.was, d.proof]).sort((a, b) => a[0] - b[0]), [[20, 40, 'store'], [70, 100, 'seen']]);
    assert.equal(rates[0].history.length, 1);
    const left = (await call(env, '/hide', { body: { id: deals[0].id } })).data.deals;
    assert.equal(left.length, 1);
  });
});

test('alerts reach the phone in the day, wait at night, and forget phones that left', async () => {
  const env = makeEnv();
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const sub = { endpoint: 'https://web.push.apple.com/one', keys: { p256dh: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } };
  let status = 201;
  await online([['push.apple.com', () => new Response(null, { status })]], async (asked) => {
    assert.equal((await call(env, '/push', { body: { endpoint: 'https://evil.com/x', keys: sub.keys } })).status, 400);
    assert.equal((await call(env, '/push', { body: sub })).status, 200);
    assert.match(asked[0].init.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
    await env.shelf.tell({ kind: 'item', ref: 'a', title: 'x', text: 'y' }, true);
    const night = Date.UTC(2026, 11, 24, 11); // 3 am in Los Angeles
    await env.shelf.flush(night);
    assert.equal(asked.length, 1);
    status = 410;
    await env.shelf.flush(night + 8 * 3600000);
    assert.equal(asked.length, 2);
    assert.equal(env.map.get('subs').length, 0);
  });
});

test('a deal alert keeps its deals so each can be opened, and its notification leads to them', async () => {
  const env = makeEnv();
  const now = new Date().toUTCString();
  await online([['dealnews', rss(['Olight Baton Flashlight for $40', 'https://www.dealnews.com/a', now], ['Fenix PD36R Flashlight for $60', 'https://www.dealnews.com/b', now], ['Streamlight Flashlight for $30', 'https://www.dealnews.com/c', now])]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'edc', name: 'EDC', words: ['flashlight'], finds: [] }], alerts: { deals: true } } });
    await env.shelf.readFeeds();
    let { data } = await call(env, '/state');
    const [a] = data.alerts;
    assert.equal(a.title, '3 new deals in your interests');
    assert.match(a.text, /\$\d+, .* and 1 more$/);
    assert.equal(a.deals.length, 3);
    for (const d of a.deals) { assert.ok(d.title && d.price && /^https:/.test(d.link) && d.source && !d.gone); assert.deepEqual(d.areas, ['edc']); assert.ok(data.deals.some((x) => x.id === d.id)); }
    const queue = env.map.get('queue') || [];
    assert.ok(queue.every((q) => !q.deals), 'the queue stays small');
    // A brand blocked later leaves old alerts too, and so does a hidden deal.
    await call(env, '/hide', { body: { id: a.deals.find((d) => /Fenix/.test(d.title)).id } });
    data = (await call(env, '/config', { body: { brands: { avoided: ['Olight'] } } })).data;
    assert.deepEqual(data.alerts[0].deals.map((d) => d.title), ['Streamlight Flashlight']);
    // Once the post has gone, the deal can still be opened.
    env.map.set('posts', []);
    data = (await call(env, '/state')).data;
    assert.equal(data.alerts[0].deals[0].gone, true);
    assert.equal(data.alerts[0].deals[0].price, 30);
  });
});

test('an alert from before deals were kept finds the ones it names', async () => {
  const env = makeEnv();
  await online([['dealnews', rss(['Olight Baton Flashlight for $40', 'https://www.dealnews.com/a'], ['Fenix PD36R Flashlight for $60', 'https://www.dealnews.com/b'])]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'edc', name: 'EDC', words: ['flashlight'], finds: [] }] } });
    await call(env, '/feeds', { body: {} });
    await env.shelf.tell({ kind: 'deal', title: '10 new deals in your interests', text: 'Olight Baton Flashlight for $40 / Fenix PD36R Flashlight for $6' }, false);
    const { data } = await call(env, '/state');
    assert.deepEqual(data.alerts[0].deals.map((d) => d.price).sort(), [40, 60]);
  });
});

test('backup goes round, keeps keys out, and refuses junk', async () => {
  const env = makeEnv();
  await call(env, '/push');
  await call(env, '/items', { body: { name: PRO, target: 40 } });
  const { data: box } = await call(env, '/data');
  assert.ok(!JSON.stringify(box).includes('"d":'), 'no notification key');
  const other = makeEnv();
  assert.equal((await call(other, '/data', { body: box })).data.items[0].target, 40);
  for (const bad of [{}, { app: 'haggle', v: 1, data: [] }, { app: 'haggle', v: 1, data: [['item:x', { id: 'x', name: 'a', offers: [], url: 'javascript:alert(1)' }]] }]) assert.equal((await call(other, '/data', { body: bad })).status, 400);
  assert.equal((await call(other, '/data', { method: 'DELETE' })).status, 200);
  assert.equal((await call(other, '/state')).data.items.length, 0);
});

test('the schedule calls the same shelf', async () => {
  const env = makeEnv({ SERPAPI_KEY: undefined });
  const waits = [];
  await online([], async () => { await worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); });
  assert.ok(env.map.get('ticked'));
  assert.equal(Object.values(env.map.get('feeds'))[0].note, 'Turned away (404)');
});

test('unknown stores never set a price or an alert until you trust them', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Titleist Pro V1 Golf Balls', 50, 'Golf Galaxy'], ['Titleist Pro V1 Golf Balls White', 31, 'Mega Bargain Hub'], ['Titleist Pro V1 Golf Balls Dozen', 35, 'Walmart - QuickShip'])]], async () => {
    const { data: made } = await call(env, '/items', { body: { name: PRO, target: 40 } });
    let [i] = (await call(env, `/items/${made.id}/check`, { body: {} })).data.items;
    assert.deepEqual([i.price, i.verdict.good, i.unsure.map((o) => o.store)], [50, false, ['Mega Bargain Hub', 'Walmart - QuickShip']]);
    [i] = (await call(env, '/stores', { body: { trust: 'Mega Bargain Hub' } })).data.items;
    assert.deepEqual([i.price, i.unsure.length], [31, 1]);
    [i] = (await call(env, '/stores', { body: { forget: 'mega bargain hub' } })).data.items;
    assert.equal(i.price, 50);
    [i] = (await call(env, '/stores', { body: { strict: false } })).data.items;
    assert.equal(i.price, 31);
  });
});

test('deal posts: members’ posts need a trusted seller, and each extra site is read only when asked for', async () => {
  const env = makeEnv();
  const gun = (title, store) => `<item><title>${title}</title><link>https://gun.deals/${store.length}</link><pubDate>${new Date().toUTCString()}</pubDate><description>&lt;p&gt;Price: $9&lt;/p&gt;&lt;p&gt;Store: &lt;a href="/content/x"&gt;${store}&lt;/a&gt;&lt;/p&gt;</description></item>`;
  await online([['gun.deals', `<rss>${gun('Range bag - $30', 'Brownells')}${gun('Optic - $20', 'Totally Legit Optics')}</rss>`], ['dealnews', rss(['Range bag at eBay for $5', 'https://www.dealnews.com/a'])]], async (asked) => {
    await call(env, '/feeds', { body: {} });
    assert.ok(!asked.some((a) => a.url.includes('gun.deals')));
    await call(env, '/config', { body: { interests: [{ id: 'range', name: 'Range', words: ['range bag'], finds: [], extra: 'gd' }] } });
    const { data } = await call(env, '/feeds', { body: {} });
    assert.deepEqual(data.deals.map((d) => [d.price, d.seller, d.areas[0]]), [[30, 'Brownells', 'range']]);
    assert.equal(data.dropped, 2);
  });
});

test('learning: what you tap rises, what you hide sinks, and it can be cleared or switched off', async () => {
  const env = makeEnv();
  const post = (t, n) => [t, `https://www.dealnews.com/${n}`, new Date(Date.now() - n * 60000).toUTCString()];
  await online([['sort=time', rss(post('Olight flashlight for $40', 9), post('Bath towels for $9', 1), post('Golf umbrella for $20', 2), post('Coffee maker for $30', 3), post('Fenix flashlight with holster for $60', 10))]], async () => {
    let { data } = await call(env, '/feeds', { body: {} });
    const names = (d) => d.deals.map((x) => x.title.split(' ')[0]);
    assert.ok(names(data).indexOf('Golf') < names(data).indexOf('Fenix'));
    for (let i = 0; i < 3; i++) await call(env, '/act', { body: { what: 'go', title: 'Streamlight flashlight', areas: [] } });
    await call(env, '/act', { body: { what: 'hide', title: 'Coffee maker', areas: ['food'] } });
    ({ data } = await call(env, '/state'));
    assert.ok(names(data).indexOf('Fenix') < names(data).indexOf('Coffee'));
    const fenix = data.deals.find((d) => d.title.startsWith('Fenix'));
    assert.deepEqual([fenix.like, fenix.areas.length, fenix.why], [true, 0, ['flashlight']]);
    assert.equal(data.deals.find((d) => d.title.startsWith('Bath')).like, false);
    assert.ok(data.taste.more.includes('flashlight') && data.taste.less.includes('maker'));
    assert.ok(!(await call(env, '/taste', { body: { forget: 'flashlight' } })).data.taste.more.includes('flashlight'));
    assert.equal((await call(env, '/act', { body: { what: 'toString', title: 'x' } })).status, 400);
    await call(env, '/taste', { method: 'DELETE' });
    await call(env, '/config', { body: { learn: false } });
    await call(env, '/act', { body: { what: 'track', title: 'Streamlight flashlight' } });
    assert.deepEqual((await call(env, '/state')).data.taste, { more: [], less: [] });
  });
});

test('several home airports go in one search, and a settings-only file leaves your items alone', async () => {
  const env = makeEnv();
  await online([['google_travel_explore', { destinations: [{ name: 'Denver', country: 'United States', flight_price: 90, destination_airport: { code: 'DEN' } }] }]], async (asked) => {
    const { data } = await call(env, '/config', { body: { flights: { from: 'jfk, lga EWR xx' } } });
    assert.equal(data.config.flights.from, 'JFK,LGA,EWR');
    await call(env, '/trips', { body: {} });
    assert.match(asked[0].url, /departure_id=JFK%2CLGA%2CEWR/);
    assert.equal((await call(env, '/routes', { body: { from: 'JFK,LGA', to: 'LGA', out: '2099-01-01' } })).status, 400);
    await call(env, '/items', { body: { name: PRO } });
    const { data: after } = await call(env, '/data', { body: { app: 'haggle', v: 1, data: [['config', { interests: [{ name: 'Pens', words: ['pen'], level: 1 }] }]] } });
    assert.deepEqual([after.items.length, after.config.interests[0].level], [1, 1]);
    const { data: box } = await call(env, '/data');
    assert.ok(box.data.some(([k]) => k === 'fare:JFK,LGA,EWR:week:DEN'));
    assert.equal((await call(makeEnv(), '/data', { body: box })).data.items.length, 1);
  });
});

test('only good brands are recommended, but what you track yourself is never blocked', async () => {
  const env = makeEnv();
  await online([
    ['google_shopping', shop(['ZZTORCH 990000 Lumen Flashlight', 12, 'Walmart'], ['Olight Baton Flashlight', 60, 'Walmart'], ['Streamlight MicroStream Flashlight', 35, 'Walmart'], ['Fenix PD36R Flashlight', 90, 'Walmart'])],
    ['dealnews', rss(['ZZTORCH flashlight for $9', 'https://www.dealnews.com/a'], ['Olight flashlight for $40', 'https://www.dealnews.com/b'])],
  ], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'edc', name: 'EDC', words: ['flashlight'], finds: ['flashlight'] }] } });
    await env.shelf.checkArea('edc');
    await call(env, '/feeds', { body: {} });
    const { data: made } = await call(env, '/items', { body: { name: 'ZZTORCH 990000 Lumen Flashlight', like: 'flashlight' } });
    await call(env, `/items/${made.id}/check`, { body: {} });
    let { data } = await call(env, '/state');
    assert.equal(data.items[0].price, 12);
    assert.deepEqual(data.rates[0].picks.map((p) => p.title.split(' ')[0]).sort(), ['Olight', 'Streamlight']);
    assert.equal(data.rates[0].history[0][1], 60, 'junk doesn’t drag the going rate down');
    assert.deepEqual(data.deals.map((d) => [d.brand, d.plain]).sort(), [['Olight', false], [null, true]].sort());
    ({ data } = await call(env, '/brands', { body: { avoid: 'olight' } }));
    assert.deepEqual(data.deals.map((d) => d.brand), [null]);
    ({ data } = await call(env, '/brands', { body: { like: 'ZZTORCH' } }));
    assert.equal(data.deals[0].plain, false);
    ({ data } = await call(env, '/brands', { body: { forget: 'Olight' } }));
    assert.equal(data.deals.length, 2);
  });
});

test('the first round searches each interest once, then never again however often the app opens', async () => {
  const env = makeEnv();
  const asked = [];
  let broken = true;
  await online([['google_shopping', (u) => { if (broken) return new Response('{"error":"x"}', { status: 500 }); asked.push(u.searchParams.get('q')); return shop(['Titleist Golf Balls', 40, 'Walmart']); }], ['google_travel_explore', () => { asked.push('trips'); return { destinations: [] }; }]], async () => {
    await call(env, '/config', { body: { flights: { from: 'JFK' }, interests: Array.from({ length: 7 }, (_, i) => ({ id: `a${i}`, name: `A${i}`, words: ['x'], finds: [`thing ${i}`, `other ${i}`] })) } });
    assert.equal((await call(env, '/state')).data.toStart, 8);
    assert.equal((await call(env, '/start', { body: {} })).status, 502);
    assert.equal((await call(env, '/state')).data.toStart, 7, 'a failed search keeps its place');
    broken = false;
    for (let i = 0; i < 6; i++) await call(env, '/start', { body: {} });
    assert.deepEqual(asked.sort(), ['thing 0', 'thing 1', 'thing 2', 'thing 3', 'thing 4', 'thing 5', 'thing 6', 'trips']);
    for (let i = 0; i < 20; i++) await call(env, '/state');
    await call(env, '/config', { body: { interests: [{ id: 'new', name: 'New', words: ['y'], finds: ['new thing'] }] } });
    await call(env, '/start', { body: {} });
    assert.equal(asked.length, 8);
    assert.equal((await call(env, '/state')).data.toStart, 0);
  });
  assert.equal((await call(makeEnv({ SERPAPI_KEY: undefined }), '/state')).data.toStart, 0);
});

test('the best deals come first, ahead of newer and better liked but ordinary ones', async () => {
  const env = makeEnv();
  const now = Date.now();
  const post = (id, title, hours, more = {}) => ({ id, link: `https://x.com/${id}`, title, price: 50, at: now - hours * 3600000, from: 'dn-new', text: '', ...more });
  await call(env, '/config', { body: { interests: [{ id: 'golf', name: 'Golf', words: ['golf'], finds: ['golf balls'], level: 1 }, { id: 'knives', name: 'Knives', words: ['knife'], finds: [], level: 0 }] } });
  env.map.set('posts', [post('plain', 'Titleist golf balls for $50', 1), post('pick', 'Benchmade knife for $50', 20, { from: 'dn-pick' }), post('claim', 'Callaway golf glove', 5, { was: 70 })]);
  env.map.set('area:golf', { at: now, turn: 1, rates: {}, picks: {}, finds: [{ id: 'f', title: 'TaylorMade golf balls', price: 30, was: 45, proof: 'seen', store: 'Walmart', link: 'https://x.com/f', at: now - 30 * 3600000, find: 'golf balls' }] });
  const { deals } = (await call(env, '/state')).data;
  assert.equal(deals[0].id, 'f');
  assert.equal(deals.at(-1).id, 'plain', 'newest and in a favorite interest, but not much of a deal');
  assert.equal(deals.find((d) => d.id === 'pick').badge, 'DealNews editors’ pick');
});

const DN = (title, id, more = '') => `<item><title>${title}</title><link>https://www.dealnews.com/${id}</link><pubDate>${new Date().toUTCString()}</pubDate><description>&lt;img src="https://d.dlnws.com/x.jpg"&gt;&lt;p&gt;That's &lt;b&gt;$15 less&lt;/b&gt; than elsewhere &amp;amp; ships free.&lt;/p&gt;</description>${more}</item>`;
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

test('deals carry a picture, a description and the seller, and ended ones drop off', async () => {
  const env = makeEnv();
  const feedXml = `<rss>${DN('Titleist Pro V1 golf balls', 'a', '<dealnews:retailer>Woot</dealnews:retailer><dealnews:price>39.99</dealnews:price><dealnews:curatorPick>1</dealnews:curatorPick><media:content url="https://d.dlnws.com/a.jpg?h=250&amp;w=124"/>')}${DN('Callaway golf balls for $20', 'b')}${DN('Srixon golf balls for $9', 'old', '<dealnews:expires>Mon, 01 Jan 2024 00:00:00 GMT</dealnews:expires>')}${DN('Titleist golf balls for $5', 'ebay', '<dealnews:retailer>eBay</dealnews:retailer>')}</rss>`;
  await online([['dealnews', feedXml], ['d.dlnws.com', () => new Response(PNG, { headers: { 'Content-Type': 'image/jpeg' } })]], async (asked) => {
    const { data } = await call(env, '/feeds', { body: {} });
    assert.deepEqual(data.deals.map((d) => d.id.split('/').pop()).sort(), ['a', 'b']);
    const a = data.deals.find((d) => d.id.endsWith('/a'));
    assert.deepEqual([a.price, a.seller, a.pick, a.pic, a.about], [39.99, 'Woot', true, true, 'That\'s $15 less than elsewhere & ships free.']);
    assert.ok(!JSON.stringify(data.deals).includes('dlnws'), 'the app never sees outside picture addresses');
    const res = await worker.fetch(new Request(`https://h.example.workers.dev/picture/deal/${encodeURIComponent(a.id)}`, { headers: { Authorization: `Bearer ${env.ACCESS_CODE}` } }), env);
    assert.deepEqual([res.status, res.headers.get('Content-Type'), (await res.arrayBuffer()).byteLength], [200, 'image/jpeg', 8]);
    assert.equal(asked.at(-1).url, 'https://d.dlnws.com/a.jpg?h=250&w=124');
    assert.equal((await call(env, `/picture/deal/${encodeURIComponent('https://evil.com/x.jpg')}`)).status, 404, 'only pictures it already knows');
    assert.equal((await call(env, `/picture/deal/${encodeURIComponent(a.id)}`, { code: 'nope' })).status, 401);
  });
});

test('pictures: other kinds of files are refused, and a store find without one can be filled in', async () => {
  const env = makeEnv();
  let image = {};
  await online([['google_shopping', () => shop(...['A', 'B', 'C'].map((x) => [`Titleist Golf Balls ${x}`, 30, 'Walmart', { extracted_old_price: 60, ...image }]))], ['pics.example.com', () => new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } })]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'golf', name: 'Golf', words: ['golf'], finds: ['golf balls', 'golf bag'] }] } });
    await env.shelf.checkArea('golf');
    let { data } = await call(env, '/state');
    assert.equal(data.deals[0].pic, false);
    image = { thumbnail: 'https://pics.example.com/1.svg' };
    ({ data } = await call(env, '/areas/golf', { body: { find: 'golf balls' } }));
    assert.deepEqual([data.deals.length, data.deals[0].pic, env.map.get('area:golf').turn], [3, true, 1]);
    assert.equal((await call(env, `/picture/deal/${encodeURIComponent(data.deals[0].id)}`)).status, 404);
    image = { thumbnail: 'http://localhost/x.png' };
    await call(env, '/areas/golf', { body: { find: 'golf balls' } });
    assert.equal((await call(env, '/state')).data.deals[0].pic, false);
  });
});

test('credits are paced to the renewal date, so none are wasted and none run out', async () => {
  const env = makeEnv();
  const set = async (left, days, used = 0) => { env.map.set('budget', { limit: 250, left, used, renews: new Date(Date.now() + days * DAY).toISOString().slice(0, 10), exact: Date.now(), month: new Date().toISOString().slice(0, 7), day: env.shelf.day('America/Los_Angeles') }); return (await env.shelf.budget()).perDay; };
  assert.ok([7, 8].includes(await set(250, 30)));
  assert.ok(await set(200, 10) >= 15, 'plenty left near the end is used');
  assert.equal(await set(30, 20), 1, 'nearly out slows to a trickle');
  assert.ok(await set(250, 1) <= 25, 'but never a flood');
  const same = await set(100, 10, 0); assert.equal(await set(95, 10, 5), same, 'the day’s pace doesn’t drift as it’s used');
});

test('interests share what items leave over, favorites come round sooner, and steady prices are checked less', async () => {
  const env = makeEnv();
  const a = (id, level) => ({ id, name: id, words: [id], finds: ['x'], level });
  await call(env, '/config', { body: { interests: [a('love', 1), a('okay', 0), a('meh', -1), ...Array.from({ length: 12 }, (_, i) => a(`other${i}`, 1))] } });
  const p = await env.shelf.pace();
  assert.ok(p.get('love') < p.get('okay') && p.get('okay') < p.get('meh'));
  env.map.set('area:okay', { at: 1, dry: 0 }); env.map.set('area:love', { at: 1, dry: 3 });
  const q = await env.shelf.pace();
  assert.ok(q.get('okay') < p.get('okay') && q.get('love') > p.get('love'), 'searches that find things come sooner');
  const now = Date.now(); const h = (...v) => v.map((x, i) => [`2026-12-0${i + 1}`, x]);
  const hours = (i, hist) => env.shelf.itemHours({ offers: [], ...i }, hist, now);
  assert.equal(hours({ price: 50 }, h(50, 50, 50, 50, 50, 50)), 66);
  assert.equal(hours({ price: 45 }, h(50, 50, 48, 45)), 22);
  assert.equal(hours({ price: 50, target: 46 }, h(50, 50, 50, 50, 50, 50)), 22, 'close to the target stays daily');
  assert.equal(hours({ price: 50, offers: [{ own: true, at: now }] }, h(50, 45)), 96, 'its own page is read free every day');
});

const goods = (...rows) => ({ products: rows.map(([title, price, was, more = {}], i) => ({ title, handle: `p${i}-${title.length}`, vendor: 'Big Idea Design', product_type: '', variants: [{ price: String(price), compare_at_price: was ? String(was) : null, available: true }], images: [{ src: 'https://cdn.shopify.com/a.jpg?v=1' }], ...more })) });
test('brand stores are read free: real drops, no gift listings, no sold-out sizes, and you can add your own', async () => {
  const env = makeEnv({ SERPAPI_KEY: undefined });
  let list = goods(['Elementum Folding Knife', 80], ['Praxis Folding Knife', 40, 60], ['🎁 Big Idea Design Synergy3 Knife (Special Price)', 40, 90], ['Free Gift Pouch', 20, 40], ['Sold Out Knife', 30, 90, { variants: [{ price: '30', compare_at_price: '90', available: false }] }]);
  await online([['bigidesign.com', () => list], ['shop.example.com', goods(['Olight flashlight', 30, 60, { vendor: 'Olight' }])], ['cdn.shopify.com', () => new Response(PNG, { headers: { 'Content-Type': 'image/jpeg' } })]], async (asked) => {
    await call(env, '/config', { body: { interests: [{ id: 'knives', name: 'Knives', words: ['folding knife', 'edc'], finds: [] }] } });
    let { data } = await call(env, '/feeds', { body: {} });
    assert.deepEqual(data.stores.map((s) => s.name), ['Big Idea Design'], 'only stores that suit an interest');
    assert.deepEqual(data.deals.map((d) => [d.title, d.proof, d.areas[0]]), [['Big Idea Design Praxis Folding Knife', 'store', 'knives']]);
    list = goods(['Elementum Folding Knife', 60], ['Praxis Folding Knife', 40, 60]);
    await env.shelf.tick(Date.now());
    ({ data } = await call(env, '/state'));
    assert.deepEqual(data.deals.map((d) => [d.price, d.was, d.proof]), [[60, 80, 'seen'], [40, 60, 'store']]);
    assert.equal((await call(env, `/picture/deal/${encodeURIComponent(data.deals[0].id)}`)).status, 200);
    assert.match(asked.at(-1).url, /width=640/);
    assert.equal((await call(env, '/watch', { body: { link: 'nostore.example.org' } })).status, 422);
    ({ data } = await call(env, '/watch', { body: { link: 'shop.example.com', area: 'knives' } }));
    assert.deepEqual(data.stores.map((s) => [s.host, s.own]), [['bigidesign.com', false], ['shop.example.com', true]]);
    assert.ok(data.deals.some((d) => d.title === 'Olight flashlight'));
    assert.equal((await call(env, '/watch', { body: { link: 'https://shop.example.com/x' } })).status, 400);
    assert.equal((await call(env, '/watch/shop.example.com', { method: 'DELETE' })).data.stores.length, 1);
  });
});

test('category feeds are read only for your interests, and everything in a sure one belongs to it', async () => {
  const env = makeEnv();
  await online([['c212', `<rss>${DN('Titleist Players Glove for $15', 'g')}</rss>`], ['dealnews', rss(['Bath mat for $9', 'https://www.dealnews.com/z'])]], async (asked) => {
    await call(env, '/config', { body: { interests: [{ id: 'golf', name: 'Golf', words: ['golf'], finds: [] }] } });
    const { data } = await call(env, '/feeds', { body: {} });
    assert.deepEqual(data.deals.find((d) => d.title.startsWith('Titleist')).areas, ['golf']);
    assert.ok(asked.some((x) => x.url.includes('/c212/')) && !asked.some((x) => x.url.includes('/c436/')));
    const n = asked.length;
    await call(env, '/feeds', { body: {} });
    assert.ok(!asked.slice(n).some((x) => x.url.includes('/c212/')), 'not again for a few hours');
  });
});

test('just say it: clear names are tracked at once, vague ones give choices, and either way it’s one search', async () => {
  const env = makeEnv();
  const pods = shop(['Apple AirPods Pro 3 Wireless Earbuds with Charging Case', 219, 'Best Buy'], ['Apple AirPods Pro 3', 199, 'Walmart'], ['Apple AirPods Pro 3', 90, 'Shady Outlet Zone'], ['Silicone Case for AirPods Pro 3', 9, 'Walmart'], ['Apple AirPods Pro 2', 149, 'Walmart']);
  const lights = shop(['Olight Baton 4 Flashlight', 70, 'Walmart', { thumbnail: 'https://p.example.com/1.jpg' }], ['Streamlight MicroStream Flashlight', 35, 'Walmart'], ['ZZTORCH Flashlight', 9, 'Walmart']);
  await online([['google_shopping', (u) => (/airpods/i.test(u.searchParams.get('q')) ? pods : /flashlight/.test(u.searchParams.get('q')) ? lights : { shopping_results: [] })], ['p.example.com', () => new Response(PNG, { headers: { 'Content-Type': 'image/jpeg' } })]], async (asked) => {
    await call(env, '/config', { body: { interests: [{ id: 'tech', name: 'Tech', words: ['airpods'], finds: [] }] } });
    let { data } = await call(env, '/find', { body: { q: 'Track airpods pro 3 under $200.' } });
    const item = data.items[0];
    assert.deepEqual([item.name, item.target, item.price, item.area, item.offers.length, data.id], ['AirPods Pro 3', 200, 199, 'tech', 2, item.id]);
    assert.equal(asked.length, 1);
    ({ data } = await call(env, '/find', { body: { q: 'AirPods Pro 3' } }));
    assert.deepEqual([data.already, data.items.length, asked.length], [true, 1, 1]);
    ({ data } = await call(env, '/find', { body: { q: 'a flashlight' } }));
    assert.deepEqual([data.choices.map((c) => c.name.split(' ')[0]), data.config], [['Olight', 'Streamlight', 'ZZTORCH'], undefined]);
    assert.equal((await call(env, `/picture/find/${encodeURIComponent(data.choices[0].id)}`)).status, 200);
    const before = asked.length;
    ({ data } = await call(env, '/items', { body: { name: data.choices[0].name, from: data.from } }));
    assert.equal(data.items.find((i) => i.id === data.id).price, 70);
    assert.equal(asked.length, before, 'picking one uses the results it already has');
    assert.deepEqual((await call(env, '/find', { body: { q: 'xyzzy gizmo' } })).data.choices, []);
    assert.equal((await call(env, '/find', { body: { q: 'a' } })).status, 400);
  });
});

const amz = (...rows) => ({ organic_results: rows.map(([asin, title, price, more = {}]) => ({ asin, title, price: `$${price}`, extracted_price: price, link: 'https://www.amazon.com/sspa/click?x', thumbnail: 'https://m.media-amazon.com/images/I/a.jpg', rating: 4.7, reviews: 900, ...more })) });
test('Amazon takes turns with the other stores, counts only what Amazon sells, and costs no extra searches', async () => {
  const env = makeEnv();
  let store = 249;
  const start = noon() + DAY;
  await online([['engine=amazon', () => amz(['B0AAAAAAA1', 'AirPods Pro 3 Wireless Earbuds', 199, { brand: 'Apple' }], ['B0AAAAAAA2', 'Apple AirPods Pro 2', 149], ['B0AAAAAAA3', 'Silicone Case for AirPods Pro 3', 9])], ['google_shopping', () => shop(['Apple AirPods Pro 3', store, 'Best Buy'])], ['dealnews', rss()]], async (asked) => {
    const turns = () => asked.filter((a) => a.url.includes('serpapi.com/search')).map((a) => new URL(a.url).searchParams.get('engine'));
    await call(env, '/config', { body: { interests: [] } });
    const { data } = await at(start, () => call(env, '/find', { body: { q: 'Apple AirPods Pro 3' } }));
    const id = data.id;
    assert.equal(data.items[0].price, 249);
    await at(start + 3 * 3600000, () => env.shelf.tick(Date.now()));
    assert.deepEqual(turns().slice(0, 2), ['google_shopping', 'amazon'], 'a new item gets its Amazon check within hours');
    const said = new URL(asked.find((a) => a.url.includes('engine=amazon')).url).searchParams;
    assert.deepEqual([said.get('emi'), said.get('k'), said.has('gl')], ['ATVPDKIKX0DER', 'Apple AirPods Pro 3', false]);
    let item = (await at(start + 4 * 3600000, () => call(env, '/state'))).data.items[0];
    assert.deepEqual(item.offers.map((o) => [o.store, o.price]), [['Amazon', 199], ['Best Buy', 249]]);
    assert.equal(item.offers[0].link, 'https://www.amazon.com/dp/B0AAAAAAA1?smid=ATVPDKIKX0DER');
    store = 229;
    for (let d = 1; d < 9; d++) for (let h = 0; h < 8; h++) await at(start + d * DAY + h * 3 * 3600000, () => env.shelf.tick(Date.now()));
    const checks = turns().filter((_, i) => i > 1);
    const both = [checks.filter((e) => e === 'amazon').length, checks.filter((e) => e === 'google_shopping').length];
    assert.ok(both[0] >= 2 && both[1] >= 2 && both[0] + both[1] <= 10, both.join());
    item = (await at(start + 9 * DAY, () => call(env, '/state'))).data.items[0];
    assert.deepEqual(item.offers.map((o) => [o.store, o.price]), [['Amazon', 199], ['Best Buy', 229]]);
    assert.ok(id === item.id);
  });
});

test('trouble at Amazon never holds up the other stores, and one with nothing is asked less', async () => {
  const env = makeEnv();
  let down = true;
  await online([['engine=amazon', () => (down ? new Response('{}', { status: 500 }) : { organic_results: [] })], ['google_shopping', shop(['Benchmade Bugout 535', 180, 'BladeHQ'])], ['dealnews', rss()]], async () => {
    await call(env, '/config', { body: { interests: [] } });
    const { data } = await call(env, '/items', { body: { name: 'Benchmade Bugout 535', like: '' } });
    await call(env, `/items/${data.id}/check`, { body: {} });
    await assert.rejects(env.shelf.checkItem(data.id));
    const item = () => env.map.get(`item:${data.id}`);
    assert.equal(item().price, 180, 'the price it had stays');
    assert.ok(item().sides.amazon.at);
    down = false;
    assert.equal(env.shelf.nextSide({ ...item(), sides: { stores: { at: Date.now() - DAY }, amazon: { at: Date.now() - 3 * DAY, miss: 2 } } }), 'stores');
    assert.equal(env.shelf.nextSide({ ...item(), sides: { stores: { at: Date.now() - DAY }, amazon: { at: Date.now() - 9 * DAY, miss: 2 } } }), 'amazon');
  });
});

test('Amazon links are understood without reading the page', async () => {
  const env = makeEnv();
  await online([], async (asked) => {
    const got = (await call(env, '/page', { body: { url: 'https://www.amazon.com/Apple-AirPods-Pro-3/dp/B0AAAAAAA1/ref=sr_1_1' } })).data;
    assert.deepEqual([got.title, got.store, got.known, got.price], ['Apple AirPods Pro 3', 'Amazon', true, null]);
    assert.equal((await call(env, '/page', { body: { url: 'https://www.amazon.com/dp/B0AAAAAAA1' } })).data.title, null);
    const { data } = await call(env, '/items', { body: { name: 'Apple AirPods Pro 3', url: 'https://www.amazon.com/dp/B0AAAAAAA1', wide: false } });
    assert.equal(data.items[0].wide, true);
    assert.equal(asked.length, 0);
  });
});

test('an interest set to include pre-owned keeps used listings in its searches', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Pre-Owned Rolex Datejust Mens Watch', 6000, 'Chrono24', { second_hand_condition: 'used', extracted_old_price: 9000 }])]], async () => {
    for (const [used, found] of [[false, 0], [true, 1]]) {
      env.map.clear();
      await call(env, '/config', { body: { interests: [{ id: 'lux', name: 'Luxury', words: ['rolex'], finds: ['rolex datejust'], used }] } });
      await env.shelf.checkArea('lux');
      assert.equal((await call(env, '/state')).data.deals.length, found, `used: ${used}`);
    }
  });
});

test('an interest with a budget leaves out anything over it', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Seiko Automatic Watch A', 200, 'Macy\'s', { extracted_old_price: 400 }], ['Seiko Automatic Watch B', 900, 'Macy\'s', { extracted_old_price: 1800 }])]], async () => {
    for (const [max, found] of [[null, [200, 900]], [500, [200]]]) {
      env.map.clear();
      await call(env, '/config', { body: { interests: [{ id: 'watches', name: 'Watches', words: ['watch'], finds: ['seiko automatic watch'], max }] } });
      await env.shelf.checkArea('watches');
      assert.deepEqual((await call(env, '/state')).data.deals.map((d) => d.price).sort((a, b) => a - b), found);
    }
  });
});

test('an interest inside another shows under it and keeps its own budget', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Omega Seamaster Watch', 6000, 'Chrono24', { extracted_old_price: 9000 }])]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'watches', name: 'Watches', words: ['watch'], finds: [], max: 5000 }, { id: 'lux', name: 'Omega', words: ['omega'], finds: ['omega seamaster'], in: 'watches' }] } });
    await env.shelf.checkArea('lux');
    const { deals, rates } = (await call(env, '/state')).data;
    assert.deepEqual(deals.map((d) => d.areas), [['watches']]);
    assert.ok(rates.every((r) => r.area === 'watches'));
  });
});

test('words an interest leaves out also remove deals already found for it', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Spyderco Folding Knife', 40, 'BladeHQ', { extracted_old_price: 80 }])]], async () => {
    const knives = { id: 'knives', name: 'Knives', words: ['folding knife'], finds: ['folding knife'] };
    await call(env, '/config', { body: { interests: [knives] } });
    await env.shelf.checkArea('knives');
    assert.equal((await call(env, '/state')).data.deals.length, 1);
    await call(env, '/config', { body: { interests: [{ ...knives, skip: ['spyderco'] }] } });
    assert.equal((await call(env, '/state')).data.deals.length, 0);
  });
});

test('a brand you never want is gone from every interest, search and list, and no search is spent on it', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Kizer Folding Knife', 40, 'BladeHQ', { extracted_old_price: 80 }], ['Leatherman Wave Multitool', 60, 'BladeHQ', { extracted_old_price: 120 }], ['SOG PowerPint Multitool', 30, 'BladeHQ', { extracted_old_price: 60 }])], ['dealnews.com', rss(['SOG Multitool for $20', 'https://www.dealnews.com/a'], ['SOG Socks for $9', 'https://www.dealnews.com/b'])]], async (asked) => {
    await call(env, '/config', { body: { interests: [{ id: 'edc', name: 'EDC', words: ['multitool'], finds: ['multitool'] }, { id: 'knives', name: 'Knives', words: ['sog'], finds: ['sog knife'] }] } });
    await env.shelf.checkArea('edc');
    await call(env, '/feeds', { body: {} });
    assert.ok((await call(env, '/state')).data.deals.filter((d) => /sog/i.test(d.title)).length >= 2);
    const { data } = await call(env, '/config', { body: { brands: { strict: true, liked: [], avoided: ['SOG'] } } });
    assert.deepEqual(data.deals.map((d) => d.title), ['Leatherman Wave Multitool']);
    assert.equal(data.toStart, 0);
    const before = asked.length;
    await env.shelf.checkArea('knives');
    assert.equal(asked.length, before);
  });
});

test('a search for one brand doesn’t let another brand in by its type', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Benchmade Bugout Knife', 120, 'BladeHQ', { extracted_old_price: 180 }], ['Smith & Wesson Border Guard Folding Knife', 18, 'BladeHQ', { extracted_old_price: 38 }], ['Smith & Wesson Assisted Knife', 18, 'BladeHQ', { extracted_old_price: 38 }])]], async () => {
    await call(env, '/config', { body: { interests: [{ id: 'knives', name: 'Knives', words: ['benchmade'], finds: ['benchmade folding knife'], kinds: [{ name: 'Folding', words: ['benchmade'] }] }] } });
    await env.shelf.checkArea('knives');
    assert.deepEqual((await call(env, '/state')).data.deals.filter((d) => d.areas.length).map((d) => d.title), ['Benchmade Bugout Knife']);
  });
});

test('an interest with types only takes deals that are one of them, and says which', async () => {
  const env = makeEnv();
  const knives = { id: 'edc', name: 'EDC', words: ['flashlight', 'olight', 'leatherman'], finds: ['olight flashlight'], kinds: [{ name: 'Lights', words: ['flashlight'] }, { name: 'Tools', words: ['multitool'] }] };
  await online([['google_shopping', shop(['Olight Baton 4 Flashlight', 40, 'BladeHQ', { extracted_old_price: 80 }])], ['dealnews.com', rss(['Leatherman Wave Multitool with flashlight for $80', 'https://www.dealnews.com/a'], ['Leatherman Leather Belt for $20', 'https://www.dealnews.com/b'])]], async () => {
    await call(env, '/config', { body: { interests: [knives, { id: 'more', name: 'More', words: ['zzz'], finds: [], in: 'edc', kinds: [{ name: 'X', words: ['zzz'] }] }] } });
    await env.shelf.checkArea('edc');
    await call(env, '/feeds', { body: {} });
    const { deals, rates, config } = (await call(env, '/state')).data;
    const by = (w) => deals.find((d) => d.title.includes(w));
    assert.deepEqual([by('Baton').areas, by('Baton').kinds], [['edc'], ['edc/Lights']]);
    assert.deepEqual([by('Wave').areas, by('Wave').kinds], [['edc'], ['edc/Tools']], 'what comes with it isn’t what it is');
    assert.deepEqual([by('Belt').areas, by('Belt').stray, by('Belt').like], [[], true, false]);
    assert.ok(rates.every((r) => r.kind === 'edc/Lights'));
    assert.deepEqual(config.interests[0].kinds, knives.kinds);
  });
});

test('Chrono24 and Jomashop set prices for a watch, but used listings still don’t', async () => {
  const env = makeEnv();
  await online([['google_shopping', shop(['Seiko 5 Sports SRPD55 Automatic Watch', 275, 'Macy\'s'], ['Seiko 5 Sports SRPD55 Automatic Watch', 228, 'Jomashop'], ['Seiko 5 Sports SRPD55 Automatic Watch', 235, 'Chrono24.com - Dealer'], ['Seiko 5 Sports SRPD55 Automatic Watch', 190, 'Chrono24', { second_hand_condition: 'used' }])]], async () => {
    const { data: made } = await call(env, '/items', { body: { name: 'Seiko 5 Sports SRPD55 Automatic Watch' } });
    const [i] = (await call(env, `/items/${made.id}/check`, { body: {} })).data.items;
    assert.equal(i.price, 228);
    assert.deepEqual(i.offers.map((o) => o.store).sort(), ['Chrono24.com - Dealer', 'Jomashop', 'Macy\'s']);
  });
});
