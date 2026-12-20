// Roadbook (js/roadbook.js): casillas desde la ruta y desde una pista, y cuál viene.
import test from 'node:test';
import assert from 'node:assert/strict';
import {routeRows, trackRows, nextRow, capAt, reliefRows, mergeRows} from '../js/roadbook.js';

const P = (name, type = 'ciudad') => ({name, type});
const leg = (A, B, km, terrain = 'convencional') => ({A, B, km, l: {terrain}});

test('roadbook de la ruta: salida, paradas con su icono, gasolineras por el camino y llegada', () => {
  const legs = [leg(P('Algeciras'), P('Algeciras puerto', 'puerto'), 10), leg(P('Algeciras puerto', 'puerto'), P('Tánger Med', 'puerto'), 50, 'ferry'),
    leg(P('Tánger Med', 'puerto'), P('Frontera X', 'frontera'), 100, 'pista'), leg(P('Frontera X', 'frontera'), P('Fez'), 200)];
  const fuel = l => l.terrain === 'pista' ? [{p: {name: 'Gasolinera A'}, along: 40}, {p: {name: 'en la parada'}, along: 0.2}] : l.terrain === 'ferry' ? [{p: {name: 'en el mar'}, along: 10}] : [];
  const R = routeRows(legs, fuel);
  assert.deepEqual(R.map(r => [r.icon, r.name, r.km]), [['🏁', 'Algeciras', 0], ['⛴', 'Algeciras puerto', 10], ['⛴', 'Tánger Med', 10],
    ['⛽', 'Gasolinera A', 50], ['🛂', 'Frontera X', 110], ['🏁', 'Fez', 310]]);
  assert.deepEqual(R.map(r => r.d), [0, 10, 0, 40, 60, 200], 'km desde la anterior');
  assert.equal(R[2].terrain, 'pista', 'tras la parada, el terreno que sigue');
  assert.deepEqual(routeRows([]), []);
});

test('roadbook de una pista: sus puntos y gasolineras por orden, sin repetir la salida ni la llegada', () => {
  const T = {name: 'Pista', total: 30, pts: [{name: 'Pozo', kind: 'pt', along: 12}, {name: 'G', kind: 'fuel', along: 5}, {name: 'inicio', kind: 'pt', along: 0}, {name: 'fin', kind: 'pt', along: 30}]};
  const R = trackRows(T);
  assert.deepEqual(R.map(r => [r.icon, r.name, r.km, r.d]), [['🏁', 'Pista', 0, 0], ['⛽', 'G', 5, 5], ['📍', 'Pozo', 12, 7], ['🏁', 'Pista', 30, 18]]);
  assert.deepEqual(trackRows({total: 0, pts: []}), []);
});

test('la siguiente casilla según los km hechos', () => {
  const R = [{km: 0}, {km: 5}, {km: 12}, {km: 30}];
  assert.equal(nextRow(R, 0), 1);
  assert.equal(nextRow(R, 5), 2, 'justo en una casilla: ya pasó');
  assert.equal(nextRow(R, 4.99), 2, 'a 10 m ya cuenta como pasada');
  assert.equal(nextRow(R, 31), 4, 'al final, ninguna');
});

test('por la ruta, tras un ferri (0 km por carretera) la siguiente parada va por tramo', () => {
  const legs = [leg(P('A', 'puerto'), P('B', 'puerto'), 60, 'ferry'), leg(P('B', 'puerto'), P('C'), 100)];
  const R = routeRows(legs);
  assert.equal(R[nextRow(R, 0, 0)].name, 'B');
  assert.equal(R[nextRow(R, 0, 1)].name, 'C', 'en el tramo 1, aunque los km sigan en 0');
});

test('CAP de cada casilla de la pista: el rumbo del tramo que sale de ella (rally)', () => {
  // pista en L: 10 km al este y luego 5 km al norte (dir[j]: rumbo del tramo que llega al punto j)
  const T = {name: 'L', total: 15, cum: [0, 10, 15], dir: [null, 90, 0], pts: [{name: 'Giro', kind: 'pt', along: 10}]};
  assert.equal(capAt(T, 0), 90);
  assert.equal(capAt(T, 9.9), 90);
  assert.equal(capAt(T, 10), 0, 'en el giro, el rumbo que sigue');
  assert.equal(capAt(T, 15), null, 'al final, ninguno');
  assert.equal(capAt({}, 3), null);
  assert.equal(capAt({cum: [0, 5, 5, 9], dir: [null, 359.6, null, 180]}, 5), 180, 'el salto entre dos líneas no cuenta');
  const R = trackRows(T);
  assert.deepEqual(R.map(r => r.cap), [90, 0, undefined], 'la llegada, sin CAP');
});

test('subidas y bajadas como casillas, juntas con la ruta y en orden', () => {
  const relief = {km: 100, climbs: [{from: 20, to: 30, km: 10, grade: 0.06, dh: 600}], descents: [{from: 60, to: 72, km: 12, grade: 0.07, dh: 840}, {from: 80, to: 82, km: 2, grade: 0.1, dh: 200}]};
  const legs = [{A: P('A'), B: P('B'), km: 100, l: {terrain: 'convencional'}, relief}];
  const down = reliefRows(legs, ['down']);
  assert.deepEqual(down.map(r => [r.icon, r.km, r.len]), [['⬇', 60, 12]], 'solo las bajadas largas');
  assert.deepEqual(reliefRows(legs, ['up']).map(r => [r.icon, r.km, r.dh]), [['⬆', 20, 600]]);
  assert.deepEqual(reliefRows([], ['up']), []);
  const M = mergeRows(routeRows(legs), down);
  assert.deepEqual(M.map(r => [r.icon, r.km, r.d]), [['🏁', 0, 0], ['⬇', 60, 60], ['🏁', 100, 40]]);
});
