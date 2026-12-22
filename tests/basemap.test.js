// Mapa propio (js/basemap.js): qué zonas se ponen en el mapa según lo que se ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import {inView} from '../js/basemap.js';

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
