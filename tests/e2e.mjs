// Pruebas de pantalla en un navegador real (Playwright) a tamaño de móvil.
// Ejecutar: npm run e2e (Chromium, como Android) o npm run e2e:webkit (WebKit, el motor de Safari en iPhone).
// Necesita el paquete «playwright» instalado y el navegador correspondiente.
// Comprueba que todas las pantallas se pintan sin errores y los flujos principales: menú, En ruta,
// consumo real desde Gastos, alta de un país, validación de números y que cada paso de los tutoriales encuentra su elemento.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {jpeg} from './jpegexif.mjs';

const ENGINE = process.env.BROWSER || 'chromium';
const engine = createRequire(import.meta.url)('playwright')[ENGINE];
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml'};

// respuesta con rangos de bytes, como GitHub Pages y la red de Hugging Face: los mapas .pmtiles se leen por partes
function send(req, res, body, type, extra = {}) {
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
  if (m) {
    const a = +m[1], b = Math.min(m[2] ? +m[2] : body.length - 1, body.length - 1);
    res.writeHead(206, {...extra, 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${body.length}`, 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes'});
    return res.end(body.subarray(a, b + 1));
  }
  res.writeHead(200, {...extra, 'Content-Type': type, 'Content-Length': body.length, 'Accept-Ranges': 'bytes'}); res.end(body);
}
// servidor estático mínimo (sin dependencias); OVERRIDE sirve otro contenido para un archivo (simular una versión nueva)
const OVERRIDE = new Map();
// DELAY: archivo → ms que tarda en contestar (red muy lenta); FAIL: archivos que contestan 500 (no llegan)
const DELAY = new Map(), FAIL = new Set();
// SEEN: archivos pedidos al servidor (si no es null), para ver qué descarga una versión nueva
let SEEN = null;
const server = createServer(async (req, res) => {
  const file = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  SEEN?.add(file);
  if (DELAY.has(file)) await new Promise(r => setTimeout(r, DELAY.get(file)));
  if (FAIL.has(file)) { res.writeHead(500); return res.end(); }
  try {
    send(req, res, OVERRIDE.has(file) ? Buffer.from(OVERRIDE.get(file)) : await readFile(join(ROOT, file)), TYPES[extname(file)] || 'application/octet-stream');
  }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
// imitación del repositorio de mapas de Hugging Face, en otro origen: index.json directo y cada .pmtiles con una
// redirección a una dirección firmada de su red de distribución; todo con CORS. HITS cuenta las peticiones.
const MAPS = {'MA-N': await readFile(join(ROOT, 'tests/fixtures/MA-N.pmtiles'))};
// el relieve va en otro repositorio de datos (/relieve/…), con el mismo formato de índice
const SHADE = {'MA-N': await readFile(join(ROOT, 'tests/fixtures/relieve-MA-N.pmtiles'))};
const SHADE_INDEX = JSON.stringify({generated: '2026-01-01', source: 'Prueba', license: 'Copernicus DEM (prueba)', countries: {'MA-N': {name: 'Marruecos norte (prueba)', country: 'MA', file: 'MA-N.pmtiles', bytes: SHADE['MA-N'].length, maxzoom: 6, bbox: [-10, 30.9, -0.9, 36]}}});
const MAP_INDEX = JSON.stringify({build: '20260101', generated: '2026-01-01', source: 'Prueba', license: 'ODbL', countries: {'MA-N': {name: 'Marruecos norte (prueba)', country: 'MA', file: 'MA-N.pmtiles', bytes: MAPS['MA-N'].length, maxzoom: 6, bbox: [-10, 30.9, -0.9, 36]}, AD: {name: 'Andorra (prueba)', country: 'AD', file: 'AD.pmtiles', bytes: 6655494, maxzoom: 14, bbox: [1.4, 42.4, 1.8, 42.7]}, 'DZ-HO': {name: 'Hoggar (prueba)', country: 'DZ', file: 'DZ-HO.pmtiles', bytes: 2e6, maxzoom: 8, bbox: [0.9, 18.9, 12, 26.2]}}});
const HITS = {resolve: 0, cdn: 0};
// HF_INDEX.maps: otro índice de mapas (simular una versión nueva o un mapa que deja de publicarse)
const HF_INDEX = {maps: null};
// CDN_FAIL: cuántas lecturas más de size bytes (los trozos de la descarga, no las teselas que lee el mapa) contesta la red
// de distribución antes de cortarse (descarga a medias); DL: cuántas de esas pidió
const CDN_FAIL = {after: Infinity, size: 0}, DL_HITS = {n: 0};
const hf = createServer((req, res) => {
  const cors = {'Access-Control-Allow-Origin': '*'}, path = new URL(req.url, 'http://x').pathname;
  let m;
  if (path === '/resolve/main/index.json') return send(req, res, Buffer.from(HF_INDEX.maps ?? MAP_INDEX), 'application/json', cors);
  if (path === '/relieve/resolve/main/index.json') return send(req, res, Buffer.from(SHADE_INDEX), 'application/json', cors);
  if ((m = /^\/relieve\/resolve\/main\/(.+)\.pmtiles$/.exec(path)) && SHADE[m[1]]) return send(req, res, SHADE[m[1]], 'application/octet-stream', cors);
  if ((m = /^\/resolve\/main\/(.+)\.pmtiles$/.exec(path)) && MAPS[m[1]]) { HITS.resolve++; res.writeHead(302, {...cors, Location: `/cdn/${m[1]}.pmtiles?firma=1`}); return res.end(); }
  if ((m = /^\/cdn\/(.+)\.pmtiles$/.exec(path)) && MAPS[m[1]]) { HITS.cdn++; const rg = /bytes=(\d+)-(\d+)/.exec(req.headers.range || ''); if (rg && CDN_FAIL.size && (+rg[2] - +rg[1] + 1 === CDN_FAIL.size || +rg[1] > 0 && +rg[1] % CDN_FAIL.size === 0)) { /* un trozo (el último, más corto) */ DL_HITS.n++; if (CDN_FAIL.after-- <= 0) { res.writeHead(503, cors); return res.end(); } } return send(req, res, MAPS[m[1]], 'application/octet-stream', cors); }
  res.writeHead(404, cors); res.end();
}).listen(0);
const HF0 = `http://127.0.0.1:${hf.address().port}/`;
/** Carpeta donde guardar capturas para revisar a mano (SHOTS=/ruta npm run e2e); sin ella no se hacen. */
const SHOTS = process.env.SHOTS;
const URL0 = `http://localhost:${server.address().port}/`;

const browser = await engine.launch();
console.log('Navegador:', ENGINE, browser.version());
// el móvil en español: la app sale en el idioma del móvil y las pruebas leen los textos en español
const page = await browser.newPage({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
// sin red exterior: las pruebas no dependen de servicios de terceros (WebKit también pasa por aquí las blob: de las fotos)
await page.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
// contador anónimo (js/stats.js): sus avisos se apuntan aquí y no salen (en localhost no debe enviarse ninguno)
const gc = [];
await page.route('https://*.goatcounter.com/**', r => { gc.push(r.request()); return r.fulfill({status: 200, contentType: 'image/gif', body: ''}); });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('  ⚠ pageerror:', e.stack || e.message); }); // en el registro, con la prueba en curso y la pila
/** Espera a que fn (que puede ser asíncrona, p. ej. con import()) devuelva algo verdadero en la página. */
const until = async (fn, arg, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(100)) if (await page.evaluate(fn, arg)) return; throw new Error('until: ' + fn); };
const go = async hash => { await page.goto(URL0 + '#' + hash); await page.waitForTimeout(500); };
// Las pruebas tocan lo que hay dentro de los bloques: se despliegan solos al pintarse (queda recordado, como si el
// usuario los abriera). La prueba de los bloques plegables (js/fold.js) lo apaga con keepOpen(false) para verlos como salen.
await page.addInitScript(() => { if (window === top && location.protocol === 'http:') new MutationObserver(() => {
  if (sessionStorage.e2eFolds !== 'no') document.querySelectorAll('main .fold-h:not(.fold-open) > .fold-b').forEach(b => b.click());
}).observe(document, {childList: true, subtree: true}); });
// sin medir los tirones del mapa (js/power.js): en el servidor de pruebas pinta a ratos lento y lo pasaría a Ligero
await page.addInitScript(() => { window.xoPaintCheck = false; });
const keepOpen = on => page.evaluate(on => { sessionStorage.e2eFolds = on ? '' : 'no'; }, on);
// ONLY=texto npm run e2e corre solo las pruebas cuyo nombre lo contiene (para repetir las que fallan)
// Por si una prueba deja a la página principal sin la ventana que guarda (js/onewin.js): al acabar, la recupera.
const reclaim = async () => { if (await page.locator('#otherWin').count()) { console.log('  (la página principal recupera la ventana)'); await page.reload(); await page.waitForTimeout(500); } };
const ok = (name, fn) => process.env.ONLY && !process.env.ONLY.split('|').some(x => name.includes(x)) ? Promise.resolve() : fn().then(() => console.log('✓', name), e => { console.log('✗', name, '\n ', e.message); process.exitCode = 1; }).then(reclaim);

try {
  await go('panel');
  const tabs = await page.evaluate(async () => { const n = await import('./js/nav.js'); return [...[...n.SECTIONS, n.HEADER].flatMap(s => s.tabs), ...n.SECTIONS.flatMap(s => s.sub || [])]; });

  await ok('todas las pantallas se pintan sin errores', async () => {
    for (const t of tabs) { await go(t); assert.ok((await page.textContent('main')).length > 50, t); }
    assert.deepEqual(errors, []);
  });

  await ok('primer uso en 3 pasos: aviso corto en el Panel, luego con qué viajas; aviso resumido en Fuentes y entero en Acerca de', async () => {
    await go('panel');
    assert.match(await page.textContent('main .ob'), /Paso|orientativo[\s\S]*no descarga nada sola/);
    assert.equal(await page.$('[data-act=privacyOk]'), null, 'un solo aviso a la vez');
    await page.click('[data-act=obNotice]'); await page.waitForTimeout(300);
    assert.equal(await page.$('[data-act=obNotice]'), null);
    await go('panel');
    assert.equal(await page.$('[data-act=obNotice]'), null, 'no vuelve a salir');
    assert.match(await page.textContent('main .ob'), /¿Con qué viajas\?[\s\S]*Usar el de ejemplo/);
    assert.ok(await page.locator('main .ob [data-act=obVeh]').count() >= 6);
    await go('datos');
    assert.match(await page.textContent('main'), /orientativos y sin garantía/);
    await page.click('[data-act=goNotice]'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => location.hash), '#ajustes');
    assert.match(await page.textContent('#aviso'), /no se hacen responsables/);
    assert.deepEqual(errors, []);
  });

  await ok('tablas en fichas en el móvil: en 320 px no hay que desplazarlas de lado (C-07); Escenarios, con la 1.ª columna fija', async () => {
    await page.setViewportSize({width: 320, height: 640});
    try {
      for (const h of ['presupuesto', 'combustible', 'calendario', 'gastos']) {
        await go(h);
        const wide = await page.evaluate(() => [...document.querySelectorAll('main .scroll')].filter(e => e.scrollWidth > e.clientWidth + 1 && !e.querySelector('table.cmp')).map(e => e.querySelector('th,td')?.textContent));
        assert.deepEqual(wide, [], `${h}: tablas que se salen`);
        // ninguna etiqueta de ficha más ancha que su sitio («Desfavorable» se montaba sobre la cifra en Presupuesto)
        const over = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d');
          return [...document.querySelectorAll('main .stack td[data-l]')].filter(td => td.offsetParent).filter(td => {
            const cs = getComputedStyle(td, '::before'); if (cs.content === 'none') return false;
            c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const room = cs.float === 'none' ? td.clientWidth : parseFloat(cs.width);
            return Math.max(...td.dataset.l.split(/\s+/).map(w => c.measureText(w).width)) > room + 0.5;
          }).map(td => td.dataset.l); });
        assert.deepEqual(over, [], `${h}: etiquetas que no caben`);
      }
      await go('escenarios');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('table.cmp tbody td')).position), 'sticky');
    } finally { await page.setViewportSize({width: 400, height: 850}); }
  });

  await ok('móvil en horizontal: cabecera en una línea y menú bajo, con sitio para el contenido (C-13)', async () => {
    await page.setViewportSize({width: 915, height: 412});
    try {
      await go('hoy');
      const m = await page.evaluate(() => ({hdr: document.querySelector('header').offsetHeight, secs: document.querySelector('#secs').offsetHeight,
        help: document.querySelector('#helpBtn').getBoundingClientRect().right <= innerWidth, tabs: document.querySelectorAll('#tabs a').length}));
      assert.ok(m.hdr <= 60 && m.secs <= 50 && m.help && m.tabs >= 3, JSON.stringify(m));
    } finally { await page.setViewportSize({width: 400, height: 850}); }
  });

  await ok('menú: 5 secciones y las pantallas de cada una', async () => {
    assert.equal(await page.locator('#secs a').count(), 5);
    await page.click('#secs a:nth-child(4)'); await page.waitForTimeout(300);
    assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Vehículo', 'Combustible', 'Mantenimiento']);
    // cabecera: escenario, 💬, ⚙️ y la ayuda a la derecha del todo, en una línea a 320 px
    assert.deepEqual(await page.$$eval('.hdr-r > :not([hidden])', a => a.map(x => x.id)), ['scnSel', 'forumBtn', 'setBtn', 'helpBtn']);
    await page.setViewportSize({width: 320, height: 640});
    assert.ok(await page.evaluate(() => { const b = document.querySelector('.bar'); return b.scrollWidth <= b.clientWidth && document.querySelector('#helpBtn').getBoundingClientRect().right <= innerWidth; }), 'cabecera sin desbordar');
    await page.setViewportSize({width: 400, height: 850});
    // Ajustes desde ⚙️: el botón se marca, ninguna sección de abajo, y arriba las pantallas de la cabecera
    await page.click('#setBtn'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => location.hash), '#ajustes');
    assert.ok(await page.locator('#setBtn.on').count());
    assert.equal(await page.locator('#secs a.on').count(), 0);
    assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Foro', 'Ajustes', 'Ayuda']);
  });

  await ok('menú a medida: un perfil quita secciones, una pantalla oculta se abre por enlace y «Ver todo» lo devuelve', async () => {
    await go('ajustes');
    await page.click('[data-act=menuProfile][data-p=gastos]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.$$eval('#secs a', a => a.map(x => x.textContent.trim())), ['🗺️Ruta', '🧭Viaje', '💶Dinero']);
    assert.ok(!(await page.$$eval('#secs a', a => a.map(x => x.getAttribute('href')))).includes('#undefined'));
    for (const [w, h] of [[400, 850], [850, 400]]) {
      await page.setViewportSize({width: w, height: h});
      const r = await page.$$eval('#secs a', a => a.map(x => Math.round(x.getBoundingClientRect().width)));
      assert.ok(r.every(x => Math.abs(x - r[0]) <= 1) && r[0] * 3 > w * .8, `las 3 secciones se reparten el ancho a ${w}×${h}: ${r}`);
    }
    await page.setViewportSize({width: 400, height: 850});
    await go('panel'); // el enlace del vehículo en el Panel lleva a una pantalla oculta
    await page.click('main a[href="#vehiculo"]'); await page.waitForTimeout(300);
    assert.ok(await page.locator('main [data-act=menuShow]').isVisible(), 'franja «oculta en tu menú»');
    assert.ok((await page.$$eval('#tabs a.on', a => a.map(x => x.textContent))).includes('Vehículo'), 'marcada mientras se está en ella');
    await page.click('main [data-act=menuShow]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('main [data-act=menuShow]').count(), 0);
    await go('ajustes'); await page.click('[data-act=menuProfile][data-p=todo]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#secs a').count(), 5);
    assert.deepEqual(errors, []);
  });

  await ok('bloques plegados: salen con ▸ y su «?», se despliegan al tocar el título o todos a la vez, se recuerda y los enlaces los abren', async () => {
    const reset = () => page.evaluate(async () => { const m = await import('./js/model.js'); m.S.settings.folds = {}; await m.save(); });
    await keepOpen(false); await reset();
    try {
      // cada bloque de FOLDED sale plegado en su pantalla, con el «?» a la vista
      const folded = await page.evaluate(async () => (await import('./js/fold.js')).FOLDED);
      for (const tab of new Set(folded.map(id => id.split('.')[0]))) {
        await go(tab);
        for (const id of folded.filter(x => x.startsWith(tab + '.'))) {
          const st = await page.evaluate(id => { const q = document.querySelector(`main .hq[data-hq="${id}"]`), h = q?.closest('.fold-h');
            return h && {open: h.classList.contains('fold-open'), q: q.offsetParent !== null, body: [...h.parentElement.querySelectorAll('.fold-off')].length}; }, id);
          assert.ok(st, id + ': sin título plegable');
          assert.deepEqual([st.open, st.q, st.body > 0], [false, true, true], id);
        }
      }
      // Ajustes empieza corta; tocar el título despliega, se recuerda al recargar y vuelve a plegar
      await go('ajustes');
      const tall = () => page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
      const short = await tall();
      assert.ok(short < 2.5, 'Ajustes plegada mide ' + short.toFixed(1) + ' pantallas');
      const body = '#instalar + *';
      assert.equal(await page.isVisible(body), false);
      await page.click('#instalar', {position: {x: 60, y: 10}});
      assert.equal(await page.isVisible(body), true);
      assert.equal(await page.getAttribute('#instalar .fold-b', 'aria-expanded'), 'true');
      await page.waitForTimeout(300); await page.reload(); await page.waitForTimeout(500);
      assert.equal(await page.isVisible(body), true, 'se recuerda al recargar');
      await page.click('#instalar .fold-b');
      assert.equal(await page.isVisible(body), false);
      // el «?» de un título plegado abre su ayuda sin desplegar el bloque
      await page.click('#instalar .hq'); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#helpPanel'), true);
      assert.equal(await page.isVisible(body), false);
      await page.click('#helpPanel button[data-help=close]');
      // un enlace a un bloque plegado lo abre
      await page.evaluate(async () => (await import('./js/nav.js')).goTo('ajustes', 'partidas')); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#partidas + *'), true);
      // botón de todos, abajo a la derecha con ↑ ↓: con alguno plegado los despliega; con todos abiertos, los pliega
      await reset(); await go('ajustes');
      const all = '#jump .fold-all', states = () => page.$$eval('main .fold-h', hs => hs.map(h => h.classList.contains('fold-open')));
      assert.equal(await page.isVisible(all), true);
      assert.equal(await page.textContent(all), '▾ Desplegar todo');
      await page.click(all);
      assert.ok((await states()).every(Boolean), 'todos abiertos');
      assert.equal(await page.textContent(all), '▸ Plegar todo');
      await page.reload(); await page.waitForTimeout(500);
      assert.ok((await states()).every(Boolean), 'se recuerda al recargar');
      await page.click(all);
      assert.ok(!(await states()).some(Boolean), 'todos plegados');
      const [b, s, w] = await page.evaluate(() => [document.querySelector('#jump .fold-all').getBoundingClientRect().toJSON(), document.querySelector('#secs').getBoundingClientRect().top, innerWidth]);
      assert.ok(b.bottom <= s && b.right <= w, 'sobre el menú de abajo, en pantalla');
      // sin dos bloques plegables no sale
      for (const tab of tabs) {
        await go(tab);
        if (await page.locator('main .fold-h').count() < 2) { assert.equal(await page.isVisible(all), false, tab); break; }
      }
    } finally { await keepOpen(true); await reset(); } // que las demás pruebas vean los bloques abiertos
  });

  await ok('bloques ocultos: cada bloque de consulta se esconde entero sin llevarse otros, y se recupera', async () => {
    const BLOCKS = await page.evaluate(async () => (await import('./js/menu.js')).BLOCKS);
    const setBlocks = list => page.evaluate(async l => { (await import('./js/model.js')).S.settings.hiddenBlocks = l; (await import('./js/events.js')).render(); }, list);
    const shown = () => page.$$eval('main .hq', a => a.filter(x => x.offsetParent).map(x => x.dataset.hq));
    const found = [];
    for (const id of BLOCKS) try {
      await go(id.split('.')[0]);
      const before = await shown();
      if (!before.includes(id)) continue; // sin datos para pintarlo (p. ej. tiempo sin conexión)
      await setBlocks([id]);
      const after = await shown();
      assert.ok(!after.includes(id), `${id}: sigue a la vista`);
      assert.deepEqual(after, before.filter(x => x !== id), `${id}: se lleva otros bloques`);
      assert.ok(await page.locator('main [data-act=blocksShow]').isVisible(), `${id}: sin aviso al pie`);
      // lo que sigue al bloque es otro bloque (título o «?» propio) o el aviso del pie: no queda suelto nada suyo
      const next = await page.evaluate(() => { const n = [...document.querySelectorAll('main .blk-off')].at(-1).nextElementSibling;
        return !n || /^H[1-4]$/.test(n.tagName) || n.matches('.blk-note, .blk') || !!n.querySelector('.hq') ? '' : n.outerHTML.slice(0, 80); });
      assert.equal(next, '', `${id}: queda a la vista`);
      found.push(id);
    } finally { await setBlocks([]); } // que un fallo no deje bloques ocultos a las demás pruebas
    assert.ok(found.length >= BLOCKS.length * .7, `solo se encontraron ${found.length} de ${BLOCKS.length}: ${BLOCKS.filter(x => !found.includes(x))}`);
    // su «?» no lo oculta; se quita desde Ajustes › Menú y el pie «Mostrar todos» lo devuelve
    await go('calendario');
    await page.click('main .hq[data-hq="calendario.clima"]');
    assert.equal(await page.locator('#helpPanel [data-blk]').count(), 0, 'el «?» no oculta');
    await page.keyboard.press('Escape');
    await go('ajustes'); await page.uncheck('[data-ch=menuBlock][data-id="calendario.clima"]'); await page.waitForTimeout(300);
    await go('calendario');
    assert.ok(!(await shown()).includes('calendario.clima'));
    await page.click('main [data-act=blocksShow]'); await page.waitForTimeout(300);
    assert.ok((await shown()).includes('calendario.clima'));
    assert.deepEqual(errors, []);
  });

  await ok('ayuda: cada pantalla tiene sus «?», abren su texto sin plegar nada y llevan a la Ayuda, con primeros pasos y tutoriales', async () => {
    for (const t of tabs) {
      await go(t);
      const n = await page.locator('main .hq').count();
      assert.ok(n > 0 || ['foro', 'libro'].includes(t), `${t} sin «?»`); // el Foro sin dirección no pinta bloques; el Libro sin Pro solo dice de quién es
      // los «?» se ven (también dentro de las notas plegadas) y no desbordan la pantalla
      const bad = await page.$$eval('main .hq', b => b.filter(x => x.closest('details:not([open])') ? false : !x.getClientRects().length || x.getBoundingClientRect().right > innerWidth + 1).map(x => x.dataset.hq));
      assert.deepEqual(bad, [], t);
      // los de esquina van en su tarjeta o en sus cifras (si no, se colocarían fuera de sitio)
      assert.deepEqual(await page.$$eval('main .hq.corner', b => b.filter(x => !x.parentElement.matches('.card, .kpis')).map(x => x.dataset.hq)), [], t);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${t}: página más ancha que la pantalla`);
    }
    await go('hoy');
    const det = page.locator('details.fx');
    await page.click('details.fx > summary .hq');
    assert.equal(await page.locator('#helpPanel h3').textContent(), 'Más: país, pago, ciudad, cambio, ingreso');
    assert.equal(await det.evaluate(d => d.open), false, 'el «?» del summary no despliega');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#helpPanel').count(), 0, 'Esc cierra');
    // ayuda larga: la caja baja por dentro y la ✕ sigue a la vista arriba a la derecha, también al final
    await go('ruta'); await page.click('#helpBtn');
    const box = page.locator('#helpPanel .help-box');
    assert.ok(await box.evaluate(b => b.scrollHeight > b.clientHeight + 50), 'la ayuda de Ruta es más alta que la pantalla');
    await box.evaluate(b => { b.scrollTop = b.scrollHeight; });
    const xr = await page.locator('#helpPanel .panel-x').evaluate(x => { const r = x.getBoundingClientRect(), b = x.parentElement.getBoundingClientRect(); return {top: r.top - b.top, right: b.right - r.right, h: r.height}; });
    assert.ok(xr.top >= 0 && xr.top < 20 && xr.right < 20 && xr.h > 30, `✕ arriba a la derecha: ${JSON.stringify(xr)}`);
    assert.equal(await page.locator('#helpPanel .panel-x').getAttribute('aria-label'), 'Cerrar');
    await page.click('#helpPanel .panel-x');
    assert.equal(await page.locator('#helpPanel').count(), 0, 'la ✕ cierra');
    await go('hoy');
    await page.click('details.fx > summary .hq');
    await page.click('#helpPanel [data-goto]'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => location.hash), '#ayuda');
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ay-hoy-mas').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'va al bloque');
    // documento completo: todos los bloques de todas las pantallas, y el buscador filtra
    // sin las pantallas que este móvil no puede abrir (el Libro del viaje, de Pro)
    const total = await page.evaluate(async () => { const {screenOn} = await import('./js/nav.js'); return Object.entries((await import('./js/helpitems.js')).ITEMS).filter(([k]) => screenOn(k)).flatMap(([, v]) => v).length; });
    assert.equal(await page.locator('.ay-item').count(), total);
    await page.fill('#ay_q', 'carta verde');
    const shown = await page.$$eval('.ay-item', a => a.filter(x => x.offsetParent).map(x => x.id));
    assert.ok(shown.length > 0 && shown.length < total && shown.includes('ay-presupuesto-parametros'), shown.join());
    await page.fill('#ay_q', 'zzzzqq');
    assert.ok(await page.isVisible('#ay_none'));
    // la Guía va dentro de la Ayuda (n.º 6 de «más intuitiva»): primeros pasos, tutoriales y los enlaces viejos a #guia
    await page.fill('#ay_q', '');
    assert.ok(await page.isVisible('#ay-tutoriales') && await page.isVisible('#ay-empezar > summary'));
    await page.fill('#ay_q', 'instalar');
    assert.ok(await page.locator('#ay-empezar').evaluate(d => d.open && [...d.querySelectorAll('.ay-ch')].some(c => c.open && !c.hidden)), 'el buscador abre los primeros pasos que coinciden');
    assert.ok(await page.isHidden('#ay-tutoriales'));
    await page.fill('#ay_q', '');
    await page.evaluate(() => { location.hash = '#guia'; }); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => location.hash), '#ayuda');
    // desde el «?» de la cabecera también se llega a la ayuda de la pantalla
    await go('gastos'); await page.click('#helpBtn'); await page.click('#helpPanel [data-goto]'); await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ay-gastos').getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight; }), 'va a la pantalla');
    assert.deepEqual(errors, []);
  });

  await ok('ayuda: el «?» nunca salta solo a la línea siguiente, en títulos y filas de botones (412, 360 y 320 px, en español, inglés, francés, alemán e italiano)', async () => {
    // pedido por Manu 2026-12-16: en títulos largos solo el «?» bajaba de línea; va pegado a su última palabra (glueHelp)
    for (const locale of ['es-ES', 'en-GB', 'fr-FR', 'de-DE', 'it-IT']) {
      const ctx = await browser.newContext({viewport: {width: 412, height: 915}, serviceWorkers: 'block', locale});
      const p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      p.on('pageerror', e => errors.push(e.message));
      await p.addInitScript(() => new MutationObserver(() => document.querySelectorAll('main .fold-h:not(.fold-open) > .fold-b').forEach(b => b.click())).observe(document, {childList: true, subtree: true}));
      for (const width of [412, 360, 320]) {
        await p.setViewportSize({width, height: 915});
        for (const t of tabs) {
          await p.goto(URL0 + '#' + t); await p.waitForTimeout(300);
          // un «?» va solo si su centro queda por debajo del último renglón del texto que le precede en su título o párrafo
          const alone = await p.$$eval('main .hq:not(.corner)', b => b.filter(x => {
            if (!x.getClientRects().length) return false;
            const h = x.closest('h1, h2, h3, h4, summary, p, label, legend'), me = x.getBoundingClientRect(), mid = (me.top + me.bottom) / 2;
            // en una fila de botones: junto al botón o enlace anterior
            if (!h) { let b = x.previousElementSibling; while (b && !b.getClientRects().length) b = b.previousElementSibling; return !!b && mid > b.getBoundingClientRect().bottom; }
            const r = document.createRange(); r.setStart(h, 0); r.setEndBefore(x);
            const rs = [...r.getClientRects()].filter(q => q.width > 0.5);
            return rs.length && mid > rs.at(-1).bottom;
          }).map(x => x.dataset.hq));
          assert.deepEqual(alone, [], `${locale} ${width} px ${t}`);
        }
      }
      await ctx.close();
    }
    assert.deepEqual(errors, []);
  });
  await ok('al cambiar de pantalla se abre arriba; al repintar la misma, no se mueve', async () => {
    await go('datos');
    const down = () => page.evaluate(() => { scrollTo(0, 600); return scrollY; });
    assert.ok(await down() > 0, 'la pantalla tiene recorrido');
    await page.evaluate(async () => (await import('./js/events.js')).render()); await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => scrollY) > 0, 'repintar la misma pantalla no sube');
    await page.evaluate(() => { location.hash = '#paises'; }); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0, 'otra pantalla empieza arriba');
    await down(); await page.goBack(); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0, 'con «atrás» también empieza arriba');
  });

  await ok('al bajar se esconde la cabecera y al subir vuelven las pestañas', async () => {
    await go('datos');
    const at = async y => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(350); // rAF + transición
      return page.evaluate(() => ({tabs: Math.round(document.querySelector('#tabs').getBoundingClientRect().bottom), bar: Math.round(document.querySelector('.bar').getBoundingClientRect().bottom)})); };
    assert.ok((await at(600)).tabs <= 0, 'al bajar no tapa nada');
    const up = await at(500);
    assert.ok(up.tabs > 30 && up.tabs < 60 && up.bar <= 0, `al subir, solo las pestañas: ${JSON.stringify(up)}`);
    assert.ok((await at(0)).bar > 30, 'arriba del todo, la cabecera entera');
  });

  await ok('pestañas de cada sección en una sola línea y sin recortar (móvil de 320 px)', async () => {
    await page.setViewportSize({width: 320, height: 640});
    for (let i = 1; i <= 5; i++) {
      await page.click(`#secs a:nth-child(${i})`); await page.waitForTimeout(250);
      const r = await page.$$eval('#tabs a', a => ({lines: new Set(a.map(x => Math.round(x.getBoundingClientRect().top))).size, cut: a.some(x => x.scrollWidth > x.clientWidth + 1)}));
      assert.deepEqual(r, {lines: 1, cut: false}, `sección ${i}`);
    }
    await page.setViewportSize({width: 400, height: 850});
  });

  await ok('aprovechar el espacio en el móvil: cabecera en una fila, importe, moneda y 🧮 juntos y partidas de 4 en 4', async () => {
    await go('hoy');
    const L = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), mid = b => b.top + b.height / 2;
      const tops = [...document.querySelectorAll('#qf .chips:not([hidden]) .chip')].map(c => Math.round(c.getBoundingClientRect().top));
      return {w: innerWidth, head: Math.abs(mid(r('.brand')) - mid(r('#scnSel'))) < 6, xo: getComputedStyle(document.querySelector('.brand'), '::before').content.includes('XO'),
        calc: Math.abs(r('#qf .qamt .calc-in').bottom - r('#q_cur').bottom) < 6, perRow: tops.filter(x => x === tops[0]).length}; });
    assert.deepEqual(L, {w: 400, head: true, xo: true, calc: true, perRow: 4}, 'tablero de Hoy'); // i18n: no
    // el 🧮 del formulario sigue abriendo la calculadora con el importe
    await page.fill('#q_amt', '12'); await page.click('#qf [data-act=calcFrom]');
    await page.waitForFunction(() => document.querySelector('#fxcalc')?.open && document.querySelector('#cx_amt')?.value === '12');
  });

  await ok('En ruta: avanzar de parada y aviso de gasóleo', async () => {
    await go('enruta');
    await page.click('[data-act=tripMove][data-d="1"]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#tr_i'), '1');
    assert.match(await page.textContent('main'), /Próxima gasolinera segura|No hay más gasolineras/);
  });

  await ok('¿Listo para desconectar?: lista que se comprueba sola, descargar lo que falta y copia', async () => {
    await go('enruta');
    await page.waitForFunction(() => document.querySelector('#ready li'), null, {timeout: 10000});
    const txt = await page.textContent('#ready');
    assert.match(txt, /copia de seguridad/i);
    assert.match(txt, /tiempo/i);
    assert.ok(await page.isVisible('#ready [data-act=readyGet]'), 'botón «Descargar lo que falta»'); // i18n: no
    assert.equal(await page.getAttribute('#ready a.btn', 'href'), '#ajustes');
    // con la copia y el tiempo al día, sus casillas pasan a ✅ al repintar
    await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.live.backup = {date: new Date().toISOString().slice(0, 10)}; M.S.live.meteo = {at: new Date().toISOString(), points: [{}]}; });
    await go('panel'); await go('enruta');
    await page.waitForFunction(() => /✅ [^\n]*(Copia de seguridad del)/.test(document.querySelector('#ready')?.textContent || ''), null, {timeout: 10000});
    assert.ok(!(await page.isVisible('#ready a.btn')), 'sin botón de copia con la copia al día'); // i18n: no
  });

  await ok('modo conducción: En ruta en grande, pantalla encendida, avanza de tramo y sale con ✕, Esc o al cambiar de pantalla (D-15)', async () => {
    await go('enruta');
    // después de ir a la pantalla: en WebKit, ir a otro # puede recargar la página y perder lo preparado
    await page.evaluate(() => { globalThis.__wake = []; Object.defineProperty(navigator, 'wakeLock', {configurable: true, value: {request: async type => { const l = {type, released: false, release: async () => { l.released = true; globalThis.__wake.push('suelta'); }}; globalThis.__wake.push(type); return l; }}}); }); // i18n: no
    await page.click('[data-act=driveOn]');
    await page.waitForSelector('.drive');
    assert.equal(new URL(page.url()).hash, '#mapa', 'se abre en Mapa › Navegar');
    assert.ok(await page.locator('.navi #lmap').isVisible(), 'con el mapa encima');
    const box = await page.evaluate(() => { const r = document.querySelector('.navi').getBoundingClientRect(); return {w: r.width, h: r.height, vw: innerWidth, vh: innerHeight}; });
    assert.ok(box.w >= box.vw - 1 && box.h >= box.vh - 1, `ocupa toda la pantalla ${JSON.stringify(box)}`); // i18n: no
    const txt = (await page.textContent('.drive')).replace(/\s+/g, ' ');
    assert.match(txt, /Siguiente parada/); assert.match(txt, /Autonomía/); assert.match(txt, /Gasolinera/); // i18n: no
    // más mapa: casi dos tercios de la pantalla; encima, una línea corta (con ? a la ayuda) y los botones de icono
    const share = await page.evaluate(() => document.querySelector('.navmap').getBoundingClientRect().height / innerHeight);
    assert.ok(share > 0.6, `el mapa ocupa ${share}`); // i18n: no
    assert.match(await page.textContent('.navmap .drive-top .chip'), /Pantalla apagada = sin GPS/); // i18n: no
    assert.ok(await page.$('.navmap .drive-top .chip .hq') && await page.$('.navmap [data-act=driveOff][aria-label]'), 'con ? y ✕');
    // el aviso entero, la primera vez
    await page.waitForFunction(() => /Con la pantalla apagada o en otra app, el GPS se para\. Actualmente, se está trabajando en ello/.test(document.querySelector('#toast')?.textContent || ''));
    // los datos recomendados, de serie: llegada y luz, litros, frontera, puerto, velocidad, límites y emergencias
    assert.match(txt, /Llegada/); assert.match(txt, /Luz|De noche/); assert.match(txt, /Litros/); assert.match(txt, /Repostar antes/); // i18n: no
    assert.match(txt, /Frontera/); assert.match(txt, /Velocidad/); assert.match(txt, /Límites en /); // i18n: no
    // tablero (aprovechar el espacio): la siguiente parada y Marcar/Grabar, encima del mapa; los datos, 3 fichas por fila
    const lay = await page.evaluate(() => { const m = document.querySelector('.navmap').getBoundingClientRect(), r = s => document.querySelector(s)?.getBoundingClientRect();
      const inMap = b => !!b && b.top >= m.top && b.bottom <= m.bottom && b.left >= m.left && b.right <= m.right + 1;
      const tiles = [...document.querySelectorAll('.drive .drive-kpis>div')].map(d => d.getBoundingClientRect()).filter(b => b.width);
      const row = Math.max(...tiles.map(t => tiles.filter(b => Math.abs(b.top - t.top) < 2).length)); // la fila más llena
      return {cols: getComputedStyle(document.querySelector('.navi .drive')).gridTemplateColumns.split(' ').length, next: inMap(r('.drive-next')), mark: inMap(r('.drive-mark')), row, oneLine: [...document.querySelectorAll('.drive .drive-kpis>div>small')].every(s => s.getBoundingClientRect().height < 20),
        why: tiles.map(b => `${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)}`).join(' ')}; });
    const why = lay.why; delete lay.why;
    assert.deepEqual(lay, {cols: 3, next: true, mark: true, row: 3, oneLine: true}, `tablero: ${why}`); // i18n: no
    assert.match(await page.getAttribute('.drive a.sos', 'href'), /^tel:\d{2,4}$/, 'botón de emergencias del país'); // i18n: no
    assert.equal(await page.$('[data-act=driveShare]'), null, 'enviar posición: opcional, apagado de serie'); // i18n: no
    assert.deepEqual(await page.evaluate(() => globalThis.__wake), ['screen']);
    assert.ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.drive b')).fontSize) >= 24), 'letra grande (más pequeña que sin mapa, para dejar sitio al mapa)'); // i18n: no
    // avanzar de tramo sin salir del modo
    const next = await page.textContent('.drive-next b');
    await page.click('.drive-btns [data-act=tripMove][data-d="1"]');
    await page.waitForFunction(n => document.querySelector('.drive-next b')?.textContent !== n, next);
    await page.click('.drive-btns [data-act=tripMove][data-d="-1"]');
    await page.waitForFunction(n => document.querySelector('.drive-next b')?.textContent === n, next);
    await page.click('[data-act=driveOff]');
    await page.waitForSelector('.drive', {state: 'detached'});
    assert.deepEqual(await page.evaluate(() => globalThis.__wake), ['screen', 'suelta'], 'suelta la pantalla al salir'); // i18n: no
    assert.ok(await page.isVisible('.mapmodes'), 'vuelve al Mapa en Planificar'); // i18n: no
    // «Sin mapa»: solo los datos, a toda la pantalla; se recuerda
    await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.drive');
    await page.click('[data-act=driveMap]'); await page.waitForFunction(() => !document.querySelector('.navi') && document.querySelector('.drive'));
    const big = await page.evaluate(() => { const r = document.querySelector('.drive').getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; });
    assert.ok(big, 'sin mapa, ocupa toda la pantalla');
    // sin mapa, la misma barra corta de arriba y 2 fichas por fila
    assert.ok(await page.$('.drive > .drive-top .chip .hq') && await page.$('.drive > .drive-top [data-act=driveOff][aria-label]'), 'barra corta sin mapa');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.drive')).gridTemplateColumns.split(' ').length), 2, 'sin mapa, 2 columnas'); // i18n: no
    await page.click('[data-act=driveMap]'); await page.waitForSelector('.navi #lmap');
    await page.click('[data-act=driveOff]'); await page.waitForSelector('.drive', {state: 'detached'});
    // Esc y cambiar de pantalla también lo cierran
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    await page.keyboard.press('Escape'); await page.waitForSelector('.drive', {state: 'detached'});
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    await go('panel');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('drive-on')), false);
    await go('enruta');
    assert.equal(await page.$('.drive'), null, 'al volver, En ruta normal'); // i18n: no
    // sin Wake Lock (navegador antiguo) avisa y funciona igual
    await page.evaluate(() => Object.defineProperty(navigator, 'wakeLock', {configurable: true, value: undefined}));
    await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    assert.match(await page.textContent('.drive-top .chip.warn'), /La pantalla se apaga: sin GPS/); // i18n: no
    await page.click('[data-act=driveOff]'); await page.waitForSelector('.drive', {state: 'detached'});
  });

  await ok('un solo Mapa: pestañas de la hoja, pistas importadas (color, ocultar, invertir) y Navegar con tu posición que sigue el GPS', async () => {
    await go('mapa');
    // créditos del mapa: la misma línea corta que en Navegar (sin «Leaflet», letra pequeña)
    await page.waitForSelector('.leaflet-control-attribution');
    const attr = await page.$eval('.leaflet-control-attribution', e => ({txt: e.textContent, px: parseFloat(getComputedStyle(e).fontSize)}));
    assert.ok(!/Leaflet/.test(attr.txt) && attr.px <= 10, `créditos cortos en Planificar: ${attr.txt} ${attr.px}px`); // i18n: no
    // un botón secundario sobre el fondo de la página se ve como botón (blanco con sombra), igual que dentro de una tarjeta
    if (!await page.evaluate(() => document.documentElement.dataset.modo === 'oscuro')) {
      await go('escenarios');
      const sh = await page.$eval('[data-act=scnNew]', e => getComputedStyle(e).boxShadow);
      assert.notEqual(sh, 'none', 'botón visible sobre el fondo'); // i18n: no
      await go('mapa'); await page.waitForSelector('.leaflet-control-attribution');
    }
    // GPS de pega: una lectura en marcha (rumbo 120°) y luego otra más al sur
    await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition: ok => { const P = (lat, t) => setTimeout(() => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: -5, speed: 20, heading: 120, altitude: 400, accuracy: 5}}), t);
        P(34.03, 50); P(33.9, 600); return 3; },
      clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
    const gpx = '<?xml version="1.0"?><gpx version="1.1"><trk><name>Pista</name><trkseg><trkpt lat="34" lon="-5"/><trkpt lat="34.1" lon="-5.1"/><trkpt lat="34.2" lon="-5.3"/></trkseg></trk></gpx>'; // i18n: no
    await page.setInputFiles('#gpxIn', {name: 'pista.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
    await page.waitForSelector('.tracks .trk');
    const color = await page.evaluate(async () => (await import('./js/model.js')).S.layers.at(-1).color);
    assert.match(color, /^#[0-9a-f]{6}$/, 'cada pista con su color');
    await page.click('.tracks .trk:last-child [data-act=layerFlip]');
    const first = await page.evaluate(async () => (await import('./js/model.js')).S.layers.at(-1).lines[0][0]);
    assert.deepEqual(first, [-5.3, 34.2], 'invertida: empieza por el final');
    await page.click('.tracks .trk:last-child [data-act=layerHide]');
    await page.waitForSelector('.tracks .trk.off');
    assert.match(await page.textContent('.tracks .trk:last-child'), /oculta/);
    // a pantalla completa: las tres pestañas; «Mapas y pistas» tiene las mismas pistas
    await page.click('.mapfull-btn'); await page.waitForSelector('.mapfull .sheet-tabs');
    assert.deepEqual((await page.locator('.mapfull [data-act=mapTab]').allTextContents()).map(x => x.replace(/ \(\d+\)/, '')), ['Ruta', 'Sitios', 'Mapas y pistas']);
    await page.click('.mapfull [data-act=mapTab][data-k=maps]');
    await page.waitForSelector('.mapfull .sheet-body .tracks .trk.off');
    await page.click('.mapfull [data-act=mapTab][data-k=sites]');
    assert.ok(await page.locator('.mapfull .sheet-body').isVisible(), 'pestaña Sitios');
    // Navegar desde los modos: mapa con tu posición (flecha que gira con el rumbo) y los datos debajo
    await page.evaluate(() => window.L.Map.addInitHook(function () { window.__nmap = this; })); // para leer el centro del mapa
    await page.click('.mapfull .mapmodes [data-act=driveOn]');
    await page.waitForSelector('.navi .me .dir');
    assert.match(await page.getAttribute('.navi .me i', 'style'), /rotate\(120deg\)/);
    assert.ok(await page.locator('.navi .drive .drive-next').isVisible());
    // sigue tu posición: el mapa se centra en la lectura nueva
    await page.waitForFunction(() => Math.abs(window.__nmap.getCenter().lat - 33.9) < 0.01, null, {timeout: 5000});
    // un repintado en Navegar (avisos nuevos, otro tramo) no rehace el mapa: el mismo, con tu posición
    const before = await page.evaluate(async () => { const m = window.__nmap; await (await import('./js/events.js')).commit(); await new Promise(r => setTimeout(r, 800)); return m === window.__nmap; });
    assert.ok(before && await page.locator('.navi #lmap .me').count() === 1, 'el mismo mapa tras repintar'); // i18n: no
    await page.click('[data-act=driveOff]'); await page.waitForSelector('.mapfull .mapmodes');
    await page.mouse.move(200, 600); // el ratón sobre el ✕ (arriba a la derecha) abriría el control de capas, que tapa ⛶
    await page.click('.mapfull-btn');
    await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.layers.pop(); await M.save(); });
    // en horizontal (móvil en el soporte), el mapa a la izquierda y los datos a la derecha; el botón de En ruta va desde el arranque
    const ctx = await browser.newContext({viewport: {width: 915, height: 412}, serviceWorkers: 'block', locale: 'es-ES'}), p = await ctx.newPage();
    try {
      await p.goto(URL0 + '#enruta'); await p.click('[data-act=driveOn]'); await p.waitForSelector('.navi .drive');
      const [m, d] = await p.evaluate(() => ['.navmap', '.navi .drive'].map(q => document.querySelector(q).getBoundingClientRect().toJSON()));
      assert.ok(m.right <= d.left + 1 && m.height > 380, `mapa a la izquierda ${JSON.stringify([m, d])}`); // i18n: no
    } finally { await ctx.close(); }
  });

  await ok('seguir una pista GPX en Navegar: km que quedan, siguiente punto, aviso al acercarte, fuera de pista y al revés', async () => {
    await go('mapa');
    // GPS de pega que da la lectura cuando la prueba quiere (window.__fixAt)
    await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition: ok => { window.__fixAt = (lat, lon, heading) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading, altitude: 600, accuracy: 5}}); return 5; },
      clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
    const gpx = '<?xml version="1.0"?><gpx version="1.1"><wpt lat="40.0005" lon="-3.9"><name>Mitad</name></wpt><trk><trkseg>' + // i18n: no
      Array.from({length: 21}, (_, i) => `<trkpt lat="40" lon="${(-4 + i * 0.01).toFixed(2)}"/>`).join('') + '</trkseg></trk></gpx>';
    await page.setInputFiles('#gpxIn', {name: 'seguir.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
    await page.waitForSelector('.tracks .trk');
    const n = await page.evaluate(async () => (await import('./js/model.js')).S.layers.at(-1).lines[0].length);
    assert.equal(n, 2, 'la recta se guarda con sus dos extremos');
    await page.click('.tracks .trk:last-child [data-act=layerFollow]');
    await page.waitForSelector('.tracks .trk:last-child [data-act=layerFollow][aria-pressed=true]');
    await page.click('.mapmodes [data-act=driveOn]');
    await page.waitForSelector('.navi #drv-trk');
    await page.waitForFunction(() => window.__fixAt);
    const trk = () => page.textContent('#drv-trk');
    await page.evaluate(() => window.__fixAt(40, -3.95, 90));
    await page.waitForFunction(() => /Quedan en la pista/.test(document.getElementById('drv-trk').textContent) && /13 km/.test(document.getElementById('drv-trk').textContent));
    assert.match(await trk(), /Mitad.*4,3 km/s);
    await page.evaluate(() => window.__fixAt(40, -3.905, 90)); // a 400 m del punto: avisa
    await page.waitForFunction(() => /Mitad a 0,4 km/.test(document.querySelector('#toast')?.textContent || ''));
    await page.evaluate(() => window.__fixAt(40.004, -3.9, 90)); // 450 m al norte: fuera de pista
    await page.waitForFunction(() => /Fuera de la pista: a 4\d\d m/.test(document.getElementById('drv-trk').textContent));
    await page.evaluate(() => window.__fixAt(40, -3.88, 270)); // de vuelta en la pista, pero hacia el oeste
    await page.waitForFunction(() => /al revés/.test(document.getElementById('drv-trk').textContent) && !/Fuera/.test(document.getElementById('drv-trk').textContent));
    await page.click('[data-act=driveOff]'); await page.waitForSelector('.navi', {state: 'detached'});
    await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.layers.pop(); await M.save(); delete window.__fixAt; });
    // en Ajustes › Modo conducción: a cuántos metros avisa (lo de fuera de los límites se ajusta al borde) y el pitido
    await go('ajustes'); await page.fill('[data-ch=folSet][data-k=folOff]', '5000'); await page.dispatchEvent('[data-ch=folSet][data-k=folOff]', 'change');
    await page.uncheck('[data-ch=folSound]');
    // la distancia con decimales admite la coma, como todos los campos de números de la app
    await page.fill('[data-ch=folSet][data-k=folNear]', '0,5'); await page.dispatchEvent('[data-ch=folSet][data-k=folNear]', 'change');
    const set = await page.evaluate(async () => { const s = (await import('./js/model.js')).S.settings; return [s.folOff, s.folSound, s.folNear]; });
    assert.deepEqual(set, [2000, false, 0.5]);
    await page.evaluate(async () => { const M = await import('./js/model.js'); delete M.S.settings.folOff; delete M.S.settings.folSound; delete M.S.settings.folNear; await M.save(); });
  });

  await ok('Navegar abre rápido aunque Hugging Face tarde: el índice de mapas no se espera cada vez', async () => {
    // un servidor de mapas que no contesta en 4 s (mala cobertura en ruta)
    await page.route(HF0 + 'lento/**', r => setTimeout(() => r.abort().catch(() => {}), 4000));
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.mapsUrl = url; S.settings.reliefUrl = url; }, HF0 + 'lento');
    await go('mapa');
    const open = async () => {
      const t0 = Date.now(); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.navi .leaflet-container'); const ms = Date.now() - t0;
      await page.click('[data-act=driveOff]'); await page.waitForSelector('.navi', {state: 'detached'}); return ms;
    };
    const first = await open(), again = await open();
    assert.ok(first < 3000, `la primera vez espera poco: ${first} ms`); // i18n: no
    assert.ok(again < 1200, `las siguientes, sin esperar: ${again} ms`); // i18n: no
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.mapsUrl = ''; S.settings.reliefUrl = ''; await save(); });
    await page.unroute(HF0 + 'lento/**');
  });

  await ok('modo conducción a medida: en Ajustes se eligen los datos y su orden; ⚙ lleva allí; el GPS pinta la velocidad', async () => {
    await go('enruta');
    // GPS de pega: una lectura a 72 km/h rumbo este a 650 m
    await page.evaluate(() => { globalThis.__gps = 0; Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition: ok => { globalThis.__gps++; setTimeout(() => ok({timestamp: Date.now(), coords: {latitude: 40.4, longitude: -3.7, speed: 20, heading: 90, altitude: 650, accuracy: 5}}), 50); return 7; },
      clearWatch: () => { globalThis.__gps = -1; }, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
    await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    await page.waitForFunction(() => /72/.test(document.getElementById('drv-spd')?.textContent || ''));
    assert.match(await page.textContent('#drv-gps'), /650/);
    await page.click('.drive-top [data-act=driveSet]');
    await page.waitForSelector('#conduccion');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('drive-on')), false, 'al ir a Ajustes sale del modo');
    assert.equal(await page.evaluate(() => globalThis.__gps), -1, 'y deja de escuchar el GPS'); // i18n: no
    // quita la velocidad, enciende «Enviar mi posición» y sube emergencias al principio
    await page.uncheck('[data-ch=driveItem][data-id=speed]');
    await page.check('[data-ch=driveItem][data-id=share]');
    const sosAt = await page.evaluate(() => [...document.querySelectorAll('.drive-set li')].findIndex(li => li.querySelector('[data-id=sos]')));
    assert.ok(sosAt > 0, 'emergencias, abajo de serie');
    for (let k = sosAt; k > 0; k--) { // repinta tras cada clic: se espera a que suba antes del siguiente
      await page.click('[data-act=driveMove][data-id=sos][data-d="-1"]');
      await page.waitForFunction(n => [...document.querySelectorAll('.drive-set li')].findIndex(li => li.querySelector('[data-id=sos]')) === n, k - 1);
    }
    assert.ok(await page.isDisabled('[data-act=driveMove][data-id=sos][data-d="-1"]'), 'ya es el primero');
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    assert.equal(await page.$('#drv-spd'), null, 'sin velocidad');
    assert.ok(await page.$('.drive [data-act=driveShare]'), 'con «Enviar mi posición»'); // i18n: no
    assert.ok(await page.evaluate(() => document.querySelector('.drive > :not(.drive-top)').classList.contains('drive-sos')), 'emergencias, lo primero');
    await page.click('[data-act=driveOff]');
    await go('ajustes'); await page.click('[data-act=driveReset]');
    await page.waitForFunction(() => document.querySelector('[data-ch=driveItem][data-id=speed]')?.checked);
  });

  await ok('Navegar según el vehículo: la moto trae sus datos y fichas grandes; lo que se cambia en una no toca el camión', async () => {
    const setType = type => page.evaluate(async x => { const {S, save} = await import('./js/model.js'); const {render} = await import('./js/events.js'); S.vehicle.type = x; await save(); render(); }, type);
    const shown = () => page.evaluate(async () => (await import('./js/driveui.js')).shownItems());
    const truck = await shown();
    assert.ok(truck.includes('climb') && truck.includes('trip'), 'camión: pendientes y parcial');
    await setType('moto');
    try {
      const moto = await shown();
      assert.ok(!moto.includes('border') && !moto.includes('climb') && moto.includes('fuel'), 'moto: pocos datos');
      await go('ajustes');
      assert.match(await page.textContent('#conduccion + .card'), /Moto/);
      await page.check('[data-ch=driveItem][data-id=time]');
      await page.waitForFunction(async () => (await import('./js/driveui.js')).shownItems().includes('time'));
      await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
      assert.ok(await page.evaluate(() => document.querySelector('section.drive').classList.contains('big')), 'fichas grandes');
      await page.click('[data-act=driveOff]');
      await setType('bici');
      const bici = await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {driveItems, driveGroup} = await import('./js/drive.js'); return driveItems(S.settings.drive, driveGroup(S.vehicle.type)).map(x => x.id); });
      assert.ok(!bici.includes('fuel') && !bici.includes('limits'), 'bici: sin combustible ni límites');
    } finally { await setType('camion'); }
    assert.deepEqual(await shown(), truck, 'el camión no cambia');
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.drive = null; await save(); });
  });

  await ok('parcial, crono y brújula: el GPS suma km, − y + corrigen, 0 lo pone a cero; la brújula apunta a la siguiente parada', async () => {
    await go('enruta');
    // GPS de pega que avanza 25 m al norte por lectura (cada 200 ms): 450 km/h sería un salto, así que la hora va de 2 en 2 s
    await page.evaluate(() => { globalThis.__odo = 0; Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition: ok => { const t0 = Date.now(); globalThis.__odoT = setInterval(() => { const k = globalThis.__odo++;
        ok({timestamp: t0 + k * 2000, coords: {latitude: 40.4 + k * 25 / 111195, longitude: -3.7, speed: 12.5, heading: 0, altitude: 650, accuracy: 5}}); }, 200); return 8; },
      clearWatch: () => clearInterval(globalThis.__odoT), getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.odo = null; await save(); });
    await go('ajustes'); await page.check('[data-ch=driveItem][data-id=compass]');
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('#drv-odo');
    const km = async () => +((await page.textContent('#drv-odo')).replace(',', '.').match(/[\d.]+/)[0]);
    await page.waitForFunction(() => parseFloat((document.getElementById('drv-odo')?.textContent || '0').replace(',', '.')) >= 0.1);
    assert.ok(await km() < 1, 'suma metros, no saltos');
    await page.evaluate(() => clearInterval(globalThis.__odoT)); // parado
    const k0 = await km();
    await page.click('[data-act=odoAdj][data-d="1"]');
    await page.waitForFunction(v => Math.abs(parseFloat(document.getElementById('drv-odo').textContent.replace(',', '.')) - v) < 0.001, k0 + 0.1);
    await page.click('[data-act=odoAdj][data-d="-1"]'); await page.click('[data-act=odoAdj][data-d="-1"]');
    await page.waitForFunction(v => Math.abs(parseFloat(document.getElementById('drv-odo').textContent.replace(',', '.')) - v) < 0.001, Math.max(0, k0 - 0.1));
    await page.click('[data-act=odoZero]');
    await page.waitForFunction(() => /^0([,.]00)? km/.test(document.getElementById('drv-odo').textContent));
    // crono
    assert.equal(await page.textContent('#drv-chr'), '0:00');
    await page.click('[data-act=chrGo]');
    await page.waitForFunction(() => document.getElementById('drv-chr').textContent >= '0:02', null, {timeout: 6000});
    await page.click('[data-act=chrGo]');
    const c = await page.textContent('#drv-chr'); await page.waitForTimeout(1200);
    assert.equal(await page.textContent('#drv-chr'), c, 'parado no avanza');
    await page.click('[data-act=chrZero]'); await page.waitForFunction(() => document.getElementById('drv-chr').textContent === '0:00');
    // brújula: rumbo norte y hacia la siguiente parada, con km
    assert.match(await page.textContent('#drv-cmp'), /Rumbo/);
    assert.match(await page.textContent('#drv-cmp'), /Hacia .+\d+ km/);
    // se queda al volver (en este móvil)
    await page.click('[data-act=odoAdj][data-d="1"]');
    await page.click('[data-act=driveOff]'); await page.waitForTimeout(300);
    await page.reload(); await page.waitForSelector('#main');
    assert.ok(await page.evaluate(async () => { const {S} = await import('./js/model.js'); return S.settings.odo.km >= 0.1; }), 'guardado al salir');
    await go('ajustes'); await page.click('[data-act=driveReset]');
    await page.waitForFunction(() => !document.querySelector('[data-ch=driveItem][data-id=compass]')?.checked);
  });

  await ok('marcar un punto (icono y foto) y grabar el recorrido en Navegar: quedan en Mapas y pistas, con su GPX y la hora', async () => { let S = 0; try {
    await go('enruta');
    // GPS de pega que avanza 25 m al norte por lectura (cada 200 ms, la hora de 2 en 2 s)
    await page.evaluate(() => { globalThis.__rec = 0; Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition: ok => { const t0 = Date.now(); clearInterval(globalThis.__recT); globalThis.__recT = setInterval(() => { const k = globalThis.__rec++;
        ok({timestamp: t0 + k * 2000, coords: {latitude: 40.4 + k * 25 / 111195, longitude: -3.7, speed: 12.5, heading: 0, altitude: 650, accuracy: 5}}); }, 200); return 9; },
      clearWatch: () => clearInterval(globalThis.__recT), getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
    const layers = () => page.evaluate(async () => structuredClone((await import('./js/model.js')).S.layers));
    const before = (await layers()).length;
    S = 1; await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive [data-act=markHere]');
    S = 2; await page.waitForFunction(() => globalThis.__rec > 1);
    S = 3; await page.click('[data-act=markHere]');
    S = 4; await page.waitForSelector('.mark-edit');
    assert.match(await page.textContent('#toast'), /Punto guardado en «📍 Puntos marcados»/);
    S = 5; await page.click('.mark-edit [data-act=markIcon][data-i="⛺"]');
    S = 6; await page.waitForSelector('.mark-edit [data-i="⛺"][aria-pressed=true]');
    S = 7; await page.waitForFunction(() => [...document.querySelectorAll('.navi .mark-ic')].some(x => x.textContent === '⛺'), null, {timeout: 8000}); // en el mapa de Navegar al momento
    const png = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 8;
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64');
    S = 8; await page.setInputFiles('#mk_photo', {name: 'sitio.png', mimeType: 'image/png', buffer: png});
    S = 9; await page.waitForFunction(async () => (await import('./js/model.js')).S.layers.find(l => l.marks)?.pts[0]?.photo?.startsWith('pto_'));
    let L = (await layers()).find(l => l.marks);
    assert.match(L.pts[0].name, /^⛺ /); assert.equal(L.pts[0].icon, '⛺');
    S = 10; await page.click('[data-act=markDone]'); await page.waitForSelector('.mark-edit', {state: 'detached'});
    // grabar
    S = 11; await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec');
    S = 12; await page.waitForFunction(() => parseFloat((document.getElementById('drv-rec')?.textContent || '').split('·')[1]?.replace(',', '.') || '0') >= 0.2);
    S = 13; await page.click('[data-act=markHere]'); // grabando, el punto va a la grabación
    S = 14; await page.waitForSelector('.mark-edit');
    S = 15; await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec', {state: 'detached'});
    assert.match(await page.textContent('#toast'), /guardado \(\d+[,.]\d km\)/);
    const R = (await layers()).find(l => l.name.startsWith('⏺'));
    assert.ok(R && !R.recOn && R.lines[0].length > 3 && R.pts.length === 1, 'pista con su línea y su punto');
    assert.ok(R.lines[0].every(p => p.length === 3), 'cada punto con su hora');
    assert.equal((await layers()).length, before + 2);
    S = 16; await page.click('[data-act=driveOff]');
    // en Mapa › Mapas y pistas, con ⬇ GPX
    S = 17; await go('mapa'); await page.waitForSelector('.tracks .trk');
    assert.match(await page.textContent('.tracks'), /Puntos marcados/);
    const i = (await layers()).findIndex(l => l.name.startsWith('⏺'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`.tracks [data-act=layerGpx][data-i="${i}"]`)]);
    const txt = await readFile(await dl.path(), 'utf8');
    assert.match(txt, /<time>20\d\d-\d\d-\d\dT[\d:]+Z<\/time>/); assert.match(txt, /<wpt /);
    // el punto con su foto en el mapa y quitarlo borra la foto
    S = 18; await page.waitForSelector('.leaflet-container .mark-ic');
    S = 19; await page.locator('.leaflet-container .mark-ic', {hasText: '⛺'}).dispatchEvent('click'); // sin depender de qué icono queda encima
    await page.waitForSelector('.leaflet-popup img.mark-ph');
    S = 20; await page.waitForFunction(() => document.querySelector('.leaflet-popup img.mark-ph')?.src.startsWith('blob:'));
    const ph = L.pts[0].photo;
    S = 21; page.once('dialog', d => d.accept()); await page.click('.leaflet-popup [data-act=markDel]');
    S = 22; await page.waitForFunction(async () => !(await import('./js/model.js')).S.layers.find(l => l.marks)?.pts.length);
    assert.equal(await page.evaluate(async id => (await import('./js/photos.js')).getPhoto(id), ph), null, 'la foto se borra con el punto');
    // dejarlo como estaba
    await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
  } catch (e) { e.message = `paso ${S}: ${e.message}`; throw e; } }); // i18n: no

  await ok('avisos del grupo: crear y mandar uno, recibirlo por enlace o pegado, verlo en el mapa y en Navegar, que lo dice por voz', async () => { let S = 0; try {
    // GPS de pega quieto en Marrakech, la hoja de compartir y la voz del móvil de pega (guardan lo que reciben)
    // en WebKit, cambiar de pantalla con go() vuelve a cargar la página: lo de pega se pone otra vez después de cada go()
    const stub = () => page.evaluate(() => {
      const geo = {
        watchPosition: ok => { clearInterval(globalThis.__gaT); globalThis.__gaT = setInterval(() => ok({timestamp: Date.now(), coords: {latitude: 31.6295, longitude: -7.9811, speed: 0, heading: null, altitude: 450, accuracy: 5}}), 300); return 7; },
        clearWatch: () => clearInterval(globalThis.__gaT),
        getCurrentPosition: ok => ok({timestamp: Date.now(), coords: {latitude: 31.6295, longitude: -7.9811, accuracy: 5}})};
      Object.defineProperty(navigator, 'geolocation', {configurable: true, value: geo}); // i18n: no
      globalThis.__shared = []; navigator.share = async d => { globalThis.__shared.push(d.text); };
      globalThis.__said = []; globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: {speak: u => globalThis.__said.push(u.text), cancel: () => {}, resume: () => {}, getVoices: () => []}});
    });
    const goStub = async h => { await go(h); await stub(); };
    const alerts = () => page.evaluate(async () => structuredClone((await import('./js/model.js')).S.groupAlerts));
    const reset = () => page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.groupAlerts = []; S.settings.voice = false; await save(); });
    await reset();
    // crear: «Avisar donde estoy» en Mapa › Sitios, elegir «Cola larga» (propone 1 día), nota, Guardar y enviar
    S = 1; await goStub('mapa'); await page.click('[data-act=gaHere]'); await page.waitForSelector('#helpPanel .ga-kinds');
    S = 2; await page.click('#helpPanel [data-gk=queue]');
    assert.equal(await page.inputValue('#ga_days'), '1');
    await page.fill('#ga_note', 'Una hora <b>de espera</b>');
    S = 3; await page.click('#helpPanel [data-gsave=send]'); await page.waitForSelector('#helpPanel', {state: 'detached'});
    const msg = await page.evaluate(() => globalThis.__shared[0]);
    assert.match(msg, /⏳ Cola larga · .+\n«Una hora <b>de espera<\/b>»\nhttps:\/\/www\.openstreetmap\.org\/\?mlat=31\.6295&mlon=-7\.9811/);
    assert.match(msg, /#avisos=[A-Za-z0-9_-]+$/);
    let A = await alerts();
    assert.equal(A.length, 1); assert.equal(A[0].kind, 'queue');
    S = 4; await page.waitForSelector('.ga-list li');
    assert.match(await page.textContent('.ga-list'), /Cola larga · Una hora <b>de espera<\/b>/, 'la nota, como texto');
    assert.equal(await page.$('.ga-list b b'), null, 'sin HTML de la nota');
    // recibir por enlace: lo quito y abro el enlace del mensaje
    await reset();
    S = 5; await page.evaluate(m => { location.hash = m.slice(m.indexOf('#avisos=')); }, msg);
    await page.waitForFunction(() => location.hash === '#mapa');
    assert.match(await page.textContent('#toast'), /1 aviso nuevo del grupo/);
    assert.deepEqual((await alerts()).map(x => x.id), [A[0].id]);
    // con «atrás» no se vuelve a añadir (el enlace no queda en el historial)
    await reset(); await page.goBack(); await page.waitForTimeout(400);
    assert.equal((await alerts()).length, 0, 'atrás no lo añade otra vez');
    await page.evaluate(m => { location.hash = m.slice(m.indexOf('#avisos=')); }, msg); await page.waitForFunction(() => location.hash === '#mapa');
    // otra vez el mismo: no se repite
    S = 6; await page.click('[data-act=gaPaste]'); await page.fill('#ga_in', 'Mira esto:\n' + msg); await page.click('#helpPanel [data-gin]');
    assert.match(await page.textContent('#toast'), /Ya tenías esos avisos/);
    assert.equal((await alerts()).length, 1);
    // pegado algo que no es: lo dice y no cierra
    await page.click('[data-act=gaPaste]'); await page.fill('#ga_in', 'hola'); await page.click('#helpPanel [data-gin]');
    assert.match(await page.textContent('#toast'), /No hay avisos en ese texto/);
    await page.click('#helpPanel [data-help=close]');
    // en el mapa: su icono y su ficha, con «Ya no está»
    S = 7; await page.waitForSelector('.leaflet-container .ga-ic');
    await page.locator('.leaflet-container .ga-ic').first().dispatchEvent('click');
    await page.waitForSelector('.leaflet-popup [data-act=gaDel]');
    assert.match(await page.textContent('.leaflet-popup'), /Cola larga[\s\S]*Una hora <b>de espera<\/b>/);
    // Navegar con voz: el dato «Avisos del grupo» lo lista y, a menos de 2 km, vibra, lo escribe y lo dice
    S = 8; await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.voice = true; await save(); });
    await goStub('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('#drv-ga');
    S = 9; await page.waitForFunction(() => globalThis.__said.some(x => x === 'Aviso del grupo: Cola larga a 50 metros (Una hora <b>de espera</b>)'), null, {timeout: 8000});
    assert.match(await page.textContent('#drv-ga'), /0 km.+Cola larga · Una hora <b>de espera<\/b>/);
    const n = await page.evaluate(() => globalThis.__said.length); await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => globalThis.__said.filter(x => x.startsWith('Aviso del grupo')).length), 1, 'una vez');
    assert.ok(n >= 1);
    // 🔊 arriba lo apaga; en Ajustes, la casilla
    S = 10; await page.click('[data-act=driveVoice]'); await page.waitForFunction(async () => !(await import('./js/model.js')).S.settings.voice);
    await page.click('[data-act=driveOff]');
    S = 11; await goStub('ajustes'); await page.check('[data-ch=voiceSet]');
    await page.waitForFunction(() => globalThis.__said.includes('Avisos por voz activados.'));
    // quitar desde la lista
    S = 12; await goStub('mapa'); await page.click('.ga-list [data-act=gaDel]');
    await page.waitForFunction(async () => !(await import('./js/model.js')).S.groupAlerts.length);
    await reset();
  } catch (e) { // lo que se ve al fallar: el último aviso y si hay ventana abierta
    const seen = await page.evaluate(() => `${document.getElementById('toast')?.textContent || ''} | ventana: ${!!document.getElementById('helpPanel')}`).catch(() => '');
    e.message = `paso ${S}: ${e.message} (${seen})`; throw e; } }); // i18n: no

  await ok('roadbook: Mapa › 📋 Roadbook lista la ruta en casillas (km, parcial, icono) y en Navegar enseña la siguiente', async () => {
    await go('mapa');
    await page.click('.mapmodes [data-act=mapRoadbook]');
    await page.waitForSelector('table.roadbook');
    const rows = await page.locator('table.roadbook tbody tr').count();
    assert.ok(rows >= 3, `casillas: ${rows}`); // i18n: no
    assert.match(await page.textContent('table.roadbook tbody tr:first-child'), /🏁/);
    assert.match(await page.textContent('table.roadbook tbody tr:last-child'), /🏁/);
    assert.ok(await page.$('[data-act=rbPrint]'));
    await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    // en Navegar, con el dato encendido
    await go('ajustes'); await page.check('[data-ch=driveItem][data-id=roadbook]');
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive-rb .rb-next');
    assert.match(await page.textContent('.drive-rb .rb-next'), /Siguiente casilla.+\d+ km/s);
    await page.click('.drive-rb [data-act=rbAll]'); await page.waitForSelector('.drive-rb table.roadbook tr.next');
    const before = await page.textContent('.drive-rb .rb-next');
    await page.click('[data-act=tripMove][data-d="1"]');
    await page.waitForFunction(b => document.querySelector('.drive-rb .rb-next')?.textContent !== b, before);
    await page.click('[data-act=tripMove][data-d="-1"]');
    await page.click('[data-act=driveOff]');
    await go('ajustes'); await page.click('[data-act=driveReset]');
    await page.waitForFunction(() => !document.querySelector('[data-ch=driveItem][data-id=roadbook]')?.checked);
  });

  await ok('potencia del mapa: Ajustes elige Ligero (sin animaciones ni relieve) o Completo, y Automático dice el nivel de ahora', async () => {
    await go('ajustes');
    const sel = '[data-ch=power]'; // i18n: no
    assert.match(await page.textContent(`${sel} option[value=""]`), /Automático \(ahora: (Ligero|Normal|Completo)\)/);
    await page.selectOption(sel, 'lite');
    await page.waitForFunction(async () => (await import('./js/model.js')).S.settings.power === 'lite');
    await go('mapa'); await page.waitForSelector('#lmap.leaflet-container');
    assert.equal(await page.$eval('#lmap', e => e.classList.contains('leaflet-fade-anim')), false, 'Ligero: sin animaciones');
    assert.equal(await page.evaluate(async () => (await import('./js/power.js')).powerOpts().relief), false);
    await go('ajustes'); await page.selectOption(sel, 'full');
    await go('mapa'); await page.waitForSelector('#lmap.leaflet-container');
    assert.equal(await page.$eval('#lmap', e => e.classList.contains('leaflet-fade-anim')), true, 'Completo: con animaciones');
    // en Automático, si el mapa va a tirones (fotogramas de 100 ms), pasa a Ligero y lo dice
    await go('ajustes'); await page.selectOption(sel, '');
    await go('mapa'); await page.waitForSelector('#lmap.leaflet-container');
    await page.evaluate(async () => { let n = performance.now(); window.xoPaintCheck = true; window.__raf = window.requestAnimationFrame;
      window.requestAnimationFrame = f => setTimeout(() => f(n += 100), 0); (await import('./js/events.js')).render(); });
    await page.waitForFunction(() => /Ligero/.test(document.getElementById('toast').textContent));
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.powerSlow), true);
    await page.waitForFunction(() => !document.querySelector('#lmap')?.classList.contains('leaflet-fade-anim'));
    await page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.xoPaintCheck = false; }); // lo de antes, para las pruebas siguientes
    // volver a Automático olvida los tirones medidos y no se sincroniza
    await go('ajustes'); await page.selectOption(sel, 'normal'); await page.selectOption(sel, '');
    await page.waitForFunction(async () => { const st = (await import('./js/model.js')).S.settings; return !('power' in st) && !st.powerSlow; });
  });

  await ok('fotos del día en el mapa: por el GPS de la foto o, sin él, por la hora en lo grabado (fase 7)', async () => {
    await go('hoy');
    // la hora de la foto, en la del navegador: hoy a las 10:00 y 10:05
    const [d1, d2, t2] = await page.evaluate(() => { const x = new Date(); x.setHours(10, 0, 0, 0); const f = d => `${d.getFullYear()}:${String(d.getMonth() + 1).padStart(2, '0')}:${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
      const y = new Date(x.getTime() + 3e5); return [f(x), f(y), y.getTime()]; });
    const img = new Uint8Array(Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; c.getContext('2d').fillRect(0, 0, 64, 48);
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64'));
    // grabado a la hora de la segunda foto (sin GPS en ella)
    await page.evaluate(async t => { const {S} = await import('./js/model.js'); S.layers.push({id: 'ly_ph', name: '⏺ prueba', pts: [], lines: [[[-5.5, 35.7, Math.round(t / 1000) - 30], [-5.51, 35.71, Math.round(t / 1000) + 30]]], fine: true}); }, t2);
    await page.setInputFiles('#h_photo', [{name: 'gps.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg({date: d1, gps: [[36, 30, 0], 'N', [5, 30, 0], 'W'], image: img}))},
      {name: 'sin-gps.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg({date: d2, image: img}))}]);
    await page.waitForFunction(() => document.querySelectorAll('#hf img[data-ph]').length >= 2, null, {timeout: 8000});
    const at = await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {today} = await import('./js/util.js'); const d = S.days.find(x => x.date === today()); return Object.values(d.photoAt || {}); });
    assert.deepEqual(at.map(a => [a.by, a.lat, a.lon]).sort(), [['exif', 36.5, -5.5], ['track', 35.71, -5.51]]);
    // en el mapa, con su foto
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.settings.mapLayers = [...new Set([...(S.settings.mapLayers || ['route']), 'real'])]; });
    await go('mapa'); await page.waitForSelector('.leaflet-container .mark-ic');
    await page.locator('.leaflet-container .mark-ic', {hasText: '📷'}).first().click({force: true});
    await page.waitForFunction(() => document.querySelector('.leaflet-popup img.mark-ph')?.src.startsWith('blob:'));
    assert.match(await page.textContent('.leaflet-popup'), /Lugar: (el GPS de la foto|tu recorrido grabado)/);
    // dejarlo como estaba
    await go('hoy');
    for (let i = 0; i < 2; i++) { page.once('dialog', d => d.accept()); await page.click('[data-act=dayPhotoDel]'); await page.waitForTimeout(300); }
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers = S.layers.filter(l => l.id !== 'ly_ph'); await save(); });
  });

  await ok('modo guantes: en Ajustes, botones y casillas de al menos 48 px en todas partes; se mantiene al recargar (C-10)', async () => {
    await go('ajustes');
    const h = sel => page.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().height), sel);
    const before = await h('button.sm');
    await page.check('[data-ch=gloves]');
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-guantes'));
    assert.ok(await h('button.sm') >= 48 && await h('button.sm') > before, 'botones pequeños más grandes'); // i18n: no
    assert.ok(await h('main button:not(.hq):not(.fold-b):not(.maxb)') >= 48);
    assert.ok(await h('[data-ch=gloves]') >= 26, 'casilla grande'); // i18n: no
    await page.reload(); await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => document.documentElement.hasAttribute('data-guantes')), 'se mantiene al recargar'); // i18n: no
    await go('enruta');
    assert.ok(await h('[data-act=driveOn]') >= 48);
    await go('ajustes'); await page.uncheck('[data-ch=gloves]');
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-guantes'));
  });

  await ok('consumo real desde los repostajes de Gastos', async () => {
    // al abrir, la app se actualiza sola (sin red exterior aquí) y repinta al acabar: si acaba a mitad de rellenar el
    // formulario, se pierde lo escrito. Se espera a que termine (fallaba a veces con el ordenador cargado).
    const t0 = new Date().toISOString();
    await go('gastos');
    await page.waitForFunction(async t0 => (await import('./js/model.js')).S.live.lastUpdate > t0, t0, {timeout: 20000}).catch(() => {});
    for (const [odo, l, t] of [[100000, 80, ''], [100500, 110, 'pista']]) {
      // el mismo apunte rápido que en Hoy: importe, ⛽ Combustible abre litros, km, lleno y terreno
      await page.fill('#q_amt', '100'); await page.click('#qf button[data-fuel]');
      await page.fill('#q_l', String(l));
      await page.fill('#q_odo', String(odo)); await page.selectOption('#q_full', '1'); await page.selectOption('#q_ter', t); await page.click('#q_fuel button.pri');
      // el apunte se guarda sin prisa (foto, cambio del día) y luego se repinta: esperar al formulario vacío, no un tiempo fijo
      await page.waitForFunction(() => document.querySelector('#q_amt')?.value === '');
    }
    await go('combustible');
    assert.match((await page.textContent('main')).replace(/\s+/g, ' '), /22,0 l\/100/);
    await go('mantenimiento');
    assert.equal(await page.inputValue('#m_odo'), '100500');
  });

  await ok('diario: día con km, ingreso, gráfico configurable y Excel', async () => {
    // los días se apuntan en Hoy (con la fecha cambiada) y Diario los muestra
    await go('hoy');
    for (const [date, odo, name] of [['2027-01-01', '100000', ''], ['2027-01-02', '100320', 'Camping Fez']]) {
      await page.fill('#h_date', date); await page.waitForTimeout(200);
      await page.fill('#h_odo', odo); await page.fill('#h_name', name); await page.click('#hf button.pri'); await page.waitForTimeout(300);
    }
    await go('diario');
    assert.equal(await page.locator('#dayf').count(), 0, 'Diario ya no tiene formulario propio');
    assert.match((await page.textContent('main')).replace(/\s+/g, ' '), /320 km/);
    // ✎ abre Hoy con ese día para corregirlo
    await page.click('[data-act=dayEdit][data-date="2027-01-01"]'); await page.waitForTimeout(400);
    assert.equal(new URL(page.url()).hash, '#hoy');
    assert.equal(await page.inputValue('#h_date'), '2027-01-01');
    assert.equal(await page.inputValue('#h_odo'), '100000');
    assert.equal(await page.textContent('#hf button.pri'), 'Actualizar día');
    await go('diario');
    await go('gastos');
    await page.fill('#q_amt', '50'); await page.$eval('#qf details.fx', d => { d.open = true; });
    await page.click('#qf button.chip.inc[value=trabajo]'); await page.waitForTimeout(400);
    assert.match(await page.textContent('main'), /balance/);
    await go('diario');
    const n = await page.locator('.chart-cfg').count();
    await page.click('[data-act=chAdd]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('.chart-cfg').count(), n + 1);
    await page.locator('.chart-cfg').last().locator('select[data-k=kind]').selectOption('balance'); await page.waitForTimeout(300);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=jXlsx]')]);
    assert.match(dl.suggestedFilename(), /\.xlsx$/);
  });

  await ok('hoy: «Guardar y enviar parte» guarda el día y comparte dónde dormís', async () => {
    await go('hoy');
    await page.evaluate(() => { navigator.share = async o => { window.__parte = o.text; }; });
    await page.fill('#h_date', '2027-02-01'); await page.waitForTimeout(200);
    await page.fill('#h_odo', '101000'); await page.fill('#h_name', 'Camping Atlas');
    await page.click('[data-act=hoyReport]'); await page.waitForTimeout(400);
    assert.match(await page.evaluate(() => window.__parte), /Parte del[\s\S]*Camping Atlas[\s\S]*101\.000/);
    assert.equal(await page.textContent('#hf button.pri'), 'Actualizar día', 'el día queda guardado');
  });

  await ok('añadir un país desde Países', async () => {
    await go('paises');
    await page.click('[data-act=cAddOpen]');
    await page.fill('#ca_code', 'sn'); await page.fill('#ca_name', 'Senegal'); await page.fill('#ca_cur', 'xof');
    await page.fill('[data-f="XX.combustible.gasoleo"]', '755');
    await page.click('#cadd button.pri'); await page.waitForTimeout(400);
    assert.match(await page.textContent('main'), /755 XOF/);
  });

  await ok('corregir un dato en Países: se usa el tuyo, queda en el histórico y «Volver al de la base» lo quita (5.11)', async () => {
    await go('paises');
    const r = page.locator('main [data-act=ovSave]').first().locator('xpath=..');
    const id = await r.getAttribute('data-id');
    await r.evaluate(el => { el.closest('details').open = true; });
    await r.locator('[data-k=value]').fill('123'); await r.locator('[data-k=note]').fill('lo pagué yo');
    await r.locator('[data-act=ovSave]').click(); await page.waitForTimeout(300);
    const st = await page.evaluate(async id => { const {S} = await import('./js/model.js'); return {ov: S.overrides[id], h: S.dbHistory.at(-1)}; }, id);
    assert.equal(st.ov.value, 123); assert.equal(st.ov.note, 'lo pagué yo');
    assert.equal(st.h.id, id, 'queda en el histórico de cambios');
    // D-14: mandar las correcciones al autor abre la hoja de sugerencias con el dato dentro
    await page.click('main [data-fb=dato]:has-text("Mandarlos al autor")'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#helpPanel'), new RegExp(id.replace(/\./g, '\\.') + '.*123 \\(lo pagué yo\\)'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.locator(`main [data-id="${id}"] [data-act=ovReset]`).evaluate(b => b.click()); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(async id => (await import('./js/model.js')).S.overrides[id], id), undefined);
  });

  await ok('borrar escenario (con confirmación, nunca el último) y borrar un diario con sus días (5.11)', async () => {
    await go('escenarios');
    const n0 = await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length);
    await page.click('[data-act=scnDup]'); await page.waitForTimeout(300);
    const dup = await page.evaluate(async () => { const {S} = await import('./js/model.js'); return {n: S.scenarios.length, id: S.scenarios.at(-1).id}; });
    assert.equal(dup.n, n0 + 1);
    await go('escenarios');
    // el activo (la copia) dice «Activo» en vez de un «Activar» que no hace nada; los demás, su botón bajo el nombre
    assert.equal(await page.locator(`[data-act=scnUse][data-id="${dup.id}"]`).count(), 0);
    assert.match(await page.textContent('table.cmp tr.acts'), /Activo/);
    assert.equal(await page.locator('table.cmp tbody tr').first().getAttribute('class'), 'acts', 'los botones van justo debajo de los nombres');
    const del = page.locator(`[data-act=scnDel][data-id="${dup.id}"]`);
    // como todo lo que se borra en la app: pregunta con la ventana del móvil, y sin confirmar no se borra
    let asked = ''; page.once('dialog', d => { asked = d.message(); d.dismiss(); });
    await del.click(); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 1, 'sin confirmar, sigue');
    assert.match(asked, /^¿Borrar «.+»\? No se puede deshacer\.$/); // i18n: no
    page.once('dialog', d => d.accept()); await del.click(); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(async id => (await import('./js/model.js')).S.scenarios.some(s => s.id === id), dup.id), false);
    // diario: uno nuevo con un día, se borra con sus días y vuelve al primero
    await go('diario');
    await page.click('[data-act=jNew]'); await page.fill('#j_name', 'Diario E2E'); await page.click('[data-sub=jAdd] button.pri'); await page.waitForTimeout(300);
    const jid = await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.days.push({id: 'jdE2E', journal: S.journalId, date: '2031-05-01', country: 'ES'}); return S.journalId; });
    page.once('dialog', d => d.accept());
    await page.click('[data-act=jDel]'); await page.waitForTimeout(300);
    const after = await page.evaluate(async () => { const {S} = await import('./js/model.js'); return {j: S.journalId, has: S.journals.length, day: S.days.some(d => d.id === 'jdE2E')}; });
    assert.notEqual(after.j, jid); assert.equal(after.day, false, 'sus días se van con él');
    assert.ok(after.has >= 1);
  });

  await ok('Países agrupados por región: Turquía con aviso de antigüedad, HGS y MAEC; Reino Unido por la izquierda y con ETA; tasa suiza de pesados', async () => {
    await go('paises');
    const groups = await page.$$eval('select[data-ch=country] optgroup', g => g.map(x => x.label));
    assert.deepEqual(groups.slice(0, 6), ['Salida (España, Francia, Portugal, Andorra)', 'Norte de África', 'Unión Europea', 'Resto de Europa (Reino Unido y Suiza)', 'Balcanes (fuera de la UE)', 'Turquía']);
    await page.selectOption('select[data-ch=country]', 'TR'); await page.waitForTimeout(300);
    const t = await page.textContent('main');
    assert.match(t, /Antigüedad máxima/); assert.match(t, /HGS/); assert.match(t, /MAEC/);
    await page.selectOption('select[data-ch=country]', 'GB'); await page.waitForTimeout(300);
    const gb = await page.textContent('main');
    assert.match(gb, /IZQUIERDA/); assert.match(gb, /ETA/); assert.match(gb, /el DNI ya no vale/);
    await page.selectOption('select[data-ch=country]', 'CH'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /PSVA/, 'Suiza: tasa de pesados');
  });

  await ok('seguridad MAEC en Países con fecha y enlace', async () => {
    await go('paises');
    await page.selectOption('select[data-ch=country]', 'MA'); await page.waitForTimeout(300);
    const t = await page.textContent('main');
    assert.match(t, /Seguridad/); assert.match(t, /MAEC/); assert.match(t, /ficha del \d{1,2}\/\d{1,2}\/\d{4}/);
  });

  await ok('Schengen: Países dice quién está y desde cuándo, con controles temporales; Fronteras, la salida de Schengen', async () => {
    await go('paises');
    await page.selectOption('select[data-ch=country]', 'HR'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Croacia está en el espacio Schengen desde 2023/);
    await page.selectOption('select[data-ch=country]', 'ME'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Montenegro no está en el espacio Schengen/);
    await page.selectOption('select[data-ch=country]', 'FR'); await page.waitForTimeout(300);
    const fr = await page.textContent('main');
    assert.match(fr, /La Jonquera/); assert.match(fr, /Control temporal de Francia hasta el/);
    await go('fronteras');
    assert.match(await page.textContent('main'), /Salida del espacio Schengen/, 'primer cruce de la ruta de ejemplo: España → Marruecos');
  });

  await ok('dato dudoso: aviso visible en Países', async () => {
    await go('paises');
    await page.selectOption('select[data-ch=country]', 'MR'); await page.waitForTimeout(300);
    const t = await page.textContent('main');
    assert.match(t, /Dato dudoso: las fuentes se contradicen/); assert.match(t, /Dato dudoso: fiabilidad baja/);
  });

  await ok('ruta a GPX (OsmAnd) y KML (Organic Maps): paradas, ferris, repostajes, noches, ★ Mis sitios con nota y fronteras, por grupos (D-07)', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.siteFavs = {OSM_node_1: {s: {id: 'OSM_node_1', lat: 35.1, lon: -5.2, name: 'Área E2E', cat: 'pernocta'}, note: 'Agua & sombra <ok>', date: '2026-12-18'}}; }); // i18n: no
    await go('panel'); await go('mapa');
    const get = async k => { const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-act=tripExport][data-k=${k}]`)]); return {name: dl.suggestedFilename(), txt: await readFile(await dl.path(), 'utf8')}; };
    const gpx = await get('gpx');
    assert.match(gpx.name, /\.gpx$/);
    for (const g of ['Paradas', 'Ferris', 'Noches', 'Mis sitios', 'Fronteras']) assert.match(gpx.txt, new RegExp(`<type>${g}</type>`), `grupo ${g}`); // i18n: no
    assert.match(gpx.txt, /<name>★ Área E2E<\/name><desc>Agua &amp; sombra &lt;ok&gt;<\/desc>/, '★ Mis sitios con su nota, escapada'); // i18n: no
    assert.match(gpx.txt, /<name>Noche 1: [^<]+<\/name>/);
    assert.match(gpx.txt, /<name>Frontera España → Marruecos<\/name>/); // i18n: no
    assert.match(gpx.txt, /<trkseg><trkpt /);
    const kml = await get('kml');
    assert.match(kml.name, /\.kml$/);
    assert.match(kml.txt, /<kml xmlns="http:\/\/www\.opengis\.net\/kml\/2\.2">/);
    assert.match(kml.txt, /<Folder><name>Mis sitios<\/name><Placemark><name>★ Área E2E<\/name><description>Agua &amp; sombra &lt;ok&gt;<\/description><styleUrl>#placemark-yellow<\/styleUrl><Point><coordinates>-5\.2,35\.1<\/coordinates>/); // i18n: no
    assert.match(kml.txt, /<Style id="placemark-yellow">/);
    assert.match(kml.txt, /<LineString><coordinates>-?\d/);
    // y la app vuelve a leer los dos: los mismos puntos
    const back = await page.evaluate(async ([a, b]) => { const {parseGeo} = await import('./js/gpx.js'); return [parseGeo(a), parseGeo(b)].map(x => [x.pts.length, x.lines.length]); }, [gpx.txt, kml.txt]);
    assert.equal(back[0][0], back[1][0], 'mismos puntos en GPX y KML'); // i18n: no
    assert.ok(back[0][0] > 3 && back[1][1] > 0);
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.siteFavs = {}; });
  });

  await ok('importar la traza de OsmAnd u Organic Maps al Diario: km por día y por país, en el mapa y se quita (D-09)', async () => {
    const pt = (lat, lon, time) => `<trkpt lat="${lat}" lon="${lon}"><time>${time}</time></trkpt>`;
    const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="OsmAnd"><trk><name>Rec</name><trkseg>${[ // i18n: no
      pt(37.39, -5.99, '2026-03-01T09:00:00Z'), pt(36.72, -4.42, '2026-03-01T12:00:00Z'), pt(36.14, -5.35, '2026-03-01T16:00:00Z'),
      pt(35.76, -5.83, '2026-03-02T10:00:00Z'), pt(34.03, -5.00, '2026-03-02T15:00:00Z')].join('')}</trkseg></trk></gpx>`;
    await go('diario');
    await page.setInputFiles('#jTraceIn', {name: 'osmand-rec.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
    await page.waitForFunction(() => /Traza importada: osmand-rec\.gpx/.test(document.querySelector('main')?.textContent || ''));
    const txt = (await page.textContent('main')).replace(/\s+/g, ' ');
    assert.match(txt, /España \d+ km/); assert.match(txt, /Marruecos \d+ km/); // i18n: no
    assert.match(txt, /\b1\/3\/2026/);
    const T = await page.evaluate(async () => (await import('./js/model.js')).journal().trace);
    assert.equal(T.days.length, 2); assert.ok(T.km > 450 && T.km < 650, `km ${T.km}`);
    assert.equal(T.line.length, 5);
    // archivo sin traza: aviso, sin tocar la importada
    await page.setInputFiles('#jTraceIn', {name: 'vacio.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from('<gpx><wpt lat="1" lon="2"/></gpx>')});
    await page.waitForFunction(() => /traza grabada/.test(document.querySelector('#toast')?.textContent || ''));
    // en el mapa, en la capa de la ruta recorrida
    await page.click('[data-act=jTrackMap]');
    await page.waitForFunction(() => location.hash === '#mapa' && document.querySelector('#lmap .leaflet-interactive'));
    await go('diario');
    page.once('dialog', d => d.accept());
    await page.click('[data-act=jTraceDel]');
    await page.waitForFunction(() => !/Traza importada/.test(document.querySelector('main')?.textContent || ''));
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).journal().trace), undefined);
  });

  await ok('clima en tus fechas: una fila corta por estación que cabe en el móvil y se abre con el detalle', async () => {
    await go('calendario');
    const first = page.locator('details.clim').first();
    assert.ok(await page.locator('details.clim').count() > 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    assert.equal(await first.evaluate(d => d.open), false);
    await first.locator('summary').click();
    assert.ok(await first.locator('dl.clim-d').isVisible());
    assert.match(await first.locator('dl.clim-d').textContent(), /Viento[\s\S]*Fuente/);
  });

  await ok('recordatorios en el calendario del móvil: archivo .ics con caducidades y plan de regreso, con alarmas (D-10)', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.docs = [{id: 'e2e', name: 'Pasaporte', who: '', expires: '2099-06-30', margin: 0, photo: false}]; S.ret = {due: '2099-01-12T18:30'}; }); // i18n: no
    await go('panel'); await go('calendario');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=icsGet]')]);
    assert.match(dl.suggestedFilename(), /\.ics$/);
    const txt = await readFile(await dl.path(), 'utf8');
    assert.match(txt, /^BEGIN:VCALENDAR\r\n/);
    assert.match(txt, /UID:[\w-]*-doc-e2e@xeito-overland/);
    assert.match(txt, /DTSTART:20990630T090000/);
    assert.match(txt, /UID:[\w-]*-ret@xeito-overland[\s\S]*DTSTART:20990112T183000/);
    assert.match(txt, /BEGIN:VALARM/);
    assert.match(await page.textContent('#toast'), /recordatorios/);
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.docs = null; S.ret = {}; });
  });

  await ok('papeles: poner caducidad y aviso en el Panel', async () => {
    await go('papeles');
    await page.locator('details summary').first().click();
    const first = page.locator('[data-k=expires]').first();
    await first.fill('2020-01-01'); await first.dispatchEvent('change'); await page.waitForTimeout(300);
    await go('panel');
    assert.match(await page.textContent('main'), /caducado/);
  });

  await ok('Panel según el momento: siguientes pasos que llevan a su sitio, De viaje con el día de hoy y vuelta a automático', async () => {
    await go('panel');
    const card = page.locator('.phase-card');
    // con lo apuntado en pruebas anteriores la app puede verte ya de viaje: se elige «Preparando» a mano
    if (!/Siguientes pasos/.test(await card.textContent())) { await page.click('[data-act=phaseSet][data-p=antes]'); await page.waitForTimeout(200); }
    assert.match(await card.textContent(), /Siguientes pasos \(\d de 6 hechos\)/);
    assert.doesNotMatch(await card.textContent(), /Apunta cuándo caducan tus papeles/, 'la caducidad puesta en Papeles cuenta como hecha y sale de la lista');
    // «sin conexión» siempre está (no se marca); la copia puede estar ya hecha por pruebas anteriores
    await page.click('[data-act=goTo][data-id=ready]');
    await page.waitForFunction(() => location.hash === '#enruta');
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ready').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'baja hasta «¿Listo para desconectar?»');
    await go('panel');
    await page.click('[data-act=phaseSet][data-p=viaje]');
    await page.waitForTimeout(200);
    assert.match(await card.textContent(), /Hoy · día/);
    assert.equal(await page.locator('.phase-card a[href="#hoy"]').count(), 1, 'Apuntar gasto a mano');
    const auto = await page.evaluate(async () => { const P = await import('./js/views/panel.js'), M = await import('./js/model.js'), C = await import('./js/calc.js');
      return P.phaseOf(C.compute(M.scn()), M.journal()).auto; });
    if (auto !== 'viaje') { await page.click('.phase button:has-text("Automático")'); await page.waitForTimeout(200); }
    else await page.click('[data-act=phaseSet][data-p=viaje]'); // ya era el que elige la app: vuelve a automático
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.phase), null);
    assert.equal(await page.locator('.phase button:has-text("Automático")').count(), 0);
  });

  await ok('ajustes: conexiones, copias, clave ORS y valores por defecto en una sola pantalla', async () => {
    await go('ajustes');
    for (const sel of ['[data-act=probe]', '[data-act=backupDownload]', '[data-ch=backupRestore]', '[data-ch=orsKey]', '[data-s=fxMode]', '[data-s=defFuelEur]', '[data-act=appCheck]', '[data-act=theme]'])
      assert.ok(await page.locator(sel).count() >= 1, sel);
    assert.match(await page.textContent('main'), /Servicios en línea/);
    // Los botones de un bloque van debajo de su título, antes de la tabla o la lista (actionBar)
    assert.ok(await page.evaluate(() => { const b = document.querySelector('[data-act=probe]'), tb = b.closest('details').querySelector('table');
      return b.closest('.actbar') && !!(b.compareDocumentPosition(tb) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'Probar conexiones encima de la tabla');
    await page.fill('[data-s=defFood]', '15'); await page.dispatchEvent('[data-s=defFood]', 'change'); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.defFood), 15);
    for (const t of ['datos', 'presupuesto', 'combustible', 'mapa']) {
      await go(t);
      assert.equal(await page.locator('[data-act=backupDownload], [data-act=theme], [data-ch=orsKey], [data-s=fxMode], [data-s=defFuelEur]').count(), 0, `sin duplicar en ${t}`);
    }
  });

  await ok('ajustes: 4 grupos con botones para saltar y buscador que deja solo lo que coincide (también en su «?») y se mantiene al cambiar un ajuste', async () => {
    await go('ajustes');
    assert.deepEqual(await page.$$eval('.set-grp > .grp-t', a => a.map(x => x.textContent)), ['Apariencia y menú', 'Mis datos', 'Cálculos y conducción', 'Conexión y privacidad', 'La app']);
    await page.click('[data-act=setJump][data-g=net]'); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => Math.abs(document.getElementById('g-net').getBoundingClientRect().top) < 120), 'baja al grupo');
    await page.fill('#set_q', 'pasaporte');
    const vis = () => page.$$eval('.set-grp:not([hidden]) > .blk:not([hidden]) h2', a => a.map(x => x.textContent.replace('?', '').trim()));
    assert.deepEqual(await vis(), ['Cálculos']);
    assert.ok(await page.isVisible('[data-s=nationality]'), 'el bloque plegado se despliega');
    await page.fill('#set_q', 'WhatsApp'); // solo sale en el «?» de Sincronizar
    assert.ok((await vis()).some(x => /Sincronizar/.test(x)), (await vis()).join());
    await page.fill('#set_q', 'España'); // nombre de un pasaporte de la lista: las opciones no cuentan
    assert.ok(!(await vis()).includes('Cálculos'));
    await page.fill('#set_q', 'moneda');
    await page.selectOption('[data-s=fxMode]', 'paralelo'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#set_q'), 'moneda', 'la búsqueda sigue tras repintar');
    assert.deepEqual(await vis(), ['Cálculos']);
    await page.selectOption('[data-s=fxMode]', 'oficial'); await page.waitForTimeout(200);
    await page.fill('#set_q', 'zzzzqq');
    assert.ok(await page.isVisible('#set_none'));
    await page.fill('#set_q', '');
    assert.equal(await page.locator('.set-grp[hidden], .blk[hidden]').count(), 0);
  });

  await ok('ajustes: en el móvil, el estado y las dos fechas de cada conexión caben en una línea, y el título con su resumen (412 y 360 px, en los 4 idiomas)', async () => {
    // pedido por Manu 2026-12-17: «Estado», «Último bien» y «Último fallo» ocupaban dos líneas por servicio, y el resumen 🟢🟡🔴 del título bajaba de línea
    for (const locale of ['es-ES', 'en-GB', 'fr-FR', 'de-DE']) {
      const ctx = await browser.newContext({viewport: {width: 412, height: 915}, serviceWorkers: 'block', locale});
      const p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      p.on('pageerror', e => errors.push(e.message));
      await p.addInitScript(() => new MutationObserver(() => document.querySelectorAll('main .fold-h:not(.fold-open) > .fold-b').forEach(b => b.click())).observe(document, {childList: true, subtree: true}));
      // Medidas con una letra como la de los móviles (Roboto en Android): Inter si está o, en GitHub, Liberation Sans, que
      // instala Playwright; sin esto, Chromium de Ubuntu cae en DejaVu Sans, bastante más ancha que la de cualquier móvil
      await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), {textContent: 'html,body{font-family:Inter,Roboto,"Liberation Sans",Arial,sans-serif!important}'}))));
      await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
      // el peor caso: con acierto y fallo (fechas en las dos celdas) y los cuatro estados: funciona, aviso, falla y sin probar
      await p.evaluate(async () => {
        const [{S}, {logNet, SERVICES}, {render}] = await Promise.all([import('./js/model.js'), import('./js/netlog.js'), import('./js/events.js')]);
        Object.keys(SERVICES).slice(0, -1).forEach((k, i) => { logNet(S.live, k, true); logNet(S.live, k, false, i % 2 ? 'HTTP 500 (x.org)' : 'HTTP 429 (x.org)'); if (i % 3 === 0) logNet(S.live, k, true); });
        render();
      });
      await p.waitForTimeout(300);
      const states = await p.$$eval('table.net td.nst .dot', d => [...new Set(d.map(x => x.className))].sort());
      assert.deepEqual(states, ['dot fail', 'dot none', 'dot ok', 'dot warn'], locale);
      for (const width of [412, 360]) {
        await p.setViewportSize({width, height: 915}); await p.waitForTimeout(150);
        const broken = await p.$$eval('table.net tbody tr', rows => rows.map(r => {
          const tops = [...r.cells].slice(1, 4).map(c => { const b = c.getBoundingClientRect(); return Math.round((b.top + b.bottom) / 2); });
          return Math.max(...tops) - Math.min(...tops) > 3 ? r.cells[0].textContent : '';
        }).filter(Boolean));
        assert.deepEqual(broken, [], `${locale} ${width} px`);
        // el título del bloque, con el resumen de puntos de color y el «?», también en una línea
        const sum = await p.$eval('#conexiones > summary', x => ({h: x.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(x).lineHeight) || 24, dots: x.querySelectorAll('.netsum .dot').length,
          together: Math.abs(x.querySelector('.netsum').getBoundingClientRect().top - x.querySelector('.hq').getBoundingClientRect().top) < 12}));
        assert.equal(sum.dots, 3, `${locale}: tres puntos`);
        // en 412 px (el móvil de Manu) en una línea; más estrecho, si la fuente es ancha (la de GitHub lo es más que Roboto
        // o Inter) puede bajar el texto del título, pero los puntos y el «?» siguen juntos en la misma línea
        if (width === 412) assert.ok(sum.h < sum.lh * 1.6, `${locale} ${width} px: título en ${sum.h} px`);
        assert.ok(sum.together, `${locale} ${width} px: puntos y «?» en líneas distintas`);
        const dot = await p.$eval('table.net td.nst .dot', d => d.getBoundingClientRect().width);
        assert.ok(dot <= 8, `punto de ${dot} px`);
      }
      await ctx.close();
    }
    assert.deepEqual(errors, []);
  });

  await ok('novedades: Acerca de enseña CHANGELOG.md de la versión en uso, sin «(PR n)»', async () => {
    await go('ajustes');
    await page.click('[data-act=appNews]');
    await page.waitForSelector('#helpPanel h3', {timeout: 5000});
    const v = await page.evaluate(async () => (await import('./js/install.js')).VERSION), txt = await page.textContent('#helpPanel');
    assert.ok((await page.textContent('#helpPanel h3')).startsWith(v), 'primero la versión en uso');
    assert.doesNotMatch(txt, /\(PR \d+/);
    await page.click('#helpPanel [data-help=close]');
    assert.equal(await page.locator('#helpPanel').count(), 0);
  });

  await ok('copia de seguridad: sin clave ORS, restaurar valida el archivo y se puede deshacer', async () => {
    await go('ajustes');
    await page.fill('[data-ch=orsKey]', 'clave-secreta'); await page.dispatchEvent('[data-ch=orsKey]', 'change'); await page.waitForTimeout(200);
    // sin copia anterior (otra prueba pudo hacer una): así «Última copia» solo sale al repintar tras esta, y el
    // archivo se elige después en la pantalla ya repintada (en la vieja, el cambio no llegaría a la app)
    await page.evaluate(async () => { (await import('./js/model.js')).S.live.backup = null; }); await go('panel'); await go('ajustes');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=backupDownload]')]);
    await page.waitForFunction(() => /Última copia: /.test(document.querySelector('main').textContent)).catch(async e => { throw new Error(`${e.message} · sin «Última copia» · aviso: ${await page.textContent('#toast')}`); }); // guarda la fecha y repinta Ajustes
    const text = await readFile(await dl.path(), 'utf8'), copy = JSON.parse(text);
    assert.ok(!text.includes('clave-secreta'), 'la clave no va en la copia');
    const count = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), before = await count();
    // un diario compartido no es una copia: no se toca nada
    await page.setInputFiles('#imp', {name: 'diario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({type: 'xeito-diario', journal: {id: 'x'}}))});
    await page.waitForFunction(() => /diario compartido/.test(document.querySelector('#toast').textContent), null, {timeout: 5000}).catch(async e => { throw new Error(`${e.message} · aviso: ${await page.textContent('#toast')} · pantalla: ${await page.evaluate(() => location.hash)}`); });
    assert.equal(await count(), before);
    // una copia de una versión más nueva de la app tampoco
    await page.setInputFiles('#imp', {name: 'nueva.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({...copy, v: 99}))});
    await page.waitForFunction(() => /versión más nueva/.test(document.querySelector('#toast').textContent), null, {timeout: 5000}).catch(async e => { throw new Error(`${e.message} · aviso: ${await page.textContent('#toast')} · pantalla: ${await page.evaluate(() => location.hash)}`); });
    assert.equal(await count(), before);
    // copia válida sin apuntes: se restaura, se conserva la clave del móvil y «Deshacer» recupera lo anterior
    // antes de sustituir, dice qué trae la copia; «Cancelar» no toca nada (A-09)
    page.once('dialog', d => d.dismiss());
    await page.setInputFiles('#imp', {name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({...copy, expenses: []}))});
    await page.waitForTimeout(500); assert.equal(await count(), before, 'cancelada, nada cambia');
    let asked = '';
    page.once('dialog', d => { asked = d.message(); d.accept(); });
    await page.setInputFiles('#imp', {name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({...copy, expenses: []}))});
    await page.waitForSelector('[data-act=backupUndo]', {timeout: 5000});
    assert.match(asked, /0 apuntes, .* \(\d+ apuntes\).*¿Restaurar\?/);
    assert.ok(!('sync' in copy), 'la copia no lleva la identidad de sincronización (A-10)');
    assert.equal(await count(), 0);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.orsKey), 'clave-secreta');
    await page.click('[data-act=backupUndo]'); await page.waitForTimeout(400);
    assert.equal(await count(), before);
    assert.equal(await page.locator('[data-act=backupUndo]').count(), 0);
  });

  await ok('perfiles: empezar de cero, volver al anterior intacto y borrar el nuevo', async () => {
    await go('ajustes');
    const count = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.expenses.push({id: 'e2e-perfil', journal: m.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 5, cur: 'EUR', eur: 5}); await m.save(); });
    const before = await count();
    await page.click('[data-act=profForm][data-v=new]');
    await page.fill('#prof_name', 'Prueba e2e'); await page.click('[data-sub=profSave] button');
    await page.waitForFunction(() => /Prueba e2e/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
    assert.equal(await count(), 0, 'el perfil nuevo empieza vacío');
    assert.match(await page.textContent('main'), /La copia es solo del perfil «Prueba e2e»\. Tienes 2 perfiles/, 'avisa de que la copia es de un perfil (A-11)');
    await page.reload(); await page.waitForTimeout(800); // al volver a abrir sigue en el perfil nuevo
    assert.equal(await page.locator('[data-ch=profSel] option:checked').textContent(), 'Prueba e2e');
    assert.equal(await count(), 0);
    await page.selectOption('[data-ch=profSel]', {label: 'Mi perfil'}); await page.waitForTimeout(400);
    assert.equal(await count(), before, 'el anterior vuelve entero');
    await page.selectOption('[data-ch=profSel]', {label: 'Prueba e2e'}); await page.waitForTimeout(400);
    page.once('dialog', d => d.accept());
    await page.click('[data-act=profDel]'); await page.waitForTimeout(400);
    assert.equal(await page.locator('[data-ch=profSel] option').count(), 1);
    assert.equal(await count(), before);
  });

  await ok('sincronizar: recibir los datos de otro móvil los junta y «Deshacer» lo deja como estaba', async () => {
    await go('ajustes');
    const count = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), before = await count();
    const pkg = await page.evaluate(async () => {
      const {S} = await import('./js/model.js'), {pack} = await import('./js/sync.js');
      const other = structuredClone(S); other.sync = {me: 'otro', name: 'Bea', peers: {}};
      other.expenses = [...other.expenses, {id: 'e2e-bea', journal: S.journalId, kind: 'gasto', date: '2027-01-11', country: 'MA', cat: 'vida', amount: 7, cur: 'EUR', eur: 7}];
      return pack(other).pkg;
    });
    await page.setInputFiles('#sync_in', {name: 'sync.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pkg))});
    await page.waitForFunction(() => /Primera vez con Bea/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
    assert.equal(await count(), before + 1);
    assert.match(await page.textContent('main'), /Bea: recibido el/);
    await page.click('[data-act=backupUndo]'); await page.waitForTimeout(400);
    assert.equal(await count(), before);
  });

  await ok('errores visibles: un fallo se avisa y queda apuntado en Ajustes', async () => {
    await go('ajustes');
    assert.match(await page.textContent('#stInfo'), /Datos protegidos|podría borrar/);
    await page.evaluate(async () => {
      (await import('./js/events.js')).on('click', 'e2eFallo', () => { throw new Error('fallo de prueba'); });
      document.querySelector('#main').insertAdjacentHTML('beforeend', '<button data-act="e2eFallo">x</button>');
    });
    await page.click('[data-act=e2eFallo]');
    await page.waitForFunction(() => /fallo de prueba/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
    await go('panel'); await go('ajustes');
    assert.match(await page.textContent('main'), /Errores apuntados \(\d+\)/);
    await page.click('details:has([data-act=errClear]) summary'); await page.click('[data-act=errClear]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('main'), /Sin errores apuntados/);
  });

  await ok('gastos: con muchos apuntes pinta los 100 más recientes y «Ver más» añade otros 100', async () => {
    const ids = await page.evaluate(async () => {
      const {S, journal} = await import('./js/model.js'), j = journal().id, ids = [];
      for (let i = 0; i < 250; i++) { const id = 'pg' + i; ids.push(id); S.expenses.push({id, journal: j, kind: 'gasto', date: '2031-01-01', cat: 'vida', amount: 1, cur: 'EUR', rate: 1, eur: 1}); }
      return ids;
    });
    await go('panel'); await go('gastos');
    const rows = () => page.locator('[data-act=expDel]').count(), total = await page.evaluate(async () => (await import('./js/journal.js')).entriesOf((await import('./js/model.js')).journal().id).length);
    assert.equal(await rows(), 100);
    assert.match(await page.textContent('main'), new RegExp(`Apuntes \\(${total}\\)`), 'el título cuenta todos');
    await page.click('[data-act=listMore]'); await page.waitForTimeout(300);
    assert.equal(await rows(), 200);
    await page.evaluate(async ids => { const m = await import('./js/model.js'); m.S.expenses = m.S.expenses.filter(e => !ids.includes(e.id)); await m.save(); }, ids);
  });

  await ok('diario: con muchos días pinta los 100 más recientes y «Ver más» el resto (A-14)', async () => {
    await page.evaluate(async () => {
      const {S, journal} = await import('./js/model.js'), j = journal().id;
      for (let i = 0; i < 150; i++) S.days.push({id: 'pd' + i, journal: j, date: new Date(Date.UTC(2031, 0, 1 + i)).toISOString().slice(0, 10), country: 'ES'});
    });
    await go('panel'); await go('diario');
    const rows = () => page.locator('[data-act=dayDel]').count(), all = await page.evaluate(async () => (await import('./js/journal.js')).daysOf((await import('./js/model.js')).journal().id).length);
    assert.equal(await rows(), 100);
    await page.click('[data-act=listMore][data-k=days]'); await page.waitForTimeout(300);
    assert.equal(await rows(), all);
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.days = m.S.days.filter(d => !d.id.startsWith('pd')); await m.save(); });
  });

  await ok('mantenimiento: cada campo de las tareas tiene su etiqueta', async () => {
    await go('mantenimiento');
    const sinEtiqueta = await page.$$eval('main input:not([type=hidden]):not([hidden]), main select, main textarea', l => l.filter(e => !e.labels?.length && !e.getAttribute('aria-label') && !e.title).length);
    assert.equal(sinEtiqueta, 0);
  });

  await ok('papeles completos: teléfono de asistencia con «Llamar», fotos de la galería y PDF tal cual, «Enseñar» a pantalla completa y en la copia (D-03)', async () => {
    await go('papeles');
    const id = await page.$eval('details.task [data-act=docDel]', b => b.dataset.id);
    await page.$eval('details.task', d => { d.open = true; });
    await page.fill(`details.task [data-k=phone][data-id="${id}"]`, '+34 915 55 55 55'); await page.press(`details.task [data-k=phone][data-id="${id}"]`, 'Tab');
    await page.waitForSelector('a[href="tel:+34915555555"]', {state: 'attached'});
    const png = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; c.getContext('2d').fillRect(0, 0, 400, 300);
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64');
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'); // i18n: no
    await page.$eval('details.task', d => { d.open = true; });
    await page.setInputFiles(`#df_${id}`, [{name: 'reverso.png', mimeType: 'image/png', buffer: png}, {name: 'poliza.pdf', mimeType: 'application/pdf', buffer: pdf}]); // i18n: no
    await until(async id => ((await import('./js/model.js')).S.docs.find(d => d.id === id).files || []).length === 2, id);
    const files = await page.evaluate(async id => (await import('./js/model.js')).S.docs.find(d => d.id === id).files, id);
    assert.ok(files[1].endsWith('.pdf'));
    const saved = await page.evaluate(async f => { const P = await import('./js/photos.js'); return [(await P.getPhoto(f[0])).type, (await P.getPhoto(f[1])).type]; }, files);
    assert.deepEqual(saved, ['image/jpeg', 'application/pdf'], 'la foto reducida a JPEG y el PDF tal cual'); // i18n: no
    assert.ok(await page.evaluate(async f => { const [{S}, P] = await Promise.all([import('./js/model.js'), import('./js/photos.js')]); const ids = P.photoItems(S).map(x => x.id); return f.every(x => ids.includes(x)); }, files), 'van en la copia con fotos'); // i18n: no
    await page.$eval('details.task', d => { d.open = true; });
    await page.click(`[data-act=docSee][data-id="${id}"]`);
    await page.waitForSelector('.photo-view img');
    assert.match(await page.textContent('.photo-view'), /Abrir PDF 1/); // i18n: no
    await page.click('.photo-view p'); await page.waitForSelector('.photo-view', {state: 'detached'});
    await page.$eval('details.task', d => { d.open = true; });
    page.once('dialog', d => d.accept()); await page.click(`[data-act=docFileDel][data-f="${files[1]}"]`);
    await until(async id => (await import('./js/model.js')).S.docs.find(d => d.id === id).files.length === 1, id);
    assert.equal(await page.evaluate(async f => (await import('./js/photos.js')).getPhoto(f), files[1]), null, 'borrado también del móvil'); // i18n: no
    await page.evaluate(async id => { const d = (await import('./js/model.js')).S.docs.find(d => d.id === id); d.files = []; d.phone = ''; }, id);
  });

  await ok('ficha de emergencia: datos médicos, contactos con «Llamar», «Enseñar», imagen para la pantalla de bloqueo y embajadas de la ruta (D-04)', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.ice = null; S.settings.nationality = 'ES'; });
    await go('panel'); await go('papeles');
    assert.match(await page.textContent('#iceBox summary'), /Sin rellenar/); // i18n: no
    const fillIce = async (sel, v) => { for (let k = 0; k < 5; k++) { await page.$eval('#iceBox', d => { d.open = true; }); try { await page.fill(sel, v, {timeout: 2000}); await page.press(sel, 'Tab'); return; } catch { /* se repintó: otra vez */ } } throw new Error('sin escribir en ' + sel); }; // i18n: no
    await fillIce('#iceBox [data-ch=iceSet][data-k=blood]', 'A+');
    await page.waitForTimeout(300);
    assert.ok(await page.$eval('#iceBox', d => d.open), 'la ficha sigue abierta al escribir (se repinta sin cerrarla)'); // i18n: no
    await fillIce('#iceBox [data-ch=iceC][data-i="0"][data-k=phone]', '+34 600 11 22 33');
    await page.waitForSelector('#iceBox a[href="tel:+34600112233"]', {state: 'attached'});
    assert.deepEqual(await page.evaluate(async () => { const I = (await import('./js/model.js')).S.ice; return [I.blood, I.contacts[0].phone]; }), ['A+', '+34 600 11 22 33']);
    await page.click('[data-act=iceShow]'); await page.waitForSelector('.photo-view img');
    await page.click('.photo-view p'); await page.waitForSelector('.photo-view', {state: 'detached'});
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=iceImg]')]);
    assert.match(dl.suggestedFilename(), /^ficha-emergencia\.png$/);
    assert.equal((await readFile(await dl.path())).subarray(1, 4).toString(), 'PNG');
    // la embajada y los consulados de cada país de la ruta: la ficha oficial del MAEC
    const links = await page.$$eval('main a[href*="exteriores.gob.es"]', l => l.length);
    assert.ok(links >= 1, `enlaces del MAEC ${links}`); // i18n: no
    assert.match(await page.textContent('main'), /Marruecos: dirección y teléfonos \(MAEC\)/); // i18n: no
    await page.evaluate(async () => { (await import('./js/model.js')).S.ice = null; });
  });

  await ok('historial del vehículo y averías: «Hecho hoy» queda apuntado cada vez, avería con coste en Gastos, editar, borrar y Excel (D-05)', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); const m = S.vehicle.maint; m.odo = 120000; m.log = []; if (!m.tasks.length) m.tasks.push({id: 'e2e', name: 'Aceite', every: 10000, lastKm: null, lastDate: ''}); }); // i18n: no
    await go('panel'); await go('mantenimiento');
    assert.match(await page.textContent('main'), /Aún no hay nada/); // i18n: no
    for (let k = 0; k < 2; k++) { await page.$eval('details.task', d => { for (let p = d; p; p = p.parentElement.closest('details')) p.open = true; }); await page.click('details.task [data-act=mDone]'); await page.waitForTimeout(300); }
    const log = () => page.evaluate(async () => (await import('./js/model.js')).S.vehicle.maint.log);
    assert.equal((await log()).filter(x => x.kind === 'revision').length, 2, 'dos «Hecho hoy», dos apuntes'); // i18n: no
    const nExp = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    await page.click('[data-act=mLogNew][data-k=averia]');
    await page.fill('#mLogForm [data-k=title]', 'Pierde aire rueda trasera'); // i18n: no
    await page.fill('#mLogForm [data-k=fix]', 'Parche'); await page.fill('#mLogForm [data-k=shop]', 'Gomería Tiznit'); // i18n: no
    await page.fill('#mLogForm [data-k=cost]', '150,5'); await page.selectOption('#mLogForm [data-k=cur]', 'MAD'); await page.selectOption('#mLogC', 'MA');
    await page.click('[data-act=mLogSave]');
    await page.waitForFunction(() => /Gomería Tiznit/.test(document.querySelector('main .mlog')?.textContent || '')); // i18n: no
    const E = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.at(-1));
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), nExp + 1);
    assert.deepEqual([E.cat, E.amount, E.cur, E.country], ['mantenimiento', 150.5, 'MAD', 'MA']);
    const F = (await log()).find(x => x.kind === 'averia');
    assert.equal(F.expense, E.id); assert.equal(F.km, 120000);
    // editar sin duplicar el gasto
    await page.click(`[data-act=mLogEdit][data-id="${F.id}"]`);
    assert.ok(await page.isDisabled('#mLogForm [data-k=cost]'), 'con el gasto enlazado, el coste se cambia en Gastos'); // i18n: no
    await page.fill('#mLogForm [data-k=parts]', 'Parche y válvula'); await page.click('[data-act=mLogSave]'); // i18n: no
    await page.waitForFunction(() => /válvula/.test(document.querySelector('main .mlog')?.textContent || '')); // i18n: no
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), nExp + 1, 'editar no apunta otro gasto'); // i18n: no
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=mLogXlsx]')]);
    assert.match(dl.suggestedFilename(), /^historial_.*\.xlsx$/);
    page.once('dialog', d => d.accept());
    await page.click(`[data-act=mLogEdit][data-id="${F.id}"]`); await page.click('[data-act=mLogDel]');
    await page.waitForFunction(() => !/Gomería/.test(document.querySelector('main')?.textContent || '')); // i18n: no
    assert.equal((await log()).length, 2);
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.vehicle.maint.log = []; S.expenses = S.expenses.filter(e => e.cat !== 'mantenimiento' || e.cur !== 'MAD'); });
  });

  await ok('apariencia: claro, oscuro y como el sistema; se mantiene al recargar', async () => {
    await page.emulateMedia({colorScheme: 'dark'});
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await go('ajustes');
    assert.equal(await page.locator('[data-act=theme][aria-pressed=true]').getAttribute('data-v'), 'sistema');
    // Idioma y modo, en un recuadro: el grupo de modo lleva su título y no se pega al selector de idioma
    const gap = await page.evaluate(() => {
      const g = document.querySelector('.look .seg:has([data-act=theme])'), sel = document.querySelector('.look [data-ch=lang]');
      return {title: document.getElementById(g.getAttribute('aria-labelledby'))?.textContent, gap: g.getBoundingClientRect().top - sel.getBoundingClientRect().bottom};
    });
    assert.equal(gap.title, 'Modo claro u oscuro'); assert.ok(gap.gap >= 20, `separación ${gap.gap}`);
    const sysDark = await bg();
    await page.click('[data-act=theme][data-v=claro]'); await page.waitForTimeout(200);
    const light = await bg();
    assert.notEqual(light, sysDark);
    await page.reload(); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tema), 'claro');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'claro');
    assert.equal(await bg(), light);
    await page.click('[data-act=theme][data-v=oscuro]'); await page.waitForTimeout(200);
    assert.equal(await bg(), sysDark);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'oscuro');
    await page.click('[data-act=theme][data-v=sistema]'); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tema), undefined);
    await page.emulateMedia({colorScheme: 'light'}); await page.waitForTimeout(200);
    assert.equal(await bg(), light, 'sigue al sistema cuando este cambia');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'claro');
  });

  await ok('importar CSV de otra app con vista previa', async () => {
    await go('gastos');
    const before = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    await page.setInputFiles('#csvin', {name: 'tripcoin.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Category,Amount,Currency,Note\n2025-03-01,Food,-12.5,MAD,pan\n2025-03-02,Fuel,-80,MAD,gasoil\n')});
    await page.waitForTimeout(400);
    assert.match(await page.textContent('main'), /2 apuntes listos/);
    await page.click('[data-act=impGo]'); await page.waitForTimeout(800);
    const after = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    assert.equal(after, before + 2);
  });

  await ok('compartir diario: el archivo se puede juntar sin duplicar', async () => {
    await go('diario');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=jShare]')]);
    const text = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
    const before = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    await page.setInputFiles('#j_in', {name: 'diario.json', mimeType: 'application/json', buffer: Buffer.from(text)});
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), before);
  });

  await ok('mapa propio: se ve con conexión desde Hugging Face, se descarga y se ve sin conexión', async () => {
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.mapsUrl = url; S.settings.mapBase = 'own'; }, HF0 + 'resolve/main');
    await go('mapa'); await page.waitForTimeout(2500);
    const tiles = () => page.$$eval('.leaflet-tile-container canvas', c => c.length);
    assert.ok(await tiles() > 0, 'pinta teselas del mapa propio');
    assert.ok(HITS.cdn > 1, 'lee el mapa por rangos');
    assert.equal(HITS.resolve, 1, 'sigue la redirección una sola vez y lee el resto de la dirección firmada');
    await page.click('[data-act=mapGet][data-c=MA-N]');
    // termina con el botón «Quitar» o con el aviso de error (que se muestra en el fallo)
    await page.waitForFunction(() => document.querySelector('[data-act=mapDel][data-c=MA-N]') || /No se pudo/.test(document.querySelector('#toast').textContent), null, {timeout: 60000})
      .catch(async e => { throw new Error(`${e.message} · progreso: ${await page.textContent('#mp_MA-N').catch(() => '?')}`); });
    assert.ok(await page.$('[data-act=mapDel][data-c=MA-N]'), await page.textContent('#toast'));
    await page.context().setOffline(true);
    await page.evaluate(() => { location.hash = '#panel'; }); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = '#mapa'; }); await page.waitForTimeout(800);
    await page.waitForTimeout(2500);
    assert.ok(await tiles() > 0, 'sin conexión pinta el mapa descargado');
    assert.match(await page.textContent('#ownmaps'), /Marruecos norte/, 'sin conexión la lista sale de la copia guardada');
    await page.context().setOffline(false);
    // versión nueva publicada (otro tamaño): «Actualizar (N MB)»; y un mapa que deja de publicarse no se borra solo (B-16)
    const reopen = async () => { await go('panel'); await go('mapa'); await page.waitForSelector('#ownmaps details, #ownmaps .warn', {timeout: 10000}); await page.waitForTimeout(500); };
    try {
      HF_INDEX.maps = MAP_INDEX.replace(`"bytes":${MAPS['MA-N'].length}`, `"bytes":${MAPS['MA-N'].length + 1}`);
      await reopen();
      assert.match(await page.textContent('#ownmaps'), /Actualizar \(/, 'botón «Actualizar» con la versión nueva'); // i18n: no
      HF_INDEX.maps = JSON.stringify({...JSON.parse(MAP_INDEX), countries: {}});
      await reopen();
      assert.ok(await page.$('[data-act=mapsOrphans]'), 'aviso de mapas que ya no se publican'); // i18n: no
      assert.ok((await page.evaluate(async () => (await import('./js/basemap.js')).savedMaps())).includes('MA-N'), 'no se borra sin preguntar'); // i18n: no
    } finally { HF_INDEX.maps = null; }
    assert.deepEqual(errors, []);
  });

  await ok('mapa propio: una descarga cortada sigue por donde iba (A-16)', async () => {
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.mapsUrl = url; }, HF0 + 'resolve/main');
    await page.evaluate(async n => { const B = await import('./js/basemap.js'); B.DL.part = Math.ceil(n / 4); await B.removeMap({file: 'MA-N.pmtiles'}); }, MAPS['MA-N'].length);
    await go('panel'); await go('mapa');
    await page.waitForSelector('[data-act=mapGet][data-set=maps][data-c=MA-N]', {timeout: 10000});
    try {
      CDN_FAIL.size = Math.ceil(MAPS['MA-N'].length / 4); CDN_FAIL.after = 2;
      await page.click('[data-act=mapGet][data-set=maps][data-c=MA-N]');
      await page.waitForFunction(() => /No se pudo|HTTP 503/.test(document.querySelector('#toast').textContent), null, {timeout: 30000});
      await page.waitForFunction(() => /Seguir descarga/.test(document.querySelector('[data-act=mapGet][data-set=maps][data-c=MA-N]')?.textContent || ''), null, {timeout: 10000});
      assert.match(await page.textContent('#ownmaps li.mz:has([data-c=MA-N])'), /Descartar lo bajado/, 'una descarga a medias se puede descartar'); // i18n: no
      assert.doesNotMatch(await page.textContent('#ownmaps li.mz:has([data-c=MA-N]) .btns'), /}/, 'sin restos de la plantilla'); // i18n: no
      CDN_FAIL.after = Infinity; const before = DL_HITS.n;
      await page.click('[data-act=mapGet][data-set=maps][data-c=MA-N]');
      // terminada: sin «Seguir descarga» ni «Descartar lo bajado», con «Quitar»
      await page.waitForFunction(() => !document.querySelector('[data-act=mapGet][data-set=maps][data-c=MA-N]') && document.querySelector('[data-act=mapDel][data-set=maps][data-c=MA-N]'), null, {timeout: 30000});
      assert.equal(DL_HITS.n - before, 2, `solo pide los 2 trozos que faltaban (pidió ${DL_HITS.n - before}, tamaño ${MAPS['MA-N'].length})`); // i18n: no
      const ok = await page.evaluate(async n => { const c = await caches.open('xeito-maps-v1'); const keys = (await c.keys()).map(k => k.url); const f = keys.find(u => u.endsWith('/MA-N.pmtiles'));
        return {size: f ? (await (await c.match(f)).blob()).size : 0, parts: keys.filter(u => /\.part\d+$/.test(u)).length}; }, MAPS['MA-N'].length);
      assert.deepEqual(ok, {size: MAPS['MA-N'].length, parts: 0});
    } finally { CDN_FAIL.after = Infinity; CDN_FAIL.size = 0; await page.evaluate(async () => { (await import('./js/basemap.js')).DL.part = 8 * 2 ** 20; }); }
  });

  await ok('relieve sin conexión: capa de sombreado sobre el fondo, se descarga por zona y se ve sin conexión', async () => {
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.reliefUrl = url; S.settings.mapLayers = null; }, HF0 + 'relieve/resolve/main');
    await go('panel'); await go('mapa'); await page.waitForTimeout(2500);
    const shades = () => page.$$eval('.leaflet-relief-pane img[src^="blob:"]', i => i.length);
    assert.ok(await shades() > 0, 'pinta teselas de relieve');
    assert.equal(await page.$eval('.leaflet-relief-pane', p => getComputedStyle(p).mixBlendMode), 'multiply');
    if (SHOTS) await page.locator('#lmap').screenshot({path: SHOTS + '/relieve-capa.png'});
    await page.click('[data-act=mapGet][data-set=relief][data-c=MA-N]');
    await page.waitForSelector('[data-act=mapDel][data-set=relief][data-c=MA-N]', {timeout: 30000});
    assert.match(await page.textContent('#ownmaps'), /Relieve del .*Copernicus DEM \(prueba\)/);
    if (SHOTS) await page.screenshot({path: SHOTS + '/relieve-mapa.png'});
    await page.context().setOffline(true);
    await page.evaluate(() => { location.hash = '#panel'; }); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = '#mapa'; }); await page.waitForTimeout(2500);
    assert.ok(await shades() > 0, 'sin conexión pinta el relieve descargado');
    await page.context().setOffline(false);
    page.once('dialog', d => d.accept()); await page.click('[data-act=mapDel][data-set=relief][data-c=MA-N]'); await page.waitForTimeout(500);
    assert.ok(await page.$('[data-act=mapGet][data-set=relief][data-c=MA-N]'), 'se puede quitar');
    assert.deepEqual(errors, []);
  });

  await ok('mapas sin conexión: el detallado por países (orden del idioma, los de tu ruta abiertos, se pliegan y se recuerda), «Descargar las de mi ruta», la misma fila en el ligero y nombres paralelos', async () => {
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.mapsUrl = url + 'resolve/main'; S.settings.reliefUrl = url + 'relieve/resolve/main'; }, HF0);
    await go('panel'); await go('mapa'); await page.waitForTimeout(1500);
    const sums = () => page.$$eval('#ownmaps details.grp', g => g.map(d => [d.querySelector('summary').textContent.replace(/\s+/g, ' ').trim(), d.open]));
    let g = await sums();
    assert.deepEqual(g.map(x => x[0].split(' ')[0]), ['Andorra', 'Argelia', 'Marruecos'], 'por orden alfabético en el idioma de la app');
    assert.match(g[0][0], /^Andorra 7 MB$/, 'con una sola zona no dice «1 zonas»'); assert.equal(g[0][1], false, 'el que no está en la ruta, plegado');
    assert.match(g[2][0], /^Marruecos en tu ruta/, 'el país de la ruta, marcado'); assert.equal(g[2][1], true, 'y abierto');
    assert.ok(await page.isVisible('[data-set=maps][data-c=MA-N]')); assert.ok(!await page.isVisible('[data-act=mapGet][data-set=maps][data-c=AD]'));
    // fila: botones apilados a la derecha y lo que abarca debajo, a todo el ancho
    const box = s => page.locator(`#ownmaps li.mz:has([data-c=MA-N]) ${s}`).boundingBox();
    const [name, btns, where, maps, rel] = [await box('b'), await box('.btns'), await box('.mzw'), await box('[data-set=maps]'), await box('[data-set=relief]')];
    assert.ok(btns.x > name.x + name.width - 1, 'botones a la derecha del nombre');
    assert.ok(rel.y >= maps.y + maps.height - 1 && Math.abs(rel.x - maps.x) < 2, 'Relieve debajo de Descargar');
    assert.ok(where.y >= btns.y + btns.height - 1 && where.width > name.width, 'lo que abarca va debajo y más ancho que el nombre');
    await page.click('#ownmaps summary[data-k="mapa.propio.MA"]'); await page.click('#ownmaps summary[data-k="mapa.propio.AD"]');
    await go('panel'); await go('mapa'); await page.waitForTimeout(1500);
    g = await sums();
    assert.deepEqual(g.map(x => x[1]), [true, false, false], 'al volver a la pantalla, cada país sigue como lo dejaste');
    assert.ok(await page.isVisible('[data-act=mapGet][data-set=maps][data-c=AD]'));
    await page.click('#ownmaps summary[data-k="mapa.propio.MA"]'); await page.waitForTimeout(200);
    // «Descargar las de mi ruta»: baja de una vez el mapa y el relieve que faltan de los países de la ruta (aquí, el relieve de Marruecos norte)
    assert.match(await page.textContent('[data-act=mapsRoute]'), /^Descargar las de mi ruta · [\d,]+ MB$/);
    await page.click('[data-act=mapsRoute]');
    await page.waitForSelector('[data-act=mapDel][data-set=relief][data-c=MA-N]', {timeout: 30000});
    assert.match(await page.textContent('#toast'), /Descargado: Marruecos norte/);
    await page.waitForFunction(() => document.querySelector('[data-act=mapsRoute]').textContent === 'Las zonas de tu ruta ya están descargadas'); assert.ok(await page.isDisabled('[data-act=mapsRoute]'));
    assert.match(await page.textContent('#ownmaps summary[data-k="mapa.propio.MA"]'), /✓ 1 descargadas/);
    page.once('dialog', d => d.accept()); await page.click('[data-act=mapDel][data-set=relief][data-c=MA-N]'); await page.waitForTimeout(500);
    // mapa ligero: misma fila, por orden alfabético del idioma y con «en tu ruta»
    const zs = await page.$$eval('#zones li.mz > b', b => b.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(zs.slice(0, 3), ['Albania', 'Andorra', 'Argelia']); assert.ok(zs.includes('Marruecos en tu ruta'));
    assert.match(await page.textContent('#zones li.mz:has([data-z=AD])'), /OpenStreetMap/, 'Andorra dice su fuente (ODbL)');
    assert.deepEqual(await page.$$eval('main h2', h => h.map(x => x.textContent.match(/Mapa \S+ sin conexión/)?.[0]).filter(Boolean)), ['Mapa detallado sin conexión', 'Mapa ligero sin conexión']);
    // en inglés, otro orden (en un móvil aparte, para no tocar el idioma del resto de pruebas)
    const ctx = await browser.newContext({viewport: {width: 360, height: 740}, serviceWorkers: 'block', locale: 'en-GB'}), p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0), r => r.abort());
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
    await p.evaluate(async url => { const {S, save} = await import('./js/model.js'); S.settings.mapsUrl = url + 'resolve/main'; await save(); }, HF0);
    await p.goto(URL0 + '#mapa'); await p.waitForSelector('#ownmaps details.grp', {state: 'attached'});
    assert.deepEqual(await p.$$eval('#ownmaps details.grp summary b', b => b.map(x => x.textContent)), ['Algeria', 'Andorra', 'Morocco']);
    assert.deepEqual((await p.$$eval('#zones li.mz > b', b => b.map(x => x.firstChild.textContent.trim()))).slice(0, 3), ['Albania', 'Algeria', 'Andorra'], 'el mapa ligero, también (con Andorra)');
    await ctx.close();
    assert.deepEqual(errors, []);
  });

  await ok('listas por país plegables: pendientes y desactualizados en Fuentes y datos, y las fuentes del presupuesto', async () => {
    await go('datos');
    const groups = sel => page.$$eval(sel, g => g.map(d => d.querySelector('summary b').textContent));
    for (const id of ['datos.pendientes', 'datos.viejos']) {
      const names = await groups(`main details.grp:has(summary[data-k^="${id}."])`);
      if (!names.length) continue; // sin datos de ese tipo, «Ninguno»
      const rest = names[0] === 'General' ? names.slice(1) : names;
      assert.deepEqual(rest, [...rest].sort(new Intl.Collator('es').compare), `${id}: países por orden alfabético`);
      assert.equal(await page.$$eval(`main summary[data-k^="${id}."]`, s => s.filter(x => x.parentElement.open).length), 0, 'empiezan plegados');
      // con más de 4 países, la lista entera va plegada tras su resumen (n.º 10 de «más intuitiva»)
      const all = await page.$$eval(`main details.grp-all:has(summary[data-k^="${id}."])`, d => d.map(x => [x.open, x.querySelector('summary').textContent]));
      if (names.length > 4) assert.ok(all.length === 1 && !all[0][0] && new RegExp(`en ${names.length} países`).test(all[0][1]), `${id}: ${JSON.stringify(all)}`);
      else assert.equal(all.length, 0);
    }
    assert.equal(await page.locator('main .actbar [data-act=updateNow]').count(), await page.locator('main summary[data-k^="datos.viejos."]').count() ? 1 : 0, 'Actualizar ahora encima de los desactualizados');
    await go('presupuesto');
    const src = await groups('main details.grp:has(summary[data-k^="fuentes.presupuesto.fuentes."])');
    assert.ok(src.includes('Marruecos'), `fuentes por país: ${src}`);
    const first = 'main summary[data-k="fuentes.presupuesto.fuentes.MA"]';
    await page.$eval(first, el => el.click()); await page.waitForTimeout(200);
    assert.ok(await page.$eval(first, el => el.parentElement.open), 'se despliega');
    assert.ok(await page.$eval(first, el => el.parentElement.querySelectorAll('tbody tr').length > 0), 'con sus datos');
    await page.$eval(first, el => el.click()); await page.waitForTimeout(200);
    assert.deepEqual(errors, []);
  });

  await ok('gasto de camping con noche y km aparece en el diario', async () => {
    await go('gastos');
    await page.fill('#q_amt', '15'); await page.$eval('#qf details.fx', d => { d.open = true; });
    await page.fill('#q_city', 'Camping Prueba'); await page.fill('#q_dodo', '200000'); await page.selectOption('#q_sleep', 'camping');
    await page.click('#qf .chips button.chip[value=vida]'); await page.waitForTimeout(400);
    const d = await page.evaluate(async () => (await import('./js/model.js')).S.days.find(d => d.place?.name === 'Camping Prueba'));
    assert.ok(d, 'día creado o completado'); assert.equal(d.odo, 200000); assert.equal(d.place.kind, 'camping');
    await go('diario');
    assert.match(await page.textContent('main'), /Camping Prueba/);
     // repostaje con el cuentakilómetros puesto en «Más» (no en el de los litros): también llega al Diario
    await go('gastos');
    await page.fill('#q_amt', '60'); await page.$eval('#qf details.fx', d => { d.open = true; }); await page.fill('#q_dodo', '200300');
    await page.click('#qf button[data-fuel]'); await page.fill('#q_l', '40'); await page.click('#q_fuel button.pri'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.find(e => e.liters === 40)?.odo), 200300);
    // elegir la foto del ticket no borra lo ya escrito (fecha pasada, importe)
    await page.fill('#q_date', '2026-01-05'); await page.fill('#q_amt', '12');
    const png = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 4;
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64');
    await page.setInputFiles('#q_photo', {name: 'ticket.png', mimeType: 'image/png', buffer: png}); await page.waitForTimeout(600);
    assert.deepEqual([await page.inputValue('#q_date'), await page.inputValue('#q_amt')], ['2026-01-05', '12']);
    assert.match(await page.textContent('label[for=q_photo]'), /✓/);
  });

  await ok('ruta recorrida: ubicaciones guardadas en el diario, el mapa y el GPX', async () => {
    await go('diario');
    await page.evaluate(async () => {
      const {S, journal, save} = await import('./js/model.js'), j = journal().id;
      S.days.push({id: 'tr1', journal: j, date: '2030-05-01', odo: 300000, country: 'MA', place: {kind: 'camping', name: 'Camping Uno', lat: 35.0, lon: -5.0}, notes: ''},
        {id: 'tr2', journal: j, date: '2030-05-02', odo: 300400, country: 'MA', place: {kind: 'libre', name: 'Playa Dos', lat: 34.0, lon: -6.0}, notes: ''});
      S.expenses.push({id: 'tr3', journal: j, kind: 'gasto', date: '2030-05-02', country: 'MA', city: 'Gasolinera', cat: 'combustible', amount: 50, cur: 'EUR', rate: 1, eur: 50, lat: 34.5, lon: -5.5});
      await save(); (await import('./js/events.js')).render();
    });
    await page.waitForTimeout(300);
    const main = await page.textContent('main');
    assert.match(main, /Ruta recorrida/); assert.match(main, /ubicaciones/);
    assert.match(main, /Dato dudoso: .*sin trazar por carretera/, 'avisa de que los km son estimados');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=jGpx]')]);
    const gpx = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
    assert.match(gpx, /Playa Dos/); assert.match(gpx, /Combustible · Gasolinera/); assert.ok((gpx.match(/<trkseg>/g) || []).length >= 2, 'un segmento por tramo');
    await page.click('[data-act=jTrackMap]'); await page.waitForTimeout(1200);
    assert.equal(new URL(page.url()).hash, '#mapa');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.leaflet-control-layers-overlays label')].some(l => /Ruta recorrida/.test(l.textContent) && l.querySelector('input').checked)), 'capa encendida');
    assert.deepEqual(errors, []);
  });

  await ok('Hoy: gasto en dos toques, día sin duplicar y lista del día', async () => {
    await go('hoy');
    const n = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    const before = await n();
    await page.fill('#q_amt', '42'); await page.fill('#q_n', 'pan'); await page.click('.chip[value=vida]'); await page.waitForTimeout(400);
    assert.equal(await n(), before + 1);
    await page.fill('#q_amt', '7'); await page.press('#q_amt', 'Enter'); await page.waitForTimeout(300);
    assert.equal(await n(), before + 1, 'Intro no apunta en una partida al azar');
    assert.match(await page.textContent('.hoy-list'), /pan/);
    for (const name of ['Camping Uno', 'Camping Dos']) {
      await page.fill('#h_odo', '300000'); await page.fill('#h_name', name); await page.click('#hf button.pri'); await page.waitForTimeout(300);
    }
    const days = await page.evaluate(async () => { const m = await import('./js/model.js'), {today} = await import('./js/util.js'); return m.S.days.filter(d => d.journal === m.journal().id && d.date === today()); });
    assert.equal(days.length, 1); assert.equal(days[0].place.name, 'Camping Dos');
    assert.equal(await page.textContent('#hf button.pri'), 'Actualizar día');
    const main = await page.textContent('main');
    assert.match(main, /Medias del viaje/); assert.match(main, /día a día por día/); assert.match(main, /Previsto\/día/);
    await go('diario');
    assert.match(await page.textContent('main'), /Día a día \(\d+\)/);
    await go('gastos');
    assert.match(await page.textContent('main'), /Real\/día/);
  });

  await ok('Hoy: repostaje con litros, cuentakilómetros y 📍 a la vista (también en iPhone)', async () => {
    await go('hoy');
    await page.context().grantPermissions(['geolocation']).catch(() => {}); // WebKit no siempre lo admite: se simula abajo
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 31.6295, longitude: -7.9811}}); });
    const fuel = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.filter(e => e.cat === 'combustible'));
    const before = (await fuel()).length;
    assert.ok(await page.isVisible('#q_loc'), '📍 a la vista sin desplegar «Más»');
    assert.equal(await page.isVisible('#q_l'), false, 'los litros solo salen con Combustible');
    await page.fill('#q_amt', '120'); await page.check('#q_loc');
    await page.click('.chip[data-fuel]'); await page.waitForTimeout(200);
    assert.equal((await fuel()).length, before, 'tocar Combustible abre el repostaje, no apunta aún');
    assert.ok(await page.isVisible('#q_l')); assert.equal(await page.getAttribute('.chip[data-fuel]', 'aria-expanded'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'q_l', 'el cursor va a los litros');
    await page.fill('#q_l', '80.5'); await page.fill('#q_odo', '301000');
    assert.equal(await page.inputValue('#q_full'), '0', '«lleno» solo si lo marcas'); await page.selectOption('#q_full', '1');
    await page.click('#q_fuel button.pri'); await page.waitForTimeout(400);
    const e = (await fuel()).at(-1);
    assert.equal((await fuel()).length, before + 1);
    assert.deepEqual([e.amount, e.liters, e.odo, e.full, e.lat, e.lon], [120, 80.5, 301000, true, 31.6295, -7.9811]);
    assert.equal(await page.isVisible('#q_l'), false, 'tras apuntar se vuelve a cerrar');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
  });

  await ok('En ruta avanza sola con el cuentakilómetros de Hoy y se puede elegir el tramo a mano', async () => {
    // primer tramo por carretera (el escenario puede empezar en ferri)
    const j = await page.evaluate(async () => {
      const m = await import('./js/model.js'), {compute} = await import('./js/calc.js');
      return compute(m.scn()).legs.findIndex((r, k, L) => r.l.terrain !== 'ferry' && r.km > 10 && k < L.length - 1);
    });
    await go('enruta');
    for (const v of [String(j + 1), String(j)]) { await page.selectOption('#tr_i', v); await page.waitForTimeout(300); }
    const {base, delta, want} = await page.evaluate(async j => {
      const m = await import('./js/model.js'), {compute} = await import('./js/calc.js'), t = await import('./js/trip.js');
      const legs = compute(m.scn()).legs, base = m.S.trip[m.scn().id].odo, delta = legs[j].km + 5;
      return {base, delta, want: t.position(legs, {i: j, odo: base}, {odo: base + delta}).i};
    }, j);
    assert.ok(base > 0 && want > j, 'el tramo elegido guarda el cuentakilómetros de ese momento');
    await go('hoy');
    await page.fill('#h_odo', String(base + delta)); await page.click('#hf button.pri'); await page.waitForTimeout(300);
    await go('enruta');
    assert.equal(await page.inputValue('#tr_i'), String(want));
    assert.match(await page.textContent('main'), /Avanza sola con el cuentakilómetros/);
    await page.selectOption('#tr_i', String(j)); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#tr_i'), String(j), 'a mano manda, por si te desvías');
    assert.deepEqual(errors, []);
  });

  await ok('precio por gasolinera (D-11): la más barata cerca de cada repostaje en España, Francia e Italia y su capa del Mapa', async () => {
    const prev = await page.evaluate(async () => {
      const {compute} = await import('./js/calc.js'), {newScenario, save, S} = await import('./js/model.js'), store = await import('./js/store.js');
      const prev = S.active, fuel = S.settings.initialFuel, sc = newScenario(null); // Almería → Barcelona con el depósito vacío: reposta en España
      sc.name = 'Gasolineras'; sc.legs = [{a: 'ALM', b: 'BCN', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; sc.days = {ES: 3};
      S.scenarios.push(sc); S.active = sc.id; S.settings.initialFuel = 0; await save();
      const s = compute(sc).refuels.filter(x => x.country === 'ES').map(x => [x.place.lat + 0.01, x.place.lon, 1.234, 1.345, 'Gasolinera de prueba', '2026-12-18']);
      await store.set('prices:ES', {date: '2026-12-18', src: 'miteco_eess', s});
      return {prev, fuel, id: sc.id, n: s.length};
    });
    try {
      assert.ok(prev.n > 0, 'reposta en España');
      await go('combustible'); await page.waitForTimeout(300);
      assert.match(await page.textContent('main'), /Más barata a 1(,1)? km: Gasolinera de prueba, 1,234/);
      await go('mapa'); await page.waitForSelector('.leaflet-control-layers', {timeout: 15000});
      assert.match(await page.textContent('.leaflet-control-layers'), /Precio por gasolinera/);
    } finally {
      await page.evaluate(async ({prev, fuel, id}) => {
        const {S, save} = await import('./js/model.js');
        S.scenarios = S.scenarios.filter(x => x.id !== id); S.active = prev; S.settings.initialFuel = fuel; await save();
      }, prev);
    }
  });

  await ok('textos largos plegados y sin desbordar a lo ancho', async () => {
    await go('combustible');
    assert.ok(await page.locator('details.more').count() > 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  });

  await ok('recambios y talleres: fichas del país con fuente, corregir y añadir uno propio', async () => {
    await go('mantenimiento');
    // la actualización que lanzó otra prueba al volver la red repinta al acabar y borraría lo que se está escribiendo
    await page.evaluate(async () => (await import('./js/online.js')).updateDone());
    assert.ok(await page.isVisible('#talleres'));
    await page.selectOption('select[data-ch=wsCountry]', 'TN'); await page.waitForTimeout(250);
    assert.match(await page.textContent('main'), /Ital Car SA/);
    assert.match(await page.textContent('main'), /Tu marca: Iveco[^]*00800 48326 000/, 'el Xeito es Iveco: su asistencia 24 h');
    assert.ok(await page.locator('#talleres ~ .card a[href="https://dealerlocator.iveco.com"]').count() > 0);
    assert.ok(await page.locator('#talleres ~ .scroll a[href^="https://"]').count() > 0);
    await page.click('[data-act=wsNew]'); await page.fill('#wsf [data-k=name]', 'Taller Mohamed'); await page.fill('#wsf [data-k=phone]', '+216 1');
    await page.click('[data-act=wsAdd]'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Taller Mohamed/);
    await page.click('[data-act=wsEdit][data-id=W_TN_SFX]'); await page.fill('#wsf [data-k=phone]', '+216 74 000 000');
    await page.click('[data-act=wsSave]'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /\+216 74 000 000/);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    assert.ok(wide, 'la tabla no se sale a lo ancho');
  });

  await ok('sitios útiles de OpenStreetMap: descarga por la ruta, filtros, mapa y En ruta', async () => {
    // imitación de Overpass: un camping (con agua y altura máxima de 3 m en el primero) y un cajero en el centro de cada rectángulo pedido
    let calls = 0, id = 0, failAfter = Infinity;
    const overpass = /\/api\/interpreter$/; // todos los servidores de OVERPASS (js/online.js)
    await page.route(overpass, async r => {
      calls++;
      if (calls > failAfter) return r.fulfill({status: 504, body: 'ocupado'});
      const q = decodeURIComponent(r.request().postData().slice(5)), boxes = new Set(q.match(/\([-\d.]+,[-\d.]+,[-\d.]+,[-\d.]+\)/g));
      const elements = [...boxes].flatMap(b => { const [s, w, n, e] = b.slice(1, -1).split(',').map(Number), lat = (s + n) / 2, lon = (w + e) / 2;
        return [{type: 'node', id: ++id, lat, lon, tags: {tourism: 'camp_site', name: 'Camping ' + id, drinking_water: 'yes', ...(id === 1 ? {maxheight: '3'} : {}),
          ...(id % 4 === 1 ? {operator: 'Parque Nacional de Prueba', reservation: 'required', website: 'https://example.org/reservas'} : {})}},
          {type: 'node', id: ++id, lat, lon: lon + 0.01, tags: {amenity: 'atm'}}]; });
      await r.fulfill({contentType: 'application/json', body: JSON.stringify({elements})});
    });
    // al abrir con conexión se descargan solos; el servidor falla en la segunda parte: lo descargado se queda y se puede seguir
    failAfter = 1;
    await go('mapa');
    // lo que hace la actualización al abrir con conexión (updateAll), sin depender de cuándo acabe la que empezó otra prueba al volver la red
    await page.evaluate(async () => { const [{updateOsmSites}, {scn}, {render}] = await Promise.all(['osmnet', 'model', 'events'].map(m => import(`./js/${m}.js`))); updateOsmSites(scn()).then(render); });
    assert.match(await page.textContent('main'), /Sitios útiles en la ruta/);
    await page.waitForSelector('[data-act=sitesGet]:has-text("Seguir descargando")', {timeout: 60000});
    assert.match(await page.textContent('main'), /Descarga a medias: 1 de \d+ partes \(OpenStreetMap: /);
    const partial = await page.locator('main details ul.stops li').count();
    assert.ok(partial > 0, 'lo de la primera parte ya se ve');
    failAfter = Infinity;
    await page.click('[data-act=sitesGet]');
    await page.waitForSelector('[data-act=sitesGet]:has-text("Actualizar sitios")', {timeout: 10000});
    assert.match(await page.textContent('main'), /sitios de OpenStreetMap \(ODbL\) a menos de 20 km/);
    const camps = await page.locator('main details ul.stops li').count();
    assert.ok(camps > partial, 'sigue desde donde se quedó');
    assert.doesNotMatch(await page.textContent('main'), /Descarga a medias/);
    assert.ok(camps > 0, 'lista por tramo');
    assert.match(await page.textContent('main'), /No cabe: altura máxima 3 m/);
    // cajeros: no salen hasta elegirlos
    assert.doesNotMatch(await page.textContent('main details'), /Cajero/);
    await page.click('[data-act=siteCat][data-k=dinero]'); await page.waitForTimeout(300);
    assert.equal(await page.getAttribute('[data-act=siteCat][data-k=dinero]', 'aria-pressed'), 'true');
    assert.ok(await page.locator('main details ul.stops li').count() > camps);
    await page.click('[data-act=siteCat][data-k=dinero]'); await page.waitForTimeout(300);
    // un camping con agua sale también al buscar solo agua
    await page.click('[data-act=siteCat][data-k=pernocta]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('main details ul.stops li').count(), camps);
    await page.click('[data-act=siteCat][data-k=pernocta]'); await page.waitForTimeout(300);
    // campings públicos: 🏛 con su gestor, reserva y web; «Solo públicos o gratis» deja solo esos para dormir
    const main0 = await page.textContent('main');
    assert.match(main0, /🏛 público \(Parque Nacional de Prueba\) · .*reserva obligatoria/);
    assert.ok(await page.locator('main details ul.stops li a[href="https://example.org/reservas"]', {hasText: 'Reservar o ver normas'}).count() > 0);
    await page.selectOption('#sitePub', '1');
    await page.waitForFunction(n => document.querySelectorAll('main details ul.stops li').length < n, camps, {timeout: 5000}).catch(() => {});
    const pubs = await page.locator('main details ul.stops li').count();
    assert.ok(pubs > 0 && pubs < camps, 'solo los públicos');
    assert.equal(await page.locator('main details ul.stops li', {hasText: '🏛 público'}).count(), pubs);
    // en EE. UU., un camping público sin web enlaza a la búsqueda de Recreation.gov; fuera, nada
    const links = await page.evaluate(async () => { const u = await import('./js/sitesui.js'), s = {id: 'OSM_node_9', cat: 'pernocta', pub: 1, name: 'Goblin Valley'};
      return [u.siteLinks({...s, lat: 38.5, lon: -110.5}), u.siteLinks({...s, lat: 40.4, lon: -3.7})]; });
    assert.match(links[0][0].url, /^https:\/\/www\.recreation\.gov\/search\?q=Goblin%20Valley$/); assert.deepEqual(links[1], []);
    await page.selectOption('#sitePub', '');
    await page.waitForFunction(n => document.querySelectorAll('main details ul.stops li').length === n, camps, {timeout: 5000}).catch(() => {});
    assert.equal(await page.locator('main details ul.stops li').count(), camps);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    // marcar un sitio como cerrado: deja de salir y se puede deshacer
    await page.locator('main details ul.stops li [data-act=siteClosed]').first().dispatchEvent('click'); await page.waitForTimeout(300);
    assert.equal(await page.locator('main details ul.stops li').count(), camps - 1);
    await page.click('[data-act=siteUnmark]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('main details ul.stops li').count(), camps);
    // ⚑ avisar a OpenStreetMap (D-13): la nota lleva el punto del sitio y el motivo, y queda con su enlace
    let posted = null;
    await page.route('https://api.openstreetmap.org/**', r => { posted = r.request().postData(); r.fulfill({status: 200, contentType: 'application/json', body: '{"properties":{"id":4242}}'}); });
    await page.locator('main details ul.stops li [data-act=siteNote]').first().dispatchEvent('click'); await page.waitForTimeout(200);
    await page.click('#helpPanel [data-nk=nowater]'); await page.fill('#osmn_text', 'grifo seco');
    await page.click('#helpPanel [data-nsend]'); await page.waitForTimeout(500);
    assert.match(posted, /^lat=[-\d.]+&lon=[-\d.]+&text=No\+water\+available/);
    assert.match(posted, /grifo\+seco/);
    assert.ok(await page.locator('main a[href="https://www.openstreetmap.org/note/4242"]').count() > 0, 'enlace a la nota enviada');
    await page.unroute('https://api.openstreetmap.org/**');
    await page.evaluate(async () => { const m = await import('./js/model.js'); delete m.S.osmNotes; m.save(); });
    // etapas por días con dónde dormir entre los sitios descargados
    await go('ruta');
    assert.match(await page.textContent('main'), /Etapas por días/);
    await page.fill('#stk', '200'); await page.dispatchEvent('#stk', 'change'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Dormir: ⛺ Camping/);
    assert.match(await page.textContent('main'), /☀ \d\d:\d\d–\d\d:\d\d/);
    await go('enruta');
    assert.match(await page.textContent('main'), /Sitios por delante/);
    assert.ok(await page.locator('main ul.stops li a[href^="geo:"]').count() > 0, 'sitios por delante con enlace a la app de mapas');
    // ★ el primero por delante: si está a menos de 150 km, sale arriba en el aviso de Mis sitios
    const first = page.locator('main ul.stops li').first(), [, firstName, firstKm] = /^\S+ (.+?) · (?:a ([\d.]+) km|aquí)/.exec((await first.textContent()).trim());
    await first.locator('[data-act=siteFav]').click(); await page.waitForTimeout(300);
    if ((firstKm ? +firstKm.replace('.', '') : 0) <= 150) assert.match(await page.textContent('#favAhead'), new RegExp(firstName));
    await page.locator('main ul.stops li [data-act=siteFav]').first().click(); await page.waitForTimeout(300);
    assert.equal(await page.locator('#favAhead').count(), 0, 'sin míos, sin aviso');
    // el agua de Combustible cuenta los campings con agua junto a la ruta
    await go('combustible');
    const fuelTxt = await page.textContent('main');
    assert.match(fuelTxt, /Agua: tramo [^→]+→ Camping \d+ \(/);
    assert.match(fuelTxt, /Cuenta \d+ fuentes, puntos de agua y campings con agua a menos de 5 km/);
    await page.unroute(overpass);
  });

  await ok('compartir el plan desde el Panel con la hoja de compartir del móvil', async () => {
    await go('panel');
    await page.evaluate(() => { navigator.share = async d => { window.__shared = d; }; });
    await page.click('[data-act=sharePlan]'); await page.waitForTimeout(300);
    const d = await page.evaluate(() => window.__shared);
    assert.match(d.text, /^🧭 /);
    assert.match(d.text, /Paradas:\n1\. /);
    assert.match(d.text, /Presupuesto probable: /);
    assert.match(d.text, /Plan hecho con Xeito Overland: http/);
  });

  await ok('cuaderno de ruta: se abre desde el Panel, guarda las notas, dibuja el mapa y al imprimir despliega las fuentes', async () => {
    await go('panel');
    await page.click('main a[href="#cuaderno"]'); await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => location.hash), '#cuaderno');
    assert.equal(await page.$eval('#secs a.on', a => a.getAttribute('href')), '#panel', 'en la sección Ruta, que vuelve al Panel');
    assert.equal(await page.locator('#tabs a.on').count(), 0, 'sin pestaña propia');
    const txt = await page.textContent('main');
    for (const h of ['El viaje', 'Etapas por días', 'Países y seguridad', 'Fronteras', 'Dónde se va el dinero', 'Papeles']) assert.ok(txt.includes(h), h);
    assert.ok(await page.locator('#map path').count() > 0, 'mapa de la ruta dibujado');
    await page.fill('#cdnNotes', 'Llamar al camping'); await page.dispatchEvent('#cdnNotes', 'change'); await page.waitForTimeout(300);
    await go('panel'); await go('cuaderno');
    assert.equal(await page.inputValue('#cdnNotes'), 'Llamar al camping', 'las notas se guardan con el escenario');
    // notas escritas sin salir del cuadro y un bloque plegado por el usuario: las dos cosas salen en el papel
    await page.fill('#cdnNotes', 'Llamar al camping y al ferri');
    await keepOpen(false); // las pruebas despliegan solas lo plegado: aquí no
    await page.click('main .fold-h:has([data-hq="cuaderno.fronteras"]) > .fold-b'); await page.waitForTimeout(200);
    const folded = await page.locator('main .fold-off').count();
    await page.evaluate(() => { window.print = () => { window.__printed = {open: [...document.querySelectorAll('#main details')].every(d => d.open), notes: document.querySelector('.cdn-notes-print').textContent}; }; });
    await page.click('[data-act=cdnPrint]');
    assert.deepEqual(await page.evaluate(() => window.__printed), {open: true, notes: 'Llamar al camping y al ferri'}, 'todo desplegado y las notas al día antes de imprimir');
    await page.emulateMedia({media: 'print'});
    const shown = await page.evaluate(() => ({tools: !!document.querySelector('.cdn-tools').offsetParent, notes: !!document.querySelector('.cdn-notes-print').offsetParent, area: !!document.querySelector('#cdnNotes').offsetParent,
      hidden: [...document.querySelectorAll('main .fold-off:not(.cdn-notes)')].filter(e => !e.offsetParent).length, kpi: getComputedStyle(document.querySelector('.cdn .kpi b')).color}));
    await page.emulateMedia({media: 'screen'});
    assert.ok(folded > 0, 'el bloque se plegó');
    assert.deepEqual(shown, {tools: false, notes: true, area: false, hidden: 0, kpi: 'rgb(0, 0, 0)'}, 'en papel: sin botones, notas como texto, lo plegado a la vista y cifras en negro');
    await page.click('main .fold-h:has([data-hq="cuaderno.fronteras"]) > .fold-b'); await page.waitForTimeout(200);
    await keepOpen(true);
    await go('panel'); await go('cuaderno');
    assert.equal(await page.inputValue('#cdnNotes'), 'Llamar al camping y al ferri', 'guardadas al imprimir');
    await page.fill('#cdnNotes', ''); await page.dispatchEvent('#cdnNotes', 'change'); await page.waitForTimeout(200);
    assert.deepEqual(errors, []);
  });

  await ok('diario con fotos y libro del viaje (Pro): fotos del día en Hoy, solo el administrador abre el libro, imprime y descarga un HTML con las fotos dentro', async () => {
    await go('diario');
    assert.equal(await page.locator('main a[href="#libro"]').count(), 0, 'usuario normal con Pro apagada: sin libro');
    await go('libro');
    assert.match(await page.textContent('main'), /es de Xeito Pro/);
    // administrador con una clave de prueba (la pública de la app se cambia solo en esta página)
    await page.evaluate(async () => {
      const a = await import('./js/apoyo.js'), pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
      const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
      window.__pub = {...a.PUBLIC_KEY}; Object.assign(a.PUBLIC_KEY, {x: priv.x, y: priv.y});
      if ((await a.useCode(JSON.stringify(priv))).kind !== 'author') throw new Error('sin modo administrador');
    });
    const shot = async (color, w, h) => Buffer.from(await page.evaluate(async ([color, w, h]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h);
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()); let s = ''; u.forEach(b => { s += String.fromCharCode(b); }); return btoa(s);
    }, [color, w, h]), 'base64');
    await go('hoy');
    await page.fill('#h_name', 'Camping Libro'); await page.click('#hf button.pri'); await page.waitForTimeout(300);
    await page.fill('#h_n', 'Primer día\nCena en el puerto'); // sin guardar: al añadir las fotos no se pierde
    await page.setInputFiles('#h_photo', [{name: 'a.png', mimeType: 'image/png', buffer: await shot('#c4621d', 2000, 1500)}, {name: 'b.png', mimeType: 'image/png', buffer: await shot('#0e7c86', 800, 600)}]);
    await page.waitForFunction(() => document.querySelectorAll('#hf img[data-ph]').length === 2 && [...document.querySelectorAll('#hf img[data-ph]')].every(i => i.complete && i.naturalWidth > 0), null, {timeout: 8000});
    assert.match(await page.textContent('main'), /Fotos del día \(2 de 6\)/);
    assert.equal(await page.$eval('#hf img[data-ph]', i => i.naturalWidth), 1280, 'reducida como las de los tickets');
    await page.waitForFunction(() => /MB/.test(document.querySelector('#h_space')?.textContent || ''), null, {timeout: 5000});
    assert.equal(await page.inputValue('#h_n'), 'Primer día\nCena en el puerto', 'texto largo de varias líneas, guardado al añadir las fotos');
    await page.click('[data-act=dayPhotoSee]'); await page.waitForSelector('.photo-view img');
    await page.click('.photo-view');
    // el libro, desde Diario
    await go('diario');
    await page.click('main a[href="#libro"]'); await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => location.hash), '#libro');
    assert.equal(await page.$eval('#secs a.on', a => a.getAttribute('href')), '#diario', 'en la sección Viaje, que vuelve a Diario');
    assert.equal(await page.locator('#tabs a.on').count(), 0, 'sin pestaña propia');
    await page.waitForFunction(() => document.querySelectorAll('.lb-ph img').length === 2 && [...document.querySelectorAll('.lb-ph img')].every(i => i.complete && i.naturalWidth > 0), null, {timeout: 8000});
    assert.ok(await page.locator('#lbMap svg path').count() > 0, 'mapa del recorrido');
    const txt = await page.textContent('main');
    for (const x of ['El viaje', 'Recorrido', 'Día a día', 'Camping Libro', 'Cena en el puerto']) assert.ok(txt.includes(x), x);
    await page.evaluate(() => { window.print = () => { window.__printed = true; }; });
    await page.click('[data-act=lbPrint]');
    assert.equal(await page.evaluate(() => window.__printed), true);
    await page.emulateMedia({media: 'print'});
    const tools = await page.evaluate(() => !!document.querySelector('.lb-tools').offsetParent);
    await page.emulateMedia({media: 'screen'});
    assert.equal(tools, false, 'en papel, sin botones');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=lbFile]')]);
    assert.match(dl.suggestedFilename(), /^diario_.+\.html$/);
    const file = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
    assert.equal((file.match(/<img src="data:image\/jpeg;base64,/g) || []).length, 2, 'las dos fotos dentro');
    assert.match(file, /Content-Security-Policy/);
    assert.doesNotMatch(file, /<script|data-ph=/);
    // el archivo se abre solo, sin la app ni conexión
    const ctx = await page.context().browser().newContext(), other = await ctx.newPage();
    await other.setContent(file);
    assert.deepEqual(await other.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().then(() => i.naturalWidth > 0, () => false); }))), [true, true], 'las fotos se ven');
    await ctx.close();
    // vista de usuario gratis: sin libro
    await page.evaluate(async () => (await import('./js/apoyo.js')).setAdminView('gratis'));
    await go('diario');
    assert.equal(await page.locator('main a[href="#libro"]').count(), 0);
    await page.evaluate(async () => (await import('./js/apoyo.js')).setAdminView(''));
    // quitar las fotos y el día de la prueba
    await go('hoy');
    for (let i = 0; i < 2; i++) { page.once('dialog', d => d.accept()); await page.click('[data-act=dayPhotoDel]'); await page.waitForTimeout(300); }
    assert.equal(await page.locator('#hf img[data-ph]').count(), 0);
    await page.evaluate(async () => {
      const a = await import('./js/apoyo.js'), m = await import('./js/model.js');
      a.leaveAdmin(); Object.assign(a.PUBLIC_KEY, window.__pub);
      m.S.days = m.S.days.filter(d => d.place?.name !== 'Camping Libro'); m.save();
    });
    assert.deepEqual(errors, []);
  });

  await ok('fichas de las rutas base: al cargar una en Ruta sale su ficha (texto, vías, mejor mes, qué ver y fuentes), también en el Cuaderno', async () => {
    await go('ruta');
    await page.selectOption('#preset', 'R_TN'); await page.waitForTimeout(500);
    const sheet = page.locator('main .sheet');
    assert.match(await sheet.textContent(), /Sobre la ruta: Túnez desde Génova/);
    assert.match(await sheet.textContent(), /Pista de tierra \d+ %/);
    assert.match(await sheet.textContent(), /Mejor mes para salir: /);
    assert.match(await sheet.locator('a[href*="es.wikivoyage.org/w/index.php?search="]').first().getAttribute('href'), /search=/);
    assert.equal(await sheet.locator('a[href="https://en.wikivoyage.org/wiki/Tunisia"]').count(), 1, 'fuente');
    await go('cuaderno');
    assert.match(await page.textContent('main .sheet'), /Sobre la ruta: Túnez desde Génova/);
    await go('ruta'); await page.selectOption('#preset', 'R_MA'); await page.waitForTimeout(400); // deja la ruta de siempre
    assert.deepEqual(errors, []);
  });

  await ok('gastos repartidos: personas, quién pagó en Hoy y quién debe a quién en Gastos', async () => {
    await go('gastos');
    await page.fill('#splitPeople', 'Manu, Ana'); await page.dispatchEvent('#splitPeople', 'change'); await page.waitForTimeout(300);
    await go('hoy');
    await page.fill('#q_amt', '40'); await page.selectOption('#q_cur', 'EUR'); await page.selectOption('#q_by', 'Ana');
    await page.locator('#qf .chips button.chip:not([data-fuel])').first().click(); await page.waitForTimeout(400);
    await go('gastos');
    const main = await page.textContent('main');
    assert.match(main, /Manu paga 20,00 € a Ana/);
    assert.match(main, /pagó Ana/);
    if (/sin quién pagó/.test(main)) { await page.click('form[data-sub=splitAssign] button'); await page.waitForTimeout(300); }
    assert.doesNotMatch(await page.textContent('main'), /sin quién pagó/);
    // D-12: peso por persona, transferencia hecha y quitarla
    const pay = async () => (await page.textContent('main')).match(/(Manu|Ana) paga ([\d.,]+) €/)?.slice(1).join(' ');
    const before = await pay();
    await page.fill('input[data-ch=splitW][data-p=Ana]', '3'); await page.dispatchEvent('input[data-ch=splitW][data-p=Ana]', 'change'); await page.waitForTimeout(300);
    assert.notEqual(await pay(), before, 'con peso 3 cambian las cuentas');
    await page.click('[data-act=splitDone]'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Estáis en paz/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    await page.locator('main details:has-text("Transferencias hechas") summary').click();
    await page.click('[data-act=splitUndo]'); await page.waitForTimeout(300);
    assert.ok(await pay());
    await page.evaluate(async () => { const m = await import('./js/model.js'); delete m.journal().weights; delete m.journal().settled; m.save(); });
    await page.fill('#splitPeople', ''); await page.dispatchEvent('#splitPeople', 'change'); await page.waitForTimeout(300);
  });

  await ok('lista de equipaje en Papeles: sugerencias, marcar, añadir y quitar', async () => {
    await go('papeles');
    assert.match(await page.textContent('main'), /Equipaje/);
    assert.match(await page.textContent('main'), /Equipo obligatorio según la Comisión Europea/, 'equipo obligatorio de la ruta con su fuente (D-16)');
    const grp = page.locator('main details.task:has-text("Ropa")');
    await grp.locator('summary').click();
    await grp.locator('input[type=checkbox]').first().check(); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /1 de \d+ preparados/);
    await page.locator('main details.task:has-text("Ropa") input[name=name]').fill('Bañador');
    await page.locator('main details.task:has-text("Ropa") form button').click(); await page.waitForTimeout(300);
    assert.match(await page.textContent('main details.task:has-text("Ropa")'), /Bañador/);
    page.once('dialog', d => d.accept()); await page.locator('main details.task:has-text("Ropa") [data-act=packDel]').last().click(); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /Bañador/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
  });

  await ok('importar el CSV de iOverlander: solo en el móvil, con los sitios de la ruta', async () => {
    await go('mapa');
    const A = await page.evaluate(async () => { const m = await import('./js/model.js'), c = await import('./js/calc.js'); return c.compute(m.scn()).legs.find(r => r.l.terrain !== 'ferry').A; });
    const csv = `Location,Name,Category,Description,Latitude,Longitude,Date verified,Open,Big Rig Friendly\nX,Playa IO,Wild Camping,Llano y tranquilo,${A.lat + 0.01},${A.lon},2024-05-01,Yes,No\nX,Cerrado IO,Wild Camping,,${A.lat},${A.lon + 0.01},2024-05-01,No,`;
    await page.setInputFiles('#ioIn', {name: 'pais.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)});
    await page.waitForTimeout(400);
    assert.match(await page.textContent('#toast'), /1 sitios de iOverlander importados \(1 nuevos\)\. 1 cerrados/);
    const main = await page.textContent('main');
    assert.match(main, /1 sitios de iOverlander importados \(pais\.csv\)/);
    assert.match(main, /Playa IO/);
    assert.match(main, /iOverlander: Wild Camping/);
    assert.match(main, /No cabe: no apto para vehículos grandes según iOverlander/);
    assert.doesNotMatch(main, /Cerrado IO/);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.ioSites.items.length), 1, 'guardado en el estado del móvil');
    page.once('dialog', d => d.accept());
    await go('mapa');
    await page.$eval('#ioverlander', d => { d.open = true; }); await page.click('[data-act=ioDel]'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /Playa IO/);
  });

  await ok('mis sitios: ☆ guarda un sitio con nota y sigue aunque se quiten los importados', async () => {
    await go('mapa');
    const A = await page.evaluate(async () => { const m = await import('./js/model.js'), c = await import('./js/calc.js'); return c.compute(m.scn()).legs.find(r => r.l.terrain !== 'ferry').A; });
    await page.setInputFiles('#ioIn', {name: 'fav.csv', mimeType: 'text/csv', buffer: Buffer.from(`Name,Category,Latitude,Longitude\nFuente Fav,Water,${A.lat},${A.lon + 0.005}`)});
    await page.waitForTimeout(400);
    await page.locator('main li:has-text("Fuente Fav") [data-act=siteFav]').first().dispatchEvent('click'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#missitios summary'), /Mis sitios \(1\)/);
    await page.click('#missitios summary');
    await page.fill('#missitios [data-ch=siteFavNote]', 'grifo detrás'); await page.dispatchEvent('#missitios [data-ch=siteFavNote]', 'change'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /★ grifo detrás/);
    page.once('dialog', d => d.accept());
    await page.$eval('#ioverlander', d => { d.open = true; }); await page.click('[data-act=ioDel]'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Fuente Fav/, 'sigue en la lista aunque ya no esté importado');
    await page.$eval('#missitios', d => { d.open = true; }); // sigue abierta tras repintar
    await page.locator('#missitios [data-act=siteFav]').first().click(); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /Fuente Fav/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
  });

  await ok('tiempo en las próximas paradas y franja de viento y tormentas con Open-Meteo, guardados sin conexión', async () => {
    const hours = {time: ['2027-01-10T10:00', '2027-01-10T11:00'], wind_speed_10m: [30, 50], wind_gusts_10m: [45, 85], wind_direction_10m: [270, 270], weather_code: [1, 95], cape: [0, 0]};
    const wind = {current: {time: '2027-01-10T10:00', wind_speed_10m: 30, wind_gusts_10m: 45, wind_direction_10m: 270, weather_code: 1}, hourly: hours};
    const daily = {daily: {time: ['2027-01-10', '2027-01-11'], temperature_2m_max: [18, 21], temperature_2m_min: [5, 6], precipitation_sum: [0, 3], wind_speed_10m_max: [10, 50], wind_gusts_10m_max: [20, 75], weather_code: [0, 61]}};
    const reply = (r, one) => { const n = new URL(r.request().url()).searchParams.get('latitude').split(',').length; return r.fulfill({contentType: 'application/json', body: JSON.stringify(n > 1 ? Array(n).fill(one) : one)}); };
    await page.route('https://api.open-meteo.com/**', r => reply(r, r.request().url().includes('current=') ? wind : daily));
    await page.route('https://air-quality-api.open-meteo.com/**', r => reply(r, {hourly: {time: ['2027-01-10T10:00', '2027-01-10T11:00'], dust: [20, 650]}}));
    await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({latitude: 35.78, longitude: -5.81});
    await go('enruta');
    await page.click('[data-act=windGet]'); await page.waitForTimeout(500);
    const strip = await page.textContent('main .warn.bad');
    assert.match(strip, /Ahora:.*rachas de 45 del oeste/, 'viento de ahora con el GPS');
    assert.match(strip, /tormenta de polvo aquí a las 11 h/);
    assert.match(strip, /rachas de 85 km\/h/);
    assert.ok(await page.locator('main a:has-text("Avisos oficiales")').count() > 0);
    await page.click('[data-act=meteoGet]'); await page.waitForTimeout(500);
    assert.match(await page.textContent('main'), /Open-Meteo \(CC BY 4\.0\)/);
    assert.match(await page.textContent('main'), /rachas de 75 km\/h/);
    assert.ok(await page.locator('main table td:has-text("21°")').count() > 0);
    assert.ok(await page.locator('main table td:has-text("🌫 650")').count() > 0, 'polvo del día en la tabla');
    await page.unroute('https://api.open-meteo.com/**'); await page.unroute('https://air-quality-api.open-meteo.com/**');
    await page.context().clearPermissions();
  });

  await ok('EE. UU.: avisos oficiales del NWS e incendios del NIFC bajo el viento, en rojo con un incendio cerca', async () => {
    const one = {current: {time: '2027-07-01T10:00', wind_speed_10m: 10, wind_gusts_10m: 20, wind_direction_10m: 270, weather_code: 0},
      hourly: {time: ['2027-07-01T10:00'], wind_speed_10m: [10], wind_gusts_10m: [20], wind_direction_10m: [270], weather_code: [0], cape: [0]}};
    await page.route('https://api.open-meteo.com/**', r => { const n = new URL(r.request().url()).searchParams.get('latitude').split(',').length; return r.fulfill({contentType: 'application/json', body: JSON.stringify(n > 1 ? Array(n).fill(one) : one)}); });
    await page.route('https://api.weather.gov/**', r => r.fulfill({contentType: 'application/geo+json', body: JSON.stringify({features: [
      {properties: {id: 'rf', event: 'Red Flag Warning', severity: 'Severe', areaDesc: 'Denver Metro'}}, {properties: {id: 'ha', event: 'Heat Advisory', severity: 'Moderate', areaDesc: 'Denver'}}]})}));
    await page.route('https://services3.arcgis.com/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({features: [
      {attributes: {IncidentName: 'Pine Gulch', IncidentSize: 2000, PercentContained: 10}, geometry: {x: -105.05, y: 39.78}}]})}));
    await go('enruta');
    // el GPS guarda la última posición 1 min (maximumAge): se fija aquí para no heredar la de la prueba anterior
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 39.74, longitude: -104.99}}); });
    await page.click('[data-act=windGet]'); await page.waitForTimeout(600);
    const strip = await page.locator('main .warn', {hasText: 'Avisos oficiales e incendios'}).textContent();
    assert.match(strip, /🔴/);
    assert.match(strip, /Pine Gulch: incendio a \d km de la ruta, aquí · 809 ha · contenido al 10 %|Red Flag Warning/);
    assert.match(strip, /2 más/);
    assert.ok(await page.locator('main [data-hq="enruta.avisos"]').count() === 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    await page.unroute('https://api.open-meteo.com/**'); await page.unroute('https://api.weather.gov/**'); await page.unroute('https://services3.arcgis.com/**');
  });

  await ok('Canadá: avisos de Environment Canada en la zona (sin pedir al NWS) y «ninguno» cuando no hay', async () => {
    const one = {current: {time: '2027-07-01T10:00', wind_speed_10m: 10, wind_gusts_10m: 20, wind_direction_10m: 270, weather_code: 0},
      hourly: {time: ['2027-07-01T10:00'], wind_speed_10m: [10], wind_gusts_10m: [20], wind_direction_10m: [270], weather_code: [0], cape: [0]}};
    let nws = 0, eccc = [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[-117, 50], [-114, 50], [-114, 52.5], [-117, 52.5], [-117, 50]]]},
      properties: {alert_name_en: 'heat warning', alert_name_fr: 'avertissement de chaleur', alert_type: 'warning', feature_name_en: 'Banff National Park', status_en: 'in effect', alert_code: 'HW'}}];
    await page.route('https://api.open-meteo.com/**', r => { const n = new URL(r.request().url()).searchParams.get('latitude').split(',').length; return r.fulfill({contentType: 'application/json', body: JSON.stringify(n > 1 ? Array(n).fill(one) : one)}); });
    await page.route('https://api.weather.gov/**', r => { nws++; return r.fulfill({contentType: 'application/geo+json', body: '{"features":[]}'}); });
    await page.route('https://api.weather.gc.ca/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({type: 'FeatureCollection', features: eccc})}));
    await page.route('https://services3.arcgis.com/**', r => r.fulfill({contentType: 'application/json', body: '{"features":[]}'}));
    await go('enruta');
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 51.18, longitude: -115.57}}); });
    await page.click('[data-act=windGet]'); await page.waitForTimeout(600);
    const strip = () => page.locator('main .warn', {hasText: 'Avisos oficiales e incendios'}).textContent();
    assert.match(await strip(), /🔴[^]*heat warning \(aquí\)[^]*Environment Canada/);
    assert.equal(nws, 0, 'en Canadá no se pregunta al NWS');
    eccc = [];
    await page.click('[data-act=windGet]'); await page.waitForTimeout(600);
    assert.match(await strip(), /ninguno en vigor por delante ni incendios a menos de 50 km/);
    await page.unroute('https://api.open-meteo.com/**'); await page.unroute('https://api.weather.gov/**'); await page.unroute('https://api.weather.gc.ca/**'); await page.unroute('https://services3.arcgis.com/**');
  });

  await ok('Europa y África: incendios recientes de EFFIS en ámbar con fecha, sin pedir avisos al NWS ni al NIFC, y «ninguno»', async () => {
    const one = {current: {time: '2027-07-01T10:00', wind_speed_10m: 10, wind_gusts_10m: 20, wind_direction_10m: 270, weather_code: 0},
      hourly: {time: ['2027-07-01T10:00'], wind_speed_10m: [10], wind_gusts_10m: [20], wind_direction_10m: [270], weather_code: [0], cape: [0]}};
    const day = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    let us = 0, fires = [[36.2, -5.4, 320, day, 'ES', 'San Roque, Cádiz']];
    await page.route('https://api.open-meteo.com/**', r => { const n = new URL(r.request().url()).searchParams.get('latitude').split(',').length; return r.fulfill({contentType: 'application/json', body: JSON.stringify(n > 1 ? Array(n).fill(one) : one)}); });
    await page.route(/api\.weather\.(gov|gc\.ca)|services3\.arcgis\.com/, r => { us++; return r.fulfill({contentType: 'application/json', body: '{"features":[]}'}); });
    await page.route('https://huggingface.co/datasets/Laranxo/viajar-avisos/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({at: new Date().toISOString(), days: 7, fires})}));
    await go('enruta');
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 36.18, longitude: -5.42}}); });
    await page.click('[data-act=windGet]'); await page.waitForTimeout(600);
    const strip = () => page.locator('main .warn', {hasText: 'Incendios recientes'}).textContent();
    const txt = await strip();
    assert.match(txt, /🟡 Incendios recientes: 🔥 San Roque, Cádiz: incendio del .+ a \d+ km de la ruta, aquí · 320 ha/);
    assert.match(txt, /EFFIS \(Copernicus\)/);
    assert.doesNotMatch(txt, /NWS|NIFC/, 'solo cita la fuente que se usó');
    assert.equal(us, 0, 'fuera de Norteamérica no se pregunta al NWS, a Environment Canada ni al NIFC');
    assert.ok(await page.locator('main .warn.bad', {hasText: 'Incendios recientes'}).count() === 0, 'un área quemada no sale en rojo');
    fires = [];
    await page.click('[data-act=windGet]'); await page.waitForTimeout(600);
    assert.match(await strip(), /🟢 Incendios recientes: ninguno en los últimos 7 días a menos de 50 km/);
    await page.unroute('https://api.open-meteo.com/**'); await page.unroute(/api\.weather\.(gov|gc\.ca)|services3\.arcgis\.com/); await page.unroute('https://huggingface.co/datasets/Laranxo/viajar-avisos/**');
  });

  await ok('unidades imperiales: Ajustes › Unidades cambia lo que se ve (mi, gal, ft, °F) en pantallas, ayuda y escala del mapa; los campos siguen en métrico', async () => {
    await go('ajustes');
    await page.selectOption('select[data-s=units]', 'imperial'); await page.waitForTimeout(400);
    await go('enruta');
    const main = await page.textContent('main');
    assert.match(main, /\d mi\b/); assert.match(main, /autonomía con \d+ gal/);
    assert.doesNotMatch(main, /\d km\b/, 'ninguna distancia en km');
    await page.click('main [data-hq="enruta.viento"]'); await page.waitForTimeout(300);
    const help = await page.textContent('#helpPanel');
    assert.match(help, /más de 16 mi/); assert.doesNotMatch(help, /\d km\b/, 'la ayuda también');
    await page.keyboard.press('Escape');
    await go('panel');
    assert.match(await page.textContent('main'), /\d+(,\d)? mpg/);
    await go('vehiculo');
    assert.match(await page.textContent('main'), /\d+(,\d)? ft/);
    assert.equal(await page.inputValue('input[data-ch=tanks]'), '300 + 100 + 100', 'los depósitos se escriben en litros');
    await go('mapa'); await page.waitForTimeout(800);
    assert.match(await page.textContent('.leaflet-control-scale'), /mi|ft/);
    await go('ajustes'); await page.selectOption('select[data-s=units]', 'metric'); await page.waitForTimeout(400);
    await go('enruta');
    assert.match(await page.textContent('main'), /\d km\b/);
  });

  await ok('restricciones para tu vehículo: Ruta comprueba tramo a tramo (OSRM + Overpass), avisa del gálibo bajo para el camión, no para un coche, y En ruta lo anuncia', async () => {
    let osrm = 0, ovp = 0;
    await page.route(/router\.project-osrm\.org\/.*annotations=nodes/, r => { osrm++; return r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{legs: [{annotation: {nodes: [1, 2, 3, 4, 5, 6]}}]}]})}); });
    await page.route(/\/api\/interpreter$/, r => { if (!/way\(bn\)/.test(decodeURIComponent(r.request().postData() || ''))) return r.fulfill({contentType: 'application/json', body: '{"elements":[]}'}); ovp++; return r.fulfill({contentType: 'application/json', body: JSON.stringify({elements: [
      {type: 'way', id: 77, nodes: [2, 3], tags: {maxheight: '3.2', name: 'Puente del tren'}, geometry: [{lat: 36.1, lon: -5.4}, {lat: 36.11, lon: -5.41}]},
      {type: 'way', id: 78, nodes: [9, 4], tags: {hgv: 'no'}, geometry: [{lat: 36.1, lon: -5.4}, {lat: 36.11, lon: -5.41}]}]})}); });
    await go('ruta');
    assert.match(await page.textContent('main'), /Se compara con tu vehículo .*3,5 m de alto/);
    await page.click('[data-act=limitsGet]');
    await page.waitForFunction(() => /restricciones para tu vehículo en la ruta/.test(document.querySelector('#toast').textContent), null, {timeout: 15000});
    await page.waitForTimeout(300);
    const main = await page.textContent('main');
    assert.match(main, /↕️ gálibo 3,2 m \(tú 3,5 m\) — Puente del tren, .+ → .+, km \d+ · OSM/);
    assert.doesNotMatch(main, /prohibido a camiones/, 'la vía que solo cruza la ruta no cuenta');
    assert.match(main, /\d+ de \d+ tramos comprobados/);
    assert.ok(osrm > 0 && ovp === osrm, 'una consulta de Overpass por tramo');
    const before = ovp;
    assert.ok(await page.locator('main [data-hq="ruta.restricciones"]').count() === 1);
    await go('enruta');
    assert.match(await page.locator('main .warn.bad', {hasText: 'para tu vehículo'}).textContent(), /A \d+ km, para tu vehículo: ↕️ gálibo 3,2 m/);
    // otro vehículo: se compara sin descargar de nuevo
    await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.vehicle.height = 2; await e.commit(); });
    await go('ruta');
    assert.match(await page.textContent('main'), /Nada en la ruta prohibido o limitado/);
    assert.equal(ovp, before, 'sin consultas nuevas');
    // OSRM no encuentra carretera (pistas del desierto): «sin comprobar», nunca «nada prohibido» (B-05)
    await page.unroute(/router\.project-osrm\.org\/.*annotations=nodes/);
    await page.route(/router\.project-osrm\.org\/.*annotations=nodes/, r => r.fulfill({status: 400, contentType: 'application/json', body: '{"code":"NoRoute","message":"Impossible route between points"}'})); // como el OSRM real
    await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); delete m.S.live.limits; await e.commit(); });
    await page.click('[data-act=limitsGet]');
    await page.waitForFunction(() => /sin comprobar/.test(document.querySelector('#toast').textContent), null, {timeout: 15000});
    await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /\d+ tramos? sin comprobar: OSRM no encuentra carretera/);
    assert.doesNotMatch(await page.textContent('main'), /Nada en la ruta prohibido/);
    await go('panel'); // la siguiente prueba abre Ruta: que no esté ya en ella
    await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.vehicle.height = 3.5; delete m.S.live.limits; await e.commit(); });
    await page.unroute(/router\.project-osrm\.org\/.*annotations=nodes/); await page.unroute(/\/api\/interpreter$/);
  });

  await ok('tipo de camino: en bici, Ruta pide los nodos al OSRM de bici y las vías a Overpass, y enseña km de asfalto, tierra y la dificultad', async () => {
    const bike = /routing\.openstreetmap\.de\/routed-bike\/.*annotations=nodes/;
    let osrm = 0;
    await page.route(bike, r => { osrm++; return r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{legs: [{annotation: {nodes: [1, 2, 3, 4]}}]}]})}); });
    await page.route(/\/api\/interpreter$/, r => r.fulfill({contentType: 'application/json', body: /way\(bn\.n\)/.test(decodeURIComponent(r.request().postData() || '')) ? JSON.stringify({elements: [
      {type: 'node', id: 1, lat: 36, lon: -5.4}, {type: 'node', id: 2, lat: 36.05, lon: -5.4}, {type: 'node', id: 3, lat: 36.1, lon: -5.4}, {type: 'node', id: 4, lat: 36.15, lon: -5.4},
      {type: 'way', id: 10, nodes: [1, 2], tags: {highway: 'secondary', surface: 'asphalt'}},
      {type: 'way', id: 11, nodes: [2, 3, 4], tags: {highway: 'path', sac_scale: 'mountain_hiking'}},
      {type: 'way', id: 12, nodes: [9, 3], tags: {highway: 'track'}}]}) : '{"elements":[]}'}));
    try {
      await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.vehicle.type = 'bici'; delete m.S.live.paths; await e.commit(); });
      await go('ruta');
      assert.equal(await page.locator('main [data-hq="ruta.camino"]').count(), 1);
      assert.doesNotMatch(await page.textContent('main'), /Restricciones para tu vehículo/);
      await page.click('[data-act=limitsGet]');
      await page.waitForFunction(() => /Tipo de camino guardado/.test(document.querySelector('#toast').textContent), null, {timeout: 15000});
      await page.waitForTimeout(300);
      const main = await page.textContent('main');
      assert.match(main, /Toda la ruta: 🛣️ \d+ km de asfalto · 🥾 \d+ km de sendero · dificultad hasta T2 \(escala SAC\)/);
      assert.doesNotMatch(main, /km de tierra/, 'la pista que solo cruza la ruta no cuenta');
      assert.ok(osrm > 0, 'nodos del OSRM de bici');
      await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.vehicle.type = 'pie'; await e.commit(); });
      assert.doesNotMatch(await page.textContent('main'), /Toda la ruta:/, 'lo de la bici no vale a pie: va por otras vías');
    } finally {
      await go('panel');
      await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.vehicle.type = 'camion'; delete m.S.live.paths; await e.commit(); });
      await page.unroute(bike); await page.unroute(/\/api\/interpreter$/);
    }
  });

  await ok('¿puedo dormir aquí?: en EE. UU. junta PAD-US y OpenStreetMap (BLM en verde, con su norma y fuente), sin PAD-US lo dice, y en el Mapa un punto en zona militar sale en rojo en su ficha', async () => {
    let padus = 0, ovp = 0, padusFail = false, military = false;
    await page.route(/services\.arcgis\.com\/.*Manager_Name.*\/query/, r => { padus++; return padusFail ? r.fulfill({status: 500, body: ''}) : r.fulfill({contentType: 'application/json', body: JSON.stringify({features: [{attributes: {Mang_Name: 'BLM', Mang_Type: 'FED', Des_Tp: 'PUB', Unit_Nm: 'Richfield Field Office', Pub_Access: 'OA'}}]})}); });
    await page.route(/\/api\/interpreter$/, r => { if (!/is_in/.test(decodeURIComponent(r.request().postData() || ''))) return r.fulfill({contentType: 'application/json', body: '{"elements":[]}'}); ovp++;
      return r.fulfill({contentType: 'application/json', body: JSON.stringify({elements: military ? [{type: 'area', id: 2400000077, tags: {landuse: 'military', name: 'Campo de maniobras'}}] : []})}); });
    await page.evaluate(() => { window.__geo = navigator.geolocation.getCurrentPosition; navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 38.5, longitude: -110.5}}); });
    await go('enruta');
    assert.ok(await page.locator('main [data-hq="enruta.terreno"]').count() === 1);
    await page.click('[data-act=landHere]');
    await page.waitForFunction(() => /Tierras públicas BLM/.test(document.querySelector('main').textContent), null, {timeout: 15000});
    let warn = page.locator('main .warn.info', {hasText: 'Tierras públicas BLM'});
    assert.match(await warn.textContent(), /🟢 Tierras públicas BLM\. .*14 días cada 28.*\(BLM, Camping on Public Lands\)/);
    assert.ok(await warn.locator('a[href*="blm.gov"]').count() === 1, 'norma con su fuente');
    let main = await page.textContent('main');
    assert.match(main, /Richfield Field Office \(BLM\)/);
    assert.match(main, /38\.5, -110\.5 · .*OpenStreetMap \(ODbL\).*USGS PAD-US 3\.0/);
    assert.equal(padus, 1); assert.equal(ovp, 1);
    // PAD-US no responde: queda OpenStreetMap, sin espacio protegido, y lo dice
    padusFail = true;
    await page.click('[data-act=landHere]');
    await page.waitForFunction(() => /PAD-US no respondió/.test(document.querySelector('main').textContent), null, {timeout: 15000});
    main = await page.textContent('main');
    assert.match(main, /🟡 Sin espacio protegido marcado\. .*puede ser privado/);
    assert.doesNotMatch(main, /Tierras públicas BLM/);
    // en el Mapa, un punto fuera de EE. UU.: solo OpenStreetMap (sin PAD-US) y la zona militar en rojo en la ficha
    military = true; const before = padus;
    await go('mapa'); await page.waitForTimeout(1200);
    const l = page.locator('#lmap'); await l.evaluate(e => e.scrollIntoView({block: 'center'}));
    const m = await l.boundingBox();
    await page.mouse.click(m.x + m.width / 2, m.y + m.height / 2); await page.waitForTimeout(300);
    await page.click('.leaflet-popup [data-act=landAt]');
    await page.waitForFunction(() => /Zona militar/.test(document.querySelector('.leaflet-popup .landres')?.textContent || ''), null, {timeout: 15000});
    const pop = await page.textContent('.leaflet-popup .landres');
    assert.match(pop, /🔴 Zona militar\. Prohibido entrar o quedarse\./);
    assert.match(pop, /Campo de maniobras · OSM/);
    assert.equal(padus, before, 'fuera de EE. UU. no se pregunta a PAD-US');
    // el último resultado queda guardado para verlo sin conexión en En ruta
    await page.keyboard.press('Escape');
    await go('enruta');
    assert.match(await page.textContent('main'), /🔴 Zona militar/);
    await page.evaluate(async () => { navigator.geolocation.getCurrentPosition = window.__geo; const m = await import('./js/model.js'), e = await import('./js/events.js'); delete m.S.live.land; await e.commit(); });
    await page.unroute(/services\.arcgis\.com\/.*Manager_Name.*\/query/); await page.unroute(/\/api\/interpreter$/);
  });

  await ok('con perro, gato o hurón: en Papeles, la casilla enseña lo de la UE, el análisis para volver de fuera de la lista en rojo y la entrada en cada país, con fuentes', async () => {
    await go('papeles');
    assert.ok(await page.locator('main [data-hq="papeles.mascotas"]').count() === 1);
    assert.doesNotMatch(await page.textContent('main'), /pasaporte europeo para animales/, 'sin marcar, nada');
    await page.check('[data-ch=petSet]'); await page.waitForTimeout(300);
    const visited = await page.evaluate(async () => (await import('./js/calc.js')).compute((await import('./js/model.js')).scn()).visited);
    const main = await page.textContent('main');
    assert.match(main, /En la UE: microchip, vacuna de la rabia .*pasaporte europeo para animales de compañía\. \(Your Europe \(European Commission\)\)/);
    if (visited.some(c => !['ES', 'FR', 'PT', 'IT', 'SI', 'HR', 'BG', 'GR', 'AD', 'BA', 'ME', 'MK', 'RS', 'US', 'CA'].includes(c))) {
      const red = page.locator('main .warn.bad', {hasText: 'Para volver a la UE desde'});
      assert.equal(await red.count(), 1, 'análisis de anticuerpos en rojo');
      assert.match(await red.textContent(), /30 días o más tras la vacuna.*3 meses de espera/);
      assert.match(main, /Entrar en .+: cada país tiene sus propios requisitos/);
    }
    assert.ok(await page.locator('main a[href*="europa.eu/youreurope"]').count() >= 1);
    // walkies: una línea por grupo de países de la ruta, con su fuente cuando la hay
    assert.ok(await page.locator('main [data-hq="papeles.radio"]').count() === 1);
    const radio = await page.evaluate(async v => (await import('./js/radio.js')).radioPlan(v), visited);
    assert.ok(radio.length > 0);
    for (const x of radio) assert.equal(await page.locator('main .warn', {hasText: x.k === 'ask' ? 'no hay una norma pública clara' : x.k === 'eu' ? 'PMR446 (446 MHz, 0,5 W) sin licencia' : x.k === 'cept' ? 'según la decisión de la CEPT' : 'FRS sin licencia'}).count(), 1, x.k);
    await page.uncheck('[data-ch=petSet]'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /pasaporte europeo para animales/);
  });

  await ok('pase de parques nacionales: con una ruta por EE. UU., Presupuesto lo suma a Generales una vez y «No lo compraré» lo quita', async () => {
    const saved = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, days: sc.days});
      sc.legs = [{a: 'NYC', b: 'CHI', terrain: 'convencional', km: 1270, toll: null, ferryEur: null}]; sc.days = {...sc.days, US: 30}; await M.save(); return old; });
    const gen = () => page.evaluate(async () => { const m = await import('./js/model.js'), c = await import('./js/calc.js'); return c.compute(m.scn()).byCountry.US?.generales || 0; });
    await go('presupuesto');
    assert.ok(await page.locator('select[data-ch=parks]').count() === 1, 'casilla del pase');
    assert.match(await page.textContent('main'), /Pase de parques nacionales \(Estados Unidos\)/);
    const withPass = await gen();
    await page.selectOption('select[data-ch=parks]', '0'); await page.waitForTimeout(300);
    const without = await gen();
    assert.ok(withPass - without > 150 && withPass - without < 350, `250 USD en €: ${withPass - without}`);
    await page.selectOption('select[data-ch=parks]', '1'); await page.waitForTimeout(300);
    assert.equal(Math.round(await gen()), Math.round(withPass));
    await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); delete M.S.settings.parks; await M.save(); }, saved);
  });

  await ok('plan de regreso: se manda con zona, matrícula, posición y hora; cuenta las horas y «Estoy bien» lo cierra', async () => {
    await go('enruta');
    await page.evaluate(() => { navigator.share = async d => { window.__ret = d.text; }; navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 31.1, longitude: -4.01}}); });
    assert.match(await page.textContent('main'), /☎ Emergencias en [^:]+: [^(]*\d{2,4} \((Comisión Europea|MAEC)/, 'teléfonos de emergencia del país con su fuente');
    assert.ok(await page.locator('main a[href^="tel:"]').count() >= 1);
    await page.click('main details:has([href*="nps.gov"]) summary');
    assert.equal(await page.locator('main details:has([href*="nps.gov"]) li').count(), 5, 'los 5 consejos si te quedas tirado');
    await page.click('[data-act=retSend]');
    await page.waitForFunction(() => /Pon antes la hora/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
    const due = new Date(Date.now() + 5 * 36e5 + 6e4), pad = n => String(n).padStart(2, '0');
    await page.fill('#ret_due', `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`);
    await page.dispatchEvent('#ret_due', 'change'); await page.waitForTimeout(250); // cada cambio vuelve a pintar la pantalla
    await page.fill('#ret_via', 'Pista de Merzouga'); await page.dispatchEvent('#ret_via', 'change'); await page.waitForTimeout(250);
    await page.fill('#ret_plate', '1234 ABC'); await page.dispatchEvent('#ret_plate', 'change'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#ret_via'), 'Pista de Merzouga');
    await page.evaluate(() => { window.__share = navigator.share; navigator.share = async () => { throw Object.assign(new Error('x'), {name: 'AbortError'}); }; });
    await page.click('[data-act=retSend]'); await page.waitForTimeout(400);
    assert.doesNotMatch(await page.textContent('main'), /Plan enviado/, 'si se cancela compartir no queda enviado');
    await page.evaluate(() => { navigator.share = window.__share; });
    await page.click('[data-act=retSend]'); await page.waitForTimeout(500);
    const txt = await page.evaluate(() => window.__ret);
    assert.match(txt, /Plan de regreso[\s\S]*Por: Pista de Merzouga[\s\S]*1234 ABC[\s\S]*31\.1, -4\.01[\s\S]*Espero tener cobertura antes de/);
    assert.match(await page.textContent('main'), /Plan enviado: cobertura antes de .*\(faltan 5 h\)/);
    assert.ok(await page.locator('main [data-hq="enruta.regreso"]').count() === 1);
    await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); m.S.ret.due = '2020-01-01T10:00'; await e.commit(); });
    assert.ok(await page.locator('main .warn.bad', {hasText: 'Pasó la hora de tu plan'}).count() === 1, 'plan vencido en rojo');
    await page.click('[data-act=retOk]'); await page.waitForTimeout(400);
    assert.match(await page.evaluate(() => window.__ret), /Ya tengo cobertura, todo bien\. 31\.1, -4\.01/);
    assert.doesNotMatch(await page.textContent('main'), /Plan enviado/);
    assert.equal(await page.inputValue('#ret_plate'), '1234 ABC', 'la matrícula se queda');
  });

  await ok('tipo de vehículo: moto nueva de gasolina, perfil de ruta, noches, clases, mantenimiento, talleres, 4x4 y valores típicos', async () => {
    await go('vehiculo');
    const n = await page.locator('#vehSel option').count();
    await page.click('[data-act=vehAdd]'); await page.click('[data-act=vehNew][data-k=moto]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#vehSel option').count(), n + 1);
    assert.equal(await page.inputValue('#vehType'), 'moto');
    assert.equal(await page.inputValue('select[data-k=fuel]'), 'gasolina');
    assert.equal(await page.inputValue('input[data-ch=tanks]'), '20');
    assert.match(await page.textContent('main'), /Ruta calculada como turismo/);
    assert.match(await page.textContent('main'), /se estima como moto/);
    assert.equal(await page.inputValue('input[data-ch=nights][data-k=hotel]'), '60', 'la moto duerme casi siempre en hotel');
    assert.match(await page.textContent('label[for=vehToll]'), /clase 1/);
    await go('mantenimiento');
    assert.match(await page.textContent('main'), /Cadena[^]*limpiar, engrasar y tensar/);
    assert.match(await page.textContent('main'), /Plan orientativo/);
    assert.match(await page.textContent('[data-act=wsOsm]'), /talleres de moto/);
    assert.match(await page.textContent('#talleres ~ .warn'), /Escribe la marca/, 'moto nueva sin marca: pide escribirla');
    await go('vehiculo');
    await page.fill('input[data-k=make]', 'Honda Africa Twin'); await page.press('input[data-k=make]', 'Tab'); await page.waitForTimeout(300);
    await go('mantenimiento');
    const ws = await page.textContent('main');
    assert.match(ws, /Tu marca: Honda/);
    assert.doesNotMatch(ws, /IVECO|Iveco oficial|00800 48326/, 'nada de Iveco en una Honda');
    assert.match(await page.textContent('[data-act=wsOsm]'), /Buscar Honda y talleres de moto/);
    assert.ok(await page.locator('#talleres ~ .card a[href^="https://duckduckgo.com/?q=Honda"]').count() > 0);
    await go('vehiculo');
    await page.selectOption('#vehType', 'camion'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Tu vehículo cuenta como camión/);
    page.once('dialog', d => d.accept());
    await page.click('[data-act=vehPreset]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('input[data-ch=tanks]'), '300', 'valores típicos del camión');
    await page.selectOption('#vehType', 'moto'); await page.selectOption('#vehAwd', '0'); await page.waitForTimeout(300);
    await go('combustible');
    assert.match(await page.textContent('main'), /Combustible al salir/);
    await go('vehiculo'); await page.selectOption('#vehSel', 'v1'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#vehType'), 'camion', 'el Xeito sigue siendo camión');
  });

  await ok('bicicleta y camión camper: sin combustible en bici, camper como camión', async () => {
    await go('vehiculo');
    await page.click('[data-act=vehAdd]'); await page.click('[data-act=vehNew][data-k=bici]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#vehType'), 'bici');
    assert.match(await page.textContent('main'), /Ruta calculada en bici/);
    assert.match(await page.textContent('main'), /se estima como bicicleta/);
    for (const sel of ['select[data-k=fuel]', '#vehAwd', '#vehToll', 'input[data-ch=tanks]', 'input[data-k=cons]', 'input[data-ch=factor]'])
      assert.equal(await page.locator(sel).count(), 0, `en bici no sale ${sel}`);
    await go('combustible');
    assert.match(await page.textContent('main'), /Sin motor no hay combustible/);
    assert.doesNotMatch(await page.textContent('main'), /Combustible al salir/);
    await go('enruta');
    assert.equal(await page.locator('#tr_l').count(), 0, 'En ruta no pide litros');
    await go('panel');
    assert.match(await page.textContent('main'), /15 km\/h de media/);
    await go('mantenimiento');
    assert.match(await page.textContent('main'), /limpiar y engrasar/);
    assert.match(await page.textContent('[data-act=wsOsm]'), /talleres de bici/);
    await go('vehiculo');
    await page.click('[data-act=vehAdd]'); await page.click('[data-act=vehNew][data-k=camper]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#vehType'), 'camper');
    assert.match(await page.textContent('label[for=vehAwd]'), /no según el tipo/, 'el camión camper no es 4x4 salvo que lo elijas');
    assert.match(await page.textContent('main'), /Tu vehículo cuenta como camión/);
    assert.equal(await page.inputValue('input[data-ch=tanks]'), '200');
    await page.selectOption('#vehSel', 'v1'); await page.waitForTimeout(300);
  });

  await ok('a pie: ruta a pie, sin medidas ni combustible, 20 km al día, ferri de pasajero, refugios y equipo de montaña', async () => { try {
    await go('vehiculo');
    await page.click('[data-act=vehAdd]'); await page.click('[data-act=vehNew][data-k=pie]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#vehType'), 'pie');
    const main = await page.textContent('main');
    assert.match(main, /Ruta calculada a pie/);
    assert.match(main, /se estima como pasajero a pie/);
    assert.match(main, /Peso total con equipaje/);
    for (const sel of ['input[data-k=length]', 'input[data-k=height]', 'input[data-k=tyres]', '#vehRent', '#vehAwd', 'select[data-k=fuel]', 'input[data-ch=tanks]'])
      assert.equal(await page.locator(sel).count(), 0, `a pie no sale ${sel}`);
    assert.deepEqual(await page.evaluate(async () => (await import('./js/model.js')).S.settings.siteCats), ['pernocta', 'agua', 'refugio', 'comida'], 'busca refugios de serie');
    await go('combustible');
    assert.match(await page.textContent('main'), /Sin motor no hay combustible/);
    assert.equal(await page.evaluate(async () => { const {S} = await import('./js/model.js'), {stageKm} = await import('./js/fitdays.js'), k = S.settings.stageKm;
      S.settings.stageKm = null; const n = stageKm(); S.settings.stageKm = k; return n; }), 20, '4 km/h de media: 20 km al día si no pones otro máximo');
    await go('panel');
    assert.match(await page.textContent('main'), /4 km\/h de media/);
    await go('mantenimiento');
    assert.match(await page.textContent('main'), /Impermeabilizar botas y chubasquero/);
    assert.match(await page.textContent('[data-act=wsOsm]'), /talleres de calzado y montaña/);
    assert.deepEqual(errors, []);
  } finally { await go('vehiculo'); await page.selectOption('#vehSel', 'v1'); await page.waitForTimeout(300); } });

  await ok('viaje en grupo: el camper y la moto van con el Xeito; Combustible compara la autonomía de todos', async () => {
    await go('vehiculo');
    const chip = k => page.locator('[data-act=convoyVeh]', {hasText: k});
    await chip('camper').click(); await chip('Moto').click(); await page.waitForTimeout(300);
    assert.equal(await chip('camper').getAttribute('aria-pressed'), 'true');
    assert.match(await page.textContent('main'), /Vais 3 vehículos/);
    await go('combustible');
    const main = await page.textContent('main');
    for (const name of [/Iveco Xeito/, /Camión camper/, /Moto/]) assert.match(main.slice(main.indexOf('Convoy en el tramo más largo')), name);
    await go('vehiculo');
    await chip('camper').click(); await chip('Moto').click(); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Toca los vehículos que viajan con este/);
  });

  await ok('cada paso de los tutoriales encuentra su elemento', async () => {
    const missing = await page.evaluate(async () => {
      const {TUTORIALS} = await import('./js/tour.js'), out = [];
      for (const [k, t] of Object.entries(TUTORIALS)) for (const s of t.steps) {
        if (!s.sel) continue;
        location.hash = '#' + s.tab; await new Promise(r => setTimeout(r, 300));
        if (s.click) { document.querySelector(s.click)?.click(); await new Promise(r => setTimeout(r, 300)); } // p. ej. entrar en Navegar
        if (!document.querySelector(s.sel)) out.push(`${k}: ${s.sel}`);
      }
      document.querySelector('[data-act=driveOff]')?.click();
      return out;
    });
    assert.deepEqual(missing, []);
  });

  await ok('vídeos de los tutoriales: 🎬 solo en los que tienen vídeo, abre el vídeo con su voz y avisa si no carga', async () => {
    const V = 'https://huggingface.co/datasets/Laranxo/viajar-videos/resolve/main/', mp4 = [];
    const open = async index => { // página nueva: la lista se pide una vez por sesión
      const p = await browser.newPage({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
      await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(V), r => r.abort());
      await p.route(V + '**', r => r.request().url().endsWith('.mp4') ? mp4.push(r) // el vídeo espera hasta que la prueba lo suelte
        : r.request().url().endsWith('/es/index.json') && index ? r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(index)})
          : r.fulfill({status: 404, body: ''}));
      await p.goto(URL0 + '#ayuda'); await p.waitForTimeout(800);
      return p;
    };
    let p = await open({voice: 'Prueba (CC0)', videos: {hoy: {sec: 65}}});
    // el de Hoy sale en Tutoriales y en su capítulo de Primeros pasos: 🎬 al lado de cada uno, y de ningún otro
    assert.deepEqual(await p.$$eval('[data-act=tourVideo]', b => b.map(x => x.dataset.t + '/' + x.previousElementSibling.dataset.t)), ['hoy/hoy', 'hoy/hoy']);
    await p.click('#ay-tutoriales [data-act=tourVideo]'); // el del capítulo está plegado
    assert.equal(await p.$eval('#helpPanel video', v => v.getAttribute('src')), V + 'es/hoy.mp4');
    assert.match(await p.textContent('#helpPanel'), /1:05[\s\S]*Voz: Piper \(Prueba \(CC0\)\)/);
    await p.waitForTimeout(300); await Promise.all(mp4.map(r => r.fulfill({status: 404, body: ''}))); // el .mp4 no está
    await p.waitForSelector('#helpPanel .warn', {timeout: 5000});
    assert.match(await p.textContent('#helpPanel .warn'), /No se pudo cargar el vídeo/);
    await p.close();
    p = await open(null); // sin vídeos publicados: no sale ningún 🎬
    assert.equal(await p.$$eval('[data-act=tourVideo]', b => b.length), 0);
    await p.close();
  });

  await ok('tutoriales: la burbuja cabe en la pantalla y no tapa el control (vertical y horizontal)', async () => {
    // tamaños en px CSS: Android de 1080×2340 (412×915) en vertical y horizontal y un móvil pequeño
    for (const [width, height] of [[412, 915], [915, 412], [320, 568]]) {
      await page.setViewportSize({width, height}); await go('panel');
      const bad = await page.evaluate(async () => {
        const {TUTORIALS, startTour} = await import('./js/tour.js'), out = [], wait = ms => new Promise(r => setTimeout(r, ms));
        // espera a que todo esté quieto (sin transiciones de la cabecera ni de la burbuja, y sin moverse en 2 lecturas):
        // una espera fija fallaba a veces en WebKit
        const pos = () => JSON.stringify([scrollY, document.getElementById('tour').style.top, document.querySelector('.tour-hl')?.getBoundingClientRect().top]);
        const settle = async () => {
          for (let n = 0, last = ''; n < 40; n++) {
            await wait(100);
            const now = pos();
            if (now === last && !document.getAnimations().length) return;
            last = now;
          }
        };
        for (const [k, t] of Object.entries(TUTORIALS)) {
          startTour(k);
          for (let i = 0; i < t.steps.length; i++) {
            await settle();
            const box = document.getElementById('tour').getBoundingClientRect(), hl = document.querySelector('.tour-hl'), err = [];
            if (document.documentElement.scrollWidth > innerWidth + 1) err.push(`página más ancha que la pantalla (${document.documentElement.scrollWidth})`);
            if (box.top < 0 || box.bottom > innerHeight + 1 || box.left < 0 || box.right > innerWidth + 1) err.push('burbuja fuera');
            if (hl) { // el principio del control (30 px o todo si es más bajo) a la vista y sin tapar
              const r = hl.getBoundingClientRect(), end = r.top + Math.min(r.height, 30);
              if (r.top < -1 || end > innerHeight + 1) err.push('control fuera');
              if (Math.min(box.bottom, end) - Math.max(box.top, r.top) > 1) err.push(`la burbuja tapa el control (burbuja ${Math.round(box.top)}-${Math.round(box.bottom)}, control ${Math.round(r.top)}-${Math.round(r.bottom)}, cabecera ${document.querySelector('header').offsetHeight} px, página ${document.documentElement.scrollHeight} px)`);
            }
            if (err.length) out.push(`${k} ${i + 1}: ${err.join(', ')}`);
            document.querySelector(i < t.steps.length - 1 ? '[data-tour=next]' : '[data-tour=x]').click();
          }
        }
        return out;
      });
      assert.deepEqual(bad, [], `${width}×${height}`);
    }
    // al girar el móvil a mitad de tutorial la burbuja se recoloca
    await page.setViewportSize({width: 412, height: 915}); await go('panel');
    await page.evaluate(async () => (await import('./js/tour.js')).startTour('inicio'));
    await page.click('[data-tour=next]'); await page.click('[data-tour=next]'); await page.waitForTimeout(300);
    await page.setViewportSize({width: 915, height: 412}); await page.waitForTimeout(400);
    const b = await page.$eval('#tour', e => e.getBoundingClientRect().toJSON());
    assert.ok(b.top >= 0 && b.bottom <= 412, `tras girar: ${Math.round(b.top)}–${Math.round(b.bottom)}`);
    await page.click('[data-tour=x]');
    await page.setViewportSize({width: 400, height: 850});
  });

  await ok('versión nueva: pregunta antes de actualizar, «Buscar actualizaciones» y sin conexión', async () => {
    // contexto aparte con service worker (el resto de pruebas lo bloquea)
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const swVersion = () => p.evaluate(() => new Promise(res => {
      const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data);
      navigator.serviceWorker.controller.postMessage('version', [ch.port2]);
    }));
    // «Buscar actualizaciones» en el centro de la pantalla: abajo lo tapan el menú y el aviso «¿Actualizar?» (WebKit lo deja al borde)
    const check = () => p.locator('[data-act=appCheck]').evaluate(b => { b.scrollIntoView({block: 'center'}); b.click(); });
    try {
      await p.goto(URL0 + '#ajustes');
      await p.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 15000});
      const v = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;
      assert.equal(await swVersion(), v);
      assert.ok(await p.locator('#upd').isHidden(), 'la primera instalación no pregunta');
      // Ajustes dice que está lista sin conexión, con su versión (A-13)
      await p.waitForFunction(v => document.querySelector('main').textContent.includes(`Lista para usar sin conexión (v${v})`), v, {timeout: 10000});
      // sin versión nueva
      await check();
      await p.waitForFunction(() => /última versión/.test(document.querySelector('#toast').textContent), null, {timeout: 10000});
      // la app se abre sin conexión (todo sale de la copia guardada)
      await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(800);
      assert.match(await p.textContent('main'), /Acerca de/);
      await check();
      await p.waitForFunction(() => /Sin conexión/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
      await ctx.setOffline(false);
      // con la red muy lenta (una raya, el wifi de un camping) arranca con la copia guardada, sin esperar a la red
      for (const f of ['data/db.json', 'data/map.json', 'data/pro.json']) DELAY.set(f, 15000);
      const t0 = Date.now();
      await p.reload(); await p.waitForSelector('main h1', {timeout: 10000});
      assert.ok(Date.now() - t0 < 8000, `arranca en ${Date.now() - t0} ms con la red lenta`);
      DELAY.clear();
      // se publica una versión nueva: se descarga pero no se usa hasta aceptar
      // solo cambia app.css: lo demás se copia de la versión anterior, sin descargarlo otra vez (A-07)
      OVERRIDE.set('sw.js', (await readFile(join(ROOT, 'sw.js'), 'utf8')).replace(/const VERSION = '[^']+'/, "const VERSION = '9.9.9'").replace(/const C = '[^']+'/, "const C = 'xeito-overland-e2e'")
        .replace(/"app.css": "[^"]+"/, '"app.css": "cambiado"'));
      SEEN = new Set();
      await check();
      await p.waitForSelector('#upd:not([hidden])', {timeout: 15000});
      const got = [...SEEN].filter(f => f !== 'sw.js' && !f.startsWith('data/')); SEEN = null;
      assert.deepEqual(got, ['app.css'], 'la versión nueva solo descarga lo que cambió');
      await p.waitForFunction(() => /9\.9\.9/.test(document.querySelector('#upd').textContent), null, {timeout: 5000});
      assert.equal(await swVersion(), v, 'sigue funcionando la versión anterior');
      assert.match(await p.textContent('main'), /9\.9\.9.*descargada, sin instalar/);
      // «Más tarde» oculta el aviso; «Buscar actualizaciones» lo vuelve a mostrar
      await p.click('#updNo'); assert.ok(await p.locator('#upd').isHidden());
      await check(); await p.waitForSelector('#upd:not([hidden])', {timeout: 5000});
      // «Actualizar»: la página se recarga con la versión nueva
      await Promise.all([p.waitForEvent('load', {timeout: 15000}), p.click('#updYes')]);
      await p.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 10000});
      assert.equal(await swVersion(), '9.9.9');
      assert.ok(await p.locator('#upd').isHidden(), 'tras actualizar no vuelve a preguntar');
      assert.deepEqual(errs, []);
    } finally { OVERRIDE.clear(); await ctx.close(); }
  });

  await ok('iPhone: botón «Instalar app» lleva a los pasos de Safari; instalada no sale', async () => {
    const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, userAgent: UA, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    try {
      await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
      // sin instalar, «Instalar» no empuja fuera ⚙ ni «?» y el escenario se lee: a 390 y 320 px, en español y en alemán (C-01, C-04)
      const fits = () => p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect();
        return {inst: r('#instBtn').width, help: r('#helpBtn').right <= innerWidth, set: r('#setBtn').right <= innerWidth, scn: r('#scnSel').width}; });
      for (const [w, lang] of [[390, 'es'], [320, 'es'], [320, 'de']]) {
        await p.setViewportSize({width: w, height: 700});
        if (lang !== 'es') { await p.evaluate(async l => { await (await import('./js/i18n.js')).chooseLang(l); }, lang); await p.reload(); await p.waitForTimeout(500); }
        const f = await fits();
        assert.ok(f.inst > 0 && f.inst <= 40 && f.help && f.set && f.scn >= 100, `cabecera a ${w} px en ${lang}: ${JSON.stringify(f)}`);
      }
      await p.evaluate(async () => { await (await import('./js/i18n.js')).chooseLang(''); }); await p.reload(); await p.waitForTimeout(500);
      await p.setViewportSize({width: 390, height: 844});
      await p.click('#instBtn'); await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => location.hash), '#ajustes');
      const card = await p.textContent('#instalar + .card');
      assert.match(card, /Añadir a pantalla de inicio/); assert.match(card, /7 días/);
      assert.ok(await p.evaluate(() => document.querySelector('#instalar').getBoundingClientRect().top < innerHeight), 'se ve el apartado');
      // abierta desde la pantalla de inicio (navigator.standalone): ni botón ni pasos
      await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', {value: true}));
      await p.reload(); await p.waitForTimeout(500);
      assert.ok(await p.locator('#instBtn').isHidden());
      assert.match(await p.textContent('#instalar + .card'), /app instalada/);
      assert.deepEqual(errs, []);
    } finally { await ctx.close(); }
  });

  await ok('foro: oculto sin dirección; con ella, enlaces y últimos temas que ajustan su altura', async () => {
    const FORO = 'https://foro.example';
    const setUrl = url => page.evaluate(async u => { (await import('./js/model.js')).DB.forum.url = u; (await import('./js/events.js')).render(); }, url);
    await go('panel');
    const real = await page.evaluate(async () => (await import('./js/model.js')).DB.forum.url);
    assert.match(real, /^https:\/\//, 'la base trae la dirección del foro');
    await setUrl(''); await go('ajustes');
    assert.ok(!(await page.$$eval('#tabs a', a => a.map(x => x.textContent))).includes('Foro'), 'sin dirección no sale en el menú');
    assert.ok(await page.locator('#forumBtn').isHidden(), 'ni el botón 💬');
    await go('foro'); assert.match(await page.textContent('main'), /todavía no está abierto/);
    // imitación del listado incrustable de Discourse: avisa de su altura al marco como lo hace el real
    await page.route(FORO + '/embed/topics**', r => r.fulfill({contentType: 'text/html', body:
      `<div style="height:640px"><a target="_parent" href="${FORO}/t/1">Tema</a></div><script>parent.postMessage({type: 'discourse-resize', embedId: new URLSearchParams(location.search).get('discourse_embed_id'), height: 640}, '*')</script>`}));
    try {
      await setUrl(FORO + '/');
      await page.waitForTimeout(300);
      assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Foro', 'Ajustes', 'Ayuda']);
      await page.setViewportSize({width: 320, height: 640});
      assert.equal(new Set(await page.$$eval('#tabs a', a => a.map(x => Math.round(x.getBoundingClientRect().top)))).size, 1, 'pestañas en una línea a 320 px');
      await page.setViewportSize({width: 400, height: 850});
      assert.equal(await page.getAttribute('main a.pri', 'href'), FORO, 'sin barra final');
      assert.equal(await page.getAttribute('main a[href$="/privacy"]', 'target'), '_blank');
      // botón 💬 de la cabecera desde otra pantalla, y enlace a la categoría del tema
      await go('fronteras');
      assert.ok(await page.locator('#forumBtn').isVisible());
      assert.equal(await page.getAttribute('main .ask-forum a', 'href'), FORO + '/c/fronteras-y-papeles/5');
      assert.equal(await page.getAttribute('main .ask-forum a:nth-of-type(2)', 'href'), FORO + '/search?q=' + encodeURIComponent('#fronteras-y-papeles tags:camiones,buses order:latest'), 'y los temas de su tipo de vehículo');
      // instalada: el foro se abre en la misma ventana (Android e iOS lo ponen encima de la app)
      await page.evaluate(async () => { Object.defineProperty(navigator, 'standalone', {value: true, configurable: true}); (await import('./js/events.js')).render(); });
      assert.equal(await page.getAttribute('main .ask-forum a', 'target'), null);
      await page.evaluate(async () => { delete navigator.standalone; (await import('./js/events.js')).render(); });
      assert.equal(await page.getAttribute('main .ask-forum a', 'target'), '_blank');
      await page.click('#forumBtn'); await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => location.hash), '#foro');
      const src = await page.getAttribute('iframe.forum-list', 'src');
      assert.match(src, /^https:\/\/foro\.example\/embed\/topics\?discourse_embed_id=de-viajar&/);
      assert.match(await page.textContent('main'), /🚚 Temas de camiones y buses/);
      await page.waitForFunction(() => document.querySelector('iframe.forum-list')?.style.height === '640px', null, {timeout: 3000});
      await page.context().setOffline(true); await page.evaluate(async () => (await import('./js/events.js')).render());
      assert.ok(!(await page.$('iframe.forum-list')), 'sin conexión no se intenta cargar');
      assert.match(await page.textContent('main'), /Sin conexión/);
    } finally {
      await page.context().setOffline(false); await page.unroute(FORO + '/embed/topics**');
      await setUrl(real);
    }
  });

  await ok('campos numéricos: vacío o absurdo avisa y deja el valor anterior (consumo, factor, hipótesis)', async () => {
    const toastNow = () => page.textContent('#toast');
    await go('vehiculo');
    const cons = page.locator('input[data-k=cons]');
    await cons.fill(''); await cons.press('Tab'); await page.waitForTimeout(300);
    assert.match(await toastNow(), /no puede quedar vacío/);
    assert.equal(await page.inputValue('input[data-k=cons]'), '22', 'vuelve el valor anterior');
    assert.doesNotMatch(await page.textContent('main'), /NaN|Infinity/);
    const arena = page.locator('input[data-k=arena]');
    await arena.fill('0'); await arena.press('Tab'); await page.waitForTimeout(300);
    assert.match(await toastNow(), /entre 0,1 y 10/);
    assert.equal(await page.inputValue('input[data-k=arena]'), '1.6');
    await go('presupuesto');
    const fuel = page.locator('input[data-h=opt][data-k=fuel]');
    await fuel.fill(''); await fuel.press('Tab'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('input[data-h=opt][data-k=fuel]'), '0.95');
  });

  await ok('Países: España, Portugal, Francia y Andorra se pueden consultar', async () => {
    await go('paises');
    await page.selectOption('select[data-ch=country]', 'PT'); await page.waitForTimeout(300);
    const t = await page.textContent('main');
    assert.match(t, /Ficha de país/);
    assert.ok(await page.locator('main .card').count() > 1, 'con sus datos');
    await page.selectOption('select[data-ch=country]', 'MA'); await page.waitForTimeout(200);
  });

  await ok('nacionalidad: se cambia en Ajustes y avisa si no hay datos de visado', async () => {
    await go('ajustes');
    await page.selectOption('select[data-s=nationality]', 'BE'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /No hay datos de visado para pasaporte de Bélgica/);
    await page.selectOption('select[data-s=nationality]', 'ES'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /No hay datos de visado/);
  });

  await ok('tu moneda: paréntesis en las cifras, conversión al apuntar y calculadora de cambio', async () => {
    await go('hoy');
    await page.selectOption('#q_cur', 'MAD'); await page.fill('#q_amt', '110');
    assert.match(await page.textContent('#qf [data-conv=out]'), /^≈ [\d,]+ €$/, 'al escribir sale en euros');
    await page.click('#qf [data-act=calcFrom]'); await page.waitForTimeout(300);
    assert.ok(await page.locator('#fxcalc[open]').count(), 'la calculadora se abre');
    assert.equal(await page.inputValue('#cx_amt'), '110');
    assert.match(await page.textContent('#cx_out'), /110,00 MAD = [\d,]+ €/);
    await page.click('[data-act=calcSwap]'); await page.fill('#cx_amt', '10'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#cx_out'), /10,00 € = [\d,]+ MAD/);
    assert.equal(await page.locator('#fxcalc .fxq > div').count(), 8, 'tabla rápida');
    // con el dólar como tu moneda (cambio puesto a mano: la prueba no tiene red), las cifras en euros llevan su paréntesis
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.live.fx.USD = {rate: 1.1, date: '2026-12-13', src: 'Prueba', url: ''}; await save(); });
    await go('ajustes');
    await page.selectOption('select[data-ch=homeCur]', 'USD'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /1 € = 1,1000 USD · Prueba/);
    await go('panel');
    assert.match(await page.textContent('main'), /€ \(≈ [\d.]+ USD\)/);
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.homeCur = 'EUR'; delete S.live.fx.USD; await save(); });
  });

  await ok('relieve: «Calcular km reales» trae el perfil de altura (OSRM y, con las teselas caídas, Open-Meteo), con cifras, perfil y aviso', async () => {
    // Marrakech → Tizi n'Tichka (2.200 m) → Ouarzazate, con alturas según la longitud
    const line = [[-7.99, 31.63], [-7.4, 31.29], [-6.9, 30.92]], alt = lon => lon < -7.4 ? 450 + (lon + 7.99) / 0.59 * 1750 : 2200 - (lon + 7.4) / 0.5 * 1050;
    await page.route('https://router.project-osrm.org/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{distance: 196000, duration: 14400, geometry: {coordinates: line}}]})}));
    await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', r => r.fulfill({status: 503, body: 'caído'})); // así sale de Open-Meteo, con alturas a medida
    await page.route('https://api.open-meteo.com/v1/elevation**', r => {
      const q = new URL(r.request().url()).searchParams;
      return r.fulfill({contentType: 'application/json', body: JSON.stringify({elevation: q.get('longitude').split(',').map(x => Math.round(alt(+x)))})});
    });
    const before = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(); const old = structuredClone(sc.legs);
      sc.legs = [{a: 'RAK', b: 'OZZ', terrain: 'montana', km: null, toll: null, ferryEur: null}]; delete M.S.live.osrm['RAK>OZZ']; delete M.S.live.osrm['OZZ>RAK']; return old; });
    // las descargas de alturas de las pruebas anteriores (sin red) cuentan para el límite por minuto: aquí no se espera
    await page.evaluate(async () => { (await import('./js/elevnet.js')).ELEVATION_LIMIT.perMin = 1e6; });
    await go('ruta');
    assert.match(await page.textContent('main'), /Aún no hay perfil de altura/);
    // el botón va encima de las paradas, con la cuenta, para no tener que bajar al final con muchas
    assert.ok(await page.evaluate(() => !!(document.querySelector('[data-act=legsReal]').compareDocumentPosition(document.querySelector('.stoplist')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'botón encima de las paradas');
    assert.match(await page.textContent('main .actbar'), /0 de 1 tramo con km reales por carretera · 1 estimado/);
    await page.click('[data-act=legsReal]');
    await page.waitForFunction(() => /1 de 1 tramo con km reales/.test(document.querySelector('main .actbar')?.textContent), null, {timeout: 15000});
    await page.waitForSelector('main details.card summary:has-text("Marrakech → Ouarzazate")', {timeout: 15000});
    const main = await page.textContent('main');
    assert.match(main, /↗ 1[67]\d\d m/, 'subida acumulada');
    assert.match(main, /21\d\d m.*techo, en Marrakech → Ouarzazate/s);
    assert.match(main, /Copernicus DEM GLO-90/);
    await page.click('main details.card summary:has-text("Marrakech → Ouarzazate")');
    assert.equal(await page.locator('main svg.profile').count(), 1);
    if (SHOTS) await page.locator('main h2:has-text("Relieve")').evaluate(h => h.scrollIntoView());
    if (SHOTS) await page.screenshot({path: SHOTS + '/relieve-ruta.png'});
    assert.match(await page.textContent('main'), /1 tramo calculado como coche \(OSRM\): no tiene en cuenta tus 3,5 m de alto ni tus 10 t/, 'el camión, avisado de que OSRM es de coche (B-03), en Ruta');
    await go('panel'); // la siguiente prueba abre Ruta: que no esté ya en ella
    assert.match(await page.textContent('main'), /subida acumulada · techo 21\d\d m/);
    assert.match(await page.textContent('main'), /1 tramo calculado como coche/, 'y en el Panel');
    await page.unroute('https://router.project-osrm.org/**'); await page.unroute('https://api.open-meteo.com/v1/elevation**'); await page.unroute('https://s3.amazonaws.com/elevation-tiles-prod/**');
    await page.evaluate(async legs => { (await import('./js/model.js')).scn().legs = legs; }, before);
  });

  await ok('relieve: las alturas salen de las teselas PNG de AWS leídas en el navegador, sin tocar Open-Meteo', async () => {
    // tesela simulada pintada con un solo color: 130 × 256 + 188 + 102 / 256 − 32768 = 700,4 m
    let metered = 0;
    await page.route('https://api.open-meteo.com/v1/elevation**', r => { metered++; return r.fulfill({status: 503, body: 'caído'}); });
    await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', async r => {
      const b64 = await page.evaluate(async () => { const c = new OffscreenCanvas(256, 256), x = c.getContext('2d'); x.fillStyle = 'rgb(130,188,102)'; x.fillRect(0, 0, 256, 256);
        const u = new Uint8Array(await (await c.convertToBlob({type: 'image/png'})).arrayBuffer()); let s = ''; u.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); });
      return r.fulfill({contentType: 'image/png', body: Buffer.from(b64, 'base64'), headers: {'Access-Control-Allow-Origin': '*'}});
    });
    const res = await page.evaluate(async () => (await import('./js/elevnet.js')).elevations([{lat: 12.5, lon: 40.1}, {lat: 12.501, lon: 40.1}]));
    assert.deepEqual(res, {z: [700, 700], src: 'terrain'}); assert.equal(metered, 0);
    await page.unroute('https://api.open-meteo.com/v1/elevation**'); await page.unroute('https://s3.amazonaws.com/elevation-tiles-prod/**');
  });

  await ok('Ruta y Mapa, una sola ruta: buscar, enlace pegado, dónde va, arrastrar ⠿, deshacer y corregir en el mapa', async () => {
    await page.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'},
      body: r.request().url().includes('/reverse') ? JSON.stringify({name: 'Meridiano', address: {country_code: 'dz'}})
        : JSON.stringify([{display_name: 'Valdemorillo, Comunidad de Madrid, España', name: 'Valdemorillo', lat: '40.5017', lon: '-4.0674', address: {country_code: 'es'}}])}));
    const S = () => page.evaluate(async () => { const M = await import('./js/model.js'), R = await import('./js/route.js'); return {places: M.S.customPlaces, ids: R.stopsOf(M.scn())}; });
    // la ruta de la prueba se deja como estaba al acabar: si no, la actualización al abrir con conexión calcula sus tramos
    // y su aviso («Actualizado…») tapa los de las pruebas siguientes
    const saved = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null});
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; return old; });
    const restore = () => page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); await M.save(); }, saved);
    await go('ruta');
    await page.selectOption('#swhere', 'start');
    await page.fill('#sq', 'Valdemorillo'); await page.click('form[data-sub=stopSearch] button.pri');
    await page.click('[data-act=stopPick][data-i="0"]'); await page.waitForTimeout(400);
    const p = (await S()).places.find(x => x.name === 'Valdemorillo');
    assert.deepEqual([p?.country, p?.lat, p?.lon], ['ES', 40.5017, -4.0674]);
    assert.deepEqual((await S()).ids, [p.id, 'TNM', 'RAK'], 'nueva salida');
    // enlace pegado de OpenStreetMap con longitud 0: al final
    await page.selectOption('#swhere', 'end');
    await page.fill('#sq', 'https://www.openstreetmap.org/#map=12/35.0/0'); await page.click('form[data-sub=stopSearch] button.pri'); await page.waitForTimeout(400);
    const m = (await S()).places.find(x => x.name === 'Meridiano');
    assert.deepEqual([m?.lat, m?.lon, (await S()).ids.at(-1)], [35, 0, m?.id]);
    // arrastrar ⠿ la última parada a la primera posición
    const [a, b] = await page.evaluate(() => { const st = document.querySelectorAll('.stoplist .stop'); st[st.length - 1].scrollIntoView({block: 'center'});
      return [st[st.length - 1].querySelector('[data-drag]'), st[0]].map(e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }); });
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + 20, b.y + b.height / 2, {steps: 10}); await page.mouse.up(); await page.waitForTimeout(400);
    assert.deepEqual((await S()).ids, [m.id, p.id, 'TNM', 'RAK'], 'arrastrada al principio');
    await page.click('[data-act=routeUndo]'); await page.waitForTimeout(300);
    assert.deepEqual((await S()).ids, [p.id, 'TNM', 'RAK', m.id], 'deshacer');
    await page.unroute('https://nominatim.openstreetmap.org/**');
    // la misma lista en el Mapa, con las paradas numeradas; «Ver en el mapa» y arrastrar el marcador corrige el lugar
    await go('mapa');
    assert.equal(await page.locator('main .stoplist .stop').count(), 4);
    assert.ok(await page.locator('.stopnum').count() >= 4, 'paradas numeradas en el mapa');
    await page.locator('main .stoplist .stop').first().locator('details.smenu summary').click();
    await page.click(`main .stoplist [data-act=placeMap][data-id="${p.id}"]`); await page.waitForTimeout(1500);
    const mk = page.locator('.leaflet-marker-icon.placefix');
    await mk.scrollIntoViewIfNeeded(); const box = await mk.boundingBox(); assert.ok(box, 'sale el marcador del lugar');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 2); await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height + 30, {steps: 8}); await page.mouse.up(); await page.waitForTimeout(800);
    const q = (await S()).places.find(x => x.id === p.id);
    assert.ok(q.lon > p.lon && q.lat < p.lat, `se movió al sureste: ${q.lat}, ${q.lon}`);
    await restore();
  });

  await ok('Mapa: tocar para salir o llegar, arrastrar paradas y el «+» de un tramo, mover con el centro y pantalla completa', async () => {
    await page.route('https://nominatim.openstreetmap.org/**', r => r.abort());
    const ids = () => page.evaluate(async () => (await import('./js/route.js')).stopsOf((await import('./js/model.js')).scn()));
    // añadir una parada busca su país (mapa de fronteras): se espera a que cambie la ruta, no un tiempo fijo
    const changed = async before => { for (let k = 0; k < 40; k++) { const now = await ids(); if (now.join() !== before.join()) { await page.waitForTimeout(300); return now; } await page.waitForTimeout(200); } return ids(); };
    // la ruta de la prueba se deja como estaba al acabar: si no, la actualización al abrir con conexión calcula sus tramos
    // y su aviso («Actualizado…») tapa los de las pruebas siguientes
    const saved = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null});
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; return old; });
    const restore = () => page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); await M.save(); }, saved);
    await go('ruta'); await go('mapa'); await page.waitForTimeout(1200); // de otra pantalla: el mapa encuadra la ruta
    const box = async sel => { const l = page.locator(sel).first(); await l.evaluate(e => e.scrollIntoView({block: 'center'})); return l.boundingBox(); };
    // tocar el mapa: «Salir de aquí» pone el punto como salida
    const m = await box('#lmap');
    await page.mouse.click(m.x + m.width / 2, m.y + 60); await page.waitForTimeout(300);
    await page.click('.leaflet-popup [data-act=stopAdd][data-w=start]');
    let L = await changed(['TNM', 'RAK']);
    assert.equal(L.length, 3); assert.match(L[0], /^U_/, 'nueva salida');
    // arrastrar el «+» del tramo 2 mete una parada entre la 2 y la 3
    const pl = page.locator('.legplus'); const n = await pl.count(); const pb = await pl.nth(n - 1).boundingBox();
    await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await page.mouse.down();
    await page.mouse.move(pb.x + 12, pb.y + 12, {steps: 6}); await page.mouse.up();
    L = await changed(L);
    assert.equal(L.length, 4, 'una parada más'); assert.deepEqual([L[1], L[3]], ['TNM', 'RAK']);
    // arrastrar un número la cambia por el punto donde se suelta (el primero que se ve dentro del mapa)
    await page.locator('#lmap').evaluate(e => e.scrollIntoView({block: 'center'}));
    const [k, sb] = await page.evaluate(() => { const M = document.querySelector('#lmap').getBoundingClientRect();
      for (const e of document.querySelectorAll('.stopnum')) { const r = e.getBoundingClientRect(); if (r.y > M.y + 40 && r.bottom < M.bottom - 40 && r.x > M.x + 40 && r.right < M.right - 60) return [+e.textContent - 1, {x: r.x, y: r.y, width: r.width, height: r.height}]; }
      return [-1, null]; });
    assert.ok(sb, 'algún número a la vista');
    const before = L[k];
    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await page.mouse.down();
    await page.mouse.move(sb.x + 20, sb.y + 20, {steps: 6}); await page.mouse.up();
    L = await changed(L);
    assert.equal(L.length, 4); assert.notEqual(L[k], before, `la parada ${k + 1} se ha movido`);
    // mover con el centro: la parada 1 al centro del mapa
    const s1 = page.locator('.stopnum', {hasText: /^1$/}); await s1.click(); await page.waitForTimeout(200);
    await page.click('.leaflet-popup [data-act=moveStart]'); await page.waitForTimeout(800);
    assert.ok(await page.locator('.xhair').isVisible(), 'sale la cruz');
    await page.click('[data-act=moveHere]');
    assert.notEqual((await changed(L))[0], L[0], 'la salida está ahora en el centro');
    // pantalla completa con la hoja de paradas
    await page.click('.mapfull-btn'); await page.waitForTimeout(800);
    assert.ok(await page.locator('.mapfull #lmap').isVisible());
    await page.click('.mapfull [data-act=mapTab][data-k=route]'); await page.waitForTimeout(200);
    assert.equal(await page.locator('.mapfull .sheet .stoplist .stop').count(), 4);
    assert.match(await page.textContent('.mapfull [data-act=mapTab][data-k=route]'), /Ruta \(4\)/);
    await page.click('.mapfull [data-act=mapTab][data-k=route]'); await page.waitForTimeout(200); // la pestaña abierta, otra vez: se pliega
    assert.equal(await page.locator('.mapfull .sheet-body').count(), 0);
    // se abre como lo dejaste: al volver al Mapa sigue a pantalla completa
    await go('ruta'); await go('mapa'); await page.waitForTimeout(600);
    assert.ok(await page.locator('.mapfull #lmap').isVisible(), 'recuerda la pantalla completa');
    await page.click('.mapfull-btn'); await page.waitForTimeout(600);
    assert.equal(await page.locator('.mapfull').count(), 0);
    // ida y vuelta: el lugar que se repite lleva un solo número con sus dos vueltas, y en la lista «otra vez, como la 1»
    await page.evaluate(async () => { const M = await import('./js/model.js'), R = await import('./js/route.js'); R.setStops(M.scn(), ['TNM', 'RAK', 'TNM']); });
    await go('ruta'); await go('mapa'); await page.waitForTimeout(800);
    assert.deepEqual(await page.locator('.stopnum').allTextContents(), ['1·3', '2']);
    assert.match(await page.locator('main .stoplist .stop').nth(2).textContent(), /como la 1/);
    await page.unroute('https://nominatim.openstreetmap.org/**');
    await restore();
  });

  await ok('partidas: «✎ Partidas» lleva a Ajustes; crear, renombrar, ocultar y fusionar', async () => {
    await go('gastos');
    await page.click('[data-act=goCats]'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => location.hash), '#ajustes');
    assert.ok(await page.locator('#partidas').isVisible(), 'baja hasta las partidas');
    await page.fill('#cat_new_gasto', 'Excursiones'); await page.click('[data-act=catAdd][data-kind=gasto]'); await page.waitForTimeout(300);
    const row = page.locator('.catlist li', {has: page.locator('input[value=Excursiones]')});
    await row.locator('input').fill('Visitas'); await row.locator('input').press('Tab'); await page.waitForTimeout(300);
    const st = () => page.evaluate(async () => (await import('./js/model.js')).S.settings);
    const k = Object.entries((await st()).customCats).find(([, n]) => n === 'Visitas')?.[0];
    assert.ok(k, 'renombrada');
    await page.click(`[data-act=catHide][data-k=${k}]`); await page.waitForTimeout(300);
    assert.ok((await st()).hiddenCats.includes(k), 'oculta');
    assert.ok(await page.locator(`[data-act=catHide][data-k=${k}]`).isVisible(), 'el bloque sigue abierto al repintar: no salta arriba de Ajustes');
    assert.ok(await page.evaluate(() => scrollY > 0), 'se queda en las partidas');
    await go('gastos');
    assert.equal(await page.locator(`#qf button.chip[value=${k}]`).count(), 0, 'oculta: no sale al apuntar');
    await go('ajustes');
    page.once('dialog', d => d.accept());
    await page.selectOption(`select[data-ch=catMerge][data-k=${k}]`, 'vida'); await page.waitForTimeout(300);
    assert.ok(!((await st()).customCats || {})[k], 'fusionada en Gastos de vida');
  });

  await ok('💡 Sugerir o avisar: desde la ayuda, guarda el borrador y abre el tema del foro ya relleno; también traducciones', async () => {
    await go('gastos'); await page.click('#helpBtn');
    await page.click('#helpPanel [data-fb]'); await page.waitForTimeout(200);
    assert.equal(await page.locator('#helpPanel h2').textContent(), '💡 Sugerir o avisar');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fb_text', 'listo para escribir');
    await page.click('#helpPanel [data-fbsend=mail]');
    assert.equal(await page.locator('#helpPanel').count(), 1, 'sin texto no se envía');
    await page.click('#helpPanel [data-fbk=fallo]');
    assert.match(await page.textContent('#fb_techtxt'), /pantalla gastos/);
    await page.fill('#fb_text', 'Falta el peaje de Tánger');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { window.open = u => { window.__opened = u; }; });
    await page.click('#setBtn'); await page.waitForTimeout(300);
    await page.click('main [data-fb]'); await page.waitForTimeout(200);
    assert.equal(await page.inputValue('#fb_text'), 'Falta el peaje de Tánger', 'el borrador sigue');
    await page.click('#helpPanel [data-fbsend=foro]'); await page.waitForTimeout(200);
    const u = new URL(await page.evaluate(() => window.__opened));
    assert.equal(u.pathname, '/new-topic');
    assert.equal(u.searchParams.get('category'), 'ideas-app-viajar');
    assert.match(u.searchParams.get('body'), /^Falta el peaje de Tánger\n\n---\nXeito Overland [\d.]+ · navegador · pantalla ajustes/);
    assert.equal(await page.locator('#helpPanel').count(), 0, 'se cierra al enviar');
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.sugerencia')), null, 'borrador borrado');
    await go('paises');
    assert.ok(await page.locator('main .src [data-fb=dato]').count() > 0, 'avisar de un dato en Países');
    // Traducción: pide el texto que se ve y el mensaje dice idioma y qué texto es (clave de locales/)
    await go('calendario'); await page.click('#helpBtn');
    await page.click('#helpPanel [data-fb]'); await page.waitForTimeout(200);
    assert.ok(await page.locator('#fb_seen').isHidden(), 'solo en Traducción');
    await page.click('#helpPanel [data-fbk=traduccion]');
    assert.equal(await page.textContent('#fb_textl'), 'Cómo debería decir');
    await page.fill('#fb_seen', 'Fecha de salida');
    await page.fill('#fb_text', 'Día de salida');
    await page.click('#helpPanel [data-fbsend=foro]'); await page.waitForTimeout(200);
    const tr = new URL(await page.evaluate(() => window.__opened));
    assert.equal(tr.searchParams.get('title'), 'Traducción: Día de salida');
    assert.match(tr.searchParams.get('body'), /^Sobre: Idioma es \(Español\) · texto actual «Fecha de salida» · clave cal\.start, hq\.calendario\.salida\.t\n\nDía de salida\n/);
  });

  await ok('flechas ↑ ↓: salen en las pantallas largas, llevan arriba y abajo y no tapan el menú; «↑ Índice» en la Ayuda completa', async () => {
    await go('ayuda');
    const vis = sel => page.locator(sel).isVisible();
    assert.ok(!await vis('#jump [data-to=up]') && await vis('#jump [data-to=down]'), 'arriba: solo ↓');
    await page.click('#jump [data-to=down]');
    await page.waitForFunction(() => document.documentElement.scrollHeight - scrollY - innerHeight < 4, null, {timeout: 8000}); // baja al final
    await page.waitForTimeout(200);
    assert.ok(await vis('#jump [data-to=up]') && !await vis('#jump [data-to=down]'), 'abajo: solo ↑');
    const [j, s] = await page.evaluate(() => [document.querySelector('#jump').getBoundingClientRect().bottom, document.querySelector('#secs').getBoundingClientRect().top]);
    assert.ok(j <= s, `encima del menú de abajo: ${j} > ${s}`);
    await page.click('#jump [data-to=up]');
    await page.waitForFunction(() => scrollY === 0, null, {timeout: 8000}); // sube al principio
    // al bajar se apartan para no tapar el texto; vuelven al parar
    await page.waitForTimeout(1000);
    await page.mouse.wheel(0, 600);
    await page.waitForFunction(() => document.querySelector('#jump').classList.contains('away'), null, {timeout: 2000});
    await page.waitForFunction(() => !document.querySelector('#jump').classList.contains('away'), null, {timeout: 3000});
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
    // por partes: «↑ Índice» del final de un apartado sube al índice
    await page.locator('#ay-gastos .ay-up').click(); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => Math.abs(document.getElementById('ay-indice').getBoundingClientRect().top) < 200), 'sube al índice');
    // pantalla corta: sin flechas
    await go('escenarios');
    if (await page.evaluate(() => document.documentElement.scrollHeight < 2 * innerHeight)) assert.ok(!await vis('#jump [data-to=down]') && !await vis('#jump [data-to=up]'));
  });

  await ok('mapa en el móvil: un dedo desplaza la página y dos mueven el mapa', async () => {
    if (ENGINE !== 'chromium') return; // los toques con varios dedos se simulan con el protocolo de Chromium
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
    await p.evaluate(async () => (await import('./js/maplibs.js')).loadMapLibs());
    await p.evaluate(() => window.L.Map.addInitHook(function () { window.__map = this; })); // para leer el centro del mapa
    await p.evaluate(() => { location.hash = '#mapa'; }); await p.waitForFunction(() => window.__map); await p.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(p);
    await p.evaluate(() => document.querySelector('#lmap').scrollIntoView({block: 'center'})); await p.waitForTimeout(300);
    const box = await p.locator('#lmap').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    const pane = () => p.evaluate(() => window.__map.getCenter().toString());
    const swipe = async fingers => {
      const pts = dy => fingers.map((dx, id) => ({x: x + dx, y: y + dy, id}));
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pts(0)});
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: pts(-15 * i)}); await p.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await p.waitForTimeout(400);
    };
    const [pane0, y0] = [await pane(), await p.evaluate(() => scrollY)];
    await swipe([0]);
    assert.equal(await pane(), pane0, 'un dedo no mueve el mapa');
    assert.ok(await p.evaluate(() => scrollY) > y0, 'un dedo desplaza la página');
    assert.ok(await p.locator('#lmap .map-hint.on').count(), 'avisa de usar dos dedos');
    assert.equal(await p.textContent('#lmap .map-hint'), 'Usa dos dedos para mover el mapa');
    const y1 = await p.evaluate(() => scrollY);
    await swipe([-40, 40]);
    assert.notEqual(await pane(), pane0, 'dos dedos mueven el mapa');
    assert.equal(await p.evaluate(() => scrollY), y1, 'con dos dedos la página no se mueve');
    await ctx.close();
  });

  await ok('apoya Xeito Overland: línea ☕ discreta, colores con código de apoyo (enlace) y sin conexión no falla', async () => {
    const code = (await readFile(join(ROOT, 'tests/fixtures/codigo-apoyo.txt'), 'utf8')).trim();
    const colores = () => page.evaluate(() => document.documentElement.dataset.colores || 'mar');
    await go('ajustes');
    await page.evaluate(async () => { const a = await import('./js/apoyo.js'); a.forget(); localStorage.removeItem('xo.colores'); a.DONATE.url = 'https://example.org/cafe'; a.DONATE.name = 'Prueba'; });
    // sin código: las gamas de apoyo no salen ni se anuncian (hasta tenerlo todo preparado) y se ve Mar
    await go('panel'); await go('ajustes');
    assert.equal(await page.locator('[data-act=colors]').count(), 0);
    assert.doesNotMatch(await page.textContent('#main'), /colores extra|Gracias a/);
    assert.equal(await colores(), 'mar');
    // línea al pie de cada pantalla (no en Ajustes), al final del todo y fuera de los bloques plegados
    assert.equal(await page.locator('.apoyo-pie').count(), 0, 'en Ajustes no: tiene su bloque');
    for (const tab of ['panel', 'gastos', 'ayuda']) {
      await go(tab);
      assert.equal(await page.locator('#main > .apoyo-pie').count(), 1, tab);
      assert.ok(await page.evaluate(() => document.querySelector('#main > .apoyo-pie').getBoundingClientRect().height < 80), `${tab}: una línea`);
    }
    // sin conexión: avisa y no abre nada
    // se guardan todos los avisos: uno de una actualización en segundo plano («Actualizado…») puede llegar justo después
    await page.evaluate(() => { window.e2eToasts = []; const el = document.querySelector('#toast');
      new MutationObserver(() => window.e2eToasts.push(el.textContent)).observe(el, {childList: true, characterData: true, subtree: true}); });
    await page.context().setOffline(true);
    await page.click('.apoyo-pie [data-act=donate]'); await page.waitForTimeout(200);
    assert.ok((await page.evaluate(() => window.e2eToasts)).some(x => /Sin conexión/.test(x)), 'avisa sin conexión');
    await page.context().setOffline(false);
    // no se puede quitar: sin ✕ ni casilla, y si un móvil la tenía quitada (versión anterior), vuelve a salir
    await page.evaluate(() => localStorage.setItem('xo.apoyo.pie', 'no')); await page.reload(); await page.waitForTimeout(800);
    await go('panel');
    assert.equal(await page.locator('#main > .apoyo-pie').count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.apoyo.pie')), null);
    assert.equal(await page.locator('.apoyo-pie button').count(), 1, 'solo «Invitar a un café»');
    // el enlace del autor aplica el código, lleva a Ajustes y desbloquea los colores; al volver a abrir siguen
    await page.goto(URL0 + '#apoyo=' + code); await page.waitForFunction(() => location.hash === '#ajustes', null, {timeout: 5000});
    await page.waitForSelector('#apoyo ~ .card', {timeout: 5000});
    assert.match(await page.textContent('#main'), /Gracias, Prueba/);
    await page.click('[data-act=colors][data-v=desierto]'); await page.waitForTimeout(200);
    assert.equal(await colores(), 'desierto');
    const bar = await page.evaluate(() => document.querySelector('meta[name=theme-color]').content);
    assert.ok(['#b4532a', '#0f1113'].includes(bar), bar);
    await page.reload(); await page.waitForTimeout(800);
    assert.equal(await colores(), 'desierto');
    await go('panel');
    assert.equal(await page.locator('.apoyo-pie').count(), 0, 'a quien apoya no se le ofrece');
    // un código falso no vale; quitar el código vuelve a Mar sin olvidar la elección
    await go('ajustes');
    await page.fill('[data-ch=apoyoCode]', code.slice(0, -3) + 'AAA'); await page.dispatchEvent('[data-ch=apoyoCode]', 'change'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#toast'), /no es válido/);
    await page.click('[data-act=apoyoForget]'); await page.waitForTimeout(200);
    assert.equal(await colores(), 'mar');
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.colores')), 'desierto');
    await page.evaluate(() => { localStorage.removeItem('xo.colores'); });
  });

  await ok('Xeito Pro apagada: código anónimo del móvil en Ajustes; un Pro de otro móvil no vale; encendida, la versión gratis limita los escenarios', async () => {
    await go('ajustes');
    const dev = await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId());
    assert.match(dev, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.ok((await page.textContent('#apoyo ~ .card')).includes(dev), 'el código del móvil se ve para mandarlo al autor');
    await page.reload(); await page.waitForTimeout(800);
    assert.equal(await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId()), dev, 'el mismo al volver a abrir');
    // Pro para otro móvil (firmado con una clave de prueba: aquí basta con que se rechace por el móvil antes que por la firma no)
    const why = await page.evaluate(async d => { const a = await import('./js/apoyo.js'); return a.problem('x.y', {v: 1, n: 'A', p: ['pro'], i: '2026-12-17', d}); }, dev === 'ABCD-2345' ? 'WXYZ-6789' : 'ABCD-2345');
    assert.equal(why, 'device');
    // apagada: crear escenarios no tiene límite
    await go('escenarios');
    const n0 = await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length);
    await page.click('[data-act=scnDup]'); await page.waitForTimeout(200); await go('escenarios');
    await page.click('[data-act=scnDup]'); await page.waitForTimeout(200); await go('escenarios');
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 2);
    // encendida (solo en la prueba): no deja pasar de 2 y avisa, sin borrar los que ya hay
    await page.evaluate(async () => (await import('./js/apoyo.js')).setProOn(true));
    await page.click('[data-act=scnDup]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#toast'), /versión gratis permite 2 escenarios/);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 2, 'no se quita ninguno');
    await page.evaluate(async () => { (await import('./js/apoyo.js')).setProOn(false); const m = await import('./js/model.js'); m.S.scenarios.splice(-2); m.S.active = m.S.scenarios[0].id; });
  });

  await ok('🔑 administrador: entra con la clave, ve la app como gratis o Pro, regala y anula códigos, Pro y aviso para todos, incidencias de GitHub, usuarios, técnico y sale', async () => {
    // clave de prueba: la pública de la app se cambia solo en esta página para no usar la de verdad
    await page.evaluate(async () => {
      const a = await import('./js/apoyo.js'), pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
      const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
      Object.assign(a.PUBLIC_KEY, {x: priv.x, y: priv.y}); a.forget(); a.leaveAdmin(); window.__priv = JSON.stringify(priv);
    });
    await go('ajustes');
    assert.equal(await page.locator('#admin').count(), 0, 'sin clave no sale');
    await page.evaluate(() => { const el = document.querySelector('[data-ch=apoyoCode]'); el.value = window.__priv; el.dispatchEvent(new Event('change', {bubbles: true})); });
    await page.waitForSelector('#admin', {timeout: 5000});
    assert.match(await page.textContent('#toast'), /Modo administrador/);
    const apoyo = () => page.evaluate(async () => { const a = await import('./js/apoyo.js'); a.setProOn(true); const r = {excel: a.has('excel'), esc: a.canAdd('escenarios', 5), colores: a.has('colores')}; a.setProOn(false); return r; });
    assert.deepEqual(await apoyo(), {excel: true, esc: true, colores: true}, 'administrador: todo');
    await page.click('[data-act=adminView][data-v=gratis]'); await page.waitForTimeout(200);
    assert.deepEqual(await apoyo(), {excel: false, esc: false, colores: false}, 'como usuario gratis');
    assert.equal(await page.locator('[data-act=adminView][data-v=gratis][aria-pressed=true]').count(), 1);
    await page.click('[data-act=adminView][data-v=pro]'); await page.waitForTimeout(200);
    assert.deepEqual(await apoyo(), {excel: true, esc: true, colores: true}, 'como usuario Pro');
    await page.click('[data-act=adminView][data-v=""]'); await page.waitForTimeout(200);
    // regalar Pro: sin código de móvil avisa; con el de este móvil queda en la lista, y pegando el anterior, ese se anulará
    await page.evaluate(async () => { const A = await import('./js/admin.js'); for (const g of A.gifts()) A.removeGift(g.id);
      window.__opened = []; window.open = u => { window.__opened.push(u); }; navigator.clipboard.writeText = async x => { window.__clip = x; }; });
    const gifts = () => page.evaluate(async () => (await import('./js/admin.js')).gifts());
    const dev = await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId());
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro');
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#toast'), /código del móvil/);
    assert.equal((await gifts()).length, 0);
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro'); await page.fill('#apoyo_dev', dev.toLowerCase().replace('-', ''));
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(500);
    const [first] = await gifts();
    assert.equal(first.n, 'Ana'); assert.equal(first.d, dev); assert.deepEqual(first.p, ['pro']);
    assert.match(first.link, /#apoyo=/);
    assert.match(await page.textContent('.admin-gifts'), /Ana.*Pro/);
    assert.match(await page.textContent('#admin ~ .card'), /Nada pendiente/);
    const old = first.link.split('#apoyo=')[1];
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro'); await page.fill('#apoyo_dev', dev); await page.fill('#apoyo_old', first.link);
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(500);
    const id = await page.evaluate(async c => (await import('./js/apoyo.js')).codeId(c), old);
    assert.equal((await gifts()).length, 2);
    assert.match(await page.textContent('.admin-gifts'), /se anulará al publicar/);
    assert.match(await page.textContent('#admin ~ .card'), /cambios sin publicar/);
    // lista: copiar el enlace, anular y quitar
    await page.click(`[data-act=adminGiftCopy][data-id="${(await gifts())[0].id}"]`); await page.waitForTimeout(200);
    await page.click(`[data-act=adminGiftRevoke][data-id="${(await gifts())[0].id}"]`); await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-act=adminGiftRevoke]').count(), 0, 'los dos se anularán');
    page.once('dialog', d => d.accept()); await page.click(`[data-act=adminGiftDel][data-id="${id}"]`); await page.waitForTimeout(200);
    assert.equal((await gifts()).length, 1);
    // para todos: Pro encendida y aviso; publicar copia el archivo entero y abre el editor de GitHub; descartar lo deja como estaba
    await page.click('[data-act=adminPro][data-v=true]'); await page.waitForTimeout(200);
    await page.fill('#admin_aviso', 'Frontera de prueba cerrada'); await page.check('#admin_grave');
    await page.click('[data-sub=adminNotice] button:not([type=button])'); await page.waitForTimeout(200);
    await page.click('[data-act=adminPublish]'); await page.waitForTimeout(300);
    const pub = await page.evaluate(() => ({clip: JSON.parse(window.__clip), opened: window.__opened.at(-1)}));
    assert.equal(pub.clip.pro, true);
    assert.deepEqual(pub.clip.aviso, {texto: 'Frontera de prueba cerrada', hasta: '', grave: true});
    assert.ok(pub.clip.anulados.includes(id));
    assert.match(pub.opened, /github\.com\/laranxo\/viajar\/edit\/main\/data\/pro\.json/);
    await page.click('[data-act=adminNoticeOff]'); await page.waitForTimeout(200);
    assert.equal(await page.inputValue('#admin_aviso'), '');
    await page.click('[data-act=adminDiscard]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#admin ~ .card'), /Nada pendiente/);
    // el aviso publicado sale arriba del Panel (en rojo si es grave) y no después de su fecha
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({aviso: {texto: 'Aviso para todos de prueba', grave: true}}));
    await go('panel');
    assert.match(await page.textContent('.aviso-todos.bad'), /Aviso para todos de prueba/);
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({aviso: {texto: 'Viejo', hasta: '2020-01-01'}}));
    await go('ajustes'); await go('panel');
    assert.equal(await page.locator('.aviso-todos').count(), 0);
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({}));
    await go('ajustes');
    // contenido: incidencia ya rellena (vacía avisa); y desde «Sugerir o avisar», también a GitHub
    await page.click('[data-sub=adminIssue] button'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#toast'), /país o el detalle/);
    await page.selectOption('#admin_ikind', 'pais'); await page.fill('#admin_ititle', 'Mauritania'); await page.fill('#admin_ibody', 'Fuente: prueba');
    await page.click('[data-sub=adminIssue] button'); await page.waitForTimeout(200);
    const issue = new URL(await page.evaluate(() => window.__opened.at(-1)));
    assert.equal(issue.pathname, '/laranxo/viajar/issues/new');
    assert.equal(issue.searchParams.get('title'), '[país nuevo] Mauritania');
    assert.ok(await page.locator('#admin ~ .card a[href$="/issues"]').count());
    await page.evaluate(async () => (await import('./js/feedback.js')).openFeedback('dato', 'Gasóleo en Marruecos'));
    await page.fill('#fb_text', 'Precio viejo'); await page.click('[data-fbsend=github]'); await page.waitForTimeout(200);
    const fbIssue = new URL(await page.evaluate(() => window.__opened.at(-1)));
    assert.equal(fbIssue.searchParams.get('labels'), 'dato dudoso');
    assert.match(fbIssue.searchParams.get('body'), /Gasóleo en Marruecos[\s\S]*Precio viejo/);
    // usuarios: con el contador de GoatCounter (simulado) salen las cifras; si no responde, la nota para activarlo
    if (await page.evaluate(async () => (await import('./js/stats.js')).statsCode())) {
      await page.route(/goatcounter\.com\/counter\//, r => r.request().url().includes('usuario-mes') ? r.abort() : r.fulfill({json: {count: r.request().url().includes('usuario-dia') ? '3' : '1,204'}}));
      await page.click('[data-act=adminCounts]'); await page.waitForTimeout(500);
      assert.match(await page.textContent('#admin ~ .card'), /Hoy 3 · esta semana 1204 · este mes —/);
      assert.match(await page.textContent('#admin ~ .card'), /Allow adding visitor counts/);
      await page.unroute(/goatcounter\.com\/counter\//);
    } else assert.match(await page.textContent('#admin ~ .card'), /no está activado/);
    // técnico: lleva a Conexiones (desplegado) y al registro de errores
    assert.match(await page.textContent('#admin ~ .card'), /Datos \d{4}-\d{2}-\d{2}/);
    await page.click('[data-act=adminGo][data-v=conexiones]'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.getElementById('conexiones').open), true);
    await page.click('[data-act=adminGo][data-v=movil]'); await page.waitForTimeout(300);
    await page.evaluate(async () => { const A = await import('./js/admin.js'); for (const g of A.gifts()) A.removeGift(g.id); });
    // el código Pro vale en este móvil y, anulado, ya no
    const r = await page.evaluate(async c => { const a = await import('./js/apoyo.js'); const ok = await a.useCode(c); a.setRevoked([a.codeId(c)]); const no = await a.useCode(c); a.setRevoked([]); a.forget(); return [ok.pro, no.error]; }, old);
    assert.deepEqual(r, [true, 'revoked']);
    // salir del modo administrador (con confirmación)
    page.once('dialog', d => d.accept());
    await page.click('[data-act=adminLeave]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#admin').count(), 0);
    assert.equal(await page.evaluate(async () => (await import('./js/apoyo.js')).isAuthor()), false);
    await page.evaluate(async k => Object.assign((await import('./js/apoyo.js')).PUBLIC_KEY, k), {x: 'YGZMIk8sC0CtKVIJuVmpXjhdoE7lwBK4Db6TEsexOc4', y: 'hqYsNX6IdkJptWIasogCinfZlZwO-b8oPBqFCjEYg1U'});
  });

  await ok('fotos en binario: las nuevas se guardan sin base64, las antiguas en base64 se pasan al leerlas y la copia sigue en base64', async () => {
    await go('gastos');
    const r = await page.evaluate(async () => {
      const store = await import('./js/store.js'), P = await import('./js/photos.js');
      const c = Object.assign(document.createElement('canvas'), {width: 2000, height: 1000});
      c.getContext('2d').fillRect(0, 0, 50, 50);
      const big = await new Promise(r => c.toBlob(r, 'image/png'));
      const small = await P.compress(big), bmp = await createImageBitmap(small);
      await P.putPhoto('e2e-new', small);
      const old = 'data:image/jpeg;base64,' + btoa('foto antigua');
      await store.set('img:e2e-old', old);
      const read = await P.getPhoto('e2e-old');
      const out = {
        type: small.type, w: bmp.width, h: bmp.height, newBin: (await store.get('img:e2e-new')).buf instanceof ArrayBuffer,
        oldText: await read.text(), oldNowBin: (await store.get('img:e2e-old')).buf instanceof ArrayBuffer,
        backup: await P.photosOf([{id: 'e2e-old', photo: true}, {id: 'e2e-new', photo: true}, {id: 'e2e-none', photo: false}])
      };
      P.showPhoto(small, 'prueba');
      return out;
    });
    assert.equal(r.type, 'image/jpeg');
    assert.deepEqual([r.w, r.h], [1280, 640], 'se reduce a 1280 px de lado');
    assert.ok(r.newBin, 'la nueva va en binario');
    assert.equal(r.oldText, 'foto antigua');
    assert.ok(r.oldNowBin, 'la antigua queda en binario tras leerla');
    assert.deepEqual(Object.keys(r.backup), ['e2e-old', 'e2e-new']);
    assert.equal(r.backup['e2e-old'], 'data:image/jpeg;base64,' + Buffer.from('foto antigua').toString('base64'));
    assert.match(r.backup['e2e-new'], /^data:image\/jpeg;base64,\/9j\//, 'la copia lleva el JPEG en base64');
    const img = page.locator('.photo-view img');
    await img.waitFor();
    assert.ok(await img.evaluate(i => i.decode().then(() => i.naturalWidth)) > 0, 'la foto se ve');
    await page.click('.photo-view');
    assert.equal(await page.locator('.photo-view').count(), 0);
    await page.evaluate(async () => { const P = await import('./js/photos.js'); await P.delPhoto('e2e-new'); await P.delPhoto('e2e-old'); });
  });
  await ok('idiomas: sale en el del móvil, se elige en Ajustes, cambia todo al momento (también los datos de los países), se recuerda y «Como el móvil» vuelve', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'en-GB'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    p.on('pageerror', e => errors.push(e.message));
    const look = async () => ({lang: await p.evaluate(() => document.documentElement.lang), h1: await p.textContent('main h1'),
      secs: await p.$$eval('#secs a', a => a.map(x => x.lastChild.textContent))});
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'en', h1: 'Settings', secs: ['Route', 'Trip', 'Money', 'Vehicle', 'Countries']});
    assert.match(await p.textContent('[data-ch=lang] option[value=""]'), /Same as the phone \(English\)/);
    await p.selectOption('[data-ch=lang]', 'fr'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'fr', h1: 'Réglages', secs: ['Itinéraire', 'Voyage', 'Argent', 'Véhicule', 'Pays']});
    assert.equal(await p.inputValue('[data-ch=lang]'), 'fr');
    await p.reload(); await p.waitForTimeout(500);
    assert.equal((await look()).h1, 'Réglages', 'se recuerda al volver a abrir');
    await p.goto(URL0 + '#gastos'); await p.waitForTimeout(400);
    assert.match(await p.textContent('main'), /Dépenses/);
    // los datos de los países también (data/db.fr.json); las unidades se traducen al enseñarlas
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pc = await p.textContent('main');
    assert.match(pc, /Taux de change officiel/);
    assert.doesNotMatch(pc, /Tipo de cambio oficial|Se actualiza automáticamente|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    // alemán (pedido por Manu 2026-12-17): la app y los datos de los países (data/db.de.json)
    await p.selectOption('[data-ch=lang]', 'de'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'de', h1: 'Einstellungen', secs: ['Route', 'Reise', 'Geld', 'Fahrzeug', 'Länder']});
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pd = await p.textContent('main');
    assert.match(pd, /Offizieller Wechselkurs/);
    assert.doesNotMatch(pd, /Tipo de cambio oficial|Taux de change officiel|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    // italiano (pedido por Manu 2026-12-17): la app y los datos de los países (data/db.it.json)
    await p.selectOption('[data-ch=lang]', 'it'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'it', h1: 'Impostazioni', secs: ['Percorso', 'Viaggio', 'Denaro', 'Veicolo', 'Paesi']});
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pi = await p.textContent('main');
    assert.match(pi, /Tasso di cambio ufficiale/);
    assert.doesNotMatch(pi, /Tipo de cambio oficial|Offizieller Wechselkurs|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    await p.selectOption('[data-ch=lang]', ''); await p.waitForTimeout(500);
    assert.equal((await look()).h1, 'Settings', '«Como el móvil» vuelve al inglés');
    await ctx.close();
  });
  await ok('móvil en vertical (360 px), en cada idioma: ninguna pantalla se sale a lo ancho, ni con todo desplegado y los menús ⋯ abiertos', async () => {
    // en el móvil, algo más ancho que la pantalla agranda la página y todo se mueve a los lados (Manu lo vio en v2.158.0 por el menú ⋯);
    // el francés, el inglés, el alemán y el italiano tienen textos más largos que el español: cada idioma, con el móvil en ese idioma
    const bad = [];
    for (const locale of ['es-ES', 'en-GB', 'fr-FR', 'de-DE', 'it-IT']) {
      const ctx = await browser.newContext({viewport: {width: 360, height: 780}, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale});
      const p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      p.on('pageerror', e => errors.push(e.message));
      for (const t of tabs) {
        await p.goto(URL0 + '#' + t); await p.waitForTimeout(400);
        bad.push(...await p.evaluate(([t, l]) => {
          document.querySelectorAll('details').forEach(d => { d.open = true; });
          // lo que se sale por la derecha sin estar dentro de algo que se desplaza o recorta (tablas anchas, mapa, pestañas)
          const inBox = e => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
          // también el texto que no cabe en su caja (no cuenta en su tamaño, pero sí ensancha la página)
          const right = e => { const r = e.getBoundingClientRect(), own = getComputedStyle(e).overflowX === 'visible' && !e.matches('input, textarea, select');
            return r.width ? r.left + Math.max(r.width, own ? e.scrollWidth : 0) : 0; };
          // y en la cabecera y el menú de abajo, ningún nombre cortado con «…» (los del francés son más largos)
          const cut = [...document.querySelectorAll('.bar, #tabs a, #secs a')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => `${l} ${t}: «${e.textContent.trim()}» cortado`);
          return [...document.querySelectorAll('main *')].filter(e => right(e) > 361 && !inBox(e))
            .slice(0, 3).map(e => `${l} ${t}: ${e.tagName.toLowerCase()}.${e.className} (${Math.round(right(e))} px)`).concat(cut);
        }, [t, locale]));
      }
      await ctx.close();
    }
    assert.deepEqual(bad, []);
  });
  await ok('privacidad: el Panel avisa una vez, sin ventanas, de lo que la app hace sola al abrir', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.settings.privacyNoted = false; delete S.settings.autoUpdate; delete S.settings.autoTrace; });
    await go('ajustes'); await go('panel');
    await page.waitForSelector('[data-act=privacyOk]');
    assert.match(await page.textContent('main'), /no descarga nada sola al abrir[\s\S]*Actualizar ahora[\s\S]*Ajustes › Privacidad/);
    await page.click('[data-act=privacyOk]'); await page.waitForTimeout(300);
    assert.equal(await page.$('[data-act=privacyOk]'), null);
    await go('ajustes'); await go('panel');
    assert.equal(await page.$('[data-act=privacyOk]'), null, 'no vuelve a salir'); // i18n: no
  });

  await ok('privacidad: el contador anónimo avisa una vez por periodo, sin cookies; la casilla lo apaga y en pruebas no envía nada', async () => {
    assert.equal(gc.length, 0, 'en localhost, nada en todo el recorrido');
    await go('ajustes');
    assert.ok(await page.isVisible('#privacidad'));
    assert.ok(await page.isChecked('[data-ch=statsOn]'), 'encendido de serie');
    // «Actualizar al abrir» y el recorrido real: APAGADOS de serie (Manu 2026-12-18); al volver la conexión no pide nada (A-18)
    assert.ok(!(await page.isChecked('[data-s=autoUpdate]'))); assert.ok(!(await page.isChecked('[data-s=autoTrace]')));
    await page.evaluate(async () => { await (await import('./js/online.js')).updateDone(); document.querySelector('#toast').textContent = ''; dispatchEvent(new Event('online')); }); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('#toast'), /Actualizando/, 'sin actualizar sola');
    await page.click('[data-s=autoUpdate]'); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.autoUpdate), true, 'se enciende en Ajustes'); // i18n: no
    await page.click('[data-s=autoUpdate]'); await page.waitForTimeout(200);
    await page.click('main .hq[data-hq="ajustes.privacidad"]');
    assert.match(await page.textContent('#helpPanel'), /GoatCounter/);
    await page.keyboard.press('Escape');
    const V = await page.evaluate(async () => (await import('./js/install.js')).VERSION);
    const send = () => page.evaluate(async () => (await import('./js/stats.js')).sendStats('laranxo.github.io')); // como en la web publicada
    const sent = () => gc.map(r => new URL(r.url()));
    await page.evaluate(() => localStorage.removeItem('xo.stats'));
    await send();
    assert.deepEqual(sent().map(u => u.searchParams.get('p')), ['usuario-dia', 'abierta-navegador', `version-${V}`, 'idioma-es', 'usuario-semana', 'usuario-mes']);
    assert.ok(sent().every(u => u.host === 'xeito-overland.goatcounter.com' && u.searchParams.get('e') === 'true'), 'código de la base, como evento');
    for (const r of gc) assert.equal((await r.allHeaders()).cookie, undefined, 'sin cookies');
    gc.length = 0; await send();
    assert.equal(gc.length, 0, 'el mismo día no repite');
    // la primera vez, el Panel lo cuenta en una línea (en la web publicada: aquí se simula con la misma función)
    assert.match(await page.evaluate(async () => String((await import('./js/netui.js')).statsNote('panel', 'laranxo.github.io'))), /cuenta de forma anónima/);
    assert.doesNotMatch(await page.textContent('#main'), /cuenta de forma anónima/, 'en localhost no sale');
    // la casilla lo apaga: nada aunque toque avisar, y se recuerda al volver a abrir
    await go('ajustes'); await page.uncheck('[data-ch=statsOn]'); await page.waitForTimeout(200);
    await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('xo.stats')); delete o.sent; localStorage.setItem('xo.stats', JSON.stringify(o)); });
    await send();
    assert.equal(gc.length, 0);
    await page.reload(); await page.waitForTimeout(800); await go('ajustes');
    assert.equal(await page.isChecked('[data-ch=statsOn]'), false);
    await page.check('[data-ch=statsOn]'); await page.waitForTimeout(300);
    assert.equal(gc.length, 0, 'en localhost, ni al volver a encenderla');
    await send();
    assert.equal(gc.length, 6, 'encendida, vuelve a contar');
    gc.length = 0;
    await page.evaluate(() => localStorage.removeItem('xo.stats'));
  });
  await ok('tablet y ordenador: menú a la izquierda, Panel, Mapa y Presupuesto a dos columnas y ⛶ a pantalla completa', async () => {
    const rect = sel => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height}; });
    const side = async (w, h) => {
      await page.setViewportSize({width: w, height: h}); await go('panel');
      const s = await rect('#secs'), m = await rect('#main');
      assert.ok(s.l === 0 && s.w < 120 && s.h >= h - 1, `${w}×${h}: menú en columna a la izquierda (${JSON.stringify(s)})`);
      assert.ok(m.l >= s.r, `${w}×${h}: la pantalla no queda debajo del menú`);
      const ys = await page.$$eval('#secs a', a => a.map(x => x.getBoundingClientRect().top));
      assert.ok(ys.every((y, i) => !i || y > ys[i - 1]), 'secciones una debajo de otra');
      const tabs = await page.$$eval('#tabs a', a => a.map(x => x.getBoundingClientRect().width));
      assert.ok(tabs.every(x => x < 200), `pestañas sin estirarse: ${tabs}`);
      for (const t of ['panel', 'mapa', 'ruta', 'presupuesto', 'gastos', 'vehiculo', 'paises', 'ajustes', 'ayuda']) {
        await go(t);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}×${h} ${t}: no se sale a lo ancho`);
      }
    };
    // tablet en vertical: menú a la izquierda, pero una sola columna (no cabe otra)
    await side(820, 1180);
    await go('panel');
    assert.ok((await rect('.cols2 > .c-side')).t >= (await rect('.cols2 > .c-top')).b, '820 px: el mapa va debajo, como en el móvil');
    // ordenador: dos columnas
    await side(1366, 768);
    await go('panel');
    let a = await rect('.cols2 > .c-top'), b = await rect('.cols2 > .c-side'), c = await rect('.cols2 > .c-rest');
    assert.ok(b.l >= a.r && c.l === a.l && c.t >= a.b, 'Panel: cifras y avisos a la izquierda, mapa a la derecha');
    await go('mapa');
    a = await rect('.cols2 > .c-top'); b = await rect('.cols2 > .c-side');
    assert.ok(b.r <= a.l && b.w > a.w, 'Mapa: el mapa a la izquierda y más ancho');
    assert.ok((await rect('#lmap')).h > 500, 'Mapa: tan alto como la ventana');
    // los títulos de la columna se pliegan uno a uno (la columna no es una tarjeta)
    assert.ok(await page.evaluate(async () => {
      const {foldParts} = await import('./js/fold.js'), q = document.querySelector('.hq[data-hq="mapa.sitios"]'), p = foldParts(q, document.querySelector('#main'));
      return !p.box && !p.body.some(e => e.querySelector?.('.hq[data-hq="mapa.paradas"]') || e.matches('h2'));
    }), 'plegar «Sitios útiles» no pliega «Paradas»');
    await go('presupuesto');
    a = await rect('.cols2 > .c-top'); c = await rect('.cols2 > .c-rest');
    assert.ok(c.l >= a.r && Math.abs(c.t - a.t) < 2, 'Presupuesto: tabla a la izquierda, hipótesis y avisos a la derecha');
    // ⛶: la tabla del presupuesto a pantalla completa; ✕ y Esc la devuelven
    const box = '.c-top .scroll.maxable';
    assert.equal(await page.textContent(`${box} > .maxb`), '⛶');
    await page.click(`${box} > .maxb`); await page.waitForTimeout(200);
    let r = await rect(box);
    assert.ok(r.l === 0 && r.t === 0 && r.w === 1366 && r.h === 768, `tabla a pantalla completa: ${JSON.stringify(r)}`);
    assert.equal(await page.textContent(`${box} > .maxb`), '✕');
    assert.ok(await page.evaluate(() => document.body.classList.contains('maxi-on')));
    await page.click(`${box} > .maxb`); await page.waitForTimeout(200);
    assert.ok((await rect(box)).w < 1366, '✕ la devuelve a su sitio');
    await page.click(`${box} > .maxb`); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    assert.ok((await rect(box)).w < 1366 && !(await page.evaluate(() => document.body.classList.contains('maxi-on'))), 'Esc también');
    // el mapa del Panel
    await go('panel');
    await page.click('.blk.maxable > .maxb'); await page.waitForTimeout(200);
    assert.ok((await rect('svg#map')).h > 600, 'mapa del Panel a pantalla completa');
    await page.keyboard.press('Escape');
    // móvil en horizontal (poco alto): el menú sigue abajo; en vertical, una columna y nada cambia
    await page.setViewportSize({width: 850, height: 400}); await go('panel');
    assert.ok((await rect('#secs')).t > 300, '850×400: menú abajo');
    await page.setViewportSize({width: 400, height: 850}); await go('panel');
    assert.ok((await rect('#secs')).t > 700, '400 px: menú abajo');
    assert.ok((await rect('.cols2 > .c-side')).t >= (await rect('.cols2 > .c-top')).b, '400 px: una columna');
    assert.deepEqual(errors, []);
  });
  await ok('si el móvil no puede leer los datos al abrir, la app no arranca vacía ni guarda encima, y «Reintentar» los trae', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
    // con la marca, toda lectura de IndexedDB falla (como cuando Safari pierde la conexión); escribir sí funciona
    await p.addInitScript(() => {
      if (!sessionStorage.e2eReadFail) return;
      const tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (s, mode) { if (mode !== 'readwrite') throw new DOMException('lectura', 'UnknownError'); return tx.call(this, s, mode); };
    });
    await p.goto(URL0 + '#hoy'); await p.waitForTimeout(500);
    const ids = () => p.evaluate(async () => (await import('./js/model.js')).S.expenses.map(e => e.id));
    await p.evaluate(async () => {
      const m = await import('./js/model.js');
      for (let i = 0; i < 5; i++) m.S.expenses.push({id: 'lect' + i, journal: m.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 10, cur: 'EUR', eur: 10});
      await m.save();
    });
    await p.evaluate(() => { sessionStorage.e2eReadFail = '1'; }); await p.reload(); await p.waitForTimeout(800);
    assert.ok((await p.textContent('main')).includes('No se han podido leer tus datos'), 'aviso en lugar de la app');
    assert.equal(await p.locator('main button').count(), 1);
    await p.evaluate(() => { delete sessionStorage.e2eReadFail; });
    await p.click('main button'); await p.waitForTimeout(800); // «Reintentar»
    assert.deepEqual((await ids()).filter(x => x.startsWith('lect')), ['lect0', 'lect1', 'lect2', 'lect3', 'lect4'], 'los datos siguen ahí');
    await ctx.close();
  });
  await ok('abierta en dos ventanas: la de antes deja de guardar y avisa, y «Usar aquí» vuelve a ella con todo al día', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
    await ctx.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
    const a = await ctx.newPage(), b = await ctx.newPage();
    const add = (p, id) => p.evaluate(async id => {
      const m = await import('./js/model.js');
      m.S.expenses.push({id, journal: m.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 10, cur: 'EUR', eur: 10});
      return m.save();
    }, id);
    const ids = p => p.evaluate(async () => (await import('./js/model.js')).S.expenses.map(e => e.id).filter(x => x.startsWith('VENT')));
    await a.goto(URL0 + '#hoy'); await a.waitForTimeout(500);
    assert.equal(await add(a, 'VENT_A'), true);
    await b.goto(URL0 + '#hoy'); await b.waitForTimeout(500); // se abre otra: A deja de guardar
    assert.ok(await a.locator('#otherWin').isVisible(), 'aviso en la ventana de antes');
    assert.ok(!(await b.locator('#otherWin').count()), 'la nueva funciona');
    assert.equal(await add(b, 'VENT_B'), true);
    assert.equal(await add(a, 'VENT_A2'), false, 'la de antes ya no guarda (antes borraba lo de la otra)');
    await a.click('#otherWin button'); await a.waitForTimeout(800); // «Usar aquí»
    assert.deepEqual(await ids(a), ['VENT_A', 'VENT_B'], 'con lo apuntado en la otra');
    assert.ok(await b.locator('#otherWin').isVisible(), 'y ahora la otra es la que avisa');
    await ctx.close();
  });
  await ok('si la app no termina de arrancar, a los 45 s lo dice con «Reintentar» y «Descargar mis datos»', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES', acceptDownloads: true});
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.xoWatchMs = 8000; }); // en vez de 45 s
    await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
    try {
      await p.goto(URL0 + '#hoy'); await p.waitForTimeout(600);
      await p.evaluate(async () => { const m = await import('./js/model.js'); m.S.vehicles[0].name = 'VIGILANTE'; m.S.settings.orsKey = 'CLAVE'; m.S.live.lastUpdate = 'VIG'; await m.save(); });
      await p.waitForTimeout(8000); // arrancó bien: el vigilante no dice nada
      assert.ok(!(await p.textContent('main')).includes('no termina de arrancar'));
      FAIL.add('js/i18n.js'); // un módulo que no llega: la app no puede arrancar
      await p.reload(); await p.waitForTimeout(9000);
      assert.match(await p.textContent('main'), /no termina de arrancar/);
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('main button:not(.pri)')]);
      const saved = JSON.parse(await readFile(await d.path(), 'utf8'));
      assert.equal(saved.vehicles[0].name, 'VIGILANTE', 'descarga lo guardado, tal cual');
      assert.equal(saved.settings.orsKey, '', 'sin la clave personal de OpenRouteService');
      assert.equal(saved.live?.lastUpdate, 'VIG', 'con lo de la red, que se guarda aparte (A-17)');
      assert.equal(saved.liveRev, undefined);
      FAIL.clear();
      await p.click('main button.pri'); await p.waitForSelector('main h1', {timeout: 10000}); // «Reintentar»
    } finally { FAIL.clear(); await ctx.close(); }
  });
  await ok('una copia o un GPX con código escondido no lo ejecutan (ids, nombres de capas y escenarios)', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage(), bad = [];
    p.on('pageerror', e => bad.push(e.message));
    await p.addInitScript(() => { let v; Object.defineProperty(window, 'L', {configurable: true, get: () => v, set(x) { v = x; x.Map.addInitHook(function () { window.__map = this; }); }}); });
    await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
    try {
      await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
      const evil = '"><img class=xss src=x onerror="window.__xss=1">';
      await p.evaluate(async evil => { // como si llegara en una copia: pasa por la misma puerta (useState)
        const m = await import('./js/model.js'), o = JSON.parse(JSON.stringify(m.S));
        const a = m.place((await import('./js/route.js')).stopsOf(m.scn())[0]); // junto a la primera parada: dentro del mapa
        o.scenarios[0].id = evil; o.active = evil; o.scenarios[0].name = evil;
        o.layers = [{name: evil, pts: [{lat: a.lat, lon: a.lon, name: evil}], lines: [[[a.lon, a.lat], [a.lon + .5, a.lat + .5]]]}];
        m.useState(o); await m.save();
      }, evil);
      await p.reload(); await p.waitForTimeout(800);
      await p.goto(URL0 + '#mapa'); await p.waitForTimeout(1500);
      // el mapa pinta en canvas: se abren a mano todas las etiquetas y, de una en una, todas las fichas
      const seen = await p.evaluate(() => { let n = 0, x = 0; window.__map.eachLayer(l => {
        const at = l.getCenter?.() || l.getLatLng?.(); if (!at) return;
        if (l.getTooltip?.()) { l.openTooltip(at); n++; }
        if (l.getPopup?.()) { l.openPopup(at); x += document.querySelectorAll('img.xss').length; }
      }); return [n, x, [...document.querySelectorAll('.leaflet-tooltip')].some(e => e.textContent.includes('img class=xss'))]; });
      assert.ok(seen[0] > 0 && seen[2], 'el nombre de la capa sale como texto en su etiqueta');
      assert.equal(seen[1], 0, 'ninguna ficha lo mete como HTML');
      for (const h of ['escenarios', 'panel', 'hoy']) { await p.goto(URL0 + '#' + h); await p.waitForTimeout(500); }
      assert.equal(await p.evaluate(() => window.__xss), undefined, 'no se ejecutó nada');
      assert.equal(await p.locator('img.xss').count(), 0, 'ni se coló como HTML');
      assert.deepEqual(bad, []);
    } finally { await ctx.close(); }
  });
  await ok('recordatorio de copia: sale en Panel y Hoy con apuntes sin copia, «Hacer copia» descarga y lo quita, y Ajustes dice la fecha', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES', acceptDownloads: true});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
    try {
      await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
      assert.equal(await p.locator('.bk-due').count(), 0, 'recién instalada, sin aviso');
      await p.evaluate(async () => {
        const m = await import('./js/model.js');
        for (let i = 0; i < 6; i++) m.S.expenses.push({id: 'copia' + i, journal: m.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 10, cur: 'EUR', eur: 10});
        await m.save();
      });
      await p.reload(); await p.waitForTimeout(600);
      assert.match(await p.textContent('.bk-due'), /Aún no tienes copia de seguridad de tus 6 apuntes/);
      await p.goto(URL0 + '#hoy'); await p.waitForTimeout(500);
      assert.equal(await p.locator('.bk-due').count(), 1, 'también en Hoy');
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('.bk-due [data-act=bkNow]')]);
      assert.match(d.suggestedFilename(), /^xeito-overland-\d{4}-\d\d-\d\d\.json$/);
      const file = JSON.parse(await readFile(await d.path(), 'utf8'));
      assert.equal(file.expenses.filter(e => e.id.startsWith('copia')).length, 6);
      await p.waitForTimeout(300);
      assert.equal(await p.locator('.bk-due').count(), 0, 'hecha la copia, el aviso se va');
      await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(500);
      assert.match(await p.textContent('main'), /Última copia: /);
      // «Más tarde» calla el aviso
      await p.evaluate(async () => { const m = await import('./js/model.js'); m.S.live.backup = null; await m.save(); });
      await p.goto(URL0 + '#panel'); await p.waitForTimeout(500);
      await p.click('.bk-due [data-act=bkLater]'); await p.waitForTimeout(300);
      assert.equal(await p.locator('.bk-due').count(), 0);
    } finally { await ctx.close(); }
  });
  await ok('coma decimal: «12,5» € y «55,3» l en Hoy, y «22,5» l/100 km en Vehículo se guardan tal cual, con teclado decimal', async () => {
    await go('hoy');
    assert.equal(await page.getAttribute('#q_amt', 'inputmode'), 'decimal');
    await page.fill('#q_amt', '12,5'); await page.click('.chip[value=vida]'); await page.waitForTimeout(400);
    await page.fill('#q_amt', '70,40'); await page.click('.chip[data-fuel]'); await page.waitForTimeout(200);
    await page.fill('#q_l', '55,3'); await page.click('.chip[data-fuel]'); await page.waitForTimeout(400);
    const last = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.slice(-2).map(e => [e.amount, e.liters ?? null]));
    assert.deepEqual(last, [[12.5, null], [70.4, 55.3]], 'antes se guardaban 125 y 553');
    await go('vehiculo');
    const cons = page.locator('input[data-k=cons]');
    assert.equal(await cons.getAttribute('inputmode'), 'decimal', 'teclado numérico también en Vehículo (C-03)');
    const old = await cons.inputValue();
    await cons.fill('22,5'); await cons.dispatchEvent('change'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.vehicle.cons), 22.5);
    await page.locator('input[data-k=cons]').fill(old); await page.locator('input[data-k=cons]').dispatchEvent('change'); await page.waitForTimeout(300);
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.expenses.splice(-2); await m.save(); });
  });
  await ok('cargar cada ruta base en Ruta: las etapas con sus noches cuadran con los días por país, sin aviso', async () => {
    await go('ruta');
    const ids = await page.locator('#preset option').evaluateAll(o => o.map(x => x.value).filter(Boolean));
    assert.ok(ids.length >= 15);
    for (const id of ids) {
      await page.selectOption('#preset', id); await page.waitForTimeout(250);
      assert.equal(await page.locator('[data-act=daysFromStages]').count(), 0, `${id}: sale «Usar los días de las etapas»`);
    }
    // si cambias tú los días, sí avisa, y el botón lo arregla
    const d = page.locator('input[data-ch=days]').first();
    await d.fill('40'); await d.dispatchEvent('change'); await page.waitForTimeout(300);
    assert.equal(await page.locator('[data-act=daysFromStages]').count(), 1, 'tus días no cuadran: avisa');
    await page.click('[data-act=daysFromStages]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('[data-act=daysFromStages]').count(), 0);
  });
  await ok('cambios en las fichas de seguridad: franja en En ruta y en el Panel, «Visto» y página pública de avisos', async () => {
    const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    // los países de la ruta que dejaron las pruebas anteriores: el primero (sale en el Panel) y el del último tramo (siempre queda en En ruta)
    const [first, last] = await page.evaluate(async () => { const m = await import('./js/model.js'), c = await import('./js/calc.js'), R = c.compute(m.scn()); return [R.crossed[0], R.legs.at(-1).B.country]; });
    assert.ok(first !== 'AL' && last !== 'AL', 'Albania se usa solo para la página pública');
    const feed = {v: 1, at: new Date().toISOString(), c: {
      [first]: {maec: {d: day(2), h: 'a', u: 'https://www.exteriores.gob.es/m'}, fcdo: {d: day(1), n: 'New information about demonstrations in Rabat.', u: 'https://www.gov.uk/foreign-travel-advice/x'}},
      AL: {us: {d: day(3), l: 3, u: 'https://travel.state.gov/al'}}}};
    feed.c[last] = {...feed.c[last], us: {d: day(0), l: 2, u: 'https://travel.state.gov/x'}};
    const url = 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/seguridad.json';
    await page.route(url, r => r.fulfill({contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(feed)}));
    await go('enruta');
    assert.ok(await page.evaluate(async () => (await import('./js/weathernet.js')).updateSecurity()), 'llega el archivo');
    await go('panel'); await go('enruta');
    // En ruta: los países que quedan desde donde vas (las pruebas anteriores te dejan en un tramo u otro; España, a la vuelta, siempre queda)
    const strip = page.locator('main .warn:has-text("Cambios en la seguridad")');
    assert.match(await strip.textContent(), /EE\. UU\. ha revisado su recomendación.*nivel 2 de 4/);
    await go('panel'); // el Panel: todos los países del viaje
    assert.match(await page.textContent('main'), /Reino Unido ha cambiado su ficha.*demonstrations in Rabat/);
    assert.match(await page.textContent('main'), /el MAEC ha cambiado su ficha/);
    const n = await page.locator('main [data-act=secSeen]').count();
    await page.locator('main [data-act=secSeen]').first().click(); await page.waitForTimeout(300);
    assert.equal(await page.locator('main [data-act=secSeen]').count(), n - 1, '«Visto» quita ese aviso');
    await go('ajustes');
    await page.locator('input[data-s=usAlerts]').uncheck(); await page.waitForTimeout(300);
    await go('panel');
    assert.doesNotMatch(await page.textContent('main'), /EE\. UU\. ha revisado/, 'sin la recomendación de EE. UU.');
    await go('ajustes'); await page.locator('input[data-s=usAlerts]').check(); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    // la página pública (avisos/): todos los países, el más grave primero
    const pub = await browser.newPage({serviceWorkers: 'block', locale: 'es-ES'});
    await pub.route(u => !u.href.startsWith(URL0) && u.href !== url, r => r.abort());
    await pub.route(url, r => r.fulfill({contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify(feed)}));
    await pub.goto(URL0 + 'avisos/index.html'); await pub.waitForSelector('#lista section');
    const nc = Object.keys(feed.c).length, names = await pub.locator('#lista h2').allTextContents();
    assert.equal(names.length, nc);
    assert.equal(names[0], 'Albania', 'lo más grave (nivel 3) arriba');
    assert.match(await pub.textContent('#lista'), /nivel 3 de 4, reconsiderar el viaje/);
    assert.match(await pub.textContent('#estado'), new RegExp(`${nc} países con cambios recientes`));
    await pub.close();
    await page.unroute(url);
  });
  await ok('sin errores de JavaScript en todo el recorrido', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close(); hf.close();
}
