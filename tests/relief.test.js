// Relieve (js/relief.js): muestreo del trazado, cifras del perfil, efecto en litros y horas, avisos, y la descarga de
// alturas con respaldo (js/online.js, con fetch simulado). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {S} from '../js/model.js';
import {compute} from '../js/calc.js';
import {tileOf, terrarium, TERRAIN, sampleLine, profileStats, reliefEffect, vehicleMass, climbSpeed, legRelief, reliefWarnings, reliefAhead, curvesAhead, needsRelief, BIKE_W, stepFor, MAX_POINTS, STEP_KM, BASE_M_KM} from '../js/relief.js';
import {updateLegs, engineMode, legAvoid} from '../js/online.js';
import {typePreset} from '../js/vehicles.js';
import {elevations, ELEVATION_LIMIT, png} from '../js/elevnet.js';
import {passTag} from '../js/components.js';

/** Perfil sintético: llano 10 km, sube 1.000 m en 10 km (10 %), baja 1.000 m en 12 km. Una altura cada 250 m. */
const PASS = (() => {
  const z = [];
  for (let k = 0; k <= 32; k += STEP_KM) z.push(k <= 10 ? 500 : k <= 20 ? 500 + (k - 10) * 100 : Math.max(500, 1500 - (k - 20) * 1000 / 12));
  return {z: z.map(Math.round), step: STEP_KM, km: 32, src: 'open-meteo', date: '2027-01-01'};
})();
globalThis.location ??= {href: 'http://localhost/'}; // netlog anota el servidor de los fallos
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} frente a ${b}`);

test('muestrea el trazado cada 250 m con el principio y el final', () => {
  const line = [[-5, 35], [-5, 35.05], [-5, 35.0901]]; // ~10 km hacia el norte en dos trozos
  const {points, km} = sampleLine(line);
  near(km, 10.02, 0.05, 'longitud');
  assert.equal(points.length, Math.floor(km / STEP_KM) + 2);
  assert.deepEqual(points[0], {lat: 35, lon: -5});
  assert.deepEqual(points.at(-1), {lat: 35.0901, lon: -5});
  near(points[4].lat, 35 + 1 / 111.2, 1e-3, 'el 5.º punto, a 1 km');
  assert.deepEqual(sampleLine([]), {points: [], km: 0});
});

test('desnivel, techo, pendiente sostenida, subidas y bajadas de un puerto', () => {
  const st = profileStats(PASS);
  near(st.up, 1000, 40, 'subida acumulada');
  near(st.down, 1000, 40, 'bajada acumulada');
  near(st.top, 1500, 20, 'techo (suavizado: un pico afilado pierde unos metros)');
  near(st.maxUp.grade, 0.10, 0.005, 'pendiente máxima');
  near(st.maxDown.grade, -1 / 12, 0.005, 'bajada máxima');
  assert.equal(st.climbs.length, 1); assert.equal(st.descents.length, 1);
  near(st.climbs[0].from, 10, 0.5, 'la subida empieza'); near(st.climbs[0].dh, 1000, 30, 'desnivel de la subida');
  near(st.descents[0].km, 12, 0.6, 'largo de la bajada');
  near(st.excess, 1000 - BASE_M_KM * 10, 40, 'metros de subida que no van en el consumo de referencia');
});

test('el ruido del modelo y los huecos no inventan desnivel', () => {
  const z = Array.from({length: 81}, (_, i) => 300 + (i % 2 ? 6 : -6));
  z[10] = null; z[11] = null;
  const st = profileStats({z, step: STEP_KM, km: 20});
  assert.ok(st.up < 20, `subida en llano: ${st.up}`);
  assert.equal(st.climbs.length, 0);
  assert.equal(profileStats({z: [null, null], step: STEP_KM}), null);
});

test('masa: báscula, orden de marcha, MMA y, sin nada, la típica del tipo', () => {
  assert.deepEqual(vehicleMass({scale: 9400, weight: 9000, mma: 10000}), {kg: 9400, src: 'scale'});
  assert.deepEqual(vehicleMass({weight: 9000, mma: 10000}), {kg: 9000, src: 'weight'});
  assert.deepEqual(vehicleMass({mma: 3500}), {kg: 3500, src: 'mma'});
  assert.deepEqual(vehicleMass({type: 'camion'}), {kg: 12000, src: 'type'});
});

test('litros y horas de más: físicas, crecen con el peso y sin potencia no hay horas', () => {
  const st = profileStats(PASS), V = {weight: 9000, power: 207, speed: 60, fuel: 'gasoleo'};
  const E = reliefEffect(st, V);
  near(E.liters, 9000 * 9.81 * st.excess / (0.30 * 35.8e6), 1e-9, 'litros = m·g·h / (η·PCI)');
  near(E.liters, 7.8, 0.5, 'unos 8 l por 1.000 m con 9 t');
  assert.ok(E.hours > 0.1 && E.hours < 0.5, `horas de más: ${E.hours}`);
  assert.ok(reliefEffect(st, {...V, weight: 18000}).liters > E.liters * 1.9);
  assert.equal(reliefEffect(st, {...V, power: null}).hours, null);
  near(climbSpeed(V, .08), 207 * 735.5 * .85 * .6 / (9000 * 9.81 * .092) * 3.6, 1e-9, 'velocidad en el 8 %');
  assert.equal(climbSpeed({...V, power: 2000}, .01), 60, 'nunca más que tu velocidad media');
});

test('en bici: el relieve no gasta litros pero sí horas (con BIKE_W vatios) y avisa desde el 8 %', () => {
  const st = profileStats(PASS), B = {type: 'bici', mma: 130, speed: 15};
  const E = reliefEffect(st, B);
  assert.equal(E.liters, 0);
  assert.ok(E.hours > 0, `horas de más: ${E.hours}`);
  near(climbSpeed(B, .05), BIKE_W / (130 * 9.81 * .062) * 3.6, 1e-9, 'velocidad en el 5 %');
  const legs = [{A: {name: 'A'}, B: {name: 'B'}, relief: {...st, maxUp: {grade: .09, at: 1}, descents: [], top: 500}}];
  assert.equal(reliefWarnings(legs, B).length, 1);
  assert.equal(reliefWarnings(legs, {type: 'coche', mma: 1900}).length, 0);
});

test('a pie: una hora más por cada 600 m de subida (Naismith) y solo avisa de la altitud', () => {
  const st = profileStats(PASS), P = {type: 'pie', mma: 90, speed: 4};
  const E = reliefEffect(st, P);
  assert.equal(E.liters, 0);
  near(E.hours, st.up / 600, 1e-9, 'regla de Naismith');
  assert.equal(climbSpeed(P, .1), null);
  const leg = (top, extra = {}) => [{A: {name: 'A'}, B: {name: 'B'}, relief: {...st, maxUp: {grade: .3, at: 1}, descents: [{km: 12, grade: .1, dh: 1200}], top, ...extra}}];
  assert.equal(reliefWarnings(leg(500), P).length, 0, 'cuestas fuertes y bajadas largas son lo normal a pie');
  assert.equal(reliefWarnings(leg(2600), P).length, 1, 'la altitud sí');
});

test('en la ruta: el perfil se lee en el sentido del tramo, suma litros, quita el factor montaña y avisa', () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ', 'montana'], ['OZZ', 'RAK', 'montana']], {MA: 5});
  const flat = compute(sc);
  assert.equal(flat.relief.n, 0); assert.equal(legRelief(sc.legs[0]), null);
  S.live.osrm['RAK>OZZ'] = {km: 32, geom: [[-8, 31.6], [-6.9, 30.9]], engine: 'OSRM coche', date: '2027-01-01', relief: PASS};
  const R = compute(sc), [go, back] = R.legs;
  assert.ok(go.relief && back.relief, 'el de vuelta usa el mismo perfil, al revés');
  near(go.relief.climbs[0].from, 10, 0.5, 'ida: sube a los 10 km'); near(back.relief.climbs[0].km, 12, 0.6, 'vuelta: sube desde el principio 12 km');
  const V = S.vehicle, base = 32 * V.cons / 100 * V.factors.convencional * V.load;
  near(go.liters, base + go.climb.liters, 1e-9, 'convencional + subida, sin el factor montaña');
  near(R.relief.up, go.relief.up + back.relief.up, 1e-9, 'subida acumulada de la ruta');
  assert.equal(R.relief.n, 2); assert.equal(R.relief.of, 2);
  assert.ok(R.warn.some(([, w]) => /subida sostenida del 10 %/.test(w)), 'rampa del 10 % con más de 3,5 t');
  assert.ok(R.warn.some(([, w]) => /bajada de 12 km al 8 %/.test(w)), 'bajada larga');
  assert.deepEqual(reliefWarnings(R.legs, {...V, weight: 1500, scale: null, mma: 1900}).filter(([, w]) => /sostenida/.test(w)), [], 'un coche no se avisa al 10 %');
  assert.ok(reliefWarnings([{...go, relief: {...go.relief, top: 2600}}], V).some(([, w]) => /2600|2\.600/.test(w)), 'techo alto');
});

test('puertos de montaña de OpenStreetMap: nombre en la cima de la subida y al empezar la bajada, en los dos sentidos', () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ', 'montana'], ['OZZ', 'RAK', 'montana']], {MA: 5});
  S.live.osrm['RAK>OZZ'] = {km: 32, geom: [[-8, 31.6], [-6.9, 30.9]], engine: 'OSRM coche', date: '2027-01-01', relief: PASS};
  // la cima está a los 20 km de 32: el 62,5 % del trazado
  const at = (f, dLat = 0) => ({lat: +(31.6 + (30.9 - 31.6) * f + dLat).toFixed(5), lon: +(-8 + 1.1 * f).toFixed(5)});
  S.live.osmSites = {items: [{id: 'OSM_node_1', cat: 'paso', svc: [], name: 'Tizi n\'Tichka', ele: 2260, ...at(0.625)},
    {id: 'OSM_node_2', cat: 'paso', svc: [], name: 'Lejos', ...at(0.625, 0.1)}, // a 11 km del trazado
    {id: 'OSM_node_3', cat: 'paso', svc: [], name: 'En el llano', ...at(0.1)}]}; // lejos de cualquier cima
  const [go, back] = compute(sc).legs;
  assert.deepEqual(go.relief.climbs[0].pass, {name: 'Tizi n\'Tichka', ele: 2260, id: 'OSM_node_1'});
  assert.equal(go.relief.descents[0].pass?.name, 'Tizi n\'Tichka', 'la bajada empieza en el puerto');
  assert.equal(back.relief.climbs[0].pass?.name, 'Tizi n\'Tichka', 'de vuelta, la misma cima');
  assert.equal(legRelief(sc.legs[0]).climbs[0].pass, undefined, 'el perfil guardado no se toca');
  const html = String(passTag(go.relief.climbs[0]));
  assert.match(html, /⛰ Tizi n(&#39;|')Tichka<\/b> \(2\.?260 m\): /);
  assert.equal(passTag({km: 3}), '', 'sin puerto, nada delante');
  S.live.osmSites = {items: []};
  assert.equal(compute(sc).legs[0].relief.climbs[0].pass, undefined, 'sin puertos, sin nombre');
});

test('por delante: la subida y la bajada fuerte en los próximos km, escaladas a los km del tramo', () => {
  const st = profileStats(PASS), legs = [{l: {terrain: 'convencional'}, km: 64, relief: st}];
  const A = reliefAhead(legs, 0, 0, 150);
  assert.deepEqual(A.map(x => x.kind), ['up', 'down']);
  near(A[0].in, 20, 1, 'la subida empieza a 20 km (perfil de 32 km en un tramo de 64)');
  assert.deepEqual(reliefAhead(legs, 0, 30, 5).map(x => x.kind), ['up'], 'dentro de la subida: en 0 km');
  assert.equal(reliefAhead(legs, 0, 30, 5)[0].in, 0);
  const type = S.vehicle.type;
  // subida por colores: la pendiente de cada km, al 10 % (perfil sintético), que suma lo que dura la subida
  const bar = A[0].bar;
  assert.ok(bar.length > 5 && bar.filter(g => g.grade > 0.07 && g.grade < 0.13).length >= bar.length - 2, 'km a km, cerca del 10 % (salvo los bordes)');
  near(bar.reduce((a, g) => a + g.km, 0), A[0].km, 2.5, 'lo que dura la subida');
  assert.equal(A[1].bar, undefined, 'las bajadas no llevan barra');
  S.vehicle.type = 'pie';
  assert.deepEqual(reliefAhead(legs, 0, 0, 150).map(x => x.kind), ['up'], 'a pie la bajada larga no es aviso');
  S.vehicle.type = type;
});

test('qué tramos piden perfil: sin trazado, sin relieve o con fallo de otro día', () => {
  const l = {terrain: 'convencional'};
  assert.equal(needsRelief({terrain: 'ferry'}, null, 'd'), false);
  assert.equal(needsRelief(l, null, 'd'), true);
  assert.equal(needsRelief(l, {km: 1}, 'd'), true);
  assert.equal(needsRelief(l, {km: 1, relief: {failed: 'd'}}, 'd'), false);
  assert.equal(needsRelief(l, {km: 1, relief: {failed: 'c'}}, 'd'), true);
  assert.equal(needsRelief(l, {km: 1, relief: {failed: 'd'}}, 'd', true), true, 'el botón reintenta los fallos de hoy');
  assert.equal(needsRelief(l, {km: 1, relief: PASS}, 'd'), false);
  assert.equal(needsRelief(l, {km: 1, relief: PASS}, 'd', true), false);
});

test('paso de muestreo: cada 250 m y más largo en tramos largos, sin pasar de MAX_POINTS', () => {
  assert.equal(stepFor(30), STEP_KM); assert.equal(stepFor(100), STEP_KM); assert.equal(stepFor(null), STEP_KM);
  assert.equal(stepFor(196), 0.5); assert.equal(stepFor(450), 1.25);
  for (const km of [101, 333, 800, 1500]) assert.ok(km / stepFor(km) <= MAX_POINTS, `${km} km`);
});

/** Tesela Terrarium de 256 px toda a 700,4 m (130 × 256 + 188 + 102 / 256 − 32768). */
const FLAT = new Uint8ClampedArray(256 * 256 * 4).map((_, i) => [130, 188, 102, 255][i % 4]);
png.pixels = async blob => blob; // en node no hay canvas: el «PNG» simulado ya son los píxeles
/** fetch simulado: OSRM con un trazado recto, las teselas de AWS (o su fallo) y Open-Meteo (o su fallo, 'busy' = 429). */
function fakeNet({tiles = true, meteo = true} = {}) {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    const json = o => ({ok: true, status: 200, json: async () => o}), no = status => ({ok: false, status, json: async () => ({})});
    if (/router\.project-osrm\.org|routing\.openstreetmap\.de/.test(url)) return json({routes: [{distance: 30000, duration: 1800, geometry: {coordinates: [[-8, 31.6], [-7.9, 31.4], [-7.7, 31.5]]}}]});
    if (url.includes('elevation-tiles-prod')) return tiles ? {ok: true, status: 200, blob: async () => FLAT} : no(503);
    const n = new URL(url).searchParams.get('latitude').split(',').length;
    if (url.includes('open-meteo')) return meteo === true ? json({elevation: Array.from({length: n}, (_, i) => 400 + i)}) : no(meteo === 'busy' ? 429 : 503);
    throw new Error('sin red: ' + url);
  };
  return calls;
}
const metered = calls => calls.filter(u => u.includes('open-meteo')).length;

test('teselas de altura: tesela y píxel de un punto y altura Terrarium', () => {
  // al sur de Tánger: tesela 11/990/805 (comprobada en AWS el 2026-12-14: unos 67 m)
  assert.deepEqual(tileOf({lat: 35.78, lon: -5.81}), {x: 990, y: 805, px: 242, py: 195});
  assert.deepEqual(tileOf({lat: 0, lon: 0}, 1), {x: 1, y: 1, px: 0, py: 0});
  assert.deepEqual(tileOf({lat: 85.1, lon: 180}, 2), {x: 3, y: 0, px: 255, py: 0}, 'los bordes no se salen de la tesela');
  near(terrarium(FLAT, 10, 20), 700.4, 0.01, 'altura');
  const px = new Uint8ClampedArray(256 * 256 * 4); px.set([128, 0, 0, 255], (3 * 256 + 2) * 4);
  assert.equal(terrarium(px, 2, 3), 0, 'nivel del mar'); assert.equal(terrarium(px, 0, 0), -32768);
  assert.match(TERRAIN.url(11, 990, 805), /^https:\/\/s3\.amazonaws\.com\/elevation-tiles-prod\/terrarium\/11\/990\/805\.png$/);
});

test('alturas de las teselas de AWS (sin límite) y, si fallan, de Open-Meteo, de 100 en 100', async () => {
  fresh();
  const pts = Array.from({length: 130}, (_, i) => ({lat: 31 + i / 1000, lon: -7}));
  let calls = fakeNet();
  const a = await elevations(pts.slice(0, 5));
  assert.equal(a.src, 'terrain'); assert.deepEqual(a.z, [700, 700, 700, 700, 700]);
  assert.equal(calls.length, 1, 'cinco puntos juntos: una sola tesela'); assert.match(calls[0], /terrarium\/11\/\d+\/\d+\.png$/);
  assert.equal(metered(calls), 0, 'Open-Meteo no se toca: su cupo queda para el tiempo en ruta');
  calls = fakeNet();
  await elevations(pts.slice(0, 5));
  assert.equal(calls.length, 0, 'la tesela ya leída no se vuelve a pedir');
  const far = pts.map(p => ({lat: p.lat + 3, lon: p.lon})); // otra tesela, que no está guardada
  calls = fakeNet({tiles: false});
  const b = await elevations(far);
  assert.equal(metered(calls), 2, 'de 100 en 100'); assert.equal(b.src, 'open-meteo'); assert.equal(b.z.length, 130); assert.equal(b.z[100], 400);
  assert.equal(S.live.net.reliefAlt.ok, false, 'cada fuente en su línea del estado de las conexiones'); assert.equal(S.live.net.relief.ok, true);
});

test('Open-Meteo de respaldo sin pasarse: espera si van muchos puntos en un minuto y tras un 429 descansa', async () => {
  fresh();
  const keep = {...ELEVATION_LIMIT}, waits = [];
  Object.assign(ELEVATION_LIMIT, {perMin: 150, minute: 1500});
  await new Promise(r => setTimeout(r, 1600)); // que caduquen los puntos pedidos en las pruebas de antes
  try {
    const pts = Array.from({length: 200}, (_, i) => ({lat: 40 + i / 1000, lon: -7})); // teselas que no están guardadas
    fakeNet({tiles: false});
    assert.equal((await elevations(pts, s => waits.push(s))).z.length, 200);
    assert.equal(waits.length, 1, 'el segundo centenar espera al minuto siguiente');
    let calls = fakeNet({tiles: false, meteo: 'busy'});
    await assert.rejects(elevations(pts), /terrain: HTTP 503; open-meteo: HTTP 429/, 'el error dice el motivo de cada fuente');
    assert.equal(metered(calls), 1, 'tras un 429 no insiste con la tanda siguiente');
    calls = fakeNet({tiles: false});
    await assert.rejects(elevations(pts.slice(0, 5)), /open-meteo: HTTP 429/);
    assert.equal(metered(calls), 0, 'ni con la descarga siguiente, mientras descansa');
    await new Promise(r => setTimeout(r, 1600));
    assert.equal((await elevations(pts.slice(0, 5))).src, 'open-meteo', 'pasado el descanso, vuelve a pedirle');
  } finally { Object.assign(ELEVATION_LIMIT, keep); }
});

test('Calcular km reales trae también el perfil y no repite un tramo que ya lo tiene', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ']], {MA: 3});
  let calls = fakeNet();
  assert.equal(await updateLegs(sc), 1);
  const e = S.live.osrm['RAK>OZZ'];
  assert.equal(e.km, 30); assert.equal(e.relief.src, 'terrain'); assert.equal(e.relief.step, STEP_KM);
  assert.equal(e.relief.z.length, sampleLine([[-8, 31.6], [-7.9, 31.4], [-7.7, 31.5]]).points.length);
  assert.ok(calls[0].includes('overview=full'), 'geometría completa para el perfil');
  assert.ok(e.geom.length <= 150 && !e.full, 'se guarda la geometría reducida, no la completa');
  calls = fakeNet();
  assert.equal(await updateLegs(sc), 0); assert.equal(calls.length, 0);
  // tramo con km de antes del relieve: se vuelve a pedir y gana el perfil, sin contar como km nuevos
  sc.avoid = 'peajes'; Object.assign(S.live.osrm['RAK>OZZ'], {km: 31, geom: [[-8, 31.6], [-7.7, 31.5]], avoid: 'peajes'}); delete S.live.osrm['RAK>OZZ'].relief;
  calls = fakeNet();
  assert.equal(await updateLegs(sc), 0); assert.ok(S.live.osrm['RAK>OZZ'].relief.z.length);
  assert.equal(S.live.osrm['RAK>OZZ'].km, 31, 'conserva sus km y su trazado'); assert.equal(S.live.osrm['RAK>OZZ'].geom.length, 2);
  assert.match(calls[0], /exclude=toll/, 'evitando lo mismo que al calcularlo');
  // si fallan las alturas, queda anotado y no se repite hasta otro día
  delete S.live.osrm['RAK>OZZ'].relief;
  globalThis.fetch = async url => url.includes('osrm') ? {ok: true, json: async () => ({routes: [{distance: 1000, duration: 60, geometry: {coordinates: [[10, 50], [10.01, 50]]}}]})} : {ok: false, status: 500}; // lejos: tesela no guardada
  await updateLegs(sc);
  assert.ok(S.live.osrm['RAK>OZZ'].relief.failed); assert.match(S.live.osrm['RAK>OZZ'].relief.why, /HTTP 500/);
  calls = fakeNet(); await updateLegs(sc); assert.equal(calls.length, 0);
  // el botón «Calcular km reales» sí lo reintenta en el día
  calls = fakeNet(); await updateLegs(sc, null, {retry: true}); assert.ok(S.live.osrm['RAK>OZZ'].relief.z.length);
});

test('a pie la ruta se pide al servidor a pie de FOSSGIS y un trazado de coche se vuelve a pedir', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ']], {MA: 3});
  S.live.osrm['RAK>OZZ'] = {km: 32, geom: [[-8, 31.6], [-6.9, 30.9]], engine: 'OSRM coche', date: '2027-01-01', relief: PASS};
  S.vehicle.type = 'pie';
  const calls = fakeNet();
  assert.equal(await updateLegs(sc), 1);
  assert.match(calls[0], /routing\.openstreetmap\.de\/routed-foot\//);
  assert.doesNotMatch(calls[0], /exclude=/, 'a pie no se evita nada');
  assert.equal(S.live.osrm['RAK>OZZ'].engine, 'OSRM a pie');
  assert.equal(engineMode('OSRM a pie'), 'foot'); assert.equal(engineMode('ORS bici'), 'bike'); assert.equal(engineMode('ORS camión'), 'motor');
  const again = fakeNet();
  assert.equal(await updateLegs(sc), 0);
  assert.equal(again.length, 0, 'ya está a pie: no se repite');
});

test('buscar curvas: sin autopistas, alternativas de OSRM y se queda con la más revirada', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ']], {MA: 3});
  sc.avoid = 'curvas';
  Object.assign(S.vehicle, typePreset('moto'));
  const straight = [[-8, 31.6], [-7.7, 31.5]];
  const zigzag = Array.from({length: 60}, (_, i) => [-8 + i * 0.0003, 31.6 + (i % 2) * 0.0002]); // curvas cerradas seguidas
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    if (url.includes('router.project-osrm.org')) return {ok: true, status: 200, json: async () => ({routes: [straight, zigzag].map((c, i) => ({distance: 30000 + i, duration: 1800, geometry: {coordinates: c}}))})};
    return {ok: false, status: 503, json: async () => ({})};
  };
  await updateLegs(sc);
  assert.match(calls[0], /overview=full/); assert.match(calls[0], /exclude=motorway/); assert.match(calls[0], /alternatives=3/);
  const e = S.live.osrm['RAK>OZZ'];
  assert.equal(e.km, 30); assert.equal(e.curvy.of, 2);
  assert.ok(e.curvy.perKm > 300, `la revirada: ${e.curvy.perKm} m en curva por km`);
  assert.equal(e.avoid, 'curvas');
  // un camión no deja sus límites: solo evita autopistas, sin alternativas
  Object.assign(S.vehicle, typePreset('camion'));
  delete S.live.osrm['RAK>OZZ']; calls.length = 0;
  await updateLegs(sc);
  assert.match(calls[0], /exclude=motorway/); assert.doesNotMatch(calls[0], /alternatives/);
  assert.equal(S.live.osrm['RAK>OZZ'].curvy, undefined);
});

test('se ve en Ruta (cifras, perfil y fuente), en el Panel y en En ruta', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ', 'montana']], {MA: 3});
  const ruta = await import('../js/views/ruta.js'), panel = await import('../js/views/panel.js'), enruta = await import('../js/views/enruta.js');
  assert.match(String(ruta.view()), /Calcular km reales/, 'sin perfil, cómo traerlo');
  S.live.osrm['RAK>OZZ'] = {km: 32, geom: [[-8, 31.6], [-6.9, 30.9]], engine: 'OSRM coche', date: '2027-01-01', relief: PASS};
  const h = String(ruta.view());
  assert.match(h, /<svg class="profile"[^>]*aria-label="Perfil de altura de Marrakech a Ouarzazate"/);
  assert.match(h, /Subida de 10 km: \+9\d\d m al 9,\d % de media, hasta 14\d\d m \(km 10 a 20\)/);
  assert.match(h, /Copernicus DEM GLO-90.*Airbus.*Open-Meteo/s, 'fuente con su atribución');
  assert.match(h, /9000 kg \(peso en orden de marcha\)/, 'el Xeito de ejemplo: 9.000 kg en orden de marcha');
  assert.match(String(panel.view()), /↗ [\d.]+ m.*subida acumulada · techo/s);
  assert.match(String(enruta.view()), /⛰ Subida en 10 km/);
  assert.equal(sc.legs.length, 1);
});

test('curvas por delante (moto): el primer trecho revirado, «nada» si no hay y null sin el dato', () => {
  const l = {a: 'X', b: 'Y', terrain: 'convencional'}, legs = [{l, km: 20}];
  const old = S.live.osrm, v = [0, 0, 0, 0, 0, 400, 500, 300, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  S.live.osrm = {'X>Y': {relief: {curves: {km: 20, v}}}};
  assert.deepEqual(curvesAhead(legs, 0, 0), {in: 5, km: 3, perKm: 400});
  assert.deepEqual(curvesAhead(legs, 0, 6.5), {in: 0, km: 1.5, perKm: (500 * 0.5 + 300) / 1.5}, 'ya dentro: lo que queda');
  assert.deepEqual(curvesAhead(legs, 0, 9), {none: true});
  // guardado en el otro sentido, con un último trozo de medio km: se da la vuelta y cuadra con los km
  S.live.osrm = {'Y>X': {relief: {curves: {km: 19.5, v: [0, 400, ...Array(18).fill(0)]}}}};
  const back = curvesAhead(legs, 0, 0);
  assert.ok(Math.abs(back.in - 17.95) < 0.01 && Math.abs(back.km - 1.026) < 0.01, JSON.stringify(back));
  S.live.osrm = {'X>Y': {relief: {}}};
  assert.equal(curvesAhead(legs, 0, 0), null, 'sin el dato');
  S.live.osrm = old;
});

test('⛔ evitar por tramo: el tramo manda sobre la ruta, también si no evita nada', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ'], ['OZZ', 'ERR']], {MA: 3});
  sc.avoid = 'autopistas'; sc.legs[1].avoid = 'peajes';
  let calls = fakeNet(); await updateLegs(sc);
  assert.match(calls.find(c => c.includes('osrm')), /exclude=motorway/, 'el primero, lo de la ruta');
  assert.match(calls.filter(c => c.includes('osrm'))[1], /exclude=toll/, 'el segundo, lo suyo');
  assert.equal(S.live.osrm['OZZ>ERR'].avoid, 'peajes');
  assert.equal(legAvoid(sc, sc.legs[0]), 'autopistas');
  sc.legs[1].avoid = ''; delete S.live.osrm['OZZ>ERR'];
  calls = fakeNet(); await updateLegs(sc);
  assert.doesNotMatch(calls.find(c => c.includes('osrm')), /exclude/, "'' = nada, aunque la ruta evite autopistas");
});

test('⛔ un trazado con otro «evitar» que el del tramo se vuelve a pedir; la vuelta no coge el de la ida', async () => {
  fresh();
  const sc = scenario([['RAK', 'OZZ'], ['OZZ', 'RAK']], {MA: 3});
  sc.legs[0].avoid = 'peajes';
  let calls = fakeNet(); await updateLegs(sc);
  const osrm = () => calls.filter(c => c.includes('osrm'));
  assert.equal(osrm().length, 2, 'la vuelta (sin evitar) no usa el trazado de la ida (sin peajes)');
  assert.match(osrm()[0], /exclude=toll/); assert.doesNotMatch(osrm()[1], /exclude/);
  delete sc.legs[0].avoid; // p. ej. «Deshacer»: el trazado sin peajes ya no vale
  calls = fakeNet(); await updateLegs(sc);
  assert.equal(osrm().length, 1); assert.equal(S.live.osrm['RAK>OZZ'].avoid, undefined);
});
