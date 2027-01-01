// Pruebas de pantalla: Mapas y relieve sin conexión, y listas por país en Fuentes.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CDN_FAIL, DL_HITS, HF0, HF_INDEX, HITS, MAPS, MAP_INDEX, SHOTS, URL0, assert, browser, conn, engine, errors, go, ok, page, until} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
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

  await ok('mapa propio: con datos móviles pregunta antes de una descarga grande, y decir que no no baja nada', async () => {
    await page.evaluate(async url => { const {S} = await import('./js/model.js'); S.settings.mapsUrl = url; }, HF0 + 'resolve/main');
    HF_INDEX.maps = MAP_INDEX.replace(/"bytes":6655494/, '"bytes":66554940'); // Andorra, como si ocupara 67 MB
    const asked = [], no = d => { asked.push(d.message()); d.dismiss(); };
    page.on('dialog', no);
    try {
      await go('panel'); await go('mapa'); await page.waitForSelector('[data-act=mapGet][data-c=AD]', {state: 'attached', timeout: 10000});
      const n = HITS.resolve;
      await conn('cellular'); await page.evaluate(() => document.querySelector('[data-act=mapGet][data-set=maps][data-c=AD]').click()); await page.waitForTimeout(500);
      assert.equal(asked.length, 1); assert.match(asked[0], /datos móviles.*67 MB/);
      assert.equal(HITS.resolve, n, 'no ha bajado nada');
      assert.ok(await page.locator('[data-act=mapGet][data-set=maps][data-c=AD]').isEnabled());
      await conn('wifi'); await page.evaluate(() => document.querySelector('[data-act=mapGet][data-set=maps][data-c=AD]').click()); await page.waitForTimeout(500);
      assert.equal(asked.length, 1, 'con wifi no pregunta');
    } finally { HF_INDEX.maps = null; await conn(''); page.off('dialog', no); }
  });

  await ok('mapa propio: solo se ponen en el mapa las zonas que se ven, en Planificar y en Navegar, y cambian al moverlo', async () => {
    const idx = JSON.parse(MAP_INDEX), far = 60; // 60 zonas lejos de la ruta (Asia), como al añadir países
    for (let i = 0; i < far; i++) idx.countries[`ZZ-${i}`] = {name: `Lejos ${i}`, country: 'ZZ', file: `ZZ-${i}.pmtiles`, bytes: 1e6, maxzoom: 6, bbox: [90 + i, 20, 91 + i, 40]};
    const layers = () => page.$$eval('.leaflet-tile-pane > .leaflet-layer', l => l.length);
    const zoom = async (k, n) => { for (let i = 0; i < n && await page.$(`.leaflet-control-zoom-${k}:not(.leaflet-disabled)`); i++) { await page.$eval(`.leaflet-control-zoom-${k}`, b => b.click()); await page.waitForTimeout(350); } }; // sin ratón: en WebKit, el menú de capas abierto lo tapa
    try {
      HF_INDEX.maps = JSON.stringify(idx);
      await page.evaluate(async () => { (await import('./js/model.js')).S.settings.mapBase = 'own'; await (await import('./js/basemap.js')).mapIndex(); });
      await go('panel'); await go('mapa'); await page.waitForSelector('.leaflet-tile-pane > .leaflet-layer', {state: 'attached', timeout: 10000});
      const near = await layers();
      assert.ok(near > 0 && near < 10, `Planificar: ${near} capas`); // i18n: no
      assert.match(await page.textContent('.leaflet-control-attribution'), /OpenStreetMap/, 'los créditos, a la vista');
      await zoom('out', 12);
      assert.ok(await layers() >= far, `con el mundo a la vista, todas: ${await layers()}`); // i18n: no
      const z = await page.$$eval('.leaflet-tile-pane > .leaflet-layer', l => l.map(x => +x.style.zIndex));
      // MA-N está descargado: encima de las que se leen de la red, se viera cuando se viera
      assert.equal(new Set(z).size, z.length, 'cada zona con su sitio'); // i18n: no
      assert.ok(z[0] === Math.max(...z) && z[0] > far + 3, `la descargada, encima: ${z}`); // i18n: no
      await zoom('in', 7);
      assert.ok(await layers() < 10, `al acercarse, solo las cercanas: ${await layers()}`); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=driveOn]');
      await page.waitForSelector('.navi .leaflet-tile-pane > .leaflet-layer', {state: 'attached', timeout: 10000});
      assert.ok(await layers() < 10, `Navegar: ${await layers()} capas`); // i18n: no
      await page.click('[data-act=driveOff]');
    } finally { HF_INDEX.maps = null; await page.evaluate(async () => { await (await import('./js/basemap.js')).mapIndex(); }); }
    assert.deepEqual(errors, []);
  });

  await ok('satélite sin clave de Esri: no sale en el selector y, si era el fondo elegido, se ve otro mapa', async () => {
    const prev = await page.evaluate(async () => { const {S} = await import('./js/model.js'), b = S.settings.mapBase; S.settings.mapBase = 'sat'; return b; });
    try {
      await go('panel'); await go('mapa');
      await page.waitForSelector('.leaflet-tile-pane > .leaflet-layer', {state: 'attached', timeout: 10000});
      const names = await page.$$eval('.leaflet-control-layers-base label', l => l.map(x => x.textContent.trim()));
      assert.ok(names.length >= 3 && !names.some(n => /Esri/.test(n)), names.join(' · '));
      assert.equal(await page.$$eval('.leaflet-control-layers-base input:checked', i => i.length), 1, 'hay un fondo puesto');
    } finally { await page.evaluate(async b => { (await import('./js/model.js')).S.settings.mapBase = b; }, prev); }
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

  await ok('Navegar pregunta una vez por viaje por los mapas que faltan: una línea, la lista al tocar, y se va al salir', async () => {
    // Marruecos norte ya está descargado; el sur se publica con el mismo archivo y la ruta de prueba lo pisa
    MAPS['MA-S'] = MAPS['MA-N'];
    const all = JSON.parse(MAP_INDEX), mk = (name, country, bbox) => ({...all.countries['MA-N'], name, country, bbox, file: 'MA-S.pmtiles'});
    all.countries['MA-S'] = mk('Marruecos sur (Agadir, Uarzazat; prueba)', 'MA', [-13.2, 27.6, -1, 31]);
    all.countries['MA-X'] = mk('Marruecos lejos (prueba)', 'MA', [40, 0, 41, 1]);
    HF_INDEX.maps = JSON.stringify(all);
    const ask = () => page.evaluate(async () => { await (await import('./js/mapask.js')).askMaps(); });
    const seen = () => page.isVisible('#ask');
    let active = null; // aquí y no en la página: en WebKit, ir a otro # puede recargarla
    try {
      active = await page.evaluate(async () => { const B = await import('./js/basemap.js'), {S, DB, newScenario, save} = await import('./js/model.js'), was = S.active; await B.mapIndex();
        const id = n => DB.places.find(p => p.country === 'MA' && p.name.startsWith(n)).id, sc = newScenario(null);
        sc.name = 'Mapas e2e'; sc.legs = [{a: id('Marrakech'), b: id('Agadir'), terrain: 'convencional', km: null, toll: null, ferryEur: null}]; S.scenarios.push(sc); S.active = sc.id; await save(); return was; });
      const miss = () => page.evaluate(async () => { const [{missingMaps}, {compute}, {scn}] = await Promise.all(['mapask', 'calc', 'model'].map(m => import(`./js/${m}.js`))); return (await missingMaps(compute(scn()))).map(x => x[0]); });
      assert.deepEqual(await miss(), ['MA-S'], 'solo la zona que pisa la ruta y no está guardada');
      // por el Panel: ir a #mapa estando ya en #mapa recarga la página, y el WebKit de las pruebas (sin disco, como en
      // navegación privada) pierde entonces los mapas guardados. Que en uno normal siguen ahí lo mira la prueba siguiente.
      await go('panel'); await go('mapa');
      // en la lista, la zona del país que la ruta no pisa lo dice, y la otra no; el botón de la ruta tampoco la cuenta
      await page.waitForSelector('#ownmaps li.mz:has([data-c=MA-X])', {state: 'attached', timeout: 9000});
      const row = c => page.textContent(`#ownmaps li.mz:has([data-c=${c}])`);
      assert.match(await row('MA-X'), /fuera de tu ruta/); assert.doesNotMatch(await row('MA-S'), /fuera de tu ruta/);
      await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForTimeout(1800);
      assert.equal(await seen(), false, 'al abrir el roadbook, nada');
      await page.click('.mapmodes [data-act=mapPlan]'); await page.click('.mapmodes [data-act=driveOn]');
      await page.waitForSelector('#ask:not([hidden])', {timeout: 9000});
      const txt = (await page.textContent('#ask summary')).trim();
      assert.equal(txt, '🗺️ Te falta 1 mapa de tu ruta para ir sin cobertura');
      assert.match(await page.textContent('#ask [data-ask=get]'), /^Descargar · [\d,.]+ MB$/);
      assert.equal(await page.isVisible('#ask li'), false, 'la lista, plegada');
      await page.click('#ask summary'); assert.match(await page.textContent('#ask li'), /^Marruecos sur [\d,.]+ MB$/, 'nombre corto, sin ciudades'); // i18n: no
      // con una hoja abierta abajo (⋯), la pregunta pasa arriba y no la tapa
      const box = sel => page.$eval(sel, e => { const {top, bottom} = e.getBoundingClientRect(); return {top, bottom}; });
      assert.ok((await box('#ask')).top > 400, 'abajo, sin hoja');
      await page.click('.drive-top details.smenu > summary'); await page.waitForTimeout(200);
      if (SHOTS) await page.screenshot({path: `${SHOTS}/aviso-con-hoja.png`});
      assert.ok((await box('#ask')).bottom <= (await box('.drive-top details.smenu .menu')).top, 'no tapa la hoja');
      await page.click('.drive-top .sheet-x');
      await page.click('[data-act=driveOff]'); assert.equal(await seen(), false, 'al salir de Navegar se quita');
      await ask(); assert.equal(await seen(), true, 'sin contestar, se vuelve a preguntar');
      await page.evaluate(() => { dispatchEvent(new Event('online')); }); await page.waitForTimeout(200); assert.equal(await seen(), true, 'un corte de cobertura no se la lleva');
      await page.click('#ask [data-ask=no]'); await ask(); assert.equal(await seen(), false, 'contestada, una vez por viaje');
      // con datos móviles y mapas grandes pregunta ahí mismo: un confirm() sacaría de pantalla completa, y de Navegar, en Android
      const small = HF_INDEX.maps, fresh = () => page.evaluate(async () => { await (await import('./js/basemap.js')).mapIndex(); localStorage.removeItem('xo.mapas'); });
      const big = JSON.parse(small); big.countries['MA-S'].bytes = 90e6; HF_INDEX.maps = JSON.stringify(big);
      await fresh(); await conn('cellular'); await ask(); await page.click('#ask [data-ask=get]');
      assert.match(await page.textContent('#ask'), /datos móviles.*90 MB/); assert.ok(await page.isVisible('#ask [data-ask=yes]'));
      await page.click('#ask [data-ask=no]'); assert.equal(await seen(), false);
      HF_INDEX.maps = small; await conn(''); await fresh();
      // sin cobertura antes de preguntar: lo dice, y al volver ofrece descargar
      await page.evaluate(() => localStorage.removeItem('xo.mapas'));
      await page.context().setOffline(true); await page.waitForSelector('#ask:not([hidden])', {timeout: 5000});
      assert.match(await page.textContent('#ask'), /Sin cobertura: te falta 1 mapa/); assert.equal(await page.$('#ask [data-ask=get]'), null, 'sin red no ofrece descargar');
      await page.context().setOffline(false); await page.waitForSelector('#ask [data-ask=get]', {timeout: 5000});
      await page.click('#ask [data-ask=get]');
      await page.waitForFunction(() => /No se pudo descargar|1 mapa descargado/.test(document.querySelector('#toast').textContent), null, {timeout: 30000});
      assert.match(await page.textContent('#toast'), /1 mapa descargado: ya lo tienes sin cobertura/); assert.equal(await seen(), false);
      assert.deepEqual(await miss(), []);
      await page.evaluate(async () => (await import('./js/basemap.js')).removeMap({file: 'MA-S.pmtiles'}));
      await ask(); assert.equal(await seen(), true, 'si borras el mapa, vuelve a preguntar'); await page.click('#ask [data-ask=no]');
    } finally {
      HF_INDEX.maps = null; delete MAPS['MA-S']; await page.context().setOffline(false);
      await page.evaluate(async active => { const {S, save} = await import('./js/model.js'), B = await import('./js/basemap.js'); S.scenarios = S.scenarios.filter(s => s.name !== 'Mapas e2e'); if (active) S.active = active; localStorage.removeItem('xo.mapas'); await B.removeMap({file: 'MA-S.pmtiles'}); await B.mapIndex(); await save(); }, active);
      await page.evaluate(async () => (await import('./js/events.js')).render());
    }
    assert.deepEqual(errors, []);
  });

  await ok('un mapa guardado sigue en el móvil tras recargar y tras cerrar y abrir la app (navegador normal, con disco)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'xeito-')), opts = {serviceWorkers: 'block', locale: 'es-ES'};
    const open = async () => { const ctx = await engine.launchPersistentContext(dir, opts), p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(HF0) && u.protocol !== 'blob:', r => r.abort());
      await p.goto(URL0 + '#mapa'); await p.waitForSelector('.mapmodes'); return {ctx, p}; };
    const saved = p => p.evaluate(async () => { const c = await caches.open('xeito-maps-v1'), r = await c.match('maps/MA-N.pmtiles'); return {maps: await (await import('./js/basemap.js')).savedMaps(), size: r ? (await r.blob()).size : 0}; });
    const want = {maps: ['MA-N'], size: MAPS['MA-N'].length};
    let a = await open();
    try {
      await a.p.evaluate(async url => { const {S} = await import('./js/model.js'), B = await import('./js/basemap.js'); S.settings.mapsUrl = url; await B.downloadMap((await B.mapIndex()).countries['MA-N']); }, HF0 + 'resolve/main');
      assert.deepEqual(await saved(a.p), want, 'descargado');
      await a.p.reload(); await a.p.waitForSelector('.mapmodes'); assert.deepEqual(await saved(a.p), want, 'tras recargar');
      await a.ctx.close(); a = await open(); assert.deepEqual(await saved(a.p), want, 'tras cerrar y abrir la app');
    } finally { await a.ctx.close(); await rm(dir, {recursive: true, force: true}); }
  });

  await ok('avisos breves: dos líneas como mucho y a lo ancho; lo largo, con «Ver todo»', async () => {
    const say = m => page.evaluate(async m => { (await import('./js/util.js')).toast(m); const r = document.querySelector('#toast'), p = r.querySelector('span'); return {h: p.clientHeight / parseFloat(getComputedStyle(p).lineHeight || 0) || p.clientHeight / 24, w: r.getBoundingClientRect().width / innerWidth, all: !!r.querySelector('button')}; }, m);
    assert.equal((await say('Guardado.')).all, false);
    const long = 'Descargado: ' + 'Andalucía oriental y Murcia (Málaga, Granada, Almería), '.repeat(8), x = await say(long);
    assert.ok(x.all && x.w > 0.8 && x.h < 2.7, JSON.stringify(x));
    // con botón propio («Avisar»), que estrecha el texto: nada queda cortado sin «Ver todo»
    const cut = await page.evaluate(async () => { (await import('./js/util.js')).toast('⚠ Algo ha fallado (Failed to fetch). Queda apuntado en Ajustes', {kind: 'fallo', about: 'x', label: 'Avisar'});
      const el = document.querySelector('#toast'), p = el.querySelector('span'); return {over: p.scrollHeight > p.clientHeight + 2, n: el.querySelectorAll('button').length}; });
    assert.equal(cut.n, cut.over ? 2 : 1, JSON.stringify(cut)); await say(long);
    const before = await page.$eval('#toast', e => e.clientHeight);
    await page.click('#toast button'); assert.equal(await page.textContent('#toast button'), 'Cerrar');
    assert.ok(await page.$eval('#toast', e => e.clientHeight) > before * 2, 'entero'); // i18n: no
    await page.click('#toast button'); assert.equal(await page.isVisible('#toast'), false);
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

  await ok('mapa que se cierra a medio pintar o con el relieve sin llegar: ningún error sin capturar', async () => {
    const n = errors.length;
    const made = await page.evaluate(async () => {
      const L = await (await import('./js/maplibs.js')).loadMapLibs(), {reliefLayer} = await import('./js/basemap.js'), {S} = await import('./js/model.js');
      const box = () => { const d = document.createElement('div'); d.style.cssText = 'width:300px;height:300px'; document.body.append(d); return d; };
      // un trazo cambia (repintado pedido), el mapa se mueve (repinta en el acto) y se quita, todo en el mismo fotograma
      const a = box(), m = L.map(a, {renderer: L.canvas()}).setView([34, -5], 6), line = L.polyline([[34, -5], [35, -6]]).addTo(m);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      line.setStyle({color: 'red'}); m.setView([34.5, -5.5], 7, {animate: false}); m.remove(); a.remove();
      // relieve publicado en el índice cuyo archivo no llega
      const old = S.settings.reliefUrl, b = box(); S.settings.reliefUrl = 'https://relieve.invalid/';
      const r = L.map(b).setView([34, -5], 6), layer = await reliefLayer(L, {countries: {'MA-N': {file: 'MA-N.pmtiles', maxzoom: 6, bbox: [-10, 30, 0, 37]}}}, 'tilePane');
      let tiles = 0; const add = L.GridLayer.prototype._addTile; L.GridLayer.prototype._addTile = function (...x) { tiles++; return add.apply(this, x); };
      layer.addTo(r); L.GridLayer.prototype._addTile = add; S.settings.reliefUrl = old;
      await new Promise(ok => setTimeout(ok, 1500)); r.remove(); b.remove();
      return tiles;
    });
    assert.ok(made > 0, 'pide teselas de relieve');
    assert.deepEqual(errors.slice(n), []);
  });

  await ok('zona de mapa y de relieve que no llega a la primera (mala cobertura): sale al volver la conexión, sin cerrar el mapa', async () => {
    const n = errors.length; let down = true;
    await page.route(/^https:\/\/zona\.invalid\//, async r => { // la misma zona de prueba, en otra dirección que se corta y vuelve
      if (down) return r.abort();
      const u = new URL(r.request().url()), f = await fetch(HF0 + u.pathname.slice(1).replace('corte', 'MA-N'), {headers: {range: r.request().headers().range || ''}});
      return r.fulfill({status: f.status, headers: {'access-control-allow-origin': '*', 'content-type': 'application/octet-stream', 'content-range': f.headers.get('content-range') || ''}, body: Buffer.from(await f.arrayBuffer())});
    });
    const seen = (id, sel) => page.evaluate(([id, sel]) => document.querySelectorAll(`#${id} ${sel}`).length, [id, sel]);
    await page.evaluate(async () => {
      const L = await (await import('./js/maplibs.js')).loadMapLibs(), b = await import('./js/basemap.js'), {S} = await import('./js/model.js');
      const old = [S.settings.mapsUrl, S.settings.reliefUrl], idx = {countries: {'MA-C': {file: 'corte.pmtiles', maxzoom: 6, bbox: [-10, 30, 0, 37]}}}; // otro nombre: el MA-N ya está descargado
      S.settings.mapsUrl = 'https://zona.invalid/resolve/main/'; S.settings.reliefUrl = 'https://zona.invalid/relieve/resolve/main/';
      window.__z = {}; b.RETRY.every = 500;
      window.__colors = () => Math.max(0, ...[...document.querySelectorAll('#zmap canvas')].filter(c => c.width).map(c => { // colores distintos en el mapa: 1, liso
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; 
        // solo lo ya pintado: una tesela en marcha es transparente (y más pequeña), y contaba como otro color
        return new Set(Array.from({length: 400}, (_, i) => d.slice(i * 640, i * 640 + 4)).filter(p => p[3]).map(p => p.join())).size; }));
      for (const [id, make] of [['zmap', () => b.ownBaseLayer(L, idx)], ['zrel', () => b.reliefLayer(L, idx, 'tilePane')]]) {
        const d = document.createElement('div'); d.id = id; d.style.cssText = 'width:300px;height:300px'; document.body.append(d);
        window.__z[id] = L.map(d).setView([34, -5], 6); (await make()).addTo(window.__z[id]);
      }
      [S.settings.mapsUrl, S.settings.reliefUrl] = old;
    });
    await page.waitForTimeout(1500);
    assert.equal(await seen('zrel', 'img[src^="blob:"]'), 0, 'sin red no hay relieve');
    assert.ok(await page.evaluate(() => window.__colors()) <= 1, 'ni mapa');
    down = false; // sin mover el mapa: lo vuelve a pedir solo
    await until(() => document.querySelectorAll('#zrel img[src^="blob:"]').length > 0);
    await until(() => window.__colors() > 1);
    // un corte después no borra lo pintado
    const kept = await seen('zrel', 'img[src^="blob:"]'); down = true;
    await page.evaluate(() => Object.values(window.__z).forEach(m => m.panBy([40, 0], {animate: false}))); await page.waitForTimeout(1500);
    assert.ok(await seen('zrel', 'img[src^="blob:"]') >= kept && await page.evaluate(() => window.__colors()) > 1, 'lo pintado sigue');
    await page.evaluate(() => Object.entries(window.__z).forEach(([id, m]) => { m.remove(); document.getElementById(id).remove(); }));
    await page.evaluate(async () => { (await import('./js/basemap.js')).RETRY.every = 10e3; }); await page.unroute(/^https:\/\/zona\.invalid\//);
    assert.deepEqual(errors.slice(n), []);
  });

  await ok('mapas sin conexión: el detallado por países (orden del idioma, los de tu ruta abiertos, se pliegan durante la visita), «Descargar las de mi ruta», la misma fila en el ligero y nombres paralelos', async () => {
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
    await page.evaluate(async () => (await import('./js/events.js')).render()); await page.waitForTimeout(1500);
    assert.deepEqual((await sums()).map(x => x[1]), [true, false, false], 'al repintar la pantalla, cada país sigue como lo dejaste');
    assert.ok(await page.isVisible('[data-act=mapGet][data-set=maps][data-c=AD]'));
    await go('panel'); await go('mapa'); await page.waitForTimeout(1500);
    assert.deepEqual((await sums()).map(x => x[1]), [false, false, true], 'al volver a la pantalla, como de serie (Manu 2026-12-21)');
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
    assert.deepEqual(zs.slice(0, 3), ['Albania', 'Alemania', 'Andorra']); assert.ok(zs.includes('Marruecos en tu ruta'));
    assert.match(await page.textContent('#zones li.mz:has([data-z=AD])'), /OpenStreetMap/, 'Andorra dice su fuente (ODbL)');
    assert.deepEqual(await page.$$eval('main h3', h => h.map(x => x.textContent.match(/Mapa \S+ sin conexión/)?.[0]).filter(Boolean)), ['Mapa detallado sin conexión', 'Mapa ligero sin conexión']);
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
    assert.equal(await page.locator('main [data-act=updateNow]').count(), 1, 'un solo «Actualizar ahora», arriba (reglas de los botones)');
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

  await ok('pistas de esquí: se guarda una estación, se ve en el mapa con lo elegido, también sin conexión, y se quita', async () => {
    const {gzipSync} = await import('node:zlib'), date = '2027-01-01', line = (x, y) => [x, y, 1000, -800, 1000, -700];
    const station = {fmt: 1, date, id: 'r1', name: 'Estación de prueba', items: [['alpine', 'Esparver', 'r', line(165000, 4258000)], ['lift', 'Telecabina', 'gondola', line(165500, 4258000)], ['tour', 'Al pico', '', line(166000, 4258000)]]};
    const index = {fmt: 1, date, list: [['r1', 'Estación de prueba', 'AD', 42.573, 1.665, 2000, 'alt']]};
    await page.route(/viajar-pistas\/resolve\/main\//, r => r.fulfill({contentType: 'application/gzip', headers: {'Access-Control-Allow-Origin': '*'}, body: gzipSync(JSON.stringify(/index\.json\.gz$/.test(r.request().url()) ? index : station))}));
    const lines = () => page.evaluate(async () => (await import('./js/pistesui.js')).skiKinds().join());
    await go('panel'); await go('mapa');
    await page.fill('#skiFind', 'estacion de'); // sin tildes
    await page.click('#skilist [data-act=skiGet][data-k=r1]');
    await page.waitForSelector('#skilist [data-act=skiDel][data-k=r1]', {timeout: 15000});
    assert.match(await page.textContent('#skilist'), /Guardada/);
    await page.click('#skilist [data-act=skiSee]');
    // en mitad de la pista (el segundo punto), al tocar sale su ficha
    const tap = async () => { await page.waitForTimeout(400); const b = await page.locator('#lmap').boundingBox(); await page.mouse.click(b.x + b.width / 2 + PISTE[0], b.y + b.height / 2 + PISTE[1]); await page.waitForTimeout(400);
      return page.evaluate(() => document.querySelector('.leaflet-popup-content')?.textContent || ''); };
    // del centro del mapa (42.573, 1.665) al punto 42.572, 1.66, con el acercamiento 13
    const px = 256 * 2 ** 13 / 360, PISTE = [(1.66 - 1.665) * px, (42.573 - 42.572) * px / Math.cos(42.573 * Math.PI / 180)];
    assert.match(await tap(), /Esparver.*roja.*Estación de prueba/s);
    await page.click('[data-act=skiKind][data-k=alpine]');
    assert.equal(await lines(), 'lift,nordic');
    await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('[data-act=skiSee]').click());
    assert.doesNotMatch(await tap(), /Esparver/, 'sin el alpino, esa pista no está');
    await page.click('[data-act=skiKind][data-k=alpine]');
    // sin conexión: la guardada sigue en la lista y en el mapa
    await page.context().setOffline(true);
    try {
      await page.evaluate(() => { location.hash = '#panel'; }); await page.waitForTimeout(300);
      await page.evaluate(() => { location.hash = '#mapa'; });
      await page.waitForSelector('#skilist [data-act=skiSee]', {timeout: 15000}); await page.waitForTimeout(1200);
      await page.evaluate(() => document.querySelector('[data-act=skiSee]').click());
      assert.match(await tap(), /Esparver/);
    } finally { await page.context().setOffline(false); }
    page.once('dialog', d => d.accept());
    await page.click('#skilist [data-act=skiDel]');
    await page.waitForFunction(() => !document.querySelector('#skilist [data-act=skiDel]'), null, {timeout: 10000});
    assert.deepEqual(errors, []);
  });
};
