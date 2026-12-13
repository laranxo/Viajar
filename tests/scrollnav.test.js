import test from 'node:test';
import assert from 'node:assert/strict';
import {arrows} from '../js/scrollnav.js';

test('flechas ↑ ↓: solo en pantallas largas y hacia el lado donde queda pantalla', () => {
  assert.deepEqual(arrows(0, 800, 1500), {long: false, up: false, down: false}, 'pantalla corta: ninguna');
  assert.deepEqual(arrows(0, 800, 5000), {long: true, up: false, down: true}, 'arriba del todo: solo ↓');
  assert.deepEqual(arrows(2000, 800, 5000), {long: true, up: true, down: true}, 'en medio: las dos');
  assert.deepEqual(arrows(4200, 800, 5000), {long: true, up: true, down: false}, 'abajo del todo: solo ↑');
  assert.equal(arrows(400, 800, 5000).up, false, 'media pantalla bajada aún no saca ↑');
});
