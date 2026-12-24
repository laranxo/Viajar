// Sitios de los archivos por país en vez de Overpass (js/sitefiles.js y js/osmnet.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import './helpers.mjs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {pickFiles, cleanSites, sitesFromFiles, inBoxes, SITES_URL, SITES_INDEX} from '../js/sitefiles.js';
import {updateOsmSites, sitesProgress} from '../js/osmnet.js';
import {routeBoxes, SITES_FORMAT, SITE_CATS} from '../js/sites.js';
import {legLine} from '../js/geo.js';
import {packCells} from '../tools/sitios.mjs';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

const site = (n, lat, lon, more = {}) => ({id: `OSM_node_${n}`, cat: 'pernocta', svc: [], lat, lon, kind: 'camp_site', ...more});
const entry = (f, items, b = 1000) => ({f, c: f.slice(0, 2), n: items.length, b, cells: packCells(items)});
/** Imita Hugging Face y Overpass: files {ruta: items}; devuelve las direcciones pedidas. */
async function served(files, fn, {gz = true, index = {}, overpass = null, fail = '', bytes = 1000, day = ''} = {}) {
  const real = globalThis.fetch, asked = [], I = {date: '2026-12-14', fmt: SITES_FORMAT, files: {}, ...index};
  for (const [p, items] of Object.entries(files)) (I.files[p.split('/')[0]] ||= []).push(entry(p.split('/')[1], items, bytes));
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
  const index = {files: {base: [entry('ES', [site(1, 40.5, -3.5)]), entry('FR', [site(2, 45.5, 2.5)]), entry('US-2', [site(3, 40.2, -100)]), {f: '../mal', cells: {40: [-4, -4]}}],
    hotel: [entry('ES', [site(4, 40.5, -3.5)])], comida: [entry('ES', [site(5, 40.5, -3.5)])]}};
  const paths = (b, cats) => pickFiles(index, b, cats).map(f => f.path);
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
