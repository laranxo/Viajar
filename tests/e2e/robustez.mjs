// Pruebas de pantalla: Arranque, dos ventanas, archivos con código, recordatorio de copia, coma decimal, rutas base y fichas de seguridad.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {baseRoute, FAIL, HF0, URL0, assert, browser, go, ok, page, readFile} from './comun.mjs';

// Una ventana nueva tarda en arrancar (más en Actions): espera a que el estado esté cargado, no un tiempo fijo.
const ready = async p => { for (let k = 0; k < 150; k++) { if (await p.evaluate(async () => !!(await import('./js/model.js')).S?.expenses)) return; await p.waitForTimeout(100); } };

/** Corre las pruebas del grupo en la página común. */
export default async () => {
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
    await p.goto(URL0 + '#hoy'); await ready(p);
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
    await a.goto(URL0 + '#hoy'); await ready(a);
    assert.equal(await add(a, 'VENT_A'), true);
    await b.goto(URL0 + '#hoy'); await ready(b); await b.waitForTimeout(300); // se abre otra: A deja de guardar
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
      await p.goto(URL0 + '#hoy'); await ready(p);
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
    await page.click('main [data-act=newRoute]'); await page.click('#newr [data-act=newRouteBase]');
    const ids = await page.locator('#newrBase option').evaluateAll(o => o.map(x => x.value));
    await page.click('[data-act=nrCancel]');
    assert.ok(ids.length >= 15);
    for (const id of ids) {
      await baseRoute(id); await page.waitForTimeout(250);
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
};
