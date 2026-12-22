// Ir hacia un punto y qué hacer al salirte de una pista (js/goal.js): volver, seguir hasta el siguiente punto, llegar y limpiar.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backGoal, skipGoal, reached, rejoined, staleGoal, cleanGoal, arriveM, ARRIVE_M} from '../js/goal.js';
import {rbSig} from '../js/rbedit.js';
import {prepare, followState} from '../js/follow.js';

// pista recta hacia el este por el paralelo 40 (≈ 17 km) con dos puntos con nombre
const ly = {name: 'Pista', fine: true, lines: [[[-4, 40], [-3.9, 40], [-3.8, 40]]], pts: [{lat: 40, lon: -3.95, name: 'Pozo'}, {lat: 40, lon: -3.85, name: 'Cruce'}]};
const T = {...prepare(ly), sig: rbSig(ly.lines)}; // la firma se la pone driveui.js
const kmAt = lon => (lon + 4) * 85.39; // km desde el principio a esa longitud (1° ≈ 85,39 km en el paralelo 40)

test('volver a la pista: el punto de la pista más cerca de ti', () => {
  const st = followState(T, {lat: 40.01, lon: -3.92});
  assert.ok(st.out, 'a 1 km: fuera');
  const g = backGoal(T, st);
  assert.equal(g.kind, 'back');
  assert.ok(Math.abs(g.lon - -3.92) < 0.001 && Math.abs(g.lat - 40) < 0.0001, 'justo debajo de ti');
  assert.ok(Math.abs(g.along - kmAt(-3.92)) < 0.1);
});

test('seguir: el siguiente punto con nombre por delante de donde ibas, o el final si no queda ninguno', () => {
  const a = skipGoal(T, kmAt(-3.97));
  assert.equal(a.name, 'Pozo');
  assert.equal(a.end, false);
  assert.equal(skipGoal(T, kmAt(-3.95)).name, 'Cruce', 'el que ya pasaste no cuenta');
  const z = skipGoal(T, kmAt(-3.84));
  assert.equal(z.end, true);
  assert.equal(skipGoal(T, kmAt(-3.9)).name, 'Cruce', 'desde lo más lejos que llegaste, no desde donde te saliste');
  assert.ok(Math.abs(z.along - T.total) < 1e-9 && Math.abs(z.lon - -3.8) < 1e-5, 'el final de la pista');
});

test('llegar: a los metros del vehículo (más cerca a pie y en bici)', () => {
  const g = {lat: 40, lon: -3.9};
  assert.ok(reached({lat: 40.0005, lon: -3.9}, g, arriveM('truck')), '55 m: un camión ya llegó');
  assert.ok(!reached({lat: 40.0005, lon: -3.9}, g, arriveM('foot')), 'a pie, aún no');
  assert.equal(arriveM('foot'), ARRIVE_M.foot);
  assert.ok(!reached(null, g, 100) && !reached(g, null, 100));
});

test('volviste a la pista: solo cerca del punto elegido, y nunca con un punto suelto', () => {
  const g = skipGoal(T, kmAt(-3.97)), on = followState(T, {lat: 40, lon: -3.951});
  assert.ok(rejoined(g, on));
  assert.ok(!rejoined(g, followState(T, {lat: 40, lon: -3.99})), 'otro tramo de la misma pista, lejos del punto: no');
  assert.ok(!rejoined(g, followState(T, {lat: 40.02, lon: -3.951})), 'aún fuera');
  assert.ok(!rejoined({...g, kind: 'point'}, on), 'un punto elegido se quita al llegar, no al tocar la pista');
  assert.ok(!rejoined(null, on) && !rejoined(g, null));
});

test('limpiar un destino: coordenadas en rango, nombre corto, tipo conocido', () => {
  assert.deepEqual(cleanGoal({lat: '40.123456', lon: -3.5, name: 'Fuente', kind: 'point', extra: 1}), {lat: 40.12346, lon: -3.5, name: 'Fuente', kind: 'point'});
  assert.equal(cleanGoal({lat: 91, lon: 0}), null);
  assert.equal(cleanGoal({lat: 'x', lon: 0}), null);
  assert.equal(cleanGoal(null), null);
  assert.equal(cleanGoal({lat: 1, lon: 2, kind: '<b>'}).kind, 'point');
  assert.equal(cleanGoal({lat: 1, lon: 2, name: 'x'.repeat(500)}).name.length, 120);
  assert.equal(cleanGoal({lat: 1, lon: 2, kind: 'skip', along: '3.5'}).along, 3.5);
  assert.equal(cleanGoal({lat: 1, lon: 2, kind: 'point', along: 3}).along, undefined);
});

test('volver o seguir dejan de valer con otra pista, la misma invertida o ninguna; un punto elegido, nunca', () => {
  const g = backGoal(T, followState(T, {lat: 40.01, lon: -3.92}));
  assert.equal(g.trk, rbSig(ly.lines));
  assert.ok(!staleGoal(g, T.sig));
  const rev = {sig: rbSig([[...ly.lines[0]].reverse()])};
  assert.ok(staleGoal(g, rev.sig), 'invertida');
  assert.ok(staleGoal(g, null), 'sin pista');
  assert.ok(!staleGoal({lat: 1, lon: 2, kind: 'point'}, null));
  assert.ok(!staleGoal(null, null));
  assert.deepEqual(cleanGoal({...skipGoal(T, kmAt(-3.84))}).end, true, 'el final se recuerda');
  assert.equal(cleanGoal(g).trk, g.trk);
});
