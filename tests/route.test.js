// Ruta como lista de paradas (js/route.js) y lectura de coordenadas y enlaces (parseLocation).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {stopsOf, setStops, insertStop, loopPoints, insertLoop, bestIndex, removeStop, moveStop, reverseStops, roundTrip, trimBefore, trimAfter, optimizeStops,
  editStops, undo, redo, canUndo, clearHistory, newLeg} from '../js/route.js';
import {parseLocation} from '../js/geo.js';
import {allPlaces} from '../js/model.js';
import {haversine} from '../js/util.js';

test('las paradas salen de los tramos y los tramos de las paradas, conservando los datos de los que no cambian', () => {
  fresh();
  const sc = scenario([['ALG', 'TNM', 'ferry'], ['TNM', 'FEZ', 'autopista']]);
  sc.legs[1].km = 333; sc.legs[1].nights = 2; sc.legs[1].visit = 3;
  assert.deepEqual(stopsOf(sc), ['ALG', 'TNM', 'FEZ']);
  setStops(sc, ['ALG', 'TNM', 'RBA', 'FEZ']);
  assert.equal(sc.legs[0].terrain, 'ferry', 'el ferri sigue igual');
  assert.deepEqual([sc.legs[1].a, sc.legs[1].b, sc.legs[1].terrain, sc.legs[1].km], ['TNM', 'RBA', 'autopista', null], 'el tramo partido hereda el tipo de vía');
  assert.deepEqual([sc.legs[2].nights, sc.legs[2].visit], [2, 3], 'las noches y la visita siguen en la misma llegada');
  sc.legs[1].avoid = 'peajes'; sc.legs[2].avoid = '';
  setStops(sc, ['ALG', 'TNM', 'MEK', 'RBA', 'FEZ']);
  assert.deepEqual(sc.legs.map(l => l.avoid), [undefined, 'peajes', 'peajes', ''], 'los dos trozos de un tramo partido evitan lo mismo');
  setStops(sc, ['ALG', 'TNM', 'RBA', 'FEZ']);
  setStops(sc, ['FEZ', 'RBA', 'TNM', 'ALG']);
  assert.deepEqual(sc.legs.map(l => l.avoid), ['', 'peajes', undefined], 'al invertir, cada tramo evita lo mismo que a la ida');
  setStops(sc, ['ALG']);
  assert.deepEqual([sc.legs.length, sc.origin, stopsOf(sc)], [0, 'ALG', ['ALG']], 'una sola parada: la salida');
  setStops(sc, []);
  assert.deepEqual(stopsOf(sc), []);
});

test('un tramo nuevo entre dos puertos con ferri es ferri', () => {
  fresh();
  assert.equal(newLeg('ALG', 'TNM').terrain, 'ferry');
  assert.equal(newLeg('TNM', 'FEZ', 'ferry').terrain, 'convencional');
});

test('dónde va una parada: al principio, al final, delante de otra o donde menos alarga', () => {
  fresh();
  const ids = ['ALG', 'TNM', 'FEZ'];
  assert.deepEqual(insertStop(ids, 'RBA', 'start'), ['RBA', 'ALG', 'TNM', 'FEZ']);
  assert.deepEqual(insertStop(ids, 'RBA', 'end'), ['ALG', 'TNM', 'FEZ', 'RBA']);
  assert.deepEqual(insertStop(ids, 'RBA', 2), ['ALG', 'TNM', 'RBA', 'FEZ']);
  assert.equal(bestIndex(['TNM', 'RAK'], 'RBA'), 1, 'Rabat entre Tánger y Marrakech');
  const legs = [{terrain: 'ferry'}, {terrain: 'convencional'}];
  assert.notEqual(bestIndex(ids, 'TAR', legs), 1, 'no parte el ferri');
  assert.deepEqual(insertStop([], 'RBA', 'best'), ['RBA']);
});

test('quitar, mover, invertir, ida y vuelta y recortar', () => {
  const ids = ['A', 'B', 'C', 'D'];
  assert.deepEqual(removeStop(ids, 1), ['A', 'C', 'D']);
  assert.deepEqual(moveStop(ids, 3, 1), ['A', 'D', 'B', 'C']);
  assert.deepEqual(moveStop(ids, 0, 9), ['B', 'C', 'D', 'A']);
  assert.deepEqual(reverseStops(ids), ['D', 'C', 'B', 'A']);
  assert.deepEqual(roundTrip(['A', 'B', 'C']), ['A', 'B', 'C', 'B', 'A']);
  assert.deepEqual(roundTrip(['A', 'B', 'A']), ['A', 'B', 'A'], 'ya vuelve: igual');
  assert.deepEqual(trimBefore(ids, 2), ['C', 'D']);
  assert.deepEqual(trimAfter(ids, 1), ['A', 'B']);
});

test('ordenar solas: salida y llegada fijas, menos km y el ferri junto y en su sentido', () => {
  fresh();
  // Algeciras → Fez, Rabat, Tánger (desordenado) → Marrakech
  const out = optimizeStops(['ALG', 'FEZ', 'TNM', 'RBA', 'RAK']);
  assert.equal(out[0], 'ALG'); assert.equal(out.at(-1), 'RAK');
  assert.deepEqual(out.slice(1, 2), ['TNM'], 'primero Tánger, el más cercano');
  const withFerry = optimizeStops(['FEZ', 'RBA', 'ALG', 'TNM', 'RAK'], [{}, {}, {terrain: 'ferry'}, {}]);
  const i = withFerry.indexOf('ALG');
  assert.equal(withFerry[i + 1], 'TNM');
});

test('ordenar solas con muchas paradas: no congela, no alarga y conserva todas (B-14)', () => {
  fresh();
  const ids = allPlaces().slice(0, 150).map(p => p.id);
  const km = list => list.slice(1).reduce((s, id, i) => { const [A, B] = [list[i], id].map(x => allPlaces().find(p => p.id === x)); return s + haversine(A, B); }, 0);
  const t0 = Date.now(), out = optimizeStops(ids);
  assert.ok(Date.now() - t0 < 3000, `tardó ${Date.now() - t0} ms`);
  assert.equal(out[0], ids[0]); assert.equal(out.at(-1), ids.at(-1));
  assert.deepEqual([...out].sort(), [...ids].sort());
  assert.ok(km(out) <= km(ids), 'no alarga la ruta');
  assert.deepEqual(optimizeStops(ids, [], 0).length, ids.length, 'sin tiempo para mejorar, sigue valiendo el vecino más cercano');
});

test('deshacer y rehacer', () => {
  fresh(); clearHistory();
  const sc = scenario([['ALG', 'TNM', 'ferry']]);
  assert.equal(editStops(sc, ids => insertStop(ids, 'FEZ', 'end')), true);
  assert.equal(editStops(sc, ids => ids), false, 'sin cambios no se apunta');
  assert.deepEqual(stopsOf(sc), ['ALG', 'TNM', 'FEZ']);
  assert.ok(canUndo(sc));
  undo(sc); assert.deepEqual(stopsOf(sc), ['ALG', 'TNM']);
  redo(sc); assert.deepEqual(stopsOf(sc), ['ALG', 'TNM', 'FEZ']);
});

test('coordenadas escritas y enlaces pegados', () => {
  const P = (s, lat, lon) => assert.deepEqual(parseLocation(s), lat == null ? null : {lat, lon}, s);
  P('40.5017, -4.0674', 40.5017, -4.0674);
  P('40.5017 -4.0674', 40.5017, -4.0674);
  P('40,5017 -4,0674', 40.5017, -4.0674);
  P('40,5017; -4,0674', 40.5017, -4.0674);
  P(`40°30'6"N 4°4'3"W`, 40.501667, -4.0675);
  P(`4°4'3"O 40°30'6"N`, 40.501667, -4.0675);
  P('geo:40.5,-4.07', 40.5, -4.07);
  P('https://www.google.com/maps/place/Valdemorillo/@40.5017,-4.0674,14z/data=!3m1', 40.5017, -4.0674);
  P('https://www.google.com/maps/place/X/data=!4m6!3m5!1s0x0:0x0!8m2!3d40.501!4d-4.067', 40.501, -4.067);
  P('https://maps.google.com/?q=40.5,-4.07', 40.5, -4.07);
  P('https://www.openstreetmap.org/?mlat=40.5&mlon=-4.07#map=14/40.5/-4.07', 40.5, -4.07);
  P('https://www.openstreetmap.org/#map=14/40.5/-4.07', 40.5, -4.07);
  P('https://osmand.net/map?pin=40.5,-4.07#14/40.5/-4.07', 40.5, -4.07);
  P('Valdemorillo', null); P('95, 10', null); P('https://example.com/', null); P('2026', null);
});

test('vuelta circular: tres puntos en un círculo que pasa por la salida, del tamaño de un día y girando 90° cada vez', () => {
  const p = {lat: 31.63, lon: -8.0}, km = 300, pts = loopPoints(p, km);
  assert.equal(pts.length, 3);
  const ring = [p, ...pts, p], straight = ring.slice(1).reduce((s, q, i) => s + haversine(ring[i], q), 0);
  assert.ok(straight > km / 1.3 * 0.85 && straight < km / 1.3, `en línea recta algo menos que km / 1,3 (${straight})`);
  assert.ok(pts[1].lat > p.lat + 0.5, 'turn 0: hacia el norte');
  assert.ok(loopPoints(p, km, 1)[1].lon > p.lon + 0.5, 'turn 1: hacia el este');
  assert.ok(loopPoints(p, km, 2)[1].lat < p.lat - 0.5, 'turn 2: hacia el sur');
  assert.deepEqual(insertLoop(['a', 'b', 'c'], 1, ['x', 'y', 'z']), ['a', 'b', 'x', 'y', 'z', 'b', 'c']);
  assert.deepEqual(insertLoop(['a'], 0, ['x', 'y', 'z']), ['a', 'x', 'y', 'z', 'a']);
});

test('lineInBox: ve la línea que cruza un rectángulo sin tener dentro ningún punto', async () => {
  const {lineInBox} = await import('../js/geo.js'), P = (lon, lat) => ({lon, lat}), box = [0, 0, 10, 10];
  assert.equal(lineInBox([P(-5, 5), P(15, 5)], box), true);
  assert.equal(lineInBox([P(-5, 8), P(3, 16)], box), false);
  assert.equal(lineInBox([P(5, 5)], box), true);
  assert.equal(lineInBox([P(11, -5), P(11, 20)], box), false);
  assert.equal(lineInBox([P(-9, -9), P(-5, -5), P(4, 4)], box), true);
  assert.equal(lineInBox([], box), false);
});
