import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {compute} from '../js/calc.js';
import {routeZoneTest} from '../js/routezones.js';

const CANARY = {bbox: [-18.2, 27.6, -13.3, 29.5]}, SOUTH = {bbox: [-7.6, 36, -1.6, 38.8]}, STRAIT = {bbox: [-5.6, 35.93, -5.5, 35.97]};
const zones = legs => { fresh(); return routeZoneTest(compute(scenario(legs))); };

test('zonas de mapa de la ruta: solo las que pisa, no las de todo el país', () => {
  const on = zones([['ALG', 'TNM', 'ferry'], ['TNM', 'FEZ', 'autopista']]);
  assert.equal(on(SOUTH), true, 'Andalucía, por el puerto');
  assert.equal(on({bbox: [-9.9, 31, -1, 36]}), true, 'norte de Marruecos');
  assert.equal(on(CANARY), false, 'Canarias, no');
  assert.equal(zones([['ALG', 'TNM', 'ferry']])(STRAIT), false, 'el mar que cruza el ferri, tampoco');
  assert.equal(on({}), true, 'una zona sin límites publicados se ofrece siempre');
  assert.equal(zones([])(SOUTH), false, 'sin tramos, ninguna');
});
