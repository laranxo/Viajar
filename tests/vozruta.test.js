// Avisos por voz de la ruta en Navegar (routeCues de js/driveplan.js): llegar a la parada, la última gasolinera antes de
// la reserva, la frontera y no llegar con luz, cada uno con su clave para decirlo una vez. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {routeCues, CUE_KM} from '../js/driveplan.js';
import {sunAt} from '../js/stages.js';

const at = {lat: 34, lon: -5, country: 'MA'};
const leg = (name, km, terrain = 'asfalto') => ({A: {name: 'A', country: 'MA'}, B: {name, country: 'MA'}, km, l: {terrain, km}});
/** Contexto mínimo de Navegar: en el tramo 0, a toNext km de su final. */
const ctx = ({toNext = 50, fuelLast = {name: 'Ziz', km: 90}, toLast = 100, nextBorder = null, engine = true, legs = [leg('Fez', 100), leg('Uxda', 200)]} = {}) =>
  ({R: {legs}, L: legs[0], i: 0, kmIn: legs[0].km - toNext, toNext, engine, at, T: {km: legs[0].km - toNext, fuelLast, toLast, nextBorder}});
const noon = (() => { const s = sunAt(new Date(Date.UTC(2026, 5, 21, 12)), at.lat, at.lon); return s.rise + (s.set - s.rise) / 2; })();

test('lejos de todo, no dice nada; cerca, cada aviso con su texto y su clave', () => {
  fresh(); S.vehicle.speed = 60;
  assert.deepEqual(routeCues(ctx(), noon), []);
  const c = routeCues(ctx({toNext: 1.5, toLast: 12}), noon);
  assert.deepEqual(c.map(x => x.key), ['stop:0', 'fuel:90']);
  assert.deepEqual(c.map(x => x.item), ['next', 'fuel'], 'cada uno, del dato de Navegar del que sale');
  assert.equal(c[0].text, 'Llegas a Fez en 1,5 kilómetros.');
  assert.equal(c[1].text, 'Última gasolinera antes de la reserva en 12 kilómetros: Ziz.');
  assert.ok(CUE_KM.fuel >= 12 && CUE_KM.stop >= 1.5);
  // dos gasolineras sin nombre no comparten clave (la segunda también se dice)
  assert.notEqual(routeCues(ctx({toLast: 5, fuelLast: {km: 10}}), noon).find(x => x.item === 'fuel').key, routeCues(ctx({toLast: 5, fuelLast: {km: 300}}), noon).find(x => x.item === 'fuel').key);
  S.settings.units = 'imperial';
  assert.equal(routeCues(ctx({toNext: 1.6}), noon)[0].text, 'Llegas a Fez en 1,0 millas.');
  S.settings.units = 'metric';
});

test('sin gasolinera a la que llegar, lo dice; sin motor (bici), nada de combustible; en ferri, no «llegas»', () => {
  fresh(); S.vehicle.speed = 60;
  assert.deepEqual(routeCues(ctx({fuelLast: null, toLast: null}), noon).map(x => x.text), ['No llegas a ninguna gasolinera sin tocar la reserva.']);
  assert.deepEqual(routeCues(ctx({fuelLast: null, engine: false}), noon), []);
  assert.deepEqual(routeCues(ctx({toNext: 1, legs: [leg('Tánger', 100, 'ferry')]}), noon).filter(x => x.key.startsWith('stop')), []);
});

test('la frontera, a menos de los km, en este tramo o en otro', () => {
  fresh(); S.vehicle.speed = 60;
  const legs = [leg('Fez', 100), leg('Uxda', 10), leg('Tlemcen', 80)];
  // la frontera en el tramo 2: queda lo que falta de este (10) más el tramo 1 (10)
  const c = routeCues(ctx({toNext: 10, legs, nextBorder: {i: 2, to: 'DZ'}}), noon);
  assert.deepEqual(c.map(x => x.key), []);
  const d = routeCues(ctx({toNext: 4, legs, nextBorder: {i: 2, to: 'DZ'}}), noon);
  assert.equal(d.find(x => x.key === 'border:2').text, 'Frontera con Argelia en 14 kilómetros.');
  assert.ok(routeCues(ctx({toNext: 40, legs, nextBorder: {i: 0, to: 'DZ'}}), noon).every(x => x.key !== 'border:0'), 'en el tramo: hasta su final');
});

test('si no llegas con luz a la parada, lo dice', () => {
  fresh(); S.vehicle.speed = 50;
  const s = sunAt(new Date(Date.UTC(2026, 5, 21, 12)), at.lat, at.lon);
  const c = routeCues(ctx({toNext: 100}), s.set - 18e5);
  assert.deepEqual(c.map(x => x.text), ['No llegas con luz a Fez.']);
});
