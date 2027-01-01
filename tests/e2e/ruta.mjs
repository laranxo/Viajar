// Pruebas de pantalla: Ruta y Mapa (una sola ruta, editar en el mapa), partidas, sugerencias, flechas y mapa con dos dedos.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {ENGINE, URL0, assert, baseRoute, browser, errors, go, keepOpen, ok, page, pick, until} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await ok('«＋ Nueva ruta»: vacía, copia y una ya hecha, en la misma pantalla; hasta «Crear ruta» no se guarda nada y la de antes no se toca', async () => {
    const S = () => page.evaluate(async () => { const M = await import('./js/model.js'), R = await import('./js/route.js'); return {n: M.S.scenarios.length, name: M.scn().name, base: M.scn().base, ids: R.stopsOf(M.scn()), all: M.S.scenarios.map(x => x.id + R.stopsOf(x))}; });
    await keepOpen(false); // plegado como lo ve el usuario
    const was = await page.evaluate(async () => (await import('./js/model.js')).S.active);
    await go('escenarios');
    const before = await S();
    await page.click('main [data-act=newRoute]'); await page.waitForSelector('#newr');
    await page.click('[data-act=newRouteEmpty]');
    await page.waitForFunction(() => document.activeElement?.id === 'sq');
    assert.match(await page.textContent('label[for=sq]'), /¿De dónde sales\?/);
    const add = async q => { await page.fill('#sq', q); await page.click('form[data-sub=stopSearch] button.pri'); await page.click('[data-act=stopPick][data-i="0"]'); await page.waitForTimeout(300); };
    await add('Algeciras');
    assert.match(await page.textContent('label[for=sq]'), /¿A dónde vas\?/);
    await add('Marrakech');
    // las de en medio: una más, en su sitio; cambiar la llegada y volver
    await page.click('#nrForm [data-act=nrSlot][data-k=mid]'); await page.waitForFunction(() => document.activeElement?.id === 'sq');
    await add('Fez'); assert.equal(await page.locator('#nrForm .nr-mid .nr-stop').count(), 1);
    await pick('#nrForm [data-act=stopDel]'); assert.equal(await page.locator('#nrForm .nr-mid').count(), 0);
    assert.equal(await page.inputValue('#nrName'), 'Algeciras → Marrakech');
    assert.deepEqual((await S()).all, before.all, 'hasta «Crear ruta», nada');
    // un borrador a medias espera al salir y volver
    await go('calendario'); await go('ruta'); await page.waitForSelector('#nrForm');
    await page.fill('#nrStart', '2031-02-03'); await page.dispatchEvent('#nrStart', 'change');
    // escribir y tocar «Crear ruta» sin salir antes del campo: con un solo toque basta
    await page.click('#nrName'); await page.keyboard.press('End'); await page.keyboard.type(' 2');
    await page.click('[data-act=nrCreate]'); await page.waitForSelector('#nrForm', {state: 'detached'});
    const now = await S();
    assert.deepEqual([now.n, now.name, now.ids], [before.n + 1, 'Algeciras → Marrakech 2', ['ALG', 'RAK']]);
    assert.deepEqual(now.all.slice(0, -1), before.all, 'las demás, igual');
    assert.equal(await page.locator('[data-act=daysFromStages]').count(), 0);
    await go('calendario'); assert.equal(await page.inputValue('#start'), '2031-02-03'); await go('ruta');
    // copiar la actual, desde Escenarios: la misma pantalla; cancelar no deja nada
    await go('escenarios'); await page.click('main [data-act=scnDup]'); await page.waitForSelector('#nrForm');
    await page.waitForFunction(() => document.activeElement?.id === 'nrName');
    assert.equal(await page.inputValue('#nrName'), 'Copia de Algeciras → Marrakech 2');
    await page.click('[data-act=nrCancel]'); assert.equal((await S()).n, now.n);
    await page.click('main [data-act=newRoute]'); await page.click('#newr [data-act=scnDup]'); await page.click('[data-act=nrCreate]'); await page.waitForSelector('#nrForm', {state: 'detached'});
    assert.deepEqual([(await S()).name, (await S()).ids], ['Copia de Algeciras → Marrakech 2', ['ALG', 'RAK']]);
    await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.scenarios.pop(); M.S.active = M.S.scenarios.at(-1).id; await M.save(); });
    await baseRoute('R_TN'); await page.waitForTimeout(300);
    assert.equal((await S()).base, 'R_TN');
    await page.evaluate(async id => { const M = await import('./js/model.js'); M.S.scenarios.pop(); M.S.active = id; await M.save(); }, was);
    await keepOpen(true);
    await go('panel'); // la prueba siguiente cambia la ruta en memoria y va a Ruta: si ya estuviera abierta, WebKit recargaría y la perdería
    assert.deepEqual(errors, []);
  });

  await ok('«Mis rutas»: se abre en Ruta, tocar una la pone en uso en toda la app y la lista se cierra', async () => {
    const active = () => page.evaluate(async () => { const M = await import('./js/model.js'); return {id: M.S.active, sel: document.querySelector('#scnSel').value}; });
    await go('ruta');
    const was = (await active()).id;
    await page.click('main [data-act=myRoutes]'); await page.waitForSelector('#mine');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-current')), 'true');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin desbordar');
    const b = page.locator('#mine [data-act=scnUse]').first(), id = await b.getAttribute('data-id');
    await b.click(); await page.waitForSelector('#mine', {state: 'detached'});
    assert.notEqual(id, was); assert.deepEqual(await active(), {id, sel: id});
    await page.click('main [data-act=myRoutes]'); await page.click(`#mine [data-id="${was}"]`); await page.waitForSelector('#mine', {state: 'detached'});
    assert.equal((await active()).id, was);
    await page.click('main [data-act=myRoutes]'); await page.click('#mine a[href="#escenarios"]'); await page.waitForSelector('table.cmp', {state: 'attached'});
    await go('panel');
    assert.deepEqual(errors, []);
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

  await ok('Mapa: la ficha de un punto tiene lo mismo en todas partes, con «⋯» dentro de la ficha, y lo guarda en «Mis sitios»', async () => {
    await go('ruta'); await go('mapa'); await page.waitForTimeout(1200);
    const l = page.locator('#lmap'); await l.evaluate(e => e.scrollIntoView({block: 'center'}));
    const m = await l.boundingBox(); await page.mouse.click(m.x + m.width / 2, m.y + 60); await page.waitForTimeout(300);
    // la ficha de un punto: lo demás en «⋯», que se abre dentro de la ficha y entero a la vista, sin salirse del mapa
    await page.click('.leaflet-popup .pt-acts summary'); await page.waitForTimeout(500);
    const cut = await page.evaluate(() => { const M = document.querySelector('#lmap').getBoundingClientRect(), P = document.querySelector('.leaflet-popup').getBoundingClientRect();
      return [...document.querySelectorAll('.leaflet-popup .pt-acts button, .leaflet-popup .pt-acts a')].map(b => b.getBoundingClientRect())
        .filter(r => r.top < M.top || r.left < Math.max(0, P.left) || r.right > Math.min(innerWidth, P.right) || r.height < 20).length; });
    assert.equal(cut, 0, 'todos los botones caben');
    await page.click('.leaflet-popup [data-act=siteFav]');
    await until(async () => Object.keys((await import('./js/model.js')).S.siteFavs).some(k => k.startsWith('PT_')));
    // se quita y se guarda: si no, al recargar volvería justo donde toca la prueba siguiente. Se acaba en Mapa: ir dos veces
    // seguidas a la misma pantalla recarga la página en WebKit y se perdería la ruta que prepara sin guardar
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); for (const k of Object.keys(S.siteFavs)) if (k.startsWith('PT_')) delete S.siteFavs[k]; await save(); });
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
    await pick('.leaflet-popup [data-act=moveStart]'); await page.waitForTimeout(800);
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

  await ok('vuelta circular: ⋯ › 🔁 en una parada mete una vuelta de un día que vuelve a ella; ↶ Deshacer y otra vez gira', async () => {
    await page.route('https://nominatim.openstreetmap.org/**', r => r.abort()); // el país, con el mapa de fronteras
    const ids = () => page.evaluate(async () => (await import('./js/route.js')).stopsOf((await import('./js/model.js')).scn()));
    const saved = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null});
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; return old; });
    try {
      await go('ruta'); await go('mapa'); await page.waitForTimeout(600);
      const loop = async () => { const before = (await ids()).join(); await page.locator('main .stoplist .stop[data-s="1"] [data-act=stopLoop]').dispatchEvent('click');
        for (let k = 0; k < 40 && (await ids()).join() === before; k++) await page.waitForTimeout(250); return ids(); };
      const L = await loop();
      assert.equal(L.length, 6); assert.deepEqual([L[0], L[1], L[5]], ['TNM', 'RAK', 'RAK'], 'vuelve a Marrakech');
      assert.match(await page.textContent('#toast'), /Vuelta circular de unos \d+ km \(un día\) desde Marrakech/);
      await page.click('[data-act=routeUndo]'); await page.waitForTimeout(300);
      assert.deepEqual(await ids(), ['TNM', 'RAK'], 'se deshace de una vez');
      const L2 = await loop();
      assert.equal(L2.length, 6); assert.notDeepEqual(L2.slice(2, 5), L.slice(2, 5), 'la segunda gira hacia otro lado');
      assert.deepEqual(errors, []);
    } finally {
      await page.unroute('https://nominatim.openstreetmap.org/**');
      await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); await M.save(); }, saved);
    }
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
    await pick(`[data-act=catHide][data-k=${k}]`); await page.waitForTimeout(300);
    assert.ok((await st()).hiddenCats.includes(k), 'oculta');
    assert.ok(await page.locator(`[data-ch=catName][data-k=${k}]`).isVisible(), 'el bloque sigue abierto al repintar: no salta arriba de Ajustes');
    assert.ok(await page.evaluate(() => scrollY > 0), 'se queda en las partidas');
    await go('gastos');
    assert.equal(await page.locator(`#qf button.chip[value=${k}]`).count(), 0, 'oculta: no sale al apuntar');
    await go('ajustes');
    page.once('dialog', d => d.accept());
    await page.locator('.catlist li', {has: page.locator(`[data-ch=catName][data-k=${k}]`)}).locator('details.smenu > summary').click();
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
    await page.click('#acerca ~ .card [data-fb]'); await page.waitForTimeout(200); // el de Acerca de
    assert.equal(await page.inputValue('#fb_text'), 'Falta el peaje de Tánger', 'el borrador sigue');
    await page.click('#helpPanel [data-fbsend=foro]'); await page.waitForTimeout(200);
    const u = new URL(await page.evaluate(() => window.__opened));
    assert.equal(u.pathname, '/new-topic');
    assert.equal(u.searchParams.get('category'), 'ideas-app-viajar');
    assert.match(u.searchParams.get('body'), /^Falta el peaje de Tánger\n\n---\nXeito Overland [\d.]+ · navegador · pantalla ajustes/);
    assert.equal(await page.locator('#helpPanel').count(), 0, 'se cierra al enviar');
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.sugerencia')), null, 'borrador borrado');
    await go('paises');
    assert.ok(await page.locator('main .dat [data-fb=dato]').count() > 0, 'avisar de un dato en Países');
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
  await ok('🔎 buscar sin conexión en lo guardado: lugares, ★ mis sitios por su nota, sitios por categoría, puntos de pistas y viñetas', async () => {
    await page.route('https://nominatim.openstreetmap.org/**', r => r.abort()); // sin respuesta: como sin conexión
    const saved = await page.evaluate(async () => {
      const M = await import('./js/model.js'), S = M.S, sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null, favs: S.siteFavs, layers: S.layers});
      S.siteFavs = {OSM_node_9: {s: {id: 'OSM_node_9', cat: 'agua', svc: [], name: 'Fuente del Moro', lat: 31.6, lon: -7.95}, note: 'buena para llenar', date: '2026-12-22'}};
      S.layers = [...S.layers, {id: 'ly_fl', name: 'Pista del Atlas', color: '#0891b2', lines: [[[-7.9, 31.1], [-7.8, 31.2]]], fine: true,
        pts: [{lat: 31.1, lon: -7.9, name: 'Vado del Tizi'}], rb: {v: 1, sig: 'x', rows: [{id: 'r1', km: 1, lat: 31.15, lon: -7.85, icon: '⚠️', text: 'Pozo seco', danger: 0, note: ''}]}}];
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; await M.save(); return old; });
    await go('ruta');
    const search = async q => { await page.fill('#sq', q); await page.click('form[data-sub=stopSearch] button.pri'); 
      await page.waitForFunction(() => !document.querySelector('#sres').textContent.includes('…'));
      return page.$$eval('#sres li', ls => ls.map(l => l.textContent.replace(/\s+/g, ' ').trim())); };
    let r = await search('llenar');
    assert.match(r.join('|'), /💾 En lo guardado/, 'sin conexión: lo guardado');
    assert.match(r[1], /🚰 ★ Fuente del Moro · buena para llenar/, 'mi sitio, por su nota');
    assert.ok(await page.locator('#sres [data-act=goHere]').count() >= 1, '🎯 Ir aquí en cada uno');
    r = await search('tizi'); assert.match(r[1], /📌 Vado del Tizi · Pista del Atlas/, 'punto de una pista');
    r = await search('pozo'); assert.match(r[1], /📋 ⚠️ Pozo seco · Pista del Atlas/, 'viñeta del roadbook');
    r = await search('marrakech'); assert.match(r[1], /📍 Marrakech/i, 'lugar de la app');
    r = await search('zzzz'); assert.deepEqual(r, ['Sin resultados.']);
    await search('tizi'); await page.click('#sres [data-act=stopPick][data-i="0"]'); await page.waitForTimeout(500);
    const last = await page.evaluate(async () => { const M = await import('./js/model.js'), R = await import('./js/route.js'); return M.place(R.stopsOf(M.scn()).at(-1)); });
    assert.deepEqual([last.name, last.lat, last.lon], ['Vado del Tizi', 31.1, -7.9], 'se añade a la ruta');
    await page.unroute('https://nominatim.openstreetmap.org/**');
    await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), {legs: o.legs, origin: o.origin}); M.S.siteFavs = o.favs; M.S.layers = o.layers; await M.save(); }, saved);
  });
  await ok('⛔ evitar por tramo: un tramo evita peajes aunque la ruta no, lo dice plegado y se vuelve a trazar; «como toda la ruta» lo quita', async () => {
    const saved = await page.evaluate(async () => {
      const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null, avoid: sc.avoid ?? ''});
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: null, toll: null, ferryEur: null}, {a: 'RAK', b: 'ERR', terrain: 'convencional', km: null, toll: null, ferryEur: null}];
      sc.avoid = ''; M.S.live.osrm['TNM>RAK'] = {km: 580, geom: [[-5.8, 35.8], [-8, 31.6]], engine: 'OSRM coche', date: '2026-12-22'}; await M.save(); return old; });
    await go('panel'); await go('ruta'); // desde otra pantalla: ir a #ruta estando ya en Ruta no repinta
    const leg = page.locator('main li.leg[data-i="0"]');
    await leg.locator('summary').click();
    assert.equal(await leg.locator('select[data-ch=legAvoid]').inputValue(), '*', 'de serie, como toda la ruta');
    assert.match(await leg.locator('select[data-ch=legAvoid] option[value="*"]').textContent(), /Como toda la ruta \(Nada\)/);
    await leg.locator('select[data-ch=legAvoid]').selectOption('peajes'); await page.waitForTimeout(300);
    const st = () => page.evaluate(async () => { const M = await import('./js/model.js'); return {avoid: M.scn().legs.map(l => l.avoid ?? null), cached: !!M.S.live.osrm['TNM>RAK']}; });
    assert.deepEqual(await st(), {avoid: ['peajes', null], cached: false}, 'solo ese tramo, y su trazado se vuelve a pedir');
    assert.match(await page.locator('main li.leg[data-i="0"] summary').textContent(), /⛔ Peajes/);
    assert.doesNotMatch(await page.locator('main li.leg[data-i="1"] summary').textContent(), /⛔/);
    await page.locator('main li.leg[data-i="0"] summary').click().catch(() => {});
    const sel = page.locator('main li.leg[data-i="0"] select[data-ch=legAvoid]');
    if (!await sel.isVisible()) await page.locator('main li.leg[data-i="0"] summary').click();
    await sel.selectOption('*'); await page.waitForTimeout(300);
    assert.deepEqual((await st()).avoid, [null, null], '«como toda la ruta» quita lo suyo');
    await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); await M.save(); }, saved);
  });
  await ok('⏱ horas de visita: se apuntan en el tramo, salen plegadas y las etapas las cuentan (el día que no cabe acaba en la parada)', async () => {
    const saved = await page.evaluate(async () => {
      const M = await import('./js/model.js'), sc = M.scn(), old = structuredClone({legs: sc.legs, origin: sc.origin ?? null, stageKm: M.S.settings.stageKm ?? null});
      sc.legs = [{a: 'TNM', b: 'RAK', terrain: 'convencional', km: 300, toll: null, ferryEur: null}, {a: 'RAK', b: 'ERR', terrain: 'convencional', km: 400, toll: null, ferryEur: null}];
      M.S.settings.stageKm = 500; await M.save(); return old; });
    await go('panel'); await go('ruta'); // desde otra pantalla: ir a #ruta estando ya en Ruta no repinta
    const stagesTxt = () => page.locator('main ol.dense').first().textContent();
    assert.doesNotMatch(await stagesTxt(), /⏱/);
    const leg = page.locator('main li.leg[data-i="0"]');
    await leg.locator('summary').click();
    await leg.locator('input[data-f=visit]').fill('3'); await leg.locator('input[data-f=visit]').dispatchEvent('change'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).scn().legs[0].visit), 3);
    assert.match(await page.locator('main li.leg[data-i="0"] summary').textContent(), /⏱ 3 h/);
    const txt = await stagesTxt();
    assert.match(txt, /300 km · ⏱ 2 h/, 'día 1: llega y visita lo que cabe');
    assert.match(txt, /400 km · ⏱ 1 h/, 'día 2: el resto de la visita por la mañana');
    await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), {legs: o.legs, origin: o.origin}); M.S.settings.stageKm = o.stageKm; await M.save(); }, saved);
  });
};
