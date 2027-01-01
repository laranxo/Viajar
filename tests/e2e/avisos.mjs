// Pruebas de pantalla: Tiempo y avisos (NWS, Canadá, EFFIS), unidades, restricciones, dónde dormir, mascotas, parques, plan de regreso y tipos de vehículo.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {assert, errors, gc, go, keepOpen, ok, page, started} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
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
    await page.route(/\/api\/interpreter$/, r => { if (!/way\(bn\.r\)/.test(decodeURIComponent(r.request().postData() || ''))) return r.fulfill({contentType: 'application/json', body: '{"elements":[]}'}); ovp++; return r.fulfill({contentType: 'application/json', body: JSON.stringify({elements: [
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
    // Navegar (camión): ficha «Gálibo y peso» con la siguiente; y en el roadbook, una casilla ⚠
    // (sin mapa: al salir enseguida, WebKit corta las teselas a medio bajar y pmtiles lo da como error sin capturar)
    await page.evaluate(async () => { (await import('./js/model.js')).S.settings.driveMap = false; });
    await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    assert.match(await page.textContent('.drive'), /Gálibo y peso\s*en \d+ km\s*↕️ gálibo 3,2 m/);
    await page.click('[data-act=driveOff]');
    await go('mapa'); await page.click('.mapmodes [data-act=mapRoadbook]'); await page.waitForSelector('table.roadbook');
    assert.match(await page.textContent('table.roadbook'), /⚠\s*↕️ gálibo 3,2 m.*Puente del tren/);
    await page.click('.mapmodes [data-act=mapPlan]'); await page.waitForSelector('#lmap');
    // con los archivos por país: una sola lectura para toda la ruta, sin Overpass y con la fecha de los datos
    const base = /viajar-sitios\/resolve\/main\/v\d+\//, asked = [], cells = Object.fromEntries([...Array(180)].map((_, i) => [i - 90, [-180, 179]]));
    await page.route(base, async r => {
      const u = r.request().url(), k = u.replace(/^.*\/v\d+\//, '').replace('.json.gz', ''), {gzipSync} = await import('node:zlib'), date = '2026-12-14'; asked.push(k);
      const file = [{f: 'ES', b: 1000, cells}], o = k === 'index' ? {date, fmt: +/\/v(\d+)\//.exec(u)[1], files: {base: file}, limites: file} : {date, items: [{id: 79, lat: 36.1, lon: -5.4, t: {maxheight: '3.1', name: 'Túnel viejo'}, n: [3, 1], e: [36.11, -5.41]}]};
      return r.fulfill({contentType: 'application/gzip', headers: {'Access-Control-Allow-Origin': '*'}, body: gzipSync(JSON.stringify(o))});
    });
    const nodes = /router\.project-osrm\.org\/.*annotations=nodes/;
    await page.route(nodes, r => r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{geometry: {coordinates: [[-5.4, 36.1], [-5.41, 36.11]]}, legs: [{annotation: {nodes: [1, 2, 3, 4, 5, 6]}}]}]})}));
    await page.evaluate(async () => { const m = await import('./js/model.js'), e = await import('./js/events.js'); delete m.S.live.limits; await e.commit(); });
    await go('ruta'); await page.click('[data-act=limitsGet]');
    await page.waitForFunction(() => /Túnel viejo/.test(document.querySelector('main').textContent), null, {timeout: 20000});
    assert.match(await page.textContent('main'), /gálibo 3,1 m .*Túnel viejo[\s\S]*/);
    assert.match(await page.textContent('main'), /Datos de OpenStreetMap del 14/);
    assert.equal(asked.filter(k => k === 'limites/ES').length, 1); assert.equal(ovp, before, 'sin Overpass');
    await page.unroute(base);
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
    // y en Navegar, «Gálibo y peso» tampoco da ✓ con tramos sin comprobar
    await go('enruta'); await page.click('[data-act=driveOn]'); await page.waitForSelector('.drive');
    assert.match(await page.textContent('.drive'), /Gálibo y peso\s*—\s*Sin comprobar/);
    await page.click('[data-act=driveOff]');
    await page.evaluate(async () => { delete (await import('./js/model.js')).S.settings.driveMap; });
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
    // drones: en el mismo bloque, una línea por grupo, lo prohibido en rojo, lo dudoso con su aviso y la fuente con fecha
    assert.match(main, /🛸 Drones/);
    assert.match(main, /nunca cerca de aeropuertos/);
    const drones = await page.evaluate(async v => (await import('./js/drones.js')).dronePlan(v), visited);
    assert.ok(drones.length > 0);
    const DRONE_TXT = {eu: 'normas comunes de la UE', ban: 'prohibido llevarlo o volarlo', banEg: 'Ministerio de Defensa', banIr: 'puede acabar en cárcel', banOm: 'al menos 3 años de cárcel', banPk: 'desde febrero de 2026', np: 'CAAN', th: 'CAAT', vn: 'permiso previo', cn: 'nombre real', jo: 'Comisión de Aviación Civil', lb: 'Ministerio de Defensa;', ae: 'GCAA', ask: 'no hay una norma oficial clara', ch: 'aplica las normas de la UE desde 2023', gb: 'Flyer ID', us: 'TRUST', ca: 'SFOC-RPAS', rs: 'Dirección de Aviación Civil', tr: 'SHGM', mx: 'caso por caso'};
    for (const x of drones) {
      const row = page.locator('main .warn', {hasText: DRONE_TXT[x.k]});
      assert.equal(await row.count(), 1, x.k);
      const txt = await row.textContent();
      assert.equal(/Dato dudoso/.test(txt), x.doubt, `${x.k}: «Dato dudoso» solo si no hay norma clara`);
      if (x.src.length) assert.match(txt, /consultado \d/, `${x.k}: fuente con fecha`);
      if (x.lvl === 2) assert.match(await row.getAttribute('class'), /\bbad\b/, 'prohibido en rojo');
    }
    // con una ruta por muchos países: cada grupo en su línea y con su color, Egipto aparte y lo dudoso marcado
    const old = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(), o = structuredClone({legs: sc.legs, days: sc.days});
      const L = (a, b) => ({a, b, terrain: 'convencional', km: 500, toll: null, ferryEur: null});
      sc.legs = [L('ALG', 'TNM'), L('TNM', 'ALX'), L('ALX', 'TIA'), L('TIA', 'BEG'), L('BEG', 'EDR'), L('EDR', 'BWI')]; sc.days = {...sc.days, ES: 3}; await M.save(); return o; });
    await page.reload(); await started(); await page.waitForTimeout(500); // misma pantalla: repintar con la ruta nueva
    const rows = async txt => (await page.locator('main .warn', {hasText: txt}).allTextContents()).join('|');
    assert.match(await rows('prohibido llevarlo o volarlo'), /^Marruecos: prohibido/, 'Egipto no va con Marruecos');
    assert.match(await rows('Ministerio de Defensa'), /^Egipto: .*7 años de cárcel.*GOV\.UK, Egypt, consultado/);
    assert.match(await rows('no hay una norma oficial clara'), /^Albania: no hay .*Dato dudoso\./);
    assert.match(await rows('SHGM'), /Dato dudoso\./);
    assert.doesNotMatch(await rows('Dirección de Aviación Civil'), /Dato dudoso/);
    assert.match(await rows('TRUST'), /FAA, Recreational Flyers · National Park Service, consultado/, 'dos fuentes en una línea');
    const many = await page.evaluate(async () => (await import('./js/drones.js')).dronePlan((await import('./js/calc.js')).compute((await import('./js/model.js')).scn()).visited));
    for (const x of many) assert.match(await page.locator('main .warn', {hasText: DRONE_TXT[x.k]}).getAttribute('class'), [/\binfo\b/, /^warn\s+small$/, /\bbad\b/][x.lvl], `${x.k}: color de su nivel`);
    await page.evaluate(async o => { const M = await import('./js/model.js'); Object.assign(M.scn(), o); await M.save(); }, old);
    await page.reload(); await started(); await page.waitForTimeout(500);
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

  await ok('cambiar el tipo a moto: el combustible pasa a gasolina, y al volver a camión, a gasóleo', async () => { try {
    await go('vehiculo'); await page.selectOption('#vehSel', 'v1'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('select[data-k=fuel]'), 'gasoleo');
    await page.selectOption('#vehType', 'moto'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('select[data-k=fuel]'), 'gasolina');
    await page.selectOption('#vehType', 'camion'); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('select[data-k=fuel]'), 'gasoleo');
  } finally { await page.evaluate(async () => { const m = await import('./js/model.js'); m.S.vehicle.type = 'camion'; m.S.vehicle.fuel = 'gasoleo'; await m.save(); }); } });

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
    assert.equal(await page.locator('input[data-ch=nights]').count(), 0, 'las noches no son del vehículo');
    assert.match(await page.textContent('label[for=vehToll]'), /clase 1/);
    await keepOpen(false); await go('panel'); await go('vehiculo'); // las pruebas despliegan solas lo plegado: aquí no
    assert.ok(await page.isVisible('input[data-k=cons]'), 'lo imprescindible sale abierto');
    assert.ok(!(await page.isVisible('[data-hq="vehiculo.agua"]')), 'el resto, plegado en «Más datos»');
    await page.click('main .fold-h:has([data-hq="vehiculo.mas"]) > .fold-b'); await page.click('main .fold-h:has([data-hq="vehiculo.agua"]) > .fold-b');
    assert.ok(await page.isVisible('input[data-k=water]')); assert.ok(!(await page.isVisible('input[data-k=reserve]')), 'solo ese');
    assert.match(await page.textContent('label:has(+ input[data-k=cons])'), /típico/);
    await page.fill('input[data-k=cons]', '4,2'); await page.press('input[data-k=cons]', 'Tab'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('label:has(+ input[data-k=cons])'), /típico/, 'con el tuyo, sin la marca');
    await keepOpen(true);
    await go('presupuesto');
    const hotel = await page.inputValue('input[data-ch=nights][data-k=hotel]');
    assert.notEqual(hotel, '60', 'añadir una moto no cambia cómo duermes (las noches típicas de moto son 60 % hotel)');
    await page.fill('input[data-ch=nights][data-k=hotel]', '10'); await page.press('input[data-ch=nights][data-k=hotel]', 'Tab'); await page.waitForTimeout(300);
    await go('vehiculo'); await page.selectOption('#vehSel', {index: 0}); await page.waitForTimeout(300);
    await go('presupuesto');
    assert.equal(await page.inputValue('input[data-ch=nights][data-k=hotel]'), '10', 'cambiar de vehículo no cambia cómo duermes');
    await go('vehiculo'); await page.selectOption('#vehSel', {index: n}); await page.waitForTimeout(300);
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
};
