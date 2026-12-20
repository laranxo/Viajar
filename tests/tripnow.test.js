// En ruta con lo guardado (js/tripnow.js): tramo elegido, cuentakilómetros del diario, dónde vas y lo que viene.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import * as M from '../js/model.js';
import {compute} from '../js/calc.js';
import {kmBefore} from '../js/trip.js';
import {tripSaved, odoNow, whereNow, tripNumbers, aheadCountries, aheadPoints} from '../js/tripnow.js';

test('tripSaved: lo guardado por escenario, creado la primera vez', () => {
  const S = fresh();
  delete S.trip;
  const P = tripSaved();
  assert.deepEqual(P, {i: 0, fuel: null});
  P.i = 2;
  assert.equal(tripSaved().i, 2, 'es el mismo objeto guardado');
  assert.equal(S.trip[M.scn().id], P);
});

test('whereNow y tripNumbers: avanzan con el cuentakilómetros del diario activo', () => {
  const S = fresh(), J = M.journal(), R = compute(M.scn());
  assert.ok(R.legs.length > 1, 'la ruta base tiene tramos');
  assert.equal(odoNow(), null, 'sin km apuntados');
  assert.deepEqual(whereNow(R), {i: 0, km: 0, auto: false, held: false, now: null, from: {i: 0, odo: undefined}});
  const k = R.legs.findIndex((x, i) => x.l.terrain !== 'ferry' && R.legs[i + 1]?.l.terrain !== 'ferry' && i < R.legs.length - 1);
  const step = R.legs[k].km + 1; // un poco más que un tramo por carretera
  S.days.push({journal: J.id, date: '2027-01-01', odo: 1000}, {journal: J.id, date: '2027-01-02', odo: 1000 + step});
  Object.assign(tripSaved(), {i: k, odo: 1000});
  const W = whereNow(R);
  assert.equal(odoNow().odo, 1000 + step);
  assert.equal(W.auto, true);
  assert.equal(W.i, k + 1, 'pasa al tramo siguiente');
  assert.equal(W.km, kmBefore(R.legs, k) + step);
  const C = tripNumbers(R);
  assert.equal(C.i, W.i);
  assert.equal(C.L, R.legs[W.i]);
  assert.ok(C.fuel >= 0 && Number.isFinite(C.fuel));
  assert.ok(C.kmIn >= 0 && C.toNext >= 0);
  assert.deepEqual(aheadCountries(R, R.legs.length - 1), [R.legs.at(-1).A.country, R.legs.at(-1).B.country]);
  const pts = aheadPoints();
  assert.ok(pts.length >= 1 && pts.every(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)));
});

test('tripNumbers: null sin tramos; aheadPoints vacío', () => {
  fresh();
  M.scn().legs = [];
  assert.equal(tripNumbers(), null);
  assert.deepEqual(aheadPoints(), []);
});
