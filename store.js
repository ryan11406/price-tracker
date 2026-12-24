// What stays on the phone: the helper's address and code, and the last prices seen, so the app opens with no signal.
// The database name is unique because your other apps share this web address.
let db;
const openDb = () => db || (db = new Promise((resolve, reject) => {
  const r = indexedDB.open('haggle', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('settings');
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; resolve(r.result); };
  r.onerror = () => { db = null; reject(r.error); };
}));
async function useDb(mode, fn) {
  const tx = (await openDb()).transaction('settings', mode);
  const request = fn(tx.objectStore('settings'));
  return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(request?.result); tx.onerror = tx.onabort = () => reject(tx.error); });
}
export const recall = (key) => useDb('readonly', (s) => s.get(key)).catch(() => undefined);
export const keep = (key, value) => useDb('readwrite', (s) => s.put(value, key));
