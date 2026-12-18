// Persistencia en el móvil: IndexedDB, con localStorage solo si el navegador no tiene IndexedDB.
// Un fallo al guardar (p. ej. almacenamiento lleno) NO se calla: set() y del() rechazan con el error.
// Un fallo al LEER tampoco: get() rechaza, y quien abre la app no arranca vacío ni guarda encima de lo que hay.
import {t} from './i18n.js';

let dbp = null;
/** Olvida la conexión: la siguiente operación abre otra (Safari la pierde a veces al volver de segundo plano). */
const forget = () => { dbp = null; };
/** Sin IndexedDB en este navegador se guarda en localStorage (solo texto). */
const hasIdb = () => typeof indexedDB !== 'undefined';
/**
 * Conexión a IndexedDB (null si el navegador no lo tiene). Si existe pero no abre, RECHAZA: entonces no se lee ni
 * se guarda nada en otro sitio, porque lo de verdad está ahí. Un fallo no se recuerda: la próxima vez se reintenta.
 */
function open() {
  if (!hasIdb()) return Promise.resolve(null);
  return dbp ||= new Promise((resolve, reject) => {
    const q = indexedDB.open('xeito-overland', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('kv');
    q.onsuccess = () => {
      const d = q.result;
      d.onclose = forget; // cerrada por el navegador: no reutilizarla
      d.onversionchange = () => { d.close(); forget(); };
      resolve(d);
    };
    q.onerror = () => reject(q.error || new Error(t('store.fail')));
  }).catch(e => { forget(); throw e; });
}
/**
 * Ejecuta op(db); si falla (conexión perdida, no abre…), abre otra conexión y lo intenta una vez más. Si vuelve
 * a fallar, rechaza. Sin IndexedDB, op(null) trabaja con localStorage.
 */
async function run(op) {
  try { return await op(await open()); } catch (e) {
    if (!hasIdb()) throw e;
    forget();
    return op(await open());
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
/** Quita el resto de localStorage de una clave ya guardada (o borrada) en IndexedDB: que no reaparezca. */
const lsDrop = key => { try { localStorage.removeItem(LS(key)); } catch { /* sin localStorage */ } };
const lsGet = key => { try { return JSON.parse(localStorage.getItem(LS(key))); } catch { return null; } }; // dañado = no hay
/** true si se guarda en IndexedDB (admite Blob); false con el respaldo de localStorage (solo texto). */
export const native = async () => hasIdb();
/**
 * Lee un valor guardado: null si no existe. RECHAZA si no se puede leer (o IndexedDB no abre), para que nadie tome
 * un fallo por «no hay datos» y guarde encima (así se perdían los datos al abrir la app).
 * Si IndexedDB no tiene la clave pero quedó en localStorage (de cuando el navegador no tenía IndexedDB), se usa esa
 * y se pasa a IndexedDB. Si IndexedDB sí la tiene, manda IndexedDB: lo de localStorage sería un resto antiguo.
 */
export async function get(key) {
  const v = await run(d => d ? read(d, key) : lsGet(key));
  if (v != null || !hasIdb()) return v ?? null;
  const old = lsGet(key);
  if (old == null) return null;
  await set(key, old).catch(() => { /* se queda en localStorage y se lee igual */ });
  return old;
}
/** Guarda un valor; rechaza si no se puede (almacenamiento lleno, transacción abortada). */
export async function set(key, value) {
  await run(d => d ? write(d, s => s.put(value, key)) : localStorage.setItem(LS(key), JSON.stringify(value)));
  if (hasIdb()) lsDrop(key);
}
/** Borra un valor; rechaza si no se puede. */
export async function del(key) {
  await run(d => d ? write(d, s => s.delete(key)) : localStorage.removeItem(LS(key)));
  if (hasIdb()) lsDrop(key);
}

/** Pide al navegador que no borre los datos de la app cuando falte espacio. Devuelve true si quedan protegidos. */
export async function persist() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; }
}
/** Espacio usado y disponible (bytes), o null si el navegador no lo dice. */
export async function space() {
  try { const e = await navigator.storage?.estimate?.(); return e ? {usage: e.usage, quota: e.quota, free: e.quota - e.usage} : null; } catch { return null; }
}
