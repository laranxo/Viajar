// Gastos repartidos (js/split.js y Gastos). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, els} from './helpers.mjs';
import {parsePeople, balances, settle, lastPayer, peopleOf, splitSummary} from '../js/split.js';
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
  assert.match(out, /id="q_by"/);
  assert.match(out, /1 gasto sin quién pagó/);
  assert.match(out, /Manu paga 10,00 € a Ana/);
  els.set('#splitTo', {value: 'Manu'});
  await handler('submit', 'splitAssign')();
  assert.equal(S.expenses[0].by, 'Manu');
  assert.match(String(gastos.view()), /Ana paga 15,00 € a Manu/);
});

test('repartos con peso por persona y transferencias ya hechas (D-12)', () => {
  const P = ['Pérez', 'Luis'], G = [{kind: 'gasto', eur: 100, by: 'Luis'}];
  // una familia de 3 y una pareja: 60 y 40
  const B = balances(G, P, {weights: {Pérez: 3, Luis: 2}});
  assert.deepEqual(P.map(p => Math.round(B.per[p].share)), [60, 40]);
  assert.deepEqual(B.transfers, [{from: 'Pérez', to: 'Luis', eur: 60}]);
  // pagada a medias: queda lo que falta; pagada entera: en paz
  assert.deepEqual(balances(G, P, {weights: {Pérez: 3, Luis: 2}, settled: [{from: 'Pérez', to: 'Luis', eur: 20}]}).transfers, [{from: 'Pérez', to: 'Luis', eur: 40}]);
  assert.deepEqual(balances(G, P, {weights: {Pérez: 3, Luis: 2}, settled: [{from: 'Pérez', to: 'Luis', eur: 60}]}).transfers, []);
  // un peso raro cuenta como 1; una transferencia de alguien que ya no está, no cuenta
  assert.deepEqual(balances(G, P, {weights: {Pérez: -2}, settled: [{from: 'X', to: 'Luis', eur: 50}]}).transfers, [{from: 'Pérez', to: 'Luis', eur: 50}]);
  const txt = splitSummary('Cuentas', B, P, v => v.toFixed(2), (k, o) => `${k} ${JSON.stringify(o)}`);
  assert.match(txt, /^Cuentas\n• Pérez: .*"net":"-60.00"/);
  assert.match(txt, /💸 split.pay .*"from":"Pérez"/);
});

test('Gastos: peso, «Hecho», quitarla y compartir el resumen', async () => {
  fresh();
  S.expenses.push(entry({eur: 100, amount: 100, by: 'Luis'}));
  journal().people = ['Ana', 'Luis'];
  await handler('change', 'splitW')({value: '3', dataset: {p: 'Ana'}});
  assert.deepEqual(journal().weights, {Ana: 3});
  assert.match(String(gastos.view()), /Ana paga 75,00 € a Luis/);
  await handler('click', 'splitDone')({dataset: {from: 'Ana', to: 'Luis', eur: '75'}});
  await handler('click', 'splitDone')({dataset: {from: 'X', to: 'Luis', eur: '5'}}); // alguien que no está: nada
  assert.equal(journal().settled.length, 1);
  assert.match(String(gastos.view()), /Estáis en paz/);
  assert.match(String(gastos.view()), /Transferencias hechas \(1\)/);
  globalThis.confirm = () => false;
  await handler('click', 'splitUndo')({dataset: {i: '0'}});
  assert.equal(journal().settled.length, 1, 'pregunta antes: si dices que no, sigue');
  globalThis.confirm = () => true;
  await handler('click', 'splitUndo')({dataset: {i: '0'}});
  assert.deepEqual(journal().settled, []);
  let sent = '';
  const nav = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {value: {share: async x => { sent = x.text; }}, configurable: true});
  try { await handler('click', 'splitShare')(); } finally { Object.defineProperty(globalThis, 'navigator', {value: nav, configurable: true}); }
  assert.match(sent, /Ana: ha pagado 0,00 €, le toca 75,00 €, saldo -75,00 €/);
});
