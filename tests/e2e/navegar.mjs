// Pruebas de pantalla: En ruta, modo conducción, Mapa y Navegar (seguir GPX, parcial, puntos, roadbook, potencia) y modo guantes.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {HF0, URL0, assert, browser, chooseFile, go, jpeg, keepOpen, ok, page, pick, readFile, until, started} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await ok('En ruta: avanzar de parada y aviso de gasóleo', async () => {
    await go('enruta');
    await page.click('[data-act=tripMove][data-d="1"]'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#tr_i'), '1');
    assert.match(await page.textContent('main'), /Próxima gasolinera segura|No hay más gasolineras/);
  });

  await ok('En ruta: «Ahora» abierta con 4 respuestas, Dormir, Sitios y Emergencia abren su bloque y el resto va en «Más»', async () => {
    await keepOpen(false); await go('panel'); await go('enruta');
    try {
      const rows = await page.$$eval('.now .now-r', rs => rs.map(r => r.innerText.replace(/\s+/g, ' ')));
      assert.equal(rows.length, 4); assert.match(rows[0], /Siguiente parada .+ km/); assert.match(rows[1], /Combustible .+/); assert.match(rows[2], /Próxima frontera .+/); // i18n: no
      assert.match(rows[3], /Tiempo hoy .+/); assert.ok(await page.isVisible('.now-r'), 'abierta al entrar');
      assert.ok(!await page.isVisible('#tr_i') && !await page.isVisible('#er-sites'), 'lo demás, plegado en «Más»');
      for (const [id, inside] of [['er-ret', '.sos-n a[href^="tel:"]'], ['er-land', '[data-act=landHere]'], ['er-sites', 'details.filt']]) { // i18n: no
        await page.click(`.now-go [data-id=${id}]`); await page.waitForTimeout(100);
        assert.ok(await page.isVisible(inside), id);
        const top = await page.evaluate(i => document.getElementById(i).getBoundingClientRect().top, id);
        assert.ok(top >= 0 && top < 700, `${id} a la vista (${top})`);
      }
      await page.click('.now-r[data-id=er-fuel]'); assert.ok(await page.isVisible('#er-fuel'));
      // el tiempo de hoy, no el del primer día de una previsión vieja
      await page.evaluate(async () => { const M = await import('./js/model.js'), {compute} = await import('./js/calc.js'), {nextStops} = await import('./js/readyui.js'), {whereNow, tripSaved} = await import('./js/tripnow.js'), {today} = await import('./js/util.js');
        const R = compute(M.scn()), day = (d, max) => ({d, max, min: 7, code: 0, rain: 0, wind: 5, gust: 9});
        M.S.live.meteo = {at: new Date().toISOString(), points: nextStops(R, whereNow(R, tripSaved()).i).map(p => ({name: p.name, days: [day('2020-01-01', 41), day(today(), 23)]}))};
        (await import('./js/events.js')).render(); });
      assert.match(await page.innerText('.now-r[data-id=er-wx]'), /23°\/7°/);
      await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.live.meteo = null; M.S.settings.hiddenBlocks = ['enruta.sitios']; (await import('./js/events.js')).render(); });
      assert.equal(await page.locator('.now-go button').count(), 2, 'sin el botón de un bloque oculto');
      await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.settings.hiddenBlocks = []; await M.save(); });
    } finally { await keepOpen(true); await go('panel'); }
  });

  await ok('Preparar sin conexión: lista que se comprueba sola, descargar lo que falta y copia', async () => {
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
    // el mismo bloque en Mapa, con lo de otros países dentro; mientras baja, el botón dice por dónde va y no se puede repetir
    await keepOpen(false); await go('mapa');
    try {
      await page.waitForFunction(() => document.querySelector('#ready li'), null, {timeout: 10000});
      const open = id => page.click(`main .fold-h:has([data-hq="mapa.${id}"]) .fold-b`);
      assert.match(await page.textContent('main .fold-h:has([data-hq="mapa.listo"]) .fold-a'), /falta|✅/);
      assert.ok(!await page.isVisible('[data-hq="mapa.propio"]'), 'otros países, dentro');
      await open('listo'); assert.ok(await page.isVisible('#ready li'));
      assert.ok(!await page.isVisible('[data-hq="mapa.propio"]')); await open('otros');
      for (const id of ['propio', 'zonas', 'fuera']) assert.ok(await page.isVisible(`[data-hq="mapa.${id}"]`), id);
      let free; const wait = new Promise(r => { free = r; }), hold = async r => { await wait; return r.fallback(); };
      await page.route(/overpass|zonas|\/zones/, hold);
      await page.click('#ready [data-act=readyGet]');
      await page.waitForSelector('#ready [data-act=readyGet]:disabled');
      await page.waitForFunction(() => /⏳/.test(document.querySelector('#ready [data-act=readyGet]')?.textContent || ''));
      await go('enruta'); await page.waitForSelector('#ready [data-act=readyGet]:disabled', {state: 'attached'});
      free(); await page.waitForFunction(() => !document.querySelector('#ready [data-act=readyGet]:disabled'), null, {timeout: 60000});
      await page.unroute(/overpass|zonas|\/zones/, hold);
    } finally { await keepOpen(true); }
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
    assert.match(await page.textContent('.navmap .drive-top .chip'), /Pantalla apagada=no GPS/); // i18n: no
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
    await pick('[data-act=driveMap]'); await page.waitForFunction(() => !document.querySelector('.navi') && document.querySelector('.drive'));
    const big = await page.evaluate(() => { const r = document.querySelector('.drive').getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; });
    assert.ok(big, 'sin mapa, ocupa toda la pantalla');
    // sin mapa, la misma barra corta de arriba y 2 fichas por fila
    assert.ok(await page.$('.drive > .drive-top .chip .hq') && await page.$('.drive > .drive-top [data-act=driveOff][aria-label]'), 'barra corta sin mapa');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.drive')).gridTemplateColumns.split(' ').length), 2, 'sin mapa, 2 columnas'); // i18n: no
    await pick('[data-act=driveMap]'); await page.waitForSelector('.navi #lmap');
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

  await ok('créditos del mapa: la misma línea pequeña abajo a la derecha en Planificar, a pantalla completa y en Navegar; al tocarla, enteros', async () => {
    const at = () => page.evaluate(() => { const r = s => document.querySelector(s)?.getBoundingClientRect(), a = document.querySelector('.leaflet-control-attribution'), b = a.getBoundingClientRect(), m = r('#lmap'), s = r('.leaflet-control-scale'), sh = r('.mapfull .sheet');
      return {h: b.height, share: b.width / m.width, right: m.right - b.right, down: (sh ? sh.top : m.bottom) - b.bottom, clear: s.right <= b.left && s.bottom <= (sh ? sh.top : m.bottom), cut: a.scrollWidth > a.clientWidth + 1}; });
    const check = async where => {
      await page.waitForSelector('.leaflet-control-attribution');
      await page.$eval('.leaflet-control-attribution', e => { e.append(' · relieve de prueba con una atribución muy larga '.repeat(4)); }); // i18n: no
      await until(() => { const s = document.querySelector('.mapfull .sheet'); return !s || document.querySelector('.leaflet-control-attribution').getBoundingClientRect().bottom <= s.getBoundingClientRect().top + 1; });
      const a = await at();
      assert.ok(a.h < 20 && a.share <= .39 && a.cut, `${where}: una línea corta ${JSON.stringify(a)}`); // i18n: no
      assert.ok(a.right < 2 && Math.abs(a.down) < 2 && a.clear, `${where}: pegada abajo a la derecha, sin tapar la escala ${JSON.stringify(a)}`); // i18n: no
      const url = page.url();
      await page.click('.leaflet-control-attribution');
      const b = await at();
      assert.ok(!b.cut && b.h > a.h && b.share > .9, `${where}: al tocarla, entera ${JSON.stringify(b)}`); // i18n: no
      assert.equal(page.url(), url, 'el primer toque no abre ningún enlace');
      await page.$eval('.leaflet-control-attribution', e => e.blur());
      assert.ok((await at()).h < 20, `${where}: vuelve a una línea`); // i18n: no
    };
    await go('mapa'); await check('Planificar'); // i18n: no
    await page.$eval('[data-act=mapFull]', b => b.click()); await page.waitForSelector('.mapfull');
    if (await page.$('.mapfull .sheet-body')) await page.click('.sheet-tabs [aria-selected=true]');
    await page.waitForSelector('.mapfull .sheet-body', {state: 'detached'}); await check('pantalla completa');
    await page.$eval('.mapfull [data-act=mapFull]', b => b.click()); await page.waitForSelector('.mapfull', {state: 'detached'});
    await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.navi #lmap .leaflet-control-scale'); await check('Navegar'); // i18n: no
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
      const sh = await page.$eval('main [data-act=scnDup]', e => getComputedStyle(e).boxShadow);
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
    await pick('.tracks .trk:last-child [data-act=layerFlip]');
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
    // el camión de ejemplo es 4x4: siguiendo una pista, lo del roadbook sube solo (fase 3)
    assert.ok(await page.$('.navi section.drive.rough'), 'en pista');
    assert.ok(await page.$('.navi section.drive #drv-odo'), 'con el parcial');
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
    // cada cambio vuelve a pintar Ajustes: se espera a que se guarde antes del siguiente (si no, se pierde lo escrito)
    const setIs = (k, v) => until(async ([k, v]) => (await import('./js/model.js')).S.settings[k] === v, [k, v]);
    // y escribir y avisar van en un solo paso: entre los dos, el repintado del cambio anterior borraba lo escrito
    const write = (k, v) => page.evaluate(([k, v]) => { const el = document.querySelector(`[data-ch=folSet][data-k=${k}]`); el.value = v; el.dispatchEvent(new Event('change', {bubbles: true})); }, [k, v]);
    try {
      await go('ajustes'); await write('folOff', '5000'); await setIs('folOff', 2000);
      await page.uncheck('[data-ch=folSound]'); await setIs('folSound', false);
      // la distancia con decimales admite la coma, como todos los campos de números de la app
      await write('folNear', '0,5'); await setIs('folNear', 0.5);
      // vacío: vuelve a lo del vehículo (el camión, 100 m), que sale de muestra en el campo
      await write('folOff', '');
      await until(async () => !('folOff' in (await import('./js/model.js')).S.settings));
      assert.equal(await page.getAttribute('[data-ch=folSet][data-k=folOff]', 'placeholder'), '100');
      assert.match(await page.textContent('#conduccion + .card'), /90 s/);
    } finally { // que un fallo aquí no cambie los avisos de las pruebas siguientes
      await page.evaluate(async () => { const M = await import('./js/model.js'); delete M.S.settings.folOff; delete M.S.settings.folSound; delete M.S.settings.folNear; await M.save(); });
    }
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
    await pick('.drive-top [data-act=driveSet]');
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
      assert.ok(moto.includes('curves'), 'moto: las curvas por delante');
      await go('ajustes');
      assert.match(await page.textContent('#conduccion + .card'), /Moto/);
      await page.check('[data-ch=driveItem][data-id=time]');
      await until(async () => (await import('./js/driveui.js')).shownItems().includes('time'));
      await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
      assert.ok(await page.evaluate(() => document.querySelector('section.drive').classList.contains('g-moto')), 'fichas grandes (grupo moto)');
      await page.click('[data-act=driveOff]');
      await setType('bici');
      const bici = await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {driveItems, driveGroup} = await import('./js/drive.js'); return driveItems(S.settings.drive, driveGroup(S.vehicle.type)).map(x => x.id); });
      assert.ok(!bici.includes('fuel') && !bici.includes('limits'), 'bici: sin combustible ni límites');
      // a pie: la hora para volver con luz de serie, sin combustible ni velocidad; en Navegar, su ficha
      await setType('pie');
      const pie = await shown();
      assert.ok(pie.includes('back') && pie.includes('climb') && !pie.includes('fuel') && !pie.includes('speed'), 'a pie');
      // su ficha «Volver», pintada sin entrar en Navegar (entrar con a pie renueva viento y avisos y deja huella en las pruebas siguientes)
      const back = await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {driveView} = await import('./js/driveui.js');
        const {tripContext} = await import('./js/views/enruta.js'); const was = S.settings.drive; S.settings.drive = {foot: ['back']};
        try { return String(driveView(tripContext(), false)); } finally { S.settings.drive = was; } });
      assert.match(back, /Volver/, 'ficha Volver');
    } finally { await setType('camion'); }
    assert.deepEqual(await shown(), truck, 'el camión no cambia');
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.drive = null; await save(); });
  });

  await ok('viento en Navegar según tu rumbo: de costado y en rojo si pasa del umbral; viejo, no se enseña', async () => {
    const put = at => page.evaluate(async x => { const {S} = await import('./js/model.js'); const {render} = await import('./js/events.js');
      S.live.wind = {at: x, gps: true, points: [{lat: 40, lon: -3, km: 0, bearing: 0, to: 'X', now: {t: '2026-12-20T10:00', wind: 40, gust: 80, dir: 270, code: 1}, hours: []}]}; render(); }, at);
    await put(Date.now());
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    await page.waitForFunction(() => [...document.querySelectorAll('.drive .drive-kpis > div')].some(d => /Viento/.test(d.textContent) && /80 km\/h/.test(d.textContent)));
    const txt = await page.evaluate(() => [...document.querySelectorAll('.drive .drive-kpis > div')].find(d => /Viento/.test(d.textContent)).outerHTML);
    assert.match(txt, /de costado/); assert.match(txt, /class="alarm"/, 'el camión, alto, con rachas de 80 de costado: en rojo');
    await page.click('[data-act=driveOff]');
    await put(Date.now() - 5 * 36e5);
    await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    assert.doesNotMatch(await page.textContent('.drive'), /80 km\/h/, 'una previsión de hace 5 h no se enseña');
    await page.click('[data-act=driveOff]');
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); delete S.live.wind; });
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
    // el aviso de «Con la pantalla apagada…» sale una vez, 0,8 s después de entrar, y taparía el de «Punto guardado»
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.drvBgSeen = true; await save(); });
    S = 1; await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive [data-act=markHere]');
    S = 2; await page.waitForFunction(() => globalThis.__rec > 1);
    S = 3; await page.click('[data-act=markHere]');
    S = 4; await page.waitForSelector('.mark-edit');
    assert.match(await page.textContent('#toast'), /Punto guardado en «📍 Puntos marcados»/);
    S = 5; await page.click('.mark-edit [data-act=markIcon][data-i="⛺"]');
    S = 6; await page.waitForSelector('.mark-edit [data-i="⛺"][aria-pressed=true]');
    // Manu 2026-12-22: lo que abre un botón del mapa sale en una hoja opaca abajo (no apretada en el mapa), con ✕; igual el menú ⋯ y las capas
    const sheet = s => page.evaluate(q => { const e = document.querySelector(q), r = e?.getBoundingClientRect(), c = e && getComputedStyle(e);
      return e ? [c.position, Math.round(innerHeight - r.bottom), c.backgroundColor !== 'rgba(0, 0, 0, 0)', !!e.querySelector(':scope>.sheet-x')].join() : 'no'; }, s);
    assert.equal(await sheet('.navi .mark-edit'), 'fixed,0,true,true', 'marcar, en hoja abajo');
    await page.click('.navi .drive-top .smenu>summary');
    assert.equal(await sheet('.navi .drive-top .smenu[open] .menu'), 'fixed,0,true,true', '⋯, en hoja abajo');
    await page.click('.navi .drive-top .smenu .sheet-x'); assert.equal(await page.$('.navi .drive-top .smenu[open]'), null, '✕ cierra el menú');
    if (await page.$('.navi .leaflet-control-layers-toggle')) {
      await page.hover('.navi .leaflet-control-layers-toggle');
      assert.equal(await sheet('.navi .leaflet-control-layers-expanded .leaflet-control-layers-list'), 'fixed,0,true,true', 'capas, en hoja abajo');
      await page.click('.navi .leaflet-control-layers .sheet-x'); await page.mouse.move(1, 1);
      assert.equal(await page.$('.navi .leaflet-control-layers-expanded'), null, '✕ cierra las capas');
    }
    S = 7; await page.waitForFunction(() => [...document.querySelectorAll('.navi .mark-ic')].some(x => x.textContent === '⛺'), null, {timeout: 8000}); // en el mapa de Navegar al momento
    const png = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 8;
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64');
    S = 8; await page.setInputFiles('#mk_photo', {name: 'sitio.png', mimeType: 'image/png', buffer: png});
    S = 9; await until(async () => (await import('./js/model.js')).S.layers.find(l => l.marks)?.pts[0]?.photo?.startsWith('pto_'));
    // y a que Navegar se repinte con ella: en WebKit, si el toque en ✓ cae a mitad del repintado, el botón cambia entre pulsar y soltar
    await page.waitForSelector('label[for=mk_photo]:has-text("Otra foto")');
    let L = (await layers()).find(l => l.marks);
    assert.match(L.pts[0].name, /^⛺ /); assert.equal(L.pts[0].icon, '⛺');
    S = 10; await page.click('[data-act=markDone]'); await page.waitForSelector('.mark-edit', {state: 'detached'});
    // grabar
    S = 11; await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec');
    S = 12; await page.waitForFunction(() => parseFloat((document.getElementById('drv-rec')?.textContent || '').split('·')[1]?.replace(',', '.') || '0') >= 0.2);
    // el número cambia con cada lectura sin cambiar de nodo: en WebKit, si cambia bajo el dedo, el toque en «Parar» se perdía
    assert.ok(await page.evaluate(async () => { const el = document.getElementById('drv-rec'), n = el.firstChild, was = el.textContent;
      for (const end = Date.now() + 8000; el.textContent === was && Date.now() < end;) await new Promise(r => setTimeout(r, 50));
      return el.textContent !== was && el.firstChild === n; }), 'mismo nodo de texto');
    S = 13; await page.click('[data-act=markHere]'); // grabando, el punto va a la grabación
    S = 14; await page.waitForSelector('.mark-edit');
    // marcar repinta Navegar y el mapa; en WebKit, si el toque cae mientras se repinta, el botón cambia entre pulsar y soltar
    await page.waitForTimeout(500);
    // la hoja del punto tapa la parte de abajo: se cierra con ✕ (el punto sigue en la grabación) y luego se para
    S = 15; await page.click('.mark-edit .sheet-x'); await page.waitForSelector('.mark-edit', {state: 'detached'});
    await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec', {state: 'detached'});
    assert.match(await page.textContent('#toast'), /guardado \(\d+[,.]\d km\)/);
    const R = (await layers()).find(l => l.name.startsWith('⏺'));
    assert.ok(R && !R.recOn && R.lines[0].length > 3 && R.pts.length === 1, 'pista con su línea y su punto');
    assert.ok(R.lines[0].every(p => p.length === 3), 'cada punto con su hora');
    assert.match(R.checked || '', /^20\d\d-\d\d-\d\d$/, 'lo grabado sale comprobado por ti hoy');
    assert.equal((await layers()).length, before + 2);
    S = 16; await page.click('[data-act=driveOff]');
    // en Mapa › Mapas y pistas, con ⬇ GPX
    S = 17; await go('mapa'); await page.waitForSelector('.tracks .trk');
    assert.match(await page.textContent('.tracks'), /Puntos marcados/);
    const i = (await layers()).findIndex(l => l.name.startsWith('⏺'));
    // los botones de la pista bajan de línea y caben en el móvil (no se salen por la derecha)
    assert.ok(await page.$$eval('.tracks .trk .btns > button, .tracks .trk .btns > details > summary', bs => bs.every(b => b.getBoundingClientRect().right <= innerWidth + 1)));
    const [dl] = await Promise.all([page.waitForEvent('download'), pick(`.tracks [data-act=layerGpx][data-i="${i}"]`)]);
    const txt = await readFile(await dl.path(), 'utf8');
    assert.match(txt, /<time>20\d\d-\d\d-\d\dT[\d:]+Z<\/time>/); assert.match(txt, /<wpt /);
    // el punto con su foto en el mapa y quitarlo borra la foto
    S = 18; await page.waitForSelector('.leaflet-container .mark-ic');
    S = 19; await page.locator('.leaflet-container .mark-ic', {hasText: '⛺'}).dispatchEvent('click'); // sin depender de qué icono queda encima
    await page.waitForSelector('.leaflet-popup img.mark-ph');
    S = 20; await page.waitForFunction(() => document.querySelector('.leaflet-popup img.mark-ph')?.src.startsWith('blob:'));
    const ph = L.pts[0].photo;
    S = 21; page.once('dialog', d => d.accept()); await pick('.leaflet-popup [data-act=markDel]');
    S = 22; await until(async () => !(await import('./js/model.js')).S.layers.find(l => l.marks)?.pts.length);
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
    S = 6; await pick('[data-act=gaPaste]'); await page.fill('#ga_in', 'Mira esto:\n' + msg); await page.click('#helpPanel [data-gin]');
    assert.match(await page.textContent('#toast'), /Ya tenías esos avisos/);
    assert.equal((await alerts()).length, 1);
    // pegado algo que no es: lo dice y no cierra
    await pick('[data-act=gaPaste]'); await page.fill('#ga_in', 'hola'); await page.click('#helpPanel [data-gin]');
    assert.match(await page.textContent('#toast'), /No hay avisos en ese texto/);
    await page.click('#helpPanel [data-help=close]');
    // en el mapa: su icono y su ficha, con «Borrar el aviso»
    S = 7; await page.waitForSelector('.leaflet-container .ga-ic');
    await page.locator('.leaflet-container .ga-ic').first().dispatchEvent('click');
    await page.waitForSelector('.leaflet-popup [data-act=gaDel]', {state: 'attached'});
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
    S = 10; await pick('[data-act=driveVoice]'); await until(async () => !(await import('./js/model.js')).S.settings.voice);
    await page.click('[data-act=driveOff]');
    S = 11; await goStub('ajustes'); await page.check('[data-ch=voiceSet]');
    await page.waitForFunction(() => globalThis.__said.includes('Avisos por voz activados.'));
    // quitar desde la lista
    S = 12; await goStub('mapa'); page.once('dialog', d => d.accept()); await pick('.ga-list [data-act=gaDel]');
    await until(async () => !(await import('./js/model.js')).S.groupAlerts.length);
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

  await ok('roadbook según el vehículo (CAP en moto, tiempo en bici) y teclas de un mando: parcial ± 100 m y a 0', async () => {
    const setType = type => page.evaluate(async x => { const {S, save} = await import('./js/model.js'); const {render} = await import('./js/events.js'); S.vehicle.type = x; await save(); render(); }, type);
    const head = async () => { await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook'); return page.textContent('table.roadbook thead'); };
    try {
      await setType('moto'); assert.match(await head(), /CAP/); assert.ok(await page.$('table.roadbook.rb-rally'));
      await setType('bici'); assert.match(await head(), /Tiempo/); assert.ok(await page.$('table.roadbook.rb-time'));
    } finally { await setType('camion'); }
    assert.doesNotMatch(await head(), /CAP|Tiempo/); assert.ok(await page.$('table.roadbook.rb-road'));
    await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    // teclas: con el parcial a la vista (el camión lo trae de serie)
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.odo = null; await save(); });
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('#drv-odo');
    await page.evaluate(() => document.activeElement?.blur?.());
    const odoKm = () => page.evaluate(async () => (await import('./js/model.js')).S.settings.odo?.km ?? 0);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('+');
    await until(async () => Math.abs(((await import('./js/model.js')).S.settings.odo?.km ?? 0) - 0.2) < 1e-6);
    await page.keyboard.press('ArrowLeft');
    await until(async () => Math.abs(((await import('./js/model.js')).S.settings.odo?.km ?? 0) - 0.1) < 1e-6);
    await page.keyboard.press('Enter');
    await until(async () => ((await import('./js/model.js')).S.settings.odo?.km ?? 1) === 0);
    assert.equal(await odoKm(), 0);
    await page.click('[data-act=driveOff]');
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
    assert.equal(await odoKm(), 0, 'fuera de Navegar, las teclas no tocan el parcial');
  });

  await ok('roadbook editable: hacer editable, cambiar, añadir, deshacer, guardar en archivo, abrirlo, recolocar y volver al automático', async () => {
    const L = () => page.evaluate(async () => structuredClone((await import('./js/model.js')).S.layers));
    const before = (await L()).length;
    try {
      // una pista que sigues, con un punto a mitad
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_rb', name: 'Pista rb', pts: [{lat: 40, lon: -3.9, name: 'Mitad'}], lines: [[[-4, 40], [-3.9, 40], [-3.8, 40]]], fine: true, follow: true}); await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook');
      const gpxBefore = (await L()).find(l => l.id === 'ly_rb').lines;
      await page.click('[data-act=rbMake]'); await page.waitForSelector('.rb-edit .rb-ed');
      assert.equal(await page.locator('.rb-edit .rb-ed').count(), 3, 'salida, Mitad y llegada');
      const id = await page.getAttribute('.rb-edit .rb-ed:nth-child(2)', 'data-id');
      // cada cambio guarda y luego repinta (commit: en WebKit, guardar en IndexedDB tarda): se espera al repintado, marcando
      // el editor de antes, para no tocar un botón que va a desaparecer; si el campo cambió antes de salir, se repite
      const mark = () => page.evaluate(() => { document.querySelector('.rb-edit').xoOld = 1; });
      // si en 10 s no llega el repintado (en WebKit pasó en CI sin error visible), se apunta el estado para verlo en el
      // registro y se repinta a mano: lo que se comprueba después es lo guardado y lo pintado con ello
      const fresh = () => page.waitForFunction(() => document.querySelector('.rb-edit') && !document.querySelector('.rb-edit').xoOld, null, {timeout: 10000});
      const painted = () => fresh().catch(async () => {
        console.log('  (roadbook editable: sin repintado en 10 s)', await page.evaluate(async () => JSON.stringify({hash: location.hash,
          edit: !!document.querySelector('.rb-edit'), locks: await navigator.locks?.query?.(), err: (await import('./js/errors.js')).errorLog().slice(-2)})));
        await page.evaluate(async () => (await import('./js/events.js')).render()); return fresh();
      });
      const edit = async (ch, v, k, want) => {
        for (let n = 0; ; n++) {
          await mark(); await page.fill(`[data-ch=${ch}][data-id="${id}"]`, v); await page.press(`[data-ch=${ch}][data-id="${id}"]`, 'Tab');
          const done = await until(async ([i, k, w]) => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_rb').rb.rows
            .find(r => r.id === i)?.[k] === w, [id, k, want], 5000).then(() => true, () => false);
          if (done) return painted(); if (n === 2) throw new Error(`${ch} no se guardó`);
        }
      };
      const choose = async (ch, v) => { await mark(); await page.selectOption(`[data-ch=${ch}][data-id="${id}"]`, v); await painted(); };
      await edit('rbText', 'Cruce: izquierda', 'text', 'Cruce: izquierda');
      await choose('rbDanger', '2'); await choose('rbIcon', '⬅');
      await edit('rbNote', 'Barro tras la lluvia', 'note', 'Barro tras la lluvia');
      // ✔ comprobada por mí: la viste sobre el terreno hoy
      await mark(); await page.click(`[data-act=rbCheck][data-id="${id}"]`); await painted();
      assert.match(await page.textContent(`[data-act=rbCheck][data-id="${id}"]`), /Comprobada el \d/);
      assert.equal(await page.getAttribute(`[data-act=rbCheck][data-id="${id}"]`, 'aria-pressed'), 'true');
      // km con coma decimal: se recoloca y se reordena
      await edit('rbKm', '1,5', 'km', 1.5);
      // añadir detrás y deshacer; rehacer y deshacer otra vez
      // un clic que cae justo mientras se repinta se pierde (WebKit en CI): se mira lo guardado y, si no cambió, se repite
      const tap = async (sel, n) => {
        for (let k = 0; ; k++) {
          await page.click(sel);
          if (await page.waitForFunction(m => document.querySelectorAll('.rb-edit .rb-ed').length === m, n, {timeout: 5000}).then(() => true, () => false)) return;
          const rows = await page.evaluate(async () => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_rb').rb.rows.length);
          console.log(`  (roadbook editable: ${sel} sin efecto a los 5 s; viñetas guardadas ${rows})`);
          if (rows === n) { await page.evaluate(async () => (await import('./js/events.js')).render()); return page.waitForFunction(m => document.querySelectorAll('.rb-edit .rb-ed').length === m, n); }
          if (k === 2) throw new Error(`${sel}: ${rows} viñetas, no ${n}`);
        }
      };
      await tap(`[data-act=rbAdd][data-id="${id}"]`, 4); await tap('[data-act=rbUndo]', 3); await tap('[data-act=rbRedo]', 4); await tap('[data-act=rbUndo]', 3);
      // borrar pregunta (y al decir que no, no borra)
      page.once('dialog', d => d.dismiss()); await pick(`[data-act=rbDel][data-id="${id}"]`);
      assert.equal(await page.locator('.rb-edit .rb-ed').count(), 3);
      await page.click('[data-act=rbDone]'); await page.waitForSelector('table.roadbook');
      const tb = await page.textContent('table.roadbook');
      assert.match(tb, /✔\s*!!\s*Cruce: izquierda/); assert.match(tb, /Barro tras la lluvia/); assert.match(tb, /⬅/);
      assert.deepEqual((await L()).find(l => l.id === 'ly_rb').lines, gpxBefore, 'la pista no se toca');
      // GPX con las viñetas como puntos
      const [g] = await Promise.all([page.waitForEvent('download'), pick('.actbar [data-act=layerGpx]')]);
      const gpx = await (await import('node:fs/promises')).readFile(await g.path(), 'utf8');
      assert.match(gpx, /<type>roadbook<\/type>/); assert.match(gpx, /⬅ Cruce: izquierda/); assert.match(gpx, /km 1\.50 · CAP 090° · !! · Barro/);
      // archivo de roadbook: se guarda y se abre como pista nueva que sigues
      const [dl] = await Promise.all([page.waitForEvent('download'), pick('[data-act=rbSave]')]);
      const file = await (await import('node:fs/promises')).readFile(await dl.path());
      assert.match(dl.suggestedFilename(), /\.roadbook\.json$/);
      await chooseFile('rbIn', {name: 'r.roadbook.json', mimeType: 'application/json', buffer: file});
      await until(async n => (await import('./js/model.js')).S.layers.length === n, before + 2);
      const opened = (await L()).at(-1);
      assert.ok(opened.follow && opened.rb.rows.some(r => r.text === 'Cruce: izquierda' && r.danger === 2), 'la abierta se sigue, con sus viñetas');
      await chooseFile('rbIn', {name: 'malo.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"otro"}')});
      await page.waitForFunction(() => /no es un roadbook/.test(document.querySelector('#toast')?.textContent || ''), null, {timeout: 10000});
      assert.equal((await L()).length, before + 2, 'un archivo que no es roadbook no añade nada');
      // darle la vuelta a la pista: aviso y recolocar
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); const {flipLines} = await import('./js/gpx.js'); const {render} = await import('./js/events.js');
        const ly = S.layers.at(-1); ly.lines = flipLines(ly.lines); await save(); render(); });
      await page.waitForSelector('.rb-stale [data-act=rbFix]');
      assert.equal(await page.$('[data-act=rbEdit]'), null, 'no se edita hasta recolocar');
      await page.click('[data-act=rbFix]'); await page.waitForSelector('.rb-stale', {state: 'detached'});
      // volver al automático (pregunta)
      page.once('dialog', d => d.accept()); await pick('[data-act=rbDrop]');
      await page.waitForSelector('[data-act=rbMake]');
      assert.equal((await L()).at(-1).rb, undefined);
      await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    } finally {
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
    }
  });

  await ok('dibujo del cruce en moto y 4x4 (tabla, editor y Navegar) y Mis símbolos: guardar, poner en otra viñeta y quitar', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    const setType = type => page.evaluate(async x => { const {S, save} = await import('./js/model.js'); S.vehicle.type = x; await save(); }, type);
    try {
      // una pista en L (2 km al este y 1 km al norte) con un cruce de OpenStreetMap descargado en la esquina
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js'), {prepare} = await import('./js/follow.js'), {rbFrom, rbSig} = await import('./js/rbedit.js');
        S.layers.forEach(l => { delete l.follow; });
        const ly = {id: 'ly_tul', name: 'Pista L', pts: [], lines: [[[-4, 40], [-4 + 2 / 85.39, 40], [-4 + 2 / 85.39, 40 + 1 / 111.03]]], fine: true, follow: true};
        const T = prepare(ly), k = T.cum[1];
        ly.rb = rbFrom(ly, T, [{km: 0, icon: '🏁', name: 'Salida'}, {km: k, icon: '⬅', name: 'Cruce'}, {km: 1, icon: '⬆', name: ''}, {km: T.total, icon: '🏁', name: 'Fin'}]);
        ly.rbOsm = {sig: rbSig(ly.lines), date: '2026-12-21', items: [{km: k, kind: 'xturn', side: 'L', icon: '⬅', arms: [0, 90]}], cover: [[0, T.total]]};
        S.layers.push(ly); S.settings.drive = {...(S.settings.drive || {}), moto: [{id: 'roadbook'}, {id: 'track'}]}; await save(); }); // i18n: no
      await setType('moto');
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook.rb-rally');
      assert.equal(await page.locator('table.roadbook .rb-tulip').count(), 2, 'sin dibujo en la salida ni en la llegada');
      assert.equal(await page.locator('table.roadbook tr:nth-child(3) .rb-tulip .arm').count(), 2, 'los otros dos caminos del cruce');
      // Mis símbolos: ☆ en el cruce (con peligro) y ponerlo en la viñeta sin texto
      await page.click('[data-act=rbEdit]'); await page.waitForSelector('.rb-edit .rb-ed .rb-tulip');
      const [a, b] = await page.$$eval('.rb-edit .rb-ed', l => [l[2].dataset.id, l[1].dataset.id]);
      await page.selectOption(`[data-ch=rbDanger][data-id="${a}"]`, '2');
      await until(async i => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(r => r.id === i)?.danger === 2, a);
      assert.ok(await page.$eval(`[data-act=rbSymSave][data-id="${b}"]`, e => e.disabled), 'sin texto no se guarda');
      await page.click(`[data-act=rbSymSave][data-id="${a}"]`);
      await page.waitForFunction(() => /Cruce/.test(document.querySelector('#toast')?.textContent || ''));
      await page.waitForSelector(`[data-ch=rbSym][data-id="${b}"]`);
      await page.selectOption(`[data-ch=rbSym][data-id="${b}"]`, '0');
      await until(async i => { const r = (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(x => x.id === i);
        return r?.icon === '⬅' && r.text === 'Cruce' && r.danger === 2; }, b);
      assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.rbSyms.length), 1);
      // quitar pregunta
      await page.click('.rb-syms summary'); page.once('dialog', d => d.accept()); await page.click('[data-act=rbSymDel][data-i="0"]');
      await until(async () => !(await import('./js/model.js')).S.settings.rbSyms.length);
      // la flecha grande a tu gusto (Manu 2026-12-22): por dónde sigues, otros caminos y vuelta a la automática
      const tulOf = i => page.evaluate(async x => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(r => r.id === x)?.tul ?? null, i);
      await page.click(`summary[data-act=rbTulOpen][data-id="${a}"]`);
      await page.click(`[data-act=rbTul][data-id="${a}"][data-k=t][data-v="90"]`);
      await until(async x => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(r => r.id === x)?.tul?.t === 90, a);
      assert.deepEqual(await tulOf(a), {t: 90, arms: [0], round: false}, 'parte de la de la pista (sus caminos), sin un camino donde ahora sigues');
      assert.ok(await page.$(`.rb-ed[data-id="${a}"] details.rb-tulx[open]`), 'sigue abierta tras el cambio');
      await page.click(`[data-act=rbTul][data-id="${a}"][data-k=n][data-v="-15"]`); await page.click(`[data-act=rbTul][data-id="${a}"][data-k=a][data-v="-90"]`);
      await until(async x => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(r => r.id === x)?.tul?.arms?.includes(-90), a);
      assert.deepEqual(await tulOf(a), {t: 75, arms: [-90, 0], round: false});
      assert.match(await page.textContent(`.rb-ed[data-id="${a}"] .rb-tulx summary`), /dibujada por ti/);
      await page.click(`[data-act=rbTul][data-id="${a}"][data-k=auto]`);
      await until(async x => !(await import('./js/model.js')).S.layers.find(l => l.id === 'ly_tul').rb.rows.find(r => r.id === x)?.tul, a);
      await page.click('[data-act=rbDone]');
      // en Navegar, viñetas grandes como un roadbook de rally: km total, número, parcial, dibujo, texto y CAP
      // (con el GPS en la salida: una lectura reciente de otra prueba, lejos, daría la pista por acabada)
      await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko(),
        watchPosition: ok => { ok({timestamp: Date.now(), coords: {latitude: 40, longitude: -4, speed: 0, heading: 90, altitude: 600, accuracy: 5}}); return 7; }}}); }); // i18n: no
      await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.drive .rb-rally .rb-card.next');
      assert.equal(await page.$('.rb-card.next .rb-tulip'), null, 'la salida, sin dibujo');
      assert.equal(await page.locator('.rb-rally .rb-card').count(), 3, 'la que viene y las dos de después (no hay pasada)');
      await page.click('.drive-rb [data-act=rbHand][data-d="1"]'); await page.waitForSelector('.rb-card.next .rb-tulip');
      assert.equal(await page.locator('.rb-rally .rb-card.done').count(), 1, 'la que acabas de pasar, atenuada');
      assert.match(await page.textContent('.rb-card.next .rb-num'), /^2$/);
      assert.ok(await page.$('.rb-card.next .rb-part') && await page.$('.rb-card.next .rb-capb'), 'parcial y CAP en recuadro');
      assert.ok(await page.$('.rb-rally .rb-to'), 'a cuántos km está la próxima');
      const big = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.rb-card.next .rb-km>b')).fontSize));
      assert.ok(big >= 40, `km total en grande (${big} px)`);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll('.rb-km>b')].every(b => b.scrollWidth <= b.parentElement.clientWidth)), 'el km cabe en su casilla');
      // en vertical con mapa (Manu, Doogee S98 Pro): marcar y grabar no tapan la siguiente parada ni la posición; créditos en una línea
      const lay = await page.evaluate(() => { const r = s => document.querySelector(s)?.getBoundingClientRect(), m = r('.navi .drive-mark>.btns'), n = r('.navi .drive-next'),
        map = r('#lmap'), a = document.querySelector('.navi .leaflet-control-attribution');
        return m && n && map && {over: !(m.bottom <= n.top || n.bottom <= m.top || m.right <= n.left || n.right <= m.left), mid: n.top > map.top + map.height / 2 + 12 || n.bottom < map.top + map.height / 2 - 12,
          one: !a || a.scrollHeight < 2.2 * parseFloat(getComputedStyle(a).fontSize) * 1.4, lbl: getComputedStyle(document.querySelector('.navi .drive-mark .lbl')).display, box: r('.navi .drive-mark').height - m.height}; });
      if (lay) { assert.ok(!lay.over, 'botones de marcar fuera de la siguiente parada'); assert.ok(lay.mid, 'la siguiente parada no tapa el centro del mapa');
        assert.ok(lay.one, 'créditos en una línea'); assert.equal(lay.lbl, 'none', 'marcar y grabar, solo con su icono');
        assert.ok(lay.box < 2, 'la caja de los botones no se estira por el mapa (taparía toques y el panel de marcar)'); }
      // Manu 2026-12-22: todo a la vista sin deslizar; ◀ ▶ junto a «Siguiente casilla» (no junto a Anterior/Llegué); ◎ sin tapar
      const fit = await page.evaluate(() => { const r = s => document.querySelector(s)?.getBoundingClientRect(), f = r('.navi [data-act=navFollow]'), n = r('.navi .drive-next');
        return {rb: r('#drv-rb').bottom, btns: r('.navi .drive-btns').top, hand: document.querySelectorAll('.rb-rally .rb-to>[data-act=rbHand]').length,
          over: !!(f && n && !(f.bottom <= n.top || n.bottom <= f.top || f.right <= n.left || n.right <= f.left))}; });
      assert.ok(fit.rb <= fit.btns + 1, `el roadbook cabe encima de Anterior/Llegué sin deslizar (${fit.rb} > ${fit.btns})`);
      assert.equal(fit.hand, 2, '◀ ▶ a los lados de «Siguiente casilla»'); assert.ok(!fit.over, 'la siguiente parada no tapa ◎');
      // Manu 2026-12-22 (opción B): botones de 40 px sin pisarse y dentro del mapa; la parada sin el país; el aviso, sin marco y abajo
      const ui = await page.evaluate(() => { const r = e => e.getBoundingClientRect(), map = r(document.querySelector('#lmap')), q = s => [...document.querySelectorAll('.navi ' + s)];
        const btn = [...q('[data-act=navFollow]'), ...q('.leaflet-control-layers-toggle'), ...q('.drive-mark>.btns>button'), ...q('.drive-top .btns>:is(button,.smenu>summary)')];
        const all = [...btn, ...q('.drive-next'), ...q('.drive-top .chip')].map(r), c = document.querySelector('.navi .drive-top .chip.warn');
        const hit = (a, b) => !(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left);
        return {n: btn.length, size: btn.map(e => [Math.round(r(e).width), Math.round(r(e).height)].join('×')).filter(x => x !== '40×40'),
          out: all.filter(a => a.left < map.left || a.right > map.right + 0.5 || a.top < map.top || a.bottom > map.bottom).length,
          over: all.some((a, k) => all.some((b, m) => m > k && hit(a, b))), cty: getComputedStyle(document.querySelector('.navi .drive-next .cty')).display,
          b: c ? parseFloat(getComputedStyle(c).borderTopWidth) : 0, low: c ? Math.abs(r(c).bottom - r(c.offsetParent).bottom) < 1 || r(c).bottom - r(c.offsetParent).bottom : true,
          up: r(document.querySelector('.navi .drive-next')).top - map.top, bar: getComputedStyle(document.querySelector('.navi .drive')).scrollbarWidth}; });
      assert.ok(ui.n >= 5, `◎, marcar, grabar, ⋯ y ✕ (y capas si hay varios mapas): ${ui.n}`); assert.deepEqual(ui.size, [], 'todos de 40 px');
      assert.equal(ui.out, 0, 'todo dentro del mapa'); assert.ok(!ui.over, 'nada se pisa'); assert.equal(ui.cty, 'none', 'la parada, sin el país');
      assert.equal(ui.b, 0, 'el aviso, sin marco'); assert.ok(ui.low === true, `el aviso, en el borde de abajo del mapa (${ui.low})`);
      assert.ok(ui.up <= 6, `la parada, arriba del todo (${ui.up} px)`); assert.equal(ui.bar, 'none', 'sin barras de desplazamiento');
      await page.click('[data-act=driveOff]');
      // qué se ve, a tu gusto (Ajustes › Modo conducción): sin CAP, sin la pasada, con coordenadas y dos a la vez
      await go('ajustes'); await page.waitForSelector('[data-ch=rbPart][data-id=cap]');
      assert.equal(await page.isChecked('[data-ch=rbPart][data-id=coord]'), false, 'las coordenadas, de serie no');
      for (const x of ['cap', 'past', 'coord']) await page.click(`[data-ch=rbPart][data-id=${x}]`);
      await page.selectOption('[data-ch=rbCount]', '2');
      await until(async () => { const {S} = await import('./js/model.js'); return S.settings.rbCount === 2 && S.settings.rbHide?.includes('past'); });
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.rb-rally .rb-card.next .rb-tulip');
      assert.equal(await page.locator('.rb-rally .rb-card').count(), 2);
      assert.equal(await page.$('.rb-rally .rb-capb'), null, 'sin CAP');
      assert.match(await page.textContent('.rb-card.next .rb-ll'), /^\d{2}°\d{2}\.\d{3}'[NS] \d{3}°\d{2}\.\d{3}'[EW]$/);
      // en millas, si se eligen: el km de cada viñeta y lo que falta, convertidos
      const kmTxt = await page.textContent('.rb-card.next .rb-km>b');
      await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {render} = await import('./js/events.js'); S.settings.units = 'imperial'; render(); });
      await page.waitForFunction(k => document.querySelector('.rb-card.next .rb-km>b')?.textContent !== k, kmTxt);
      assert.match(await page.textContent('.rb-rally .rb-to small:last-of-type'), /^mi$/);
      const mi = n => parseFloat(n.replace(/\./g, '').replace(',', '.'));
      assert.ok(Math.abs(mi(await page.textContent('.rb-card.next .rb-km>b')) - mi(kmTxt) / 1.609344) < 0.01, 'km de la viñeta en millas');
      await page.evaluate(async () => { const {S} = await import('./js/model.js'); const {render} = await import('./js/events.js'); delete S.settings.units; render(); });
      await page.click('[data-act=driveOff]');
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); delete S.settings.rbHide; delete S.settings.rbCount; await save(); });
      // en camión, sin dibujo: ni en la tabla ni al editar (como en Navegar)
      await setType('camion'); await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook.rb-road');
      assert.equal(await page.$('table.roadbook .rb-tulip'), null);
      await page.click('[data-act=rbEdit]'); await page.waitForSelector('.rb-edit .rb-ed');
      assert.equal(await page.$('.rb-edit .rb-tulip'), null, 'el editor, igual que la tabla');
      await page.click('[data-act=rbDone]');
    } finally {
      await setType('camion');
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); delete S.settings.rbSyms; delete S.settings.drive?.moto; delete S.settings.rbHide; delete S.settings.rbCount; await save(); }, before);
    }
  });

  await ok('imprimir el roadbook: A4 con el dibujo del cruce, rollo de 148 mm y PDF con la foto del punto (Pro), y luego la página entera', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    try {
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js'), {putPhoto} = await import('./js/photos.js');
        const c = document.createElement('canvas'); c.width = c.height = 8; await putPhoto('pto_prn', c.toDataURL('image/jpeg'));
        S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_prn', name: 'Pista papel', pts: [{lat: 40, lon: -4 + 2 / 85.39, name: 'Esquina', photo: 'pto_prn'}],
          lines: [[[-4, 40], [-4 + 2 / 85.39, 40], [-4 + 2 / 85.39, 40 + 1 / 111.03]]], fine: true, follow: true});
        await save();
        // print() de mentira: guarda lo que saldría en el papel y la hoja
        window.print = () => { const b = document.getElementById('rbPrint'); window.__paper = {html: b?.innerHTML || '', on: document.documentElement.classList.contains('rbp-on')}; };
      }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook');
      const paper = async k => { await page.evaluate(() => { window.__paper = null; }); await pick(`[data-act=rbPrint][data-k=${k}]`);
        await page.waitForFunction(() => window.__paper); return page.evaluate(() => window.__paper); };
      let p = await paper('a4');
      assert.ok(p.on); assert.match(p.html, /@page\{size:A4/); assert.equal((p.html.match(/class="rbp-box"/g) || []).length, 3, 'salida, Esquina y llegada');
      assert.match(p.html, /Pista papel/); assert.match(p.html, /class="rb-tulip"/, 'el dibujo también en camión'); assert.doesNotMatch(p.html, /<img/);
      await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
      assert.equal(await page.$('#rbPrint'), null, 'al volver a tocar la app, la página vuelve a imprimirse entera');
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('rbp-on')), false);
      p = await paper('roll'); assert.match(p.html, /@page\{size:148mm 210mm/); assert.match(p.html, /rbp-roll/);
      p = await paper('pdf'); assert.match(p.html, /<img class="rbp-ph" src="blob:/, 'la foto del punto marcado'); assert.match(p.html, /40\.00000, -3\.97658/);
      assert.match(p.html, /class="rbp-head"/); await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
      // con Pro encendida y sin código: rollo y PDF avisan; A4 sigue gratis
      await page.evaluate(async () => { (await import('./js/apoyo.js')).setProOn(true); (await import('./js/events.js')).render(); });
      assert.match(await page.textContent('[data-act=rbPrint][data-k=roll]'), /★/);
      await page.evaluate(() => { window.__paper = null; }); await pick('[data-act=rbPrint][data-k=roll]');
      await page.waitForFunction(() => /Xeito Pro/.test(document.querySelector('#toast')?.textContent || ''));
      assert.equal(await page.evaluate(() => window.__paper), null);
      p = await paper('a4'); assert.match(p.html, /rbp-a4/);
      await go('panel'); assert.equal(await page.$('#rbPrint'), null, 'ni al cambiar de pantalla');
    } finally {
      await page.evaluate(async n => { (await import('./js/apoyo.js')).setProOn(false); const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save();
        (await import('./js/photos.js')).delPhoto('pto_prn'); delete window.print; }, before);
    }
  });

  await ok('viñetas al grabar: marcar un giro con peligro hace el roadbook al parar; al seguirlo, su foto antes de llegar', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    try {
      await go('enruta');
      // GPS de pega que avanza 25 m al norte por lectura
      await page.evaluate(() => { globalThis.__rr = 0; Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
        watchPosition: ok => { const t0 = Date.now(); clearInterval(globalThis.__rrT); globalThis.__rrT = setInterval(() => { const k = globalThis.__rr++;
          ok({timestamp: t0 + k * 2000, coords: {latitude: 40.4 + k * 25 / 111195, longitude: -3.7, speed: 12.5, heading: 0, altitude: 650, accuracy: 5}}); }, 200); return 9; },
        clearWatch: () => clearInterval(globalThis.__rrT), getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      const recKm = () => page.evaluate(() => parseFloat((document.getElementById('drv-rec')?.textContent || '').split('·')[1]?.replace(',', '.') || '0'));
      await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive [data-act=recToggle]');
      await page.waitForFunction(() => globalThis.__rr > 1);
      await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec');
      await page.waitForFunction(() => parseFloat((document.getElementById('drv-rec')?.textContent || '').split('·')[1]?.replace(',', '.') || '0') >= 0.3);
      await page.click('[data-act=markHere]'); await page.waitForSelector('.mark-edit .rb-mark'); await page.waitForTimeout(300);
      await page.click('.rb-mark [data-act=markIcon][data-i="⬅"]'); await page.waitForSelector('.rb-mark [data-i="⬅"][aria-pressed=true]');
      await page.click('.rb-mark [data-act=markDanger][data-n="2"]'); await page.waitForSelector('.rb-mark [data-n="2"][aria-pressed=true]');
      const k0 = await recKm(); await page.waitForFunction(k => parseFloat((document.getElementById('drv-rec')?.textContent || '').split('·')[1]?.replace(',', '.') || '0') >= k + 0.3, k0);
      await page.click('.mark-edit .sheet-x'); await page.waitForSelector('.mark-edit', {state: 'detached'}); // la hoja del punto, cerrada con ✕
      await page.waitForTimeout(300); await page.click('[data-act=recToggle]'); await page.waitForSelector('#drv-rec', {state: 'detached'});
      assert.match(await page.textContent('#toast'), /con su roadbook de 3 viñetas/);
      await page.click('[data-act=driveOff]'); await page.evaluate(() => clearInterval(globalThis.__rrT));
      const R = await page.evaluate(async () => structuredClone((await import('./js/model.js')).S.layers.at(-1)));
      assert.deepEqual(R.rb.rows.map(r => [r.icon, r.danger]), [['🏁', 0], ['⬅', 2], ['🏁', 0]]);
      // seguirla: con el GPS antes del giro, Navegar enseña la foto del punto marcado (la de la viñeta que viene)
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js'), {putPhoto} = await import('./js/photos.js'), ly = S.layers.at(-1);
        const c = document.createElement('canvas'); c.width = c.height = 8; await putPhoto('pto_rr', c.toDataURL('image/jpeg'));
        ly.pts[0].photo = 'pto_rr'; S.layers.forEach(l => { delete l.follow; }); ly.follow = true;
        S.settings.drive = {...(S.settings.drive || {}), truck: [{id: 'roadbook'}, {id: 'track'}]}; await save();
        Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
          watchPosition: ok => { window.__fixAt = (lat, lon) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading: 0, altitude: 600, accuracy: 5}}); return 5; },
          clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.drive-rb .rb-next');
      await page.waitForFunction(() => window.__fixAt);
      await page.evaluate(lat => window.__fixAt(lat, -3.7), R.lines[0][3][1]);
      await page.waitForFunction(() => /⬅/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.waitForSelector('.drive-rb .rb-media img[src^="blob:"]');
      const img = await page.$('.drive-rb .rb-media img');
      await page.evaluate(lat => window.__fixAt(lat, -3.7), R.lines[0][4][1]); await page.waitForTimeout(200);
      assert.ok(await img.evaluate(e => e.isConnected), 'con cada lectura cambia la distancia, no la foto');
      await page.click('[data-act=driveOff]');
    } finally {
      await page.evaluate(async n => { clearInterval(globalThis.__rrT); const {S, save} = await import('./js/model.js'); S.layers.splice(n); delete S.settings.drive?.truck; await save();
        (await import('./js/photos.js')).delPhoto('pto_rr'); delete window.__fixAt; }, before);
    }
  });

  await ok('revisión del roadbook: avisa del giro sin viñeta y del texto que falta; «＋ Añadir» y «Ver» los resuelven', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    try {
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js'), {prepare} = await import('./js/follow.js'), {rbFrom} = await import('./js/rbedit.js');
        S.layers.forEach(l => { delete l.follow; });
        const ly = {id: 'ly_chk', name: 'Pista L', pts: [], lines: [[[-4, 40], [-4 + 2 / 85.39, 40], [-4 + 2 / 85.39, 40 + 1 / 111.03]]], fine: true, follow: true};
        const T = prepare(ly);
        ly.rb = rbFrom(ly, T, [{km: 0, icon: '🏁', name: 'Salida'}, {km: 1, icon: '📍', name: ''}, {km: T.total, icon: '🏁', name: 'Fin'}]);
        S.layers.push(ly); await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.click('[data-act=rbEdit]');
      await page.waitForSelector('.rb-check[open]');
      assert.match(await page.textContent('.rb-check summary'), /2 por mirar/);
      assert.match(await page.textContent('.rb-check'), /⬅ Gira a la izquierda · la pista gira y no hay viñeta/);
      await page.click('.rb-check [data-act=rbFill]');
      await page.waitForFunction(() => document.querySelectorAll('.rb-edit .rb-ed').length === 4);
      assert.match(await page.textContent('.rb-check summary'), /1 por mirar/);
      await page.click('.rb-check [data-act=rbGo]');
      await page.waitForFunction(() => document.activeElement?.dataset?.ch === 'rbText');
      await page.keyboard.type('Pozo'); await page.keyboard.press('Tab');
      await page.waitForFunction(() => /todo en orden/.test(document.querySelector('.rb-check summary')?.textContent || ''));
      assert.equal(await page.$('.rb-check[open]'), null, 'sin nada que mirar, plegada');
      await page.click('[data-act=rbDone]');
    } finally {
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
    }
  });

  await ok('generar viñetas: perfil de serie del vehículo, propuestas con su confianza, aceptar las seguras, vale y descartar', async () => {
    const L = () => page.evaluate(async () => structuredClone((await import('./js/model.js')).S.layers));
    const before = (await L()).length;
    try {
      // 10 km al este y luego al norte: un giro a la izquierda
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_gen', name: 'Pista gen', pts: [], lines: [[[-4, 40], [-3.88, 40], [-3.88, 40.05]]], fine: true, follow: true}); await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook');
      await pick('[data-act=rbGen]'); await page.waitForSelector('.rb-gen');
      assert.equal(await page.inputValue('[data-ch=rbGenP]'), 'touring', 'el camión de ejemplo: carretera');
      await page.selectOption('[data-ch=rbGenP]', 'rally');
      await page.waitForFunction(() => document.querySelector('[data-ch=rbGenV][data-k=maxGap]')?.value === '2');
      await page.fill('[data-ch=rbGenV][data-k=maxGap]', '4'); await page.press('[data-ch=rbGenV][data-k=maxGap]', 'Tab');
      await page.waitForFunction(() => document.querySelector('[data-ch=rbGenV][data-k=maxGap]')?.value === '4');
      await page.click('[data-act=rbGenGo]'); await page.waitForSelector('.rb-edit .rb-ed');
      assert.match(await page.textContent('.rb-pend'), /por revisar/);
      const txt = await page.textContent('.rb-edit');
      assert.match(txt, /Probable|Dudoso/); assert.match(txt, /Seguro/);
      assert.match(await page.inputValue('.rb-edit [data-ch=rbText] >> nth=0'), /Pista gen/);
      assert.ok((await page.$$eval('.rb-edit [data-ch=rbText]', a => a.map(x => x.value))).includes('Gira a la izquierda'));
      const rb = (await L()).find(l => l.id === 'ly_gen').rb;
      assert.ok(rb.rows.some(r => r.auto?.k === 'go'), 'con «Sigue» cada 4 km como mucho');
      await page.click('[data-act=rbOkSure]');
      await until(async () => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_gen').rb.rows.filter(r => r.auto).length === 1);
      // la tabla marca con «?» lo que falta por revisar
      await page.click('[data-act=rbDone]'); await page.waitForSelector('table.roadbook .rb-auto');
      await page.click('[data-act=rbEdit]'); await page.waitForSelector('.rb-edit [data-act=rbOk]');
      await page.click('.rb-edit [data-act=rbOk]'); await page.waitForSelector('.rb-pend', {state: 'detached'});
      // generar otra vez no toca lo revisado; descartar quita una propuesta
      const n = (await L()).find(l => l.id === 'ly_gen').rb.rows.length;
      await pick('[data-act=rbGen]'); await page.click('[data-act=rbGenGo]');
      await until(async n => (await import('./js/model.js')).S.layers.find(l => l.id === 'ly_gen').rb.rows.length >= n, n);
      assert.equal((await L()).find(l => l.id === 'ly_gen').rb.rows.filter(r => !r.auto).length, n, 'lo revisado sigue igual');
      const pend = await page.locator('.rb-edit [data-act=rbNo]').count();
      if (pend) { await page.click('.rb-edit [data-act=rbNo] >> nth=0'); await page.waitForFunction(p => document.querySelectorAll('.rb-edit [data-act=rbNo]').length === p - 1, pend); }
      await page.click('[data-act=rbDone]'); await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    } finally {
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
    }
  });

  await ok('cruces de OpenStreetMap para el roadbook: descargar (con aviso si falla), guardar con la pista y generar con ellos sin conexión', async () => {
    const L = () => page.evaluate(async () => structuredClone((await import('./js/model.js')).S.layers));
    const before = (await L()).length, overpass = /\/api\/interpreter$/;
    let calls = 0, fail = true;
    // Overpass de pega: el camino de la pista, un cruce que la atraviesa en -3,95 y una cancela en -3,92
    const N = (id, lon, lat, tags) => ({type: 'node', id, lat, lon, ...(tags ? {tags} : {})});
    const els = [N(1, -4, 40), N(2, -3.95, 40), N(5, -3.92, 40, {barrier: 'gate'}), N(3, -3.88, 40), N(4, -3.88, 40.05), N(20, -3.95, 40.01), N(21, -3.95, 39.99),
      {type: 'way', id: 10, nodes: [1, 2, 5, 3, 4], tags: {highway: 'track'}}, {type: 'way', id: 11, nodes: [20, 2, 21], tags: {highway: 'track'}}];
    await page.route(overpass, r => { calls++; return fail ? r.fulfill({status: 504, body: ''}) : r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({elements: els})}); });
    try {
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_osm', name: 'Pista osm', pts: [], lines: [[[-4, 40], [-3.95, 40], [-3.92, 40], [-3.88, 40], [-3.88, 40.05]]], fine: true, follow: true}); await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook');
      await pick('[data-act=rbGen]'); await page.waitForSelector('.rb-gen [data-act=rbOsmGet]');
      assert.match(await page.textContent('.rb-osm'), /OpenStreetMap \(ODbL\)/);
      // si Overpass no contesta: aviso y nada guardado
      await page.click('[data-act=rbOsmGet]');
      await page.waitForFunction(() => /No se pudo descargar de OpenStreetMap/.test(document.querySelector('#toast')?.textContent || ''), null, {timeout: 90000});
      assert.equal((await L()).find(l => l.id === 'ly_osm').rbOsm, undefined);
      fail = false; calls = 0;
      await page.click('[data-act=rbOsmGet]');
      await page.waitForSelector('[data-ch=rbGenV][data-k=osm]:checked');
      const o = (await L()).find(l => l.id === 'ly_osm').rbOsm;
      assert.equal(calls, 1); assert.deepEqual(o.items.map(x => x.kind).sort(), ['gate', 'straight']);
      // ya sin conexión: genera con lo guardado
      await page.unroute(overpass); await page.route(overpass, r => { calls++; return r.abort(); });
      await page.selectOption('[data-ch=rbGenP]', 'overland');
      await page.click('[data-act=rbGenGo]'); await page.waitForSelector('.rb-edit .rb-ed');
      const texts = await page.$$eval('.rb-edit [data-ch=rbText]', a => a.map(x => x.value));
      assert.ok(texts.includes('Cruce: sigue recto') && texts.includes('Barrera o cancela'), texts.join(' | '));
      assert.match(await page.textContent('.rb-edit'), /OSM/);
      assert.equal(calls, 1, 'generar no vuelve a pedir nada');
      await page.click('[data-act=rbDone]'); await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    } finally {
      await page.unroute(overpass);
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
    }
  });

  await ok('navegar con tus viñetas: avanzan al pasarlas (no por cercanía ni por un salto), ◀ ▶ y mando, aviso y solo a mano', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    const lon = km => -4 + km / 85.39, rbNext = () => page.textContent('.drive-rb .rb-next');
    try {
      await go('mapa');
      await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
        watchPosition: ok => { window.__fixAt = (lat, lon, heading) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading, altitude: 600, accuracy: 5}}); return 5; },
        clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js'), {prepare} = await import('./js/follow.js'), {rbFrom} = await import('./js/rbedit.js');
        S.layers.forEach(l => { delete l.follow; });
        const ly = {id: 'ly_nav', name: 'Pista nav', pts: [], lines: [[[-4, 40], [-3.8, 40]]], fine: true, follow: true}, T = prepare(ly);
        ly.rb = rbFrom(ly, T, [{km: 0, icon: '🏁', name: 'Salida'}, {km: 2, icon: '⬅', name: 'Cruce A'}, {km: 2.05, icon: '➡', name: 'Cruce B'}, {km: 8, icon: '⬆', name: 'Pozo C'}, {km: T.total, icon: '🏁', name: 'Fin'}]);
        S.layers.push(ly); S.settings.drive = {...(S.settings.drive || {}), truck: [{id: 'roadbook'}, {id: 'track'}]}; await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.drive-rb .rb-next');
      await page.waitForFunction(() => window.__fixAt);
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(1));
      await page.waitForFunction(() => /Cruce A/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.waitForFunction(() => /En 1(,0)? km: ⬅ Cruce A/.test(document.querySelector('#toast')?.textContent || ''));
      // a 10 m de A aún no la pasó; pasada A, viene B aunque esté a 50 m
      for (const k of [1.5, 1.995]) { await page.evaluate(x => window.__fixAt(40, x, 90), lon(k)); await page.waitForTimeout(200); }
      assert.match(await rbNext(), /Cruce A/);
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(2.03));
      await page.waitForFunction(() => /Cruce B/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(2.1));
      await page.waitForFunction(() => /Pozo C/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      // un salto suelto del GPS no la mueve; si se repite, sí
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(15)); await page.waitForTimeout(200);
      assert.match(await rbNext(), /Pozo C/);
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(15.1));
      await page.waitForFunction(() => /Fin/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      // a mano: ◀ y ↑ del mando vuelven atrás; ▶ adelante
      await page.click('.drive-rb [data-act=rbHand][data-d="-1"]'); await page.waitForFunction(() => /Pozo C/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.evaluate(() => document.activeElement?.blur?.()); await page.keyboard.press('ArrowUp');
      await page.waitForFunction(() => /Cruce B/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.evaluate(x => window.__fixAt(40, x, 90), lon(15.2)); await page.waitForTimeout(200);
      assert.match(await rbNext(), /Cruce B/, 'lo que vuelves a mirar se queda');
      await page.keyboard.press('ArrowDown'); await page.waitForFunction(() => /Pozo C/.test(document.querySelector('.drive-rb .rb-next')?.textContent || ''));
      await page.click('[data-act=driveOff]');
      // solo con el GPS: sin ◀ ▶
      await go('ajustes'); await page.selectOption('[data-ch=rbAdv]', 'gps');
      await until(async () => (await import('./js/model.js')).S.settings.rbAdv === 'gps');
      await go('mapa'); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('.drive-rb .rb-next');
      assert.equal(await page.$('.drive-rb [data-act=rbHand]'), null);
      await page.click('[data-act=driveOff]');
    } finally {
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); delete S.settings.rbAdv; delete S.settings.drive?.truck; await save(); delete window.__fixAt; }, before);
    }
  });

  await ok('al salirte de la pista, «¿Y ahora?»: seguir al siguiente punto, volver o no avisar; y 🎯 Ir aquí con su camino por carretera', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    const lon = km => -4 + km / 85.39, fixAt = (lat, x) => page.evaluate(([a, b]) => window.__fixAt(a, b, 90), [lat, x]);
    const goal = () => page.evaluate(() => document.querySelector('#drv-goal')?.textContent || '');
    const toastIs = re => page.waitForFunction(re => new RegExp(re).test(document.querySelector('#toast')?.textContent || ''), re.source);
    try {
      await go('mapa');
      await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
        watchPosition: ok => { window.__fixAt = (lat, lon, heading) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading, altitude: 600, accuracy: 5}}); return 5; },
        clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      await page.evaluate(async () => {
        const {S, save} = await import('./js/model.js');
        S.layers.forEach(l => { delete l.follow; }); delete S.settings.goal;
        S.layers.push({id: 'ly_off', name: 'Pista off', pts: [{lat: 40, lon: -3.95, name: 'Pozo'}], lines: [[[-4, 40], [-3.9, 40], [-3.8, 40]]], fine: true, follow: true});
        S.settings.drive = {...(S.settings.drive || {}), truck: [{id: 'track'}, {id: 'compass'}]}; await save(); }); // i18n: no
      await go('panel'); await go('mapa'); await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('#drv-trk');
      await page.waitForFunction(() => window.__fixAt);
      await fixAt(40, lon(2));
      // a 1 km de la pista, dos lecturas: fuera, con sus tres salidas
      await fixAt(40.01, lon(2.2)); await fixAt(40.01, lon(2.3));
      await page.waitForSelector('#drv-trk [data-act=offSkip]');
      assert.match(await page.textContent('#drv-trk'), /¿Y ahora\?.*Volver a la pista.*Seguir hasta Pozo.*No avisar/s);
      // seguir hasta el siguiente punto: arriba el destino, la brújula apunta allí; al llegar a la pista junto a él, se quita
      await page.click('#drv-trk [data-act=offSkip]');
      await page.waitForFunction(() => /Seguir hasta Pozo/.test(document.querySelector('#drv-goal')?.textContent || ''));
      await fixAt(40.01, lon(2.4));
      assert.match(await goal(), /km/);
      assert.match(await page.textContent('#drv-cmp'), /Hacia Pozo/);
      assert.equal(await page.$('#drv-trk [data-act=offSkip]'), null, 'ya elegiste: sin preguntar otra vez');
      await fixAt(40, lon(4.27));
      await toastIs(/De nuevo en la pista/);
      await page.waitForFunction(() => !document.querySelector('#drv-goal'));
      // no avisar: sin preguntas hasta volver; al volver, otra vez
      await fixAt(40.01, lon(5)); await fixAt(40.01, lon(5.1));
      await page.waitForSelector('#drv-trk [data-act=offQuiet]'); await page.click('#drv-trk [data-act=offQuiet]');
      await page.waitForFunction(() => /sin avisos/.test(document.querySelector('#drv-trk')?.textContent || ''));
      assert.equal(await page.$('#drv-trk [data-act=offBack]'), null);
      await fixAt(40, lon(5.2)); await fixAt(40.01, lon(5.3)); await fixAt(40.01, lon(5.4));
      await page.waitForSelector('#drv-trk [data-act=offBack]');
      // volver por lo más corto: el punto de la pista debajo de ti
      await page.click('#drv-trk [data-act=offBack]');
      await page.waitForFunction(() => /Volver a la pista/.test(document.querySelector('#drv-goal')?.textContent || ''));
      assert.match(await goal(), /1(,\d)? km/, 'a 1 km en línea recta');
      await fixAt(40, lon(5.4));
      await page.waitForFunction(() => !document.querySelector('#drv-goal'));
      await page.click('[data-act=driveOff]');
      // 🎯 Ir aquí desde la ficha de un punto cualquiera del mapa: entra en Navegar con el destino arriba
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; }); await save(); });
      await go('panel'); await go('mapa'); await page.waitForSelector('#lmap .leaflet-map-pane', {state: 'attached'}); await page.waitForTimeout(300);
      const box = await page.locator('#lmap').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
      await page.click('.leaflet-popup [data-act=goHere]');
      await page.waitForSelector('#drv-goal');
      assert.match(await goal(), /Hacia Punto elegido/);
      const g = await page.evaluate(async () => (await import('./js/model.js')).S.settings.goal);
      // con conexión, el camino por carretera (con el servicio de rutas, aquí de prueba), a rayas en el mapa
      await page.route('**/route/v1/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{distance: 12345, duration: 900,
        geometry: {coordinates: [[g.lon + 0.05, g.lat], [g.lon, g.lat]]}}]})}));
      await page.waitForFunction(() => window.__fixAt);
      await fixAt(g.lat, g.lon + 0.05);
      await page.click('#drv-goal [data-act=goalRoad]');
      await page.waitForFunction(() => /12 km por carretera/.test(document.querySelector('#drv-goal')?.textContent || ''));
      assert.ok((await page.evaluate(async () => (await import('./js/model.js')).S.settings.goal.road.geom.length)) === 2);
      // al llegar, se quita solo
      await fixAt(g.lat, g.lon + 0.0005);
      await toastIs(/Has llegado a Punto elegido/);
      await until(async () => !(await import('./js/model.js')).S.settings.goal);
      // el destino no viaja al sincronizar (es de este móvil)
      assert.ok(await page.evaluate(async () => { const s = await import('./js/sync.js'); const {S} = await import('./js/model.js');
        S.settings.goal = {lat: 1, lon: 2, name: '', kind: 'point'}; const out = !('goal' in s.payload(S).settings); delete S.settings.goal; return out; }));
      await page.click('[data-act=driveOff]');
    } finally {
      await page.unroute('**/route/v1/**');
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); delete S.settings.goal; delete S.settings.drive?.truck; await save(); delete window.__fixAt; }, before);
    }
  });

  await ok('🚦 ¿apta para mi vehículo?: trozos aptos, dudosos y no aptos según el vehículo, en el mapa y el siguiente en Navegar', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length)), overpass = /\/api\/interpreter$/;
    // la pista va por una carretera (-4 a -3,95), una pista de 2 m de ancho (-3,95 a -3,9) y una pista muy mala (-3,9 a -3,85)
    const N = (id, lon) => ({type: 'node', id, lat: 40, lon});
    const els = [N(1, -4), N(2, -3.95), N(3, -3.9), N(4, -3.85), {type: 'way', id: 10, nodes: [1, 2], tags: {highway: 'tertiary', name: 'Carretera'}},
      {type: 'way', id: 11, nodes: [2, 3], tags: {highway: 'track', tracktype: 'grade2', width: '2'}}, {type: 'way', id: 12, nodes: [3, 4], tags: {highway: 'track', smoothness: 'very_bad'}}];
    await page.route(overpass, r => r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({elements: els})}));
    const sum = () => page.textContent('.tracks .trk:last-child .fitl summary');
    try {
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_fit', name: 'Pista fit', pts: [], lines: [[[-4, 40], [-3.95, 40], [-3.9, 40], [-3.85, 40]]], fine: true});
        Object.assign(S.vehicle, {type: 'camion', awd: true, width: 2.5}); S.settings.drive = {...(S.settings.drive || {}), truck: [{id: 'track'}]}; await save(); }); // i18n: no
      await go('panel'); await go('mapa');
      await page.click('.tracks .trk:last-child [data-act=fitGet]');
      await page.waitForSelector('.tracks .trk:last-child .fitl summary');
      // camión 4x4 de 2,5 m: la pista de 2 m no; la muy mala, sí (es un todoterreno)
      assert.match(await sum(), /Para tu .*Camión.*: 🟢 8,5 km aptos · 🔴 4,3 km no aptos/);
      await page.click('.tracks .trk:last-child .fitl summary');
      assert.match(await page.textContent('.tracks .trk:last-child .fitparts'), /km 4,3 a 8,[56]: ↔️ camino de 2 m y tu vehículo mide 2,5 m de ancho/);
      assert.match(await page.textContent('.tracks .trk:last-child .fitl'), /Dato dudoso.*Key:smoothness/s);
      // el mismo camino sin 4x4: la pista muy mala tampoco; sin pedir nada más (ya va sin conexión)
      await page.unroute(overpass); await page.route(overpass, r => r.abort());
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.vehicle.awd = false; await save(); });
      await go('panel'); await go('mapa');
      assert.match(await sum(), /🔴 8,5 km no aptos/);
      // en Navegar, siguiendo la pista: el siguiente trozo no apto por delante
      await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
        watchPosition: ok => { window.__fixAt = (lat, lon) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading: 90, altitude: 600, accuracy: 5}}); return 5; },
        clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      await page.click('.tracks .trk:last-child [data-act=layerFollow]');
      await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('#drv-trk');
      await page.waitForFunction(() => window.__fixAt);
      await page.evaluate(() => window.__fixAt(40, -3.99));
      await page.waitForFunction(() => /No apta en 3,4 km: ↔️ camino de 2 m/.test(document.querySelector('#drv-trk')?.textContent || ''));
      await page.click('[data-act=driveOff]');
    } finally {
      await page.unroute(overpass);
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); S.vehicle.awd = true; delete S.settings.drive?.truck; await save(); delete window.__fixAt; }, before);
    }
  });

  await ok('🌊 vados de la pista contra la altura de vadeo de Vehículo: en la lista, en el mapa y el siguiente en Navegar', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length)), overpass = /\/api\/interpreter$/;
    // una pista buena con un vado de 0,8 m en medio (km 4,3) y otro sin profundidad al final
    const N = (id, lon, tags) => ({type: 'node', id, lat: 40, lon, ...tags ? {tags} : {}});
    const els = [N(1, -4), N(2, -3.9), N(3, -3.85), {type: 'way', id: 10, nodes: [1, 2, 3], tags: {highway: 'track', tracktype: 'grade1'}},
      N(5, -3.95, {ford: 'yes', depth: '0.8'}), N(6, -3.86, {ford: 'yes'})];
    await page.route(overpass, r => r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({elements: els})}));
    const fitl = () => page.textContent('.tracks .trk:last-child .fitl');
    try {
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.layers.forEach(l => { delete l.follow; });
        S.layers.push({id: 'ly_ford', name: 'Pista vado', pts: [], lines: [[[-4, 40], [-3.9, 40], [-3.85, 40]]], fine: true});
        Object.assign(S.vehicle, {type: 'camion', awd: true, width: 2.5, ford: null}); S.settings.drive = {...(S.settings.drive || {}), truck: [{id: 'track'}]}; await save(); }); // i18n: no
      // la altura de vadeo se pone en Vehículo › Medidas y peso
      await go('vehiculo');
      await page.fill('[data-ch=vehicle][data-k=ford]', '0,6'); await page.press('[data-ch=vehicle][data-k=ford]', 'Tab');
      await until(async () => (await import('./js/model.js')).S.vehicle.ford === 0.6);
      await go('mapa');
      await page.click('.tracks .trk:last-child [data-act=fitGet]');
      await page.waitForSelector('.tracks .trk:last-child .fitl summary');
      assert.match(await page.textContent('.tracks .trk:last-child .fitl summary'), /🌊 vados: 2/);
      await page.click('.tracks .trk:last-child .fitl summary');
      assert.match(await fitl(), /🔴 km 4,3: 🌊 vado de 0,8 m: más hondo que tu altura de vadeo \(0,6 m\)/);
      assert.match(await fitl(), /🟡 km 1[12],[0-9]: 🌊 vado sin profundidad conocida: mira antes de cruzar/);
      assert.match(await fitl(), /cambia con la lluvia.*Key:ford/s);
      // en el mapa (lienzo de Leaflet): cada vado que hay que mirar, un círculo de su color con lo que pasa
      const drawn = await page.evaluate(async () => { const {S} = await import('./js/model.js'), {fitDraw} = await import('./js/fitui.js'), out = [];
        const L = {polyline: () => ({bindTooltip: () => null}), circleMarker: (ll, o) => ({bindTooltip: tip => out.push([o.color, tip])})};
        fitDraw(L, {addLayer: () => {}}, S.layers.at(-1), c => c.map(([lon, lat]) => [lat, lon])); return out; });
      assert.deepEqual(drawn.map(d => d[0]), ['#d62828', '#e8a317']);
      assert.match(drawn[0][1], /km 4,3: 🌊 vado de 0,8 m/);
      // en Navegar, siguiendo la pista: el vado por delante
      await page.evaluate(() => { Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
        watchPosition: ok => { window.__fixAt = (lat, lon) => ok({timestamp: Date.now(), coords: {latitude: lat, longitude: lon, speed: 15, heading: 90, altitude: 600, accuracy: 5}}); return 5; },
        clearWatch: () => {}, getCurrentPosition: (ok, ko) => ko()}}); }); // i18n: no
      await page.click('.tracks .trk:last-child [data-act=layerFollow]');
      await page.click('.mapmodes [data-act=driveOn]'); await page.waitForSelector('#drv-trk');
      await page.waitForFunction(() => window.__fixAt);
      await page.evaluate(() => window.__fixAt(40, -3.99));
      await page.waitForFunction(() => /No apta en 3,4 km: 🌊 vado de 0,8 m/.test(document.querySelector('#drv-trk')?.textContent || ''));
      await page.click('[data-act=driveOff]');
    } finally {
      await page.unroute(overpass);
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); S.vehicle.ford = null; delete S.settings.drive?.truck; await save(); delete window.__fixAt; }, before);
    }
  });

  await ok('✔ pista comprobada por mí: se marca con el día de hoy en Mapas y pistas y se quita', async () => {
    const before = (await page.evaluate(async () => (await import('./js/model.js')).S.layers.length));
    try {
      await page.evaluate(async () => { const {S, save} = await import('./js/model.js');
        S.layers.push({id: 'ly_ok', name: 'Pista ok', pts: [], lines: [[[-4, 40], [-3.9, 40]]], fine: true}); await save(); }); // i18n: no
      await go('panel'); await go('mapa');
      const btn = '.tracks .trk:last-child [data-act=layerCheck]';
      assert.equal(await page.getAttribute(btn, 'aria-pressed'), 'false');
      await pick(btn);
      await page.waitForFunction(() => /comprobada por ti el \d/.test(document.querySelector('.tracks .trk:last-child')?.textContent || ''));
      assert.equal(await page.getAttribute(btn, 'aria-pressed'), 'true');
      assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.layers.at(-1).checked), await page.evaluate(async () => (await import('./js/util.js')).today()));
      await pick(btn);
      await until(async () => !('checked' in (await import('./js/model.js')).S.layers.at(-1)));
    } finally {
      await page.evaluate(async n => { const {S, save} = await import('./js/model.js'); S.layers.splice(n); await save(); }, before);
    }
  });

  await ok('potencia del mapa: Ajustes elige Ligero (sin animaciones ni relieve) o Completo, y Automático dice el nivel de ahora', async () => {
    await go('ajustes');
    const sel = '[data-ch=power]'; // i18n: no
    assert.match(await page.textContent(`${sel} option[value=""]`), /Automático \(ahora: (Ligero|Normal|Completo)\)/);
    await page.selectOption(sel, 'lite');
    await until(async () => (await import('./js/model.js')).S.settings.power === 'lite');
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
    await until(async () => { const st = (await import('./js/model.js')).S.settings; return !('power' in st) && !st.powerSlow; });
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

  await ok('fotos del diario: guardan la fecha y el GPS, el original va en la app o en una carpeta y se ve el espacio', async () => {
    const img = new Uint8Array(Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; c.getContext('2d').fillRect(0, 0, 3000, 2000);
      const u = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer()); let x = ''; u.forEach(b => { x += String.fromCharCode(b); }); return btoa(x); }), 'base64'));
    const file = Buffer.from(jpeg({gps: [[36, 30, 0], 'N', [5, 30, 0], 'W'], image: img}));
    // Ajustes › Fotos del diario: el original, dentro de la app
    await go('ajustes'); await page.click('[data-act=setJump][data-g=data]');
    await page.evaluate(() => { const s = document.querySelector('#fotos')?.closest('details'); if (s) s.open = true; });
    assert.match(await page.textContent('main'), /2560 px/);
    await page.selectOption('select[data-ch=origMode]', 'app');
    await page.waitForFunction(() => /La app ocupa .+Almacenamiento/.test(document.getElementById('stPhotos')?.textContent || ''), null, {timeout: 5000});
    await go('hoy');
    await page.setInputFiles('#h_photo', [{name: 'gps.jpg', mimeType: 'image/jpeg', buffer: file}]);
    await page.waitForFunction(() => document.querySelectorAll('#hf img[data-ph]').length >= 1, null, {timeout: 8000});
    const got = await page.evaluate(async () => {
      const {S} = await import('./js/model.js'), {today} = await import('./js/util.js'), P = await import('./js/photos.js'), {readExif} = await import('./js/exif.js');
      const id = S.days.find(x => x.date === today()).photos.at(-1), b = await P.getPhoto(id), o = await P.getPhoto(P.origId(id));
      const bmp = await createImageBitmap(b);
      return {w: bmp.width, gps: readExif(await b.arrayBuffer()), orig: o && o.size, name: o?.name};
    });
    assert.equal(got.w, 2560, 'reducida a 2560 px');
    assert.deepEqual([got.gps.lat, got.gps.lon], [36.5, -5.5], 'con el GPS de la original');
    assert.equal(got.orig, file.length, 'el original, tal cual');
    assert.match(got.name, /^\d{4}-\d\d-\d\d_gps\.jpg$/);
    await page.waitForFunction(() => /Guarda 1 original/.test(document.getElementById('h_space')?.textContent || ''), null, {timeout: 5000});
    page.once('dialog', d => d.accept()); await page.click('[data-act=dayPhotoDel]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(async () => (await import('./js/originals.js')).storedOriginals()), [], 'al quitar la foto, su original también');
    // en una carpeta (la del navegador, OPFS, en lugar del selector): donde hay File System Access
    if (await page.evaluate(() => typeof FileSystemHandle !== 'undefined' && typeof FileSystemHandle.prototype.queryPermission === 'function' && typeof FileSystemFileHandle.prototype.createWritable === 'function')) {
      await page.evaluate(() => { window.showDirectoryPicker = () => navigator.storage.getDirectory(); });
      await go('ajustes'); await page.click('[data-act=setJump][data-g=data]');
      await page.selectOption('select[data-ch=origMode]', 'carpeta');
      await page.click('[data-act=origPick]');
      await page.waitForFunction(() => /Carpeta/.test(document.getElementById('origDir')?.textContent || ''), null, {timeout: 5000});
      await go('hoy');
      await page.setInputFiles('#h_photo', [{name: 'gps.jpg', mimeType: 'image/jpeg', buffer: file}]);
      await page.waitForFunction(() => document.querySelectorAll('#hf img[data-ph]').length >= 1, null, {timeout: 8000});
      const inDir = await page.evaluate(async () => { const d = await navigator.storage.getDirectory(), out = {};
        for await (const [n, h] of d.entries()) if (h.kind === 'file' && /_gps\.jpg$/.test(n)) out[n] = (await h.getFile()).size;
        return out; });
      assert.deepEqual(Object.values(inDir), [file.length], 'escrito en la carpeta, tal cual');
      assert.deepEqual(await page.evaluate(async () => (await import('./js/originals.js')).storedOriginals()), [], 'y no ocupa en la app');
      page.once('dialog', d => d.accept()); await page.click('[data-act=dayPhotoDel]'); await page.waitForTimeout(300);
      await page.evaluate(async names => { const d = await navigator.storage.getDirectory(); for (const n of names) await d.removeEntry(n); }, Object.keys(inDir));
    }
    // dejarlo como estaba
    await page.evaluate(async () => { (await import('./js/originals.js')).setOrigMode(''); await (await import('./js/store.js')).del('orig:carpeta'); delete window.showDirectoryPicker; });
  });

  await ok('modo guantes: en Ajustes, botones y casillas de al menos 48 px en todas partes; se mantiene al recargar (C-10)', async () => {
    await go('ajustes');
    const h = sel => page.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().height), sel);
    const before = await h('button.sm');
    await page.check('input[data-ch=a11y][data-k=gloves]');
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-guantes'));
    assert.ok(await h('button.sm') >= 48 && await h('button.sm') > before, 'botones pequeños más grandes'); // i18n: no
    assert.ok(await h('main button:not(.hq):not(.fold-b):not(.maxb)') >= 48);
    assert.ok(await h('input[data-ch=a11y][data-k=gloves]') >= 26, 'casilla grande'); // i18n: no
    await page.reload(); await started(); await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => document.documentElement.hasAttribute('data-guantes')), 'se mantiene al recargar'); // i18n: no
    await go('enruta');
    assert.ok(await h('[data-act=driveOn]') >= 48);
    await go('ajustes'); await page.uncheck('input[data-ch=a11y][data-k=gloves]');
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-guantes'));
  });
};
