// ⛶ Ampliar a pantalla completa (js/maxi.js): qué tablas lo llevan. El resto (botón, Esc, pantallas) lo prueba la e2e.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worthMax, MIN_ROWS} from '../js/maxi.js';

test('una tabla lleva ⛶ desde MIN_ROWS filas; las cortas ya se ven enteras', () => {
  assert.equal(MIN_ROWS, 5);
  assert.equal(worthMax(0), false);
  assert.equal(worthMax(MIN_ROWS - 1), false);
  assert.equal(worthMax(MIN_ROWS), true);
  assert.equal(worthMax(40), true);
});
