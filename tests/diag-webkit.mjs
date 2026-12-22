// TEMPORAL (se quita antes de fusionar): qué hace desaparecer un mapa guardado en WebKit.
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {ENGINE, URL0, HF0, MAPS, MAP_INDEX, HF_INDEX, browser, server, hf} from './e2e/comun.mjs';
const engine = createRequire(import.meta.url)('playwright')[ENGINE];
const all = JSON.parse(MAP_INDEX); MAPS['MA-S'] = MAPS['MA-N'];
all.countries['MA-S'] = {...all.countries['MA-N'], name: 'Sur', file: 'MA-S.pmtiles'}; HF_INDEX.maps = JSON.stringify(all);
console.log('tamaño', MAPS['MA-N'].length);
const spy = () => { for (const k of ['delete', 'put']) { const f = Cache.prototype[k]; Cache.prototype[k] = function (r, ...a) { console.log(`[${k}] ${r.url || r} ${k === 'delete' ? new Error().stack.split('\n').slice(1, 5).join(' < ') : ''}`); return f.call(this, r, ...a).then(x => { console.log(`[${k} fin] ${r.url || r} ${x}`); return x; }, e => { console.log(`[${k} ERROR] ${r.url || r} ${e}`); throw e; }); }; }
  const d = CacheStorage.prototype.delete; CacheStorage.prototype.delete = function (n) { console.log('[caches.delete] ' + n); return d.call(this, n); }; };
async function run(name, ctx) {
  console.log('\n######', name); await ctx.addInitScript(spy);
  const p = await ctx.newPage(); p.on('console', m => /^\[/.test(m.text()) && console.log('   ', m.text())); p.on('pageerror', e => console.log('    pageerror', e.message));
  await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
  const st = async k => console.log(k, await p.evaluate(async () => { const out = {}; for (const n of await caches.keys()) { const c = await caches.open(n); out[n] = []; for (const r of await c.keys()) { const h = await c.match(r); out[n].push(new URL(r.url).pathname + ':' + (h ? (await h.blob()).size : 'NO')); } } return JSON.stringify(out); }).catch(e => 'ERROR ' + e.message));
  // sin la app: cuerpo normal y cuerpo en flujo, de varios tamaños
  await p.goto(URL0 + 'avisos/index.html');
  await p.evaluate(async () => { const c = await caches.open('crudo'); for (const n of [10, 1e5, 3e6]) { const b = new Uint8Array(n); await c.put(`b/buf${n}`, new Response(b)); await c.put(`b/str${n}`, new Response(new ReadableStream({start(k) { k.enqueue(b); k.close(); }}))); } });
  await st('crudo'); await p.reload(); await st('crudo tras recargar'); await p.waitForTimeout(3000); await st('crudo +3 s');
  await p.goto(URL0 + '#mapa'); await p.waitForTimeout(2500);
  await p.evaluate(async url => { const {S, save} = await import('./js/model.js'); S.settings.mapsUrl = url + 'resolve/main'; await save(); }, HF0);
  const get = c => p.evaluate(async c => { const B = await import('./js/basemap.js'); await B.downloadMap((await B.mapIndex()).countries[c]); }, c);
  await get('MA-N'); await st('descargado'); await p.waitForTimeout(3000); await st('+3 s');
  await p.goto(URL0 + '#panel'); await p.waitForTimeout(800); await p.goto(URL0 + '#mapa'); await p.waitForTimeout(2000); await st('panel y mapa');
  await p.reload(); await st('recargada'); await p.waitForTimeout(1000); await st('recargada +1'); await p.waitForTimeout(4000); await st('recargada +5');
  await get('MA-N'); await st('otra vez'); await get('MA-S'); await st('con el sur');
  await p.evaluate(async () => (await import('./js/basemap.js')).removeMap({file: 'MA-S.pmtiles'})); await st('sin el sur'); await p.waitForTimeout(3000); await st('+3 s');
  await ctx.setOffline(true); await p.waitForTimeout(1500); await st('sin red'); await ctx.setOffline(false); await p.waitForTimeout(1500); await st('con red');
  await p.goto('about:blank'); await p.waitForTimeout(2000); await p.goto(URL0 + '#mapa'); await p.waitForTimeout(3000); await st('salir y volver');
  await ctx.close();
}
try {
  await run('efímero', await browser.newContext({serviceWorkers: 'block', locale: 'es-ES'}));
  const dir = mkdtempSync(join(tmpdir(), 'wk')), opts = {serviceWorkers: 'block', locale: 'es-ES'};
  await run('persistente', await engine.launchPersistentContext(dir, opts));
  const c = await engine.launchPersistentContext(dir, opts), p = await c.newPage(); await p.goto(URL0 + 'avisos/index.html');
  console.log('app cerrada y abierta', await p.evaluate(async () => { const o = {}; for (const n of await caches.keys()) o[n] = (await (await caches.open(n)).keys()).map(r => new URL(r.url).pathname); return JSON.stringify(o); })); await c.close();
} catch (e) { console.log('FALLO', e); }
await browser.close(); server.close(); hf.close();
