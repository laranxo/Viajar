// Mapa propio (js/basemap.js): qué zonas se ponen en el mapa según lo que se ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import {inView, quietTiles, tileIn} from '../js/basemap.js';

const ES = [-9.4, 36, 3.4, 43.8];
const view = (w, s, e, n) => ({w, s, e, n});

test('una zona se pone en el mapa solo si toca lo que se ve', () => {
  assert.ok(inView(ES, view(-4, 40, -3, 41)), 'dentro');
  assert.ok(inView(ES, view(-20, 30, 20, 50)), 'lo que se ve la contiene');
  assert.ok(inView(ES, view(3, 43, 10, 48)), 'por una esquina');
  assert.ok(!inView(ES, view(10, 40, 12, 41)), 'al este');
  assert.ok(!inView(ES, view(-30, 40, -20, 41)), 'al oeste');
  assert.ok(!inView(ES, view(-4, 50, -3, 51)), 'al norte');
  assert.ok(!inView(ES, view(-4, 10, -3, 20)), 'al sur');
});

test('también en las copias del mundo a los lados, y con el mundo entero a la vista', () => {
  assert.ok(inView(ES, view(354, 38, 358, 42)));
  assert.ok(inView(ES, view(-366, 38, -362, 42)));
  assert.ok(!inView(ES, view(174, 38, 178, 42)));
  assert.ok(inView([170, -20, 179, -15], view(-185, -30, -175, 0)), 'al pasar de −180°');
  assert.ok(inView(ES, view(-400, -85, 400, 85)));
});

test('relieve que no llega: la tesela queda sin pintar, sin error sin capturar; la que llega pasa igual', async () => {
  const told = [], bad = quietTiles({getHeader: () => Promise.reject(new TypeError('Load failed')), getZxy: () => Promise.reject(new TypeError('Load failed'))}, e => told.push(e.message));
  assert.deepEqual(await bad.getHeader(), {});
  await assert.rejects(bad.getZxy(1, 2, 3), {name: 'AbortError', message: 'Load failed'}); // el único que calla pmtiles
  assert.deepEqual(told, [], 'la falta de red no se apunta');
  const gone = quietTiles({getHeader: () => Promise.reject(new Error('HTTP 404')), getZxy: () => Promise.reject(new Error('HTTP 404'))}, e => told.push(e.message));
  await gone.getHeader(); await assert.rejects(gone.getZxy(1, 2, 3), {name: 'AbortError'});
  assert.deepEqual(told, ['HTTP 404'], 'un archivo que falta se apunta, una vez');
  const asked = [], good = quietTiles({getHeader: async () => ({tileType: 2}), getZxy: async (...a) => { asked.push(a); return {data: 'x'}; }});
  assert.deepEqual([await good.getHeader(), await good.getZxy(6, 1, 2, 'señal')], [{tileType: 2}, {data: 'x'}]);
  assert.deepEqual(asked, [[6, 1, 2, 'señal']]);
});

test('una tesela de datos que no llegó: en qué teselas del mapa se ve (el mapa detallado pinta cada una en varias)', () => {
  assert.ok(tileIn('6/31/25', {z: 6, x: 31, y: 25})); assert.ok(!tileIn('6/31/25', {z: 6, x: 31, y: 26}));
  assert.ok(tileIn('6/31/25', {z: 7, x: 63, y: 50})); assert.ok(tileIn('6/31/25', {z: 9, x: 255, y: 207}));
  assert.ok(!tileIn('6/31/25', {z: 7, x: 64, y: 50})); assert.ok(tileIn('6/31/25', {z: 5, x: 15, y: 12}));
});
