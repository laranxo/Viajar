// Seguir una pista GPX (js/follow.js): simplificar, dónde caes, fuera de pista, al revés, lo que queda y los avisos.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simplify, prepare, snap, followState, newNear, angle, offM, nearKm, FOLLOW_BY, OFF_M, OFF_M_COARSE} from '../js/follow.js';
import {DRIVE_PRESETS} from '../js/drive.js';

// pista recta hacia el este por el paralelo 40 (de -4.0 a -3.8: ≈ 17 km) con un punto a mitad y una gasolinera al lado
const ly = {name: 'Pista', fine: true, lines: [[[-4, 40], [-3.9, 40], [-3.8, 40]]], pts: [{lat: 40.0005, lon: -3.9, name: 'Mitad'}, {lat: 41, lon: -3.9, name: 'Lejos'}]};
const fuel = [{lat: 40.002, lon: -3.85, name: 'Gas'}, {lat: 40.2, lon: -3.85, name: 'Fuera'}, {lat: 10, lon: 10, name: 'Otro país'}];
const T = prepare(ly, fuel);

test('simplify: quita los puntos de una recta y deja las curvas', () => {
  const straight = Array.from({length: 101}, (_, i) => [-4 + i * 0.001, 40]);
  assert.equal(simplify(straight).length, 2, 'una recta: sus dos extremos');
  const bend = [[-4, 40], [-3.99, 40], [-3.98, 40.01], [-3.97, 40.02]];
  assert.equal(simplify(bend).length, 3, 'la curva se queda');
  assert.ok(simplify(Array.from({length: 9000}, (_, i) => [i * 0.001, Math.sin(i) * 0.01]), 0.0001, 500).length <= 501, 'con tope');
});

test('prepare: km totales, puntos de la pista cerca y gasolineras a menos de 500 m, en orden', () => {
  assert.ok(Math.abs(T.total - 17.07) < 0.1, `total ${T.total}`);
  assert.deepEqual(T.pts.map(x => x.name), ['Mitad', 'Gas']);
  assert.equal(T.offKm, OFF_M / 1000);
  assert.equal(prepare({...ly, fine: undefined}).offKm, OFF_M_COARSE / 1000, 'pistas antiguas (con menos detalle): más margen');
});

test('snap y followState: sobre la pista, lo que queda y el siguiente punto', () => {
  const s = snap(T, {lat: 40, lon: -3.95});
  assert.ok(s.off < 0.01 && Math.abs(s.along - 4.27) < 0.05 && Math.abs(s.dir - 90) < 1, JSON.stringify(s));
  const st = followState(T, {lat: 40, lon: -3.95, heading: 92});
  assert.equal(st.out, false); assert.equal(st.wrong, false);
  assert.ok(Math.abs(st.left - 12.8) < 0.1);
  assert.equal(st.next.name, 'Mitad'); assert.ok(Math.abs(st.next.km - 4.27) < 0.1);
});

test('fuera de pista, al revés (no si vas parado) y final', () => {
  const out = followState(T, {lat: 40.002, lon: -3.95, heading: 90});
  assert.equal(out.out, true); assert.ok(Math.abs(out.off - 0.22) < 0.01);
  assert.equal(followState(T, {lat: 40, lon: -3.95, heading: 270}).wrong, true);
  assert.equal(followState(T, {lat: 40, lon: -3.95, heading: null}).wrong, false);
  assert.equal(followState(T, {lat: 40.002, lon: -3.95, heading: 270}).wrong, false, 'fuera de pista no dice al revés');
  assert.equal(followState(T, {lat: 40, lon: -3.8, heading: 90}).end, true);
  assert.equal(angle(350, 10), 20);
});

test('newNear: avisa una sola vez de cada punto al acercarte', () => {
  const done = new Set(), st = followState(T, {lat: 40, lon: -3.91, heading: 90});
  assert.deepEqual(newNear(T, st, 1, done).map(x => x.name), ['Mitad']);
  assert.deepEqual(newNear(T, st, 1, done), [], 'ya avisado');
  assert.deepEqual(newNear(T, followState(T, {lat: 40, lon: -3.86, heading: 90}), 1, done).map(x => x.name), ['Gas']);
});

test('una pista que vuelve sobre sí misma: gana el sitio más cercano a donde ibas', () => {
  const back = prepare({name: 'Ida y vuelta', fine: true, lines: [[[-4, 40], [-3.9, 40], [-4, 40.00001]]], pts: []});
  assert.ok(snap(back, {lat: 40, lon: -3.95}, 12).along > 10, 'a la vuelta');
  assert.ok(snap(back, {lat: 40, lon: -3.95}, 3).along < 6, 'a la ida');
});

test('circular que acaba donde empieza: al salir, el principio (no el final, que daría «final de la pista»)', () => {
  const loop = prepare({name: 'Vuelta', fine: true, lines: [[[-4, 40], [-3.9, 40], [-3.9, 40.05], [-4, 40.05], [-4, 40.0001]]], pts: []});
  const st = followState(loop, {lat: 40, lon: -3.999, heading: 90});
  assert.ok(st.along < 1 && !st.end && !st.out && !st.wrong, JSON.stringify(st));
  // ya en marcha por el principio, sigue ahí aunque el final esté igual de cerca
  assert.ok(followState(loop, {lat: 40, lon: -3.997, heading: 90}, st.along).along < 1);
});

test('ida y vuelta por el mismo camino: el rumbo elige la ida o la vuelta, sin decir «al revés»', () => {
  const back = prepare({name: 'Ida y vuelta', fine: true, lines: [[[-4, 40], [-3.9, 40], [-4, 40.00001]]], pts: []});
  const ida = followState(back, {lat: 40, lon: -3.95, heading: 90}), vuelta = followState(back, {lat: 40, lon: -3.95, heading: 270});
  assert.ok(ida.along < 6 && !ida.wrong); assert.ok(vuelta.along > 10 && !vuelta.wrong);
});

test('varias líneas: el salto entre ellas no cuenta ni como km ni como pista', () => {
  const two = prepare({name: 'Dos', fine: true, lines: [[[-4, 40], [-3.95, 40]], [[-3.9, 40], [-3.85, 40]]], pts: []});
  assert.ok(Math.abs(two.total - 8.54) < 0.05, `total ${two.total}`);
  assert.equal(followState(two, {lat: 40, lon: -3.925, heading: 90}).out, true, 'entre las dos líneas, fuera de pista');
});

test('GPS impreciso: no dice fuera de pista si no se sabe', () => {
  assert.equal(followState(T, {lat: 40.002, lon: -3.95, heading: 90, acc: 300}).out, false);
  assert.equal(followState(T, {lat: 40.002, lon: -3.95, heading: 90, acc: 20}).out, true);
});

test('avisos según el vehículo: fuera de pista y margen antes de un punto', () => {
  for (const g of Object.keys(DRIVE_PRESETS)) assert.ok(FOLLOW_BY[g], `margen de ${g}`);
  assert.equal(offM('car'), OFF_M);
  assert.equal(offM('bike'), 80, 'en bici, más cerca');
  assert.equal(offM('awd'), 150, 'en pista, más holgura');
  assert.equal(offM('truck', 300), 300, 'lo de Ajustes manda');
  assert.equal(offM('raro'), OFF_M, 'grupo desconocido: el coche');
  assert.equal(nearKm('truck', 0), 2, 'parado: el mínimo');
  assert.equal(nearKm('truck', null), 2, 'sin GPS: el mínimo');
  assert.equal(nearKm('truck', 120), 3, 'a 120 km/h, 90 s son 3 km');
  assert.equal(nearKm('car', 30), 1, 'despacio, el mínimo');
  assert.ok(Math.abs(nearKm('bike', 36) - 0.45) < 1e-9, 'en bici a 36 km/h, 45 s');
  assert.equal(nearKm('moto', 120, 0.5), 0.5, 'lo de Ajustes manda, aunque vayas rápido');
  assert.ok(nearKm('truck', 80) > nearKm('car', 80), 'el camión avisa antes que el coche');
});
