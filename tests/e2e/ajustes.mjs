// Pruebas de pantalla: Ajustes, Novedades, copias, perfiles, sincronizar, errores, listas largas, Papeles, ficha de emergencia, vehículo, apariencia y CSV.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {URL0, assert, browser, chooseFile, errors, go, ok, page, pick, readFile, until, started, W, saveWin} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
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
          together: Math.abs(x.querySelector('.netsum').getBoundingClientRect().top - x.parentElement.parentElement.querySelector('.sum-q').getBoundingClientRect().top) < 12})); // el «?», junto al <details> (js/a11y.js)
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

  await ok('salidas: al importar una pista con horas pregunta si es una salida, un toque la guarda en el día y el Diario la enseña', async () => {
    await go('mapa');
    const pt = (lat, min) => `<trkpt lat="${lat}" lon="-8"><time>2026-11-05T${String(10 + Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00Z</time></trkpt>`;
    const gpx = `<?xml version="1.0"?><gpx version="1.1"><trk><name>Kayak</name><trkseg>${pt(31, 0)}${pt(31.01, 20)}${pt(31.02, 40)}</trkseg></trk></gpx>`; // i18n: no
    await page.setInputFiles('#gpxIn', {name: 'kayak.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
    await page.waitForSelector('.out-ask');
    assert.match(await page.textContent('.out-ask'), /¿Es una salida del 5 nov 2026\?[\s\S]*2,2 km · 0 h 40 min/);
    assert.match(await page.textContent('.out-ask .pri'), /A pie/, 'a 3,3 km/h sugiere a pie');
    await page.click('.out-ask [data-mode=kayak]');
    await page.waitForFunction(() => !document.querySelector('.out-ask'));
    assert.match(await page.textContent('.tracks .trk:last-child'), /Salida del 5 nov 2026/);
    assert.equal(await page.$eval('.tracks .trk:last-child [data-ch=outingMode]', e => e.value), 'kayak');
    await go('diario');
    assert.match(await page.textContent('main'), /🛶 kayak\.gpx · 2,2 km · 0 h 40 min/);
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.layers = m.S.layers.filter(l => l.name !== 'kayak.gpx'); m.S.days = m.S.days.filter(d => d.date !== '2026-11-05'); await m.save(); });
  });

  await ok('GPX con ruta (rte) de otra app: se guarda aparte de la pista, en su orden, y «→ Paradas» usa sus puntos con nombre', async () => {
    await go('mapa');
    const rp = (lat, lon, n) => `<rtept lat="${lat}" lon="${lon}">${n ? `<name>${n}</name>` : ''}</rtept>`;
    // la ruta de Kurviger: Madrid, un punto de forma sin nombre, Toledo; y un rtept roto que no cuenta
    const gpx = `<?xml version="1.0"?><gpx version="1.1"><rte><name>Plan</name>${rp(40.4168, -3.7038, 'Madrid')}${rp(40.2, -3.9)}${rp('x', 1, 'Roto')}${rp(39.8628, -4.0273, 'Toledo &lt;b&gt;')}</rte>
      <trk><trkseg><trkpt lat="40.4" lon="-3.7"/><trkpt lat="39.9" lon="-4"/></trkseg></trk></gpx>`; // i18n: no
    await page.setInputFiles('#gpxIn', {name: 'plan.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
    await until(async () => (await import('./js/model.js')).S.layers.some(l => l.name === 'plan.gpx'));
    const ly = await page.evaluate(async () => (await import('./js/model.js')).S.layers.find(l => l.name === 'plan.gpx'));
    assert.deepEqual(ly.rte, [{lat: 40.4168, lon: -3.7038, name: 'Madrid'}, {lat: 40.2, lon: -3.9}, {lat: 39.8628, lon: -4.0273, name: 'Toledo <b>'}]);
    assert.equal(ly.lines.length, 1, 'la línea es la de la pista (trk), no la ruta');
    assert.match(await page.textContent('.tracks .trk:last-child'), /ruta de 3 puntos/);
    // y sale otra vez en su GPX
    const [dl] = await Promise.all([page.waitForEvent('download'), pick('.tracks .trk:last-child [data-act=layerGpx]')]);
    assert.match(await readFile(await dl.path(), 'utf8'), /<rte><name>plan\.gpx<\/name><rtept lat="40\.4168" lon="-3\.7038"><name>Madrid<\/name><\/rtept><rtept lat="40\.2" lon="-3\.9"><\/rtept>.*Toledo &lt;b&gt;/);
    const stops = await page.evaluate(async () => (await import('./js/gpx.js')).rteStops([{name: 'A'}, {}, {name: 'B'}, {}, {}]).length);
    assert.equal(stops, 3, 'los que tienen nombre y los dos extremos');
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.layers = m.S.layers.filter(l => l.name !== 'plan.gpx'); await m.save(); });
  });

  await ok('📦 paquete del viaje: guarda la ruta y las pistas que se ven sin nada personal, y se abre como escenario nuevo', async () => {
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js');
      S.layers.push({id: 'ly_pk', name: 'Pista paquete', pts: [{lat: 40, lon: -3.9, name: 'Fuente', at: 1766300600000, photo: 'pto_x'}],
        lines: [[[-4, 40, 1766300000], [-3.9, 40, 1766300600]]], fine: true, checked: '2026-12-21'}); await save(); }); // i18n: no
    await go('panel'); await go('mapa');
    const [dl] = await Promise.all([page.waitForEvent('download'), pick('[data-act=tripPack]')]);
    assert.match(dl.suggestedFilename(), /\.xeito-viaje\.json$/);
    const txt = await readFile(await dl.path(), 'utf8'), o = JSON.parse(txt);
    const sc = await page.evaluate(async () => { const {scn} = await import('./js/model.js'), {stopsOf} = await import('./js/route.js'); return {n: stopsOf(scn()).length, name: scn().name, id: scn().id, count: (await import('./js/model.js')).S.scenarios.length}; });
    assert.equal(o.stops.length, sc.n); assert.ok(o.layers.some(l => l.name === 'Pista paquete'));
    for (const bad of ['pto_x', '1766300', '"checked"', '"expenses"', '"vehicle"', '"journal']) assert.ok(!txt.includes(bad), `no lleva ${bad}`);
    // abrirlo: escenario nuevo y activo, con las mismas paradas, y la pista otra vez
    // con el selector de archivos abierto la pantalla se repinta (vuelve la cobertura): el campo tocado ya no está, pero el archivo no se pierde
    await chooseFile('packIn', {name: 'viaje.xeito-viaje.json', mimeType: 'application/json', buffer: Buffer.from(txt)}, async () => {
      const old = await page.evaluateHandle(() => document.querySelector('#packIn')); await page.evaluate(() => dispatchEvent(new Event('online')));
      await page.waitForFunction(el => !el.isConnected, old, {timeout: 5000}); });
    await until(async n => (await import('./js/model.js')).S.scenarios.length === n + 1, sc.count);
    const after = await page.evaluate(async () => { const {S, scn, place} = await import('./js/model.js'), {stopsOf} = await import('./js/route.js');
      return {name: scn().name, stops: stopsOf(scn()).map(id => place(id)?.name), layers: S.layers.filter(l => l.name === 'Pista paquete').length}; });
    assert.equal(after.name, sc.name); assert.deepEqual(after.stops, o.stops.map(s => s.name)); assert.equal(after.layers, 2);
    assert.match(await page.textContent('#toast'), /abierto como escenario nuevo/);
    // un archivo que no es un paquete lo dice
    await chooseFile('packIn', {name: 'otro.json', mimeType: 'application/json', buffer: Buffer.from('{"type":"otro"}')});
    await page.waitForFunction(() => /no es un paquete de viaje/.test(document.getElementById('toast').textContent));
    await page.evaluate(async ([n, id]) => { const m = await import('./js/model.js'); m.S.scenarios.splice(n); m.S.active = id;
      m.S.layers = m.S.layers.filter(l => l.name !== 'Pista paquete'); await m.save(); }, [sc.count, sc.id]);
  });

  await ok('llevarme todo: un ZIP con la copia, las rutas, los diarios y un LEEME, sin la clave de ORS', async () => {
    await go('ajustes');
    await page.fill('[data-ch=orsKey]', 'clave-secreta'); await page.dispatchEvent('[data-ch=orsKey]', 'change'); await page.waitForTimeout(200);
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.expenses.push({id: 'e2e-todo', journal: m.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 5, cur: 'EUR', rate: 1, eur: 5}); await m.save(); });
    const [dl] = await Promise.all([page.waitForEvent('download'), pick('[data-act=exportAll]')]);
    assert.match(dl.suggestedFilename(), /^xeito-overland-todo-\d{4}-\d{2}-\d{2}\.zip$/);
    const z = await readFile(await dl.path()), txt = z.toString('latin1');
    assert.equal(z.subarray(0, 2).toString(), 'PK');
    for (const n of ['LEEME.txt', 'copia/xeito-overland-', 'rutas/', '.kml', 'diarios/', '_gastos.csv']) assert.ok(txt.includes(n), `el ZIP lleva ${n}`);
    assert.ok(!txt.includes('clave-secreta'), 'la clave no va en el ZIP');
    await page.waitForFunction(() => /Última copia: /.test(document.querySelector('main').textContent), null, {timeout: 5000}); // cuenta como copia
    await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.expenses = m.S.expenses.filter(e => e.id !== 'e2e-todo'); await m.save(); });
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
    await page.reload(); await started(); await page.waitForTimeout(800); // al volver a abrir sigue en el perfil nuevo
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

  await ok('Guardar y compartir: se abre desde Ajustes, y «Abrir un archivo» dice qué es y qué cambia antes de hacerlo', async () => {
    await go('ajustes'); await page.click('main a[href="#guardar"]'); await page.waitForSelector('#openIn', {state: 'attached'});
    assert.deepEqual(await page.$$eval('main h2 .hq', qs => qs.map(q => q.dataset.hq)), ['copia', 'movil', 'enviar', 'abrir'].map(x => `guardar.${x}`));
    const count = () => page.evaluate(async () => { const {S} = await import('./js/model.js'); return {scen: S.scenarios.length, exp: S.expenses.length, layers: S.layers.length, io: S.ioSites?.items.length || 0, trace: S.journals.filter(j => j.trace).length}; });
    const open = async (name, text, mimeType = 'application/octet-stream') => { await go('guardar'); await page.evaluate(() => document.querySelector('#openFound [data-act=openCancel]')?.click());
      await page.waitForSelector('#openFound', {state: 'detached'}); await chooseFile('openIn', {name, mimeType, buffer: Buffer.from(text)}); await page.waitForSelector('#openFound'); return page.textContent('#openFound'); };
    const start = await count();
    // un nombre con HTML no se ejecuta y un archivo desconocido no cambia nada
    assert.match(await open('<img src=x onerror=alert(1)>.txt', 'hola'), /<img src=x onerror=alert\(1\)>\.txt[^]*no conoce este archivo/);
    assert.equal(await page.locator('#openFound img').count(), 0);
    // un GPX con horas: pista del Mapa o recorrido del Diario; cancelar lo deja todo igual
    const gpx = '<?xml version="1.0"?><gpx version="1.1"><trk><name>x</name><trkseg>' + [0, 1, 2].map(i => `<trkpt lat="${42 + i / 100}" lon="-0.5"><time>2027-01-01T1${i}:00:00Z</time></trkpt>`).join('') + '</trkseg></trk></gpx>';
    assert.match(await open('mi.gpx', gpx), /Es una pista o una ruta[^]*1 líneas[^]*Es mi recorrido/);
    await page.click('#openFound [data-act=openCancel]'); assert.equal(await page.locator('#openFound').count(), 0); assert.deepEqual(await count(), start);
    await open('mi.gpx', gpx); await page.click('#openFound [data-act=openGo][data-i="1"]'); await page.waitForFunction(() => location.hash === '#diario');
    assert.equal((await count()).trace, 1);
    await open('mi.gpx', gpx); await page.click('#openFound [data-act=openGo][data-i="0"]'); await page.waitForFunction(() => location.hash === '#mapa');
    assert.equal((await count()).layers, start.layers + 1);
    // KML: solo al Mapa
    assert.doesNotMatch(await open('a.kml', '<kml><Placemark><name>P</name><Point><coordinates>1,40</coordinates></Point></Placemark></kml>'), /Es mi recorrido/);
    // sitios y gastos, los dos CSV: los gastos no se apuntan hasta «Importar»
    await open('es.csv', 'Name,Category,Latitude,Longitude\nFuente nueva,Water,35.123,-5.234\n'); await page.click('#openFound [data-act=openGo]'); await page.waitForFunction(() => location.hash === '#mapa');
    assert.equal((await count()).io, start.io + 1);
    assert.match(await open('viejo.csv', 'Fecha;Importe;Moneda\n2027-01-02;12,5;EUR\n'), /Son gastos[^]*1 filas/); await page.click('#openFound [data-act=openGo]'); await page.waitForFunction(() => location.hash === '#gastos');
    await page.waitForSelector('#impBox [data-act=impGo]'); assert.equal((await count()).exp, start.exp, 'aún no se ha apuntado');
    await page.click('#impBox [data-act=impCancel]');
    // una copia: dice lo que trae y vuelve a preguntar; si dices que no, sigue todo igual
    const copia = await page.evaluate(async () => (await import('./js/backup.js')).backupJson()), now = await count();
    assert.match(await open('sin-nombre.dat', copia), /Es una copia de seguridad[^]*Sustituye todo/);
    page.once('dialog', d => d.dismiss()); await page.click('#openFound [data-act=openGo]'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => location.hash), '#guardar'); assert.deepEqual(await count(), now);
    // mientras se abre no se puede cancelar ni repetir, y si no cabe en el móvil la ficha se va (otra vez lo duplicaría)
    await open('mi.gpx', gpx);
    const mid = await page.evaluate(async () => { const real = File.prototype.text, put = IDBObjectStore.prototype.put, wait = ms => new Promise(r => setTimeout(r, ms)); let end;
      File.prototype.text = function () { return new Promise(r => { end = () => r(real.call(this)); }); };
      document.querySelector('#openFound [data-act=openGo]').click(); await wait(50);
      const off = [...document.querySelectorAll('#openFound button, #openIn')].every(b => b.disabled);
      File.prototype.text = real; IDBObjectStore.prototype.put = () => { throw new DOMException('lleno', 'QuotaExceededError'); };
      end(); await wait(800); IDBObjectStore.prototype.put = put;
      return {off, card: !!document.querySelector('#openFound'), hash: location.hash, picker: document.querySelector('#openIn')?.disabled}; });
    assert.deepEqual(mid, {off: true, card: false, hash: '#guardar', picker: false}); await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.layers.pop(); await M.save(); });
    // deja los datos como estaban para las demás pruebas
    await page.evaluate(async () => { const M = await import('./js/model.js'); M.S.layers.pop(); M.S.ioSites = null; M.S.journals.forEach(j => { delete j.trace; }); await M.save(); });
    await go('panel');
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
    await page.click(`[data-act=docEdit][data-id="${id}"]`); await page.fill(W('phone'), '+34 915 55 55 55'); await saveWin();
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
    for (let k = 0; k < 2; k++) { await page.$eval('details.task', d => { for (let p = d; p; p = p.parentElement.closest('details')) p.open = true; }); await page.click('details.task [data-act=mDone]'); await saveWin(); }
    const log = () => page.evaluate(async () => (await import('./js/model.js')).S.vehicle.maint.log);
    assert.equal((await log()).filter(x => x.kind === 'revision').length, 2, 'dos «Hecho hoy», dos apuntes'); // i18n: no
    const nExp = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length);
    await page.click('[data-act=mLogNew]'); await page.selectOption('#formWin [data-k=kind]', 'averia');
    await page.fill('#formWin [data-k=title]', 'Pierde aire rueda trasera'); // i18n: no
    await page.fill('#formWin [data-k=fix]', 'Parche'); await page.fill('#formWin [data-k=shop]', 'Gomería Tiznit'); // i18n: no
    await page.fill('#formWin [data-k=cost]', '150,5'); await page.selectOption('#formWin [data-k=cur]', 'MAD'); await page.selectOption(W('country'), 'MA');
    await saveWin();
    await page.waitForFunction(() => /Gomería Tiznit/.test(document.querySelector('main .mlog')?.textContent || '')); // i18n: no
    const E = await page.evaluate(async () => (await import('./js/model.js')).S.expenses.at(-1));
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), nExp + 1);
    assert.deepEqual([E.cat, E.amount, E.cur, E.country], ['mantenimiento', 150.5, 'MAD', 'MA']);
    const F = (await log()).find(x => x.kind === 'averia');
    assert.equal(F.expense, E.id); assert.equal(F.km, 120000);
    // editar sin duplicar el gasto
    await page.click(`#mlog_${F.id} summary`); await page.click(`[data-act=mLogEdit][data-id="${F.id}"]`);
    assert.equal(await page.locator(W('toExpense')).count(), 0, 'ya está en Gastos'); await page.fill(W('cost'), '160'); // i18n: no
    await page.fill('#formWin [data-k=parts]', 'Parche y válvula'); await saveWin(); // i18n: no
    await page.waitForFunction(() => /válvula/.test(document.querySelector('main .mlog')?.textContent || '')); // i18n: no
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.expenses.length), nExp + 1, 'editar no apunta otro gasto'); // i18n: no
    assert.equal(await page.evaluate(async id => (await import('./js/model.js')).S.expenses.find(e => e.id === id).amount, E.id), 160, 'el coste cambia también en Gastos'); // i18n: no
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=mLogXlsx]')]);
    assert.match(dl.suggestedFilename(), /^historial_.*\.xlsx$/);
    page.once('dialog', d => d.accept());
    await page.click(`[data-act=mLogDel][data-id="${F.id}"]`); // la fila sigue abierta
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
    await page.reload(); await started(); await page.waitForTimeout(500);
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
};
