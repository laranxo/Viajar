// Almacén del móvil (js/store.js) con un IndexedDB falso: un fallo al leer nunca se toma por «no hay datos»,
// la conexión perdida se reabre, IndexedDB que no abre no desvía nada a localStorage y cambiar de perfil es una sola transacción.
import test from 'node:test';
import assert from 'node:assert/strict';

// IndexedDB mínimo en memoria. fail.read = n hace fallar las n lecturas siguientes; fail.tx = n, las n
// transacciones siguientes (como una conexión que Safari cerró); fail.write = n, las n escrituras siguientes;
// fail.open = n, las n aperturas siguientes. opens cuenta las conexiones abiertas y writes las transacciones de escritura.
const data = new Map(), fail = {read: 0, tx: 0, write: 0, open: 0};
let opens = 0, writes = 0;
const later = fn => setTimeout(fn, 0);
function conn() {
  return {
    close() {},
    transaction(s, mode) {
      if (mode === 'readwrite') { writes++; if (fail.write > 0) { fail.write--; throw new Error('escritura'); } }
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
  fail.read = 4; // las dos claves (estado y lo de la red) y su reintento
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

test('con IndexedDB, los restos de localStorage no se leen (ni pisan ni resucitan datos) y guardar o borrar los quita', async () => {
  await store.set('k', 'actual');
  localStorage.setItem('xo.k', JSON.stringify('resto antiguo'));
  assert.equal(await store.get('k'), 'actual');
  await store.del('k');
  assert.equal(await store.get('k'), null, 'lo borrado no reaparece desde localStorage');
  assert.equal(localStorage.getItem('xo.k'), null, 'el resto se ha quitado');
  localStorage.setItem('xo.solo', JSON.stringify('resto'));
  assert.equal(await store.get('solo'), null);
});

test('cambiar de perfil va en una sola transacción: si falla, ni el perfil activo ni el otro se pierden', async () => {
  const P = await import('../js/profiles.js');
  for (const k of ['state', 'state:antes', 'profiles']) await store.del(k);
  await P.loadProfiles();
  fresh();
  M.S.expenses.push(entry({id: 'A1'}));
  await M.save();
  const b = await P.create('B', M.S); // pasa a B (vacío) y A queda guardado aparte
  M.setState(b); M.S.expenses.push(entry({id: 'B1'})); await M.save();
  const before = new Map(data), w = writes;
  fail.write = 2; // la escritura del cambio falla (también el reintento): como cerrar la app a mitad
  await assert.rejects(P.switchTo('p1', M.S));
  assert.equal(writes - w, 2, 'todo el cambio es UNA transacción (y su reintento)');
  assert.deepEqual(new Map(data), before, 'no se ha escrito nada');
  assert.equal(P.profName(P.activeProfile()), 'B', 'sigue en B');
  const a = await P.switchTo('p1', M.S); // ya sin fallos: todo en su sitio
  assert.deepEqual(a.expenses.map(e => e.id), ['A1']);
  assert.deepEqual(data.get('state@' + P.profiles().list[1].id).expenses.map(e => e.id), ['B1']);
});

test('lo de la red (S.live) va en su propia clave y solo se reescribe si cambia (A-17)', async () => {
  fresh();
  M.S.live.osmSites = {items: [{id: 'OSM_node_1'}]};
  assert.equal(await M.save(), true);
  assert.equal(data.get('state').live, undefined, 'el estado no lleva lo de la red');
  const L = data.get(M.LIVE_KEY);
  assert.equal(L.rev, data.get('state').liveRev);
  // un apunte nuevo: se guarda el estado, no lo de la red
  const sets = [];
  const put = data.set.bind(data); data.set = (k, v) => { sets.push(k); return put(k, v); };
  try {
    M.S.expenses.push(entry({id: 'g9'}));
    await M.save();
    assert.deepEqual(sets, ['state']);
    sets.length = 0; M.S.live.lastUpdate = 'x'; await M.save();
    assert.deepEqual(sets.sort(), [M.LIVE_KEY, 'state'].sort(), 'si cambia, las dos juntas');
  } finally { data.set = put; }
  await M.loadState();
  assert.deepEqual(M.S.live.osmSites, {items: [{id: 'OSM_node_1'}]});
  assert.equal(M.S.liveRev, undefined);
  // un guardado a medias (sin IndexedDB no es atómico): la clave aparte, más nueva, se usa igual
  data.set(M.LIVE_KEY, {rev: 'otra', live: {lastUpdate: 'nuevo'}});
  await M.loadState();
  assert.equal(M.S.live.lastUpdate, 'nuevo');
  // un estado con lo de la red dentro (de antes, o traído de otro perfil) no toma la clave aparte de otro
  data.set('state', {...data.get('state'), liveRev: undefined, live: {lastUpdate: 'viejo'}});
  await M.loadState();
  assert.equal(M.S.live.lastUpdate, 'viejo');
  assert.equal(M.S.live.osmSites, undefined);
});


test('abierta en otra ventana: esta deja de guardar y no pisa lo que guarde la otra', async () => {
  fresh(); assert.equal(await M.save(), true);
  const saved = data.get('state');
  M.stopSaving();
  M.S.expenses.push(entry({id: 'tarde'}));
  assert.equal(await M.save(), false);
  assert.deepEqual(data.get('state'), saved);
});
