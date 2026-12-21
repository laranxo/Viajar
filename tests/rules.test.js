// Normas según el vehículo (js/rules.js): permiso, viñetas, zonas de bajas emisiones, alquiler y azufre. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {defaultVehicle} from '../js/defaults.js';
import {compute} from '../js/calc.js';
import {typePreset} from '../js/vehicles.js';
import {licenceWarnings, vignette, ruleWarnings} from '../js/rules.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));
const has = (w, re) => w.some(([, t]) => re.test(t));

test('permiso: B hasta 3.500 kg, C1 hasta 7.500, C por encima; caravana B96 o B+E', () => {
  assert.deepEqual(licenceWarnings(typePreset('autocaravana')), []);
  assert.ok(has(licenceWarnings({...typePreset('autocaravana'), mma: 4250}), /C1/));
  assert.ok(has(licenceWarnings({...typePreset('camion')}), /necesitas el C \(/));
  assert.deepEqual(licenceWarnings({...typePreset('caravana'), mma: 3500}), [], 'conjunto de 3.500 kg: vale el B');
  assert.ok(has(licenceWarnings({...typePreset('caravana'), mma: 4000}), /B96/));
  assert.ok(has(licenceWarnings({...typePreset('caravana'), mma: 4600}), /B\+E/));
  assert.deepEqual(licenceWarnings({...typePreset('caravana'), mma: 4600, trailer: 700}), [], 'caravana ligera');
});

test('viñetas: la más barata por días, la moto paga menos o nada y el pesado no tiene en Eslovenia', () => {
  const coche = typePreset('coche'), moto = typePreset('moto');
  assert.equal(vignette('SI', 3, coche).eur, 16);
  assert.equal(vignette('SI', 20, coche).eur, 32, 'un mes sale mejor que tres semanas');
  assert.equal(vignette('SI', 0, coche).eur, 16, 'de paso, una semana');
  assert.equal(vignette('SI', 10, moto).eur, 16);
  assert.equal(vignette('BG', 10, moto).eur, 0, 'las motos no pagan en Bulgaria');
  assert.deepEqual(vignette('SI', 5, defaultVehicle()), {eur: null, heavy: true});
  assert.equal(vignette('MA', 5, coche), null);
});

test('avisos de ruta: ZFE de Francia, alquiler fuera de la UE y azufre de Argelia para un diésel moderno', () => {
  const V = {...typePreset('autocaravana'), year: 2020, rental: true};
  const w = ruleWarnings(V, ['ES', 'FR', 'MA', 'DZ'], true);
  assert.ok(has(w, /Crit'Air/));
  assert.ok(w.some(([k, t]) => k === 'bad' && /alquiler/.test(t)));
  assert.ok(has(w, /Argelia: gasóleo con/));
  assert.ok(!has(ruleWarnings({...V, year: 2005, rental: false}, ['ES', 'FR', 'DZ'], false), /alquiler|Argelia: gasóleo/));
  assert.ok(!has(ruleWarnings({...V, rental: true}, ['ES', 'FR', 'IT'], false), /alquiler/), 'sin salir de la UE ni ferri');
  assert.ok(!has(ruleWarnings({...typePreset('pie'), rental: true}, ['ES', 'MA'], true), /alquiler/), 'a pie no hay vehículo de alquiler');
});

test('la viñeta entra en Peajes del presupuesto según el vehículo (Bulgaria, en la ruta de los Balcanes)', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_BALC_TR'));
  Object.assign(S.vehicle, typePreset('coche'));
  const coche = compute(sc).byCountry.BG?.peajes || 0;
  Object.assign(S.vehicle, typePreset('moto'));
  const moto = compute(sc).byCountry.BG?.peajes || 0;
  assert.ok(coche >= 10 && moto === 0, `coche ${coche} €, moto ${moto} €`);
  Object.assign(S.vehicle, typePreset('bici'));
  assert.equal(compute(sc).byCountry.BG?.peajes || 0, 0, 'la bici no paga viñeta');
  assert.equal(vignette('BG', 30, S.vehicle), null);
  assert.deepEqual(licenceWarnings({...S.vehicle, mma: 5000}), [], 'sin permiso de conducir');
  setState(null);
});

test('viñetas por pases: Austria por días, 10 días, 2 meses o año; Suiza solo anual, en francos pasados a euros', () => {
  const coche = typePreset('coche'), moto = typePreset('moto'), near = (a, b) => Math.abs(a - b) < 0.01;
  assert.equal(vignette('AT', 1, coche).eur, 9.6, 'de paso, la de un día');
  assert.equal(vignette('AT', 5, coche).eur, 12.8, 'la de 10 días sale mejor que 5 de un día');
  assert.ok(near(vignette('AT', 15, coche).eur, 25.6), 'dos de 10 días, mejor que la de 2 meses');
  assert.equal(vignette('AT', 40, coche).eur, 32);
  assert.equal(vignette('AT', 200, coche).eur, 106.8, 'la anual');
  assert.equal(vignette('AT', 3, moto).eur, 5.1);
  assert.ok(near(vignette('CH', 3, coche).eur, 40 / DB.data.find(d => d.id === 'CH.economia.fx_eur').value));
  assert.equal(vignette('CH', 3, moto).eur, vignette('CH', 300, coche).eur, 'una sola viñeta anual, también para motos');
  assert.equal(vignette('GB', 10, coche), null, 'el Reino Unido no tiene viñeta');
});

test('pesados: Suiza cobra la tasa por días (con mínimo y tope mensual) y Austria por km (no entra)', () => {
  const V = defaultVehicle(), fx = DB.data.find(d => d.id === 'CH.economia.fx_eur').value, near = (a, b) => Math.abs(a - b) < 0.01;
  const ch3 = vignette('CH', 3, V), ch20 = vignette('CH', 20, V), ch365 = vignette('CH', 365, V);
  assert.equal(ch3.heavy, 'time');
  assert.ok(near(ch3.eur, 25 / fx), 'mínimo de 25 CHF por pago');
  assert.ok(near(ch20.eur, 58.5 / fx), '20 días a 3,25 = 65 CHF: sale mejor un mes');
  assert.ok(near(ch365.eur, 650 / fx), 'un año: la anual (12 meses serían 702 CHF)');
  assert.deepEqual(vignette('AT', 5, V), {eur: null, heavy: true});
  const w = ruleWarnings(V, ['CH', 'AT'], false);
  assert.ok(has(w, /Suiza: .*tasa de pesados/));
  assert.ok(has(w, /Austria: .*por km/));
});

test('Suiza y Austria entran en Peajes del presupuesto de su ruta base, según el vehículo', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_ALPES')), fx = DB.data.find(d => d.id === 'CH.economia.fx_eur').value;
  Object.assign(S.vehicle, typePreset('coche'));
  let by = compute(sc).byCountry;
  assert.ok(Math.abs(by.CH.peajes - 40 / fx) < 0.01, `CH coche ${by.CH.peajes}`);
  assert.equal(by.AT.peajes, 12.8, '8 días: la de 10 días');
  setState(null);
  by = compute(sc).byCountry;  // el Xeito de ejemplo, de 10 t
  assert.ok(Math.abs(by.CH.peajes - 8 * 3.25 / fx) < 0.01, `CH pesado ${by.CH.peajes}`);
  assert.ok(!(by.AT?.peajes), 'Austria cobra por km: no entra');
  setState(null);
});
