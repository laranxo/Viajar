// Persistencia en el móvil: IndexedDB, con localStorage como respaldo si IndexedDB no existe.
// Un fallo al guardar (p. ej. almacenamiento lleno) NO se calla: set() y del() rechazan con el error.
import {t} from './i18n.js';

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
/** Escritura en IndexedDB; termina cuando la transacción se confirma y rechaza si se aborta (cuota llena, etc.). */
const write = (d, op) => new Promise((resolve, reject) => {
  const tx = d.transaction('kv', 'readwrite');
  op(tx.objectStore('kv'));
  tx.oncomplete = () => resolve();
  tx.onerror = tx.onabort = () => reject(tx.error || new Error(t('store.fail')));
});
/** true si se guarda en IndexedDB (admite Blob); false con el respaldo de localStorage (solo texto). */
export const native = async () => !!(await open());
/** Lee un valor guardado (null si no existe o no se puede leer). */
export async function get(key) {
  try {
    const d = await open();
    if (d) return await new Promise(r => { const q = d.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
  } catch { /* sigue con localStorage */ }
  try { return JSON.parse(localStorage.getItem('xo.' + key)); } catch { return null; }
}
/** Guarda un valor; rechaza si no se puede (almacenamiento lleno, transacción abortada). */
export async function set(key, value) {
  const d = await open();
  if (d) return write(d, s => s.put(value, key));
  localStorage.setItem('xo.' + key, JSON.stringify(value));
}
/** Borra un valor; rechaza si no se puede. */
export async function del(key) {
  const d = await open();
  if (d) return write(d, s => s.delete(key));
  localStorage.removeItem('xo.' + key);
}

/** Pide al navegador que no borre los datos de la app cuando falte espacio. Devuelve true si quedan protegidos. */
export async function persist() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; }
}
/** Espacio usado y disponible (bytes), o null si el navegador no lo dice. */
export async function space() {
  try { const e = await navigator.storage?.estimate?.(); return e ? {usage: e.usage, quota: e.quota, free: e.quota - e.usage} : null; } catch { return null; }
}
