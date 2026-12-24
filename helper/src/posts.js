// Turns deal posts, which are written as headlines, into plain products: a name, a price and what it saves.
// Posts that are really adverts for a whole sale are marked as sales. Ones that are only a sales pitch are dropped.
import { brandOf } from './brands.js';
import { tokens } from './match.js';

const num = (v) => Number(String(v).replace(/,/g, ''));
const cents = (n) => Math.round(n * 100) / 100;
const M = '\\$\\s?(\\d[\\d,]*(?:\\.\\d+)?)';

// What the post says you save, as an earlier or usual price. low means it was compared with other stores instead.
const SAYS = [
  [new RegExp(`down from (?:(?:its|the|a|an) )?(?:(?:regular|usual|original|normal|list|typical|full) )?(?:price )?(?:of )?${M}`, 'i'), (n) => n],
  [new RegExp(`(?:normally|regularly|usually|typically|originally)(?: (?:costs?|priced at|goes for|sells for|runs|retails for|a))? ${M}`, 'i'), (n) => n],
  [new RegExp(`(?:reg\\.?|list price(?: of)?|msrp(?: of)?)\\s*:?\\s*${M}`, 'i'), (n) => n],
  [new RegExp(`${M}(?: price)? (?:low|less|under|below|cheaper)\\b`, 'i'), (n, p) => p + n, true],
  [new RegExp(`\\blow by ${M}`, 'i'), (n, p) => p + n, true],
  [new RegExp(`${M} (?:savings?|off|discount|drop)\\b`, 'i'), (n, p) => p + n],
  [new RegExp(`(?:savings? of|saves?(?: you)?|saving) ${M}`, 'i'), (n, p) => p + n],
  [/(\d{1,2})% (?:off|discount|savings?)\b/i, (n, p) => p / (1 - n / 100)],
];
export function savedFrom(about, price) {
  const said = String(about || '');
  if (!(price > 0)) return null;
  for (const [pattern, work, low = false] of SAYS) {
    const m = pattern.exec(said);
    // "Up to 40% off" and "extra 10% off" aren't about this product.
    if (!m || /(?:up to|extra|additional|orders? (?:of|over)|over)\s+(?:an? )?$/i.test(said.slice(0, m.index))) continue;
    const was = cents(work(num(m[1]), price));
    if (was >= price * 1.03 && was <= price * 6) return { was, low };
  }
  return null;
}

const MANY = /\bup to (?:an? )?(?:extra )?\d+%|\bfrom \$|\bstarting at \$|\bunder \$|\bsitewide\b|\bbonus\b|\/mo\b|\ba month\b|\bgift ?cards?\b/i;
const EVENT = /\b(?:sale|event|clearance|outlet|deals|doorbusters?|specials|roundup|promo code|gift guide|best of)\b/i;
export const isSale = (title, price) => !(price > 0) || MANY.test(title) || (EVENT.test(title) && !/\bfor \$\s?\d/i.test(title));

// "Titleist Players Glove for $15 + free shipping w/ $35" is a Titleist Players Glove, with free shipping w/ $35.
function plain(title, price) {
  const at = [...title.matchAll(new RegExp(M, 'g'))].filter((m) => num(m[1]) === price || Math.round(num(m[1])) === Math.round(price)).at(-1);
  if (!at) return { title, terms: null };
  const lead = /^(.*?)(?:\s+(?:for|at|now|only|just|to))?\s*[-–:,]?\s*((?:\d+|two|three|four) for)?\s*$/i.exec(title.slice(0, at.index));
  const name = (lead?.[1] || '').replace(/\s+(?:for|at)$|[\s,:–-]+$/gi, '').trim();
  if (tokens(name).length < 2) return { title, terms: null };
  const rest = title.slice(at.index + at[0].length).replace(/^[\s+,.;:–-]+/, '').replace(/^\(?reg\.?[^)]*\)?\s*/i, '').trim();
  const terms = [lead[2] ? `${lead[2]} ${at[0]}` : '', /^free shipping\.?$/i.test(rest) ? '' : rest].filter(Boolean).join(', ').slice(0, 70);
  return { title: name, terms: terms ? terms[0].toUpperCase() + terms.slice(1) : null };
}

// A news-style headline: "Best Buy offers 24-hour chance at Anker's 3K SoloCam S340 at $350" is an Anker 3K SoloCam S340.
const TALK = /\s+(?:charges|drops?|dropping|falls?|hits?|lands?|returns?|sees|gets?|is|are|has|now|down|back|plunges?|dips?|starts?|matches|brings?|delivers?|packs|offers?|features?|comes|goes|just|under|at|for|from|to|in|on|with|and|that|this|sits|sitting|slashed|discounted|returning|hitting|sinks?|new|all-time|keeps?|makes?|lets?|turns?|gives?|adds?|takes?|includes?|sports?|boasts?|receives?|scores?|marked|shaves?|unleashes|remains?|its|your|you)\b|[,;:!?(–—|]|\s-\s|\s*\$/i;
const PITCH = /\b(?:sale|deals?|savings|discounts?|offers?|lineup|collection|accessories|more|roundup|bundles?)\b/i;
export function fromHeadline(title, brand) {
  if (!brand) return null;
  const clean = title.replace(/[’‘]/g, "'");
  const find = new RegExp(`(?:\\b[A-Z]\\d\\w*\\s+)?\\b${brand.replace(/[’‘]/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?:'s?)?(?=\\W|$)`, 'i').exec(clean);
  if (!find) return null;
  const name = find[0].replace(/'s?$/i, '');
  const after = clean.slice(find.index + find[0].length).replace(/^\s+(?:all-)?new(?:est)?\b|^\s+latest\b|^\s+popular\b/i, '');
  const stop = after.search(TALK);
  const rest = (stop >= 0 ? after.slice(0, stop) : after).trim();
  const out = `${name} ${rest}`.replace(/\s+/g, ' ').trim();
  return tokens(rest).length >= 2 && !PITCH.test(rest) ? out : null;
}

// Null means it isn't worth showing. rules are your own brand choices.
export function tidyPost(p, rules = {}) {
  const saved = p.was > p.price ? { was: p.was, low: false } : savedFrom(p.text, p.price);
  const more = saved ? { was: saved.was, proof: 'post', ...(saved.low ? { low: true } : {}) } : {};
  if (p.from === 'toys') {
    // This site writes headlines to sell, so a post has to name one product and show a real discount.
    const name = !isSale(p.title, p.price) && saved && saved.was >= p.price * 1.1 ? fromHeadline(p.title, brandOf(p.title, { extra: rules.liked })) : null;
    return name ? { title: name, terms: null, sale: false, ...more } : null;
  }
  if (isSale(p.title, p.price)) return { title: p.title.replace(/\s*\+\s*free shipping\s*$/i, ''), terms: null, sale: true };
  return { ...plain(p.title, p.price), sale: false, ...more };
}

// The same thing is often posted more than once. One is kept: the cheapest, then the newest.
const sameKey = (d) => (d.sale ? `sale|${d.seller || ''}|${d.title.split(':')[0]}`.toLowerCase() : tokens(d.title).join(' '));
export function oncePer(list, hidden = new Set()) {
  const groups = new Map();
  for (const d of list) { const k = sameKey(d); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
  // Hiding one hides its copies too.
  return [...groups.values()].filter((g) => !g.some((d) => hidden.has(d.id))).map((g) => g.sort((a, b) => (a.sale ? 0 : a.price - b.price) || b.at - a.at)[0]);
}
