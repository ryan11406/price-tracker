// Your interests and airports, kept in this public repo as a locked file (setup.json) that only your setup code opens.
// Enter the code once. After that, a newer setup is picked up by itself, and anything you changed in the app stays yours.
const ROUNDS = 600000;
const to64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const from64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
// Spaces, dashes and letter case don't matter.
export const tidyCode = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function setupKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(tidyCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function lockSetup(setup, code) {
  const [salt, iv] = [16, 12].map((n) => crypto.getRandomValues(new Uint8Array(n)));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await setupKey(code, salt), new TextEncoder().encode(JSON.stringify(setup)));
  return { v: setup.versions.length, salt: to64(salt), iv: to64(iv), data: to64(new Uint8Array(data)) };
}
export async function openSetup(box, code) {
  try {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: from64(box.iv) }, await setupKey(code, from64(box.salt)), from64(box.data))));
  } catch { throw new Error('That setup code didn’t work. Check it and try again.'); }
}

const print = (a) => JSON.stringify([a.name, a.level || 0, a.words, a.skip || [], a.finds, a.extra || null, ...(a.used ? [true] : []), ...(a.max ? [a.max] : []), ...(a.in ? [a.in] : []), ...(a.kinds?.length ? [a.kinds.map((k) => [k.name, k.words])] : [])]);
// versions holds every list of interests so far, newest last. An interest that still matches an older version hasn't been
// touched by you, so it's updated. One you edited is left alone, and one you removed doesn't come back.
// avoid holds brands never to show in any interest, as [version it was added, names]. Each is added once, so one you
// take off the list in Settings stays off, and one you've said you like is never blocked.
export function mergeSetup(config, { versions, flights, avoid = [] }, seen = 0) {
  const next = versions.at(-1);
  const older = versions.slice(0, -1).flat();
  const yours = new Map(config.interests.map((a) => [a.id, a]));
  const known = new Set(versions.slice(0, seen).flat().map((a) => a.id));
  const update = (now, a) => (older.some((o) => o.id === a.id && print(o) === print(now)) ? a : now);
  const list = next.filter((a) => yours.has(a.id) || !known.has(a.id)).map((a) => (yours.has(a.id) ? update(yours.get(a.id), a) : a));
  const added = config.interests.filter((a) => !next.some((n) => n.id === a.id));
  // The app's own starter interests make way the first time.
  const kept = seen ? added : added.filter((a) => !STARTERS.has(a.id));
  const same = (x, y) => x.toLowerCase() === y.toLowerCase();
  const { liked = [], avoided = [] } = config.brands || {};
  const block = avoid.filter(([since]) => since > seen).flatMap(([, names]) => names).filter((n) => ![...liked, ...avoided].some((x) => same(x, n)));
  return { interests: [...list, ...kept], ...(block.length ? { brands: { ...config.brands, avoided: [...avoided, ...block] } } : {}), ...(config.flights.from ? {} : { flights }) };
}
const STARTERS = new Set(['food']);
