// Persistencia en el móvil: IndexedDB, con localStorage como respaldo.
let dbp = null;
function open() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return dbp || (dbp = new Promise(resolve => {
    const q = indexedDB.open('xeito-overland', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => resolve(null);
  }));
}
export async function get(key) {
  try {
    const d = await open();
    if (d) return await new Promise(r => { const q = d.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
  } catch { /* sigue con localStorage */ }
  try { return JSON.parse(localStorage.getItem('xo.' + key)); } catch { return null; }
}
export async function set(key, value) {
  try {
    const d = await open();
    if (d) { await new Promise(r => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(value, key); t.oncomplete = r; t.onerror = r; }); return; }
  } catch { /* sigue con localStorage */ }
  try { localStorage.setItem('xo.' + key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
}
export async function del(key) {
  try {
    const d = await open();
    if (d) { await new Promise(r => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(key); t.oncomplete = r; t.onerror = r; }); return; }
  } catch { /* sigue con localStorage */ }
  try { localStorage.removeItem('xo.' + key); } catch { /* sin almacenamiento */ }
}
