// Navegar con las viñetas del roadbook (js/rbnav.js): avanza al pasar, no por un salto del GPS, a mano y avisos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rbNav, rbStep, rbMove, rbWarn, PASS_KM, JUMP_KM, HOLD_KM} from '../js/rbnav.js';

const rows = [{id: 'a', km: 0}, {id: 'b', km: 1}, {id: 'c', km: 1.05}, {id: 'd', km: 3}, {id: 'e', km: 5}];
const drive = (N, kms, mode) => kms.map(k => rbStep(N, rows, k, mode));

test('avanza al pasar cada viñeta, no al acercarse; dos cruces seguidos, uno a uno', () => {
  const N = rbNav();
  assert.deepEqual(drive(N, [0, 0.5, 0.99, 1 + PASS_KM / 2]), [0, 1, 1, 1], 'en la salida, la salida; aún no pasó la del km 1');
  assert.deepEqual(drive(N, [1.03]), [2], 'pasó la del km 1; la del 1,05 sigue delante aunque esté a 20 m');
  assert.deepEqual(drive(N, [1.08, 1.5, 2, 2.5, 2.9, 3.1, 3.6, 4.1, 4.6, 5.03]), [3, 3, 3, 3, 3, 4, 4, 4, 4, 5]);
});

test('un salto del GPS no avanza; si se repite (túnel, se retoma más adelante), se resitúa', () => {
  const N = rbNav(); drive(N, [0.5]);
  assert.equal(rbStep(N, rows, 4), 1, 'un salto suelto no cuenta');
  assert.equal(rbStep(N, rows, 0.55), 1, 'era un salto: sigue donde iba');
  assert.equal(rbStep(N, rows, 0.55 + JUMP_KM + 0.4), 1);
  assert.equal(rbStep(N, rows, 3.2), 1, 'otro salto distinto tampoco');
  assert.equal(rbStep(N, rows, 3.3), 4, 'confirmado: se resitúa');
});

test('la misma lectura dos veces (pintar y avisar) no confirma un salto', () => {
  const N = rbNav(); drive(N, [0.5]);
  assert.deepEqual(drive(N, [1.4, 1.4]), [1, 1], 'sigue siendo un salto suelto');
  assert.equal(rbStep(N, rows, 1.45), 3, 'otra lectura sí lo confirma');
});

test('sin GPS se queda; solo a mano no avanza con el GPS', () => {
  const N = rbNav(); drive(N, [0.5]);
  assert.equal(rbStep(N, rows, null), 1);
  assert.deepEqual(drive(N, [1.2, 2], 'hand'), [1, 1]);
});

test('a mano: lo que miras se queda HOLD_KM y luego el GPS manda otra vez; con «solo GPS» no se queda', () => {
  const N = rbNav(); drive(N, [0.5, 0.9, 1.2]);
  assert.equal(N.i, 3);
  assert.equal(rbMove(N, rows, -1, 1.2), 2); assert.equal(rbMove(N, rows, -1, 1.2), 1);
  assert.deepEqual(drive(N, [1.25, 1.3]), [1, 1], 'lo que vuelves a mirar se queda');
  assert.equal(rbMove(N, rows, 1, 1.3), 2); assert.equal(rbMove(N, rows, 1, 1.3), 3); assert.equal(rbMove(N, rows, 1, 1.3), 4);
  assert.deepEqual(drive(N, [1.4, 1.5]), [4, 4], 'adelantada a mano, también se queda');
  assert.deepEqual(drive(N, [1.4 + HOLD_KM, 2.2, 2.7, 3.1]), [3, 3, 3, 4], 'pasado HOLD_KM, el GPS manda');
  rbMove(N, rows, -2, 3.1); assert.equal(rbStep(N, rows, 3.15, 'gps'), 4, 'con «solo GPS», lo mirado no se queda');
  assert.equal(rbMove(N, rows, -9), 0); assert.equal(rbMove(N, rows, 99), rows.length);
});

test('te pasas el cruce y vuelves: sale otra vez; la última viñeta, en el final de la pista, se pasa al llegar', () => {
  const N = rbNav(5); drive(N, [0.5, 0.9, 1.1, 1.3]);
  assert.equal(N.i, 3);
  assert.deepEqual(drive(N, [1.1, 1.0, 0.94]), [3, 3, 2], 'a 100 m antes de la pasada, vuelve');
  assert.deepEqual(drive(N, [1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8, 5]), [3, 3, 3, 3, 4, 4, 4, 4, 5], 'el final, al llegar');
});

test('sin lectura aún no se fija nada (no vuelve a la salida); con «solo a mano» la primera lectura la sitúa', () => {
  const N = rbNav();
  assert.equal(rbStep(N, rows, null, 'hand'), 0); assert.equal(N.i, null);
  assert.equal(rbStep(N, rows, 2, 'hand'), 3);
});

test('aviso una vez al acercarse a la viñeta que viene', () => {
  const N = rbNav(); drive(N, [0.2]);
  assert.equal(rbWarn(N, rows, 0.2, 0.5), null, 'a 800 m, aún no');
  assert.equal(rbWarn(N, rows, 0.6, 0.5).id, 'b');
  assert.equal(rbWarn(N, rows, 0.7, 0.5), null, 'una sola vez');
  assert.equal(rbWarn(N, rows, null, 0.5), null);
  drive(N, [0.6, 1.03]); assert.equal(rbWarn(N, rows, 1.03, 0.5).id, 'c');
  const H = rbNav(); drive(H, [0.2], 'hand');
  assert.equal(rbWarn(H, rows, 2.6, 0.5).id, 'd', 'solo a mano: avisa de la que tienes delante, no de la que miras');
});
