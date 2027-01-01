// Pruebas de pantalla: Gastos y Diario del día, Hoy, En ruta con el cuentakilómetros, gasolineras, talleres, sitios útiles, Cuaderno, Libro, rutas base, equipaje y mis sitios.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {baseRoute, assert, errors, go, keepOpen, ok, until, page, pick, W, saveWin, useVeh} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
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
    assert.match(await page.textContent('.ph-menu:has(label[for=q_photo]) summary'), /✓/);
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
    // apuntar un gasto no borra lo que hay a medio escribir en «El día», ni guardar el día lo que hay en «Apuntar gasto»
    await page.fill('#h_n', 'a medias'); await page.fill('#h_name', ''); await page.fill('#q_amt', '3'); await page.click('.chip[value=vida]'); await page.waitForTimeout(400);
    assert.deepEqual([await page.inputValue('#h_n'), await page.inputValue('#h_name'), await page.inputValue('#q_amt')], ['a medias', '', '']);
    await page.fill('#q_amt', '55'); await page.click('.chip[data-fuel]'); await page.fill('#q_l', '30'); await page.selectOption('#q_c', 'PT');
    await page.click('#hf button.pri'); await page.waitForTimeout(400);
    assert.deepEqual([await page.inputValue('#q_amt'), await page.inputValue('#q_l'), await page.isVisible('#q_l')], ['55', '30', true], 'el repostaje a medias sigue abierto');
    assert.match(await page.textContent('#q_def'), /Portugal/, 'la línea de lo que se guarda, al día');
    assert.equal(await page.inputValue('#h_name'), '', 'el sitio se puede dejar vacío');
    assert.ok(await page.isVisible('label[for=h_photo]') || await page.isVisible('.day-ph .ph-menu summary'), '«Añadir fotos», a la vista');
    // un importe a medias no cambia de moneda al guardar el día en otro país
    await page.fill('#q_amt', '55'); const cur = await page.inputValue('#q_cur'), other = cur === 'MAD' ? 'TR' : 'MA';
    await page.selectOption('#h_c', other); await page.fill('#h_name', 'Camping Dos'); await page.click('#hf button.pri'); await page.waitForTimeout(400);
    assert.deepEqual([await page.inputValue('#q_amt'), await page.inputValue('#q_cur'), await page.inputValue('#h_c')], ['55', cur, other]);
    await page.selectOption('#h_c', 'ES'); await page.click('#hf button.pri'); await page.waitForTimeout(300);
    await go('diario');
    assert.match(await page.textContent('main'), /Día a día \(\d+\)/);
    await go('gastos');
    assert.match(await page.textContent('main'), /Real\/día/);
  });

  await ok('cambiar de ruta cambia la moneda propuesta en Hoy, Gastos y la calculadora (de Marruecos a la de esquí)', async () => {
    const was = await page.evaluate(async () => { // un diario aparte con un gasto en Marruecos y las dos rutas
      const {S, DB, save, newScenario} = await import('./js/model.js'), {newJournal} = await import('./js/journal.js'), {render} = await import('./js/events.js');
      const old = {active: S.active, journalId: S.journalId}, J = newJournal('Moneda');
      const ma = {...newScenario(), id: 'tMA', name: 'Prueba Marruecos'}, ski = {...newScenario(DB.routes.find(r => r.id === 'R_AD_SKI')), id: 'tSKI', name: 'Prueba esquí'};
      S.scenarios.push(ma, ski); S.journals.push(J); S.journalId = J.id; S.active = ma.id;
      S.expenses.push({id: 'tMAD', journal: J.id, kind: 'gasto', date: '2026-12-20', country: 'MA', cat: 'vida', amount: 50, cur: 'MAD', rate: 10.9, eur: 4.6, rateKind: 'propio', scenario: ma.id});
      await save(); render(); return old; });
    const seen = async () => { const o = {}; for (const v of ['hoy', 'gastos']) { await go(v); o[v] = [await page.inputValue('#q_cur'), await page.inputValue('#q_c'), await page.inputValue('#cx_from')]; } return o; };
    try {
      assert.deepEqual(await seen(), {hoy: ['MAD', 'MA', 'MAD'], gastos: ['MAD', 'MA', 'MAD']});
      await page.selectOption('#scnSel', 'tSKI'); await until(() => document.querySelector('#q_cur')?.value === 'EUR');
      assert.deepEqual(await seen(), {hoy: ['EUR', 'ES', 'EUR'], gastos: ['EUR', 'ES', 'EUR']});
      // el gasto ya guardado conserva lo suyo; «Editar» está a la vista y, al cambiar el país, propone su moneda
      await page.click('.exp[data-id=tMAD] summary'); await page.click('[data-act=expEdit][data-id=tMAD]');
      assert.deepEqual([await page.inputValue(W('amount')), await page.inputValue(W('cur')), await page.inputValue(W('country'))], ['50', 'MAD', 'MA']);
      await page.selectOption(W('country'), 'AD'); assert.equal(await page.inputValue(W('cur')), 'EUR');
      await page.fill(W('amount'), '12,5'); await page.fill(W('notes'), 'Forfait');
      if (process.env.SHOT) { await page.screenshot({path: process.env.SHOT}); }
      await saveWin();
      assert.match(await page.textContent('.exp[data-id=tMAD]'), /12,50 €[^]*Andorra[^]*Forfait/);
    } finally {
      await page.evaluate(async was => { const {S, save} = await import('./js/model.js'); const J = S.journals.find(j => j.name === 'Moneda');
        S.expenses = S.expenses.filter(e => e.journal !== J?.id); S.journals = S.journals.filter(j => j !== J);
        S.scenarios = S.scenarios.filter(s => !['tMA', 'tSKI'].includes(s.id)); Object.assign(S, was); await save(); }, was);
    }
  });

  await ok('cada ruta, un viaje: pregunta de qué ruta son los apuntes de antes y, al cambiar, cambian diario, presupuesto y vehículo', async () => {
    const was = await page.evaluate(async () => {
      const {S, DB, save, newScenario} = await import('./js/model.js'), {render} = await import('./js/events.js');
      const old = structuredClone({active: S.active, journalId: S.journalId, vehicleId: S.vehicleId, vehicles: S.vehicles, scenarios: S.scenarios, journals: S.journals, expenses: S.expenses, days: S.days, settings: S.settings});
      const R = (id, name, r) => ({...newScenario(r), id, name});
      S.scenarios = [R('tMA', 'Prueba Marruecos', DB.routes.find(r => r.legs.some(l => l[1] === 'TNG' || l[1] === 'RAK'))), R('tSKI', 'Prueba esquí', DB.routes.find(r => r.id === 'R_AD_SKI'))];
      S.vehicles.push({...structuredClone(S.vehicle), id: 'tCar', name: 'Coche de prueba', example: undefined});
      S.journals = [{id: 'tOld', name: '', scenario: null, created: '2026-12-01'}]; S.days = []; S.journalId = 'tOld'; S.active = 'tMA'; S.vehicleId = old.vehicleId; S.settings.budget = 4000;
      S.expenses = [{id: 'tM', journal: 'tOld', kind: 'gasto', date: '2026-12-20', country: 'MA', cat: 'vida', amount: 50, cur: 'MAD', rate: 10, eur: 5, rateKind: 'propio'}];
      await save(); render(); return old; });
    const state = () => page.evaluate(async () => { const M = await import('./js/model.js'); return [M.S.active, M.journal().scenario, M.S.vehicleId, M.budgetOf()]; });
    try {
      await page.selectOption('#scnSel', 'tSKI'); await go('gastos');
      assert.match(await page.textContent('.trip-ask'), /1 gastos e ingresos|1 gasto/);
      assert.equal(await page.inputValue('#tripRoute'), 'tMA');
      if (process.env.SHOT2) await page.screenshot({path: process.env.SHOT2});
      await page.click('[data-act=tripAssign]'); await until(() => !document.querySelector('.trip-ask'));
      assert.equal(await page.locator('.exp').count(), 0, 'la de esquí empieza sin gastos');
      await useVeh('tCar');
      await go('presupuesto'); await page.fill('[data-ch=budget]', '600'); await page.press('[data-ch=budget]', 'Tab');
      await until(async () => (await import('./js/model.js')).budgetOf() === 600);
      assert.deepEqual(await state(), ['tSKI', 'tSKI', 'tCar', 600]);
      await page.selectOption('#scnSel', 'tMA'); await until(async () => (await import('./js/model.js')).S.active === 'tMA');
      assert.deepEqual(await state(), ['tMA', 'tMA', was.vehicleId, 4000]);
      await go('gastos'); assert.equal(await page.locator('.exp').count(), 1);
      // pasar el gasto a la otra ruta
      await page.click('.exp[data-id=tM] summary'); await page.click('[data-act=expEdit][data-id=tM]'); await page.selectOption(W('route'), 'tSKI');
      await saveWin(); await until(() => !document.querySelector('.exp'));
      await page.reload(); await page.waitForFunction(() => window.xoStarted);
      await page.selectOption('#scnSel', 'tSKI'); await go('gastos');
      assert.equal(await page.locator('.exp[data-id=tM]').count(), 1);
    } finally {
      await page.evaluate(async was => { const {S, save} = await import('./js/model.js'); Object.assign(S, was); await save(); }, was);
    }
  });

  await ok('Hoy: repostaje con litros, cuentakilómetros y 📍 a la vista (también en iPhone)', async () => {
    await go('hoy');
    await page.context().grantPermissions(['geolocation']).catch(() => {}); // WebKit no siempre lo admite: se simula abajo
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({coords: {latitude: 31.6295, longitude: -7.9811}}); });
    const fuel = () => page.evaluate(async () => (await import('./js/model.js')).S.expenses.filter(e => e.cat === 'combustible'));
    const before = (await fuel()).length;
    assert.ok(await page.isVisible('#q_loc'), '📍 a la vista sin desplegar «Más»');
    assert.equal(await page.locator('#qf > .chips .chip').count(), 4, 'las 4 partidas que más usas, a la vista');
    assert.ok(await page.locator('#qf details.fx .chip:not(.inc)').count() > 3, 'las demás, en «Más»');
    // lo que se va a guardar, a la vista aunque «Más» esté cerrado: país, y en Gastos la fecha; sin fecha, hoy
    await go('gastos'); await page.fill('#q_date', '2026-01-05'); await page.selectOption('#q_c', 'PT');
    await page.waitForFunction(() => /5 ene 2026 · Portugal/.test(document.querySelector('#q_def').textContent));
    await page.fill('#q_date', ''); await page.fill('#q_amt', '7.25'); await page.locator('#qf > .chips .chip:not([data-fuel])').first().click(); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(async () => { const {S, save} = await import('./js/model.js'), {today} = await import('./js/util.js'), e = S.expenses.pop(); await save(); return e.amount === 7.25 && e.country === 'PT' && e.date === today(); }), 'sin fecha no se bloquea: se apunta con la de hoy');
    await go('hoy');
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

  await ok('cómo quieres repostar: estrategia, países y paradas que se evitan, precio por gasolinera y volver a lo de serie', async () => {
    const get = k => page.evaluate(async k => (await import('./js/model.js')).S.settings[k], k);
    const prev = await page.evaluate(async () => {
      const {newScenario, save, S, DB} = await import('./js/model.js'), prev = S.active, sc = newScenario(DB.routes.find(r => r.id === 'R_BALC_TR'));
      S.scenarios.push(sc); S.active = sc.id; await save();
      return {prev, id: sc.id};
    });
    const text = async () => (await page.textContent('main')).replace(/\s+/g, ' ');
    try {
      await go('combustible');
      assert.match(await text(), /Países que cruzas sin repostar.*Italia: gastas [\d.]+ l comprados en .+? y ahorras [\d.]+ €/);
      assert.match(await text(), /Da para [\d.]+ km, hasta /);
      assert.equal(await page.locator('[data-act=fuelReset]').count(), 0, 'todo de serie: nada que deshacer');
      // comparar opciones: las casillas cambian lo que sale en el mapa y «Usar este» lo elige
      const dots = () => page.locator('#map circle[r="5"], #map circle[r="8"], #map circle[r="11"]').count();
      await page.waitForSelector('#map text'); assert.equal(await page.locator('[data-ch=fuelCmp]:checked').count(), 2);
      const two = await dots();
      await page.check('[data-ch=fuelCmp][data-id=fuelModelleno]'); await until(n => document.querySelectorAll('#map circle[stroke]').length > n, two);
      for (const c of ['fuelModepocas', 'fuelModelleno', 'fuelModebarato']) await page.uncheck(`[data-ch=fuelCmp][data-id=${c}]`);
      await until(() => !document.querySelector('#map circle[stroke]'));
      await page.click('td [data-act=fuelSet][data-v=lleno]');
      await until(async () => (await import('./js/model.js')).S.settings.fuelMode === 'lleno');
      await page.click('.seg [data-act=fuelSet][data-v=pocas]');
      await page.waitForSelector('[data-s=fuelMinStop]');
      assert.equal(await page.getAttribute('.seg [data-act=fuelSet][data-v=pocas]', 'aria-pressed'), 'true');
      await page.fill('[data-s=fuelMinStop]', '25,5'); await page.keyboard.press('Tab');
      await until(async () => (await import('./js/model.js')).S.settings.fuelMinStop === 25.5);
      // una parada: sale del plan, queda marcada entre los sitios donde no y se vuelve a poner desde ahí
      const place = page.locator('button[data-act=fuelSkip][data-k^="p:"]').first(), k = await place.getAttribute('data-k');
      await place.click(); await page.waitForSelector(`.chip[data-k="${k}"][aria-pressed=true]`);
      assert.equal(await page.locator(`td [data-k="${k}"]`).count(), 0, 'ya no está en la ruta de gasolineras');
      await page.click(`.chip[data-k="${k}"]`); await page.waitForSelector(`td [data-k="${k}"]`);
      // un país
      await page.click('.chip[data-act=fuelSkip][data-k=TR]');
      await page.waitForSelector('.chip[data-k=TR][aria-pressed=true]');
      assert.deepEqual(await get('fuelSkip'), ['TR']);
      // de serie, las baratas a 10 km de la ruta: el aviso dice que faltan y ofrece bajarlas; con la media, no sale
      assert.match(await page.textContent('#fuelPriceNote'), /Faltan los precios de .*media del país/s);
      assert.ok(await page.isVisible('#fuelPriceNote [data-act=fuelPrices]'));
      // al pulsarlo se ve que está bajando, también al volver a la pantalla, y al acabar dice cómo ha ido
      let free; const wait = new Promise(r => { free = r; }), url = /huggingface\.co.*gasolineras/;
      await page.route(url, async r => { await wait; await r.fulfill({status: 404, body: ''}); });
      await page.click('#fuelPriceNote [data-act=fuelPrices]');
      await page.waitForSelector('#fuelPriceNote [data-act=fuelPrices]:disabled');
      assert.match(await page.textContent('[data-act=fuelPrices]'), /⏳ Descargando precios/);
      await go('hoy'); await go('combustible');
      assert.ok(await page.isDisabled('[data-act=fuelPrices]'), 'sigue bajando');
      free(); await page.waitForSelector('[data-act=fuelPrices]:enabled');
      assert.match(await page.textContent('#toast'), /No se han podido descargar los precios/);
      await page.unroute(url);
      await page.route(url, r => r.fulfill({json: {date: new Date().toISOString().slice(0, 10), src: 'mimit_carb', s: [[0, 0, 1.5, 1.6, 'Prueba', '2026-12-18']]}}));
      await page.click('[data-act=fuelPrices]');
      await page.waitForFunction(() => /Precios descargados/.test(document.querySelector('#toast').textContent));
      const came = (await page.textContent('#toast')).replace(/^.*: |\.$/g, '').split(/, | y | e /);
      assert.equal(new Set(came).size, came.length, 'cada país, una vez: ' + came);
      await page.unroute(url);
      await page.click('.seg [data-act=fuelSet][data-k=fuelNear][data-v="0"]');
      await page.waitForFunction(() => !document.querySelector('#fuelPriceNote'));
      await page.click('[data-act=fuelReset]');
      await page.waitForFunction(() => !document.querySelector('[data-act=fuelReset]'));
      assert.deepEqual([await get('fuelMode'), await get('fuelNear'), await get('fuelSkip')], ['barato', 10, []]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    } finally {
      await page.evaluate(async ({prev, id}) => {
        const {S, save} = await import('./js/model.js'), {defaultSettings} = await import('./js/defaults.js'), D = defaultSettings();
        for (const k of ['fuelMode', 'fuelNear', 'fuelMinStop', 'fuelSkip']) S.settings[k] = D[k];
        S.scenarios = S.scenarios.filter(x => x.id !== id); S.active = prev; await save();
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
    await page.click('[data-act=wsNew]'); await page.fill(W('name'), 'Taller Mohamed'); await page.fill(W('phone'), '+216 1'); await saveWin();
    assert.match(await page.textContent('main'), /Taller Mohamed/);
    await page.click('[data-act=wsEdit][data-id=W_TN_SFX]'); await page.fill(W('phone'), '+216 74 000 000'); await saveWin();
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
    const partial = await page.locator('main ul.sitelegs li').count();
    assert.ok(partial > 0, 'lo de la primera parte ya se ve');
    failAfter = Infinity;
    await page.click('[data-act=sitesGet]');
    await page.waitForSelector('[data-act=sitesGet]:has-text("Actualizar sitios")', {timeout: 10000});
    assert.match(await page.textContent('main'), /sitios de OpenStreetMap \(ODbL\) a menos de 20 km/);
    const camps = await page.locator('main ul.sitelegs li').count();
    // tras cada filtro, espera a que la lista se repinte (en Actions 300 ms no siempre bastan)
    const stopsCount = n => page.waitForFunction(n => document.querySelectorAll('main ul.sitelegs li').length === n, n, {timeout: 5000}).catch(() => {});
    assert.ok(camps > partial, 'sigue desde donde se quedó');
    assert.doesNotMatch(await page.textContent('main'), /Descarga a medias/);
    assert.ok(camps > 0, 'lista por tramo');
    assert.match(await page.textContent('main'), /No cabe: altura máxima 3 m/);
    // cajeros: no salen hasta elegirlos
    assert.doesNotMatch(await page.textContent('main details'), /Cajero/);
    await page.click('[data-act=siteCat][data-k=dinero]'); await page.waitForTimeout(300);
    assert.equal(await page.getAttribute('[data-act=siteCat][data-k=dinero]', 'aria-pressed'), 'true');
    assert.ok(await page.locator('main ul.sitelegs li').count() > camps);
    await page.click('[data-act=siteCat][data-k=dinero]'); await stopsCount(camps); // sin cajeros otra vez antes del siguiente filtro
    // un camping con agua sale también al buscar solo agua
    const rows = () => page.evaluate(() => [...document.querySelectorAll('main ul.sitelegs li')].map(li => li.closest('details').querySelector('summary').textContent.trim().slice(0, 40) + ' | ' + li.textContent.trim().slice(0, 60)));
    const before = await rows();
    await page.click('[data-act=siteCat][data-k=pernocta]'); await stopsCount(camps);
    const after = await rows();
    assert.equal(after.length, camps, 'solo agua: los campings con agua siguen; faltan: ' + before.filter(x => !after.includes(x)).join(' ¦ ') + ' · sobran: ' + after.filter(x => !before.includes(x)).join(' ¦ ') + ' · antes ' + before.length);
    await page.click('[data-act=siteCat][data-k=pernocta]'); await page.waitForTimeout(300);
    // campings públicos: 🏛 con su gestor, reserva y web; «Solo públicos o gratis» deja solo esos para dormir
    const main0 = await page.textContent('main');
    assert.match(main0, /🏛 público \(Parque Nacional de Prueba\) · .*reserva obligatoria/);
    assert.ok(await page.locator('main ul.sitelegs li a[href="https://example.org/reservas"]', {hasText: 'Reservar o ver normas'}).count() > 0);
    await page.selectOption('#sitePub', '1');
    await page.waitForFunction(n => document.querySelectorAll('main ul.sitelegs li').length < n, camps, {timeout: 5000}).catch(() => {});
    const pubs = await page.locator('main ul.sitelegs li').count();
    assert.ok(pubs > 0 && pubs < camps, 'solo los públicos');
    assert.equal(await page.locator('main ul.sitelegs li', {hasText: '🏛 público'}).count(), pubs);
    // en EE. UU., un camping público sin web enlaza a la búsqueda de Recreation.gov; fuera, nada
    const links = await page.evaluate(async () => { const u = await import('./js/sitesui.js'), s = {id: 'OSM_node_9', cat: 'pernocta', pub: 1, name: 'Goblin Valley'};
      return [u.siteLinks({...s, lat: 38.5, lon: -110.5}), u.siteLinks({...s, lat: 40.4, lon: -3.7})]; });
    assert.match(links[0][0].url, /^https:\/\/www\.recreation\.gov\/search\?q=Goblin%20Valley$/); assert.deepEqual(links[1], []);
    await page.selectOption('#sitePub', '');
    await stopsCount(camps);
    assert.equal(await page.locator('main ul.sitelegs li').count(), camps, 'otra vez todos los sitios');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    // «Tu vehículo › Solo donde cabe»: el camping de 3 m de altura máxima desaparece para el camión de 3,5 m, y vuelve al quitarlo
    await page.selectOption('#siteFit', '1');
    await page.waitForFunction(n => document.querySelectorAll('main ul.sitelegs li').length < n, camps, {timeout: 5000}).catch(() => {});
    assert.ok(await page.locator('main ul.sitelegs li').count() < camps, 'quita los que no caben');
    assert.doesNotMatch(await page.textContent('main ul.sitelegs'), /No cabe/);
    await page.selectOption('#siteFit', '');
    await page.waitForFunction(n => document.querySelectorAll('main ul.sitelegs li').length === n, camps, {timeout: 5000}).catch(() => {});
    assert.equal(await page.locator('main ul.sitelegs li').count(), camps);
    // marcar un sitio como cerrado: deja de salir y se puede deshacer
    await page.locator('main ul.sitelegs li [data-act=siteClosed]').first().dispatchEvent('click'); await stopsCount(camps - 1);
    assert.equal(await page.locator('main ul.sitelegs li').count(), camps - 1, 'cerrado: uno menos');
    await page.click('[data-act=siteUnmark]'); await stopsCount(camps);
    assert.equal(await page.locator('main ul.sitelegs li').count(), camps, 'deshacer cerrado');
    // ⚑ avisar a OpenStreetMap (D-13): la nota lleva el punto del sitio y el motivo, y queda con su enlace
    let posted = null;
    await page.route('https://api.openstreetmap.org/**', r => { posted = r.request().postData(); r.fulfill({status: 200, contentType: 'application/json', body: '{"properties":{"id":4242}}'}); });
    await page.locator('main ul.sitelegs li [data-act=siteNote]').first().dispatchEvent('click'); await page.waitForTimeout(200);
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
    await first.locator('details.smenu > summary').click(); await first.locator('[data-act=siteFav]').click(); await page.waitForTimeout(300);
    if ((firstKm ? +firstKm.replace('.', '') : 0) <= 150) assert.match(await page.textContent('#favAhead'), new RegExp(firstName));
    await pick('main ul.stops li [data-act=siteFav]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#favAhead').count(), 0, 'sin míos, sin aviso');
    // el agua de Combustible cuenta los campings con agua junto a la ruta
    await go('combustible');
    const fuelTxt = await page.textContent('main');
    assert.match(fuelTxt, /Agua: tramo [^→]+→ Camping \d+ \(/);
    assert.match(fuelTxt, /Cuenta \d+ fuentes, puntos de agua y campings con agua a menos de 5 km/);
    await page.unroute(overpass);
  });

  await ok('sitios útiles de los archivos por país: sin Overpass, con la fecha de los datos y solo los opcionales elegidos', async () => {
    const asked = [], base = /viajar-sitios\/resolve\/main\/v\d+\//, overpass = /\/api\/interpreter$/;
    let osm = 0;
    await page.route(overpass, r => { osm++; return r.fulfill({status: 504, body: ''}); });
    // un camping en mitad de cada tramo, en un solo archivo que cubre el mundo
    const pts = await page.evaluate(async () => { const [{scn}, {legLine}] = await Promise.all(['model', 'geo'].map(m => import(`./js/${m}.js`)));
      return scn().legs.filter(l => l.terrain !== 'ferry').map(legLine).filter(l => l.length > 1).map(l => l[Math.floor(l.length / 2)]); });
    const item = (p, i, cat, name) => ({id: `OSM_node_${900000 + i}`, cat, svc: [], name: `${name} ${i}`, lat: p.lat, lon: p.lon, kind: cat === 'hotel' ? 'hotel' : 'camp_site'});
    const cells = Object.fromEntries([...Array(180)].map((_, i) => [i - 90, [-180, 179]])), date = '2026-12-14';
    const body = {'base/ES': {date, items: pts.map((p, i) => item(p, i, 'pernocta', 'Camping de archivo'))}, 'hotel/ES': {date, items: pts.map((p, i) => item(p, 1000 + i, 'hotel', 'Hotel de archivo'))}};
    const file = () => [{f: 'ES', c: 'ES', n: pts.length, b: 1000, cells}];
    await page.route(base, async r => {
      const f = new URL(r.request().url()).pathname.replace(/^.*\/v\d+\//, '').replace('.json.gz', ''); asked.push(f);
      const {gzipSync} = await import('node:zlib');
      const o = f === 'index' ? {date, fmt: +/\/v(\d+)\//.exec(r.request().url())[1], files: {base: file(), hotel: file()}} : body[f];
      return o ? r.fulfill({contentType: 'application/gzip', headers: {'Access-Control-Allow-Origin': '*'}, body: gzipSync(JSON.stringify(o))}) : r.fulfill({status: 404, body: ''});
    });
    await go('mapa');
    await page.click('[data-act=sitesGet]');
    await page.waitForFunction(() => /Datos de OpenStreetMap del/.test(document.querySelector('main').textContent), null, {timeout: 15000});
    const main = await page.textContent('main');
    assert.match(main, /Camping de archivo/);
    assert.match(main, new RegExp(`${pts.length} sitios de OpenStreetMap \\(ODbL\\)`));
    assert.deepEqual(asked.filter(f => f !== 'index'), ['base/ES'], 'los hoteles, solo si se eligen');
    assert.equal(osm, 0, 'no se pregunta a Overpass');
    await page.evaluate(() => document.querySelector('[data-act=siteCat][data-k=hotel]').click());
    await page.waitForFunction(() => /han cambiado desde entonces/.test(document.querySelector('main').textContent), null, {timeout: 5000});
    await page.click('[data-act=sitesGet]');
    await page.waitForFunction(() => /Hotel de archivo/.test(document.querySelector('main').textContent), null, {timeout: 15000});
    assert.deepEqual(asked.filter(f => f !== 'index').slice(1), ['base/ES', 'hotel/ES']);
    // Sitios sin conexión: se guarda un país entero, se busca en él y se quita
    const off = '#offsites li:has([data-c=ES])', shown = re => page.waitForFunction(x => new RegExp(x).test(document.querySelector('#offsites')?.textContent), re, {timeout: 15000});
    await go('panel'); await go('mapa'); await page.waitForSelector(`${off} [data-act=offGet]`);
    assert.match(await page.textContent('[data-act=offRoute]'), /^Guardar los de mi ruta · /);
    await page.click(`${off} [data-act=offGet]`); await shown('✓ Guardado');
    assert.match(await page.textContent(off), /datos del 14/);
    const before = asked.length;
    await page.click('[data-act=sitesGet]'); await page.waitForTimeout(1000);
    assert.deepEqual(asked.slice(before).filter(f => f !== 'index'), [], 'lo guardado no se vuelve a bajar');
    page.once('dialog', d => d.accept()); await page.click(`${off} [data-act=offDel]`);
    await page.waitForSelector(`${off} [data-act=offDel]`, {state: 'detached'});
    assert.deepEqual(await page.evaluate(async () => (await (await import('./js/store.js')).keys('pois:')).filter(k => k.endsWith('.gz'))), []);
    await page.evaluate(() => document.querySelector('[data-act=siteCat][data-k=hotel]').click());
    await page.unroute(base); await page.unroute(overpass);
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
    // todo desplegado al entrar; móvil: cifras en una fila, mapa bajo y sin índice; pantalla ancha: índice y mapa tras las etapas (Manu 2026-12-22)
    await keepOpen(false); await go('panel'); await go('cuaderno');
    const lay = () => page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top, k = [...document.querySelectorAll('.cdn .kpi')].map(e => Math.round(e.getBoundingClientRect().top));
      return {closed: document.querySelectorAll('main .fold-h:not(.fold-open)').length, idx: !!document.querySelector('.cdn-idx').offsetParent, row: new Set(k).size, mapH: document.querySelector('#map').getBoundingClientRect().height, mapFirst: y('#map') < y('#cdn-etapas'), side: document.querySelector('#map').getBoundingClientRect().left >= document.querySelector('.cdn-st').getBoundingClientRect().right}; });
    assert.deepEqual(await lay(), {closed: 0, idx: false, row: 1, mapH: 230, mapFirst: true, side: false}, 'móvil');
    await page.setViewportSize({width: 1280, height: 800});
    try {
      const w = await lay();
      assert.deepEqual([w.closed, w.idx, w.mapFirst, w.side], [0, true, false, true], 'ordenador: índice y el mapa junto a las etapas');
      assert.ok(w.mapH > 300, 'mapa grande en pantalla ancha');
      await page.click('main .fold-h:has([data-hq="cuaderno.fronteras"]) > .fold-b'); // plegado a mano: el índice lo abre
      await page.click('.cdn-idx [data-id="cdn-fronteras"]'); await page.waitForTimeout(300);
      assert.equal(await page.getAttribute('#cdn-fronteras .fold-b', 'aria-expanded'), 'true');
      const top = await page.evaluate(() => document.querySelector('#cdn-fronteras').getBoundingClientRect().top);
      assert.ok(top >= 0 && top < 200, 'el índice lleva al apartado: ' + top);
    } finally { await page.setViewportSize({width: 400, height: 850}); await keepOpen(true); }
    await page.fill('#cdnNotes', 'Llamar al camping'); await page.dispatchEvent('#cdnNotes', 'change'); await page.waitForTimeout(300);
    await go('panel'); await go('cuaderno');
    assert.equal(await page.inputValue('#cdnNotes'), 'Llamar al camping', 'las notas se guardan con la ruta');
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
      hidden: [...document.querySelectorAll('main .fold-off:not(.cdn-notes)')].filter(e => !e.offsetParent).length, kpi: getComputedStyle(document.querySelector('.cdn .kpi b')).color, idx: !!document.querySelector('.cdn-idx').offsetParent, bigMap: document.querySelector('#map').getBoundingClientRect().height > 300}));
    await page.emulateMedia({media: 'screen'});
    assert.ok(folded > 0, 'el bloque se plegó');
    assert.deepEqual(shown, {tools: false, notes: true, area: false, hidden: 0, kpi: 'rgb(0, 0, 0)', idx: false, bigMap: true}, 'en papel: sin botones ni índice, notas como texto, lo plegado a la vista, cifras en negro y el mapa grande');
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
    assert.equal(await page.$eval('#hf img[data-ph]', i => i.naturalWidth), 2000, 'con buena calidad: por debajo de 2560 px no se reduce');
    assert.equal(await page.textContent('#h_space'), '', 'con sitio de sobra no se habla del espacio');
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
    await baseRoute('R_TN'); await page.waitForTimeout(500);
    const sheet = page.locator('main .sheet');
    assert.match(await sheet.textContent(), /Sobre la ruta: Túnez desde Génova/);
    assert.match(await sheet.textContent(), /Pista de tierra \d+ %/);
    assert.match(await sheet.textContent(), /Mejor mes para salir: /);
    assert.match(await sheet.locator('a[href*="es.wikivoyage.org/w/index.php?search="]').first().getAttribute('href'), /search=/);
    assert.equal(await sheet.locator('a[href="https://en.wikivoyage.org/wiki/Tunisia"]').count(), 1, 'fuente');
    await go('cuaderno');
    assert.match(await page.textContent('main .sheet'), /Sobre la ruta: Túnez desde Génova/);
    await go('ruta'); await baseRoute('R_MA'); await page.waitForTimeout(400); // deja la ruta de siempre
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
    await page.waitForFunction(() => /Playa IO/.test(document.querySelector('main').textContent), null, {timeout: 5000}).catch(() => {}); // repintado tras importar
    const main = await page.textContent('main');
    assert.match(main, /1 sitios de iOverlander importados \(pais\.csv\)/);
    assert.match(main, /Playa IO/);
    assert.match(main, /iOverlander: Wild Camping/);
    assert.match(main, /No cabe: no apto para vehículos grandes según iOverlander/);
    assert.doesNotMatch(main, /Cerrado IO/);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.ioSites.items.length), 1, 'guardado en el estado del móvil');
    await go('mapa');
    await page.$eval('#ioverlander', d => { d.open = true; });
    page.once('dialog', d => d.accept()); // justo antes: si algo falla arriba, no queda uno pendiente que rompa la prueba siguiente
    await page.click('[data-act=ioDel]'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /Playa IO/);
  });

  await ok('mis sitios: ☆ guarda un sitio con nota y sigue aunque se quiten los importados', async () => {
    await go('mapa');
    const A = await page.evaluate(async () => { const m = await import('./js/model.js'), c = await import('./js/calc.js'); return c.compute(m.scn()).legs.find(r => r.l.terrain !== 'ferry').A; });
    await page.setInputFiles('#ioIn', {name: 'fav.csv', mimeType: 'text/csv', buffer: Buffer.from(`Name,Category,Latitude,Longitude\nFuente Fav,Water,${A.lat},${A.lon + 0.005}`)});
    // buscar y pulsar en un solo paso (un repintado en medio perdía el toque) y esperar al resultado, no un tiempo fijo
    await until(() => { const b = [...document.querySelectorAll('main li')].find(x => x.textContent.includes('Fuente Fav'))?.querySelector('[data-act=siteFav]'); b?.click(); return !!b; });
    await until(() => /\(1\)/.test(document.querySelector('#missitios summary')?.textContent));
    assert.match(await page.textContent('#missitios summary'), /Mis sitios \(1\)/);
    await page.click('#missitios summary');
    await page.fill('#missitios [data-ch=siteFavNote]', 'grifo detrás'); await page.dispatchEvent('#missitios [data-ch=siteFavNote]', 'change'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /★ grifo detrás/);
    page.once('dialog', d => d.accept());
    await page.$eval('#ioverlander', d => { d.open = true; }); await page.click('[data-act=ioDel]'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /Fuente Fav/, 'sigue en la lista aunque ya no esté importado');
    await page.$eval('#missitios', d => { d.open = true; }); // sigue abierta tras repintar
    page.once('dialog', d => d.accept()); // con nota: pregunta
    await pick('#missitios [data-act=siteFav]'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /Fuente Fav/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
  });
};
