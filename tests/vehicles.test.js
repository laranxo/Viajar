// Tipos de vehículo (js/vehicles.js) y su efecto en el cálculo. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S, defaultVehicle} from '../js/model.js';
import {compute, fuelEur} from '../js/calc.js';
import {VTYPES, FUELS, typePreset, routeProfile, fuelKey, isAwd, vehicleWarnings} from '../js/vehicles.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

test('cada tipo tiene valores típicos coherentes', () => {
  const keys = Object.keys(defaultVehicle());
  for (const [k, t] of Object.entries(VTYPES)) {
    const p = typePreset(k);
    assert.equal(p.type, k);
    assert.ok(FUELS[p.fuel], `${k}: combustible conocido`);
    assert.deepEqual(Object.keys(p).filter(f => !keys.includes(f)), [], `${k}: solo campos del vehículo`);
    if (p.tanks) assert.ok(p.tanks.every(x => x > 0) && p.reserve < p.tanks[0], `${k}: reserva menor que el depósito`);
    assert.equal(typeof t.awd, 'boolean');
    assert.deepEqual(Object.keys(t.v).filter(f => !['fuel', 'occupants'].includes(f)).sort(), Object.keys(VTYPES.camion.v).sort(), `${k}: los mismos campos que el resto`);
  }
});

test('perfil de ruta: camión por tipo, peso o altura; si no, turismo', () => {
  assert.equal(routeProfile({type: 'camion'}), 'hgv');
  assert.equal(routeProfile(typePreset('autocaravana')), 'car', '3,5 t y 3 m justos caben como turismo');
  assert.equal(routeProfile({...typePreset('autocaravana'), mma: 4250}), 'hgv');
  assert.equal(routeProfile({...typePreset('furgoneta'), height: 3.2}), 'hgv');
  assert.equal(routeProfile(typePreset('moto')), 'car');
});

test('combustible de texto libre → clave', () => {
  assert.deepEqual(['gasóleo', 'Diesel', '', undefined, 'gasolina 95', 'Petrol', 'gasoleo', 'gasolina'].map(fuelKey),
    ['gasoleo', 'gasoleo', 'gasoleo', 'gasoleo', 'gasolina', 'gasolina', 'gasoleo', 'gasolina']);
});

test('4x4: lo que diga el vehículo manda sobre su tipo', () => {
  assert.equal(isAwd({type: 'furgoneta', awd: null}), false);
  assert.equal(isAwd({type: 'furgoneta', awd: true}), true);
  assert.equal(isAwd({type: 'camion', awd: false}), false);
});

test('todos los países tienen precio de gasóleo y de gasolina, y el cálculo usa el del vehículo', () => {
  for (const c of Object.keys(DB.countries)) {
    const pl = {country: c};
    assert.notEqual(fuelEur(pl, 1, 'gasoleo').flag, 'supuesto', `${c}: gasóleo`);
    assert.notEqual(fuelEur(pl, 1, 'gasolina').flag, 'supuesto', `${c}: gasolina`);
  }
  const ma = {country: 'MA'};
  S.vehicle.fuel = 'gasolina';
  assert.equal(fuelEur(ma).eur, fuelEur(ma, 1, 'gasolina').eur);
  assert.notEqual(fuelEur(ma).eur, fuelEur(ma, 1, 'gasoleo').eur);
  S.vehicle.fuel = 'gasoleo';
});

test('sin 4x4, la ruta con pistas avisa en rojo; con gasolina por el Sáhara, aviso de dato dudoso', () => {
  const route = DB.routes.find(r => r.legs.some(l => l[2] === 'pista') && r.legs.some(l => /NKC|nuak/i.test(l[1])));
  assert.ok(route, 'hay una ruta base por Mauritania con pistas');
  const sc = newScenario(route);
  const has = (R, re) => R.warn.some(([, t]) => re.test(t));
  assert.ok(!has(compute(sc), /no es 4x4/), 'el Xeito es 4x4');
  Object.assign(S.vehicle, typePreset('coche'));
  const R = compute(sc);
  assert.ok(R.warn.some(([k, t]) => k === 'bad' && /no es 4x4/.test(t)));
  assert.ok(has(R, /gasolina puede faltar/));
  assert.deepEqual(vehicleWarnings({...S.vehicle, awd: true, fuel: 'gasoleo'}, R.legs, R.fuelGap), [], '4x4 de gasóleo: sin avisos');
  setState(null);
});
