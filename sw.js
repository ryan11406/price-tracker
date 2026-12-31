// Keeps the app on the phone so it opens with no signal, and shows alerts.
// Change this number whenever any app file changes.
const VERSION = 'haggle-app-21';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'ui.js', 'screens.js', 'settings.js', 'chart.js', 'store.js', 'setup.js', 'touch.js', 'airports.js', 'demo.js', 'display.woff', 'manifest.webmanifest', 'tag-180.png', 'tag-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Your other apps share this web address, so only this app's own copies are cleaned up.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('haggle-app-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  // Only this app's own files are kept. Helper answers never are.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* an empty alert still has to show something */ }
  e.waitUntil(self.registration.showNotification(m.title || 'A price changed', { body: m.body || 'Open Haggle to see it.', icon: 'tag-180.png', tag: m.url || undefined, data: m.url || './' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const mine = list.find((c) => c.url.startsWith(self.registration.scope));
    if (!mine) return self.clients.openWindow(url);
    mine.postMessage({ open: new URL(url).hash });
    return mine.focus();
  }));
});
