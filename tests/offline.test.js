// Mapa ligero sin conexión (js/offline.js, data/offline/): cada país de la base tiene su paquete, con carreteras y licencia
// si no es de Natural Earth. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {routeZones} from '../js/offline.js';

const read = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const index = read('data/offline/index.json'), db = read('data/db.json');

test('ningún país de la base se queda sin mapa ligero (Andorra incluida)', () => {
  const zones = index.map(z => z.zone);
  assert.deepEqual(Object.keys(db.countries).filter(c => !zones.includes(c)), []);
  assert.equal(new Set(zones).size, zones.length, 'sin zonas repetidas');
});

test('cada zona del índice tiene su paquete con carreteras y poblaciones, y la atribución si es de OpenStreetMap', () => {
  for (const z of index) {
    assert.ok(existsSync(new URL('../' + z.file, import.meta.url)), z.file);
    const p = read(z.file);
    assert.equal(p.zone, z.zone);
    assert.ok(p.roads.length > 0 && z.roads === p.roads.length, `${z.zone}: carreteras`);
    assert.equal(z.towns, p.towns.length, `${z.zone}: poblaciones`);
    assert.ok(p.roads.every(([cls, pts]) => [1, 2, 3].includes(cls) && pts.length >= 2), `${z.zone}: clase y trazado`);
    if (/OpenStreetMap/.test(p.source)) assert.match(z.license || '', /ODbL/, `${z.zone}: licencia ODbL en el índice`);
  }
});

test('routeZones: zonas de la ruta por país, con otra forma de saber el país', () => {
  assert.deepEqual(routeZones([{zone: 'AD'}, {zone: 'ES'}], ['AD']).map(z => z.zone), ['AD']);
  assert.deepEqual(routeZones([['MA-N', {country: 'MA'}]], ['MA'], ([c, m]) => m.country).length, 1);
});
