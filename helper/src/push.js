// Notifications to the Home Screen app, using the Web Push standards (RFC 8291 and 8292). No account or service needed.
const enc = new TextEncoder();
export const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const EC = { name: 'ECDH', namedCurve: 'P-256' };

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export async function encrypt(text, { p256dh, auth }, fixed = {}) {
  const theirs = unb64u(p256dh);
  const mine = fixed.keys || await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const salt = fixed.salt || crypto.getRandomValues(new Uint8Array(16));
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, EC, false, []) }, mine.privateKey, 256));
  const secret = await hkdf(unb64u(auth), shared, join(enc.encode('WebPush: info\0'), theirs, pub), 32);
  const [key, nonce] = await Promise.all([hkdf(salt, secret, enc.encode('Content-Encoding: aes128gcm\0'), 16), hkdf(salt, secret, enc.encode('Content-Encoding: nonce\0'), 12)]);
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}

export async function makeKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { secret: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
}

export async function passFor(endpoint, keys, contact) {
  const part = (o) => b64u(enc.encode(JSON.stringify(o)));
  const text = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contact })}`;
  const key = await crypto.subtle.importKey('jwk', keys.secret, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${text}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(text)))}, k=${keys.pub}`;
}

// Only the browsers' own notification services, so the helper can't be pointed anywhere else.
export function realEndpoint(link) {
  try {
    const { protocol, hostname } = new URL(link);
    return protocol === 'https:' && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(hostname);
  } catch { return false; }
}

// Returns 'sent', 'gone' (that phone unsubscribed) or 'failed'.
export async function send(sub, message, keys, contact) {
  const res = await fetch(sub.endpoint, {
    method: 'POST', signal: AbortSignal.timeout(15000), body: await encrypt(JSON.stringify(message), sub.keys),
    headers: { Authorization: await passFor(sub.endpoint, keys, contact), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
  }).catch(() => null);
  return !res ? 'failed' : res.ok ? 'sent' : res.status === 404 || res.status === 410 ? 'gone' : 'failed';
}
