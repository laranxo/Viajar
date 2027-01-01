// Lo común a las pruebas de pantalla (tests/e2e.mjs y tests/e2e/*.mjs): servidores de prueba, navegador, página y ayudantes.
// Se carga una vez por grupo: sus pruebas comparten el navegador y la página, y cada una sigue con el estado que dejó la anterior.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {jpeg} from '../jpegexif.mjs';

export const ENGINE = process.env.BROWSER || 'chromium';
export const engine = createRequire(import.meta.url)('playwright')[ENGINE];
export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml'};

// respuesta con rangos de bytes, como GitHub Pages y la red de Hugging Face: los mapas .pmtiles se leen por partes
export function send(req, res, body, type, extra = {}) {
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
  if (m) {
    const a = +m[1], b = Math.min(m[2] ? +m[2] : body.length - 1, body.length - 1);
    res.writeHead(206, {...extra, 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${body.length}`, 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes'});
    return res.end(body.subarray(a, b + 1));
  }
  res.writeHead(200, {...extra, 'Content-Type': type, 'Content-Length': body.length, 'Accept-Ranges': 'bytes'}); res.end(body);
}
// servidor estático mínimo (sin dependencias); OVERRIDE sirve otro contenido para un archivo (simular una versión nueva)
export const OVERRIDE = new Map();
// DELAY: archivo → ms que tarda en contestar (red muy lenta); FAIL: archivos que contestan 500 (no llegan)
export const DELAY = new Map(), FAIL = new Set();
// SEEN.files: archivos pedidos al servidor (si no es null), para ver qué descarga una versión nueva
export const SEEN = {files: null};
export const server = createServer(async (req, res) => {
  const file = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  SEEN.files?.add(file);
  if (DELAY.has(file)) await new Promise(r => setTimeout(r, DELAY.get(file)));
  if (FAIL.has(file)) { res.writeHead(500); return res.end(); }
  try {
    send(req, res, OVERRIDE.has(file) ? Buffer.from(OVERRIDE.get(file)) : await readFile(join(ROOT, file)), TYPES[extname(file)] || 'application/octet-stream');
  }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
// imitación del repositorio de mapas de Hugging Face, en otro origen: index.json directo y cada .pmtiles con una
// redirección a una dirección firmada de su red de distribución; todo con CORS. HITS cuenta las peticiones.
export const MAPS = {'MA-N': await readFile(join(ROOT, 'tests/fixtures/MA-N.pmtiles'))};
// el relieve va en otro repositorio de datos (/relieve/…), con el mismo formato de índice
const SHADE = {'MA-N': await readFile(join(ROOT, 'tests/fixtures/relieve-MA-N.pmtiles'))};
const SHADE_INDEX = JSON.stringify({generated: '2026-01-01', source: 'Prueba', license: 'Copernicus DEM (prueba)', countries: {'MA-N': {name: 'Marruecos norte (prueba)', country: 'MA', file: 'MA-N.pmtiles', bytes: SHADE['MA-N'].length, maxzoom: 6, bbox: [-10, 30.9, -0.9, 36]}}});
export const MAP_INDEX = JSON.stringify({build: '20260101', generated: '2026-01-01', source: 'Prueba', license: 'ODbL', countries: {'MA-N': {name: 'Marruecos norte (prueba)', country: 'MA', file: 'MA-N.pmtiles', bytes: MAPS['MA-N'].length, maxzoom: 6, bbox: [-10, 30.9, -0.9, 36]}, AD: {name: 'Andorra (prueba)', country: 'AD', file: 'AD.pmtiles', bytes: 6655494, maxzoom: 14, bbox: [1.4, 42.4, 1.8, 42.7]}, 'DZ-HO': {name: 'Hoggar (prueba)', country: 'DZ', file: 'DZ-HO.pmtiles', bytes: 2e6, maxzoom: 8, bbox: [0.9, 18.9, 12, 26.2]}}});
export const HITS = {resolve: 0, cdn: 0};
// HF_INDEX.maps: otro índice de mapas (simular una versión nueva o un mapa que deja de publicarse)
export const HF_INDEX = {maps: null};
// CDN_FAIL: cuántas lecturas más de size bytes (los trozos de la descarga, no las teselas que lee el mapa) contesta la red
// de distribución antes de cortarse (descarga a medias); DL: cuántas de esas pidió
export const CDN_FAIL = {after: Infinity, size: 0}, DL_HITS = {n: 0};
export const hf = createServer((req, res) => {
  const cors = {'Access-Control-Allow-Origin': '*'}, path = new URL(req.url, 'http://x').pathname;
  let m;
  if (path === '/resolve/main/index.json') return send(req, res, Buffer.from(HF_INDEX.maps ?? MAP_INDEX), 'application/json', cors);
  if (path === '/relieve/resolve/main/index.json') return send(req, res, Buffer.from(SHADE_INDEX), 'application/json', cors);
  if ((m = /^\/relieve\/resolve\/main\/(.+)\.pmtiles$/.exec(path)) && SHADE[m[1]]) return send(req, res, SHADE[m[1]], 'application/octet-stream', cors);
  if ((m = /^\/resolve\/main\/(.+)\.pmtiles$/.exec(path)) && MAPS[m[1]]) { HITS.resolve++; res.writeHead(302, {...cors, Location: `/cdn/${m[1]}.pmtiles?firma=1`}); return res.end(); }
  if ((m = /^\/cdn\/(.+)\.pmtiles$/.exec(path)) && MAPS[m[1]]) { HITS.cdn++; const rg = /bytes=(\d+)-(\d+)/.exec(req.headers.range || ''); if (rg && CDN_FAIL.size && (+rg[2] - +rg[1] + 1 === CDN_FAIL.size || +rg[1] > 0 && +rg[1] % CDN_FAIL.size === 0)) { /* un trozo (el último, más corto) */ DL_HITS.n++; if (CDN_FAIL.after-- <= 0) { res.writeHead(503, cors); return res.end(); } } return send(req, res, MAPS[m[1]], 'application/octet-stream', cors); }
  res.writeHead(404, cors); res.end();
}).listen(0);
export const HF0 = `http://127.0.0.1:${hf.address().port}/`;
/** Carpeta donde guardar capturas para revisar a mano (SHOTS=/ruta npm run e2e); sin ella no se hacen. */
export const SHOTS = process.env.SHOTS;
export const URL0 = `http://localhost:${server.address().port}/`;

export const browser = await engine.launch();
console.log('Navegador:', ENGINE, browser.version());
// el móvil en español: la app sale en el idioma del móvil y las pruebas leen los textos en español
export const page = await browser.newPage({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
// sin red exterior: las pruebas no dependen de servicios de terceros (WebKit también pasa por aquí las blob: de las fotos)
await page.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
// contador anónimo (js/stats.js): sus avisos se apuntan aquí y no salen (en localhost no debe enviarse ninguno)
export const gc = [];
await page.route('https://*.goatcounter.com/**', r => { gc.push(r.request()); return r.fulfill({status: 200, contentType: 'image/gif', body: ''}); });
export const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('  ⚠ pageerror:', e.stack || e.message); }); // en el registro, con la prueba en curso y la pila
/** Espera a que fn (que puede ser asíncrona, p. ej. con import()) devuelva algo verdadero en la página. */
export const until = async (fn, arg, ms = 15000, pg = page) => { for (const end = Date.now() + ms; Date.now() < end; await pg.waitForTimeout(100)) if (await pg.evaluate(fn, arg)) return; throw new Error('until: ' + fn); };
/** Espera a que la app haya arrancado: con el procesador ocupado tarda más de medio segundo. Si no llega a arrancar (hay pruebas
 *  de eso), sigue: lo dirá la prueba. */
export const started = (pg = page) => pg.waitForFunction(() => window.xoStarted, null, {timeout: 15000}).catch(() => {});
/** Abre una pantalla en la página común. Ir a la que ya está abierta vuelve a cargar la app entera. */
export const go = async hash => { await page.goto(URL0 + '#' + hash); await started(); await page.waitForTimeout(500); };
/** La ventana de crear y editar (js/formui.js): un campo suyo, y «Guardar» hasta que se cierra. */
export const W = k => `#formWin [data-k="${k}"]`;
export const saveWin = async () => { await page.click('#formWin .win-btns .pri'); await page.waitForSelector('#formWin[hidden]', {state: 'attached'}); };
// Las pruebas tocan lo que hay dentro de los bloques: se despliegan solos al pintarse (queda recordado, como si el
// usuario los abriera). La prueba de los bloques plegables (js/fold.js) lo apaga con keepOpen(false) para verlos como salen.
/** Lo mismo en una página aparte (browser.newPage), antes de abrirla: al entrar en cada pantalla todo sale plegado. */
export const openFolds = pg => pg.addInitScript(() => { if (window === top && location.protocol === 'http:') new MutationObserver(() => {
  if (sessionStorage.e2eFolds !== 'no') document.querySelectorAll('main .fold-h:not(.fold-open) > .fold-b').forEach(b => b.click());
  // y «Más» de apuntar un gasto y de «El día»
  if (sessionStorage.e2eFolds !== 'no') document.querySelectorAll('#qf details.fx, #hf details.fx').forEach(d => { d.open = true; });
}).observe(document, {childList: true, subtree: true}); });
await openFolds(page);
// sin medir los tirones del mapa (js/power.js): en el servidor de pruebas pinta a ratos lento y lo pasaría a Ligero
await page.addInitScript(() => { window.xoPaintCheck = false; });
export const keepOpen = on => page.evaluate(on => { sessionStorage.e2eFolds = on ? '' : 'no'; }, on);
// ONLY=texto npm run e2e corre solo las pruebas cuyo nombre lo contiene (para repetir las que fallan)
// Por si una prueba deja a la página principal sin la ventana que guarda (js/onewin.js): al acabar, la recupera.
const reclaim = async () => { if (await page.locator('#otherWin').count()) { console.log('  (la página principal recupera la ventana)'); await page.reload(); await started(); await page.waitForTimeout(500); } };
export const ok = (name, fn, always) => !always && process.env.ONLY && !process.env.ONLY.split('|').some(x => name.includes(x)) ? Promise.resolve() : fn().then(() => console.log('✓', name), e => { console.log('✗', name, '\n ', e.message, e.stack?.match(/tests\/e2e\/\w+\.mjs:\d+/)?.[0] || ''); process.exitCode = 1; }).then(reclaim);

/** Abre el viaje de ejemplo, para mirar las pantallas con contenido (cada grupo empieza vacío), y espera a que esté entero: con una espera fija, a ratos llegaba tarde y cambiaba de pantalla en medio de la prueba. */
export async function openExample(pg = page) {
  await pg.goto(URL0 + '#ayuda');
  await pg.click('[data-act=exOpen]');
  await until(async () => (await import('./js/profiles.js')).inExample() && location.hash === '#panel' && !!document.querySelector('.ej-bar'), null, 15000, pg);
}

/** Todas las pantallas del menú (secciones, cabecera y subpantallas), leídas de js/nav.js en la página. */
export const allTabs = () => page.evaluate(async () => { const n = await import('./js/nav.js'); return [...[...n.SECTIONS, n.HEADER].flatMap(s => s.tabs), ...n.SECTIONS.flatMap(s => s.sub || [])]; });
/** Pulsa una opción que puede ir dentro de un menú «⋯ Más» (details.smenu): primero abre el menú si está cerrado. */
export async function pick(sel, pg = page) {
  const b = pg.locator(sel).first(), menu = b.locator('xpath=ancestor::details[contains(@class,"smenu")][1]');
  if (await menu.count() && !await menu.evaluate(d => d.open)) await menu.locator('summary').click();
  await b.click();
}
/** «＋ Nueva ruta» desde una ruta ya hecha, en la pantalla Ruta. */
export async function baseRoute(id) {
  await page.click('main [data-act=newRoute]'); await page.click('#newr [data-act=newRouteBase]'); await page.selectOption('#newrBase', id); await page.click('[data-act=nrCreate]'); await page.waitForSelector('#nrForm', {state: 'detached'});
}
/** «Copiar la actual» en Escenarios y «Crear ruta». */
export async function copyRoute() {
  await page.click('main [data-act=scnDup]'); await page.click('[data-act=nrCreate]'); await page.waitForSelector('#nrForm', {state: 'detached'});
}
/** Pasa a otro vehículo en «Mis vehículos» (su id o su puesto en la lista); si ya es el que está en uso, nada. */
export async function useVeh(which) {
  await go('vehiculo');
  const id = await page.evaluate(async w => { const {S} = await import('./js/model.js'), v = typeof w === 'number' ? S.vehicles[w] : S.vehicles.find(x => x.id === w); return v.id === S.vehicleId ? '' : v.id; }, which);
  if (!id) return;
  await page.click('main [data-act=mine]'); await page.click(`#mine [data-act=vehUse][data-id="${id}"]`); await page.waitForSelector('#mine', {state: 'detached'});
}
/** Elige archivos como una persona: toca el botón del campo id y los da en el selector. mid(): qué pasa con el selector abierto. */
export async function chooseFile(id, files, mid = () => {}) {
  const [ch] = await Promise.all([page.waitForEvent('filechooser'), pick(`label[for=${id}]`)]);
  await mid(); await ch.setFiles(files);
}
/** Pregunta algo al service worker de pg y espera su respuesta. */
export const askSw = (pg, msg) => pg.evaluate(m => new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); navigator.serviceWorker.controller.postMessage(m, [ch.port2]); }), msg);
/** Hace creer a la página principal que va por 'wifi' o 'cellular' ('' = el navegador no lo dice, como en iPhone). */
export const conn = type => page.evaluate(v => Object.defineProperty(navigator, 'connection', {configurable: true, value: v ? {type: v} : undefined}), type);
export {assert, readFile, join, jpeg};
