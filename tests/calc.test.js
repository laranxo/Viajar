// Pruebas del motor de cálculo (combustible y presupuesto). Ejecutar: npm test  (o node --test tests/)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {simulateFuel, compute, MIN_REFUEL_L, ferryPrice, insuranceCost} from '../js/calc.js';

const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
setState(null);
setBaseDB(db);

const A = {name: 'x', country: 'MA'};
const legs = l => l.map(liters => ({liters, A}));
const st = eur => ({eur, local: eur, cur: 'EUR', flag: 'confirmado'});
const totalBought = r => r.refuels.reduce((a, x) => a + x.liters, 0);

test('nunca baja de la reserva si hay dónde repostar', () => {
  const L = legs([200, 200, 200, 200]), stops = [st(1), st(1), st(1), st(1)];
  for (const mode of ['opt', 'llenar']) {
    const r = simulateFuel(L, stops, 500, 50, 100, mode);
    r.track.forEach(f => assert.ok(f >= 50 - 1e-9, `${mode}: ${f} l por debajo de la reserva`));
  }
});

test('conserva el combustible: inicial + comprado − consumido = final', () => {
  const L = legs([120, 300, 80, 260]), stops = [st(1.2), st(0.4), null, st(1.5)];
  const r = simulateFuel(L, stops, 500, 50, 150, 'opt');
  assert.equal(Math.round(150 + totalBought(r) - 760), Math.round(r.fuelEnd));
});

test('compra lo justo antes de una parada más barata', () => {
  const L = legs([100, 100, 100]), stops = [st(2), st(0.5), st(2)];
  const r = simulateFuel(L, stops, 500, 50, 60, 'opt');
  assert.equal(r.refuels[0].liters, 90); // 100 l hasta la barata + 50 de reserva − 60 que había
  assert.equal(r.refuels[1].eurL, 0.5);
});

test('no propone repostajes menores que el mínimo si se llega con margen', () => {
  const L = legs([100, 100]), stops = [st(1), st(1)];
  const r = simulateFuel(L, stops, 500, 50, 400, 'opt');
  assert.equal(r.refuels.length, 0);
  r.refuels.forEach(x => assert.ok(x.liters >= MIN_REFUEL_L));
});

test('no reposta donde no hay gasolinera (paradas null)', () => {
  const L = legs([100, 300, 100]), stops = [st(1), null, st(1)];
  const r = simulateFuel(L, stops, 500, 50, 50, 'opt');
  assert.ok(r.refuels.every(x => x.place === A));
  assert.ok(r.track[1] >= 50);
});

test('la estrategia optimizada no cuesta más que llenar siempre', () => {
  const L = legs([250, 300, 200, 350, 150]), stops = [st(1.4), st(0.3), st(1.1), st(0.2), st(1.6)];
  const opt = simulateFuel(L, stops, 500, 50, 100, 'opt'), fill = simulateFuel(L, stops, 500, 50, 100, 'llenar');
  const value = r => r.cost - r.fuelEnd * 1.6;
  assert.ok(value(opt) <= value(fill) + 1e-9);
});

test('todas las rutas base: presupuesto coherente y sin NaN', () => {
  for (const route of DB.routes) {
    const sc = newScenario(route);
    const [o, p, d] = ['opt', 'pro', 'des'].map(h => compute(sc, h));
    for (const r of [o, p, d]) {
      assert.ok(Number.isFinite(r.total) && r.total > 0, route.name);
      assert.ok(Number.isFinite(r.kmTotal) && r.kmTotal > 0, route.name);
    }
    assert.ok(o.total <= p.total + 1e-6 && p.total <= d.total + 1e-6, `${route.name}: optimista ≤ probable ≤ desfavorable`);
    assert.ok(p.fuelCompare.savingPct >= -1e-9, `${route.name}: el ahorro no puede ser negativo`);
  }
});

test('el consumo del vehículo cambia el coste de combustible', () => {
  const sc = newScenario(DB.routes.at(-1));
  const base = compute(sc).litersTotal;
  S.vehicle.cons *= 2;
  const doble = compute(sc).litersTotal;
  S.vehicle.cons /= 2;
  assert.ok(Math.abs(doble / base - 2) < 0.01);
});

test('varios vehículos: migra el antiguo y calcula con el activo', () => {
  setState({vehicle: {name: 'Antiguo', cons: 30}});
  assert.equal(S.vehicles.length, 1);
  assert.equal(S.vehicle.name, 'Antiguo');
  assert.ok(!('vehicle' in JSON.parse(JSON.stringify(S))), 'no se guarda duplicado');
  S.vehicles.push({...structuredClone(S.vehicles[0]), id: 'v2', name: 'Ligero', cons: 10});
  const sc = newScenario(DB.routes[0]);
  const heavy = compute(sc).litersTotal;
  S.vehicleId = 'v2';
  const light = compute(sc).litersTotal;
  assert.ok(Math.abs(heavy / light - 3) < 0.01);
  setState(JSON.parse(JSON.stringify(S)));
  assert.equal(S.vehicle.name, 'Ligero', 'el activo sobrevive a guardar y restaurar');
  setState(null);
});

test('ferri: escala por longitud y usa la tarifa de carga solo en desfavorable', () => {
  const f = {price_camper_from_eur: 140, ref_len: 7, freight: {per_lm: 100, fixed: 50}};
  const small = {length: 6, height: 2.8}, xeito = {length: 7.5, height: 3.5};
  assert.equal(ferryPrice(f, small).eur, 140);
  assert.equal(ferryPrice(f, xeito).eur, 150);
  assert.equal(ferryPrice(f, xeito, 'des').eur, 800);
  assert.equal(ferryPrice(f, small, 'des').eur, 140);
  assert.equal(ferryPrice({price_camper_from_eur: null}, xeito).eur, null);
});

test('seguro: por periodos y gratis si la Carta Verde cubre el país', () => {
  const st = {greenCard: []};
  const one = insuranceCost('MA', 20, st).eur, two = insuranceCost('MA', 45, st).eur;
  assert.ok(one > 0);
  assert.ok(Math.abs(two - 2 * one) < 1e-9, '45 días = 2 periodos de 30');
  assert.equal(insuranceCost('MA', 45, {greenCard: ['MA']}).eur, 0);
  assert.ok(insuranceCost('MR', 10, {greenCard: ['MR']}).eur > 0, 'en Mauritania la Carta Verde no vale');
  assert.equal(insuranceCost('LY', 10, st).eur, null);
});

test('gasolineras de OSM: gasóleo sí/no/desconocido', async () => {
  const {parseOsmFuel} = await import('../js/online.js');
  const pts = parseOsmFuel({elements: [
    {type: 'node', id: 1, lat: 20, lon: -16, tags: {name: 'A', 'fuel:diesel': 'yes'}},
    {type: 'way', id: 2, center: {lat: 21, lon: -16}, tags: {}},
    {type: 'node', id: 3, lat: 22, lon: -16, tags: {'fuel:diesel': 'no'}}
  ]}, '2026-12-11');
  assert.deepEqual(pts.map(p => [p.name, p.diesel]), [['A', 'sí'], ['Gasolinera (OSM)', '?']]);
});

test('ruta transahariana: detecta las gasolineras del Sáhara y el mayor tramo seco', () => {
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_TRANS')));
  const names = R.fuelGap.along.map(x => x.name);
  assert.ok(names.includes('Bir Gandouz') && names.includes('Bir Moghrein'));
  assert.ok(R.fuelGap.max.km > 0 && R.fuelGap.max.liters > 0);
});

test('clima: avisa de calor en verano y de harmattan en invierno en Mauritania', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_TRANS'));
  S.settings.start = '2027-06-01';
  const summer = compute(sc);
  assert.ok(summer.warn.some(([k, t]) => /calor/.test(t)), 'calor en junio');
  S.settings.start = '2026-12-15';
  const winter = compute(sc);
  assert.ok(winter.warn.some(([k, t]) => /Harmattan/.test(t)), 'harmattan en diciembre');
  assert.ok(winter.climate.some(st => st.stations.length));
});

test('trámites: cruces en orden con salida, seguro y moneda', async () => {
  const {crossings, steps} = await import('../js/formalities.js');
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_TRANS')));
  const xs = crossings(R.legs);
  assert.deepEqual(xs.slice(0, 2).map(x => `${x.from}>${x.to}`), ['ES>MA', 'MA>MR']);
  const mr = steps(xs[1], {nationality: 'ES', greenCard: ['MA'], dzEscort: true});
  const whos = mr.map(s => s.who);
  assert.ok(whos.includes('Aduana') && whos.includes('Seguro') && whos.includes('Dinero'));
  assert.ok(mr.find(s => s.key.endsWith('fx_out')).detail.includes('2.000 MAD'));
  assert.ok(mr.find(s => s.key.endsWith(':seg')).what.includes('seguro fronterizo'), 'en Mauritania no vale la Carta Verde');
});

test('gastos: cambio propio, del día con conexión y guardado sin ella', async () => {
  globalThis.navigator ??= {onLine: false};
  const {rateFor} = await import('../js/views/gastos.js').catch(() => ({}));
  if (!rateFor) return; // la vista usa el DOM al importar en algunos entornos
  const day = async () => ({MAD: 11.2});
  assert.deepEqual(await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD', rate: 10}, true, day), {rate: 10, rateKind: 'propio'});
  assert.deepEqual(await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD'}, true, day), {rate: 11.2, rateKind: 'del día'});
  assert.equal((await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD'}, false, day)).rateKind, 'pendiente');
});

import {defaultMaint, taskStatus, tripDue, applyPlan, interval} from '../js/maint.js';

test('mantenimiento: estado por km y aceite a la mitad con azufre', () => {
  const m = defaultMaint('H'); m.odo = 105000;
  const oil = m.tasks.find(t => t.id === 'aceite');
  oil.lastKm = 100000;
  assert.equal(interval(oil, m), 10000);
  assert.equal(taskStatus(oil, m).left, 5000);
  assert.equal(taskStatus(oil, m).st, 'ok');
  m.sulphur = true;
  assert.equal(taskStatus(oil, m).left, 0);
  assert.equal(taskStatus(oil, m).st, 'vencido');
  assert.equal(taskStatus(m.tasks.find(t => t.id === 'gasoil'), m).st, 'sindato');
});

test('mantenimiento: el plan R alarga los intervalos y el aviso cae en su tramo', () => {
  const m = defaultMaint('H'); applyPlan(m, 'R5');
  assert.equal(m.tasks.find(t => t.id === 'aceite').every, 40000);
  applyPlan(m, 'H'); m.odo = 50000;
  m.tasks.find(t => t.id === 'aceite').lastKm = 41000; // vence a los 1000 km
  const L = [{l: {terrain: 'autopista'}, km: 600, A: {name: 'A'}, B: {name: 'B'}}, {l: {terrain: 'autopista'}, km: 600, A: {name: 'B'}, B: {name: 'C'}}];
  const due = tripDue(m, L, '2027-01-10', new Date('2027-02-10'));
  assert.equal(due.length, 1);
  assert.equal(due[0].atKm, 1000);
  assert.equal(due[0].where, 'B → C');
});

import {tripNow, kmBefore} from '../js/trip.js';

test('en ruta: km hechos, gasolinera siguiente y aviso si no llegas', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_TRANS'));
  const R = compute(sc), usable = R.cap - S.vehicle.reserve;
  const T0 = tripNow(R, 0, R.cap, usable);
  assert.equal(T0.km, 0);
  assert.ok(T0.fuelNext && T0.toFuel > 0);
  const mid = Math.floor(R.legs.length / 2), T = tripNow(R, mid, S.vehicle.reserve, usable);
  assert.equal(T.km, kmBefore(R.legs, mid));
  assert.ok(Math.abs(T.km + T.left - R.kmTotal) < 1e-6);
  if (T.need > 0) assert.equal(T.fuelState, 'no'); // con solo la reserva no se llega a ningún sitio
});

import {realConsumption} from '../js/consumo.js';

test('consumo real de lleno a lleno, con repostaje parcial y por terreno', () => {
  const f = (odo, liters, full = true, terrain = null) => ({cat: 'combustible', date: 'd' + odo, odo, liters, full, terrain});
  const C = realConsumption([f(10000, 80), f(10300, 40, false, 'pista'), f(10500, 70, true, 'pista'), f(11000, 100, true, 'autopista'), {cat: 'vida', eur: 5}]);
  assert.equal(C.segments.length, 2);
  assert.equal(C.segments[0].km, 500);
  assert.equal(C.segments[0].liters, 110); // parcial + lleno
  assert.equal(C.segments[0].terrain, 'pista');
  assert.equal(Math.round(C.byTerrain.pista.l100), 22);
  assert.equal(Math.round(C.byTerrain.autopista.l100), 20);
  assert.equal(Math.round(C.overall.l100), 21);
});

import {countryData} from '../js/newcountry.js';
import {applyUserEdits, val} from '../js/model.js';

test('país añadido desde la app: el cálculo lee sus datos y deja pendiente lo vacío', () => {
  S.customCountries.SN = {name: 'Senegal', cur: 'XOF', region: 'usuario'};
  S.customData.push(...countryData('SN', 'XOF', 'ES', {
    'SN.combustible.gasoleo': '755', 'SN.seguros.coste': '50', 'SN.seguros.carta_verde': 'no', 'SN.visados.coste.ES': ''
  }, {name: 'prueba', url: '', type: 'E', date: '2026-12-11'}));
  applyUserEdits();
  assert.equal(DB.countries.SN.name, 'Senegal');
  assert.equal(val('SN.combustible.gasoleo'), 755);
  assert.equal(val('SN.seguros.carta_verde'), false);
  assert.equal(val('SN.visados.coste.ES'), null);
  assert.equal(insuranceCost('SN', 40, S.settings).periods, 2);
  delete S.customCountries.SN; S.customData = []; applyUserEdits();
});

import {chartData, summary, daysWithKm} from '../js/journal.js';
import {xlsx, crc32, colName} from '../js/xlsx.js';

test('diario: km por día, resumen por país y gráficos configurables', () => {
  const days = [{date: '2027-01-02', odo: 1300, country: 'MA', place: {kind: 'libre'}}, {date: '2027-01-01', odo: 1000, country: 'MA', place: {kind: 'camping'}}, {date: '2027-01-03', odo: 1500, country: 'MR', place: {kind: 'camping'}}];
  const E = [
    {date: '2027-01-01', kind: 'gasto', cat: 'combustible', country: 'MA', eur: 60, liters: 66, pay: 'efectivo'},
    {date: '2027-01-02', kind: 'gasto', cat: 'vida', country: 'MA', eur: 40, pay: 'tarjeta'},
    {date: '2027-01-03', kind: 'gasto', cat: 'vida', country: 'MR', eur: 100},
    {date: '2027-01-03', kind: 'ingreso', cat: 'trabajo', country: 'MR', eur: 50}
  ];
  assert.deepEqual(daysWithKm(days).map(d => d.km), [null, 300, 200]);
  const M = summary(E, days);
  assert.equal(M.spent, 200); assert.equal(M.earned, 50); assert.equal(M.balance, -150);
  assert.equal(M.km, 500); assert.equal(M.days, 3); assert.equal(M.cash, 60);
  assert.equal(M.nights.camping, 2);
  const ma = M.byCountry.find(x => x.c === 'MA');
  assert.equal(ma.km, 300); assert.equal(ma.perDay, 50); assert.equal(ma.fuelPerKm, 0.2); assert.equal(ma.l100, 22);
  const pct = chartData(E, days, {by: 'cat', kind: 'gasto', metric: 'pct'}, S.settings);
  assert.equal(Math.round(pct.find(r => r.label === 'Gastos de vida').v), 70);
  const bal = chartData(E, days, {by: 'day', kind: 'balance', metric: 'total'}, S.settings);
  assert.deepEqual(bal.map(r => r.v), [-60, -40, -50]);
  const perDay = chartData(E, days, {by: 'country', kind: 'gasto', metric: 'perDay'}, S.settings);
  assert.equal(perDay.find(r => r.label === 'Marruecos').v, 50);
});

test('excel: zip válido con CRC correcto y columnas A..ZZ', () => {
  assert.equal(crc32(new TextEncoder().encode('hello')).toString(16), '3610a686');
  assert.deepEqual([0, 25, 26, 701].map(colName), ['A', 'Z', 'AA', 'ZZ']);
  const z = xlsx([{name: 'Días', rows: [['a', 'b'], [1, 'x & <y>']]}]);
  assert.equal(new DataView(z.buffer).getUint32(0, true), 0x04034b50);
  assert.equal(new DataView(z.buffer).getUint32(z.length - 22, true), 0x06054b50);
});
