// Pistas de esquí por estación: el archivo que hace tools/pistas.mjs, lo que lee la app (js/pistes.js) y su capa y su lista
// (js/pistesui.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {data, fail} from './fakeidb.mjs';
import {els, fresh, toasts, scenario} from './helpers.mjs';
import {build, kindOf, colorOf, stationIds, simplify, packLine, features} from '../tools/pistas.mjs';
import {PISTES_FORMAT, PISTES_INDEX, DEFAULT_KINDS, unpackLine, cleanStation, cleanIndex, nearStations, findStations, savedStations, saveStation, dropStation, loadStations} from '../js/pistes.js';
import {pistesBlock, fillPistes, drawPistes, skiKinds, showStation} from '../js/pistesui.js';
import {handler} from '../js/events.js';
import {S} from '../js/model.js';

Object.defineProperty(globalThis, 'navigator', {value: {onLine: true}, configurable: true, writable: true});
globalThis.location ??= {href: 'http://localhost/', hash: '#mapa'};
const area = (id, name, osm, more = {}) => ({properties: {id, name, status: 'operating', sources: [{type: 'openstreetmap', id: osm}], places: [{iso3166_1Alpha2: 'AD'}], ...more}});
const inArea = (...ids) => ids.map(id => ({properties: {id}}));
const run = (uses, coords, more = {}, type = 'LineString') => ({properties: {uses, name: null, ref: null, difficulty: null, difficultyConvention: 'europe', skiAreas: [], ...more}, geometry: {type, coordinates: coords}});
const A = [[1.65, 42.58], [1.66, 42.57]];

test('cada uso, dificultad y fuente de OpenSkiData pasa a lo de la app', () => {
  assert.deepEqual([['downhill'], ['nordic', 'downhill'], ['hike'], ['skitour'], ['snow_park'], ['sled'], undefined].map(kindOf), ['alpine', 'alpine', 'tour', 'tour', 'alpine', undefined, undefined]);
  // el mismo color no es la misma dificultad en todas partes
  assert.deepEqual(['europe', 'japan', 'north_america'].map(z => ['easy', 'intermediate', 'advanced', 'freeride'].map(d => colorOf(z, d)).join('')), ['brko', 'grko', 'gbko']);
  assert.equal(colorOf('europe', null), '');
  assert.deepEqual(stationIds([{type: 'skimap.org', id: '991'}, {type: 'openstreetmap', id: 'relation/3445954'}]), ['r3445954', 's991']);
  assert.deepEqual(stationIds([{type: 'openstreetmap', id: '../x'}, {type: 'skimap.org', id: '9/1'}]), []);
});

test('dos zonas con la misma ficha de Skimap.org son una estación, con el nombre de la que tiene más remontes', async () => {
  const sources = osm => [{type: 'openstreetmap', id: osm}, {type: 'skimap.org', id: '1808'}], L = {type: 'LineString', coordinates: A};
  const lift = (...ids) => ({properties: {name: 'T', liftType: 'gondola', skiAreas: inArea(...ids)}, geometry: L});
  const [s, ...more] = await build([area('c', 'Canaro', '', {sources: sources('relation/5')}), area('g', 'GrandValira', '', {sources: sources('relation/3')})],
    [run(['downhill'], A, {name: 'Una', skiAreas: inArea('c')}), run(['downhill'], A, {name: 'Dos', skiAreas: inArea('c', 'g')})], [lift('g'), lift('g'), lift('c')]);
  assert.deepEqual([s.id, s.name, s.also, s.items.length, more.length], ['r3', 'GrandValira', ['Canaro'], 5, 0], 'cada pista, una vez');
  const {list} = cleanIndex({fmt: PISTES_FORMAT, date: '2027-01-01', list: [[s.id, s.name, 'AD', 42.5, 1.6, 9, 'al', 'Canaro']]});
  assert.equal(findStations(list, 'canaro')[0].name, 'GrandValira', 'se encuentra también por el otro nombre');
});

test('las líneas se simplifican sin moverse y vuelven igual', () => {
  const line = [[1.65, 42.58], [1.655, 42.575], [1.66, 42.57], [1.7, 42.57]];
  assert.deepEqual(simplify(line), [line[0], line[2], line[3]], 'el punto que ya estaba en la recta sobra');
  assert.deepEqual(unpackLine(packLine(line)), [[42.58, 1.65], [42.57, 1.66], [42.57, 1.7]]);
  for (const bad of [null, [], [1, 2], [1, 2, 3], [1, 2, 3, 'x'], [1, 2, 3, 1e9], [1.5, 2, 3, 4]]) assert.equal(unpackLine(bad), null);
});

test('reparte pistas y remontes por estación; la travesía suelta, a la que tiene al lado', async () => {
  const st = await build([area('a', 'Grandvalira', 'relation/1'), area('b', 'Lejos', 'way/2'), area('c', 'Cerrada', 'way/3', {status: 'abandoned'})], [
    run(['downhill'], A, {name: 'Esparver', difficulty: 'intermediate', skiAreas: inArea('a')}),
    run(['downhill'], [[...A, [1.67, 42.58], A[0]]], {skiAreas: inArea('a')}, 'Polygon'),
    run(['skitour'], [[1.66, 42.585], [1.7, 42.6]], {name: 'Al pico'}),
    run(['skitour'], [[3, 43], [3.1, 43.1]], {name: 'De nadie'}),
    run(['downhill'], [[1.655, 42.58], [1.66, 42.58]], {name: 'Fuera de estación'}),
    run(['downhill'], A, {status: 'abandoned', skiAreas: inArea('a')}),
    run(['sled'], A, {skiAreas: inArea('a')}),
    run(['downhill'], A, {skiAreas: inArea('c')}),
    run(['nordic'], [[9, 46], [9.1, 46]], {skiAreas: inArea('b')})
  ], [
    {properties: {name: 'TC Tarter', liftType: 'gondola', status: 'operating', skiAreas: inArea('a')}, geometry: {type: 'LineString', coordinates: A}},
    {properties: {name: 'Vieja', liftType: 'chair_lift', status: 'abandoned', skiAreas: inArea('a')}, geometry: {type: 'LineString', coordinates: A}}
  ]);
  assert.deepEqual(st.map(s => s.id), ['r1', 'w2'], 'sin las cerradas');
  const got = cleanStation({fmt: PISTES_FORMAT, date: '2027-01-01', ...st[0]});
  assert.deepEqual(got.items.map(i => [i.kind, i.name, i.color ?? i.lift, !!i.area]), [['alpine', 'Esparver', 'r', false], ['alpine', '', '', true], ['lift', 'TC Tarter', 'gondola', false], ['tour', 'Al pico', '', false]]);
});

test('lee un GeoJSON de uno en uno y avisa si ya no viene así', async () => {
  const dir = mkdtempSync(tmpdir() + '/pistas-'), all = async f => { const o = []; for await (const x of features(f)) o.push(x); return o; };
  writeFileSync(dir + '/a', '{"type": "FeatureCollection", "features":[\n{"a":1}\n,\n{"b":2}\n]}\n');
  assert.deepEqual(await all(dir + '/a'), [{a: 1}, {b: 2}]);
  writeFileSync(dir + '/b', '{"type": "FeatureCollection", "features":[\n\n]}\n');
  await assert.rejects(all(dir + '/b'), /formato/);
});

test('de un archivo solo entra lo que la app entiende', () => {
  const ok = {fmt: PISTES_FORMAT, id: 'r1', name: 'X', date: '2027-01-01', items: [['alpine', 7, 'constructor', packLine(A)], ['otro', '', '', packLine(A)], ['lift', 'T', '<b>', packLine(A)], null, ['alpine', 'sin línea', 'r', 'x']]};
  assert.deepEqual(cleanStation(ok).items.map(i => [i.kind, i.name, i.color ?? i.lift]), [['alpine', '', ''], ['lift', 'T', '']]);
  for (const bad of [null, {...ok, fmt: 9}, {...ok, id: '../r1'}, {...ok, date: 'hoy'}, {...ok, items: {}}]) assert.throws(() => cleanStation(bad));
  const I = cleanIndex({fmt: PISTES_FORMAT, date: '2027-01-01', list: [['r1', 'Grandvalira', 'AD', 42.56, 1.67, 30000, 'aln'], ['x"1', 'Mala', 'AD', 1, 1, 1, 'a'], ['r2', 'Sin sitio', 'AD', null, 1, 1, 'a'], null]});
  assert.deepEqual(I.list, [{id: 'r1', name: 'Grandvalira', c: 'AD', lat: 42.56, lon: 1.67, bytes: 30000, kinds: ['alpine', 'lift', 'nordic'], also: ''}]);
});

const LIST = [['r1', 'Grandvalira', 'AD', 42.56, 1.67, 30000, 'al'], ['r2', 'Pal Arinsal', 'AD', 42.56, 1.49, 20000, 'al'], ['s3', 'Ruta Vall', 'AT', 47, 11, 900, 't'], ['r4', 'Baqueira Béret', 'ES', 42.73, 0.97, 40000, 'aln']];
/** Imita Hugging Face: la lista y una estación por id. */
async function served(fn, {date = '2027-01-01', broken = ''} = {}) {
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async url => {
    const id = String(url).split('/').pop().replace('.json.gz', ''); asked.push(id);
    if (broken === id) return new Response('', {status: 404});
    const row = LIST.find(r => r[0] === id);
    return new Response(gzipSync(JSON.stringify(url === PISTES_INDEX ? {fmt: PISTES_FORMAT, date, list: LIST}
      : {fmt: PISTES_FORMAT, date, id, name: row[1], items: [[row[6] === 't' ? 'tour' : 'alpine', 'Uno <b>', 'r', packLine(A)], ['lift', 'Dos', 'gondola', packLine(A)]]})));
  };
  try { await fn(asked); } finally { globalThis.fetch = real; }
}
const list = cleanIndex({fmt: PISTES_FORMAT, date: '2027-01-01', list: LIST}).list;

test('estaciones cerca de las paradas y por nombre', () => {
  assert.deepEqual(nearStations(list, [{lat: 42.58, lon: 1.65}, {lat: 40.4, lon: -3.7}]).map(s => s.id), ['r1', 'r2'], 'la más cercana primero');
  assert.deepEqual(findStations(list, 'beret').map(s => s.id), ['r4'], 'sin tildes');
  assert.deepEqual(findStations(list, 'zzz'), []);
});

test('guarda, dibuja y quita una estación; si falla la descarga, se queda la que había', async () => {
  fresh(); data.clear();
  await served(async () => {
    await saveStation(list[0]); await saveStation(list[2]);
    assert.deepEqual(Object.keys(await savedStations()), ['r1', 's3']);
    assert.equal((await savedStations()).r1.date, '2027-01-01');
  });
  await served(async () => { await assert.rejects(saveStation(list[0])); }, {broken: 'r1'});
  const all = await loadStations();
  assert.deepEqual(all.map(s => [s.name, s.items.length]), [['Grandvalira', 2], ['Ruta Vall', 2]]);
  const drawn = [], L = Object.fromEntries(['polyline', 'polygon'].map(k => [k, (line, st) => ({bindPopup: p => ({line, st, p})})]));
  drawPistes(L, {addLayer: x => drawn.push(x)}, all);
  assert.equal(drawn.length, 3, 'la travesía no sale de serie');
  assert.match(drawn[0].p, /Uno &lt;b&gt;.*roja.*Grandvalira/s);
  assert.equal(drawn.filter(x => x.st.attribution).length, 1);
  data.set('pistas:r1', new ArrayBuffer(3));
  assert.deepEqual((await loadStations()).map(s => s.id), ['s3'], 'una rota no quita las demás');
  await dropStation('r1');
  assert.deepEqual([Object.keys(await savedStations()), data.has('pistas:r1')], [['s3'], false]);
  fail.read = 2; // store.js reintenta una vez
  await assert.rejects(served(() => saveStation(list[1])), 'si no se puede leer la lista guardada, no se pisa');
  fail.read = 0;
  assert.deepEqual(Object.keys(await savedStations()), ['s3']);
});

test('la lista del Mapa: las cercanas, el buscador, guardar, actualizar y elegir lo que se ve', async () => {
  fresh(); data.clear();
  scenario([['MAD', 'ELT']]);
  const box = els.set('#skilist', {innerHTML: ''}).get('#skilist');
  assert.match(String(pistesBlock()), /data-k="tour" aria-pressed="false"/);
  await served(async asked => {
    await fillPistes();
    assert.match(box.innerHTML, /Grandvalira.*Pal Arinsal/s); assert.doesNotMatch(box.innerHTML, /Baqueira/);
    assert.match(box.innerHTML, /30 KB/);
    await handler('input', 'skiFind')({value: 'ruta'});
    assert.match(box.innerHTML, /Ruta Vall/); assert.doesNotMatch(box.innerHTML, /Grandvalira/);
    // estaba apagada la capa y la estación solo tiene travesía: se encienden las dos
    Object.assign(S.settings, {mapLayers: ['route'], mapLayersAll: ['route', 'ski']});
    await handler('click', 'skiGet')({dataset: {k: 's3'}});
    assert.deepEqual([S.settings.mapLayers, skiKinds()], [['route', 'ski'], ['alpine', 'lift', 'nordic', 'tour']]);
    assert.match(toasts.at(-1), /Ruta Vall/);
    await handler('input', 'skiFind')({value: ''});
    assert.match(box.innerHTML, /Ruta Vall.*✓ Guardada.*Grandvalira/s);
    assert.equal(asked.filter(x => x === 'index').length, 1, 'la lista se pide una vez');
    await handler('click', 'skiKind')({dataset: {k: 'alpine'}});
    assert.deepEqual(skiKinds(), ['lift', 'nordic', 'tour']);
  });
  assert.equal(showStation(['lift']), false, 'ya se ve');
  S.settings.mapLayers = [];
  assert.equal(showStation(['lift']), true);
  assert.deepEqual(S.settings.mapLayers, ['ski']);
  S.settings.skiKinds = undefined;
  assert.deepEqual(skiKinds(), DEFAULT_KINDS);
});
