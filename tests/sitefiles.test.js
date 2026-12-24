// Sitios de los archivos por país en vez de Overpass (js/sitefiles.js y js/osmnet.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {data, fail} from './fakeidb.mjs'; // los países enteros solo se guardan con IndexedDB
import './helpers.mjs';
import {VTYPES} from '../js/vehicles.js';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {pickFiles, cleanSites, cleanRaw, cleanLimits, sitesFromFiles, fuelFromFiles, shopsFromFiles, savedCountries, saveCountries, dropCountry, publishedCountries, inBoxes, SITES_URL, SITES_INDEX} from '../js/sitefiles.js';
import {updateOsmSites, updateOsmFuel, updateOsmShops, updateLimits, nearestShops, SHOPS_MAX, sitesProgress} from '../js/osmnet.js';
import {routeBoxes, SITES_FORMAT, SITE_CATS} from '../js/sites.js';
import {legLine} from '../js/geo.js';
import {compute} from '../js/calc.js';
import {packCells, limitItem} from '../tools/sitios.mjs';
import {parseLimits} from '../js/limits.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

const site = (n, lat, lon, more = {}) => ({id: `OSM_node_${n}`, cat: 'pernocta', svc: [], lat, lon, kind: 'camp_site', ...more});
const entry = (f, items, b = 1000) => ({f, c: f.slice(0, 2), n: items.length, b, cells: packCells(items)});
/** Imita Hugging Face y Overpass: files {ruta: items}; devuelve las direcciones pedidas. */
async function served(files, fn, {gz = true, index = {}, overpass = null, fail = '', bytes = 1000, day = ''} = {}) {
  const real = globalThis.fetch, asked = [], I = {date: '2026-12-14', fmt: SITES_FORMAT, files: {}, ...index};
  for (const [p, items] of Object.entries(files)) ((p.startsWith('limites/') ? I : I.files)[p.split('/')[0]] ||= []).push(entry(p.split('/')[1], items, bytes));
  const reply = o => { const s = JSON.stringify(o); return new Response(gz ? gzipSync(s) : s); };
  globalThis.fetch = async url => {
    asked.push(String(url).replace(SITES_URL, ''));
    if (fail && url.endsWith(fail)) return new Response('', {status: 404});
    if (url === SITES_INDEX) return reply(I);
    if (url.startsWith(SITES_URL)) return reply({date: day || I.date, items: files[url.slice(SITES_URL.length).replace('.json.gz', '')]});
    if (overpass) return Response.json(overpass);
    return new Response('', {status: 504});
  };
  try { return {asked, out: await fn()}; } finally { globalThis.fetch = real; }
}

test('elige los archivos que tocan la ruta: los de siempre y solo los opcionales elegidos', () => {
  const all = (files => Object.entries(files).flatMap(([group, fs]) => fs.map(f => ({...f, group, path: `${group}/${f.f}.json.gz`}))))({base: [entry('ES', [site(1, 40.5, -3.5)]), entry('FR', [site(2, 45.5, 2.5)]), entry('US-2', [site(3, 40.2, -100)])],
    hotel: [entry('ES', [site(4, 40.5, -3.5)])], comida: [entry('ES', [site(5, 40.5, -3.5)])]});
  const paths = (b, cats = []) => pickFiles(all, b, ['base', ...cats]).map(f => f.path);
  assert.deepEqual(paths([[40.1, -3.9, 40.9, -3.1]]), ['base/ES.json.gz']);
  assert.deepEqual(paths([[40.1, -3.9, 40.9, -3.1]], ['hotel', 'agua']), ['base/ES.json.gz', 'hotel/ES.json.gz']);
  assert.deepEqual(paths([[39.5, -5.5, 41.5, -4.5]]), [], 'la casilla de al lado no cuenta');
  assert.deepEqual(paths([[39.5, -4.5, 41.5, -3.9], [45, 2, 46, 3]]), ['base/ES.json.gz', 'base/FR.json.gz'], 'un rectángulo que entra en la casilla sí');
  assert.deepEqual(paths([[40, -101, 41, -99]]), ['base/US-2.json.gz']);
});

test('de un archivo solo entra lo que la app entiende', () => {
  const [s] = cleanSites([site(1, 40, -3, {name: 'Río', svc: ['agua', 'constructor', 7], fee: 'no', ele: 'alto', maxh: 3.2, raro: '<b>', web: 'https://a.es'})]);
  assert.deepEqual(s, {id: 'OSM_node_1', cat: 'pernocta', svc: ['agua'], name: 'Río', lat: 40, lon: -3, kind: 'camp_site', fee: 'no', maxh: 3.2, web: 'https://a.es'});
  assert.deepEqual(cleanSites([null, {}, site(1, '40', -3), {...site(1, 40, -3), id: 'OSM_node_1" onclick='}, {...site(2, 40, -3), cat: 'toString'}]), []);
  assert.deepEqual(cleanSites({}), []);
});

test('baja, junta y filtra: con gzip o ya abierto, sin repetir y diciendo por dónde va', async () => {
  const both = site(9, 40.5, -3.5, {cat: 'glp', svc: ['adblue']});
  const files = {'base/ES': [site(1, 40.5, -3.5), site(2, 40.01, -3.99)], 'glp/ES': [both], 'adblue/ES': [both]};
  for (const gz of [true, false]) {
    const steps = [];
    const {out, asked} = await served(files, () => sitesFromFiles([[40.2, -3.8, 40.8, -3.2]], ['glp', 'adblue'], {onStep: (i, n) => steps.push(`${i}/${n}`)}), {gz});
    assert.deepEqual(out.items.map(s => s.id), ['OSM_node_1', 'OSM_node_9'], 'sin los de fuera del rectángulo');
    assert.equal(out.date, '2026-12-14');
    assert.deepEqual(steps, ['1/3', '2/3', '3/3']);
    assert.equal(asked.length, 4);
  }
  const no = await served(files, () => sitesFromFiles([[40.2, -3.8, 40.8, -3.2]], [], {ask: b => { assert.equal(b, 1000); return false; }}));
  assert.deepEqual(no.out, {stop: true});
  assert.equal(no.asked.length, 1, 'con el no, solo se ha bajado la lista');
});

test('un índice de otro formato o un archivo que falta es un error, no una lista a medias', async () => {
  const files = {'base/ES': [site(1, 40.5, -3.5)], 'base/PT': [site(2, 40.5, -8.5)]}, boxes = [[40, -9, 41, -3]];
  await served(files, () => assert.rejects(sitesFromFiles(boxes, [])), {index: {fmt: SITES_FORMAT + 1}});
  await served(files, () => assert.rejects(sitesFromFiles(boxes, [])), {fail: 'base/PT.json.gz'});
  await served(files, () => assert.rejects(sitesFromFiles(boxes, [])), {day: '2027-01-11'}); // publicados a mitad de la descarga
  await served({}, () => assert.rejects(sitesFromFiles(boxes, [])));
  // un nombre de archivo raro en la lista no se pide
  assert.deepEqual((await served({...files, 'base/..': [site(3, 40.5, -3.5)]}, () => sitesFromFiles(boxes, []))).asked, ['index.json.gz', 'base/ES.json.gz', 'base/PT.json.gz']);
});

test('sitios de la ruta: de los archivos, sin preguntar a Overpass; si fallan, de Overpass', async () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR')), line = legLine(sc.legs.find(l => l.terrain !== 'ferry'));
  const p = line[0], near = site(1, +p.lat.toFixed(5), +p.lon.toFixed(5)), [box] = routeBoxes([line]);
  const corner = site(2, box[2] - 0.01, box[1] + 0.01); // dentro del rectángulo, pero a más de 20 km de la ruta
  assert.ok(inBoxes(corner, [box]));
  const files = {'base/ES': [near, corner]};
  S.live.osmSites = null;
  let r = await served(files, () => updateOsmSites(sc));
  assert.deepEqual(r.out, {n: 1});
  assert.ok(r.asked.every(u => !/interpreter/.test(u)), 'la ruta no sale del móvil');
  assert.deepEqual(S.live.osmSites.items.map(s => s.id), ['OSM_node_1']);
  assert.equal(S.live.osmSites.data, '2026-12-14');
  assert.ok(!S.live.osmSites.partial);
  assert.deepEqual((await served(files, () => updateOsmSites(sc))).asked, [], 'al día: no se repite');
  // dice que no a los datos móviles: se queda lo que había
  r = await served(files, () => updateOsmSites(sc, {force: true, ask: () => false}));
  assert.deepEqual(r.out, {n: 0, stop: true});
  assert.equal(S.live.osmSites.items.length, 1);
  // sola (al abrir) y con datos móviles: 25 MB no se bajan sin preguntar
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {value: {connection: {type: 'cellular'}}, configurable: true});
  try { r = await served(files, () => updateOsmSites(sc, {force: true}), {bytes: 25e6}); } finally { Object.defineProperty(globalThis, 'navigator', nav); }
  assert.deepEqual(r.out, {n: 0, stop: true});
  assert.equal(r.asked.length, 1);
  // el botón dice que está en ello desde el primer momento
  await served(files, () => { const run = updateOsmSites(sc, {force: true}); assert.deepEqual(sitesProgress.now, {i: 0, total: 0}); return run; });
  assert.equal(sitesProgress.now, null);
  // sin archivos: Overpass, con la fecha de hoy y sin la de los archivos
  S.live.osmSites = null;
  const short = {...sc, legs: sc.legs.filter(l => l.terrain !== 'ferry').slice(0, 1)};
  r = await served({}, () => updateOsmSites(short), {overpass: {elements: [{type: 'node', id: 7, lat: p.lat, lon: p.lon, tags: {tourism: 'camp_site'}}]}});
  assert.ok(r.asked.some(u => /interpreter/.test(u)));
  assert.deepEqual(S.live.osmSites.items.map(s => s.id), ['OSM_node_7']);
  assert.equal(S.live.osmSites.data, undefined);
  assert.ok(Object.hasOwn(SITE_CATS, S.live.osmSites.items[0].cat));
});

/* ---------- Gasolineras, talleres y países enteros ---------- */
const raw = (id, lat, lon, tags) => ({type: 'node', id, lat, lon, tags});
const ids = r => r.items.map(e => e.id);
/** Sin red: cualquier petición falla. */
const offline = async fn => { const real = globalThis.fetch; let n = 0; globalThis.fetch = async () => { n++; throw new TypeError('Failed to fetch'); };
  try { return {out: await fn(), n}; } finally { globalThis.fetch = real; } };

test('de los elementos de OpenStreetMap solo entra lo que tiene tipo, número, posición y etiquetas de texto', () => {
  assert.deepEqual(cleanRaw([raw(1, 40, -3, {name: 'A', x: 7}), raw('1', 40, -3), {...raw(2, 40, -3), type: 'otro'}, raw(3, null, -3), null]), [raw(1, 40, -3, {name: 'A'})]);
  assert.deepEqual(cleanRaw('x'), []);
});

test('gasolineras: solo las del rectángulo; talleres: solo los del país y del tipo de vehículo que se piden', async () => {
  const files = {'base/ES': [site(1, 40.5, -3.5)], 'gasolineras/ES': [raw(1, 40.5, -3.5, {}), raw(2, 40.1, -3.5, {})], 'motor/ES': [raw(3, 40, -3, {shop: 'truck'}), raw(4, 40, -3, {shop: 'car_repair'})],
    'motor/US-1': [raw(5, 40, -100, {shop: 'truck'})], 'motor/US-2': [raw(6, 40, -90, {shop: 'truck'})]};
  let r = await served(files, () => fuelFromFiles([40.4, -3.6, 40.6, -3.4]));
  assert.deepEqual(ids(r.out), [1]);
  assert.deepEqual(r.asked, ['index.json.gz', 'gasolineras/ES.json.gz']);
  assert.deepEqual(ids((await served(files, () => shopsFromFiles('ES', 'camion', g => g.shop === 'truck'))).out), [3]);
  r = await served(files, () => shopsFromFiles('US', 'coche', () => true));
  assert.deepEqual(ids(r.out), [5, 6], 'un país en varios archivos');
});

test('talleres de cada tipo de vehículo, con los de su marca, desde los archivos y sin Overpass', async () => {
  const shops = {motor: [raw(1, 34, -6, {shop: 'truck_repair'}), raw(2, 34, -6, {shop: 'car_parts', name: 'Camion Pièces'}), raw(3, 34, -6, {shop: 'car_parts', name: 'Auto'}), raw(4, 34, -6, {shop: 'car', name: 'IVECO Rabat'}),
    raw(5, 34, -6, {shop: 'car_repair'}), raw(6, 34, -6, {shop: 'tyres'})], moto: [raw(7, 34, -6, {shop: 'motorcycle'})], bici: [raw(8, 34, -6, {shop: 'bicycle'}), raw(9, 34, -6, {shop: 'sports', 'service:bicycle:repair': 'yes'})], pie: [raw(10, 34, -6, {shop: 'outdoor'})]};
  const files = {'base/MA': [site(1, 34, -6)], ...Object.fromEntries(Object.entries(shops).map(([k, v]) => [`${k}/MA`, v]))};
  const old = {type: S.vehicle.type, make: S.vehicle.make, mma: S.vehicle.mma};
  const find = async (type, make) => {
    Object.assign(S.vehicle, {type, make, mma: VTYPES[type].mma});
    const r = await served(files, () => updateOsmShops('MA'));
    assert.ok(r.asked.every(u => !/interpreter/.test(u)));
    return S.live.osmShops.MA.items.map(w => +w.id.replace(/\D+/g, '')).sort((a, b) => a - b);
  };
  try {
    assert.deepEqual(await find('camion', 'Iveco Eurocargo'), [1, 2, 4], 'talleres y recambios de camión, y los de su marca');
    assert.equal(S.live.osmShops.MA.data, '2026-12-14');
    assert.equal(S.live.osmShops.MA.total, 3);
    assert.deepEqual(await find('camion', ''), [1, 2], 'sin marca');
    assert.deepEqual(await find('coche', ''), [2, 3, 5, 6]);
    assert.deepEqual(await find('moto', ''), [7]);
    assert.deepEqual(await find('bici', ''), [8, 9]);
    assert.deepEqual(await find('pie', ''), [10]);
    assert.equal((await served(files, () => updateOsmShops('MA', {ask: () => false}))).out.stop, true, 'dice que no: no se busca');
  } finally { Object.assign(S.vehicle, old); }
});

test('con muchos talleres quedan los de la marca y los más cercanos a la ruta', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR')), p = legLine(sc.legs[0])[0];
  const many = Array.from({length: SHOPS_MAX + 50}, (_, i) => raw(i, p.lat + 1 + i / 100, p.lon, {shop: 'truck'}));
  const mine = raw(9999, p.lat + 30, p.lon, {shop: 'truck', name: 'Iveco lejos'}), near = raw(9998, p.lat, p.lon, {shop: 'truck'});
  const got = nearestShops([...many, mine, near], {id: 'iveco', name: 'Iveco', info: null}, sc);
  assert.equal(got.length, SHOPS_MAX);
  assert.deepEqual(got.slice(0, 2).map(e => e.id), [9999, 9998]);
  assert.equal(nearestShops(many.slice(0, 5), null, sc).length, 5);
  // a mitad de un tramo largo, lejos de sus dos extremos, cuenta la línea
  const l = sc.legs.find(x => x.terrain !== 'ferry'), ln = legLine(l), a = ln[0], b = ln.at(-1), mid = raw(7777, (a.lat + b.lat) / 2, (a.lon + b.lon) / 2, {shop: 'truck'});
  const around = many.map((x, i) => ({...x, lat: a.lat + 0.6 + i / 1e4, lon: a.lon + 0.6}));
  assert.equal(nearestShops([...around, mid], null, {legs: [l]})[0].id, 7777);
  assert.equal(nearestShops(many, null, null).length, SHOPS_MAX, 'sin ruta');
});

test('gasolineras de zonas escasas: de los archivos; si fallan, de Overpass', async () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR')), fuel = {type: 'node', id: 5, lat: 21, lon: -16.9, tags: {amenity: 'fuel'}};
  const asked = async (files, more) => { S.live.osmFuel = null; const r = await served(files, () => updateOsmFuel(sc), more); return r; };
  let r = await asked({'base/MR': [site(1, 21, -17)], 'gasolineras/MR': [fuel]});
  assert.equal(r.out, 1);
  assert.ok(r.asked.every(u => !/interpreter/.test(u)));
  assert.equal(S.live.osmFuel.points.length, 1);
  r = await asked({}, {overpass: {elements: [fuel]}});
  assert.equal(r.out, 1);
  assert.ok(r.asked.some(u => /interpreter/.test(u)));
});

test('país entero guardado: se busca en él sin conexión, no se vuelve a bajar, se actualiza entero o nada y se borra', async () => {
  const files = {'base/ES': [site(1, 40.5, -3.5)], 'hotel/ES': [site(2, 40.5, -3.5, {cat: 'hotel'})], 'motor/ES': [raw(3, 40, -3, {shop: 'truck'})], 'gasolineras/ES': [raw(4, 40.5, -3.5, {})], 'base/PT': [site(5, 40.5, -8.5)]};
  const box = [[40.2, -3.8, 40.8, -3.2]], need = ['ES'];
  assert.deepEqual((await served(files, publishedCountries)).out, {date: '2026-12-14', sizes: {ES: 4000, PT: 1000}});
  assert.equal((await offline(publishedCountries)).out, null);
  // con el no a los datos móviles no se baja nada
  let r = await served(files, () => saveCountries(['ES'], {ask: b => { assert.equal(b, 4000); return false; }}));
  assert.deepEqual([r.out, r.asked.length, await savedCountries()], [{stop: true}, 1, {}]);
  const steps = [];
  r = await served(files, () => saveCountries(['ES', 'XX'], {onStep: (i, n) => steps.push(`${i}/${n}`)}));
  assert.deepEqual([r.out, steps], [['ES'], ['1/4', '2/4', '3/4', '4/4']]);
  const list = await savedCountries();
  assert.deepEqual([Object.keys(list), list.ES.date, list.ES.bytes, list.ES.files.length], [['ES'], '2026-12-14', 4000, 4]);
  // sin conexión
  r = await offline(() => sitesFromFiles(box, ['hotel'], {need}));
  assert.deepEqual([ids(r.out), r.out.date], [['OSM_node_1', 'OSM_node_2'], '2026-12-14']);
  assert.deepEqual(ids((await offline(() => shopsFromFiles('ES', 'camion', () => true))).out), [3]);
  assert.deepEqual(ids((await offline(() => fuelFromFiles(box[0], {need}))).out), [4]);
  await offline(() => assert.rejects(sitesFromFiles(box, [], {need: ['ES', 'PT']}), 'falta un país de la ruta: no se da por bueno'));
  await offline(() => assert.rejects(shopsFromFiles('PT', 'camion', () => true)));
  // con conexión y la misma fecha solo se pide la lista
  assert.deepEqual((await served(files, () => sitesFromFiles(box, [], {need}))).asked, ['index.json.gz']);
  // hay una copia más nueva: se usa; si se dice que no o falla, vale la guardada
  const next = {index: {date: '2027-01-11'}}, newer = {...files, 'base/ES': [site(8, 40.5, -3.5)]};
  assert.deepEqual(ids((await served(newer, () => sitesFromFiles(box, [], {need}), next)).out), ['OSM_node_8']);
  r = await served(newer, () => sitesFromFiles(box, [], {need, ask: () => false}), next);
  assert.deepEqual([ids(r.out), r.out.date, r.out.saved], [['OSM_node_1'], '2026-12-14', true]);
  assert.deepEqual(ids((await served(newer, () => sitesFromFiles(box, [], {need}), {...next, fail: 'base/ES.json.gz'})).out), ['OSM_node_1']);
  // actualizar: si se corta a mitad, queda la copia anterior entera
  await served(newer, () => assert.rejects(saveCountries(['ES'])), {...next, fail: 'gasolineras/ES.json.gz'});
  assert.equal((await savedCountries()).ES.date, '2026-12-14');
  assert.deepEqual(ids((await offline(() => sitesFromFiles(box, [], {need}))).out), ['OSM_node_1']);
  const {['hotel/ES']: gone, ...fewer} = newer;
  await served(fewer, () => saveCountries(['ES']), next);
  assert.ok(gone && !data.has('pois:hotel/ES.json.gz'), 'lo que ya no se publica se borra');
  assert.deepEqual(ids((await offline(() => sitesFromFiles(box, ['hotel'], {need}))).out), ['OSM_node_8']);
  // guardado por una versión con otro formato: no se lee
  const L = data.get('pois:lista'); data.set('pois:lista', {ES: {...L.ES, fmt: SITES_FORMAT - 1}});
  await offline(() => assert.rejects(sitesFromFiles(box, [], {need})));
  data.set('pois:lista', L);
  await dropCountry('ES'); await dropCountry('ES');
  assert.deepEqual([...data.keys()].filter(k => k.startsWith('pois:') && k.endsWith('.gz')), []);
  assert.deepEqual(await savedCountries(), {});
  // sin IndexedDB no se llena el localStorage del viaje
  const idb = globalThis.indexedDB; delete globalThis.indexedDB;
  try { await served(files, () => assert.rejects(saveCountries(['ES']))); } finally { globalThis.indexedDB = idb; }
});

test('sin conexión no se da por buena una ruta que cruza un país sin guardar, aunque no haya parada en él', async () => {
  data.clear();
  const files = {'base/ES': [site(1, 40.5, -3.5), site(2, 42.4, 2.9)], 'base/FR': [site(3, 42.6, 2.9), site(4, 43.5, 5.5)], 'base/IT': [site(5, 44.5, 8.5)]}, boxes = [[39, -4, 46, 10]];
  const A = {lat: 40.5, lon: -3.5}, F = {lat: 42.4, lon: 2.9}, I = {lat: 44.5, lon: 8.5};
  await served(files, () => saveCountries(['ES', 'IT']));
  await offline(() => assert.rejects(sitesFromFiles(boxes, [], {need: ['ES', 'IT'], lines: [[A, F, {lat: 43.5, lon: 5.5}, I]]}), 'por Francia'));
  await offline(() => assert.rejects(sitesFromFiles(boxes, [], {need: ['ES', 'IT'], lines: [[F, I]]}), 'también en línea recta, sin trazado'));
  const r = await offline(() => sitesFromFiles(boxes, [], {need: ['ES'], lines: [[A, F]]}));
  assert.ok(r.out.items.length, 'la casilla de la frontera, compartida con Francia, vale con España');
});

test('si no se puede leer la lista de países guardados, no se guarda encima', async () => {
  data.clear();
  const files = {'base/ES': [site(1, 40.5, -3.5)], 'base/PT': [site(2, 40.5, -8.5)]};
  await served(files, () => saveCountries(['ES']));
  fail.read = 2; // las dos veces que lo intenta store.js
  await served(files, () => assert.rejects(saveCountries(['PT'])));
  fail.read = 0;
  assert.deepEqual(Object.keys(await savedCountries()), ['ES']);
});

test('el Sáhara Occidental va con Marruecos, como en la app', async () => {
  data.clear();
  const files = {'base/MA': [site(1, 34, -6)], 'base/EH': [site(2, 21.4, -16.9)], 'motor/EH': [raw(3, 23.7, -15.9, {shop: 'truck'})]};
  assert.deepEqual((await served(files, publishedCountries)).out.sizes, {MA: 3000});
  assert.deepEqual(ids((await served(files, () => shopsFromFiles('MA', 'camion', () => true))).out), [3]);
  await served(files, () => saveCountries(['MA']));
  assert.deepEqual(ids((await offline(() => sitesFromFiles([[21, -17, 22, -16]], [], {need: ['MA']}))).out), ['OSM_node_2']);
  await served(files, () => assert.rejects(shopsFromFiles('ES', 'camion', () => true), 'un país sin archivos: que se pregunte a Overpass'));
});

test('los datos guardados de otro mes no pisan unos más nuevos, y se renuevan en cuanto se puede', async () => {
  data.clear(); S.live.osmSites = null; S.live.osmFuel = null; S.live.osmShops = {};
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR')), crossed = compute(sc).crossed, p = legLine(sc.legs.find(l => l.terrain !== 'ferry'))[0];
  const all = n => Object.fromEntries(crossed.flatMap(c => [[`base/${c}`, [site(n, p.lat, p.lon)]], [`gasolineras/${c}`, [raw(n, 21, -16.9, {amenity: 'fuel'})]], [`motor/${c}`, [raw(n, 34, -6, {shop: 'truck_repair'})]]]));
  const old = {index: {date: '2026-10-12'}}, now = {index: {date: '2026-12-14'}};
  await served(all(1), () => saveCountries(crossed), old);
  // sin conexión: lo guardado, con la fecha de los datos, así que no pasa por recién descargado
  assert.deepEqual((await offline(() => updateOsmSites(sc))).out, {n: 1});
  assert.deepEqual([S.live.osmSites.date, S.live.osmSites.data], ['2026-10-12', '2026-10-12']);
  assert.equal((await offline(() => updateOsmFuel(sc))).out, crossed.length, 'las gasolineras también, sin conexión');
  assert.equal(S.live.osmFuel.date, '2026-10-12');
  assert.equal((await offline(() => updateOsmShops('MA'))).out.n, 1);
  // con conexión, lo publicado
  await served(all(2), () => updateOsmSites(sc, {force: true}), now);
  await served(all(2), () => updateOsmShops('MA'), now);
  assert.equal(S.live.osmSites.data, '2026-12-14');
  // y sin ella otra vez, se queda lo nuevo
  assert.deepEqual((await offline(() => updateOsmSites(sc, {force: true}))).out, {n: 1});
  assert.equal((await offline(() => updateOsmShops('MA'))).out.n, 1);
  assert.deepEqual([S.live.osmSites.data, S.live.osmSites.items[0].id, S.live.osmShops.MA.data], ['2026-12-14', 'OSM_node_2', '2026-12-14']);
  // sin nada guardado ni conexión, se dice y no se pregunta a Overpass
  data.clear();
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {value: {onLine: false}, configurable: true});
  try {
    const r = await offline(() => updateOsmSites(sc, {force: true}));
    assert.deepEqual([r.out, r.n], [{n: 0, offline: true}, 1]);
    assert.equal((await offline(() => updateOsmShops('MA'))).out.offline, true);
  } finally { Object.defineProperty(globalThis, 'navigator', nav); }
  assert.equal(S.live.osmSites.data, '2026-12-14');
});

/* ---------- Límites y vados ---------- */
const limitWay = (id, nodes, tags, a = {lat: 34, lon: -6}, b = {lat: 34.1, lon: -5.9}) => limitItem({type: 'way', id, tags, nodes: nodes.map((n, i) => ({...(i ? i === nodes.length - 1 ? b : {} : a), id: n}))});

test('límites de un archivo: solo las vías por las que va la ruta, como los daría Overpass', () => {
  const items = [limitWay(1, [10, 11, 12], {maxheight: '3.5'}), limitWay(2, [12, 50, 13], {access: 'no'}), limitWay(3, [90, 91], {hgv: 'no'}), limitItem({type: 'node', id: 13, lat: 34, lon: -6, tags: {ford: 'yes'}}),
    limitItem({type: 'node', id: 99, lat: 34, lon: -6, tags: {ford: 'yes'}}), null, {id: 4, lat: 1, lon: 1, n: 'x', e: [1, 1]}, {id: 5, lat: 1, lon: 1, n: [10, 1], e: ['a', 1]}, {id: '6', lat: 1, lon: 1}];
  const route = [10, 11, 12, 13], got = cleanLimits(items, new Set(route));
  assert.deepEqual(got.map(e => `${e.type} ${e.id}`), ['way 1', 'node 13'], 'la que solo se cruza (2), no');
  assert.deepEqual(got[0].nodes, [10, 11, 12]);
  assert.deepEqual(got[0].geometry[2], {lat: 34.1, lon: -5.9});
  assert.equal(got[0].geometry[1], null);
  assert.deepEqual(parseLimits({elements: got}, [11, 12], i => ({lat: 34.07 + i, lon: -5.9})).map(w => w.lat), [34.07], 'si entra por en medio, la posición de la ruta');
  assert.deepEqual(parseLimits({elements: got}, route).map(w => [w.id, w.at, w.lat, w.lon]), [[1, 0, 34, -6], [13, 1, 34, -6]]);
  assert.deepEqual(parseLimits({elements: got}, [...route].reverse())[1].lat, 34.1, 'en el otro sentido se entra por la otra punta');
  assert.deepEqual(cleanLimits('x', new Set()), []);
});

test('comprobar la ruta: con los archivos, una sola lectura y sin Overpass; si no se puede, Overpass', async () => {
  data.clear();
  const type = S.vehicle.type; S.vehicle.type = 'camion';
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR'));
  sc.legs = sc.legs.filter(l => l.terrain !== 'ferry').slice(0, 2);
  const start = legLine(sc.legs[0])[0], limit = limitWay(1, [1, 2], {maxheight: '3'}, start, start), osm = {elements: [{type: 'way', id: 8, nodes: [2, 3], tags: {maxheight: '2'}, geometry: [{lat: 34, lon: -6}, {lat: 34, lon: -6}]}]};
  const files = {'base/ES': [site(1, 40, -3)], 'limites/ES': [limit]}, coordinates = [[start.lon, start.lat], [start.lon + 0.1, start.lat]];
  /** Como served, con OSRM: osrm(n) contesta a la petición n. */
  const check = (fs, osrm, more) => served(fs, async () => {
    const inner = globalThis.fetch; let n = 0;
    globalThis.location ??= {href: 'http://localhost/'}; // netlog anota el servidor de los fallos
    globalThis.fetch = async (url, o) => /annotations=nodes/.test(url) ? osrm(++n) : inner(url, o);
    try { return await updateLimits(sc); } finally { globalThis.fetch = inner; }
  }, more);
  const road = () => Response.json({routes: [{geometry: {coordinates}, legs: [{annotation: {nodes: [1, 2, 3]}}]}]}), none = () => Response.json({code: 'NoRoute'}, {status: 400}); // i18n: no
  S.live.limits = null;
  let r = await check(files, road);
  assert.deepEqual(r.out, {n: 2});
  assert.deepEqual(r.asked, ['index.json.gz', 'limites/ES.json.gz'], 'los dos tramos, de una vez y sin Overpass');
  assert.equal(S.live.limits.data, '2026-12-14');
  assert.deepEqual(Object.values(S.live.limits.legs).map(l => l[0].id), [1, 1]);
  // si ya está todo comprobado, no se pide nada ni se pierde la fecha de los datos
  r = await check(files, () => assert.fail('sin OSRM')); // i18n: no
  assert.deepEqual([r.out, r.asked, S.live.limits.data], [{n: 2}, [], '2026-12-14']);
  // un tramo sin carretera queda sin comprobar, no «nada prohibido»
  S.live.limits = null;
  r = await check(files, n => n === 1 ? road() : none());
  assert.deepEqual([r.out, S.live.limits.noRoad.length, Object.keys(S.live.limits.legs).length], [{n: 1}, 1, 1]);
  // OSRM se corta en el segundo: lo del primero queda guardado y la siguiente vez se sigue por el segundo
  S.live.limits = null;
  r = await check(files, n => n === 1 ? road() : new Response('', {status: 500}));
  assert.ok(r.out.error);
  assert.equal(Object.keys(S.live.limits.legs).length, 1);
  let calls = 0;
  r = await check(files, () => { calls++; return road(); });
  assert.deepEqual([r.out, calls], [{n: 2}, 1]);
  // tramos comprobados en meses distintos: se dice la fecha más antigua; los que venían de Overpass, su día
  for (const [saved, want] of [[{data: '2026-11-05'}, '2026-11-05'], [{date: '2026-12-01'}, '2026-12-01'], [{date: '2026-12-20'}, '2026-12-14']]) {
    const {data: _, ...L} = S.live.limits;
    S.live.limits = {...L, ...saved, legs: Object.fromEntries(Object.entries(L.legs).slice(0, 1))};
    assert.deepEqual((await check(files, road)).out, {n: 2});
    assert.equal(S.live.limits.data, want);
  }
  // sin archivos de límites publicados, o si fallan: Overpass, tramo a tramo
  for (const [fs, more] of [[{'base/ES': files['base/ES']}, {}], [files, {fail: 'limites/ES.json.gz'}]]) {
    S.live.limits = null;
    r = await check(fs, road, {overpass: osm, ...more});
    assert.deepEqual(r.out, {n: 2});
    assert.equal(r.asked.filter(u => /interpreter/.test(u)).length, 2);
    assert.equal(S.live.limits.data, undefined);
    assert.equal(Object.values(S.live.limits.legs)[0][0].id, 8);
  }
  S.vehicle.type = type; S.live.limits = null;
  // no van con los países guardados enteros: sin conexión no se sabe por qué vías pasa la ruta
  assert.equal((await served(files, publishedCountries)).out.sizes.ES, 1000);
});
