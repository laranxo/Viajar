// Lógica de moto, bici y a pie: curvas (js/curves.js), firme, escala SAC y marcha (js/paths.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {radius, curveWeight, curviness, curviest} from '../js/curves.js';
import {surfaceOf, surfaceKm, sacGrade, walkHours} from '../js/paths.js';

const M = 111195;
/** Arco de circunferencia de radio r (m) y ángulo deg, con un punto cada paso grados, en [lon, lat] cerca del ecuador. */
const arc = (r, deg, step = 5) => Array.from({length: deg / step + 1}, (_, i) => { const a = i * step * Math.PI / 180; return [r * Math.sin(a) / M, r * (1 - Math.cos(a)) / M]; });
const straight = km => Array.from({length: 11}, (_, i) => [i * km / 10 * 1000 / M, 0]);

test('radio de tres puntos', () => {
  assert.ok(Math.abs(radius([0, 0], [50, 50], [100, 0]) - 50) < 1e-6);
  assert.equal(radius([0, 0], [1, 0], [2, 0]), Infinity, 'en línea');
});

test('peso por radio: recta 0, amplia 1, cerrada 2', () => {
  assert.equal(curveWeight(500), 0);
  assert.equal(curveWeight(150), 1);
  assert.equal(curveWeight(80), 1.3);
  assert.equal(curveWeight(50), 1.6);
  assert.equal(curveWeight(20), 2);
});

test('una recta no tiene curvas y una horquilla cerrada pesa el doble de su largo', () => {
  assert.equal(curviness(straight(2)).m, 0);
  const c = curviness(arc(25, 180));
  assert.ok(Math.abs(c.km - Math.PI * 25 / 1000) < 0.001, c.km);
  assert.ok(Math.abs(c.m - 2 * c.km * 1000) < 1, c.m);
  assert.deepEqual(curviness([]), {km: 0, m: 0, perKm: 0});
  assert.equal(curviness([[0, 0], [0, 0], [0.001, 0]]).m, 0, 'puntos repetidos no cuentan como curva');
});

test('elige la ruta más revirada', () => {
  assert.equal(curviest([straight(1), arc(150, 90), arc(25, 180)]), 2);
  assert.equal(curviest([]), -1);
});

test('firme por etiquetas de OSM', () => {
  assert.deepEqual(surfaceOf({highway: 'secondary', surface: 'asphalt'}), {cls: 'asfalto', guess: false});
  assert.deepEqual(surfaceOf({highway: 'unclassified', surface: 'gravel'}), {cls: 'tierra', guess: false});
  assert.deepEqual(surfaceOf({highway: 'track'}), {cls: 'tierra', guess: true});
  assert.deepEqual(surfaceOf({highway: 'track', tracktype: 'grade1'}), {cls: 'asfalto', guess: true});
  assert.deepEqual(surfaceOf({highway: 'path', surface: 'ground'}), {cls: 'sendero', guess: false});
  assert.deepEqual(surfaceOf({highway: 'footway', surface: 'paving_stones'}), {cls: 'asfalto', guess: false});
  assert.deepEqual(surfaceOf({highway: 'residential'}), {cls: 'asfalto', guess: true});
  const k = surfaceKm([{km: 10, tags: {highway: 'primary'}}, {km: 3, tags: {highway: 'track', surface: 'dirt'}}, {km: 1, tags: {highway: 'path'}}]);
  assert.deepEqual(k, {asfalto: 10, tierra: 3, sendero: 1, guess: 10});
});

test('escala SAC y regla de Naismith', () => {
  assert.equal(sacGrade({sac_scale: 'hiking'}), 1);
  assert.equal(sacGrade({sac_scale: 'difficult_alpine_hiking'}), 6);
  assert.equal(sacGrade({}), 0);
  assert.equal(walkHours(15, 600), 4, '15 km y 600 m de subida: 3 h + 1 h');
  assert.equal(walkHours(10, 0, 4), 2.5, 'ritmo editable');
  assert.equal(walkHours(-1, -5), 0);
});
