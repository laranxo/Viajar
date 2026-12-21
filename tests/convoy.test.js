// Viaje en grupo (convoy): otros vehículos que van con el activo y avisos con el más limitante. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {compute} from '../js/calc.js';
import {handler} from '../js/events.js';
import {typePreset} from '../js/vehicles.js';
import {convoyOthers, envelope, convoyFuel, convoyWarnings} from '../js/convoy.js';
import {siteFacts} from '../js/sitesui.js';
import {view as vehView} from '../js/views/vehiculo.js';
import {view as fuelView} from '../js/views/combustible.js';

const add = (type, o = {}) => { const v = {...typePreset(type), id: 'cv' + S.vehicles.length, name: o.name || type, ...o}; S.vehicles.push(v); return v; };

test('se eligen en Vehículo los que van con el activo; sin ellos, todo como antes', async () => {
  fresh();
  assert.match(String(vehView()), /Viaje en grupo \(convoy\)[^]*añade los otros vehículos/);
  const moto = add('moto', {name: 'Moto de Ana'});
  assert.deepEqual(convoyOthers(), []);
  assert.equal(envelope(S.vehicle), S.vehicle, 'sin convoy, el vehículo tal cual');
  assert.equal(envelope(S.vehicle, [{...moto, ford: 0.3}]).ford, 0, 'vadeo del convoy: sin dato si a alguno le falta');
  assert.equal(envelope({...S.vehicle, ford: 0.8}, [{...moto, ford: 0.3}, {type: 'bici'}]).ford, 0.3, 'el menor; la bici no cuenta');
  assert.match(String(vehView()), /data-act="convoyVeh" data-id="cv1" aria-pressed="false"[^]*Moto de Ana/);
  await handler('click', 'convoyVeh')({dataset: {id: moto.id}});
  assert.deepEqual(convoyOthers().map(v => v.name), ['Moto de Ana']);
  assert.match(String(vehView()), /aria-pressed="true"[^]*Vais 2 vehículos/);
  S.vehicleId = moto.id; // con la moto activa, el otro no cuenta hasta marcarlo
  assert.deepEqual(convoyOthers(), []);
  S.vehicleId = S.vehicles[0].id;
  await handler('click', 'convoyVeh')({dataset: {id: moto.id}});
  assert.deepEqual(S.settings.convoy, []);
});

test('autonomía: cada uno en el tramo más largo a su consumo; avisa del que no llega o va justo', () => {
  fresh();
  const V = S.vehicle, car = add('coche', {name: 'Coche', cons: V.cons / 2, load: V.load, tanks: [40], reserve: 5});
  const gap = {max: {from: 'Dajla', to: 'Nuadibú', km: 400, liters: 120}};
  assert.deepEqual(convoyFuel(V, gap, []), [], 'sin convoy, nada');
  const F = convoyFuel(V, gap, [car]);
  assert.deepEqual(F.map(x => x.v.name), [V.name, 'Coche']);
  assert.equal(F[1].liters, 60); assert.equal(F[1].usable, 35); assert.equal(F[1].ok, false);
  const W = convoyWarnings(V, [], gap, [car]);
  assert.equal(W.length, 1); assert.equal(W[0][0], 'bad'); assert.match(W[0][1], /Convoy, Coche: Dajla → Nuadibú[^]*60 l; su capacidad útil 35 l/);
  car.tanks = [70];
  assert.equal(convoyWarnings(V, [], gap, [car])[0][0], 'warn', 'justo: más del 80 %');
  car.tanks = [100];
  assert.deepEqual(convoyWarnings(V, [], gap, [car]), []);
  // una bici no gasta combustible
  assert.equal(convoyFuel(V, gap, [add('bici', {name: 'Bici'})]).length, 1);
});

test('4x4 y medidas: avisa del que no es 4x4 en pista y los sitios miden con el más grande', () => {
  fresh();
  const V = S.vehicle, car = add('coche', {name: 'Turismo', awd: false, height: 1.5}), camper = add('camper', {name: 'Camper alto', height: 4.1});
  const legs = [{l: {terrain: 'pista'}}, {l: {terrain: 'convencional'}}];
  assert.match(convoyWarnings(V, legs, null, [car])[0][1], /Convoy: Turismo no es 4x4 y la ruta tiene 1 tramos/);
  assert.deepEqual(convoyWarnings(V, [{l: {terrain: 'convencional'}}], null, [car]), []);
  const E = envelope(V, [car, camper]);
  assert.equal(E.height, 4.1); assert.equal(E.length, Math.max(V.length, car.length, camper.length));
  const s = {id: 'x', cat: 'pernocta', svc: [], maxh: 3.8};
  assert.equal(siteFacts(s).lim.length, 0, 'el activo cabe');
  S.settings.convoy = [camper.id];
  assert.match(siteFacts(s).lim.join(), /altura máxima 3,8 m/, 'el camper del grupo no');
  // con un coche como activo y una autocaravana en el grupo, «no admite autocaravanas» sigue contando
  S.vehicleId = car.id; S.settings.convoy = [V.id];
  assert.equal(envelope(S.vehicle).livesIn, true);
  assert.match(siteFacts({...s, maxh: null, motorhome: 'no'}).lim.join(), /no admite autocaravanas/);
  S.settings.convoy = [];
  assert.deepEqual(siteFacts({...s, maxh: null, motorhome: 'no'}).lim, [], 'el coche solo, sí');
});

test('en la ruta: Combustible enseña la tabla del convoy y el Panel sus avisos', () => {
  fresh();
  const sc = scenario([['VIL', 'NDB', 'pista']], {MA: 3, MR: 3});
  const small = add('coche', {name: 'Coche pequeño', awd: false, tanks: [30], reserve: 5});
  S.settings.convoy = [small.id];
  const R = compute(sc);
  assert.ok(R.fuelGap.max, 'hay un tramo largo');
  assert.deepEqual(R.convoy.map(x => x.v.name), [S.vehicle.name, 'Coche pequeño']);
  assert.ok(R.warn.some(([, w]) => /Convoy: Coche pequeño no es 4x4/.test(w)));
  S.active = sc.id;
  assert.equal(scn().id, sc.id);
  assert.match(String(fuelView()), /Convoy en el tramo más largo[^]*Coche pequeño/);
});
