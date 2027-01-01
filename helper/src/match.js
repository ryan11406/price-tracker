// Decides whether a store listing is the thing you're tracking, something similar, or neither,
// and whether a price is really good.

const UNITS = { pound: 'lb', pounds: 'lb', lbs: 'lb', lb: 'lb', ounce: 'oz', ounces: 'oz', oz: 'oz', inch: 'in', inches: 'in', in: 'in', gram: 'g', grams: 'g', g: 'g', kg: 'kg', kilograms: 'kg', ml: 'ml', gb: 'gb', tb: 'tb', mm: 'mm', ft: 'ft', feet: 'ft', foot: 'ft' };
const FILLER = new Set(['the', 'a', 'an', 'and', 'with', 'for', 'of', 'in', 'by', 'new', 'men', 'mens', 'adult', 'unisex', 'set']);
// Words that make it a different version of the thing.
const VERSION = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'se', 'xl', 'jr', 'junior', 'womens', 'women', 'ladies', 'kids', 'youth', 'left', 'lh', 'slim', 'air', 'tour', 'avx']);
const ACCESSORY = new Set(['case', 'cover', 'skin', 'protector', 'strap', 'band', 'cable', 'mount', 'holder', 'replacement', 'decal', 'sticker', 'part', 'parts', 'headcover', 'manual', 'compatible', 'fits', 'refill', 'charger', 'stand', 'grip', 'earpads', 'cushion', 'cushions', 'poster']);
const USED = /\b(used|renewed|refurb\w*|pre-?owned|open[- ]box|recycled|reclaimed|refinished|like new|second[- ]hand|(?:near |a)?mint)\b/i;

export const isUsed = (text) => USED.test(text || '');

// How many come in the pack, if it says.
export function packOf(text) {
  const t = String(text).toLowerCase();
  let m = /(\d+)\s*-?\s*dozen/.exec(t);
  if (m) return Number(m[1]) * 12;
  if (/\bdozen\b/.test(t)) return 12;
  m = /(\d+)\s*-?\s*(?:pack|pk|count|ct|pcs|pieces)\b/.exec(t) || /\b(?:pack|set) of (\d+)/.exec(t);
  return m ? Number(m[1]) : null;
}

export function tokens(text) {
  const plain = String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    // "3rd generation" and "gen 3" are both just 3. Phones often hear "air pods".
    .replace(/\b(\d+)(?:st|nd|rd|th)[\s-]*gen(?:eration)?\b/g, '$1 ').replace(/\bgen(?:eration)?[\s-]*(\d+)\b/g, '$1 ').replace(/\b(air|mac|i)[ -](pods?|book|phone|pad)\b/g, '$1$2')
    .replace(/(\d+)\s*-?\s*dozen|\bdozen\b|(\d+)\s*-?\s*(?:pack|pk|count|ct|pcs|pieces)\b|\b(?:pack|set) of \d+/g, ' ')
    .replace(/(\d)\s*["”″]/g, '$1 in ').replace(/['’®™©]/g, '')
    // WH-1000XM5 and WH1000XM5 are the same model.
    .replace(/([a-z\d]*\d[a-z\d]*)-(?=[a-z\d])|([a-z]+)-(?=[a-z]*\d)/g, '$1$2');
  const words = plain.split(/[^a-z\d.]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const [w, next] = [words[i], words[i + 1]];
    if (/^\d+(\.\d+)?$/.test(w) && UNITS[next]) { out.push(w + UNITS[next]); i++; continue; }
    const joined = /^(\d+(?:\.\d+)?)([a-z]+)$/.exec(w);
    out.push(joined && UNITS[joined[2]] ? joined[1] + UNITS[joined[2]] : w);
  }
  return out;
}

const hasDigit = (w) => /\d/.test(w);
const stem = (w) => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w);
// "ProV1" holds v1, but "V1x" doesn't, and "15lb" doesn't hold 5lb.
const holds = (list, word) => list.some((t) => stem(t) === stem(word) || (hasDigit(word) && t.length > word.length && t.endsWith(word) && !/\d/.test(t[t.length - word.length - 1])));

// "with Charging Case" comes in the box. "Case for…" is an add-on.
const itself = (title) => title.replace(/^(.{8,}?)\s(?:with|w\/|includes?|including|\+)\s.*$/i, '$1');
// "AirPods Pro 2" isn't AirPods Pro 3, even if a 3 turns up later in the title.
const otherNumber = (want, got) => want.some((n, i) => i && /^\d+$/.test(n) && !hasDigit(want[i - 1]) && got.some((w, k) => stem(w) === stem(want[i - 1]) && /^\d$/.test(got[k + 1] || '') && got[k + 1] !== n) && !got.some((w, k) => stem(w) === stem(want[i - 1]) && got[k + 1] === n));

// Returns 'same', 'similar' or null.
export function compare(name, title, { used = false } = {}) {
  const want = tokens(name);
  const got = tokens(title);
  if (!want.length || !got.length) return null;
  const strange = (set) => got.some((t) => set.has(t) && !want.includes(t));
  const body = tokens(itself(String(title)));
  if (body.some((t) => ACCESSORY.has(t) && !want.includes(t)) || (body.length === got.length && strange(ACCESSORY))) return null;
  if (!used && !isUsed(name) && isUsed(title)) return null;
  const soft = want.filter((t) => !hasDigit(t) && !FILLER.has(t));
  const hard = want.filter(hasDigit);
  const cover = soft.length ? soft.filter((t) => holds(got, t)).length / soft.length : 1;
  const [a, b] = [packOf(name), packOf(title)];
  const exact = holds(got, want[0]) && hard.every((t) => holds(got, t)) && cover >= 0.75 && !strange(VERSION) && !otherNumber(want, got) && !(a && b && a !== b);
  if (exact) return 'same';
  return cover >= 0.34 ? 'similar' : null;
}

// A store's long listing title, cut down to a name worth searching for.
export function shortName(title) {
  const full = String(title || '').replace(/\s+/g, ' ').trim();
  let t = full.replace(/\s*[([](?![^)\]]*\d)[^)\]]*[)\]]/g, '');
  const at = t.search(/\s[-–|•]\s|,\s|\swith\s|\sw\/|\sfor\s/i);
  if (at > 0 && tokens(t.slice(0, at)).length >= 3) t = t.slice(0, at);
  t = t.split(' ').slice(0, 10).join(' ').trim();
  const pack = packOf(full);
  return (pack && !packOf(t) ? `${t}, ${pack} pack` : t) || full;
}

// "Titleist Pro V1 Golf Balls" becomes "golf balls": what to search for rivals. You can edit it.
export function rivalWords(name) {
  const words = tokens(name);
  return words.slice(1).filter((w) => !hasDigit(w) && !VERSION.has(w) && !FILLER.has(w)).slice(-3).join(' ');
}

export const median = (list) => {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// A price far under every other store's is usually a scam or the wrong thing.
export function believable(offers) {
  if (offers.length < 3) return offers;
  const mid = median(offers.map((o) => o.price));
  return offers.filter((o) => o.own || o.price >= mid * 0.4);
}

// Judges a price only against prices this app has seen itself. A store's own "was" price is never trusted here.
export const ENOUGH = 4;
export function judge(history, price, target, today) {
  if (!(price > 0)) return { good: false, text: 'No price yet' };
  const past = history.filter(([day]) => day < today).slice(-90).map(([, p]) => p);
  const seen = past.length;
  const usual = median(past);
  const low = seen ? Math.min(...past) : null;
  const base = { usual, low, seen };
  if (target && price <= target) return { ...base, good: true, why: 'target', text: 'At your target' };
  if (seen < ENOUGH) return { ...base, good: false, why: 'new', text: 'Learning the usual price' };
  const off = Math.round((1 - price / usual) * 100);
  if (off >= 5 && price < low) return { ...base, off, good: true, why: 'low', text: `Lowest seen, ${off}% under usual` };
  if (off >= 10) return { ...base, off, good: true, why: 'under', text: `${off}% under usual` };
  if (off >= 3) return { ...base, off, good: false, why: 'dip', text: `${off}% under usual` };
  if (off <= -3) return { ...base, off, good: false, why: 'high', text: `${-off}% over usual` };
  return { ...base, off, good: false, why: 'usual', text: 'About the usual price' };
}

// How good a deal looks, 0 to 10. A drop this app saw itself counts most. A store's own "was" price counts for much less,
// since those are often puffed up, and a percentage in a headline for less still.
export function dealWorth(d) {
  const off = d.was > d.price ? (1 - d.price / d.was) * 100 : 0;
  if (d.proof === 'seen') return Math.min(10, 4 + off / 6);
  const said = Math.max(0, ...[...String(d.title || '').matchAll(/(\d{2})%\s*(?:off|discount)/gi)].map((m) => (/up to\s*$/i.test(d.title.slice(0, m.index)) ? m[1] / 2 : Number(m[1]))));
  const claim = off ? Math.min(d.proof === 'post' ? 5 : 4.5, off / (d.proof === 'post' ? 9 : 11)) : Math.min(2.5, said / 20);
  return Math.min(7, claim + (d.pick ? 2.5 : 0));
}

// One price a day, the lowest seen that day.
export function note(history, day, price, keep = 400) {
  const list = history.filter(([d]) => d !== day);
  const before = history.find(([d]) => d === day);
  list.push([day, before ? Math.min(before[1], price) : price]);
  return list.sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-keep);
}

// The words in a title that say what the thing is. Learning uses these, so sale talk and sizes are left out.
const DULL = new Set(['free', 'shipping', 'sale', 'deal', 'save', 'saving', 'price', 'off', 'from', 'more', 'most', 'best', 'hit', 'drop', 'low', 'all', 'time', 'today', 'only', 'now', 'get', 'and', 'your', 'you', 'this', 'that', 'are', 'its', 'has', 'new', 'latest', 'reg', 'amazon', 'walmart', 'target', 'ebay', 'costco', 'christma', 'holiday', 'friday', 'black', 'white', 'blue', 'red', 'green', 'gray', 'grey', 'silver', 'color', 'size', 'pair', 'piece', 'men', 'women', 'exclusive', 'discount', 'return', 'launch', 'includ', 'including', 'when', 'over', 'under', 'just', 'here', 'back', 'code', 'coupon', 'prime', 'member', 'day', 'week', 'year', 'flash', 'clearance', 'live', 'check', 'w', 'x', 'up', 'to', 'at', 'on', 'or', 'is', 'as', 'it']);
export const telling = (title) => [...new Set(tokens(title).map(stem))].filter((w) => w.length >= 3 && !hasDigit(w) && !FILLER.has(w) && !DULL.has(w) && !VERSION.has(w)).slice(0, 8);

// Whether a title has a word or phrase. Ending one with * matches anything that starts that way: b760* finds B760M and B760-PLUS.
const said = (title) => { const line = ` ${tokens(title).map(stem).join(' ')} `; return (w) => { const t = tokens(w).map(stem).join(' '); return !!t && line.includes(` ${t}${/\*\s*$/.test(w) ? '' : ' '}`); }; };

// True when a title has one of an interest's words to leave out, such as women's.
export const skipped = (title, area) => !!area.skip?.some(said(title));

// Which type within an interest a title is, going by the first one with a matching word. What comes in the box doesn't count.
export function kindOf(title, area) {
  const line = ` ${tokens(itself(String(title || ''))).map(stem).join(' ')} `;
  return area?.kinds?.find((k) => k.words.some((w) => { const t = tokens(w).map(stem).join(' '); return t && line.includes(` ${t} `); }))?.name || null;
}

// Which of your interests a deal belongs to.
export function areasFor(title, interests) {
  const has = said(title);
  return interests.filter((a) => a.words.some((w) => has(w)) && !a.skip?.some((w) => has(w))).map((a) => a.id);
}
