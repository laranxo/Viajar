// Pruebas del registro diario (sin DOM). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {saveDay, lastUsed, bumpOdo, tripDates, daily, averages} from '../js/journal.js';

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
  assert.deepEqual(lastUsed(E, []), {country: 'MA', cur: 'MAD', pay: 'efectivo'});
  // el día más reciente manda sobre el país: ya en Mauritania, la moneda MAD no vale
  assert.deepEqual(lastUsed(E, [{date: '2027-01-04', country: 'MR'}]), {country: 'MR', cur: null, pay: 'efectivo'});
  assert.deepEqual(lastUsed([], []), {country: null, cur: null, pay: null});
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
