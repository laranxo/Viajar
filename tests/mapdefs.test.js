// Fondos del Mapa: «Satélite» solo sale con una clave de Esri en vigor. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES, satBase} from '../js/mapdefs.js';

test('satélite: sale con clave en vigor (hasta el último día) y no sin clave o caducada', () => {
  const [url, credits] = satBase('a+b', '2027-12-01', '2027-12-01').sat;
  assert.match(url, /^https:\/\/ibasemaps-api\.arcgis\.com\/.*World_Imagery.*\/\{z\}\/\{y\}\/\{x\}\?token=a%2Bb$/, 'servicio con clave, en orden z/y/x');
  assert.match(credits, /Powered by <a href="https:\/\/www\.esri\.com">Esri<\/a>/, 'los créditos que pide Esri');
  assert.deepEqual(satBase('a', '2027-12-01', '2027-12-02'), {}, 'caducada');
  assert.deepEqual(satBase('', '', '2026-12-23'), {}, 'sin clave');
});

test('ningún fondo usa el servicio de Esri sin clave', () => {
  assert.ok(BASES.osm && BASES.topo);
  assert.ok(!Object.values(BASES).some(([url]) => /server\.arcgisonline\.com/.test(url)));
});
