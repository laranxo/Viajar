// IndexedDB mínimo en memoria para las pruebas en Node (tests/store.test.js y tests/pumpprices.test.js). fail.read = n hace fallar las n lecturas siguientes; fail.tx = n, las n
// transacciones siguientes (como una conexión que Safari cerró); fail.write = n, las n escrituras siguientes;
// fail.open = n, las n aperturas siguientes. opens cuenta las conexiones abiertas y writes las transacciones de escritura.
/** Lo guardado y los fallos a provocar. */
export const data = new Map(), fail = {read: 0, tx: 0, write: 0, open: 0};
/** Conexiones abiertas y transacciones de escritura. */
export const count = {opens: 0, writes: 0};
const later = fn => setTimeout(fn, 0);
function conn() {
  return {
    close() {},
    transaction(s, mode) {
      if (mode === 'readwrite') { count.writes++; if (fail.write > 0) { fail.write--; throw new Error('escritura'); } }
      if (fail.tx > 0) { fail.tx--; throw Object.assign(new Error('The database connection is closing.'), {name: 'InvalidStateError'}); }
      const tx = {objectStore: () => ({
        get(k) { const q = {}; later(() => { if (fail.read > 0) { fail.read--; q.error = new Error('lectura'); q.onerror?.(); } else { q.result = structuredClone(data.get(k)); q.onsuccess?.(); } }); return q; },
        put(v, k) { data.set(k, structuredClone(v)); later(() => tx.oncomplete?.()); },
        delete(k) { data.delete(k); later(() => tx.oncomplete?.()); }
      })};
      return tx;
    }
  };
}
globalThis.indexedDB = {open() { count.opens++; const q = {}; later(() => { if (fail.open > 0) { fail.open--; q.error = new Error('no abre'); return q.onerror?.(); } q.result = Object.assign(conn(), {createObjectStore() {}}); q.onupgradeneeded?.(); q.onsuccess?.(); }); return q; }};

