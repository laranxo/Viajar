// Buscar sin conexión en lo guardado (js/findlocal.js).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findSaved, findScore, findWords, FIND_MAX} from '../js/findlocal.js';

const CATS = {agua: {icon: '🚰', label: 'Agua'}, taller: {icon: '🔧', label: 'Taller'}};
const src = {
  places: [{name: 'Ávila', country: 'ES', lat: 40.65, lon: -4.7}, {name: 'Tirana', country: 'AL', lat: 41.33, lon: 19.82}],
  favs: [{s: {id: 'OSM_node_1', cat: 'agua', name: 'Fuente del Moro', lat: 40.1, lon: -4.1}, note: 'agua buena, llenar aquí'}],
  sites: [[{id: 'OSM_node_1', cat: 'agua', name: 'Fuente del Moro', lat: 40.1, lon: -4.1}, {id: 'OSM_node_2', cat: 'agua', lat: 40.2, lon: -4.2},
    {id: 'OSM_node_3', cat: 'taller', name: 'Talleres Pepe', lat: 40.3, lon: -4.3}, {id: 'OSM_node_4', cat: 'taller', name: 'Sin sitio'}]],
  layers: [{name: 'Pista del Atlas', pts: [{lat: 31.1, lon: -7.9, name: 'Vado del Tizi'}], rb: {rows: [{lat: 31.2, lon: -7.8, icon: '⚠️', text: 'Pozo seco', note: 'mirar el agua'}]}}]
};
const opts = {cat: k => CATS[k] || {}, cname: c => ({ES: 'España', AL: 'Albania'})[c] || c};

test('palabras sin tildes ni mayúsculas; todas tienen que estar y pesa más el nombre', () => {
  assert.deepEqual(findWords(' Fuente  Dé, '), ['fuente', 'de']);
  assert.equal(findScore(['avila'], 'Ávila'), 5);
  assert.equal(findScore(['moro', 'x'], 'Fuente del Moro'), 0);
  assert.ok(findScore(['agua'], 'Fuente', 'Agua') > 0 && findScore(['agua'], 'Fuente', 'Agua') < findScore(['fuente'], 'Fuente'));
  assert.equal(findSaved('  ', src, opts).length, 0);
});

test('busca en lugares, mis sitios (también por la nota), sitios por categoría, puntos y viñetas', () => {
  const r = findSaved('avila', src, opts);
  assert.deepEqual(r[0], {name: 'Ávila, España', short: 'Ávila', lat: 40.65, lon: -4.7, country: 'ES', icon: '📍', kind: 'place'});
  assert.equal(findSaved('albania', src, opts)[0].short, 'Tirana', 'también por el país');
  const agua = findSaved('agua', src, opts);
  assert.deepEqual(agua.map(x => x.icon), ['🚰', '🚰', '📋'], 'mi sitio (una vez), la fuente sin nombre y la viñeta por su nota');
  assert.match(agua[0].name, /^★ Fuente del Moro · agua buena/);
  assert.equal(agua[1].short, 'Agua', 'sin nombre: el de su categoría');
  assert.equal(findSaved('taller', src, opts).length, 1, 'sin coordenadas no sale');
  assert.equal(findSaved('tizi', src, opts)[0].name, 'Vado del Tizi · Pista del Atlas');
  assert.equal(findSaved('pozo', src, opts)[0].name, '⚠️ Pozo seco · Pista del Atlas');
});

test('los que mejor encajan primero y como mucho FIND_MAX', () => {
  const many = {sites: [Array.from({length: 50}, (_, i) => ({id: 's' + i, cat: 'agua', name: i === 30 ? 'Agua' : 'Fuente ' + i, lat: 40, lon: -4}))]};
  const r = findSaved('agua', many, opts);
  assert.equal(r.length, FIND_MAX);
  assert.equal(r[0].short, 'Agua', 'el nombre exacto, el primero');
});
