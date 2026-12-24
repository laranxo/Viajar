// Archivos de sitios por país y categoría (tools/sitios.mjs, workflow Sitios). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {filters, parseOpl, centers, countryFinder, groupsOf, rawGroupsOf, rawItem, isLimit, limitItem, neededNodes, RAW, packCells, splitItems, writeFiles, missing} from '../tools/sitios.mjs';
import {FILE_TAGS, LIMITS} from '../js/limits.js';
import {SITE_CATS, OPT_CATS, SITES_FORMAT, downloadCats, parseOsmSites} from '../js/sites.js';

test('los filtros de osmium cubren las etiquetas de todas las categorías que se descargan', () => {
  const F = filters();
  for (const c of downloadCats(OPT_CATS)) for (const [k, v] of SITE_CATS[c].tags) {
    assert.ok(F.some(f => f.startsWith(`nwr/${k}=`) && f.split('=')[1].split(',').includes(v)), `${k}=${v}`);
  }
  assert.equal(new Set(F.map(f => f.split('=')[0])).size, F.length, 'una clave, un filtro');
});

test('lee OPL: etiquetas con caracteres escapados, fecha, posición, nodos y miembros', () => {
  const n = parseOpl('n5 v1 dV c1 t2024-03-13T13:26:15Z i1 uA%20%B Tname=Caf%e9%%20%%2c%%20%x%3d%y,tourism=camp_site x-0.85 y9.38');
  assert.deepEqual(n, {type: 'node', id: 5, tags: {name: 'Café , x=y', tourism: 'camp_site'}, timestamp: '2024-03-13T13:26:15Z', lon: -0.85, lat: 9.38});
  assert.deepEqual(parseOpl('w7 v1 T Nn1x1.5y2,n2,n3xy').nodes, [{id: 1, lon: 1.5, lat: 2}, {id: 2}, {id: 3}]);
  assert.deepEqual(parseOpl('r9 v1 Ttype=site Mw7@outer,n5@').members, ['w7', 'n5']);
});

test('una vía o una relación queda en el centro de su rectángulo, como en Overpass', () => {
  const c = centers();
  c(parseOpl('n5 v1 Ttourism=camp_site x10 y40'));
  assert.deepEqual(c(parseOpl('w7 v1 Ta=b Nn1x1y2,n2x3y6,n3xy')).center, {lon: 2, lat: 4});
  assert.deepEqual(c(parseOpl('r9 v1 Ta=b Mw7@outer,n5@,w8@inner')).center, {lon: 5.5, lat: 21});
  assert.equal(c(parseOpl('w8 v1 Ta=b Nn4')).center, undefined, 'sin ningún nodo no hay posición');
});

const square = (code, a3, w, s, e, n, hole) => ({properties: {ISO_A2_EH: code, ADM0_A3: a3}, geometry: {type: 'Polygon',
  coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]], ...(hole ? [hole] : [])]}});
test('cada punto va a su país; en la costa, al más cercano, y en alta mar, a ninguno', () => {
  const at = countryFinder({features: [square('IT', 'ITA', 0, 0, 4, 4, [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]), square('SM', 'SMR', 1, 1, 2, 2),
    square('-99', 'CYN', 10, 0, 11, 1), square('-99', 'KAS', 20, 0, 21, 1)]});
  assert.equal(at(3, 3), 'IT');
  assert.equal(at(1.5, 1.5), 'SM', 'un país dentro de otro');
  assert.equal(at(3.1, 1.5), 'IT');
  assert.equal(at(4.15, 2), 'IT', 'un puerto fuera de la costa simplificada');
  assert.equal(at(10.5, 0.5), 'CY', 'el norte de Chipre cuenta como Chipre');
  assert.equal(at(20.5, 0.5), 'ZZ');
  assert.equal(at(-30, -30), 'ZZ');
});

test('cada sitio va al archivo de las de siempre y al de cada opcional que cumple', () => {
  assert.deepEqual(groupsOf({tourism: 'camp_site'}), ['base']);
  assert.deepEqual(groupsOf({amenity: 'fuel', 'fuel:lpg': 'yes', 'fuel:adblue': 'yes'}), ['glp', 'adblue']);
  assert.deepEqual(groupsOf({amenity: 'drinking_water', tourism: 'wilderness_hut'}), ['base', 'refugio']);
  assert.deepEqual(groupsOf({amenity: 'fuel'}), []);
});

test('gasolineras y talleres: con las etiquetas que lee la app, como los da Overpass', () => {
  assert.deepEqual(rawGroupsOf({amenity: 'fuel', 'fuel:lpg': 'yes'}), ['gasolineras']);
  assert.deepEqual(rawGroupsOf({shop: 'car_repair', 'service:bicycle:repair': 'yes'}), ['motor', 'bici']);
  assert.deepEqual(rawGroupsOf({shop: 'bakery'}), []);
  const e = {type: 'way', id: 3, center: {lat: 40.1234567, lon: -3}, timestamp: 'x', tags: {shop: 'truck', name: 'IVECO', wikidata: 'Q1', brand: ''}};
  assert.deepEqual(rawItem(e), {type: 'way', id: 3, lat: 40.12346, lon: -3, tags: {shop: 'truck', name: 'IVECO'}});
  assert.equal(rawItem({type: 'way', id: 3, tags: {}}), null);
  for (const o of Object.values(RAW)) for (const [k, vs] of Object.entries(o)) for (const v of vs) assert.ok(filters().some(f => f.startsWith(`nwr/${k}=`) && f.includes(v)));
});

test('casillas: las de las dos puntas de una vía con límites', () => {
  assert.deepEqual(packCells([{lat: 34.9, lon: -5.1, e: [35.1, -4.9]}, {lat: 34.2, lon: -5.5}]), {34: [-6, -5], 35: [-6, -5]}, 'todo el rectángulo entre las dos');
});

test('límites: vías de coche con alguna restricción y vados, con sus nodos y las dos puntas', () => {
  const way = (tags, nodes = 'n10x1y2,n15x1.5y2,n12x2y3') => parseOpl(`w7 v1 T${Object.entries(tags).map(([k, v]) => `${k}=${v}`)} N${nodes}`);
  const yes = [{highway: 'primary', maxheight: '3.5'}, {highway: 'track', access: 'no'}, {highway: 'residential', motor_vehicle: 'private'}, {highway: 'service', maxweight: '3.5'}, {highway: 'track', ford: 'yes'}, {highway: 'trunk_link', hgv: 'no'}, {highway: 'track', '4wd_only': 'yes'}, {route: 'ferry', maxweight: '3.5'}];
  const no = [{highway: 'service', access: 'private'}, {highway: 'path', access: 'no'}, {highway: 'cycleway', maxwidth: '2'}, {amenity: 'parking', maxheight: '2'}, {highway: 'primary', access: 'yes'}, {highway: 'primary', access: 'no', motor_vehicle: 'yes'}, {highway: 'primary'}];
  for (const x of yes) assert.ok(isLimit(way(x)), JSON.stringify(x));
  for (const x of no) assert.ok(!isLimit(way(x)), JSON.stringify(x));
  // todo lo que entra lo deja pasar algún filtro de osmium
  for (const x of yes) assert.ok(Object.entries(FILE_TAGS).some(([k, vs]) => x[k] && (!vs.length || vs.includes(x[k]))), JSON.stringify(x));
  assert.ok(filters().includes('nw/ford') && filters().includes('w/maxheight') && filters().includes('w/hgv=no,destination'));
  assert.deepEqual(limitItem(way({highway: 'primary', maxheight: '3.5', name: 'Puente', lanes: '2'})), {id: 7, lat: 2, lon: 1, t: {maxheight: '3.5', name: 'Puente'}, n: [10, 5, -3], e: [3, 2]});
  assert.equal(limitItem(way({highway: 'primary', maxheight: '3.5'}, 'n10xy,n12x2y3')), null, 'sin posición');
  const ford = parseOpl('n5 v1 Tford=yes,depth=0.4 x1 y2');
  assert.ok(isLimit(ford) && !isLimit(parseOpl('n5 v1 Tford=no x1 y2')));
  assert.deepEqual(limitItem(ford), {id: 5, lat: 2, lon: 1, t: {ford: 'yes', depth: '0.4'}});
  // posiciones que hay que buscar: dos por límite, ninguna de lo que no sirve y todas las de un sitio
  assert.deepEqual(neededNodes(way({highway: 'primary', maxheight: '3.5'})), ['n10', 'n12']);
  assert.deepEqual(neededNodes(way({highway: 'primary', maxheight: '3.5'}), true), ['n10', 'n15', 'n12'], 'parte de un camping: hace falta su centro');
  assert.deepEqual(neededNodes(way({barrier: 'fence', access: 'private'}), true), ['n10', 'n15', 'n12']);
  assert.deepEqual(neededNodes(way({amenity: 'parking', access: 'private'})), []);
  assert.deepEqual(neededNodes(way({tourism: 'camp_site', access: 'private'})), ['n10', 'n15', 'n12']);
  assert.deepEqual(neededNodes(way({}), true), ['n10', 'n15', 'n12'], 'parte de una relación');
  assert.deepEqual(neededNodes(parseOpl('r9 v1 Ttourism=camp_site Mw7@outer,n5@')), ['n5']);
  assert.ok(missing({files: {}}, []).includes(LIMITS));
});

test('casillas de 1° por filas y países grandes partidos sin partir una casilla', () => {
  const s = (lat, lon) => ({lat, lon});
  assert.deepEqual(packCells([s(40.5, -3.2), s(40.1, -4), s(40.9, 1.5), s(-0.5, 0)]), {40: [-4, -4 + 0, 1, 1], '-1': [0, 0]});
  const many = [...Array(5)].map(() => s(40.5, 3.5)).concat([...Array(4)].map(() => s(40.5, 1.5)), [s(41.5, 1.5)]);
  const parts = splitItems(many, 6);
  assert.deepEqual(parts.map(p => p.length), [5, 5]);
  assert.ok(parts[0].every(x => x.lon === 1.5), 'de oeste a este');
  assert.deepEqual(splitItems(many, 2).map(p => p.length), [4, 1, 5], 'una casilla llena no se parte');
});

test('escribe los archivos y un índice que dice dónde está cada sitio', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sitios-')), read = f => JSON.parse(gunzipSync(readFileSync(join(dir, `v${SITES_FORMAT}`, f))));
  try {
    const items = parseOsmSites({elements: [{type: 'node', id: 1, lat: 42.5, lon: 1.5, tags: {tourism: 'camp_site', name: 'Río'}}]});
    writeFiles({base: {AD: items.map(x => JSON.stringify(x))}, hotel: {}}, dir, '2026-12-14');
    const I = read('index.json.gz');
    assert.equal(I.date, '2026-12-14');
    assert.match(I.source, /ODbL/);
    assert.deepEqual(I.files.hotel, []);
    const {b, ...f} = I.files.base[0];
    assert.deepEqual(f, {f: 'AD', c: 'AD', n: 1, cells: {42: [1, 1]}});
    assert.equal(b, readFileSync(join(dir, `v${SITES_FORMAT}/base/AD.json.gz`)).length);
    assert.deepEqual(read('base/AD.json.gz').items, items);
    assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /license: odbl[\s\S]*2026-12-14[\s\S]*colaboradores de OpenStreetMap/);
    assert.ok(missing(I, ['AD', 'ES']).includes('ES') && missing(I, ['AD']).includes('base'), 'una copia a medias no se publica');
  } finally { rmSync(dir, {recursive: true}); }
});

test('la lectura del planeta conserva los nodos de las relaciones y no da por buena una lectura cortada', () => {
  const sh = readFileSync(new URL('../tools/sitios.sh', import.meta.url), 'utf8');
  assert.match(sh, /--keep-member-nodes/);
  assert.match(sh, /set -euo pipefail[\s\S]*! -s "\$tmp\/errores"/);
});

test('el workflow no publica en un PR y comprueba antes de publicar', () => {
  const yml = readFileSync(new URL('../.github/workflows/sitios.yml', import.meta.url), 'utf8');
  assert.ok(yml.indexOf('sitios.mjs comprobar') < yml.indexOf('HfApi()'));
  assert.match(yml, /if: \$\{\{ github\.event_name == 'schedule' \|\| \(github\.event_name == 'workflow_dispatch' && inputs\.publicar\) \}\}/);
});
