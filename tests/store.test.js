// Almacén del móvil (js/store.js) con un IndexedDB falso: un fallo al leer nunca se toma por «no hay datos»,
// la conexión perdida se reabre y lo que quedó en localStorage (sin IndexedDB) se recupera.
import test from 'node:test';
import assert from 'node:assert/strict';

// IndexedDB mínimo en memoria. fail.read = n hace fallar las n lecturas siguientes; fail.tx = n, las n
// transacciones siguientes (como una conexión que Safari cerró). opens cuenta las conexiones abiertas.
const data = new Map(), fail = {read: 0, tx: 0, open: 0};
let opens = 0;
const later = fn => setTimeout(fn, 0);
function conn() {
  return {
    close() {},
    transaction() {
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
globalThis.indexedDB = {open() { opens++; const q = {}; later(() => { if (fail.open > 0) { fail.open--; q.error = new Error('no abre'); return q.onerror?.(); } q.result = Object.assign(conn(), {createObjectStore() {}}); q.onupgradeneeded?.(); q.onsuccess?.(); }); return q; }};

const {fresh, entry} = await import('./helpers.mjs');
const store = await import('../js/store.js');
const M = await import('../js/model.js');

test('lee y guarda; lo que no existe es null', async () => {
  assert.equal(await store.native(), true);
  assert.equal(await store.get('nada'), null);
  await store.set('k', {a: 1});
  assert.deepEqual(await store.get('k'), {a: 1});
  await store.del('k');
  assert.equal(await store.get('k'), null);
});

test('un fallo suelto al leer se repite con otra conexión; si sigue fallando, rechaza (no devuelve null)', async () => {
  await store.set('k', 7);
  const before = opens;
  fail.read = 1;
  assert.equal(await store.get('k'), 7, 'el segundo intento lee bien');
  assert.equal(opens, before + 1, 'con una conexión nueva');
  fail.read = 2;
  await assert.rejects(store.get('k'));
});

test('conexión cerrada por el navegador: se abre otra y la escritura sale', async () => {
  fail.tx = 1;
  await store.set('k', 8);
  assert.equal(await store.get('k'), 8);
});

test('al abrir la app, un fallo de lectura NO arranca vacía ni guarda encima de los datos', async () => {
  fresh();
  M.S.expenses.push(entry({id: 'g1'}), entry({id: 'g2'}));
  assert.equal(await M.save(), true);
  const saved = data.get('state');
  fail.read = 2;
  await assert.rejects(M.loadState());
  assert.equal(await M.save(), false, 'guardar queda bloqueado');
  assert.deepEqual(data.get('state'), saved, 'lo guardado sigue intacto');
  await M.loadState(); // ya se lee bien: vuelve todo y se puede guardar
  assert.deepEqual(M.S.expenses.map(e => e.id), ['g1', 'g2']);
  assert.equal(await M.save(), true);
});

test('si IndexedDB no abre, ni se lee ni se guarda en otro sitio: se rechaza (lo de verdad sigue en IndexedDB)', async () => {
  await store.set('k', 'bueno');
  // conexión perdida y la nueva no abre (dos veces: también el reintento)
  fail.tx = 1; fail.open = 2;
  await assert.rejects(store.get('k'));
  fail.tx = 1; fail.open = 2;
  await assert.rejects(store.set('k', 'vacío'));
  assert.equal(localStorage.getItem('xo.k'), null, 'nada en localStorage');
  assert.equal(await store.get('k'), 'bueno', 'el fallo no se recuerda: ya abre y está todo');
});

test('localStorage solo se usa si IndexedDB no tiene la clave (resto de un navegador sin IndexedDB); si la tiene, manda IndexedDB', async () => {
  await store.set('k', 'actual');
  localStorage.setItem('xo.k', JSON.stringify('resto antiguo'));
  assert.equal(await store.get('k'), 'actual');
  await store.del('k');
  assert.equal(await store.get('k'), null, 'lo borrado no reaparece desde localStorage');
  localStorage.setItem('xo.solo', JSON.stringify('de antes'));
  assert.equal(await store.get('solo'), 'de antes');
  assert.equal(data.get('solo'), 'de antes', 'pasado a IndexedDB');
  assert.equal(localStorage.getItem('xo.solo'), null);
});
