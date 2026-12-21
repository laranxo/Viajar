// Lógica de moto, bici y a pie: curvas (js/curves.js), firme, escala SAC y marcha (js/paths.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {radius, curveWeight, curviness, curviest, curveSegs, CURVY_M_KM} from '../js/curves.js';
import {surfaceOf, surfaceKm, sacGrade, walkHours, parsePaths, addPaths, pathsQuery} from '../js/paths.js';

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
  assert.equal(curviest([straight(1), arc(150, 90), arc(25, 180)]).i, 2);
  assert.equal(curviest([]).i, -1);
});

test('firme por etiquetas de OSM', () => {
  assert.deepEqual(surfaceOf({highway: 'secondary', surface: 'asphalt'}), {cls: 'asfalto', guess: false});
  assert.deepEqual(surfaceOf({highway: 'unclassified', surface: 'gravel'}), {cls: 'tierra', guess: false});
  assert.deepEqual(surfaceOf({highway: 'track'}), {cls: 'tierra', guess: true});
  assert.deepEqual(surfaceOf({highway: 'track', tracktype: 'grade1'}), {cls: 'asfalto', guess: true});
  assert.deepEqual(surfaceOf({highway: 'path', surface: 'ground'}), {cls: 'sendero', guess: false});
  assert.deepEqual(surfaceOf({highway: 'path', sac_scale: 'hiking'}), {cls: 'sendero', guess: false});
  assert.deepEqual(surfaceOf({highway: 'path'}), {cls: 'sendero', guess: true});
  assert.deepEqual(surfaceOf({highway: 'path', bicycle: 'designated'}), {cls: 'asfalto', guess: true}, 'vía verde o carril bici');
  assert.deepEqual(surfaceOf({highway: 'path', bicycle: 'designated', surface: 'compacted'}), {cls: 'tierra', guess: false});
  assert.deepEqual(surfaceOf({highway: 'footway'}), {cls: 'asfalto', guess: true}, 'una acera no es un sendero');
  assert.deepEqual(surfaceOf({highway: 'footway', surface: 'paving_stones'}), {cls: 'asfalto', guess: false});
  assert.deepEqual(surfaceOf({highway: 'residential'}), {cls: 'asfalto', guess: true});
  const k = surfaceKm([{km: 10, tags: {highway: 'primary'}}, {km: 3, tags: {highway: 'track', surface: 'dirt'}}, {km: 1, tags: {highway: 'path'}}]);
  assert.deepEqual(k, {asfalto: 10, tierra: 3, sendero: 1, guess: 11});
});

test('escala SAC y regla de Naismith', () => {
  assert.equal(sacGrade({sac_scale: 'hiking'}), 1);
  assert.equal(sacGrade({sac_scale: 'difficult_alpine_hiking'}), 6);
  assert.equal(sacGrade({}), 0);
  assert.equal(walkHours(15, 600), 4, '15 km y 600 m de subida: 3 h + 1 h');
  assert.equal(walkHours(10, 0, 4), 2.5, 'ritmo editable');
  assert.equal(walkHours(-1, -5), 0);
});

test('tipo de camino de un tramo: cada par de nodos con la vía que los une; las que solo cruzan no cuentan', () => {
  const json = {elements: [
    {type: 'node', id: 1, lat: 40, lon: -3}, {type: 'node', id: 2, lat: 40.009, lon: -3}, {type: 'node', id: 3, lat: 40.018, lon: -3}, {type: 'node', id: 4, lat: 40.027, lon: -3},
    {type: 'way', id: 10, nodes: [2, 1], tags: {highway: 'residential', surface: 'asphalt'}},
    {type: 'way', id: 11, nodes: [2, 3], tags: {highway: 'track', surface: 'gravel'}},
    {type: 'way', id: 12, nodes: [3, 4], tags: {highway: 'path', sac_scale: 'demanding_mountain_hiking'}},
    {type: 'way', id: 13, nodes: [8, 3, 9], tags: {highway: 'track'}}]};
  const P = parsePaths(json, [1, 2, 3, 4]);
  for (const k of ['asfalto', 'tierra', 'sendero']) assert.ok(Math.abs(P[k] - 1) < 0.01, `${k}: ${P[k]}`);
  assert.equal(P.sac, 3);
  assert.equal(P.guess, 0);
  assert.ok(Math.abs(P.km - 3) < 0.02);
  assert.equal(parsePaths(json, [1, 5, 2]).km, 0, 'sin nodo o sin vía, el par no cuenta');
  const T = addPaths([P, {asfalto: 2, tierra: 0, sendero: 0, guess: 2, sac: 1, km: 2}]);
  assert.ok(Math.abs(T.asfalto - 3) < 0.01 && T.guess === 2 && T.sac === 3);
  assert.match(pathsQuery([1, 2]), /node\(id:1,2\)->\.n;.+way\(bn\.n\)\["highway"\]/);
});

test('curvas de km en km: recta 0, curva cerrada por encima del umbral de Navegar; bordes interpolados', () => {
  const line = [...straight(3), ...arc(160, 360, 3).map(([x, y]) => [x + 3000 / M, y])]; // 3 km rectos y una vuelta de 1 km
  const c = curveSegs(line);
  assert.ok(Math.abs(c.km - 4) < 0.05, `largo (${c.km})`);
  assert.equal(c.v.length, 4, 'km a km');
  assert.deepEqual(c.v.slice(0, 3), [0, 0, 0], 'la recta no tiene curvas');
  assert.ok(c.v[3] >= CURVY_M_KM, `la vuelta sí (${c.v[3]})`);
  // una recta de 10 km dibujada con dos puntos son 10 trozos de 1 km, no uno
  assert.equal(curveSegs([[0, 0], [10000 / M, 0]]).v.length, 10);
  assert.deepEqual(curveSegs([]), {km: 0, v: []});
});
