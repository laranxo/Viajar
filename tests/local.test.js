// Ajustes de este móvil en localStorage (js/local.js) y geometría plana de js/util.js (segDist, kmLon).
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers.mjs';
import {localGet, localPut, localJson, localPutJson} from '../js/local.js';
import {segDist, kmLon, KM_LAT, haversine} from '../js/util.js';

test('local: guarda, lee y borra textos y JSON', () => {
  localPut('xo.prueba', 'a');
  assert.equal(localGet('xo.prueba'), 'a');
  localPut('xo.prueba', '');
  assert.equal(localGet('xo.prueba'), '', 'vacío borra');
  assert.equal(localGet('xo.prueba', null), null, 'valor por defecto');
  localPutJson('xo.prueba', [1, 2]);
  assert.deepEqual(localJson('xo.prueba', []), [1, 2]);
  localPutJson('xo.prueba', null);
  assert.deepEqual(localJson('xo.prueba', {}), {}, 'null borra');
  localPut('xo.prueba', '{roto');
  assert.deepEqual(localJson('xo.prueba', []), [], 'JSON dañado = valor por defecto');
  localPut('xo.prueba', '');
});

test('local: sin almacenamiento no falla', () => {
  const real = globalThis.localStorage, boom = () => { throw new Error('SecurityError'); };
  globalThis.localStorage = {getItem: boom, setItem: boom, removeItem: boom};
  try {
    assert.equal(localGet('xo.x', 'def'), 'def');
    assert.deepEqual(localJson('xo.x', []), []);
    assert.doesNotThrow(() => { localPut('xo.x', 'v'); localPut('xo.x', ''); localPutJson('xo.x', {a: 1}); });
  } finally { globalThis.localStorage = real; }
});

test('kmLon: km por grado de longitud, con mínimo opcional', () => {
  assert.ok(Math.abs(kmLon(0) - 111.32) < 1e-9);
  assert.ok(Math.abs(kmLon(60) - 55.66) < 0.01);
  assert.ok(Math.abs(kmLon(89, 0.2) - 111.32 * 0.2) < 1e-9, 'cerca del polo no baja del mínimo');
  assert.equal(KM_LAT, 110.57);
});

test('segDist: distancia a un tramo y dónde cae, como haversine en tramos cortos', () => {
  const a = {lat: 40, lon: -3}, b = {lat: 40, lon: -2.9}, mid = {lat: 40.01, lon: -2.95};
  const {d, t} = segDist(mid, a, b);
  assert.ok(Math.abs(t - 0.5) < 0.01, 'cae en la mitad');
  assert.ok(Math.abs(d - haversine(mid, {lat: 40, lon: -2.95})) < 0.01);
  assert.equal(segDist({lat: 40, lon: -3.1}, a, b).t, 0, 'antes del tramo: en su principio');
  assert.equal(segDist({lat: 40, lon: -2.8}, a, b).t, 1, 'después: en su final');
  const one = segDist(mid, a, a);
  assert.equal(one.t, 0, 'tramo de un punto');
  assert.ok(Math.abs(one.d - haversine(mid, a)) / haversine(mid, a) < 0.01);
});
