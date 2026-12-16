// Gastos repartidos (js/split.js y Gastos). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, els} from './helpers.mjs';
import {parsePeople, balances, settle, lastPayer, peopleOf} from '../js/split.js';
import {S, journal} from '../js/model.js';
import {handler} from '../js/events.js';
import * as gastos from '../js/views/gastos.js';

test('lee los nombres con comas, punto y coma o «y»', () => {
  assert.deepEqual(parsePeople('Manu, Ana y Luis'), ['Manu', 'Ana', 'Luis']);
  assert.deepEqual(parsePeople('Manu;Ana;Manu'), ['Manu', 'Ana']);
  assert.deepEqual(parsePeople(''), []);
  assert.deepEqual(peopleOf({people: [' Manu ', '', 'Ana']}), ['Manu', 'Ana']);
});

test('reparte lo pagado entre todos o solo para quien es, sin contar ingresos ni los que no tienen pagador', () => {
  const P = ['Manu', 'Ana', 'Luis'];
  const B = balances([
    {kind: 'gasto', eur: 90, by: 'Manu'},                   // 30 cada uno
    {kind: 'gasto', eur: 30, by: 'Ana', for: ['Luis']},     // solo Luis
    {kind: 'gasto', eur: 12, by: 'Luis', for: ['Ana', 'X']}, // X ya no está: solo Ana
    {kind: 'ingreso', eur: 500, by: 'Manu'},
    {kind: 'gasto', eur: 40}                                 // sin pagador
  ], P);
  assert.equal(B.unassigned, 1);
  assert.equal(B.total, 132);
  assert.deepEqual(Object.fromEntries(P.map(p => [p, Math.round(B.per[p].net * 100) / 100])), {Manu: 60, Ana: -12, Luis: -48});
  assert.deepEqual(B.transfers, [{from: 'Luis', to: 'Manu', eur: 48}, {from: 'Ana', to: 'Manu', eur: 12}]);
  const sum = B.transfers.reduce((a, x) => a + x.eur, 0);
  assert.equal(sum, 60, 'las transferencias cuadran el saldo');
});

test('con una sola persona no hay cuentas; en paz, ninguna transferencia', () => {
  assert.deepEqual(balances([{kind: 'gasto', eur: 10, by: 'Manu'}], ['Manu']).transfers, []);
  assert.deepEqual(settle({a: {net: 0.001}, b: {net: -0.001}}), []);
  assert.equal(lastPayer([{date: '2027-01-02', by: 'Ana'}, {date: '2027-01-01', by: 'Manu'}], ['Manu', 'Ana']), 'Ana');
});

test('Gastos: personas del diario, cuentas y asignar los antiguos', async () => {
  fresh();
  S.expenses.push(entry({eur: 50, amount: 50}), entry({eur: 20, amount: 20, by: 'Ana'}));
  assert.match(String(gastos.view()), /Escribe al menos dos nombres/);
  await handler('change', 'splitPeople')({value: 'Manu, Ana'});
  assert.deepEqual(journal().people, ['Manu', 'Ana']);
  const out = String(gastos.view());
  assert.match(out, /id="e_by"/);
  assert.match(out, /1 gasto sin quién pagó/);
  assert.match(out, /Manu paga 10,00 € a Ana/);
  els.set('#splitTo', {value: 'Manu'});
  await handler('submit', 'splitAssign')();
  assert.equal(S.expenses[0].by, 'Manu');
  assert.match(String(gastos.view()), /Ana paga 15,00 € a Manu/);
});
