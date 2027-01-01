// Pruebas de pantalla: Consumo, Diario, Hoy, Países, GPX y KML, clima, recordatorios, Papeles y Panel.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {assert, go, ok, page, readFile, pick, until} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await ok('consumo real desde los repostajes de Gastos', async () => {
    // al abrir, la app se actualiza sola (sin red exterior aquí) y repinta al acabar: si acaba a mitad de rellenar el
    // formulario, se pierde lo escrito. Se espera a que termine (fallaba a veces con el ordenador cargado).
    const t0 = new Date().toISOString();
    await go('gastos');
    await until(async t0 => (await import('./js/model.js')).S.live.lastUpdate > t0, t0, 20000).catch(() => {});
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
    // el cuentakilómetros es uno: puesto en Mantenimiento, sale en Hoy sin apuntar el día
    await page.fill('#m_odo', '100700'); await page.dispatchEvent('#m_odo', 'change'); await page.waitForTimeout(300);
    await go('hoy');
    assert.equal(await page.inputValue('#h_odo'), '100700');
    assert.equal(await page.textContent('label[for=h_odo]'), 'Cuentakilómetros');
    await go('mantenimiento'); await page.fill('#m_odo', '100500'); await page.dispatchEvent('#m_odo', 'change'); await page.waitForTimeout(300);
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
    await page.click('tr[data-row=dayEdit][data-date="2027-01-01"] .tt'); await page.waitForTimeout(400);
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
    page.once('dialog', d => d.accept());
    await page.locator(`main [data-id="${id}"] [data-act=ovReset]`).evaluate(b => b.click()); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(async id => (await import('./js/model.js')).S.overrides[id], id), undefined);
  });

  await ok('borrar escenario (con confirmación, nunca el último) y borrar un diario con sus días (5.11)', async () => {
    await go('escenarios');
    const n0 = await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length);
    await pick('[data-act=scnDup]'); await page.waitForTimeout(300);
    const dup = await page.evaluate(async () => { const {S} = await import('./js/model.js'); return {n: S.scenarios.length, id: S.scenarios.at(-1).id}; });
    assert.equal(dup.n, n0 + 1);
    await go('escenarios');
    // el activo (la copia) lleva ★ y su ⋯ no ofrece «Usar»; los demás, en el ⋯ junto a su nombre
    assert.equal(await page.locator(`[data-act=scnUse][data-id="${dup.id}"]`).count(), 0);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('table.cmp thead th')].filter(th => th.firstChild?.textContent.includes('★')).length), 1, 'el activo, con ★');
    // como todo lo que se borra en la app: pregunta con la ventana del móvil, y sin confirmar no se borra
    let asked = ''; page.once('dialog', d => { asked = d.message(); d.dismiss(); });
    await pick(`[data-act=scnDel][data-id="${dup.id}"]`); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 1, 'sin confirmar, sigue');
    assert.match(asked, /^¿Borrar «.+»\? No se puede deshacer\.$/); // i18n: no
    page.once('dialog', d => d.accept()); await pick(`[data-act=scnDel][data-id="${dup.id}"]`); await page.waitForTimeout(300);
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
    assert.deepEqual(groups.slice(0, 7), ['Salida (España, Francia, Portugal, Andorra)', 'Norte de África', 'Unión Europea', 'Resto de Europa (fuera de la UE)', 'Europa del Este (fuera de la UE)', 'Balcanes (fuera de la UE)', 'Turquía']);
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
    assert.match(t, /Seguridad/); assert.match(t, /MAEC/); assert.match(t, /ficha del \d{1,2} \p{L}+\.? \d{4}/u);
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
    const get = async k => { const [dl] = await Promise.all([page.waitForEvent('download'), pick(`[data-act=tripExport][data-k=${k}]`)]); return {name: dl.suggestedFilename(), txt: await readFile(await dl.path(), 'utf8')}; };
    const gpx = await get('gpx');
    assert.match(gpx.name, /\.gpx$/);
    for (const g of ['Paradas', 'Ferris', 'Noches', 'Mis sitios', 'Fronteras']) assert.match(gpx.txt, new RegExp(`<type>${g}</type>`), `grupo ${g}`); // i18n: no
    assert.match(gpx.txt, /<name>★ Área E2E<\/name><desc>Agua &amp; sombra &lt;ok&gt;<\/desc>/, '★ Mis sitios con su nota, escapada'); // i18n: no
    assert.match(gpx.txt, /<name>Noche 1: [^<]+<\/name>/);
    assert.match(gpx.txt, /<name>Frontera España → Marruecos<\/name>/); // i18n: no
    assert.match(gpx.txt, /<trkseg><trkpt /);
    // las paradas en orden como ruta (rte), para las apps que recalculan el camino; la app la lee aparte, en su orden
    assert.match(gpx.txt, /<rte><name>[^<]*<\/name><rtept lat="[-\d.]+" lon="[-\d.]+"><name>[^<]+<\/name><\/rtept>/);
    assert.ok(gpx.txt.indexOf('<rte>') < gpx.txt.indexOf('<trk>'), 'en el orden de GPX 1.1: wpt, rte, trk');
    const rte = await page.evaluate(async a => { const {parseGeo} = await import('./js/gpx.js'), {scn} = await import('./js/model.js'), {compute} = await import('./js/calc.js');
      const L = compute(scn()).legs; return [parseGeo(a).rte.map(p => p.name), [L[0].A.name, ...L.map(r => r.B.name)]]; }, gpx.txt);
    assert.deepEqual(rte[0], rte[1]);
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
    assert.match(txt, /\b1 mar 2026/);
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
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ready').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'baja hasta «Preparar sin conexión»');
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
};
