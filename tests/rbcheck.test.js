// Asistente de revisión del roadbook (js/rbcheck.js): lo que conviene mirar antes de salir.
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {rbCheck, CHECK} from '../js/rbcheck.js';

const KX = 1 / 85.39, KY = 1 / 111.03;
// 2 km al este, giro a la izquierda (al norte) y 1 km; luego giro a la derecha (al este) y 20 km
const pts = [[0, 0], [2, 0], [2, 1], [22, 1]].flatMap(([x, y], i, a) => {
  if (!i) return [[x, y]];
  const [px, py] = a[i - 1], n = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 0.05));
  return Array.from({length: n}, (_, k) => [px + (x - px) * (k + 1) / n, py + (y - py) * (k + 1) / n]);
});
const T = prepare({name: 'P', lines: [pts.map(([x, y]) => [-4 + x * KX, 40 + y * KY])], pts: []});
const row = (id, km, icon = '📍', text = 'algo', extra = {}) => ({id, km, icon, text, ...extra});
const corner1 = T.cum[pts.findIndex(([x, y]) => x === 2 && y === 0)], corner2 = T.cum[pts.findIndex(([x, y]) => x === 2 && y === 1)];

test('giros fuertes sin viñeta: se avisan con su lado; con una viñeta cerca, no', () => {
  const rows = [row('a', 0, '🏁', ''), row('z', T.total, '🏁', '')];
  const turns = rbCheck(rows, T, {maxGap: 100}).filter(x => x.k === 'turn');
  assert.equal(turns.length, 2, JSON.stringify(turns));
  assert.equal(turns[0].side, 'L'); assert.ok(Math.abs(turns[0].km - corner1) < CHECK.near); assert.equal(turns[1].side, 'R');
  const ok = rbCheck([...rows, row('b', corner1 + 0.02, '⬅', ''), row('c', corner2, '➡', '')], T, {maxGap: 100});
  assert.deepEqual(ok.filter(x => x.k === 'turn'), []);
});

test('la flecha al revés, casi encima, tramo largo, propuesta sin revisar y sin texto', () => {
  const rows = [row('a', 0, '🏁', ''), row('b', corner1, '➡', ''), row('b2', corner1 + 0.01, '📍', 'Fuente'), row('c', corner2, '➡', ''),
    row('d', corner2 + 0.5, '📍', ' '), row('e', corner2 + 1, '⚠', 'Piedras', {auto: {k: 'turn', c: 0.5}}), row('z', T.total, '🏁', '')];
  const L = rbCheck(rows, T, {maxGap: 10});
  const by = k => L.filter(x => x.k === k).map(x => x.id ?? x.km);
  assert.deepEqual(by('side'), ['b'], 'a la derecha, pero la pista gira a la izquierda');
  assert.deepEqual(by('close'), ['b2']); assert.deepEqual(by('empty'), ['d']); assert.deepEqual(by('auto'), ['e']);
  const gap = L.find(x => x.k === 'gap'); assert.ok(gap && gap.to === T.total && T.total - gap.km > 10);
  assert.deepEqual(rbCheck(rows, T).filter(x => x.k === 'gap'), [], 'sin maxGap (en carretera), sin tramos largos');
  assert.ok(L.every((x, i) => !i || x.km >= L[i - 1].km), 'en orden de km');
  assert.deepEqual(rbCheck(rows, null), []);
});

test('también desde la salida y hasta la llegada; sin viñetas, toda la pista; lo descartado y las curvas del mapa no vuelven', () => {
  const gaps = rows => rbCheck(rows, T, {maxGap: 5}).filter(x => x.k === 'gap').map(x => [Math.round(x.km), Math.round(x.to)]);
  assert.deepEqual(gaps([]), [[0, Math.round(T.total)]]);
  assert.deepEqual(gaps([row('m', 8, '⬆', '')]), [[0, 8], [8, Math.round(T.total)]]);
  const rows = [row('a', 0, '🏁', ''), row('z', T.total, '🏁', '')], turns = o => rbCheck(rows, T, o).filter(x => x.k === 'turn').length;
  assert.equal(turns({no: [{km: corner1 + 0.01, k: 'turn'}]}), 1, 'el giro que descartaste no se vuelve a pedir');
  assert.equal(turns({osm: {items: [], cover: [[0, corner1 + 0.5]]}}), 1, 'donde el mapa tiene caminos y ningún cruce, es una curva');
  assert.equal(turns({osm: {items: [{km: corner1, kind: 'xturn'}], cover: [[0, corner1 + 0.5]]}}), 2, 'con cruce, sí');
});
