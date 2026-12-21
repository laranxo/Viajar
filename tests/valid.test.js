// Pruebas de la validación de números (js/valid.js) y de lo que el modelo arregla al abrir. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry} from './helpers.mjs';
import {checkNum, validNum, repair, checkLatLon, VEHICLE, FACTOR, HYP, SETTINGS} from '../js/valid.js';
import {S, DB, journalScn, journal} from '../js/model.js';
import {defaultSettings, defaultVehicle} from '../js/defaults.js';
import {isEurope, isHome, usesEuro, startCountry} from '../js/countries.js';
import {compute, insuranceCost} from '../js/calc.js';
import {money} from '../js/journal.js';

test('checkNum: vacío, texto, coma decimal, enteros y rangos', () => {
  assert.deepEqual(checkNum('', {req: true}), {ok: false, msg: 'no puede quedar vacío'});
  assert.deepEqual(checkNum('  ', {}), {ok: true, v: null});
  assert.deepEqual(checkNum('', {empty: 0}), {ok: true, v: 0});
  assert.deepEqual(checkNum('abc', {}), {ok: false, msg: 'no es un número'});
  assert.deepEqual(checkNum('1e999', {}), {ok: false, msg: 'no es un número'});
  assert.deepEqual(checkNum('12,5', {min: 0}), {ok: true, v: 12.5});
  assert.deepEqual(checkNum(' 7 ', {}), {ok: true, v: 7});
  assert.deepEqual(checkNum('2.5', {int: true}), {ok: false, msg: 'tiene que ser un número entero'});
  assert.deepEqual(checkNum('-1', {min: 0}), {ok: false, msg: 'tiene que ser 0 o más'});
  assert.deepEqual(checkNum('0,05', {min: 0.1, max: 10}), {ok: false, msg: 'tiene que estar entre 0,1 y 10'});
  assert.deepEqual(checkNum('10', {min: 0.1, max: 10}), {ok: true, v: 10}, 'los límites valen');
  assert.deepEqual(checkNum(null, {}), {ok: true, v: null});
});

test('validNum y repair: solo cambian lo que no vale', () => {
  assert.ok(validNum(null, VEHICLE.weight), 'opcional sin dato');
  assert.ok(!validNum(null, VEHICLE.cons), 'obligatorio sin dato');
  assert.ok(!validNum('22', VEHICLE.cons), 'texto guardado en vez de número');
  assert.ok(!validNum(NaN, FACTOR));
  assert.ok(!validNum(null, HYP.extra), 'con valor de vacío, null no vale: es 0');
  const o = {cons: 0, reserve: 30, year: 1800, weight: null, occupants: 2.5, other: 'x'};
  assert.deepEqual(repair(o, VEHICLE, {cons: 22, occupants: 2, reserve: 50}).sort(), ['cons', 'occupants', 'year']);
  assert.deepEqual(o, {cons: 22, reserve: 30, year: null, weight: null, occupants: 2, other: 'x'});
  assert.deepEqual(repair(null, VEHICLE, {}), []);
});

test('los valores por defecto cumplen sus propias reglas', () => {
  const V = defaultVehicle(), st = defaultSettings();
  assert.deepEqual(repair(V, VEHICLE, {}), []);
  assert.deepEqual(repair(V.factors, Object.fromEntries(Object.keys(V.factors).map(k => [k, FACTOR])), {}), []);
  assert.deepEqual(repair(st, SETTINGS, {}), []);
  for (const h of Object.keys(st.hyp)) assert.deepEqual(repair(st.hyp[h], HYP, {}), [], h);
});

test('checkLatLon: 0 vale, fuera de rango o vacío no', () => {
  assert.deepEqual(checkLatLon('0', '0'), {ok: true, lat: 0, lon: 0});
  assert.deepEqual(checkLatLon(-90, 180), {ok: true, lat: -90, lon: 180});
  assert.equal(checkLatLon('90,1', '0').ok, false);
  assert.equal(checkLatLon('0', '-180.5').ok, false);
  assert.match(checkLatLon('', '3').msg, /^Latitud/);
  assert.match(checkLatLon('3', 'x').msg, /^Longitud/);
});

test('regiones: salida, UE y euro', () => {
  fresh();
  assert.deepEqual(Object.keys(DB.countries).filter(isHome).sort(), ['AD', 'ES', 'FR', 'PT']);
  for (const c of ['ES', 'PT', 'IT', 'GR', 'BG', 'HR', 'SI']) assert.ok(isEurope(c), c);
  for (const c of ['MA', 'TR', 'AL', 'ME', 'XK']) assert.ok(!isEurope(c), c);
  assert.ok(usesEuro('ME') && !isEurope('ME'), 'Montenegro usa el euro sin ser de la UE');
  assert.equal(usesEuro('ZZ'), true, 'país desconocido: euro (no se inventa comisión)');
});

test('seguro: en la UE (también Portugal y Grecia) cuesta 0; fuera, según la Carta Verde', () => {
  fresh();
  for (const c of ['PT', 'GR', 'BG']) assert.deepEqual(insuranceCost(c, 30).eur, 0, c);
  const ma = insuranceCost('MA', 30);
  assert.ok(ma.cv && ma.eur > 0);
  S.settings.greenCard = ['MA'];
  assert.equal(insuranceCost('MA', 30).eur, 0);
});

test('ferris: el precio cuenta para el país de fuera de la UE, vaya en el sentido que vaya', () => {
  fresh();
  const R = compute(S.scenarios[0]);
  const legs = R.legs.filter(r => r.l.terrain === 'ferry');
  assert.ok(legs.length >= 2, 'ida y vuelta');
  assert.ok(!R.byCountry.ES?.ferris, 'nada a España');
  assert.ok(Math.abs(R.byCountry.MA.ferris - legs.reduce((a, r) => a + r.ferryEur, 0)) < 1e-6);
});

test('journalScn y startCountry: el escenario del diario y su país de salida', () => {
  fresh();
  const [a] = S.scenarios, b = {...a, id: 'b', legs: [{a: 'GOA', b: 'TUN', terrain: 'ferry'}]};
  S.scenarios.push(b);
  assert.equal(journalScn(), a, 'sin escenario asociado, el activo');
  journal().scenario = 'b';
  assert.equal(journalScn(), b);
  assert.equal(startCountry(b), 'IT');
  assert.equal(startCountry(a), 'ES');
  assert.equal(startCountry({legs: [{a: 'NOEXISTE'}]}), 'ES');
  S.settings.nationality = 'FR';
  assert.equal(startCountry(null), 'FR');
  S.settings.nationality = 'AR';
  assert.equal(startCountry(null), 'ES', 'si tu país no está en la base, España');
});

test('money: ingresos aparte, apuntes sin importe fuera, presupuesto 0 o vacío = sin restante', () => {
  fresh();
  const E = [entry({eur: 10}), entry({eur: null}), entry({eur: 5, kind: 'ingreso', cat: 'venta'}), entry({eur: 2.5})];
  assert.deepEqual(money(E, 100), {spent: 12.5, earned: 5, balance: -7.5, left: 92.5});
  assert.equal(money(E, 0).left, null);
  assert.equal(money(E, '').left, null);
  assert.deepEqual(money([], 50), {spent: 0, earned: 0, balance: 0, left: 50});
});
