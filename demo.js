// Made-up sample data, shown until your helper is connected. The stores and every price here are invented.
const HOUR_MS = 3600000;
const dayAgo = (n) => new Date(Date.now() - n * 24 * HOUR_MS).toLocaleDateString('en-CA');
const inDays = (n) => dayAgo(-n);
// [days ago, price] pairs become a daily history.
const daily = (...marks) => { const out = []; for (let d = marks[0][0]; d >= 0; d--) out.push([dayAgo(d), marks.filter(([n]) => n >= d).at(-1)[1]]); return out; };
const link = 'https://example.com/';

export function sampleState() {
  const now = Date.now();
  const offer = (store, price, hours = 3, more = {}) => ({ title: 'Sample listing', store, price, link, known: true, at: now - hours * HOUR_MS, ...more });
  const other = (title, store, price, rating, reviews) => ({ title, store, price, rating, reviews, link, brand: null, at: now - 30 * HOUR_MS });
  const item = (id, name, area, price, history, verdict, offers, similar, more = {}) => ({ id, name, area, price, history, verdict, offers, unsure: [], similar, added: now, url: null, like: 'golf balls', target: null, used: false, quiet: false, wide: true, searched: now, pic: true, ...more });
  const trip = (code, name, country, price, out, len, stops, minutes, airline, verdict = { good: false, why: 'usual', text: 'About the usual price', usual: price, seen: 9 }) => ({ code, name, country, price, out: inDays(out), back: inDays(out + len), stops, minutes, airline, link, length: 'week', pic: true, verdict });
  const deal = (id, title, price, areas, hours, more = {}) => ({ id, title, price, areas, link, at: now - hours * HOUR_MS, source: 'DealNews', seller: null, brand: null, plain: false, pick: false, badge: null, pic: true, about: 'A short description from the deal post shows here, so you know what it is before you open it.', find: null, like: false, why: null, ...more });
  return {
    now, enough: 4, ticked: now - 2 * HOUR_MS, trouble: null, toStart: 0, dropped: 3, unbranded: 1, ready: { search: true, push: false },
    config: {
      interests: [
        { id: 'golf', name: 'Golf', words: ['golf', 'titleist', 'callaway', 'taylormade', 'rangefinder', 'putter', 'wedge'], finds: ['golf balls dozen', 'golf rangefinder'], skip: [], level: 0, extra: null },
        { id: 'gym', name: 'Gym', words: ['dumbbell', 'barbell', 'kettlebell', 'weight bench'], finds: ['adjustable dumbbells'], skip: [], level: 0, extra: null },
        { id: 'food', name: 'Food', words: ['protein powder', 'whey', 'creatine', 'air fryer', 'coffee'], finds: ['whey protein powder 5 lb'], skip: [], level: 0, extra: null },
        { id: 'tech', name: 'Tech', words: ['iphone', 'airpods', 'headphones', 'usb-c'], finds: ['wireless earbuds'], skip: [], level: 0, extra: null },
      ],
      flights: { from: 'LAX', lengths: ['weekend', 'week'], vibe: 'any', nonstop: false, underHome: 120, underAbroad: 450 }, alerts: { items: true, flights: true, deals: false }, learn: true, stores: { strict: true, trusted: [] }, brands: { strict: true, liked: [], avoided: [] }, zone: 'America/Los_Angeles',
    },
    items: [
      item('s1', 'Tour golf balls, 1 dozen', 'golf', 41.99, daily([62, 54.99], [48, 49.99], [40, 54.99], [17, 51.99], [9, 54.99], [1, 41.99]), { good: true, why: 'low', text: 'Lowest seen, 24% under usual', usual: 54.99, low: 49.99, seen: 62, off: 24 }, [offer('Fairway Shop', 41.99), offer('Big Green Sports', 49.99), offer('Clubhouse Direct', 54.99, 26)], [other('Soft urethane golf balls, 12 pack', 'Fairway Shop', 29.99, 4.6, 812), other('Three piece distance golf balls, dozen', 'Big Green Sports', 32.5, 4.4, 240)], { target: 45, unsure: [{ title: 'Sample listing', store: 'Unknown Bargain Outlet', price: 22.5, link, at: now }] }),
      item('s2', 'Adjustable dumbbells, 52 lb pair', 'gym', 329, daily([44, 399], [30, 379], [12, 349], [4, 329]), { good: false, why: 'dip', text: '6% under usual', usual: 349, low: 349, seen: 44, off: 6 }, [offer('Iron House', 329, 5), offer('Garage Gym Supply', 379)], [other('Dial dumbbells, 50 lb pair', 'Garage Gym Supply', 249, 4.5, 1330)], { target: 299, like: 'adjustable dumbbells' }),
      item('s3', 'Vanilla whey protein, 5 lb', 'food', 74.5, daily([28, 69.99], [6, 74.5]), { good: false, why: 'high', text: '6% over usual', usual: 69.99, low: 69.99, seen: 28, off: -6 }, [offer('Supplement Barn', 74.5, 8)], [], { like: 'whey protein' }),
      item('s4', 'Noise canceling headphones', 'tech', 248, daily([2, 248]), { good: false, why: 'new', text: 'Learning the usual price', usual: 248, low: 248, seen: 2 }, [offer('Sound Corner', 248, 1)], [], { like: 'headphones' }),
    ],
    routes: [{ id: 'r1', from: 'LAX', leaves: 'LAX', to: 'HNL', name: 'Honolulu', out: inDays(75), back: inDays(82), price: 287, airline: 'Sample Air', stops: 0, minutes: 345, level: 'low', range: [340, 520], target: null, nonstop: true, quiet: false, past: false, added: now, searched: now - 4 * HOUR_MS, none: false, link, history: daily([58, 412], [40, 388], [21, 436], [10, 361], [2, 287]), verdict: { good: true, why: 'low', text: 'Low. Usually $340 to $520', usual: 412, low: 361, seen: 58 } }],
    trips: {
      weekend: { at: now - 20 * HOUR_MS, from: 'LAX', vibe: 'any', rows: [trip('LAS', 'Las Vegas', 'United States', 58, 24, 2, 0, 70, 'Sample Air'), trip('DEN', 'Denver', 'United States', 96, 31, 3, 0, 145, 'Sample Air', { good: true, why: 'target', text: 'Under your $120', usual: 148, seen: 9 })] },
      week: { at: now - 5 * HOUR_MS, from: 'LAX', vibe: 'any', rows: [trip('SJD', 'Cabo San Lucas', 'Mexico', 219, 48, 7, 0, 155, 'Sample Air'), trip('YVR', 'Vancouver', 'Canada', 176, 62, 7, 0, 180, 'Sample Air', { good: true, why: 'low', text: 'Lowest seen, 27% under usual', usual: 241, seen: 9 }), trip('LIM', 'Lima', 'Peru', 438, 70, 7, 1, 640, 'Sample Air', { good: true, why: 'target', text: 'Under your $450', usual: 566, seen: 9 }), trip('HND', 'Tokyo', 'Japan', 684, 81, 7, 0, 700, 'Sample Air'), trip('JFK', 'New York', 'United States', 214, 40, 7, 0, 320, 'Sample Air')] },
    },
    rates: [{ area: 'golf', name: 'golf balls dozen', history: [[dayAgo(40), 36], [dayAgo(20), 34], [dayAgo(2), 32]], picks: [other('Soft urethane golf balls, 12 pack', 'Fairway Shop', 29.99, 4.6, 812)] }, { area: 'golf', name: 'golf rangefinder', history: [[dayAgo(12), 189]], picks: [] }, { area: 'gym', name: 'adjustable dumbbells', history: [[dayAgo(30), 268], [dayAgo(3), 271]], picks: [] }],
    deals: [
      deal('d1', 'Slope rangefinder with magnet', 119, ['golf'], 9, { was: 159, proof: 'seen', source: 'Fairway Shop' }),
      deal('d3', '300 lb. Olympic barbell and plate set', 279, ['gym'], 6, { was: 499, proof: 'store', source: 'Iron House' }),
      deal('d4', '6-quart air fryer for $48', 48, ['food'], 11, { pick: true, badge: 'DealNews editors’ pick' }),
      deal('d2', 'Golf polos, two for $40 + free shipping', 40, ['golf'], 2),
      deal('d5', 'USB-C chargers and cables, up to 60% off', null, ['tech'], 14),
      deal('d7', 'Rechargeable pocket flashlight and pen set', 34, [], 4, { like: true, why: ['flashlight', 'pocket'] }),
      deal('d6', 'Winter jackets from $35', 35, [], 5, { plain: true }),
    ],
    fares: [{ id: 'f1', title: 'Sample Air: Los Angeles – Oslo, Norway. $451 (Basic Economy) / $561 (Regular Economy). Roundtrip', price: 451, link, at: now - 7 * HOUR_MS, text: '', local: true }],
    alerts: [{ id: 'a1', at: now - 26 * HOUR_MS, seen: false, kind: 'item', ref: 's1', title: 'Tour golf balls, 1 dozen: $41.99', text: 'At your target at Fairway Shop', link }, { id: 'a2', at: now - 50 * HOUR_MS, seen: true, kind: 'route', ref: 'r1', title: 'LAX to Honolulu: $287', text: 'Low. Usually $340 to $520', link }],
    taste: { more: ['flashlight', 'pocket', 'rangefinder'], less: ['jacket'] },
    budget: { areaDays: 5, limit: 250, left: 183, perDay: 7, used: 4, day: dayAgo(0), month: dayAgo(0).slice(0, 7), exact: now }, feeds: [{ name: 'DealNews, newest', at: now - 2 * HOUR_MS, ok: true, count: 40 }, { name: 'The Flight Deal, Los Angeles', at: now - 2 * HOUR_MS, ok: true, count: 10 }],
  };
}

export const samplePicture = async () => `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#fff"/><g fill="none" stroke="#8a949c" stroke-width="5"><rect x="140" y="50" width="120" height="90" rx="10"/><path d="M140 120l34-32 28 26 20-16 38 34"/><circle cx="226" cy="76" r="9"/></g><text x="200" y="180" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#525b63">Product photo goes here</text></svg>')}`;

// Lets you try the buttons. Nothing is saved, and nothing is looked up.
export async function sampleApi(app, path, body, method) {
  const s = structuredClone(app.state);
  const [, kind, id, act] = path.split('/');
  if (path === '/act') return { ok: true };
  if (path === '/taste') s.taste = body ? { more: s.taste.more.filter((w) => w !== body.forget), less: s.taste.less.filter((w) => w !== body.forget) } : { more: [], less: [] };
  else if (path === '/brands') { const b = s.config.brands; if ('strict' in body) b.strict = body.strict; for (const n of [body.like, body.avoid, body.forget]) { b.liked = b.liked.filter((x) => x !== n); b.avoided = b.avoided.filter((x) => x !== n); } if (body.like) b.liked.push(body.like); if (body.avoid) b.avoided.push(body.avoid); }
  else if (path === '/stores') { const t = s.config.stores; if ('strict' in body) t.strict = body.strict; if (body.trust) t.trusted.push(body.trust); if (body.forget) t.trusted = t.trusted.filter((x) => x !== body.forget); if (body.trust) s.items.forEach((i) => { i.unsure = i.unsure.filter((o) => o.store !== body.trust); }); }
  else if (path === '/seen') s.alerts.forEach((a) => { a.seen = true; });
  else if (path === '/hide') s.deals = s.deals.filter((d) => d.id !== body.id);
  else if (method === 'DELETE' && id) s[kind] = s[kind].filter((x) => x.id !== id);
  else if (kind === 'items' && act === 'not') { const i = s.items.find((x) => x.id === id); i.similar = i.similar.filter((o) => o.title !== body.title); }
  else if (path !== '/state') throw new Error('This is the sample. Connect your helper in Settings to do that for real.');
  return s;
}
