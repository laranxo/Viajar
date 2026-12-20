// Parcial, crono y brújula del modo conducción (js/odo.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {odoNew, odoStep, odoAdjust, odoReset, chronoMs, chronoToggle, chronoReset, clock, toward, ODO_ACC_M} from '../js/odo.js';

/** Lectura a d km al norte del punto de partida, en el segundo s. */
const at = (d, s, acc = 5) => ({lat: 42 + d / 111.195, lon: -8, acc, at: s * 1000});

test('el parcial suma lo recorrido y no sube parado', () => {
  let o = odoNew();
  o = odoStep(o, at(0, 0));
  assert.equal(o.km, 0, 'la primera lectura solo marca la partida');
  for (let s = 1; s <= 10; s++) o = odoStep(o, at(0.001 * (s % 2), s)); // 1 m arriba y abajo: ruido de parado
  assert.equal(o.km, 0);
  for (let s = 1; s <= 10; s++) o = odoStep(o, at(0.02 * s, 10 + s)); // 20 m/s = 72 km/h
  assert.ok(Math.abs(o.km - 0.2) < 0.002, o.km);
});

test('el parcial no suma lecturas malas, saltos del GPS ni huecos con la app cerrada', () => {
  let o = odoStep(odoNew(), at(0, 0));
  assert.equal(odoStep(o, at(1, 60, ODO_ACC_M + 1)), o, 'con mucho error, nada');
  assert.equal(odoStep(o, {...at(1, 60), acc: undefined}), o, 'sin precisión, nada');
  o = odoStep(o, at(5, 10)); // 5 km en 10 s: salto
  assert.equal(o.km, 0);
  assert.ok(Math.abs(o.last.lat - at(5, 10).lat) < 1e-9, 'vuelve a partir de la lectura nueva');
  o = odoStep(o, at(10, 3600)); // una hora sin lecturas
  assert.equal(o.km, 0, 'el hueco no se suma');
  o = odoStep(o, at(10.5, 3630));
  assert.ok(Math.abs(o.km - 0.5) < 0.005, 'y sigue sumando después');
});

test('en autopista con lecturas cada segundo y poca precisión cuenta todo (no lo toma por saltos)', () => {
  let o = odoStep(odoNew(), at(0, 0, 40));
  for (let s = 1; s <= 600; s++) o = odoStep(o, at(0.0361 * s, s, 40)); // 130 km/h durante 10 min, error de 40 m
  assert.ok(Math.abs(o.km - 21.66) < 0.1, o.km);
});

test('parado mucho rato y luego en marcha: suma desde que arranca', () => {
  let o = odoStep(odoNew(), at(0, 0));
  for (let s = 30; s <= 900; s += 30) o = odoStep(o, at(0.002, s)); // 15 min parado con ruido de 2 m
  o = odoStep(o, at(0.3, 920));
  assert.ok(Math.abs(o.km - 0.3) < 0.005, o.km);
});

test('− y + corrigen de 100 en 100 m sin bajar de 0; a cero deja el crono', () => {
  let o = {...odoNew(), km: 12.34, ms: 5000};
  o = odoAdjust(o, 1); assert.equal(o.km, 12.44);
  o = odoAdjust(o, -1); o = odoAdjust(o, -1); assert.equal(o.km, 12.24);
  assert.equal(odoAdjust({...o, km: 0.05}, -1).km, 0);
  assert.deepEqual(odoReset(o), {...o, km: 0});
});

test('crono: marcha, pausa, sigue y a cero', () => {
  let o = odoNew();
  o = chronoToggle(o, 1000);
  assert.equal(chronoMs(o, 4000), 3000);
  o = chronoToggle(o, 6000);
  assert.equal(chronoMs(o, 99999), 5000, 'parado no avanza');
  o = chronoToggle(o, 10000);
  assert.equal(chronoMs(o, 12000), 7000);
  assert.equal(chronoMs(chronoReset(o, 12000), 13000), 1000, 'a cero en marcha: sigue contando');
  assert.equal(clock(65000), '1:05');
  assert.equal(clock(3725000), '1:02:05');
  assert.equal(clock(0), '0:00');
});

test('brújula: rumbo y distancia al punto y cuánto girar', () => {
  const a = {lat: 42, lon: -8}, n = {lat: 42.1, lon: -8}, e = {lat: 42, lon: -7.9};
  assert.ok(Math.abs(toward(a, n).deg) < 0.5 || Math.abs(toward(a, n).deg - 360) < 0.5);
  assert.ok(Math.abs(toward(a, n).km - 11.12) < 0.05);
  assert.equal(toward(a, n).turn, null, 'parado no hay giro');
  assert.ok(Math.abs(toward(a, e, 0).turn - 90) < 1, 'al este yendo al norte: 90° a la derecha');
  assert.ok(Math.abs(toward(a, e, 180).turn + 90) < 1, 'yendo al sur: 90° a la izquierda');
  assert.equal(toward(a, null), null);
});

test('parado un rato, un rebote del GPS a 3 km no suma, ni el regreso resta', () => {
  let o = odoStep(odoNew(), at(0, 0, 30));
  for (let s = 1; s <= 240; s++) o = odoStep(o, at(0.003 * (s % 2), s, 30)); // 4 min parado
  o = odoStep(o, at(3, 241, 30));
  assert.equal(o.km, 0, 'el rebote no cuenta');
  o = odoStep(o, at(0, 242, 30));
  assert.equal(o.km, 0);
  o = odoStep(o, at(0.2, 262, 30));
  assert.ok(Math.abs(o.km - 0.2) < 0.005, 'y luego sigue normal');
});
