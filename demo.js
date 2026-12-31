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
  const item = (id, name, area, price, history, verdict, offers, similar, more = {}) => ({ id, name, area, price, history, verdict, offers, unsure: [], similar, added: now, url: null, like: 'golf balls', target: null, used: false, quiet: false, wide: true, searched: now, sides: { stores: { at: now }, amazon: { at: now - 26 * HOUR_MS } }, pic: true, ...more });
  const trip = (code, name, country, price, out, len, stops, minutes, airline, verdict = { good: false, why: 'usual', text: 'About the usual price', usual: price, seen: 9 }) => ({ code, name, country, price, out: inDays(out), back: inDays(out + len), stops, minutes, airline, link, length: 'week', pic: true, verdict });
  const deal = (id, title, price, areas, hours, more = {}) => ({ id, title, price, areas, link, at: now - hours * HOUR_MS, source: 'DealNews', seller: null, brand: null, plain: false, pick: false, badge: null, pic: true, worth: 1, about: 'A short description from the deal post shows here, so you know what it is before you open it.', find: null, like: false, why: null, terms: null, sale: false, kinds: [], ...more });
  return {
    now, enough: 4, ticked: now - 2 * HOUR_MS, trouble: null, toStart: 0, stores: [{ host: 'www.example.com', name: 'Sample Knife Co.', own: false, at: now - 6 * HOUR_MS, note: null, areas: ['gym'] }], every: { golf: 2.1, gym: 4.2, food: 8, tech: 4 }, dropped: 3, unbranded: 1, ready: { search: true, push: false },
    config: {
      interests: [
        { id: 'golf', name: 'Golf', words: ['golf', 'titleist', 'callaway', 'taylormade', 'rangefinder', 'putter', 'wedge'], finds: ['golf balls dozen', 'golf rangefinder'], skip: [], level: 0, extra: null, kinds: [{ name: 'Golf balls', words: ['ball'] }, { name: 'Rangefinders', words: ['rangefinder'] }, { name: 'Clubs', words: ['wedge', 'putter'] }, { name: 'Clothes', words: ['polo', 'shoe'] }] },
        { id: 'gym', name: 'Gym', words: ['dumbbell', 'barbell', 'kettlebell', 'weight bench'], finds: ['adjustable dumbbells'], skip: [], level: 0, extra: null, kinds: [] },
        { id: 'food', name: 'Food', words: ['protein powder', 'whey', 'creatine', 'air fryer', 'coffee'], finds: ['whey protein powder 5 lb'], skip: [], level: 0, extra: null, kinds: [{ name: 'Protein and creatine', words: ['protein', 'whey', 'creatine'] }, { name: 'Appliances', words: ['air fryer', 'coffee'] }] },
        { id: 'tech', name: 'Tech', words: ['iphone', 'airpods', 'headphones', 'usb-c'], finds: ['wireless earbuds'], skip: [], level: 0, extra: null, kinds: [] },
      ],
      flights: { from: 'LAX', lengths: ['weekend', 'week'], vibe: 'any', nonstop: false, underHome: 120, underAbroad: 450 }, alerts: { items: true, flights: true, deals: false }, learn: true, stores: { strict: true, trusted: [] }, brands: { strict: true, liked: [], avoided: [] }, watch: [], zone: 'America/Los_Angeles',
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
    rates: [{ area: 'golf', kind: 'golf/Golf balls', name: 'golf balls dozen', history: [[dayAgo(40), 36], [dayAgo(20), 34], [dayAgo(2), 32]], picks: [other('Soft urethane golf balls, 12 pack', 'Fairway Shop', 29.99, 4.6, 812)] }, { area: 'golf', kind: 'golf/Rangefinders', name: 'golf rangefinder', history: [[dayAgo(12), 189]], picks: [] }, { area: 'gym', kind: null, name: 'adjustable dumbbells', history: [[dayAgo(30), 268], [dayAgo(3), 271]], picks: [] }],
    deals: [
      deal('d1', 'Slope rangefinder with magnet', 119, ['golf'], 9, { kinds: ['golf/Rangefinders'], worth: 8, was: 159, proof: 'seen', source: 'Fairway Shop' }),
      deal('d3', '300 lb. Olympic barbell and plate set', 279, ['gym'], 6, { worth: 4, was: 499, proof: 'store', source: 'Iron House' }),
      deal('d4', '6-quart air fryer', 48, ['food'], 11, { pick: true, was: 80, proof: 'post', badge: 'DealNews editors’ pick' }),
      deal('d2', 'Moisture wicking golf polos', 40, ['golf'], 2, { terms: 'Two for $40', was: 55, proof: 'post', low: true }),
      deal('d5', 'USB-C chargers and cables: up to 60% off', null, ['tech'], 14, { sale: true }),
      deal('d8', 'Wireless earbuds with charging case', 59, ['tech'], 8),
      deal('d7', 'Rechargeable pocket flashlight and pen set', 34, [], 4, { like: true, why: ['flashlight', 'pocket'] }),
      deal('d9', 'Folding pocket knife, S35VN', 98, ['tech'], 20, { was: 150, proof: 'store', source: 'Sample Knife Co.', seller: 'Sample Knife Co.' }),
      deal('d10', 'Creatine monohydrate, 500 g', 19, ['food'], 13, { kinds: ['food/Protein and creatine'], was: 32, proof: 'post', terms: 'Free shipping w/ $35', seller: 'Supplement Barn' }),
      deal('d11', 'Forged pitching wedge, 56 degree', 84, ['golf'], 26, { kinds: ['golf/Clubs'], was: 140, proof: 'seen', source: 'Big Green Sports', worth: 9 }),
      deal('d6', 'Winter jacket', 35, [], 5, { plain: true }),
    ],
    fares: [{ id: 'f2', title: 'Sample Pacific: Los Angeles – Seoul, South Korea. $612. Roundtrip', price: 612, link, at: now - 11 * HOUR_MS, text: '', local: true, about: null, pic: false }, { id: 'f3', title: 'Sample Air: Los Angeles – Chicago (and vice versa). $138 (Basic Economy) / $208 (Regular Economy). Roundtrip', price: 138, link, at: now - 15 * HOUR_MS, text: '', local: true }, { id: 'f1', title: 'Sample Air: Los Angeles – Oslo, Norway. $451 (Basic Economy) / $561 (Regular Economy). Roundtrip', price: 451, link, at: now - 7 * HOUR_MS, text: '', local: true }],
    alerts: [{ id: 'a0', at: now - 3 * HOUR_MS, seen: false, kind: 'deal', title: '4 new deals in your interests', text: '', deals: [['d4', '6-quart air fryer', 48], ['d10', 'Creatine monohydrate, 500 g', 19], ['d2', 'Moisture wicking golf polos', 40], ['d8', 'Wireless earbuds with charging case', 59]].map(([id, title, price]) => ({ id, title, price, link, at: now - 3 * HOUR_MS, source: 'DealNews', areas: [], pic: true })) }, { id: 'a1', at: now - 26 * HOUR_MS, seen: false, kind: 'item', ref: 's1', title: 'Tour golf balls, 1 dozen: $41.99', text: 'At your target at Fairway Shop', link }, { id: 'a2', at: now - 50 * HOUR_MS, seen: true, kind: 'route', ref: 'r1', title: 'LAX to Honolulu: $287', text: 'Low. Usually $340 to $520', link }],
    taste: { more: ['flashlight', 'pocket', 'rangefinder'], less: ['jacket'] },
    budget: { renews: inDays(19), limit: 250, left: 183, perDay: 7, used: 4, day: dayAgo(0), month: dayAgo(0).slice(0, 7), exact: now }, feeds: [{ name: 'DealNews, newest', at: now - 2 * HOUR_MS, ok: true, count: 40 }, { name: 'The Flight Deal, Los Angeles', at: now - 2 * HOUR_MS, ok: true, count: 10 }],
  };
}

// Simple drawings stand in for product photos.
const ART = {
  golf: '<circle cx="200" cy="112" r="66" fill="#f4f6f7" stroke="#b9c2c9" stroke-width="4"/><g fill="#cdd5da"><circle cx="180" cy="90" r="6"/><circle cx="204" cy="82" r="6"/><circle cx="226" cy="98" r="6"/><circle cx="190" cy="114" r="6"/><circle cx="216" cy="122" r="6"/><circle cx="176" cy="134" r="6"/><circle cx="202" cy="146" r="6"/></g>',
  scope: '<rect x="122" y="74" width="156" height="82" rx="20" fill="#2f3a42"/><circle cx="158" cy="115" r="25" fill="#8fb7cf" stroke="#12161a" stroke-width="6"/><circle cx="224" cy="115" r="16" fill="#8fb7cf" stroke="#12161a" stroke-width="5"/><rect x="190" y="62" width="34" height="13" rx="5" fill="#e0692c"/>',
  bell: '<rect x="150" y="104" width="100" height="18" rx="6" fill="#8a949c"/><g fill="#2f3a42"><rect x="112" y="66" width="20" height="94" rx="6"/><rect x="134" y="78" width="16" height="70" rx="5"/><rect x="250" y="78" width="16" height="70" rx="5"/><rect x="268" y="66" width="20" height="94" rx="6"/></g>',
  tub: '<rect x="154" y="66" width="92" height="112" rx="12" fill="#2f3a42"/><rect x="146" y="50" width="108" height="24" rx="7" fill="#12161a"/><rect x="154" y="100" width="92" height="46" fill="#d9a441"/>',
  phones: '<path d="M138 130v-22a62 62 0 0 1 124 0v22" fill="none" stroke="#2f3a42" stroke-width="13"/><rect x="122" y="118" width="34" height="56" rx="15" fill="#12161a"/><rect x="244" y="118" width="34" height="56" rx="15" fill="#12161a"/>',
  light: '<rect x="116" y="98" width="118" height="30" rx="8" fill="#2f3a42"/><path d="M234 92h34a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8h-34z" fill="#12161a"/><path d="M280 100l24-14v54l-24-14z" fill="#f3dd8a"/>',
  fryer: '<rect x="140" y="50" width="120" height="128" rx="26" fill="#2f3a42"/><rect x="156" y="106" width="88" height="58" rx="10" fill="#12161a"/><rect x="180" y="124" width="40" height="11" rx="5" fill="#8a949c"/><circle cx="200" cy="78" r="13" fill="#8a949c"/>',
  shirt: '<path d="M160 58l-46 26 16 32 18-8v72h104v-72l18 8 16-32-46-26c-8 16-72 16-80 0z" fill="#46708f"/>',
  plug: '<rect x="160" y="80" width="80" height="80" rx="16" fill="#f4f6f7" stroke="#8a949c" stroke-width="5"/><rect x="180" y="56" width="9" height="26" fill="#8a949c"/><rect x="211" y="56" width="9" height="26" fill="#8a949c"/><rect x="186" y="112" width="28" height="11" rx="5" fill="#2f3a42"/>',
};
const SKY = { SJD: ['#f3c98b', '#2c8fa8'], YVR: ['#a9c7d8', '#35566b'], LIM: ['#d9c6a5', '#6b8a5a'], HND: ['#e8b7b0', '#44506b'], JFK: ['#c4ccd6', '#38424f'], LAS: ['#f0b27a', '#7a4b57'], DEN: ['#b8d2e6', '#5b7185'] };
const DRAWN = { s1: 'golf', s2: 'bell', s3: 'tub', s4: 'phones', d1: 'scope', d2: 'shirt', d3: 'bell', d4: 'fryer', d5: 'plug', d8: 'phones', d9: 'light', d10: 'tub', d11: 'golf', 'find-1': 'phones', 'find-2': 'phones', d6: 'shirt', d7: 'light' };
export const samplePicture = async (kind, id) => {
  const trip = kind === 'trip';
  const [sky, land] = SKY[String(id).split(':')[1]] || ['#c4d3de', '#56687a'];
  const art = trip ? `<rect width="400" height="220" fill="${sky}"/><circle cx="300" cy="62" r="24" fill="#fff" opacity=".75"/><path d="M0 170l70-62 52 40 74-84 82 92 50-34 72 58v40H0z" fill="${land}"/>` : `<rect x="90" y="10" width="220" height="200" fill="#fff"/>${ART[DRAWN[id]] || ART.golf}`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${trip ? '0 0 400 220' : '90 10 220 200'}" width="800" height="${trip ? 440 : 727}">${art}</svg>`)}`;
};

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
