// Una prueba por cada fallo encontrado al escribir la ayuda (v2.111.0), para que no vuelvan.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, input, scenario, toasts, els} from './helpers.mjs';
import {S, DB, journal} from '../js/model.js';
import {isHome, usesEuro, startCountry} from '../js/countries.js';
import {compute, stayLimits} from '../js/calc.js';
import {money, entriesOf} from '../js/journal.js';
import {realConsumption} from '../js/consumo.js';
import {handler} from '../js/events.js';
import {sum} from '../js/util.js';
import * as panel from '../js/views/panel.js';
import * as gastos from '../js/views/gastos.js';
import * as combustible from '../js/views/combustible.js';
import * as paises from '../js/views/paises.js';
import * as presupuesto from '../js/views/presupuesto.js';
import * as calendario from '../js/views/calendario.js';
import * as hoy from '../js/views/hoy.js';
import * as ajustes from '../js/views/ajustes.js';
import * as vehiculo from '../js/views/vehiculo.js';
import '../js/views/ruta.js';

const text = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const kpiOf = (h, label) => { const m = new RegExp(`([-−\\d.,]+) €\\s*</[^>]+>\\s*<[^>]+>${label}`).exec(String(h)); return m && m[1]; };

/* 1. Panel › saldo: los ingresos no son gasto y solo cuenta el diario activo, como en Gastos. */
test('1 · el saldo del Panel no cuenta los ingresos como gasto y coincide con Gastos', () => {
  fresh(); S.settings.budget = 1000;
  const otro = {id: 'j2', name: 'Otro viaje', scenario: null, created: '2026-01-01'};
  S.journals.push(otro);
  S.expenses.push(entry({eur: 100}), entry({eur: 50, kind: 'ingreso', cat: 'trabajo'}), entry({eur: 400, journal: 'j2'}));
  const M = money(entriesOf(journal().id), S.settings.budget);
  assert.deepEqual([M.spent, M.earned, M.left], [100, 50, 950]);
  const p = text(panel.view()), g = text(gastos.view());
  assert.match(p, /950 € dinero restante en «Mi viaje»/);
  assert.match(g, /950 € dinero restante/);
  assert.doesNotMatch(p, /1\.150|1150|450 €/, 'ni ingresos como gasto ni apuntes de otro diario');
});

test('1 · sin presupuesto no hay «dinero restante»; el balance sale en Gastos si hay ingresos', () => {
  fresh();
  S.expenses.push(entry({eur: 30}), entry({eur: 80, kind: 'ingreso', cat: 'venta'}));
  assert.equal(money(entriesOf(journal().id)).left, null);
  assert.doesNotMatch(text(panel.view()), /dinero restante/);
  assert.match(text(gastos.view()), /50 € balance \(ingresos 80 €\)/);
});

/* 2. Comisiones de cambio: solo fuera del euro (Portugal, Grecia, Croacia, Bulgaria… no pagan). */
test('2 · la comisión de cambio solo se cobra en países que no usan el euro', () => {
  fresh();
  for (const c of ['ES', 'FR', 'PT', 'AD', 'IT', 'SI', 'HR', 'GR', 'BG', 'ME', 'XK']) assert.ok(usesEuro(c), c);
  for (const c of ['MA', 'TN', 'DZ', 'TR', 'AL', 'RS', 'BA', 'MK']) assert.ok(!usesEuro(c), c);
  // ruta solo por la zona euro: ni un euro de comisión
  const sc = scenario([['ANC', 'GPA', 'ferry'], ['GPA', 'ATH']], {IT: 3, GR: 10});
  S.settings.bankPct = 0; const a = compute(sc).cost.generales;
  S.settings.bankPct = 10; const b = compute(sc).cost.generales;
  assert.equal(b, a, 'Italia y Grecia usan el euro');
});

test('2 · la comisión es el % de lo gastado en países sin euro, ni más ni menos', () => {
  fresh();
  const sc = S.scenarios.find(Boolean); // escenario por defecto (primera ruta)
  const balkan = scenario(DB.routes.find(r => r.days.TR).legs.map(l => [...l]), DB.routes.find(r => r.days.TR).days);
  S.settings.bankPct = 0; const R0 = compute(balkan);
  S.settings.bankPct = 5; const R5 = compute(balkan);
  const foreign = sum(Object.entries(R0.byCountry).filter(([c]) => !usesEuro(c)).map(([, o]) => sum(Object.values(o))));
  assert.ok(foreign > 0 && sc);
  assert.ok(Math.abs(R5.cost.generales - R0.cost.generales - foreign * 0.05) < 1e-6);
});

/* 3. Consumo real: solo los repostajes del diario activo. */
test('3 · el consumo real de Combustible no mezcla repostajes de otros diarios', () => {
  fresh();
  S.journals.push({id: 'j2', name: 'Otro', scenario: null, created: '2026-01-01'});
  const fuel = (o) => entry({cat: 'combustible', full: true, ...o});
  S.expenses.push(fuel({odo: 1000, liters: 50}), fuel({odo: 1500, liters: 100}), // 20 l/100 en el activo
    fuel({journal: 'j2', odo: 1200, liters: 300}), fuel({journal: 'j2', odo: 1300, liters: 300}));
  assert.equal(realConsumption(entriesOf(journal().id)).overall.l100, 20);
  const h = text(combustible.view());
  assert.match(h, /Consumo real · Mi viaje/);
  assert.match(h, /20,0 l\/100 real en 500 km/);
});

/* 4. Campos numéricos vacíos o absurdos: ni gratis, ni NaN, ni Infinity. */
test('4 · vaciar el consumo de referencia no se acepta: avisa y deja el valor anterior', async () => {
  fresh();
  await handler('change', 'vehicle')(input('', {k: 'cons', label: 'Consumo de referencia (l/100 km)'}));
  assert.equal(S.vehicle.cons, 22);
  assert.match(toasts.at(-1), /Consumo de referencia .*no puede quedar vacío/);
  await handler('change', 'vehicle')(input('0', {k: 'cons'}));
  assert.equal(S.vehicle.cons, 22, '0 l/100 km tampoco');
  await handler('change', 'vehicle')(input('18,5', {k: 'cons'}));
  assert.equal(S.vehicle.cons, 18.5, 'admite coma decimal');
  assert.doesNotMatch(text(vehiculo.view()), /NaN|Infinity|∞/);
});

test('4 · un factor de terreno vacío o 0 no hace gratis ese terreno', async () => {
  fresh();
  for (const v of ['', '0', '-1', 'abc']) {
    await handler('change', 'factor')(input(v, {k: 'arena'}));
    assert.equal(S.vehicle.factors.arena, 1.6, `«${v}»`);
  }
  await handler('change', 'factor')(input('1.8', {k: 'arena'}));
  assert.equal(S.vehicle.factors.arena, 1.8);
});

test('4 · vaciar una hipótesis del Presupuesto no deja el combustible gratis', async () => {
  fresh();
  const before = compute(S.scenarios[0], 'opt').cost.combustible;
  await handler('change', 'margin')(input('', {h: 'opt', k: 'fuel', label: 'Precio del combustible'}));
  assert.equal(S.settings.hyp.opt.fuel, 0.95);
  assert.equal(compute(S.scenarios[0], 'opt').cost.combustible, before);
  assert.match(toasts.at(-1), /Precio del combustible: no puede quedar vacío/);
  // y el porcentaje va y vuelve sin cambiar el multiplicador guardado
  for (const m of [0.1, 0.9, 0.95, 1, 1.15, 10]) { const {pct, less} = presupuesto.toPct(m); assert.equal(presupuesto.fromPct(pct, less), m); }
  // el colchón sí puede quedar vacío: es 0 €
  await handler('change', 'hypExtra')(input('', {h: 'des', k: 'extra'}));
  assert.equal(S.settings.hyp.des.extra, 0);
});

test('4 · los ajustes numéricos se validan: % de comisión entre 0 y 100, presupuesto vacío = sin presupuesto', async () => {
  fresh();
  await handler('change', 'setting')(input('150', {s: 'bankPct'}));
  assert.equal(S.settings.bankPct, 0);
  await handler('change', 'setting')(input('', {s: 'bankPct'}));
  assert.equal(S.settings.bankPct, 0, 'vacío = 0 %');
  await handler('change', 'setting')(input('2,5', {s: 'bankPct'}));
  assert.equal(S.settings.bankPct, 2.5);
  await handler('change', 'setting')(input('', {s: 'budget'}));
  assert.equal(S.settings.budget, null);
  await handler('change', 'setting')(input('', {s: 'defFuelEur'}));
  assert.equal(S.settings.defFuelEur, 1.4, 'el precio por defecto del combustible no puede quedar vacío');
  await handler('change', 'setting')(input('2026-05-01', {s: 'start', type: 'date'}));
  assert.equal(S.settings.start, '2026-05-01', 'los que no son números se guardan tal cual');
});

test('4 · los depósitos vacíos no se aceptan (autonomía 0)', async () => {
  fresh();
  await handler('change', 'tanks')(input(' + ', {type: 'text'}));
  assert.deepEqual(S.vehicle.tanks, [300, 100, 100]);
  await handler('change', 'tanks')(input('200 + 50,5', {type: 'text'}));
  assert.deepEqual(S.vehicle.tanks, [200, 50.5]);
});

test('4 · un estado guardado con el fallo se arregla al abrir (nada de NaN ni Infinity)', () => {
  fresh({settings: {hyp: {opt: {fuel: 0, life: null, km: 1, extra: null}}, bankPct: null, defFood: ''},
    vehicles: [{id: 'v1', type: 'moto', cons: null, factors: {arena: 0, pista: null}, tanks: [], occupants: 0, year: 'abc'}]});
  assert.deepEqual(S.settings.hyp.opt, {fuel: 0.95, life: 0.9, km: 1, extra: 0});
  assert.equal(S.settings.bankPct, 0);
  assert.equal(S.settings.defFood, 12);
  const V = S.vehicle;
  assert.equal(V.cons, 5, 'el típico de una moto, no el del camión');
  assert.equal(V.occupants, 1, 'los ocupantes típicos de una moto');
  assert.equal(V.year, null, 'opcional: queda vacío');
  assert.deepEqual([V.factors.arena, V.factors.pista], [1.6, 1.25]);
  assert.deepEqual(V.tanks, [20]);
  const R = compute(S.scenarios[0]);
  assert.ok(Number.isFinite(R.total) && R.total > 0);
  assert.doesNotMatch(text(vehiculo.view()), /NaN|Infinity/);
});

/* 5. Países muestra también España, Francia, Portugal y Andorra (con sus datos editables). */
test('5 · Países deja elegir y corregir los países de salida', async () => {
  fresh();
  const h = String(paises.view());
  for (const c of ['ES', 'FR', 'PT', 'AD']) {
    assert.ok(isHome(c));
    assert.match(h, new RegExp(`<option value="${c}"`), c);
  }
  assert.match(h, /<optgroup label="Salida/);
  assert.match(h, /<option value="MA" selected/, 'sin elegir, abre el primer destino, no España');
  await handler('change', 'country')({value: 'PT'});
  const pt = text(paises.view());
  assert.ok(DB.data.some(x => x.country === 'PT'), 'la base tiene datos de Portugal');
  for (const x of DB.data.filter(x => x.country === 'PT' && (!x.nationality || x.nationality === 'ES'))) assert.ok(pt.includes(x.label), x.label);
  await handler('change', 'country')({value: 'MA'});
});

/* 6. Nacionalidad editable en Ajustes, con aviso si no hay datos de visado. */
test('6 · la nacionalidad se cambia en Ajustes y decide los visados', async () => {
  fresh();
  let h = String(ajustes.view());
  assert.match(h, /data-s="nationality"/);
  assert.doesNotMatch(h, /No hay datos de visado/);
  await handler('change', 'setting')(input('BE', {s: 'nationality', type: 'select-one'}));
  assert.equal(S.settings.nationality, 'BE');
  h = text(ajustes.view());
  assert.match(h, /No hay datos de visado para pasaporte de Bélgica/);
  const R = compute(S.scenarios[0]);
  assert.ok(R.warn.some(([, t]) => /pasaporte BE pendiente/.test(t)), 'el visado queda pendiente, no a 0 sin avisar');
  // en Países salen como pendientes para poder apuntarlos, y el dato propio entra en el cálculo
  const items = paises.countryItems('MA', 'BE').filter(x => x.category === 'visados');
  assert.deepEqual(items.map(x => x.id).sort(), ['MA.visados.coste.BE', 'MA.visados.dias_max.BE', 'MA.visados.visado.BE']);
  assert.ok(items.every(x => x.status === 'pendiente' && x.value == null));
  assert.match(text(paises.view()), /Visados \(pasaporte BE\).*Pendiente de verificar/);
  S.overrides['MA.visados.coste.BE'] = {value: 0, note: 'consulado', date: '2026-12-13'};
  assert.ok(!compute(S.scenarios[0]).warn.some(([, t]) => /Marruecos: coste de visado/.test(t)));
});

/* 7. Calendario: también en rojo el límite de importación del vehículo, igual que el aviso del Panel. */
test('7 · el Calendario pinta en rojo la importación del vehículo cuando el Panel avisa', () => {
  fresh();
  S.overrides['MA.aduanas.dias_max'] = {value: 20, note: 'prueba', date: '2026-12-13'};
  const R = compute(S.scenarios[0]);
  assert.ok(R.warn.some(([k, t]) => k === 'bad' && /importación temporal/.test(t)));
  const L = stayLimits('MA', 'ES', R.days, R.cal);
  assert.deepEqual([L.vehOver, L.visaOver], [true, false]);
  assert.match(String(calendario.view()), /<td class="bad">máx\. 20 días \(30 en total\)/);
  delete S.overrides['MA.aduanas.dias_max'];
  assert.doesNotMatch(String(calendario.view()), /class="bad"/);
});

test('7 · el visado se mide por estancia y la importación por días totales', () => {
  fresh();
  const cal = [{c: 'TN', n: 50}, {c: 'TN', n: 50}];
  const L = stayLimits('TN', 'ES', {TN: 100}, cal);
  assert.deepEqual([L.vmax, L.imax, L.visaOver, L.vehOver], [90, 90, false, true]);
});

test('7 · visados que suman estancias: Turquía 90 en 180 y el espacio Schengen con pasaporte de fuera (B-07)', async () => {
  const {windowDays, schengenWarnings} = await import('../js/calc.js');
  fresh();
  const d = s => new Date(s + 'T12:00:00');
  // dos estancias de 60 días en Turquía con 30 en Grecia en medio: 120 en 150 días
  const cal = [{c: 'TR', n: 60, from: d('2027-01-01')}, {c: 'GR', n: 30, from: d('2027-03-02')}, {c: 'TR', n: 60, from: d('2027-04-01')}];
  assert.equal(windowDays(cal, c => c === 'TR'), 120);
  assert.equal(windowDays(cal, c => c === 'TR', 60), 60, 'en una ventana corta no se juntan');
  const L = stayLimits('TR', 'ES', {TR: 120}, [cal[0]], cal);
  assert.deepEqual([L.vmax, L.win, L.visaOver, L.winOver, L.winDays], [90, 180, false, true, 120]);
  assert.equal(stayLimits('TN', 'ES', {TN: 100}, cal).winOver, false, 'sin «ventana» en la base, cada estancia por separado');
  // Schengen: Grecia e Italia suman; con pasaporte español no hay límite
  const sch = [{c: 'GR', n: 50, from: d('2027-01-01')}, {c: 'AL', n: 20, from: d('2027-02-20')}, {c: 'IT', n: 50, from: d('2027-03-12')}];
  assert.deepEqual(schengenWarnings(sch, 'ES'), []);
  const [w] = schengenWarnings(sch, 'US');
  assert.equal(w[0], 'bad'); assert.match(w[1], /100 días en 180/);
  assert.deepEqual(schengenWarnings(sch.slice(0, 2), 'US'), [], '50 días no pasan de 90');
});

/* 8. Presupuesto: la Carta Verde solo se pregunta por países de la ruta donde puede valer. */
test('8 · Presupuesto no pregunta por Marruecos ni Túnez si la ruta no pasa por ellos', () => {
  fresh();
  scenario([['ANC', 'GPA', 'ferry'], ['GPA', 'ATH']], {IT: 3, GR: 10});
  assert.deepEqual(presupuesto.greenCardCountries(compute(S.scenarios[0]).visited), []);
  assert.doesNotMatch(text(presupuesto.view()), /Mi Carta Verde cubre/);
  fresh();
  assert.match(text(presupuesto.view()), /Mi Carta Verde cubre Marruecos/);
});

/* 9. Hoy: sin nada apuntado, el país es el de salida de la ruta del viaje. */
test('9 · Hoy propone el país de salida de la ruta, no Marruecos', () => {
  fresh();
  scenario([['ANC', 'GPA', 'ferry'], ['GPA', 'ATH']], {GR: 10});
  assert.equal(startCountry(S.scenarios[0]), 'IT');
  assert.match(String(hoy.view()), /<option value="IT" selected/);
  S.days.push({id: 'd1', journal: S.journalId, date: '2026-12-01', odo: null, country: 'GR', place: {}, notes: ''});
  assert.match(String(hoy.view()), /<option value="GR" selected/, 'lo último apuntado manda');
  S.scenarios = [];
  assert.equal(startCountry(undefined), 'ES', 'sin ruta, el de tu pasaporte');
});

/* 11. Ruta › Añadir parada: 0 es una longitud válida; un punto en el mar, sin conexión, no se sabe de qué país es. */
test('11 · se puede añadir una parada en el meridiano de Greenwich; en el mar sin conexión, avisa', async () => {
  fresh();
  const add = async q => { els.set('#sq', {value: q}); els.set('#sres', {innerHTML: ''}); await handler('submit', 'stopSearch')(); };
  await add('35.7, 0');
  assert.deepEqual(S.customPlaces.map(p => [p.lat, p.lon, p.country]), [[35.7, 0, 'DZ']]);
  await add('0, -5.5');
  assert.match(toasts.at(-1), /No sé en qué país está/);
  await add('95, 0');
  assert.match(els.get('#sres').innerHTML, /Sin resultados/, '95 no es una latitud: se busca como texto');
  assert.equal(S.customPlaces.length, 1);
});
