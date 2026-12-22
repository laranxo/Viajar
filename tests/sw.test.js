// Service worker (sw.js) al aceptar una versión nueva, con cachés de mentira: qué se conserva si algo se corta o no cabe.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const SCOPE = 'https://x.test/app/', src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const NOW = /const C = '([^']+)'/.exec(src)[1], REGION = 'data/db/norte_africa.json';
const url = u => new URL(typeof u === 'string' ? u : u.url, SCOPE).href;

/** Cachés de mentira: {nombre: {archivo: texto}}. full: archivos que no caben en la nueva. Devuelve {caches, activate, text}. */
function worker(init, full = []) {
  const store = new Map(), on = {};
  const cache = (name, m) => ({match: async u => m.get(url(u))?.clone(), keys: async () => [...m.keys()].map(u => new Request(u)),
    put: async (u, r) => { if (name === NOW && full.some(f => url(f) === url(u))) throw new Error('QuotaExceededError'); m.set(url(u), r); }});
  const caches = {open: async n => { if (!store.has(n)) store.set(n, cache(n, new Map())); return store.get(n); }, keys: async () => [...store.keys()], delete: async n => store.delete(n)};
  const self = {registration: {scope: SCOPE}, navigator: {languages: ['es']}, clients: {claim() {}}, addEventListener: (k, f) => { on[k] = f; }};
  vm.runInNewContext(src, {self, caches, location: new URL(SCOPE), URL, Request, Response, crypto, Uint8Array, Promise, Date, Math, setTimeout, clearTimeout, fetch: async () => { throw new Error('sin red'); }});
  const ready = Promise.all(Object.entries(init).map(async ([n, files]) => { const c = store.get(n) || await caches.open(n); for (const [f, x] of Object.entries(files)) await c.put(f, new Response(x)).catch(() => {}); }));
  return {activate: async () => { await ready; let p; on.activate({waitUntil: x => { p = x; }}); await p; },
    text: async (n, f) => (await (await caches.open(n)).match(f))?.text(), names: () => [...store.keys()]};
}
const DONE = {'sw-huellas': '{}'}, OLD = 'xeito-overland-v100', MID = 'xeito-overland-v101';

test('al aceptar, los datos vienen de la versión en uso y las anteriores se borran', async () => {
  const w = worker({[OLD]: {...DONE, [REGION]: 'región'}, [NOW]: DONE});
  await w.activate();
  assert.equal(await w.text(NOW, REGION), 'región'); assert.ok(!w.names().includes(OLD));
});

test('si una actualización se cortó antes de borrar la anterior, la siguiente parte de la que se usaba, no de la más vieja', async () => {
  const w = worker({[OLD]: {...DONE, 'sw-en-uso': OLD, [REGION]: 'vieja'}, [MID]: {...DONE, 'sw-en-uso': MID, [REGION]: 'al día'}, [NOW]: DONE});
  await w.activate();
  assert.equal(await w.text(NOW, REGION), 'al día');
});

test('una versión descargada y nunca aceptada no cuenta como la que se usaba', async () => {
  const w = worker({[OLD]: {...DONE, [REGION]: 'en uso'}, [MID]: {...DONE, [REGION]: 'sin aceptar'}, [NOW]: DONE});
  await w.activate();
  assert.equal(await w.text(NOW, REGION), 'en uso');
});

test('con el móvil lleno, lo que no cabe se queda en la versión anterior, que no se borra', async () => {
  const w = worker({[OLD]: {...DONE, [REGION]: 'región'}, [NOW]: DONE}, [REGION]);
  await w.activate();
  assert.equal(await w.text(OLD, REGION), 'región');
});
