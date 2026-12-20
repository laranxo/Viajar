// Roadbook (js/roadbook.js): casillas desde la ruta y desde una pista, y cuál viene.
import test from 'node:test';
import assert from 'node:assert/strict';
import {routeRows, trackRows, nextRow} from '../js/roadbook.js';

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
