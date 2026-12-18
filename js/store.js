// Persistencia en el móvil: IndexedDB, con localStorage como respaldo si IndexedDB no existe.
// Un fallo al guardar (p. ej. almacenamiento lleno) NO se calla: set() y del() rechazan con el error.
// Un fallo al LEER tampoco: get() rechaza, y quien abre la app no arranca vacío ni guarda encima de lo que hay.
import {t} from './i18n.js';

let dbp = null;
/** Olvida la conexión: la siguiente operación abre otra (Safari la pierde a veces al volver de segundo plano). */
const forget = () => { dbp = null; };
function open() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return dbp || (dbp = new Promise(resolve => {
    let q;
    try { q = indexedDB.open('xeito-overland', 1); } catch { return resolve(null); }
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => {
      const d = q.result;
      d.onclose = forget; // cerrada por el navegador: no reutilizarla
      d.onversionchange = () => { d.close(); forget(); };
      resolve(d);
    };
    q.onerror = () => resolve(null);
  }));
}
/**
 * Ejecuta op(db) con la conexión abierta; si falla, abre otra y lo intenta una vez más (conexión perdida).
 * Sin IndexedDB (op recibe null) decide quien llama. Si el segundo intento también falla, rechaza con su error.
 */
async function run(op) {
  const d = await open();
  if (!d) return op(null);
  try { return await op(d); } catch (e) {
    forget();
    const d2 = await open();
    if (!d2) throw e;
    return op(d2);
  }
}
/** Escritura en IndexedDB; termina cuando la transacción se confirma y rechaza si se aborta (cuota llena, etc.). */
const write = (d, op) => new Promise((resolve, reject) => {
  const tx = d.transaction('kv', 'readwrite');
  op(tx.objectStore('kv'));
  tx.oncomplete = () => resolve();
  tx.onerror = tx.onabort = () => reject(tx.error || new Error(t('store.fail')));
});
/** Lectura en IndexedDB: undefined si no existe; rechaza si no se puede leer (nunca confunde un fallo con «no hay nada»). */
const read = (d, key) => new Promise((resolve, reject) => {
  const q = d.transaction('kv').objectStore('kv').get(key);
  q.onsuccess = () => resolve(q.result);
  q.onerror = () => reject(q.error || new Error(t('store.readFail')));
});
const LS = key => 'xo.' + key;
const lsGet = key => { try { return JSON.parse(localStorage.getItem(LS(key))); } catch { return null; } }; // dañado = no hay
/** true si se guarda en IndexedDB (admite Blob); false con el respaldo de localStorage (solo texto). */
export const native = async () => !!(await open());
/**
 * Lee un valor guardado: null si no existe. RECHAZA si no se puede leer, para que nadie tome un fallo por
 * «no hay datos» y guarde encima (así se perdían los datos al abrir la app).
 * Lo que quedó en localStorage porque IndexedDB no abrió en una sesión anterior es más reciente: se devuelve
 * eso y se pasa a IndexedDB.
 */
export async function get(key) {
  const v = await run(d => d ? read(d, key) : lsGet(key));
  if (!(await native())) return v ?? null;
  const old = lsGet(key);
  if (old == null) return v ?? null;
  try { await set(key, old); localStorage.removeItem(LS(key)); } catch { /* sigue en localStorage y se lee igual */ }
  return old;
}
/** Guarda un valor; rechaza si no se puede (almacenamiento lleno, transacción abortada). */
export async function set(key, value) {
  return run(d => d ? write(d, s => s.put(value, key)) : localStorage.setItem(LS(key), JSON.stringify(value)));
}
/** Borra un valor; rechaza si no se puede. */
export async function del(key) {
  return run(d => d ? write(d, s => s.delete(key)) : localStorage.removeItem(LS(key)));
}

/** Pide al navegador que no borre los datos de la app cuando falte espacio. Devuelve true si quedan protegidos. */
export async function persist() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; }
}
/** Espacio usado y disponible (bytes), o null si el navegador no lo dice. */
export async function space() {
  try { const e = await navigator.storage?.estimate?.(); return e ? {usage: e.usage, quota: e.quota, free: e.quota - e.usage} : null; } catch { return null; }
}
