// «📦 Paquete del viaje» (js/trippack.js): lo que lleva, lo que NO lleva (nada personal) y la lectura limpia.
import test from 'node:test';
import assert from 'node:assert/strict';
import {packTrip, readTrip, PACK_TYPE, PACK_MAX} from '../js/trippack.js';
import {prepare} from '../js/follow.js';

const P = {a: {id: 'a', name: 'Tarifa', country: 'ES', lat: 36.01, lon: -5.6}, b: {id: 'b', name: 'Tánger', country: 'MA', lat: 35.77, lon: -5.8},
  c: {id: 'c', name: 'Chefchaouen', country: 'MA', lat: 35.17, lon: -5.26}};
const sc = {id: 's1', name: 'Marruecos', notes: 'mi nota privada', days: {MA: 10, ES: 1}, engine: 'osrm', avoid: 'peajes',
  legs: [{a: 'a', b: 'b', terrain: 'ferry', km: null, toll: null, ferryEur: 180}, {a: 'b', b: 'c', terrain: 'pista', km: 120, toll: null, ferryEur: null, nights: 2, visit: 1.5, avoid: ''}]};
const ly = {id: 'ly1', name: 'Rif', color: '#7b4fc4', checked: '2026-12-21', times: {total: 1}, mode: 'moto', day: 'd1',
  lines: [[[-5.3, 35.2, 1766300000], [-5.25, 35.2, 1766300600], [-5.2, 35.2, 1766301200]]],
  pts: [{lat: 35.2, lon: -5.25, name: 'Fuente', at: 1766300600000, photo: 'pto_x', audio: 'pto_y', icon: '💧'}],
  rte: [{lat: 35.2, lon: -5.3, name: 'Inicio'}, {lat: 35.2, lon: -5.2}],
  rb: {v: 1, sig: 'x', rows: [{id: 'rb_1', km: 1, lat: 35.2, lon: -5.29, icon: '⬅', text: 'Cruce', danger: 2, note: 'barro', ok: '2026-12-21', photo: 'pto_x'}]}};

test('el paquete lleva la ruta y las pistas que se ven, y nada personal', () => {
  const o = packTrip(sc, id => P[id], [ly, {...ly, id: 'rec', recOn: true}, {id: 'pts', name: 'Solo puntos', lines: [], pts: []}], 'App');
  assert.equal(o.type, PACK_TYPE); assert.equal(o.name, 'Marruecos');
  assert.deepEqual(o.stops.map(s => s.name), ['Tarifa', 'Tánger', 'Chefchaouen']);
  assert.deepEqual(o.legs, [{terrain: 'ferry', ferryEur: 180}, {terrain: 'pista', nights: 2, km: 120, visit: 1.5, avoid: ''}], 'con lo que evita el tramo (aunque sea nada)');
  assert.deepEqual([o.days, o.engine, o.avoid], [{MA: 10, ES: 1}, 'osrm', 'peajes']);
  assert.equal(o.layers.length, 1, 'sin la que se graba ni la de puntos sin línea');
  const txt = JSON.stringify(o);
  for (const bad of ['mi nota privada', 'checked', 'pto_', '1766300', '"at"', '"ok"', '"times"', '"mode"', '"day"', '"icon":"💧"']) assert.ok(!txt.includes(bad), `no lleva ${bad}`);
  assert.deepEqual(o.layers[0].lines[0][0], [-5.3, 35.2], 'líneas sin horas');
  assert.equal(o.layers[0].rb.rows[0].note, 'barro');
});

test('ida y vuelta: se lee lo mismo; lo raro se cae y lo que no es un paquete, null', () => {
  const o = packTrip(sc, id => P[id], [ly], 'App'), r = readTrip(JSON.stringify(o), prepare);
  assert.deepEqual(r.stops, Object.values(P).map(({id: _i, ...p}) => p));
  assert.deepEqual(r.legs, o.legs); assert.deepEqual(r.days, o.days);
  assert.equal(r.layers[0].name, 'Rif'); assert.equal(r.layers[0].color, '#7b4fc4');
  assert.deepEqual(r.layers[0].rte, ly.rte); assert.equal(r.layers[0].rb.rows[0].text, 'Cruce');
  assert.equal(readTrip('{"type":"otro"}', prepare), null); assert.equal(readTrip('no json', prepare), null);
  assert.equal(readTrip(JSON.stringify({...o, stops: [...o.stops, {lat: 'x', lon: 1}]}), prepare), null, 'una parada rota descolocaría los tramos');
  const evil = readTrip(JSON.stringify({...o, name: 'x'.repeat(500), engine: 'javascript:', avoid: '<b>', days: {MA: 5, xx: 3, ES: -1, __proto__: 1},
    legs: [{terrain: '<img>', km: 'NaN', toll: 1e9, avoid: '<b>'}, {terrain: 'pista', nights: 9999, visit: 99}],
    stops: o.stops.map(s => ({...s, country: 'Marruecos'})), layers: [{...o.layers[0], color: 'red;background:url(x)', rte: 'nope'}, {lines: 'x'}]}), prepare);
  assert.equal(evil.name.length, PACK_MAX.text);
  assert.equal(evil.engine, undefined); assert.equal(evil.avoid, undefined);
  assert.deepEqual(evil.days, {MA: 5});
  assert.deepEqual(evil.legs, [{terrain: 'convencional'}, {terrain: 'pista'}]);
  assert.ok(evil.stops.every(s => s.country === ''), 'país raro: se vuelve a sacar del mapa al abrirlo');
  assert.equal(evil.layers.length, 1); assert.equal(evil.layers[0].color, undefined); assert.equal(evil.layers[0].rte, undefined);
});

test('sin horas ni fechas en los nombres de lo grabado y lo marcado; paradas perdidas fuera con sus tramos en su sitio', async () => {
  const {untime, keepStops} = await import('../js/trippack.js');
  assert.equal(untime('⏺ Recorrido 21 dic 2026 09:14'), '⏺ Recorrido');
  assert.equal(untime('📍 09:32'), '📍'); assert.equal(untime('Ruta 21/12/2026'), 'Ruta'); assert.equal(untime('Paso del km 12'), 'Paso del km 12');
  const o = packTrip({...sc, legs: [...sc.legs, {a: 'c', b: 'x', terrain: 'pista', km: 5}, {a: 'x', b: 'a', terrain: 'arena', km: 9, nights: 1}]}, id => P[id],
    [{...ly, name: '⏺ Recorrido 21 dic 2026 09:14', pts: [{lat: 35.2, lon: -5.25, name: '📍 09:32', at: 1}]}], 'App');
  assert.deepEqual(o.stops.map(s => s.name), ['Tarifa', 'Tánger', 'Chefchaouen', 'Tarifa'], 'la parada que ya no existe, fuera');
  assert.deepEqual(o.legs.at(-1), {terrain: 'arena'}, 'el tramo que salta la parada perdida: solo su tipo de vía');
  assert.notEqual(readTrip(JSON.stringify(o), prepare), null, 'y se puede abrir');
  assert.equal(o.layers[0].name, '⏺ Recorrido'); assert.equal(o.layers[0].pts[0].name, '📍');
  assert.deepEqual(keepStops([1, 2, 3], [{terrain: 'a', km: 1}, {terrain: 'b', km: 2}], x => x !== 1).legs, [{terrain: 'b', km: 2}], 'sin la primera, sin su tramo');
});
