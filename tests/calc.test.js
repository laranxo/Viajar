// Pruebas del motor de cálculo (combustible y presupuesto). Ejecutar: npm test  (o node --test tests/)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S, doubt, place} from '../js/model.js';
import {simulateFuel, compute, paintPass, MIN_REFUEL_L, ferryPrice, insuranceCost, parkPass, fuelEur} from '../js/calc.js';
import {legKm} from '../js/geo.js';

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

test('al pintar una pantalla el mismo escenario se calcula una vez; fuera, siempre de nuevo (A-14)', () => {
  const sc = newScenario(DB.routes.at(-1));
  assert.notEqual(compute(sc), compute(sc), 'fuera del pintado no recuerda');
  paintPass(true);
  try {
    assert.equal(compute(sc), compute(sc));
    assert.notEqual(compute(sc, 'opt'), compute(sc), 'cada hipótesis aparte');
  } finally { paintPass(false); }
  assert.notEqual(compute(sc), compute(sc));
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

test('ferri: vehículo alto usa la tarifa de vehículo alto si cabe por longitud', () => {
  const f = {price_camper_from_eur: 100, ref_len: 7, price_high_eur: 300, high_max_len: 10};
  const small = {length: 6, height: 2.8}, xeito = {length: 7.5, height: 3.5}, huge = {length: 12, height: 3.6};
  assert.equal(ferryPrice(f, small).eur, 100);
  assert.equal(ferryPrice(f, xeito).eur, 300);
  assert.equal(ferryPrice(f, xeito).how, 'alto');
  assert.ok(Math.abs(ferryPrice(f, huge).eur - 100 * 12 / 7) < 1e-9, 'más largo que la tarifa alta: escala la normal');
  assert.equal(ferryPrice({price_camper_from_eur: null, price_high_eur: 400, high_max_len: 10}, xeito).eur, 400);
  assert.equal(ferryPrice({price_camper_from_eur: null, price_high_eur: 400, high_max_len: 10}, small).eur, null);
});

test('datos: precio de hotel con fuente oficial en España y el resto de Europa por su nivel de precios (B-19)', () => {
  const hotel = c => db.data.find(x => x.id === `${c}.vida.hotel_noche`);
  for (const c of ['ES', 'FR', 'PT', 'IT', 'SI', 'HR', 'BG', 'GR', 'ME', 'AL', 'BA', 'MK', 'RS', 'TR', 'CH', 'AT', 'DZ', 'TN', 'LY', 'EG']) {
    assert.ok(hotel(c)?.value > 0 && hotel(c).source, c);
  }
  assert.equal(hotel('ES').source, 'ine_cth');
  assert.ok(hotel('CH').value > hotel('FR').value && hotel('FR').value > hotel('ES').value && hotel('ES').value > hotel('MK').value, 'orden de los niveles de precios');
});

test('datos: visados para pasaporte español, portugués, francés, italiano, alemán, británico y estadounidense (B-19)', () => {
  const v = id => db.data.find(x => x.id === id);
  for (const n of ['ES', 'PT', 'FR', 'IT', 'DE', 'GB', 'US']) {
    for (const c of ['MA', 'MR', 'DZ', 'TN', 'EG', 'AL', 'TR', 'MX']) assert.ok(v(`${c}.visados.coste.${n}`)?.source, `${c} ${n}`);
  }
  assert.equal(v('FR.visados.coste.DE').source, 'ue_libre', 'UE: libre circulación');
  assert.equal(v('FR.visados.dias_max.GB').value, 90, 'británicos: 90 días en Schengen');
  assert.equal(v('US.visados.coste.GB').value, 40, 'ESTA');
  assert.equal(v('CA.visados.coste.US').value, 0, 'EE. UU. a Canadá: sin eTA');
  assert.equal(v('US.visados.coste.US').value, 0, 'en su propio país: sin visado');
  assert.equal(v('ES.visados.visado.ES').value, 'No: es tu país');
  assert.equal(v('TR.visados.ventana.PT').value, 180);
  assert.equal(v('LY.visados.dias_max.FR').value, v('LY.visados.dias_max.ES').value, 'Libia: los días del mismo e-visa');
  for (const n of ['DE', 'GB', 'US']) assert.match(v(`RS.visados.visado.${n}`).notes, /policía/, `Serbia: registro, ${n}`);
  // en su propio país: ni coste ni aviso de visado pendiente
  const sc = newScenario(null), nat = S.settings.nationality;
  sc.legs = [{a: 'NYC', b: 'WDC', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; sc.days = {US: 10};
  S.settings.nationality = 'US';
  try { assert.ok(!compute(sc).warn.some(([, m]) => /visado/i.test(m)), 'EE. UU. con pasaporte de EE. UU.'); }
  finally { S.settings.nationality = nat; }
  S.settings.nationality = 'DE';
  try { assert.ok(compute(sc).warn.every(([, m]) => !/coste de visado/.test(m)), 'con ESTA para el alemán: sin pendientes'); }
  finally { S.settings.nationality = nat; }
});

test('datos: todos los ferris tienen precio para el Xeito salvo los sin salidas, y cada cifra con fuente', () => {
  const xeito = {length: 7.5, height: 3.5};
  const sin = db.ferries.filter(f => ferryPrice(f, xeito).eur == null).map(f => f.id);
  assert.deepEqual(sin.sort(), ['F_HKT_PUS', 'F_MOT_TNM'], 'Motril–Tánger sin salidas; Fukuoka–Busan sin tarifa publicada para coches');
  for (const f of db.ferries.filter(f => f.price_high_eur != null)) assert.ok(f.high_url && f.high_basis, f.id);
  for (const c of ['MR', 'DZ', 'TN', 'LY', 'EG']) assert.ok(db.data.find(x => x.id === `${c}.vida.comida_pp_dia`).value > 0, c);
  for (const x of db.data.filter(x => x.status !== 'pendiente')) assert.ok(x.source && x.source_name && x.consulted, x.id);
});

test('dato dudoso: contradictorio o fiabilidad baja, nunca si es tuyo o pendiente', () => {
  assert.equal(doubt({status: 'contradictorio', reliability: 'media'}), 'las fuentes se contradicen');
  assert.equal(doubt({status: 'estimado', reliability: 'baja'}), 'fiabilidad baja');
  assert.equal(doubt({status: 'estimado', reliability: 'media'}), '');
  assert.equal(doubt({status: 'usuario', reliability: 'baja'}), '');
  assert.equal(doubt({status: 'pendiente'}), '');
});

test('el cálculo avisa de cada dato dudoso que usa', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_MA_MR'));
  const avisos = compute(sc).warn.filter(([, t]) => t.startsWith('Dato dudoso')).map(([, t]) => t);
  assert.ok(avisos.some(t => t.includes('Mauritania') && t.includes('se contradicen')), 'gasóleo de Mauritania');
  assert.ok(avisos.some(t => t.includes('fiabilidad baja')));
});

test('seguro: por periodos y gratis si la Carta Verde cubre el país', () => {
  const st = {greenCard: []};
  const one = insuranceCost('MA', 20, st).eur, two = insuranceCost('MA', 45, st).eur;
  assert.ok(one > 0);
  assert.ok(Math.abs(two - 2 * one) < 1e-9, '45 días = 2 periodos de 30');
  assert.equal(insuranceCost('MA', 45, {greenCard: ['MA']}).eur, 0);
  assert.ok(insuranceCost('MR', 10, {greenCard: ['MR']}).eur > 0, 'en Mauritania la Carta Verde no vale');
  assert.ok(insuranceCost('LY', 20, st).periods === 2, 'Libia: periodos de 15 días');
});

test('gasolineras de OSM: gasóleo sí/no/desconocido', async () => {
  const {parseOsmFuel} = await import('../js/osmnet.js');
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

test('clima: lluvia, viento, sol y bochorno de NASA POWER en todas las estaciones', async () => {
  const {heatIndex, climateForStays, climateWarnings} = await import('../js/climate.js');
  for (const s of DB.climate) {
    assert.ok(s.power?.url && s.power.reliability, `${s.id} sin NASA POWER o sin fuente`);
    for (const k of ['prcp', 'rdays', 'wind', 'wdays', 'sun', 'td']) assert.equal(s.power[k].length, 12, `${s.id}.${k}`);
  }
  // tabla del NWS: 94 °F con 53 % de humedad ≈ 106 °F (41 °C); con aire seco el índice queda por debajo de la temperatura
  assert.ok(Math.abs(heatIndex(34.4, 23.5) - 41) < 1);
  assert.ok(heatIndex(43.8, 5) < 43.8);
  const at = (c, d1, d2, places) => climateForStays([{c, from: new Date(d1), to: new Date(d2)}], places);
  const nkc = at('MR', '2027-09-01', '2027-09-20', [{country: 'MR', lat: 18.08, lon: -15.98}]);
  const x = nkc[0].stations[0];
  assert.equal(x.s.id, 'C_NKC');
  assert.ok(x.rain && x.wind && x.sun && x.hi, 'datos del mes');
  assert.ok(climateWarnings(nkc, c => c).some(([, t]) => /bochorno en Nouakchott/.test(t)), 'bochorno en Nouakchott en septiembre');
  const sar = at('BA', '2027-11-01', '2027-11-30', [{country: 'BA', lat: 43.87, lon: 18.42}]);
  assert.ok(climateWarnings(sar, c => c).some(([, t]) => /mes lluvioso en Sarajevo/.test(t)), 'lluvia en Sarajevo en noviembre');
  const tam = at('DZ', '2027-07-01', '2027-07-31', [{country: 'DZ', lat: 22.79, lon: 5.52}]);
  assert.ok(!climateWarnings(tam, c => c).some(([, t]) => /bochorno/.test(t)), 'en el desierto seco no hay bochorno');
});

test('clima para planificar: estaciones de la Península, riesgos del mes, clima de una etapa y mejor mes para salir', async () => {
  const {stationFor, monthRisks, riskLevel, dayClimate, departureMonths, climateForStays, climateWarnings} = await import('../js/climate.js');
  for (const [c, lat, lon] of [['ES', 37.39, -5.98], ['PT', 38.72, -9.14], ['FR', 43.3, 5.37], ['AD', 42.51, 1.52], ['LY', 32.89, 13.19], ['EG', 30.04, 31.24]])
    assert.equal(stationFor({lat, lon})?.country, c, `estación en ${c}`);
  const svq = DB.climate.find(s => s.id === 'C_SVQ');
  assert.ok(monthRisks(svq, 6).some(([k]) => k === 'hot'), 'Sevilla en julio: calor');
  assert.equal(riskLevel(monthRisks(svq, 3)), 0, 'Sevilla en abril: nada');
  const d = dayClimate({lat: 31.1, lon: -4.0, country: 'MA'}, new Date('2027-07-15T12:00:00Z'));
  assert.equal(d.m, 6);
  assert.ok(d.risks.some(([k]) => k === 'hot'), 'Merzouga en julio: calor (estación de Errachidia)');
  assert.equal(dayClimate({lat: 40, lon: -40}, new Date()), null, 'sin estación cerca (en medio del Atlántico), sin clima');
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_TRANS')));
  const places = R.legs.filter(r => r.l.terrain !== 'ferry').flatMap(r => [r.A, r.B]);
  const M = departureMonths(R.cal, places, '2026-12-13', c => c);
  assert.deepEqual(M.map(x => x.m), [...Array(12).keys()]);
  assert.equal(M[11].start, '2027-12-01', 'diciembre ya empezado: el del año que viene');
  assert.equal(M[0].start, '2027-01-01');
  const jul = M[6], nov = M[10];
  assert.ok(jul.bad > nov.bad, 'el Sáhara en julio tiene más avisos graves que en noviembre');
  // mismo número que los avisos del viaje con esa fecha de salida
  const shift = new Date(jul.start + 'T12:00:00Z') - R.cal[0].from;
  const w = climateWarnings(climateForStays(R.cal.map(x => ({...x, from: new Date(+x.from + shift), to: new Date(+x.to + shift)})), places), c => c);
  assert.equal(w.filter(x => x[0] === 'bad').length, jul.bad);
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
  const {rateFor} = await import('../js/expenses.js'), {fxRate} = await import('../js/countries.js');
  const day = async () => ({MAD: 11.2});
  assert.deepEqual(await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD', rate: 10}, true, day), {rate: 10, rateKind: 'propio'});
  assert.deepEqual(await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD'}, true, day), {rate: 11.2, rateKind: 'del día'});
  assert.equal((await rateFor({date: '2026-12-01', country: 'MA', cur: 'MAD'}, false, day)).rateKind, 'pendiente');
  S.settings.fxMode = 'paralelo';
  try {
    assert.deepEqual(await rateFor({date: '2026-12-01', country: 'LY', cur: 'LYD'}, false, day), {rate: 9.1, rateKind: 'paralelo'});
    const usd = await rateFor({date: '2026-12-01', country: 'LY', cur: 'USD'}, false, day);
    assert.notEqual(usd.rateKind, 'paralelo', 'un visado en dólares no va al paralelo del dinar');
    assert.equal(usd.rate, fxRate('USD'));
  } finally { S.settings.fxMode = 'oficial'; }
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

import {tripNow, kmBefore, position, lastOdo, startOdo, fuelNow, FERRY_SLACK} from '../js/trip.js';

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

test('en ruta avanza con el cuentakilómetros: tramo, ferri y desvío', () => {
  const leg = (km, terrain = 'asfalto') => ({km, liters: km / 4, l: {terrain}});
  const legs = [leg(100), leg(200), leg(0, 'ferry'), leg(300)];
  const now = odo => ({odo, date: 'x'});
  assert.deepEqual(position(legs, {i: 0}, now(5000)), {i: 0, km: 0, auto: false, held: false}, 'sin cuentakilómetros de partida, a mano');
  assert.deepEqual(position(legs, {i: 1}, null), {i: 1, km: 100, auto: false, held: false});
  assert.equal(position(legs, {i: 0, odo: 1000}, now(1050)).i, 0);
  assert.equal(position(legs, {i: 0, odo: 1000}, now(1100)).i, 1, 'al completar los km del tramo pasa al siguiente');
  const port = position(legs, {i: 0, odo: 1000}, now(1300));
  assert.deepEqual([port.i, port.held], [2, false], 'en el puerto: el ferri');
  const near = position(legs, {i: 0, odo: 1000}, now(1300 + FERRY_SLACK - 1));
  assert.deepEqual([near.i, near.held], [2, true], 'cerca del puerto no lo da por cruzado, pero avisa');
  assert.equal(position(legs, {i: 0, odo: 1000}, now(1300 + FERRY_SLACK)).i, 3, 'lejos del puerto, cruzado');
  assert.equal(position(legs, {i: 2, odo: 1300}, now(1310)).i, 2, 'elegido a mano el ferri, se queda en él');
  // desvío: eliges el tramo 1 con el cuentakilómetros en 2000 y se cuenta desde ahí
  const d = position(legs, {i: 1, odo: 2000}, now(2150));
  assert.deepEqual([d.i, d.km], [1, 250]);
  assert.equal(position(legs, {i: 0, odo: 1000}, now(900)).km, 0, 'un cuentakilómetros menor no hace retroceder');
  assert.equal(position(legs, {i: 0, odo: 1000}, now(9000)).km, 600, 'no pasa de los km de la ruta');
});

test('cuentakilómetros del diario: el último, el de salida y los litros estimados', () => {
  const days = [{date: '2027-01-03', odo: 1500}, {date: '2027-01-01', odo: 1000}, {date: '2027-01-02', odo: null}, {date: '2027-01-04', odo: 1400}];
  assert.deepEqual(lastOdo(days), {odo: 1500, date: '2027-01-03'}, 'el mayor, aunque haya una fecha posterior con menos');
  assert.equal(lastOdo([{date: 'a'}]), null);
  assert.deepEqual(startOdo(days, '2027-01-03'), {odo: 1000, date: '2027-01-01'}, 'el último antes de salir');
  assert.deepEqual(startOdo(days, '2026-12-01'), {odo: 1000, date: '2027-01-01'}, 'sin días antes, el primero');
  const fill = odo => ({cat: 'combustible', full: true, odo});
  assert.equal(fuelNow({fuel: null}, [], {odo: 10}, 0.25, 400), null, 'sin datos, la simulación');
  assert.deepEqual(fuelNow({fuel: null}, [fill(1000), {cat: 'combustible', full: false, odo: 1200}], {odo: 1100}, 0.25, 400), {fuel: 400, odo: 1000, from: 'lleno', used: 25, liters: 375});
  assert.equal(fuelNow({fuel: 200, odo: 1050}, [fill(1000)], {odo: 1100}, 0.25, 400).liters, 187.5, 'a mano después del lleno: manda lo apuntado');
  assert.equal(fuelNow({fuel: 200, odo: 900}, [fill(1000)], {odo: 1000}, 0.25, 400).from, 'lleno', 'un lleno posterior manda');
  assert.equal(fuelNow({fuel: 200, odo: null}, [fill(1000)], {odo: 1000}, 0.25, 400).from, 'lleno', 'litros sin cuentakilómetros: el lleno con km es posterior');
  assert.equal(fuelNow({fuel: 50}, [], {odo: 1000}, 1, 400).liters, 50, 'sin cuentakilómetros no se descuenta nada');
});

test('en ruta a mitad de tramo: km, litros hasta la gasolinera y lo que queda', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_TRANS'));
  const R = compute(sc), usable = R.cap - S.vehicle.reserve;
  const i = R.legs.findIndex(r => r.l.terrain !== 'ferry' && r.km > 50), k0 = kmBefore(R.legs, i);
  const A = tripNow(R, i, R.cap, usable), B = tripNow(R, i, R.cap, usable, [], [], k0 + 40);
  assert.equal(B.km - A.km, 40);
  assert.ok(Math.abs(B.left - (A.left - 40)) < 1e-6);
  if (A.fuelNext === B.fuelNext && A.need != null) assert.ok(Math.abs(A.need - B.need - 40 * R.legs[i].liters / R.legs[i].km) < 1e-6, 'los litros del trozo hecho ya no hacen falta');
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
import {logNet, netState} from '../js/netlog.js';
import {docStatus, docWarnings} from '../js/docs.js';
import {packJournal, mergeJournal, dayFromExpense} from '../js/journal.js';
import {supplyNeeds, supplyWarnings, waterGaps, isWater, WATER_PP_DAY} from '../js/supplies.js';
import {safetyWarnings, LEVELS} from '../js/safety.js';
import {parseCsv, prepare, toEntries, parseDate, parseAmount, decimalSep, readXlsx} from '../js/importer.js';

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

test('conexiones: guarda el último acierto y el último fallo de cada servicio', () => {
  const live = {};
  logNet(live, 'fx', true);
  logNet(live, 'fx', false, 'HTTP 503');
  assert.equal(live.net.fx.ok, false); assert.ok(live.net.fx.okAt); assert.equal(live.net.fx.err, 'HTTP 503');
  logNet(live, 'fx', true);
  assert.equal(live.net.fx.ok, true); assert.equal(live.net.fx.err, 'HTTP 503', 'el último error se conserva para consultarlo');
});

test('conexiones: un respaldo caído con la principal en marcha y un 429 van en ámbar, con un motivo breve', () => {
  const live = {};
  assert.equal(netState(live.net, 'relief').state, 'none');
  logNet(live, 'relief', false, 'HTTP 429 (api.open-meteo.com)'); logNet(live, 'reliefAlt', true);
  let s = netState(live.net, 'relief');
  assert.equal(s.state, 'warn'); assert.match(s.why, /^No afecta: es el respaldo.*\(HTTP 429 \(api\.open-meteo\.com\)\)/);
  logNet(live, 'reliefAlt', false, 'HTTP 503');
  assert.match(netState(live.net, 'relief').why, /^Cupo gratuito agotado/, 'sin principal, el 429 sigue siendo un límite, no un fallo');
  assert.equal(netState(live.net, 'reliefAlt').state, 'fail', 'la principal caída sí es un fallo');
  logNet(live, 'meteo', false, 'HTTP 429 (api.open-meteo.com)');
  s = netState(live.net, 'meteo');
  assert.equal(s.state, 'warn'); assert.match(s.why, /se renueva solo/);
  logNet(live, 'meteo', false, 'Failed to fetch (api.open-meteo.com)');
  assert.deepEqual(netState(live.net, 'meteo'), {state: 'fail', why: 'Failed to fetch (api.open-meteo.com)'});
  logNet(live, 'meteo', true);
  assert.deepEqual(netState(live.net, 'meteo'), {state: 'ok', why: ''});
});

test('papeles: caducado, caduca antes de volver (con margen) y sin fecha', () => {
  const now = new Date('2027-01-01T12:00:00'), end = new Date('2027-03-01T12:00:00');
  assert.equal(docStatus({expires: '2026-12-01'}, end, now).st, 'vencido');
  assert.equal(docStatus({expires: '2027-02-01'}, end, now).st, 'viaje');
  assert.equal(docStatus({expires: '2027-06-01', margin: 6}, end, now).st, 'viaje', 'pasaporte sin 6 meses de margen');
  assert.equal(docStatus({expires: '2028-06-01', margin: 6}, end, now).st, 'ok');
  assert.equal(docStatus({}, end, now).st, 'sinfecha');
  assert.equal(docWarnings([{name: 'Pasaporte', expires: '2027-02-01'}, {name: 'ITV', expires: '2029-01-01'}], end, now).length, 1);
});

test('compartir diario: juntar dos veces no duplica y no borra lo propio', () => {
  const j = {id: 'jx', name: 'Viaje compartido'};
  const pkg = {type: 'xeito-diario', v: 1, journal: j, days: [{id: 'd1', date: '2027-01-01'}], entries: [{id: 'e1', eur: 10}, {id: 'e2', eur: 5}], cats: {u_a: 'Regalos'}};
  const before = S.expenses.length;
  assert.deepEqual(mergeJournal(pkg), {entries: 2, days: 1, journal: 'Viaje compartido'});
  assert.deepEqual(mergeJournal(pkg), {entries: 0, days: 0, journal: 'Viaje compartido'});
  assert.equal(S.expenses.length, before + 2);
  const back = packJournal('jx');
  assert.equal(back.entries.length, 2); assert.equal(back.days.length, 1);
  assert.throws(() => mergeJournal({type: 'otra-cosa'}));
  // el diario por defecto de un móvil con otra versión («My trip»): se guarda sin nombre y sale en tu idioma (C-05)
  assert.deepEqual(mergeJournal({type: 'xeito-diario', journal: {id: 'jy', name: 'My trip'}}), {entries: 0, days: 0, journal: 'Mi viaje'});
  assert.equal(S.journals.find(x => x.id === 'jy').name, '');
});

test('agua y víveres: días del tramo largo + 1 de margen, y aviso solo si pones lo que llevas', () => {
  const R = {fuelGap: {max: {from: 'Dajla', to: 'Nuadibú', km: 600}}, kmTotal: 3000, totalDays: 10};
  const N = supplyNeeds(R, {occupants: 2});
  assert.equal(N.days, 3); assert.equal(N.water, 2 * WATER_PP_DAY * 3); assert.equal(N.waterOk, null);
  assert.deepEqual(supplyWarnings(N), []);
  const M = supplyNeeds(R, {occupants: 2, water: 30, waterPP: 6, foodDays: 5});
  assert.equal(M.water, 36); assert.equal(M.waterOk, false); assert.equal(M.foodOk, true);
  assert.equal(supplyWarnings(M).length, 1);
  assert.equal(supplyNeeds({fuelGap: {}, kmTotal: 100, totalDays: 1}, {}), null);
  // sin puntos de agua, el agua usa el mismo tramo que los víveres
  assert.equal(N.w.km, 600); assert.equal(N.w.days, 3);
});

test('agua: el tramo más largo sin agua cuenta las fuentes junto a la ruta, no las lejanas ni las «no potable»', () => {
  // Dajla → Nuadibú en línea recta (sin trazado), sin pueblos en medio: solo valen la salida y la llegada
  const A = {name: 'Dajla', lat: 23.7, lon: -15.94, fuel: 'escaso'}, B = {name: 'Nuadibú', lat: 20.94, lon: -17.04, fuel: 'escaso'};
  const l = {a: 'VIL', b: 'NDB', terrain: 'pista'}, km = legKm(l).km;
  const R = [{l, A, B, km}];
  const along = [{name: 'Dajla', km: 0, sure: true}, {name: 'Nuadibú', km, sure: true}];
  const mid = (k, d = 0) => ({lat: A.lat + (B.lat - A.lat) * k, lon: A.lon + (B.lon - A.lon) * k + d});
  assert.equal(waterGaps(R, along, []).max.km, km);
  const pts = [{id: 'a', cat: 'agua', name: 'Fuente', svc: [], ...mid(0.5)}, {id: 'b', cat: 'agua', potable: 'no', svc: [], ...mid(0.25)},
    {id: 'c', cat: 'pernocta', svc: ['agua'], name: 'Camping', ...mid(0.75)}, {id: 'd', cat: 'agua', svc: [], ...mid(0.25, 0.5)}];
  assert.deepEqual(pts.map(isWater), [true, false, true, true]);
  const g = waterGaps(R, along, pts);
  assert.equal(g.sites, 2); // la «no potable» no cuenta y la que está a 50 km tampoco
  assert.equal(g.max.from, 'Dajla'); assert.equal(g.max.to, 'Fuente'); assert.ok(Math.abs(g.max.km - km / 2) < 5, g.max.km);
  // a la mitad del tramo por día: los víveres (todo el tramo) necesitan 2 días + 1; el agua (medio tramo), 1 + 1
  const M = supplyNeeds({fuelGap: {max: {from: 'Dajla', to: 'Nuadibú', km}}, waterGap: g, kmTotal: km, totalDays: 2}, {occupants: 2, water: 40});
  assert.equal(M.days, 3); assert.equal(M.w.days, 2); assert.equal(M.w.to, 'Fuente');
  assert.equal(M.water, 2 * WATER_PP_DAY * 2); assert.equal(M.waterOk, true);
  // un pueblo con gasolinera al final también es agua: sin la de la tabla, vale igual
  assert.equal(waterGaps([{...R[0], B: {...B, fuel: true}}], along.slice(0, 1), []).max.km, km);
});

test('seguridad MAEC: avisa del riesgo alto o extremo y de fichas cambiadas', () => {
  const sf = {LY: {worst: 'extremo', updated: '2026-11-16'}, MA: {worst: 'medio', updated: '2026-12-03'}, MR: {worst: 'alto', updated: '2025-11-19'}};
  assert.deepEqual(safetyWarnings(sf, ['MA']), []);
  assert.equal(safetyWarnings(sf, ['LY'])[0][0], 'bad');
  assert.equal(safetyWarnings(sf, ['MR'])[0][0], 'warn');
  assert.equal(safetyWarnings(sf, ['MA'], {MA: '2026-01-01'}).length, 1, 'ficha nueva desde la que viste');
  // tramo concreto desaconsejado: aviso rojo solo si la ruta pasa por alguno de sus lugares
  const pk = {PK: {worst: 'alto', updated: '2026-11-27', avoid: {places: ['ABT', 'GIL'], text: 'tramo'}}};
  assert.deepEqual(safetyWarnings(pk, ['PK'], {}, c => c, ['LHE', 'ISB']).map(([k]) => k), ['warn']);
  assert.deepEqual(safetyWarnings(pk, ['PK'], {}, c => c, ['ISB', 'GIL']).map(([k]) => k), ['bad', 'warn']);
  assert.match(safetyWarnings(pk, ['PK'], {}, c => c, ['GIL'])[0][1], /tramo/);
  assert.deepEqual(safetyWarnings(pk, ['PK']).map(([k]) => k), ['warn'], 'sin lugares, sin aviso de tramo');
  assert.ok(db.safety.MA.url.startsWith('https://www.exteriores.gob.es/'), 'cada ficha lleva su enlace');
  for (const x of Object.values(db.safety)) assert.ok(x.updated && x.consulted && x.summary && LEVELS[x.worst]);
});

test('importar: CSV de otra app, columnas adivinadas, fechas, importes y pago', () => {
  const t = parseCsv('﻿Date,Category,Amount,Currency,Note,Payment method,Country\n2025-03-01,Food,"-1.234,50",MAD,"pan, leche",Cash,Marruecos\n13/03/2025,Salary,300,EUR,,Card,\n,,,,\n');
  const P = prepare(t);
  assert.deepEqual(P.map, {date: 0, amount: 2, cur: 3, cat: 1, country: 6, notes: 4, pay: 5});
  const ctx = {countries: db.countries, cats: {combustible: 'Combustible'}, income: {trabajo: 'Trabajo'}, defCur: 'EUR'};
  const {entries, newCats} = toEntries(P.rows, P.map, ctx);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], {date: '2025-03-01', amount: 1234.5, cur: 'MAD', rate: null, cat: 'Food', catName: 'Food', kind: 'gasto', country: 'MA', city: '', notes: 'pan, leche', pay: 'efectivo'});
  assert.equal(entries[1].kind, 'ingreso', 'con negativos en el archivo, lo positivo es ingreso');
  assert.equal(entries[1].date, '2025-03-13');
  assert.deepEqual(newCats, ['Food']);
  assert.equal(parseDate(45415), '2024-05-03', 'número de serie de Excel');
  assert.equal(parseDate('3/25/2025'), '2025-03-25', 'mes/día cuando no cabe duda');
  assert.equal(parseAmount('1,234.56'), 1234.56);
  // B-11: separador por mayoría de la columna, paréntesis negativos y fechas que no existen
  assert.equal(decimalSep(['12,50', '1.200', '3,1']), ',');
  assert.equal(parseAmount('1.200', ','), 1200, 'mil doscientos en una hoja con coma decimal');
  assert.equal(parseAmount('1,200', '.'), 1200);
  assert.equal(parseAmount('(25,00)'), -25, 'entre paréntesis es negativo');
  assert.equal(decimalSep(['10', '20']), null);
  assert.equal(parseAmount('3.5', ','), 3.5, 'la columna solo decide en los dudosos: «3.5» es tres y medio');
  assert.equal(parseAmount('1.200.000', ','), 1200000);
  assert.equal(parseAmount('1.200', '.'), 1.2);
  // cada columna de cifras con su separador: «1.200» en la de euros es mil doscientos si la hoja usa coma
  const es = prepare(parseCsv('fecha;importe;moneda;eur\n2025-01-02;12,50;MAD;1.200\n2025-01-03;3,10;MAD;2,5\n'));
  assert.deepEqual(toEntries(es.rows, es.map, ctx).entries.map(e => +(e.amount / e.rate).toFixed(2)), [1200, 2.5]);
  assert.equal(parseDate('31/04/2026'), null, 'el 31 de abril no existe');
  assert.equal(parseDate('2026-13-01'), null);
  assert.equal(parseDate('29/02/2028'), '2028-02-29');
  const own = prepare(parseCsv('2025-01-02;MA;Fez;combustible;50;MAD;10.9;nota;gasto;efectivo'));
  assert.equal(own.rows.length, 1, 'CSV antiguo de la app sin cabecera');
  assert.equal(toEntries(own.rows, own.map, ctx).entries[0].cat, 'combustible');
});

test('importar: cabeceras en alemán y forma de pago en alemán', () => {
  const P = prepare(parseCsv('Datum;Betrag;Währung;Kategorie;Land;Ort;Notiz;Zahlungsart\n01.03.2025;12,50;EUR;Essen;Marokko;Fès;Brot;Bar\n02.03.2025;30;EUR;Essen;;;;Karte\n03.03.2025;5;EUR;Essen;;;;Überweisung\n04.03.2025;5;EUR;Essen;;;;Barclays\n'));
  assert.deepEqual(P.map, {date: 0, amount: 1, cur: 2, cat: 3, country: 4, city: 5, notes: 6, pay: 7});
  const ctx = {countries: db.countries, cats: {}, income: {}, defCur: 'EUR'};
  const {entries} = toEntries(P.rows, P.map, ctx);
  assert.deepEqual(entries.map(e => e.pay), ['efectivo', 'tarjeta', 'transferencia', 'otro'], '«Barclays» no es efectivo');
  assert.equal(entries[0].date, '2025-03-01');
  assert.equal(entries[0].amount, 12.5);
  const K = prepare(parseCsv('Datum;Betrag;Art\n2025-03-05;900;Einnahme\n'));
  assert.equal(toEntries(K.rows, K.map, ctx).entries[0].kind, 'ingreso', '«Art: Einnahme» es ingreso');
});

test('importar: cabeceras en italiano y forma de pago en italiano', () => {
  const P = prepare(parseCsv('Data;Importo;Valuta;Categoria;Paese;Città;Nota;Metodo di pagamento\n01/03/2025;12,50;EUR;Cibo;Marocco;Fès;Pane;Contanti\n02/03/2025;30;EUR;Cibo;;;;Carta\n03/03/2025;5;EUR;Cibo;;;;Bonifico\n04/03/2025;5;EUR;Cibo;;;;Satispay\n'));
  assert.deepEqual(P.map, {date: 0, amount: 1, cur: 2, cat: 3, country: 4, city: 5, notes: 6, pay: 7});
  const ctx = {countries: db.countries, cats: {}, income: {}, defCur: 'EUR'};
  const {entries} = toEntries(P.rows, P.map, ctx);
  assert.deepEqual(entries.map(e => e.pay), ['efectivo', 'tarjeta', 'transferencia', 'otro']);
  assert.equal(entries[0].date, '2025-03-01');
  assert.equal(entries[0].amount, 12.5);
  const K = prepare(parseCsv('Data;Spesa;Tipo\n2025-03-05;900;Entrata\n'));
  assert.equal(toEntries(K.rows, K.map, ctx).entries[0].kind, 'ingreso', '«Tipo: Entrata» es ingreso');
});

test('importar: lee un .xlsx (el que escribe la propia app) con textos y números', async () => {
  const zip = xlsx([{name: 'Gastos', rows: [['Fecha', 'Importe', 'País'], ['2025-02-01', 12.5, 'Túnez & co']]}]);
  const rows = await readXlsx(zip);
  assert.deepEqual(rows, [['Fecha', 'Importe', 'País'], ['2025-02-01', 12.5, 'Túnez & co']]);
});

test('gasto de camping rellena el día del diario sin pisar lo puesto a mano', () => {
  const days = [], id = () => 'n' + days.length;
  assert.equal(dayFromExpense(days, {journal: 'j', date: '2027-01-05', country: 'MA', amount: 120}, id), null, 'sin km ni noche no toca el diario');
  const d = dayFromExpense(days, {journal: 'j', date: '2027-01-05', country: 'MA', odo: 1200, sleep: 'camping', place: 'Camping Atlas', lat: 31.6, lon: -8}, id);
  assert.deepEqual(d.place, {name: 'Camping Atlas', kind: 'camping', lat: 31.6, lon: -8});
  assert.equal(d.odo, 1200);
  dayFromExpense(days, {journal: 'j', date: '2027-01-05', odo: 1150, sleep: 'libre', place: 'Otro'}, id);
  assert.equal(days.length, 1); assert.equal(d.odo, 1200, 'se queda el mayor del día'); assert.equal(d.place.kind, 'camping', 'no pisa la noche ya puesta');
  dayFromExpense(days, {journal: 'j', date: '2027-01-06', odo: 1400}, id);
  assert.deepEqual(daysWithKm(days).map(x => x.km), [null, 200]);
});

test('Italia, Balcanes y Turquía: datos con fuente y lugares, ferris y rutas coherentes', () => {
  const NEW = ['IT', 'SI', 'HR', 'BA', 'RS', 'ME', 'XK', 'AL', 'MK', 'BG', 'GR', 'TR'];
  for (const c of NEW) {
    assert.ok(DB.countries[c], `falta ${c}`);
    const own = DB.data.filter(x => x.country === c);
    for (const k of ['economia.fx_eur', 'combustible.gasoleo', 'seguros.carta_verde', 'vida.camping_noche']) assert.ok(own.some(x => `${x.category}.${x.key}` === k), `${c}: falta ${k}`);
    own.filter(x => x.status !== 'pendiente').forEach(x => assert.ok(x.source_name && x.consulted, `${x.id} sin fuente`));
  }
  const ids = new Set(DB.places.map(p => p.id));
  DB.places.forEach(p => assert.ok(DB.countries[p.country], `${p.id}: país ${p.country} desconocido`));
  DB.ferries.forEach(f => assert.ok(ids.has(f.from) && ids.has(f.to), f.id));
  DB.routes.forEach(r => r.legs.forEach(([a, b]) => assert.ok(ids.has(a) && ids.has(b), `${r.id}: ${a}-${b}`)));
  DB.borders.forEach(b => assert.ok(b.source_name && b.url, b.id));
});

test('UE: Italia de paso no cuenta; con días sí, sin visado ni seguro', () => {
  const sc = newScenario(DB.routes.find(r => r.id === 'R_TN'));
  assert.ok(!compute(sc).visited.includes('IT'), 'Génova solo es el puerto');
  sc.days.IT = 5;
  const R = compute(sc);
  assert.ok(R.visited.includes('IT'));
  assert.equal(R.byCountry.IT.visados || 0, 0);
  assert.equal(insuranceCost('GR', 40, {greenCard: []}).eur, 0, 'matrícula de la UE');
  assert.ok(R.byCountry.IT.vida > 0);
});

test('Balcanes y Turquía: seguro de Kosovo, Carta Verde en Serbia y aviso de antigüedad en Turquía', async () => {
  const xk = insuranceCost('XK', 45, {greenCard: []});
  assert.equal(xk.eur, 40, '2 meses de 20 €');
  assert.equal(insuranceCost('XK', 45, {greenCard: ['XK']}).eur, 40, 'la Carta Verde no vale en Kosovo');
  assert.equal(insuranceCost('RS', 45, {greenCard: ['RS']}).eur, 0);
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_BALC_TR')));
  assert.ok(['HR', 'ME', 'AL', 'MK', 'BG', 'TR', 'GR', 'IT'].every(c => R.visited.includes(c)));
  assert.ok(R.warn.some(([, t]) => t.startsWith('Turquía') && t.includes('límite de 20')), 'el Xeito es de 1999');
  const year = S.vehicle.year; S.vehicle.year = 2020;
  assert.ok(!compute(newScenario(DB.routes.find(r => r.id === 'R_BALC_TR'))).warn.some(([, t]) => t.includes('límite de 20')), 'un vehículo nuevo no avisa');
  S.vehicle.year = year;
  const {crossings, steps} = await import('../js/formalities.js');
  const xs = crossings(R.legs), st = {nationality: 'ES', greenCard: ['ME', 'AL'], dzEscort: false};
  const me = steps(xs.find(x => x.to === 'ME'), st), al = steps(xs.find(x => x.to === 'AL'), st);
  assert.ok(!me.some(s => s.key.endsWith('fx_in')), 'Montenegro usa euros');
  assert.ok(al.find(s => s.key.endsWith('fx_in')).what.includes('ALL'));
  assert.ok(al.find(s => s.key.endsWith(':seg')).what.includes('Carta Verde'));
  const rsxk = DB.borders.find(b => b.a === 'RS' && b.b === 'XK');
  assert.ok(rsxk.notes.includes('Serbia'));
});

test('mapas: cada zona cabe en el móvil, tiene país conocido y la suma cabe en una ejecución del workflow', () => {
  const cfg = JSON.parse(readFileSync(new URL('../tools/mapas.json', import.meta.url)));
  const zones = Object.entries(cfg.countries);
  for (const [k, z] of zones) {
    assert.ok((z.maxMB ?? cfg.maxMB) <= 95, `${k}: más de 95 MB es mucho para descargar y abrir en un móvil modesto`);
    assert.ok(DB.countries[z.country ?? k], `${k}: país ${z.country ?? k} desconocido (no saldría «en tu ruta»)`);
    const [w, s, e, n] = z.bbox;
    assert.ok(w < e && s < n && w >= -180 && e <= 180 && s >= -90 && n <= 90, `${k}: bbox mal ordenado (oeste,sur,este,norte)`);
  }
  // Los mapas van a Hugging Face (desde PR 17), no a GitHub Pages: el límite real es el tiempo del workflow (timeout-minutes).
  // Medido el 17-12-2026: las 21 primeras zonas de EE. UU. (hasta 90 MB, unos 1.600 MB) se recortaron en 5 minutos de 120,
  // y las 24 de Canadá y México (unos 1.000 MB) en otros pocos minutos; las 106 zonas (5.170 MB reales), en 12 minutos.
  // 14.000 MB de tope (la suma de los máximos, no lo que ocupan) cabe de sobra en el tiempo; el límite de verdad es el
  // espacio público gratis de Hugging Face, sin cifra fija: subir el tope solo al añadir países (2026-12-21, resto de Europa;
  // 2026-12-22, de 12.000 a 13.000 MB con India, Nepal y Pakistán, y a 14.000 con China, sin quitar zoom).
  const total = zones.reduce((a, [, z]) => a + (z.maxMB ?? cfg.maxMB), 0);
  assert.ok(total <= 14000, `${total} MB de mapas`);
});

test('Balcanes y Turquía: los datos dudosos avisan con «Dato dudoso»', () => {
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_BALC_TR')));
  assert.ok(R.warn.some(([, t]) => t.startsWith('Dato dudoso (las fuentes se contradicen): Turquía')));
  assert.ok(R.warn.some(([, t]) => t.startsWith('Dato dudoso (fiabilidad baja): Croacia')), 'camping ACSI');
});

test('recambios Iveco: cada ficha tiene fuente con URL y los 6 países del Norte de África tienen resumen', () => {
  for (const w of DB.workshops) {
    assert.ok(w.name && w.country && w.kind, w.id);
    assert.match(w.url, /^https:\/\//, w.id);
    assert.ok(w.source_name && w.consulted && w.reliability, w.id);
  }
  for (const c of ['MA', 'MR', 'DZ', 'TN', 'LY', 'EG']) {
    const x = DB.data.find(d => d.id === c + '.mantenimiento.iveco');
    assert.ok(x && x.value && x.url, c);
    assert.ok(DB.workshops.some(w => w.country === c), c);
  }
});

test('datos: comida, camping, seguro fronterizo y Iveco sin huecos en los 22 países, y lo inseguro avisa', () => {
  const ids = Object.keys(DB.countries);
  const val = id => DB.data.find(d => d.id === id);
  const casa = ['ES', 'FR', 'PT', 'AD'];  // sin resumen Iveco: red de casa (mira «Buscar en OpenStreetMap»)
  for (const c of ids) for (const k of ['vida.comida_pp_dia', 'vida.camping_noche', 'mantenimiento.iveco']) {
    if (k === 'mantenimiento.iveco' && casa.includes(c)) continue;
    const x = val(`${c}.${k}`);
    assert.ok(x && x.value != null && x.url, `${c}.${k}`);
  }
  for (const c of ['BA', 'RS', 'ME', 'MK', 'AL', 'TR', 'XK']) assert.ok(val(`${c}.seguros.coste`).value > 0, c);
  // fuentes viejas, de intermediarios o que no cuadran: «Dato dudoso»
  for (const id of ['RS.seguros.coste', 'ME.seguros.coste', 'TR.seguros.coste', 'LY.vida.camping_noche',
    'AD.vida.comida_pp_dia']) assert.ok(doubt(val(id)), id);
  // confirmados con fuente oficial el 16-12-2026: ya sin aviso
  for (const id of ['BA.seguros.coste', 'XK.vida.comida_pp_dia', 'DZ.aduanas.importacion']) {
    const x = val(id);
    assert.ok(x.value != null && x.url && x.status !== 'pendiente', id);
    // la cifra oficial de Kosovo es de 2022: avisa solo por antigua (B-30), no por la fuente
    assert.equal(!!doubt(x), !!x.data_date, id);
  }
  for (const c of ['SI', 'HR', 'BA', 'AL', 'MK', 'ME', 'XK']) assert.ok(DB.workshops.some(w => w.country === c && w.kind === 'oficial'), c);
  // Montenegro y Kosovo: concesionarios del buscador oficial de Iveco (Manu, 18-12-2026), ya sin «Dato dudoso»
  for (const c of ['ME', 'XK']) assert.ok(!doubt(val(`${c}.mantenimiento.iveco`)) && val(`${c}.mantenimiento.iveco`).url === 'https://dealerlocator.iveco.com', c);
  assert.deepEqual(DB.workshops.filter(w => w.country === 'ME' && w.brand === 'iveco').map(w => w.city).filter(x => x !== 'Todo el país'), ['Danilovgrad', 'Tivat']);
});

test('talleres de OpenStreetMap: tipo, marca del vehículo y enlace', async () => {
  const {parseOsmShops, brandQuery} = await import('../js/osmnet.js');
  const {brandOf} = await import('../js/brands.js');
  const json = {elements: [
    {type: 'node', id: 1, lat: 33, lon: -7, tags: {name: 'Garage Iveco Atlas', shop: 'truck_repair', phone: '+212 5'}},
    {type: 'way', id: 2, center: {lat: 34, lon: -6}, tags: {shop: 'car_parts', name: 'Pièces Poids Lourds'}},
    {type: 'node', id: 3, tags: {shop: 'truck_repair'}},
    {type: 'node', id: 4, lat: 35, lon: -5, tags: {shop: 'car', brand: 'Toyota', name: 'Auto Hall'}}
  ]};
  const iveco = brandOf({type: 'camion', make: 'Iveco Eurocargo'}, DB.brands);
  const w = parseOsmShops(json, 'MA', '2026-12-12', 'camion', iveco);
  assert.deepEqual(w.map(x => [x.kind, x.mark, x.country]), [['taller', 'Iveco', 'MA'], ['recambios', '', 'MA'], ['taller', '', 'MA']]);
  assert.match(w[0].notes, /nombre Iveco/);
  assert.equal(w[1].url, 'https://www.openstreetmap.org/way/2');
  // cualquier marca, también sin ficha: Toyota se reconoce por la etiqueta brand
  const toyota = brandOf({type: 'coche', make: 'Toyota Land Cruiser'}, DB.brands);
  assert.deepEqual(parseOsmShops(json, 'MA', '2026-12-12', 'coche', toyota).map(x => x.mark), ['', '', 'Toyota']);
  assert.match(brandQuery(toyota), /\["shop"\]\[~"\^\(name\|brand\|operator\)\$"~"\(\^\|\[ -\]\)\(toyota\)/);
  assert.equal(brandQuery(null), '');
  assert.deepEqual(parseOsmShops(json, 'MA').map(x => x.mark), ['', '', '']); // sin marca: nada marcado
});

test('talleres: aviso «Dato dudoso» con el motivo y el aviso concreto', async () => {
  const {doubtNote} = await import('../js/components.js');
  assert.equal(String(doubtNote({warning: 'Dos fuentes distintas', reliability: 'media'})), '<div class="warn">Dato dudoso. Dos fuentes distintas <button type="button" class="sm" data-fb="dato">⚑ ¿Sabes el bueno? Avisar</button></div>');
  assert.match(String(doubtNote({status: 'contradictorio'})), /Dato dudoso: las fuentes se contradicen\. Compruébalo/);
  assert.match(String(doubtNote({reliability: 'baja', warning: 'Llama antes.'})), /fiabilidad baja\. Llama antes\./);
  assert.equal(String(doubtNote({reliability: 'alta', status: 'confirmado'})), '');
  assert.equal(String(doubtNote({warning: 'x', status: 'usuario'})), '');
  assert.match(DB.workshops.find(w => w.id === 'W_EG_ARM').warning, /FAMCO/);
  assert.equal(DB.data.find(d => d.id === 'EG.mantenimiento.iveco').status, 'contradictorio');
});

test('gasóleo: todos los países de las rutas base tienen precio (ninguno supuesto)', () => {
  for (const route of DB.routes) {
    const R = compute(newScenario(route));
    R.refuels.forEach(x => assert.notEqual(x.flag, 'supuesto', `${route.id}: ${x.place.name} sin precio de gasóleo`));
  }
});

test('Reino Unido, Suiza y Austria: ficha completa con fuente, ferris y túnel, rutas base, mapas y seguro con la matrícula', async () => {
  const {isEurope} = await import('../js/countries.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'carreteras.peajes', 'vida.comida_pp_dia', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['GB', 'CH', 'AT']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`); }
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
    assert.ok(isEurope(c), `${c}: la matrícula de la UE vale como seguro`);
    assert.equal(insuranceCost(c, 30).eur, 0, `${c}: seguro sin coste extra`);
  }
  assert.equal(DB.countries.GB.region, 'resto_europa');
  assert.equal(DB.countries.AT.region, 'ue');
  assert.match(val('GB.visados.visado.ES').value, /pasaporte/, 'el DNI no vale en el Reino Unido');
  assert.equal(val('GB.visados.coste.ES').currency, 'GBP');
  // al Reino Unido solo se llega por mar o por el túnel, desde España y Francia
  const toGB = DB.ferries.filter(f => DB.places.find(p => p.id === f.to)?.country === 'GB').map(f => f.id).sort();
  assert.deepEqual(toGB, ['F_BIO_PME', 'F_CFR_PME', 'F_CQF_DVR', 'F_CQF_FOL', 'F_SDR_PME']);
  for (const id of ['R_GB', 'R_ALPES']) {
    const r = DB.routes.find(x => x.id === id);
    for (const [a, b] of r.legs) assert.ok(DB.places.find(p => p.id === a) && DB.places.find(p => p.id === b), `${id}: ${a}–${b}`);
  }
  const maps = JSON.parse(readFileSync(new URL('../tools/mapas.json', import.meta.url))).countries;
  const off = JSON.parse(readFileSync(new URL('../data/offline/index.json', import.meta.url)));
  for (const c of ['GB', 'CH', 'AT']) {
    assert.ok(Object.entries(maps).some(([k, z]) => (z.country || k) === c), `mapa detallado de ${c}`);
    assert.ok(off.some(z => z.zone === c), `mapa ligero de ${c}`);
  }
});

test('Alemania, Benelux, Dinamarca e Irlanda: ficha completa con fuente, Schengen salvo Irlanda, puentes y ferris en el presupuesto, mapas', async () => {
  const {isSchengen, isEU, EU_MEMBERS, FREE_MOVEMENT} = await import('../js/countries.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  const NEW = ['DE', 'BE', 'NL', 'LU', 'DK', 'IE'];
  const maps = JSON.parse(readFileSync(new URL('../tools/mapas.json', import.meta.url))).countries;
  const off = JSON.parse(readFileSync(new URL('../data/offline/index.json', import.meta.url)));
  for (const c of NEW) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`); }
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
    assert.equal(DB.countries[c].region, 'ue', c);
    assert.ok(isEU(c) && EU_MEMBERS.includes(c), `${c} en la UE`);
    assert.equal(insuranceCost(c, 30).eur, 0, `${c}: seguro sin coste extra`);
    assert.equal(isSchengen(c), c !== 'IE', `${c}: Schengen`);
    assert.ok(Object.entries(maps).some(([k, z]) => (z.country || k) === c), `mapa detallado de ${c}`);
    assert.ok(off.some(z => z.zone === c), `mapa ligero de ${c}`);
  }
  assert.equal(EU_MEMBERS.length, 27);
  assert.ok(FREE_MOVEMENT.includes('NO') && FREE_MOVEMENT.includes('IE'));
  assert.equal(DB.countries.DK.cur, 'DKK');
  assert.match(val('IE.visados.visado.ES').value, /^No/, 'Irlanda: sin visado para españoles');
  assert.match(val('IE.carreteras.peajes').value, /IZQUIERDA/);
  for (const id of ['R_CENTRO', 'R_IE']) {
    const r = DB.routes.find(x => x.id === id);
    for (const [a, b] of r.legs) assert.ok(place(a) && place(b), `${id}: ${a}–${b}`);
    assert.equal(r.legs[0][0], r.legs.at(-1)[1], `${id}: vuelve a donde empieza`);
  }
  const C = compute(newScenario(DB.routes.find(r => r.id === 'R_CENTRO')));
  assert.ok(C.cost.peajes > 0, 'el puente de Storebælt entra en peajes');
  assert.ok(C.cost.ferris > 0, 'el ferri Rødby–Puttgarden entra en ferris');
  // el puente de Storebælt cobra por el largo, no por la clase de Marruecos
  const {tollPrice} = await import('../js/vehicles.js');
  const sb = DB.tolls.find(x => x.a === 'AAR' && x.b === 'CPH');
  assert.equal(tollPrice(sb, {type: 'camper', length: 5.5, axles: 2}), 235);
  assert.equal(tollPrice(sb, {type: 'autocaravana', length: 7.5, axles: 2}), 645);
  assert.equal(tollPrice(sb, {type: 'autocaravana', length: 11, axles: 2}), 1020);
  assert.equal(tollPrice(sb, {type: 'moto', length: 2.2}), 125);
  assert.equal(DB.borders.find(b => b.a === 'FR' && b.b === 'DE').tmp_control.until, '2027-04-30', 'con dos controles, vale el que dura más');
  const I = compute(newScenario(DB.routes.find(r => r.id === 'R_IE')));
  assert.ok(I.cost.ferris > 0, 'los ferris Bilbao–Rosslare entran en ferris');
  assert.ok([...I.visited].includes('IE'), 'la ruta de Irlanda cuenta días en Irlanda');
});

test('Suecia, Finlandia, Noruega e Islandia: ficha con fuente, Noruega e Islandia fuera de la UE, Øresund, ferris y tasa islandesa en el presupuesto', async () => {
  const {isSchengen, isEU, isEurope} = await import('../js/countries.js');
  const {tollPrice} = await import('../js/vehicles.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'vida.libre', 'mantenimiento.iveco'];
  for (const c of ['SE', 'FI', 'NO', 'IS']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`); }
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
    assert.ok(isSchengen(c) && isEurope(c), `${c}: Schengen y matrícula de la UE como seguro`);
    assert.equal(isEU(c), ['SE', 'FI'].includes(c), `${c}: UE`);
    assert.equal(insuranceCost(c, 30).eur, 0, `${c}: seguro sin coste extra`);
  }
  assert.equal(DB.countries.NO.region, 'resto_europa');
  assert.deepEqual(['SE', 'NO', 'IS'].map(c => DB.countries[c].cur), ['SEK', 'NOK', 'ISK']);
  assert.ok(doubt(val('IS.combustible.gasoleo')), 'Islandia: las fuentes del gasóleo no coinciden');
  assert.ok(doubt(val('IS.mantenimiento.iveco')), 'Islandia: sin red Iveco verificada');
  const or = DB.tolls.find(x => x.a === 'CPH' && x.b === 'MAL');
  assert.deepEqual([4.8, 7.5, 12].map(length => tollPrice(or, {type: 'camper', length, axles: 2})), [470, 940, 1655]);
  const sey = DB.ferries.find(x => x.id === 'F_HIR_SEY');
  assert.ok(sey.price_high_eur === 1171 && /noviembre/.test(sey.season), 'Smyril Line: camper alto con su precio y sin barcos en invierno');
  for (const id of ['R_NORTE', 'R_IS']) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${id}: ${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, `${id}: tramos seguidos`); });
    assert.equal(r.legs[0][0], r.legs.at(-1)[1], `${id}: vuelve a donde empieza`);
  }
  const N = compute(newScenario(DB.routes.find(r => r.id === 'R_NORTE')));
  assert.ok(['SE', 'FI', 'NO'].every(c => [...N.visited].includes(c)));
  assert.ok(N.cost.peajes > 0 && N.cost.ferris > 0, 'puentes daneses y de Øresund, y ferris Estocolmo–Turku y Kristiansand–Hirtshals');
  const I = compute(newScenario(DB.routes.find(r => r.id === 'R_IS')));
  assert.ok(I.cost.ferris > 1000, `dos travesías a Islandia: ${I.cost.ferris}`);
  assert.ok(I.cost.aduanas > 100, `tasa por km de Islandia: ${I.cost.aduanas}`);
  // Tasa islandesa según el vehículo y los días (island.is); más de 3,5 t o de 30 días, dato dudoso
  const {icelandKmFee} = await import('../js/rules.js');
  assert.deepEqual(icelandKmFee({type: 'autocaravana', mma: 3500}, 10), {isk: 13900, doubt: false});
  assert.deepEqual(icelandKmFee({type: 'autocaravana', mma: 3500}, 25), {isk: 24325, doubt: false});
  assert.deepEqual(icelandKmFee({type: 'moto'}, 15), {isk: 12450, doubt: false});
  assert.deepEqual(icelandKmFee({type: 'camion', mma: 9000}, 21), {isk: 46130, doubt: true});
  assert.equal(icelandKmFee({type: 'bici'}, 21), null, 'sin motor no paga');
  // Ferri Estocolmo–Turku: un vehículo alto nunca paga menos que el camper «desde»
  const tku = DB.ferries.find(x => x.id === 'F_STH_TKU');
  assert.ok(tku.price_high_eur >= tku.price_camper_from_eur);
  for (const f of DB.ferries) if (f.price_high_eur != null && f.price_camper_from_eur != null) assert.ok(f.price_high_eur >= f.price_camper_from_eur, f.id);
  // Gasóleo de Suecia y Dinamarca: el Weekly Oil Bulletin lo da en euros, aunque allí se pague en coronas
  for (const c of ['SE', 'DK']) {
    const d = val(`${c}.combustible.gasoleo`), F = fuelEur({country: c}, 1, 'diesel');
    assert.equal(d.currency, 'EUR'); assert.equal(F.cur, 'EUR'); assert.ok(Math.abs(F.eur - d.value) < 1e-9, `${c}: ${F.eur} €/l`);
  }
});

test('Polonia, Chequia, Eslovaquia, Hungría y bálticos: ficha con fuente, viñetas por días, autopistas polacas con precio de moto y rutas base', async () => {
  const {isSchengen, isEU} = await import('../js/countries.js');
  const {tollPrice} = await import('../js/vehicles.js');
  const {vignette} = await import('../js/rules.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['PL', 'CZ', 'SK', 'HU', 'LT', 'LV', 'EE']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`); }
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
    assert.ok(isSchengen(c) && isEU(c), `${c}: UE y Schengen`);
  }
  assert.deepEqual(['PL', 'CZ', 'HU', 'SK'].map(c => DB.countries[c].cur), ['PLN', 'CZK', 'HUF', 'EUR']);
  const car = {type: 'autocaravana', mma: 3500}, moto = {type: 'moto'}, truck = {type: 'camion', mma: 9000, axles: 2};
  // Chequia: 10 días = 300 CZK; motos gratis; más de 3,5 t, peaje por km fuera del presupuesto
  assert.ok(Math.abs(vignette('CZ', 10, car).eur - 300 / 24.5) < 0.01);
  assert.equal(vignette('CZ', 3, moto), null);
  assert.deepEqual(vignette('CZ', 3, truck), {eur: null, heavy: true});
  // Eslovaquia: autocaravanas de cualquier peso con viñeta; los matriculados como camión de más de 3,5 t, por km
  const bigCamper = {type: 'autocaravana', mma: 9000};
  assert.equal(vignette('SK', 30, bigCamper).eur, 17.1);
  assert.deepEqual(vignette('SK', 30, truck), {eur: null, heavy: true});
  assert.equal(vignette('SK', 30, {type: 'camion', mma: 3500}).eur, 17.1);
  // Hungría: D2 por encima de 3,5 t (también camper: cuenta el peso, no el tipo), más la U si lleva remolque
  assert.ok(Math.abs(vignette('HU', 10, truck).eur - 10040 / 365.7) < 0.01 && vignette('HU', 10, truck).heavy === 'time');
  assert.ok(Math.abs(vignette('HU', 10, {...truck, trailer: 1500}).eur - (10040 + 6900) / 365.7) < 0.01, 'D2 + U del remolque');
  assert.ok(Math.abs(vignette('HU', 10, {type: 'caravana', mma: 3500, trailer: 1300}).eur - 6900 / 365.7) < 0.01, 'coche con caravana: solo D1');
  assert.ok(!vignette('HU', 10, {type: 'camper', mma: 3500}).heavy, 'camper de 3,5 t: D1');
  // Polonia: más de 3,5 t, aviso de e-TOLL por km
  assert.deepEqual(vignette('PL', 5, truck), {eur: null, heavy: true});
  assert.ok(Math.abs(vignette('HU', 1, moto).eur - 2770 / 365.7) < 0.01);
  assert.equal(vignette('PL', 5, car), null, 'Polonia: sin viñeta');
  const a2 = DB.tolls.find(x => x.a === 'BLN' && x.b === 'WAW');
  assert.deepEqual([{type: 'coche'}, {type: 'camper', axles: 2}, moto, {type: 'camion', axles: 3}].map(V => tollPrice(a2, V)), [138, 247, 78, 247]);
  for (const id of ['R_ESTE', 'R_BALTICO']) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${id}: ${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, `${id}: tramos seguidos`); });
    assert.equal(r.legs[0][0], r.legs.at(-1)[1], `${id}: vuelve a donde empieza`);
  }
  const E = compute(newScenario(DB.routes.find(r => r.id === 'R_ESTE')));
  assert.ok(['CZ', 'PL', 'SK', 'HU'].every(c => [...E.visited].includes(c)));
  assert.ok(E.cost.peajes > 0, 'viñetas y la A4 de Cracovia en peajes');
  const B = compute(newScenario(DB.routes.find(r => r.id === 'R_BALTICO')));
  assert.ok(['PL', 'LT', 'LV', 'EE', 'FI'].every(c => [...B.visited].includes(c)));
  assert.ok(B.cost.ferris > 0, 'ferris Tallin–Helsinki, Turku–Estocolmo y Rødby–Puttgarden');
  // la A2 polaca del tramo Berlín–Varsovia se cuenta en Polonia, no en Alemania
  assert.ok(B.byCountry.PL.peajes > 0 && !B.byCountry.DE?.peajes, 'peaje de la A2 en Polonia');
});

test('Rumanía, Moldavia, Chipre, Malta y microestados: ficha con fuente, rovinieta y viñeta moldava, ferris a Malta y Chipre y ruta base', async () => {
  const {isSchengen, isEU, isEurope} = await import('../js/countries.js');
  const {vignette, ruleWarnings} = await import('../js/rules.js');
  const {stayLimits} = await import('../js/calc.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['RO', 'MD', 'CY', 'MT', 'LI', 'MC', 'SM']) {
    for (const k of keys) {
      if (k === 'economia.fx_eur' && ['MC', 'SM'].includes(c)) continue; // euro: sin cambio
      const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`);
    }
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
  }
  assert.ok(['RO', 'CY', 'MT'].every(isEU) && !['MD', 'LI', 'MC', 'SM'].some(isEU));
  assert.ok(isSchengen('RO') && isSchengen('MT') && isSchengen('LI') && !isSchengen('CY') && !isSchengen('MD'));
  // Mónaco y San Marino: sin controles con Francia e Italia (dentro para la frontera y los 90/180)
  assert.ok(isSchengen('MC') && isSchengen('SM'));
  for (const [a, b] of [['FR', 'MC'], ['IT', 'SM']]) assert.equal(DB.borders.find(x => [x.a, x.b].sort().join() === [a, b].sort().join())?.schengen, 'interior', `${a}-${b}`);
  // Moldavia fuera de la Carta Verde automática de la UE: pregunta por la Carta Verde y, si no la cubre, seguro de frontera (sin precio)
  assert.ok(!isEurope('MD'));
  assert.equal(insuranceCost('MD', 10, {greenCard: ['MD']}).eur, 0);
  assert.equal(insuranceCost('MD', 10, {greenCard: []}).how, 'pendiente');
  // 90 días en 180 con pasaporte español y 180 días del vehículo
  const cal = [{c: 'MD', n: 60, from: new Date(2027, 0, 1)}, {c: 'MD', n: 60, from: new Date(2027, 3, 1)}];
  const lim = stayLimits('MD', 'ES', {MD: 120}, cal);
  assert.ok(lim.winOver && !lim.visaOver && lim.imax === 180, 'dos estancias de 60 días en 4 meses pasan de 90');
  assert.ok(['LI', 'MC', 'SM'].every(c => doubt(val(`${c}.combustible.gasoleo`))), 'microestados: el gasóleo del vecino, como dato dudoso');
  assert.ok(doubt(val('MD.vida.comida_pp_dia')), 'Moldavia: comida con el nivel de Rumanía, dudoso');
  // Rumanía: 10 días 30 RON; motos gratis; más de 3,5 t, por km
  const car = {type: 'autocaravana', mma: 3500}, moto = {type: 'moto'}, truck = {type: 'camion', mma: 9000, axles: 2};
  assert.ok(Math.abs(vignette('RO', 10, car).eur - 30 / 5.3497) < 0.01);
  assert.equal(vignette('RO', 10, moto), null);
  assert.deepEqual(vignette('RO', 3, truck), {eur: null, heavy: true});
  assert.equal(vignette('MD', 20, car).eur, 12, 'Moldavia: 20 días = tres semanas (12 €), más barato que el mes (16 €)');
  assert.equal(vignette('MD', 20, {type: 'caravana', mma: 3500, trailer: 1300}).eur, 24, 'Moldavia: el remolque paga otra viñeta');
  assert.deepEqual(vignette('MD', 20, truck), {eur: 12, heavy: 'doubt'}, 'más de 3,5 t: la de coche, como dato dudoso');
  assert.ok(ruleWarnings(truck, ['MD'], false).some(([, x]) => /3[.,]?500/.test(x) && /Moldavia/.test(x)), 'aviso de viñeta de pesado sin precio');
  for (const id of ['F_PZL_VLT', 'F_PIR_LMS']) assert.ok(DB.ferries.find(x => x.id === id)?.price_camper_from_eur > 0, id);
  const r = DB.routes.find(x => x.id === 'R_RUMANIA');
  r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
  assert.equal(r.legs[0][0], r.legs.at(-1)[1], 'vuelve a donde empieza');
  const R = compute(newScenario(r));
  assert.ok(['RO', 'MD', 'HU'].every(c => [...R.visited].includes(c)));
  assert.ok(R.cost.peajes > 0, 'rovinieta, viñetas húngara, austriaca y moldava');
});

test('Japón y Corea del Sur: ficha con fuente, peajes por km según la clase, motos fuera de las autopistas coreanas, ferris y ruta base', async () => {
  const {isSchengen, isEU} = await import('../js/countries.js');
  const {tollPrice} = await import('../js/vehicles.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['JP', 'KR']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'asia');
    assert.ok(!isEU(c) && !isSchengen(c));
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
  }
  assert.equal(val('JP.aduanas.cpd').value, 'Necesario');
  assert.equal(val('JP.seguros.carta_verde').value, false);
  assert.ok(doubt(val('JP.seguros.coste')), 'el seguro japonés de un mes es una estimación: dato dudoso');
  // Peajes: turismo, clase 2 (×1,2) y 3 (×1,65) en Japón; en Corea, las motos no pagan porque no pueden ir por autopista
  const jp = DB.tolls.find(x => x.a === 'KYO' && x.b === 'OSA'), kr = DB.tolls.find(x => x.a === 'GJU' && x.b === 'SEL');
  assert.equal(jp.classes[0], Math.round((150 + 24.6 * 50) * 1.1 / 10) * 10, 'fórmula de NEXCO con 50 km');
  assert.ok(jp.classes[0] < jp.classes[1] && jp.classes[1] < jp.classes[2] && jp.moto < jp.classes[0]);
  assert.equal(tollPrice(kr, {type: 'moto'}), 0);
  assert.equal(tollPrice(kr, {type: 'coche'}), kr.classes[0]);
  // Japón por la MMA (NEXCO): autocaravana de 3,5 t como turismo, camión de 6 t ×1,2, el Xeito (10 t) ×1,65, 4 ejes ×2,75
  assert.deepEqual([{type: 'autocaravana', mma: 3500, axles: 2}, {type: 'camion', mma: 6000, axles: 2}, {type: 'camion', mma: 10000, axles: 2}, {type: 'camion', mma: 20000, axles: 4}]
    .map(V => tollPrice(jp, V)), jp.classes);
  // Corea por ejes: 3 ejes clase 3, 4 ejes clase 4, 5 o más clase 5
  assert.deepEqual([3, 4, 6].map(axles => tollPrice(kr, {type: 'camion', mma: 20000, axles})), kr.classes.slice(2));
  // las autopistas de tres clases (Marruecos, Polonia) no cambian con 4 ejes
  const a2 = DB.tolls.find(x => x.a === 'BLN' && x.b === 'WAW');
  assert.equal(tollPrice(a2, {type: 'camion', mma: 20000, axles: 4}), a2.cost);
  assert.equal(DB.ferries.find(x => x.id === 'F_AOJ_HKD').ref_len, 6);
  assert.equal(DB.ferries.find(x => x.id === 'F_HKT_PUS').price_camper_from_eur, null, 'Fukuoka–Busan: sin tarifa publicada para coches');
  const r = DB.routes.find(x => x.id === 'R_JAPON_COREA');
  r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
  assert.equal(r.legs[0][0], r.legs.at(-1)[1], 'vuelve a Yokohama, donde llega el barco');
  for (const [a, b, t] of r.legs) if (t !== 'ferry') assert.ok(DB.tolls.some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)), `peaje ${a}–${b}`);
  const R = compute(newScenario(r));
  assert.ok(['JP', 'KR'].every(c => [...R.visited].includes(c)));
  assert.ok(R.cost.peajes > 0 && R.cost.ferris > 0);
});

test('Cáucaso: Georgia, Armenia y Azerbaiyán con fuente, sin Carta Verde, fronteras cerradas con Azerbaiyán y ruta base', async () => {
  const {isSchengen, isEU, isEurope} = await import('../js/countries.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['GE', 'AM', 'AZ']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'ruta_seda');
    assert.ok(!isEU(c) && !isSchengen(c) && !isEurope(c), `${c}: fuera de Europa, la app pregunta por la Carta Verde`);
    assert.equal(val(`${c}.seguros.carta_verde`).value, false);
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
  }
  assert.equal(val('GE.visados.dias_max.ES').value, 365);
  assert.equal(val('AM.visados.ventana.ES').value, 365, 'Armenia: 180 días por año');
  assert.equal(val('AZ.visados.coste.ES').value, 26, 'visado electrónico estándar (evisa.gov.az)');
  assert.ok(doubt(val('GE.combustible.gasoleo')), 'gasóleo georgiano de marzo con subidas del 60 %: dato dudoso');
  assert.equal(val('AZ.seguros.coste').status, 'pendiente', 'sin fuente del seguro azerí: no se inventa');
  const border = (a, b) => DB.borders.filter(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)).map(x => x.status);
  assert.deepEqual(border('TR', 'GE'), ['abierta']);
  assert.deepEqual(border('GE', 'AM'), ['abierta']);
  for (const [a, b] of [['GE', 'AZ'], ['AM', 'AZ'], ['TR', 'AM'], ['TR', 'AZ']]) assert.deepEqual(border(a, b), ['cerrada'], `${a}-${b}`);
  const r = DB.routes.find(x => x.id === 'R_CAUCASO');
  r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
  assert.equal(r.legs[0][0], r.legs.at(-1)[1], 'vuelve a Ankara');
  assert.ok(!r.legs.flatMap(([a, b]) => [a, b]).some(p => place(p).country === 'AZ'), 'no entra en Azerbaiyán: fronteras terrestres cerradas');
  const R = compute(newScenario(r));
  assert.ok(['TR', 'GE', 'AM'].every(c => [...R.visited].includes(c)));
  assert.ok(R.cost.seguros > 0 && R.cost.aduanas > 0, `seguros georgiano y armenio, impuesto ecológico armenio: ${JSON.stringify(R.cost)}`);
});

test('Asia central: cinco países con fuente, Turkmenistán solo en tránsito, drones prohibidos en Uzbekistán y ruta base desde Almaty', async () => {
  const {isEurope} = await import('../js/countries.js');
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['KZ', 'UZ', 'KG', 'TJ', 'TM']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'ruta_seda');
    assert.ok(!isEurope(c), `${c}: fuera de Europa, la app pregunta por la Carta Verde`);
    assert.equal(val(`${c}.seguros.carta_verde`).value, false);
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
  }
  assert.equal(val('TM.visados.dias_max.ES').value, 5, 'Turkmenistán: visado de tránsito de 5 días');
  assert.ok(doubt(val('KG.visados.visado.ES')), 'la ficha del MAEC de Kirguistán se contradice (30 o 60 días): dato dudoso');
  assert.ok(val('TM.aduanas.coste').value > 100, 'tasas de entrada del vehículo en Turkmenistán');
  assert.equal(droneRule('UZ').k, 'ban');
  for (const id of ['C_ALA', 'C_BIS', 'C_TAS', 'C_BHK', 'C_DYU', 'C_ASB']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  // el cambio cruzado con el tenge: 1 EUR = 496,17 KZT y 100 UZS = 3,81 KZT
  assert.equal(val('UZ.economia.fx_eur').value, Math.round(496.17 / 3.81 * 100));
  const r = DB.routes.find(x => x.id === 'R_ASIA_CENTRAL');
  r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
  assert.equal(r.legs[0][0], r.legs.at(-1)[1], 'vuelve a Almaty');
  assert.ok(!r.legs.flatMap(([a, b]) => [a, b]).some(p => ['TJ', 'TM'].includes(place(p).country)), 'sin Tayikistán (fronteras) ni Turkmenistán (tránsito)');
  const R = compute(newScenario(r));
  assert.ok(['KZ', 'KG', 'UZ'].every(c => [...R.visited].includes(c)));
  assert.ok(!R.warn.some(([k]) => k === 'bad'), JSON.stringify(R.warn.filter(([k]) => k === 'bad')));
});

test('India, Nepal y Pakistán: datos con fuente, aviso del MAEC sobre el Karakórum, Wagah cerrada y rutas base', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['IN', 'NP', 'PK']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'subcontinente');
    assert.equal(val(`${c}.seguros.carta_verde`).value, false, `${c} no está en la Carta Verde`);
  }
  assert.equal(DB.safety.PK.worst, 'alto');
  assert.match(DB.safety.PK.summary, /Abbottabad y Gilgit/, 'el tramo desaconsejado, a la vista');
  for (const c of ['IN', 'NP']) assert.equal(DB.safety[c].worst, 'alto', `${c}: zonas que el MAEC pide evitar, con aviso en el plan`);
  // la rupia nepalí va atada a la india
  assert.ok(Math.abs(val('NP.economia.fx_eur').value - 1.6 * val('IN.economia.fx_eur').value) < 0.01);
  assert.equal(DB.borders.find(x => x.a === 'IN' && x.b === 'PK').status, 'cerrada', 'Wagah, cerrada desde 2025');
  const taftan = DB.borders.find(x => x.a === 'IR' && x.b === 'PK');
  assert.ok(taftan.status === 'restringida' && doubt(taftan), 'Taftan: Baluchistán, absolutamente desaconsejado');
  assert.equal(droneRule('PK').k, 'banPk');
  assert.equal(droneRule('IN').k, 'ban');
  for (const id of ['C_DEL', 'C_JAI', 'C_VNS', 'C_KTM', 'C_PKR', 'C_LHE', 'C_ISB', 'C_GIL']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  const avoid = R => R.warn.filter(([k, txt]) => k === 'bad' && /Abbottabad y Gilgit/.test(txt));
  for (const id of ['R_RAJASTAN', 'R_NEPAL', 'R_KARAKORUM']) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
    const R = compute(newScenario(r));
    // el único aviso rojo: el tramo del Karakórum que el MAEC desaconseja, y solo en la ruta que pasa por él
    assert.deepEqual(R.warn.filter(([k]) => k === 'bad'), avoid(R), JSON.stringify(R.warn.filter(([k]) => k === 'bad')));
    assert.equal(avoid(R).length, id === 'R_KARAKORUM' ? 1 : 0, `${id}: aviso del tramo Abbottabad–Gilgit`);
    assert.ok(R.warn.some(([k, txt]) => k === 'warn' && /zonas de riesgo alto/.test(txt)), `${id}: aviso del MAEC en el plan`);
    assert.ok(R.total > 0, id);
  }
  assert.deepEqual(compute(newScenario(DB.routes.find(x => x.id === 'R_NEPAL'))).visited, ['IN', 'NP']);
  const rutas = JSON.parse(readFileSync(new URL('../data/rutas.json', import.meta.url)));
  for (const l of ['es', 'en', 'fr', 'de', 'it']) assert.match(rutas.routes.R_KARAKORUM.summary[l], /Abbottabad.*Gilgit/, `${l}: el aviso del MAEC abre la ficha`);
});

test('Rusia, Bielorrusia y Ucrania: datos con fuente, avisos del MAEC, sanciones de la UE, fronteras y sin rutas', async () => {
  const {droneRule} = await import('../js/drones.js');
  const {PET_LISTED} = await import('../js/pets.js');
  const val = id => DB.data.find(d => d.id === id);
  for (const c of ['RU', 'BY', 'UA']) {
    assert.equal(DB.countries[c].region, 'este', c);
    for (const k of ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
      'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco']) {
      const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`);
    }
    assert.ok(val(`${c}.vida.camping_noche`).value > 0, `${c}: acampada sin precio cero`);
    assert.match(DB.safety[c].summary, /MAEC/, `${c}: aviso de Exteriores`);
    assert.ok(!DB.routes.some(r => r.legs.some(([a, b]) => [a, b].some(id => DB.places.find(p => p.id === id)?.country === c))), `${c}: sin rutas`);
  }
  assert.equal(DB.safety.RU.worst, 'alto');
  assert.equal(DB.safety.BY.worst, 'medio');
  assert.equal(DB.safety.UA.worst, 'extremo');
  assert.match(DB.safety.UA.summary, /bajo ninguna circunstancia/);
  for (const c of ['RU', 'BY']) assert.match(val(`${c}.aduanas.importacion`).notes, /833\/2014/, `${c}: sanción de la UE a los coches`);
  assert.equal(val('RU.seguros.carta_verde').value, false, 'Rusia ya no está en la Carta Verde');
  const border = (a, b) => DB.borders.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  for (const [a, b] of [['FI', 'RU'], ['EE', 'RU'], ['BY', 'UA'], ['RU', 'UA']]) assert.equal(border(a, b).status, 'cerrada', `${a}-${b}`);
  for (const [a, b] of [['PL', 'UA'], ['LT', 'RU'], ['BY', 'RU']]) assert.equal(border(a, b).status, 'restringida', `${a}-${b}`);
  assert.equal(droneRule('RU').k, 'ban');
  assert.ok(PET_LISTED.includes('RU') && PET_LISTED.includes('BY') && !PET_LISTED.includes('UA'), 'Ucrania pide la prueba de anticuerpos de la rabia');
  const world = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url)));
  const at = (lat, lon) => world.find(c => c.p.some(poly => { let k = false; for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [poly[i], poly[i + 1], poly[j], poly[j + 1]];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) k = !k; } return k; }))?.iso;
  assert.equal(at(54.71, 20.51), 'RU', 'Kaliningrado es Rusia');
  S.customPlaces.push({id: 'U_MSK', name: 'Moscú', country: 'RU', lat: 55.75, lon: 37.62, type: 'ciudad'});
  const ru = newScenario({id: 'x', name: 'x', legs: [['WAW', 'U_MSK', 'autopista']], days: {PL: 2, RU: 5}});
  assert.ok(compute(ru).warn.some(([k, txt]) => k === 'bad' && /833\/2014/.test(txt)), 'aviso rojo de las sanciones de la UE en el plan');
  S.customPlaces.pop();
  assert.equal(at(44.95, 34.1), 'UA', 'Crimea es Ucrania (España y el MAEC)');
});

test('Resto de Oriente Medio: datos con fuente, avisos del MAEC visibles, fronteras y sin rutas', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const ME = ['KW', 'QA', 'BH', 'LB', 'IL', 'IQ', 'SY', 'YE'];
  for (const c of ME) {
    assert.equal(DB.countries[c].region, 'oriente_medio', c);
    for (const k of ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'seguros.carta_verde', 'carreteras.peajes',
      'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco']) {
      const x = val(`${c}.${k}`); assert.ok(x && x.value != null && /^https:\/\//.test(x.url), `${c}.${k}`);
    }
    assert.ok(val(`${c}.vida.camping_noche`).value > 0, `${c}: acampada sin precio cero`);
    assert.ok(doubt(val(`${c}.vida.camping_noche`)), `${c}: el hotel como cota de la acampada es dato dudoso`);
    assert.match(DB.safety[c].summary, /MAEC/, `${c}: aviso de Exteriores`);
    assert.ok(!DB.routes.some(r => r.legs.some(([a, b]) => [a, b].some(id => DB.places.find(p => p.id === id)?.country === c))), `${c}: sin rutas`);
  }
  for (const c of ['KW', 'QA', 'BH']) assert.equal(DB.safety[c].worst, 'alto', `${c}: aplazar el viaje`);
  for (const c of ['LB', 'IL', 'IQ', 'SY', 'YE']) assert.equal(DB.safety[c].worst, 'extremo', `${c}: desaconsejado`);
  assert.match(DB.safety.YE.summary, /bajo cualquier circunstancia/);
  for (const id of ['IQ.visados.visado.ES', 'LB.aduanas.importacion', 'IQ.aduanas.importacion', 'YE.combustible.gasoleo']) assert.ok(doubt(val(id)), `${id}: dato dudoso`);
  const border = (a, b) => DB.borders.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  for (const [a, b] of [['IL', 'LB'], ['IL', 'SY'], ['SA', 'YE'], ['OM', 'YE']]) assert.equal(border(a, b).status, 'cerrada', `${a}-${b}`);
  for (const [a, b] of [['JO', 'IL'], ['TR', 'IQ'], ['JO', 'SY'], ['SY', 'LB'], ['KW', 'IQ']]) assert.equal(border(a, b).status, 'restringida', `${a}-${b}`);
  for (const [a, b] of [['SA', 'QA'], ['SA', 'BH']]) assert.equal(border(a, b).status, 'abierta', `${a}-${b}`);
  assert.equal(droneRule('LB').k, 'lb');
  assert.equal(val('IL.seguros.carta_verde').value, true, 'Israel está en la Carta Verde');
});

test('China: datos con fuente, solo con agencia y guía (aviso en el plan), pasos restringidos y rutas de ejemplo', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  for (const k of ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'aduanas.coste',
    'seguros.carta_verde', 'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco']) {
    const x = val(`CN.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `CN.${k}`);
  }
  assert.ok(val('CN.vida.camping_noche').value > 0, 'acampada sin precio cero');
  const ids = DB.places.map(p => p.id);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'cada lugar con su id: uno repetido mezcla países y distancias');
  assert.match(val('CN.aduanas.importacion').value, /agencia china/);
  assert.ok(doubt(val('CN.aduanas.coste')), 'coste de agencia: dato dudoso');
  assert.match(DB.safety.CN.summary, /guía va contigo todo el viaje/, 'el aviso del guía, a la vista');
  for (const x of DB.borders.filter(x => x.a === 'CN' || x.b === 'CN')) assert.equal(x.status, 'restringida', `${x.a}-${x.b}: solo con agencia`);
  assert.equal(droneRule('CN').k, 'cn');
  for (const id of ['C_KHG', 'C_PEK', 'C_XIY', 'C_CTU', 'C_KMG']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  const len = S.vehicle.length;
  for (const id of ['R_CHINA_PAMIR', 'R_CHINA_MEKONG']) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
    S.vehicle.length = 5;
    let R = compute(newScenario(r));
    assert.ok(R.warn.some(([k, txt]) => k === 'warn' && /agencia china/.test(txt)), `${id}: aviso de agencia y guía`);
    assert.ok(!R.warn.some(([, txt]) => /menos de 6 m/.test(txt)), `${id}: un vehículo de 5 m no avisa del largo`);
    assert.ok(R.total > 0, id);
    S.vehicle.length = 7.5;
    R = compute(newScenario(r));
    assert.ok(R.warn.some(([k, txt]) => k === 'warn' && /7,5 m/.test(txt)), `${id}: aviso del permiso temporal para menos de 6 m`);
    if (id === 'R_CHINA_MEKONG') {
      const toll = R.legs.filter(l => l.toll > 0);
      assert.equal(toll.length, 6, 'peaje en los seis tramos de autopista china');
      assert.ok(toll.every(l => l.A.country === 'CN'), 'peajes en China');
    }
    S.vehicle.length = 6; // la furgoneta de serie mide 6 m justos: el permiso es para menos de 6 m
    assert.ok(compute(newScenario(r)).warn.some(([, txt]) => /menos de 6 m/.test(txt)), `${id}: 6 m justos también avisa`);
  }
  S.vehicle.length = len;
  const rutas = JSON.parse(readFileSync(new URL('../data/rutas.json', import.meta.url)));
  for (const id of ['R_CHINA_PAMIR', 'R_CHINA_MEKONG']) for (const l of ['es', 'en', 'fr', 'de', 'it']) assert.match(rutas.routes[id].summary[l], /^[A-ZÀ-Ü ]+:/, `${id} ${l}: empieza por el aviso de la agencia`);
});

test('Sudeste asiático: datos con fuente, avisos del MAEC, Vietnam e Indonesia sin ruta, Tailandia–Camboya cerrada y rutas base', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  const SEA = ['TH', 'MY', 'LA', 'KH', 'VN', 'ID'];
  for (const c of SEA) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'sudeste_asiatico');
    assert.equal(val(`${c}.seguros.carta_verde`).value, false, `${c} no está en la Carta Verde`);
    const camp = val(`${c}.vida.camping_noche`);
    assert.ok(camp.status === 'pendiente' || camp.value > 0, `${c}: acampada sin precio cero (calc lo tomaría por gratis)`);
    assert.ok(DB.safety[c]?.url.startsWith('https://www.exteriores.gob.es/'), `${c}: ficha del MAEC`);
  }
  for (const c of ['TH', 'KH', 'ID']) assert.equal(DB.safety[c].worst, 'alto', `${c}: zonas que el MAEC pide evitar, con aviso en el plan`);
  for (const c of ['TH', 'KH']) assert.match(DB.safety[c].summary, /frontera entre Tailandia y Camboya/);
  assert.match(DB.safety.VN.summary, /no reconoce el permiso de conducir internacional español/, 'Vietnam: no se puede conducir, a la vista');
  assert.match(val('TH.aduanas.importacion').value, /FVP/);
  assert.equal(DB.borders.find(x => x.a === 'TH' && x.b === 'KH').status, 'cerrada', 'Tailandia–Camboya, cerrada');
  assert.equal(DB.borders.find(x => x.a === 'LA' && x.b === 'KH').status, 'abierta', 'a Camboya se entra desde Laos');
  assert.ok(doubt(val('LA.aduanas.importacion')) && doubt(val('KH.aduanas.importacion')), 'Carnet en Laos y Camboya: dato de viajeros de 2014');
  assert.equal(droneRule('TH').k, 'th');
  assert.equal(droneRule('VN').k, 'vn');
  for (const id of ['C_KUL', 'C_BKK', 'C_CNX', 'C_LPQ', 'C_VTE', 'C_PNH', 'C_REP', 'C_HAN', 'C_CGK']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  const ids = ['R_MALASIA_TAILANDIA', 'R_TAILANDIA_LAOS', 'R_LAOS_CAMBOYA'];
  for (const r of DB.routes) for (const c of ['VN', 'ID']) assert.ok(!(c in (r.days || {})), `${r.id}: sin ruta base por ${c}`);
  for (const id of ids) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
    const R = compute(newScenario(r));
    assert.ok(!R.warn.some(([k]) => k === 'bad'), `${id}: ${JSON.stringify(R.warn.filter(([k]) => k === 'bad'))}`);
    assert.ok(R.total > 0, id);
    // las tres pasan por Tailandia o Camboya: el aviso del MAEC sale en el plan
    assert.ok(R.warn.some(([k, txt]) => k === 'warn' && /zonas de riesgo alto/.test(txt)), `${id}: aviso del MAEC en el plan`);
  }
  assert.deepEqual(compute(newScenario(DB.routes.find(x => x.id === 'R_LAOS_CAMBOYA'))).visited, ['LA', 'KH']);
  // el permiso FVP (unos 500 USD de agencia) cuenta en el presupuesto de Tailandia
  assert.ok(val('TH.aduanas.coste').value > 0 && doubt(val('TH.aduanas.coste')));
  // pasar por Vietnam avisa en rojo: un español no puede conducir allí
  S.customPlaces.push({id: 'U_HAN', name: 'Hanói', country: 'VN', lat: 21.03, lon: 105.85, type: 'ciudad'});
  const vn = newScenario({id: 'x', name: 'x', legs: [['VTE', 'U_HAN', 'convencional']], days: {LA: 2, VN: 3}});
  assert.ok(compute(vn).warn.some(([k, txt]) => k === 'bad' && /Vietnam/.test(txt)), 'aviso rojo de Vietnam');
  S.customPlaces.pop();
  const rutas = JSON.parse(readFileSync(new URL('../data/rutas.json', import.meta.url)));
  for (const id of ids) for (const l of ['es', 'en', 'fr', 'de', 'it']) assert.ok(rutas.routes[id].summary[l].length > 200, `${id} ${l}`);
  for (const l of ['es', 'en', 'fr', 'de', 'it']) assert.match(rutas.routes.R_LAOS_CAMBOYA.summary[l], /Preah Vihear/, `${l}: el aviso del MAEC abre la ficha`);
});

test('Oriente Medio: datos con fuente, aviso del MAEC en los cuatro, drones y rutas base por Jordania y por los Emiratos y Omán', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['JO', 'SA', 'AE', 'OM']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'oriente_medio');
    assert.equal(DB.safety[c].worst, 'alto', `${c}: el MAEC aconseja aplazar el viaje`);
    assert.match(DB.safety[c].summary, /aplazar el viaje/);
    assert.equal(val(`${c}.seguros.carta_verde`).value, false, `${c} no está en la Carta Verde`);
  }
  // monedas atadas al dólar: el cambio sale del dólar y del euro del BCE
  assert.ok(Math.abs(val('SA.economia.fx_eur').value - 3.75 * 1.0704) < 0.001);
  assert.ok(doubt(val('OM.vida.camping_noche')), 'Omán: acampada libre, Lonely Planet y MAEC no dicen lo mismo');
  assert.equal(droneRule('OM').k, 'banOm', 'drones en Omán: cárcel sin permiso');
  assert.ok(DB.borders.some(x => x.a === 'SA' && x.b === 'OM' && x.status === 'abierta'), 'Empty Quarter');
  assert.ok(DB.borders.some(x => x.a === 'AE' && x.b === 'OM' && x.status === 'abierta'), 'Hatta – Al Wajajah');
  for (const id of ['C_AMM', 'C_AQJ', 'C_RUH', 'C_DXB', 'C_MCT', 'C_SLL']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  for (const id of ['R_JORDANIA', 'R_OMAN']) {
    const r = DB.routes.find(x => x.id === id);
    r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
    const R = compute(newScenario(r));
    assert.ok(!R.warn.some(([k]) => k === 'bad'), JSON.stringify(R.warn.filter(([k]) => k === 'bad')));
    assert.ok(R.total > 0, id);
  }
  assert.ok(compute(newScenario(DB.routes.find(x => x.id === 'R_OMAN'))).visited.includes('AE'), 'empieza en Dubái');
});

test('Mongolia e Irán: datos con fuente, Irán desaconsejado (sin ruta base, drones prohibidos, cambio de la calle) y ruta base desde Ulán Bator', async () => {
  const {droneRule} = await import('../js/drones.js');
  const val = id => DB.data.find(d => d.id === id);
  const keys = ['economia.fx_eur', 'economia.divisas', 'combustible.gasoleo', 'combustible.gasolina', 'visados.visado.ES', 'aduanas.importacion', 'seguros.carta_verde',
    'seguros.coste', 'carreteras.peajes', 'vida.comida_pp_dia', 'vida.hotel_noche', 'vida.camping_noche', 'mantenimiento.iveco'];
  for (const c of ['MN', 'IR']) {
    for (const k of keys) { const x = val(`${c}.${k}`); assert.ok(x && (x.status === 'pendiente' || (x.value != null && /^https:\/\//.test(x.url))), `${c}.${k}`); }
    assert.equal(DB.countries[c].region, 'ruta_seda');
    assert.ok(DB.safety[c]?.summary && DB.safety[c].url, `seguridad de ${c}`);
  }
  assert.equal(DB.safety.IR.worst, 'extremo', 'el MAEC desaconseja completamente viajar a Irán');
  assert.equal(val('IR.seguros.carta_verde').value, true, 'Irán está en el sistema de la Carta Verde');
  assert.equal(val('MN.seguros.carta_verde').value, false);
  assert.ok(/Carnet de Passages/.test(val('IR.aduanas.importacion').value));
  assert.equal(val('IR.economia.fx_paralelo').value, val('IR.economia.fx_eur').value, 'en Irán vale el cambio de la calle');
  assert.ok(doubt(val('IR.combustible.gasoleo')), 'gasóleo subvencionado: dato dudoso para un turista');
  assert.equal(droneRule('IR').k, 'banIr', 'drones en Irán: con cárcel, texto propio');
  assert.ok(DB.borders.some(x => x.a === 'AM' && x.b === 'IR' && x.status === 'abierta'), 'Agarak – Norduz');
  assert.equal(DB.borders.find(x => x.a === 'AZ' && x.b === 'IR').status, 'cerrada', 'Azerbaiyán cierra sus fronteras terrestres');
  for (const id of ['C_ULN', 'C_MRN', 'C_THR', 'C_TBZ', 'C_IFN']) assert.ok(DB.climate.some(x => x.id === id), `clima ${id}`);
  assert.ok(!DB.routes.some(r => r.legs.flatMap(([a, b]) => [a, b]).some(p => place(p).country === 'IR')), 'ninguna ruta base entra en Irán');
  const r = DB.routes.find(x => x.id === 'R_MONGOLIA');
  r.legs.forEach(([a, b], i) => { assert.ok(place(a) && place(b), `${a}–${b}`); if (i) assert.equal(r.legs[i - 1][1], a, 'tramos seguidos'); });
  assert.equal(r.legs[0][0], r.legs.at(-1)[1], 'vuelve a Ulán Bator');
  const R = compute(newScenario(r));
  assert.ok([...R.visited].includes('MN'));
  assert.ok(!R.warn.some(([k]) => k === 'bad'), JSON.stringify(R.warn.filter(([k]) => k === 'bad')));
});

test('si llenar sale mejor que el plan voraz, se propone llenar: el ahorro nunca es negativo', () => {
  for (const route of DB.routes) {
    const p = compute(newScenario(route)).fuelCompare;
    assert.ok(p.saving >= -1e-9, `${route.name}: ${p.saving}`);
  }
  const r = compute(newScenario(DB.routes.find(x => x.id === 'R_CAUCASO'))).fuelCompare;
  assert.ok(Math.abs(r.saving) < 1e-6 && r.opt === r.base, 'en la ruta del Cáucaso llenar sale mejor: se propone llenar');
});

test('Canadá y México: región de Norteamérica, rutas base con sus fronteras y el ferri de Baja', () => {
  for (const c of ['CA', 'MX']) assert.equal(DB.countries[c].region, 'america', c);
  const ids = r => DB.routes.find(x => x.id === r).legs.flat();
  assert.ok(!ids('R_MX').some(p => ['SCC', 'PAL'].includes(p)), 'la ruta de México no pasa por Chiapas (el MAEC pide no ir por ahora)');
  assert.ok(DB.borders.filter(b => b.a === 'US' && b.b === 'MX').length >= 4 && DB.borders.some(b => b.a === 'US' && b.b === 'CA'));
  const f = DB.ferries.find(x => x.id === 'F_LPZ_MZT');
  assert.ok(ferryPrice(f, S.vehicle).eur > 0 && f.price_car_eur > 0);
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_MX')));
  assert.ok(R.cost.ferris > 0, 'el ferri La Paz–Mazatlán entra en el presupuesto');
  assert.ok(insuranceCost('MX', 90).eur > 0 && insuranceCost('CA', 75).eur > 0, 'ni la Carta Verde ni la matrícula de la UE valen allí');
  assert.ok(doubt(DB.data.find(d => d.id === 'MX.mantenimiento.iveco')), 'sin red Iveco confirmada: Dato dudoso');
});

test('pase de parques nacionales: EE. UU. y Canadá una vez por año de estancia, por vehículo; se quita en Presupuesto; sin dato, 0', () => {
  const one = parkPass('US', 30, {}), two = parkPass('US', 400, {});
  assert.ok(one > 150 && one < 350, `250 USD en €: ${one}`);
  assert.equal(Math.round(two), Math.round(one * 2), 'dos años, dos pases');
  assert.equal(parkPass('US', 30, {parks: false}), 0);
  assert.equal(parkPass('MA', 30, {}), 0);
  const ca = parkPass('CA', 30, {});
  assert.ok(ca > 80 && ca < 150, `Discovery Pass de Canadá (167,50 CAD) en €: ${ca}`);
});

test('rutas de invierno por Albania, Montenegro y Croacia: solo esos países, enlazadas y con los avisos de invierno', () => {
  const ids = ['R_AL_SUR', 'R_AL_KOR', 'R_ME_INV', 'R_HR_SUR', 'R_ADR_NAV'], R0 = id => DB.routes.find(r => r.id === id);
  const place = id => DB.places.find(p => p.id === id);
  for (const id of ids) {
    const r = R0(id);
    assert.ok(r, id);
    r.legs.forEach(([a, b], i) => {
      assert.ok(['AL', 'ME', 'HR'].includes(place(a).country) && ['AL', 'ME', 'HR'].includes(place(b).country), `${id}: ${a}–${b} fuera de AL, ME y HR (Neum se evita por Pelješac)`);
      if (i) assert.equal(r.legs[i - 1][1], a, `${id}: tramos seguidos`);
    });
    assert.equal(r.legs[0][0], r.legs.at(-1)[1], `${id}: vuelve a donde empieza`);
  }
  for (const id of ids.slice(0, 4)) { const d = Object.values(R0(id).days).reduce((a, b) => a + b, 0); assert.ok(d >= 7 && d <= 8, `${id}: una semana (${d} días)`); }
  // la de 3 semanas reutiliza los tramos de las otras, salvo los dos enlaces
  const others = new Set(ids.slice(0, 4).flatMap(id => R0(id).legs.map(l => l.join())));
  assert.deepEqual(R0('R_ADR_NAV').legs.filter(l => !others.has(l.join())).map(l => `${l[0]}-${l[1]}`), ['VLO-SHK', 'DBV-HNO']);
  const start = S.settings.start;
  try {
    S.settings.start = '2026-12-20';
    const R = compute(newScenario(R0('R_ADR_NAV')));
    assert.deepEqual([...R.visited].sort(), ['AL', 'HR', 'ME']);
    assert.ok(R.totalDays >= 20 && R.totalDays <= 22, `unas tres semanas: ${R.totalDays}`);
    const txt = R.warn.map(([, t]) => t).join('\n');
    assert.match(txt, /Theth/, 'aviso de carreteras de montaña de Albania en diciembre');
    assert.match(txt, /Bura/, 'aviso de bura en Croacia en invierno');
    S.settings.start = '2027-07-01';
    assert.doesNotMatch(compute(newScenario(R0('R_ADR_NAV'))).warn.map(([, t]) => t).join('\n'), /Theth|Bura/, 'en verano no hay avisos de invierno');
  } finally { S.settings.start = start; }
});

test('fronteras Schengen: interiores sin control fijo, exteriores con control, EES y controles temporales con fecha', async () => {
  const {steps} = await import('../js/formalities.js');
  const {borderStatus} = await import('../js/geo.js');
  const {isSchengen, isEU, schengenSince} = await import('../js/countries.js');
  const x = (from, to) => ({i: 0, from, to, via: 'tierra', A: {}, B: {}});
  const es = {nationality: 'ES', greenCard: []}, us = {nationality: 'US', greenCard: []};
  const keys = (a, b, st = es) => steps(x(a, b), st).map(s => s.key.split(':').pop());
  // lista de países con su año y fuente
  assert.equal(schengenSince('HR'), 2023);
  assert.equal(schengenSince('BG'), 2025);
  for (const c of ['AL', 'ME', 'BA', 'RS', 'XK', 'MK', 'TR', 'GB', 'AD', 'MA']) assert.ok(!isSchengen(c), `${c} no está en Schengen`);
  assert.ok(isSchengen('CH') && !isEU('CH'), 'Suiza: Schengen, pero no unión aduanera');
  assert.ok(DB.sources[DB.schengen.source].url.startsWith('https://'));
  // interior: sin sello ni policía de entrada, con el aviso de frontera interior
  const hr = keys('SI', 'HR');
  assert.ok(hr.includes('sch_inner') && !hr.some(k => ['sch_in', 'sch_out', 'pol_in', 'pol_out', 'eu_adu'].includes(k)), hr.join());
  assert.equal(DB.borders.find(b => b.a === 'SI' && b.b === 'HR').schengen, 'interior');
  // España–Francia ya no sale como frontera «sin datos»; dos países Schengen que no son vecinos, sí (Croacia → Grecia
  // cruza los Balcanes, con fronteras exteriores), y no se dice que no haya control
  assert.equal(borderStatus('ES', 'FR').status, 'abierta');
  assert.equal(borderStatus('HR', 'GR').status, 'desconocida');
  assert.ok(!keys('HR', 'GR').includes('sch_inner'));
  // la lista tiene los 29 miembros: un país que añada el usuario (Alemania, Rumanía) se reconoce
  assert.equal(Object.keys(DB.schengen.since).length, 29);
  assert.ok(isSchengen('DE') && isEU('RO') && !isEU('NO'));
  // Reino Unido: el visado dice que el DNI ya no vale; de la UE a Suiza o Andorra, su aduana
  assert.match(steps(x('FR', 'GB'), es).find(s => s.key.endsWith('pol_in')).what, /DNI ya no vale/);
  assert.ok(keys('AT', 'CH').includes('adu_in') && keys('ES', 'AD').includes('adu_in'));
  // exterior: salida y entrada de Schengen, aduana de la UE al entrar
  assert.ok(keys('HR', 'ME').includes('sch_out'));
  const back = keys('ME', 'HR');
  assert.ok(back.includes('sch_in') && back.includes('eu_adu') && back.includes('pol_out'), back.join());
  assert.ok(keys('CH', 'AT').includes('eu_adu'), 'de Suiza a Austria hay aduana de la UE');
  assert.ok(keys('AD', 'ES').includes('sch_in') && keys('ES', 'AD').includes('pol_in'), 'Andorra está fuera de Schengen');
  // EES y 90/180 solo para pasaportes de fuera de la UE, el EEE y Suiza
  assert.equal(steps(x('ME', 'HR'), es).find(s => s.key.endsWith('sch_in')).detail, '');
  assert.ok(steps(x('ME', 'HR'), us).find(s => s.key.endsWith('sch_in')).detail.includes('EES'));
  // control temporal vigente (Francia con España) y que deja de salir pasada la fecha
  const esfr = DB.borders.find(b => b.a === 'ES' && b.b === 'FR'), until = esfr.tmp_control.until;
  assert.equal(esfr.tmp_control.by, 'FR');
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(keys('ES', 'FR').some(k => k.startsWith('tmp_')), until >= today);
  esfr.tmp_control.until = '2020-01-01';
  assert.ok(!keys('ES', 'FR').some(k => k.startsWith('tmp_')), 'control caducado');
  esfr.tmp_control.until = until;
  assert.ok(!DB.borders.find(b => b.a === 'SI' && b.b === 'HR').tmp_control, 'Eslovenia quitó sus controles el 11-06-2026');
});

test('un tramo a un lugar que ya no existe avisa y no rompe el cálculo (B-06)', () => {
  const sc = newScenario(DB.routes[0]);
  sc.legs = [{...sc.legs[0]}, {...sc.legs[1], a: 'NO_EXISTE'}];
  const R = compute(sc);
  assert.equal(R.legs.length, 1, 'el tramo roto se salta');
  assert.ok(R.warn.some(([, w]) => /2/.test(w)), 'y se avisa de cuál es');
  assert.ok(Number.isFinite(R.total));
});

test('autonomía y litros gastados con el consumo de cada tramo, no el medio del viaje (B-01)', async () => {
  const {rangeFrom, litersBetween} = await import('../js/trip.js');
  // 100 km de carretera a 0,2 l/km y 100 km de arena a 0,6 l/km, más un ferri que no gasta
  const L = [{km: 100, liters: 20, l: {terrain: 'convencional'}}, {km: 20, liters: 0, l: {terrain: 'ferry'}}, {km: 100, liters: 60, l: {terrain: 'arena'}}];
  const avg = 80 / 200;
  assert.equal(rangeFrom(L, 100, 30, avg), 50, 'en la arena 30 l dan 50 km (al medio, 75)');
  assert.equal(rangeFrom(L, 50, 40, avg), 50 + 50, '10 l de carretera y 30 de arena');
  assert.equal(rangeFrom(L, 0, 100, avg), 200 + 20 / avg, 'pasado el final, al medio');
  assert.equal(litersBetween(L, 50, 150, avg), 10 + 30);
  assert.equal(litersBetween(L, 0, 0, avg), 0);
});

test('salir con poco desde un lugar sin gasolinera avisa en vez de quedarse en 0 l sin decir nada (B-09)', () => {
  const L = legs([150, 100]);
  const r = simulateFuel(L, [null, null], 500, 50, 120, 'opt');
  assert.deepEqual(r.low.map(x => [x.i, Math.round(x.left)]), [[0, -30], [1, -100]]);
  assert.deepEqual(simulateFuel(L, [null, null], 500, 50, 400, 'opt').low, [], 'con el depósito lleno, nada');
  assert.equal(simulateFuel(L, [st(1), null], 500, 50, 120, 'opt').low.length, 0, 'con gasolinera al salir, reposta');
  // en la app: salida en un lugar sin gasolinera con 20 l
  const sc = newScenario(DB.routes[0]), road = sc.legs.find(l => l.terrain !== 'ferry'), fuel0 = S.settings.initialFuel;
  S.customPlaces.push({...place(road.a), id: 'U_seco', fuel: false});
  sc.legs = [{...road, a: 'U_seco'}];
  S.settings.initialFuel = 20;
  const R = compute(sc);
  S.settings.initialFuel = fuel0; S.customPlaces.pop();
  assert.ok(R.legs[0].liters > 20);
  assert.ok(R.warn.some(([lvl, w]) => lvl === 'bad' && w.includes(`Con 20 l al salir te quedas sin combustible antes de llegar a ${R.legs[0].B.name}`)), 'aviso rojo con el tramo');
});

test('el calendario reparte los días de un país entre sus visitas sin redondear de más (B-23)', () => {
  const sc = newScenario(DB.routes[0]), R = compute(sc);
  const byC = {};
  R.cal.forEach(x => { byC[x.c] = (byC[x.c] || 0) + x.n; });
  for (const [c, n] of Object.entries(byC)) assert.equal(n, Math.round(R.days[c]), `${c}: la suma de sus estancias son sus días`);
});

test('el aviso de salir con poco no culpa a la salida si ya se repostó antes del tramo largo (B-09)', () => {
  const r = simulateFuel(legs([100, 600]), [st(1), null], 500, 50, 300, 'opt');
  assert.ok(r.refuels.length && r.low.length, 'llena al salir y aun así el tramo largo acaba bajo la reserva');
  assert.equal(r.low.find(x => !x.bought), undefined, 'eso lo avisa el tramo sin gasolinera, no «sal con más»');
});

test('el histórico de cambios de datos no crece sin límite (A-17)', async () => {
  const {logDbChange} = await import('../js/model.js');
  S.dbHistory = [];
  for (let i = 0; i < 520; i++) logDbChange({id: 'x' + i, date: '2026-12-18', from: 1, to: 2});
  assert.equal(S.dbHistory.length, 500);
  assert.equal(S.dbHistory[0].id, 'x20', 'se olvidan los más antiguos');
  assert.equal(S.dbHistory.at(-1).id, 'x519');
});

test('la sensibilidad se calcula de verdad también al pintar (cada prueba cambia el vehículo o las hipótesis)', async () => {
  const {sensitivity} = await import('../js/calc.js');
  const sc = newScenario(DB.routes.at(-1));
  paintPass(true);
  try { assert.ok(sensitivity(sc).some(x => Math.abs(x.d) > 1), 'no salen todas a +0 €'); } finally { paintPass(false); }
});

test('consumo real: un tramo con un consumo imposible (errata) no cuenta (B-18)', () => {
  const f = (odo, liters, d) => ({cat: 'combustible', date: '2026-03-0' + d, odo, liters, full: true});
  const C = realConsumption([f(10000, 50, 1), f(10500, 60, 2), f(16500, 61.2, 3)]); // el segundo tramo: 1,02 l/100 por una errata en el cuentakilómetros
  assert.equal(C.segments.length, 1);
  assert.equal(C.skipped, 1);
  assert.ok(Math.abs(C.overall.l100 - 12) < 0.01);
});

test('km estimados: × 1,4 en pista, arena o barro y × 1,25 por carretera (B-20)', async () => {
  const {legKm} = await import('../js/geo.js');
  const base = legKm({a: 'FEZ', b: 'RAK', terrain: 'convencional'}).km, pista = legKm({a: 'FEZ', b: 'RAK', terrain: 'pista'}).km;
  assert.ok(Math.abs(pista / base - 1.4 / 1.25) < 0.01, `${pista} / ${base}`);
});

test('un precio con fecha de hace más de 2 años sale como dudoso; una ley vigente, no (B-30)', () => {
  assert.match(doubt(DB.data.find(x => x.id === 'MK.seguros.coste')), /2018/);
  assert.equal(doubt({status: 'confirmado', reliability: 'alta', currency: 'EUR', data_date: String(new Date().getFullYear())}), '');
  assert.equal(doubt({status: 'confirmado', reliability: 'alta', data_date: '2004'}), '', 'sin moneda no es un precio');
});
