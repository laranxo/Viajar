// Pruebas del registro diario (sin DOM). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveDay, dayFromExpense, lastUsed, suggested, bumpOdo, tripDates, daily, averages, forecast, planLifePerDay, FORECAST_MIN_DAYS} from '../js/journal.js';
import {realConsumption, isFull} from '../js/consumo.js';
import {fresh} from './helpers.mjs';
import {S, DB, newScenario, tripKey} from '../js/model.js';
import {applyRoute, undo} from '../js/route.js';
import {editExpense} from '../js/expenses.js';
import {countryOptions, photoBtns, photoMenu} from '../js/components.js';
import {handler, setRenderer} from '../js/events.js';
import {calcCard} from '../js/fxcalc.js';

setRenderer(() => {});
let n = 0;
const id = () => 'd' + ++n;

test('guardar el día dos veces lo corrige, no lo duplica', () => {
  const days = [];
  saveDay(days, {journal: 'j', date: '2027-01-02', odo: 100320, country: 'MA', place: {kind: 'camping', name: 'Camping Fez'}, notes: ''}, id);
  saveDay(days, {journal: 'j', date: '2027-01-02', odo: null, country: 'MA', place: {kind: '', name: '', lat: 34, lon: -5}, notes: 'Lluvia'}, id);
  assert.equal(days.length, 1);
  assert.deepEqual(days[0].place, {kind: 'camping', name: 'Camping Fez', lat: 34, lon: -5});
  assert.equal(days[0].odo, 100320);
  assert.equal(days[0].notes, 'Lluvia');
  saveDay(days, {journal: 'otro', date: '2027-01-02', odo: 5, country: 'MA'}, id);
  assert.equal(days.length, 2, 'otro diario, otro día');
});

test('el día creado por un gasto pasa a ser tuyo al guardarlo a mano', () => {
  const days = [{id: 'x', journal: 'j', date: '2027-01-03', odo: 100500, country: 'MA', place: {kind: 'camping', name: ''}, notes: '', from: 'gasto'}];
  const d = saveDay(days, {journal: 'j', date: '2027-01-03', odo: 100510, country: 'MA', place: {name: 'Merzouga'}}, id);
  assert.equal(d.odo, 100510); assert.equal(d.place.name, 'Merzouga'); assert.equal(d.place.kind, 'camping'); assert.equal(d.from, undefined);
});

test('propone el país, la moneda y el pago del último apunte', () => {
  const E = [{date: '2027-01-01', country: 'ES', cur: 'EUR', pay: 'tarjeta'}, {date: '2027-01-03', country: 'MA', cur: 'MAD', pay: 'efectivo'}];
  assert.deepEqual(lastUsed(E, []), {country: 'MA', cur: 'MAD', pay: 'efectivo', scenario: null});
  // el día más reciente manda sobre el país: ya en Mauritania, la moneda MAD no vale
  assert.deepEqual(lastUsed(E, [{date: '2027-01-04', country: 'MR'}]), {country: 'MR', cur: null, pay: 'efectivo', scenario: null});
  assert.deepEqual(lastUsed([], []), {country: null, cur: null, pay: null, scenario: null});
});

/** Escenarios nuevos de dos rutas base: Marruecos (por un tramo suyo) y esquí en Andorra. */
const twoRoutes = () => {
  fresh();
  const ma = newScenario(DB.routes.find(r => r.legs.some(l => /^MA/.test(DB.places.find(p => p.id === l[1])?.country)))), ski = newScenario(DB.routes.find(r => r.id === 'R_AD_SKI'));
  S.scenarios.push(ma, ski);
  return {ma, ski};
};

test('al cambiar de ruta se proponen el país de salida y la moneda de la nueva, no los del viaje anterior', () => {
  const {ma, ski} = twoRoutes(), E = [{date: '2026-12-20', country: 'MA', cur: 'MAD', pay: 'efectivo'}];
  assert.deepEqual(suggested(E, [], ma), {country: 'MA', cur: 'MAD', pay: 'efectivo'}, 'en su ruta, lo último');
  assert.deepEqual(suggested(E, [], ski), {country: 'ES', cur: 'EUR', pay: 'efectivo'}, 'en la de esquí, su salida');
  assert.deepEqual(suggested([{...E[0], scenario: ma.id}], [], ski), {country: 'ES', cur: 'EUR', pay: 'efectivo'});
  assert.equal(suggested(E, [{date: '2026-12-21', country: 'MA', scenario: ma.id}], ski).cur, 'EUR', 'tampoco el país del último día');
  assert.equal(suggested([...E, {date: '2026-12-22', country: 'AD', cur: 'EUR'}], [], ski).country, 'AD', 'ya en Andorra, Andorra');
  assert.deepEqual(suggested([], [], ski), {country: 'ES', cur: 'EUR', pay: null});
});

test('apuntado con la ruta en uso, se propone aunque el país no salga en ella; con la ruta vacía, lo último', () => {
  const {ski} = twoRoutes();
  assert.equal(suggested([{date: '2026-12-22', country: 'GB', cur: 'GBP', scenario: ski.id}], [], ski).cur, 'GBP');
  assert.equal(suggested([{date: '2026-12-22', country: 'MA', cur: 'USD'}], [], {id: 'x', legs: []}).cur, 'USD');
  // otra ruta en el mismo escenario: lo apuntado con la de antes deja de contar
  S.expenses.push({id: 'e', date: '2026-12-22', country: 'MA', cur: 'MAD', scenario: ski.id});
  assert.equal(suggested(S.expenses, [], ski).cur, 'MAD');
  applyRoute(ski, DB.routes.find(r => r.id === 'R_AD_SKI'));
  assert.equal(suggested(S.expenses, [], ski).cur, 'EUR');
  S.active = ski.id; undo(ski);
  assert.equal(suggested(S.expenses, [], ski).cur, 'MAD', 'al deshacer vuelve a contar');
  // el día de hoy guardado con la ruta anterior no tapa el gasto apuntado después con la nueva
  const two = [{date: '2026-12-22', country: 'FR', cur: 'EUR', scenario: tripKey(ski)}];
  assert.equal(suggested(two, [{date: '2026-12-22', country: 'MA'}], ski).country, 'FR');
  // lo reservado para más adelante no cuenta; para un día pasado, lo de entonces
  assert.equal(suggested([...two, {date: '2099-01-01', country: 'GB', cur: 'GBP', scenario: tripKey(ski)}], [], ski).country, 'FR');
  assert.equal(suggested([{date: '2026-12-10', country: 'MA', cur: 'MAD'}, ...two], [], ski, '2026-12-11').cur, 'MAD');
});

test('el día guarda la ruta con la que se apuntó; corregir su nota con otra en uso no la cambia, cambiar el país sí', () => {
  const days = [], x = {journal: 'j', date: '2026-12-20'};
  saveDay(days, {...x, scenario: 'a', country: 'MA'}, id);
  assert.equal(days[0].scenario, 'a');
  saveDay(days, {...x, scenario: 'b', country: 'MA', notes: 'Lluvia'}, id);
  assert.equal(days[0].scenario, 'a');
  saveDay(days, {...x, scenario: 'b', country: 'ES'}, id);
  assert.equal(days[0].scenario, 'b');
  assert.equal(dayFromExpense(days, {...x, date: '2026-12-21', scenario: 'b', country: 'ES', odo: 5}, id).scenario, 'b');
});

test('la calculadora de cambio pasa a la moneda del país nuevo', () => {
  fresh();
  const from = c => String(calcCard(c, 'hoy.calc')).match(/id="cx_from"[^]*?<option value="(\w+)" selected/)?.[1];
  assert.deepEqual(['MA', 'MA', 'ES', 'MA'].map(from), ['MAD', 'MAD', 'EUR', 'MAD']);
});

test('el cuentakilómetros solo pone al día Mantenimiento si es mayor', () => {
  const m = {odo: 1000};
  bumpOdo(900, '2027-01-01', m); assert.equal(m.odo, 1000);
  bumpOdo(1200, '2027-01-02', m); assert.deepEqual(m, {odo: 1200, odoDate: '2027-01-02'});
});

test('días de viaje: del primero al último, también los días sin gasto', () => {
  assert.deepEqual(tripDates([{date: '2027-02-27'}], [{date: '2027-03-02'}]), ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']);
  assert.deepEqual(tripDates([], []), []);
  assert.equal(tripDates([{date: '1999-01-01'}, {date: '2027-01-01'}], []).length, 3653, 'una fecha mal tecleada no cuelga la app');
});

test('día a día: €, litros, km, l/100 km y medias por partida', () => {
  const days = [{date: '2027-01-01', odo: 1000}, {date: '2027-01-03', odo: 1400}];
  const E = [
    {date: '2027-01-01', kind: 'gasto', cat: 'combustible', eur: 90, liters: 100, odo: 1000},
    {date: '2027-01-01', kind: 'gasto', cat: 'vida', eur: 30},
    {date: '2027-01-03', kind: 'gasto', cat: 'combustible', eur: 72, liters: 80, odo: 1400},
    {date: '2027-01-03', kind: 'ingreso', cat: 'trabajo', eur: 500},
    {date: '2027-01-03', kind: 'gasto', cat: 'vida', eur: null}
  ];
  const rows = daily(E, days);
  assert.deepEqual(rows.map(r => r.date), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.deepEqual(rows.map(r => r.eur), [120, 0, 72], 'sin ingresos ni gastos sin cambio');
  assert.deepEqual(rows.map(r => r.liters), [100, 0, 80]);
  assert.deepEqual(rows.map(r => r.km), [null, null, 400]);
  assert.equal(rows[2].l100, 20, 'tramo de lleno a lleno: 80 l en 400 km');
  const A = averages(rows);
  assert.equal(A.days, 3); assert.equal(A.perDay, 64); assert.equal(A.litersPerDay, 60); assert.equal(A.kmPerDay, 400 / 3);
  assert.equal(A.cats.combustible, 54); assert.equal(A.cats.vida, 10);
  assert.equal(A.maxDay.date, '2027-01-01');
  assert.equal(averages([]).perDay, 0); assert.equal(averages([]).maxDay, null);
});

test('lleno a lleno con el km de la noche: los parciales sin km suman sus litros', () => {
  const days = [{date: '2027-01-01', odo: 1000}, {date: '2027-01-03', odo: 1300}, {date: '2027-01-05', odo: 1600}];
  const fuel = (date, liters, full, o = {}) => ({date, kind: 'gasto', cat: 'combustible', eur: liters * 1.5, liters, full, ...o});
  // lleno sin km (usa los 1000 de esa noche) · parcial sin km y sin noche apuntada · lleno sin km (1600 de esa noche)
  const C = realConsumption([fuel('2027-01-01', 100, true), fuel('2027-01-02', 40, false), fuel('2027-01-05', 80, true)], days);
  assert.equal(C.segments.length, 1);
  assert.deepEqual([C.segments[0].km, C.segments[0].liters], [600, 120], 'antes se perdían los 40 l del parcial sin km');
  assert.equal(C.overall.l100, 20);
  assert.equal(realConsumption([fuel('2027-01-01', 100, true), fuel('2027-01-05', 80, true)]).overall, null, 'sin km en ningún sitio no hay tramo');
});

test('lleno a lleno: un repostaje sin litros deja el tramo sin medir y lo avisa', () => {
  const f = (odo, liters, full) => ({date: 'd' + odo, cat: 'combustible', eur: 100, odo, liters, full});
  const C = realConsumption([f(1000, 50, true), f(1200, null, false), f(1500, 60, true), f(2000, 100, true)]);
  assert.equal(C.skipped, 1);
  assert.deepEqual(C.segments.map(s => s.km), [500]);
});

test('apuntes antiguos sin marca de lleno: solo son llenos si llevan su propio km', () => {
  assert.equal(isFull({odo: 1000}), true);
  assert.equal(isFull({}), false);
  assert.equal(isFull({odo: 1000, full: false}), false);
  assert.equal(isFull({full: true}), true);
});

test('previsión: 400 € de gasóleo el día 2 no se multiplican por los días que faltan', () => {
  const R = {totalDays: 30, kmTotal: 3200, litersTotal: 600, legs: [{l: {terrain: 'autopista'}, km: 3000}, {l: {terrain: 'ferry'}, km: 200}],
    cost: {combustible: 900, vida: 1500, generales: 0, imprevistos: 0, ferris: 400, visados: 0, aduanas: 0, seguros: 100, peajes: 0, mantenimiento: 0}};
  const days = [{date: '2027-01-01', odo: 10000}, {date: '2027-01-02', odo: 10150}];
  const E = [
    {date: '2027-01-01', kind: 'gasto', cat: 'vida', eur: 50},
    {date: '2027-01-02', kind: 'gasto', cat: 'vida', eur: 60},
    {date: '2027-01-02', kind: 'gasto', cat: 'combustible', eur: 400, liters: 250, full: true},
    {date: '2027-01-02', kind: 'gasto', cat: 'ferris', eur: 500}
  ];
  const rows = daily(E, days), C = realConsumption(E, days), g = forecast(rows, R, E, C);
  assert.equal(g.lifePerDay, 55, 'la media del día a día no lleva combustible ni ferri');
  assert.equal(averages(rows).perDay, 505, 'la media de todo, la de antes, sí');
  assert.equal(g.life.forecast, 55 * 30);
  // sin dos llenos: consumo del cálculo (600 l / 3000 km por carretera = 20 l/100), precio pagado 1,6 €/l
  assert.equal(g.fuel.l100, 20); assert.equal(g.fuel.price, 1.6); assert.equal(g.fuel.km, 3000);
  assert.equal(g.fuel.forecast, 3000 * 0.2 * 1.6);
  assert.deepEqual([g.fuel.realL100, g.fuel.paidPrice], [false, true]);
  assert.equal(g.oneOff.forecast, 500 + 100, 'ferri: lo gastado (más que lo previsto); seguro: lo previsto');
  assert.equal(g.total, 1650 + 960 + 600);
  assert.ok(g.total < 505 * 30 / 4, 'antes salían más de 15.000 €');
  assert.equal(planLifePerDay(R), 50);
});

test('previsión del combustible: nunca menos de lo pagado y, sin datos, lo previsto', () => {
  const R = {totalDays: 10, litersTotal: 0, legs: [], cost: {combustible: 300}};
  const E = [{date: '2027-01-01', kind: 'gasto', cat: 'combustible', eur: 500}];
  const g = forecast(daily(E, []), R, E, realConsumption(E));
  assert.equal(g.fuel.forecast, 500);
  assert.equal(forecast(daily([{date: '2027-01-01', cat: 'vida', eur: 1}], []), R, [], {overall: null}).fuel.forecast, 300);
});

test('previsión final: solo con FORECAST_MIN_DAYS días con apuntes (sin apuntes no hay desviación que dar)', () => {
  const R = {totalDays: 30, litersTotal: 0, legs: [], cost: {vida: 1500}};
  const vida = n => Array.from({length: n}, (_, i) => ({date: `2027-01-0${i + 1}`, kind: 'gasto', cat: 'vida', eur: 40}));
  assert.equal(forecast(daily([], []), R, [], {overall: null}).ready, false);
  assert.equal(forecast(daily(vida(FORECAST_MIN_DAYS - 1), []), R, [], {overall: null}).ready, false);
  assert.equal(forecast(daily(vida(FORECAST_MIN_DAYS), []), R, [], {overall: null}).ready, true);
  // días del Diario sin gastos, huecos entre fechas e ingresos no cuentan
  const diario = [1, 2, 3, 4].map(i => ({date: `2027-01-0${i}`, odo: 1000 * i}));
  assert.equal(forecast(daily([], diario), R, [], {overall: null}).ready, false, 'solo km y noches');
  const gap = [{date: '2027-01-01', kind: 'gasto', cat: 'ferris', eur: 300}, {date: '2027-01-05', kind: 'gasto', cat: 'vida', eur: 20}];
  assert.equal(forecast(daily(gap, []), R, gap, {overall: null}).ready, false, '2 días con gasto aunque haya 5 fechas');
  const inc = [...gap, {date: '2027-01-03', kind: 'ingreso', cat: 'trabajo', eur: 200}];
  assert.equal(forecast(daily(inc, []), R, inc, {overall: null}).ready, false, 'un ingreso no es un día con gasto');
});

test('corregir un apunte: importe, moneda, país y su día; el cambio guardado solo se busca de nuevo si hace falta', async () => {
  const {ski} = twoRoutes(); S.active = ski.id;
  const e = {id: 'e', journal: 'j1', date: '2027-01-01', country: 'MA', cat: 'vida', amount: 100, cur: 'MAD', rate: 10, rateKind: 'propio', eur: 10, notes: '', pay: 'efectivo', odo: 500};
  const x = {date: e.date, country: 'MA', cat: 'vida', amount: 50, cur: 'MAD', notes: 'Cena', pay: 'tarjeta'};
  S.expenses.push(e);
  S.days.push({id: 'd', journal: 'j1', date: e.date, country: 'MA', from: 'gasto'}, {id: 'd2', journal: 'j1', date: '2026-12-31', country: 'MA'});
  await editExpense(e, x);
  assert.deepEqual([e.eur, e.rate, e.notes, e.pay, e.scenario], [5, 10, 'Cena', 'tarjeta', undefined]);
  await editExpense(e, {...x, cur: 'EUR', country: 'ES'});
  assert.deepEqual([e.amount, e.cur, e.eur, e.rate, e.country], [50, 'EUR', 50, 1, 'ES']);
  assert.deepEqual(S.days.map(d => [d.id, d.country]).sort(), [['d', 'ES'], ['d2', 'MA']], 'el día que creó el apunte sigue a su país; los demás no');
  // importado sin cambio: el total en euros no se toca si no cambian importe ni moneda
  const i = {...e, cur: 'MAD', rate: null, rateKind: 'propio', eur: 7};
  await editExpense(i, {...x, country: 'ES'});
  assert.equal(i.eur, 7);
  await editExpense(i, {...x, amount: 100, country: 'ES'});
  assert.equal(i.eur, 14, 'sin cambio guardado, el que sale de sus euros');
  // otra fecha: su día se va con él, con su cuentakilómetros; un gasto sin km ni noche no toca el día de otro
  await editExpense(e, {...x, cur: 'EUR', country: 'FR', date: '2027-01-03'});
  assert.deepEqual(S.days.filter(d => d.id === 'd').map(d => [d.date, d.country, d.odo]), [['2027-01-03', 'FR', 500]]);
  const cafe = {...e, id: 'c', odo: null}; S.expenses.push(cafe);
  await editExpense(cafe, {...x, cur: 'EUR', country: 'ES', date: '2027-01-03'});
  assert.equal(S.days.find(d => d.id === 'd').country, 'FR');
});

test('elegir país: los de la ruta en uso primero y el resto por zonas, cada uno una vez', () => {
  const {ski} = twoRoutes(); S.active = ski.id;
  const cs = [...String(countryOptions('MA')).matchAll(/value="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(new Set(cs.slice(0, 2)), new Set(['ES', 'AD']));
  assert.equal(new Set(cs).size, cs.length); assert.deepEqual([...cs].sort(), Object.keys(DB.countries).sort(), 'todos los de la base');
  const h = String(countryOptions('MA', ['RU', 'ES']));
  assert.match(h, /^<optgroup label="De tu ruta">/); assert.match(h, /value="MA" selected/);
  assert.equal(h.match(/value="ES"/g).length, 1, 'uno añadido que ya está no se repite');
});

test('foto de una ficha: cámara o galería; con foto, también verla y borrarla', () => {
  const o = {act: 'expPhoto', id: 'ep_1', key: '1', see: 'photoSee', del: 'expPhotoDel'};
  const no = String(photoMenu(o)), yes = String(photoMenu({...o, has: true}));
  for (const h of [no, yes]) {
    assert.match(h, /id="ep_1_cam" accept="image\/\*" capture="environment" data-ch="expPhoto" data-id="1"/);
    assert.match(h, /id="ep_1" accept="image\/\*"  data-ch="expPhoto" data-id="1"/);
  }
  assert.doesNotMatch(no, /photoSee|expPhotoDel|✓/); assert.match(yes, /photoSee/); assert.match(yes, /expPhotoDel/); assert.match(yes, /✓/);
  assert.equal(photoBtns(o).filter(x => String(x)).length, 4);
});

test('punto marcado: su foto se cambia y se borra después, también en la viñeta del roadbook hecha con ella', async () => {
  fresh(); await import('../js/markui.js');
  const p = {id: 'pt_1', lat: 1, lon: 1, name: '⚠ 12:00', photo: 'pto_a'}, otra = {id: 'r2', photo: 'pto_b'};
  S.layers.push({id: 'L1', name: 'Pista', lines: [], pts: [p], rb: {rows: [{id: 'r1', photo: 'pto_a'}, otra]}});
  const conf = globalThis.confirm; globalThis.confirm = () => true;
  try { await handler('click', 'markPhotoDel')({dataset: {id: 'pt_1'}}); } finally { globalThis.confirm = conf; }
  const ly = S.layers.find(l => l.id === 'L1');
  assert.ok(!ly.pts[0].photo); assert.deepEqual(ly.rb.rows.map(r => r.photo), [undefined, 'pto_b']);
});
