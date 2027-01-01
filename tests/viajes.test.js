// Cada ruta, un viaje: diario, gastos, presupuesto, noches y vehículo propios (js/model.js, js/tripui.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {fresh, entry, els, toasts, input} from './helpers.mjs';
import {S, DB, newScenario, scn, journal, jName, useRoute, useVehicle, useJournal, useState, settleTrip, budgetOf, nightsOf, looseJournal, assignJournal, dropRoute, dropVehicle, routeJournal} from '../js/model.js';
import {STATE_VERSION, migrate} from '../js/migrate.js';
import {guessRoute} from '../js/tripui.js';
import {compute} from '../js/calc.js';
import {editExpense, addExpense, tripNow} from '../js/expenses.js';
import {stageKm} from '../js/fitdays.js';
import {applyRoute, undo} from '../js/route.js';
import {untouched} from '../js/routeformui.js';
import {packJournal, mergeJournal} from '../js/journal.js';
import {pack, mergeSync, syncInfo} from '../js/sync.js';
import {handler, setRenderer} from '../js/events.js';
import {view as gastos} from '../js/views/gastos.js';
import {view as hoy} from '../js/views/hoy.js';
import {view as diario} from '../js/views/diario.js';
import {view as presupuesto} from '../js/views/presupuesto.js';
import '../js/views/escenarios.js';

setRenderer(() => {});
const base = id => DB.routes.find(r => r.id === id) || DB.routes.find(r => r.legs.some(l => DB.places.find(p => p.id === l[1])?.country === 'MA'));
/** Marruecos (en uso) y esquí, sin diario aún; con old, un diario de antes con apuntes en Marruecos. */
function two(old = false) {
  fresh();
  const ma = newScenario(base('MA')), ski = newScenario(base('R_AD_SKI'));
  S.scenarios = [ma, ski]; S.active = ma.id;
  if (old) {
    S.expenses.push(entry({id: 'm1', country: 'MA'}), entry({id: 'm2', country: 'MA'}), entry({id: 's1', country: 'ES', odo: 900, date: '2027-01-12'}));
    S.days.push({id: 'd1', journal: S.journalId, date: '2027-01-12', country: 'ES', odo: 900, place: {}, notes: '', from: 'gasto'});
  }
  return {ma, ski};
}
const total = st => [st.expenses.length, st.days.length];

test('al cambiar de ruta cambian diario, presupuesto, noches y vehículo; al volver, todo como estaba', async () => {
  const {ma, ski} = two(); settleTrip();
  delete S.vehicle.example;
  const truck = S.vehicleId, car = {...structuredClone(S.vehicle), id: 'coche', name: 'Coche'};
  S.vehicles.push(car);
  await handler('change', 'budget')(input('4000', {k: 'budget'}));
  await handler('change', 'nights')(input('100', {k: 'camping'}));
  S.expenses.push(entry({id: 'm1'}));
  const J = S.journalId;
  useRoute(ski.id);
  assert.notEqual(S.journalId, J); assert.equal(jName(journal()), ski.name, 'sin nombre propio, el de la ruta');
  assert.equal(S.vehicleId, truck, 'sin vehículo propio, sigue el que llevabas: no se supone otro');
  useVehicle('coche');
  await handler('change', 'budget')(input('600', {k: 'budget'}));
  await handler('change', 'nights')(input('100', {k: 'hotel'}));
  await handler('change', 'nights')(input('0', {k: 'camping'}));
  S.expenses.push(entry({id: 's1'}));
  useRoute(ma.id);
  assert.deepEqual([S.journalId, S.vehicleId, budgetOf(), nightsOf().camping, nightsOf().hotel], [J, truck, 4000, 100, 0]);
  useRoute(ski.id);
  assert.deepEqual([S.vehicleId, budgetOf(), nightsOf().camping, nightsOf().hotel], ['coche', 600, 0, 100]);
  assert.equal(S.expenses.filter(e => e.journal === S.journalId).map(e => e.id).join(), 's1');
  // vaciar el presupuesto de una ruta no vuelve al general
  S.settings.budget = 99; await handler('change', 'budget')(input('', {k: 'budget'}));
  assert.equal(budgetOf(), null);
});

test('las noches de cada ruta entran en su cálculo', () => {
  const {ma} = two(), a = compute(ma).cost.vida;
  ma.nights = {camping: 0, libre: 0, hotel: 100};
  assert.ok(compute(ma).cost.vida > a);
});

test('pasar por rutas sin apuntar nada no deja diarios vacíos; el vehículo de ejemplo no se queda en una ruta', () => {
  const {ma, ski} = two(); settleTrip();
  for (const r of [ski, ma, ski, ma]) useRoute(r.id);
  assert.deepEqual(S.journals.map(j => j.scenario), [ma.id]);
  assert.equal(ma.vehicle, undefined);
});

test('diario de antes: nada se mueve hasta que dices de qué ruta es; entonces se lleva su presupuesto y sus noches', async () => {
  const {ma, ski} = two(true), J = S.journalId, n = total(S);
  S.settings.budget = 4000; S.settings.nights = {camping: 30, libre: 70, hotel: 0};
  S.active = ski.id; settleTrip();
  assert.equal(S.journalId, J, 'sigue en uso hasta responder'); assert.equal(looseJournal().id, J);
  useRoute(ma.id); useRoute(ski.id);
  assert.equal(S.journalId, J); assert.deepEqual(total(S), n);
  assert.equal(guessRoute(journal()).id, ma.id, 'propone la ruta que cubre más apuntes');
  for (const v of [gastos, hoy, diario]) assert.match(String(v()), /data-act="tripAssign"/);
  els.set('#tripRoute', {value: ma.id});
  await handler('click', 'tripAssign')();
  assert.equal(S.active, ski.id, 'la ruta en uso no cambia');
  assert.equal(routeJournal(ma).id, J); assert.notEqual(S.journalId, J);
  assert.deepEqual(total(S), n, 'no se pierde ni se mueve nada');
  assert.ok(S.expenses.every(e => e.journal === J));
  assert.deepEqual([budgetOf(ma), budgetOf(ski), nightsOf(ma).libre], [4000, null, 70]);
  assert.equal(looseJournal(), null);
  assert.doesNotMatch(String(gastos()), /tripAssign/);
  assert.match(toasts.at(-1), new RegExp(ma.name.slice(0, 6)));
});

test('con una sola ruta no se pregunta; con un diario ya unido, al abrir se usa el de la ruta en uso', () => {
  const {ma, ski} = two(true);
  S.scenarios = [ma]; settleTrip();
  assert.equal(journal().scenario, ma.id);
  S.scenarios.push(ski); S.active = ski.id; settleTrip();
  assert.equal(journal().scenario, ski.id);
  assert.deepEqual(total(S), [3, 1]);
});

test('pasar un apunte a otra ruta: cambia de diario con su día y el de antes se rehace', async () => {
  const {ma, ski} = two(true); assignJournal(journal(), ma.id);
  const from = S.journalId, e = S.expenses.find(x => x.id === 's1');
  els.set('#x', {});
  handler('click', 'expEdit')({dataset: {id: 's1'}});
  assert.match(String(gastos()), /id="e_r"/);
  handler('click', 'expEditNo')();
  useRoute(ski.id);
  const to = S.journalId;
  await editExpense(e, {...e, journal: to});
  assert.equal(e.journal, to);
  assert.deepEqual(S.days.map(d => [d.id, d.journal, d.odo]), [['d1', to, 900]]);
  assert.equal(S.expenses.filter(x => x.journal === from).length, 2);
});

test('elegir un diario pasa a su ruta; borrar una ruta conserva su diario con el nombre de la ruta', () => {
  const {ma, ski} = two(true); assignJournal(journal(), ma.id);
  const J = S.journalId;
  useRoute(ski.id); useJournal(J);
  assert.deepEqual([S.active, S.journalId], [ma.id, J]);
  dropRoute(ma.id);
  assert.equal(S.active, ski.id); assert.deepEqual(total(S), [3, 1]);
  assert.equal(jName(S.journals.find(j => j.id === J)), ma.name);
  useJournal(J); assert.deepEqual([S.active, S.journalId], [ski.id, J], 'se puede seguir viendo');
  dropRoute(ski.id); assert.equal(S.scenarios.length, 1, 'la última no se borra');
});

test('una copia de la versión anterior se abre entera: mismos diarios, días, apuntes y presupuesto', () => {
  const {ski} = two(true), old = JSON.parse(JSON.stringify(S));
  Object.assign(old, {v: 9, active: ski.id}); old.settings.budget = 1234;
  old.journals.push({id: 'j9', name: 'Islandia', scenario: null, created: '2026-01-01'}); old.expenses.push({...old.expenses[0], id: 'i1', journal: 'j9'});
  useState(structuredClone(old));
  assert.equal(S.v, STATE_VERSION);
  assert.deepEqual(S.expenses, old.expenses); assert.deepEqual(S.days, old.days);
  assert.deepEqual(S.journals.map(j => [j.id, j.scenario]), old.journals.map(j => [j.id, j.scenario]));
  assert.equal(budgetOf(), 1234); assert.ok(looseJournal());
  // valores imposibles de una ruta (copia tocada a mano): se quitan
  old.scenarios[0].budget = 'x'; old.scenarios[0].nights = [1]; old.scenarios[1].nights = {hotel: -5};
  useState(structuredClone(old));
  assert.ok(!('budget' in S.scenarios[0]) && !('nights' in S.scenarios[0])); assert.ok(S.scenarios[1].nights.hotel >= 0);
});

test('sincronizar: el diario de la misma ruta es uno solo, también si cada móvil tenía la ruta con otro id, y el vehículo sigue al suyo', () => {
  const phone = id => { fresh(); S.scenarios = [{...newScenario(base('R_AD_SKI')), id}]; S.active = id; settleTrip(); delete S.vehicle.example; useVehicle(S.vehicleId);
    S.expenses.push(entry({id: 'e_' + id})); S.days.push({id: 'd_' + id, journal: S.journalId, date: '2027-01-02', country: 'AD', place: {}, notes: ''}); const st = structuredClone(S); syncInfo(st).name = id; return {st, sent: {}}; };
  const send = (a, b) => { const {pkg, sent} = pack(a.st, a.sent); a.sent = sent; b.st = mergeSync(b.st, structuredClone(pkg), b.sent).state; };
  const A = phone('rA'), B = phone('rB');
  for (let i = 0; i < 2; i++) { send(A, B); send(B, A); }
  for (const {st} of [A, B]) {
    assert.equal(st.scenarios.length, 1); assert.equal(st.journals.length, 1);
    assert.equal(st.journals[0].scenario, st.scenarios[0].id); assert.equal(st.journalId, st.journals[0].id);
    assert.deepEqual(st.expenses.map(e => e.journal), Array(2).fill(st.journals[0].id)); assert.equal(st.days.length, 2);
    assert.ok(st.days.every(d => d.journal === st.journals[0].id));
    assert.ok(st.vehicles.some(v => v.id === st.scenarios[0].vehicle));
  }
});

test('la ruta y el vehículo en uso solo se cambian con useRoute y useVehicle', () => {
  const files = ['js/', 'js/views/'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js')).map(f => d + f));
  const bad = files.filter(f => f !== 'js/model.js' && /\bS\.(active|vehicleId) = /.test(readFileSync(new URL('../' + f, import.meta.url), 'utf8')));
  assert.deepEqual(bad, []);
  assert.match(String(presupuesto()), /data-ch="budget"/);
});

/* ---------- Revisión del PR: nada apuntado se pierde de vista ---------- */
test('al migrar: un diario unido a una ruta ya borrada vuelve a preguntar; uno ya unido se lleva el presupuesto que había para todas', () => {
  const was = {version: 9, active: 'b', scenarios: [{id: 'a', legs: []}, {id: 'b', legs: [], trip: 't9'}], journals: [{id: 'j1', scenario: 'borrada'}, {id: 'j2', scenario: 'b'}], journalId: 'j2', settings: {budget: 4000, nights: {camping: 100}}, expenses: [], days: []};
  const s = migrate(was);
  assert.deepEqual(s.journals.map(j => j.scenario), [null, 't9']);
  assert.deepEqual([s.scenarios[1].budget, s.scenarios[1].nights, s.settings.budget, s.scenarios[0].budget], [4000, {camping: 100}, null, undefined]);
});

test('cambiar la ruta entera por otra es otro viaje: diario vacío, el de antes con su nombre, y Deshacer vuelve a él', () => {
  const {ma} = two(); settleTrip(); S.expenses.push(entry({id: 'm1'})); ma.budget = 4000;
  const J = S.journalId, name = ma.name;
  applyRoute(ma, DB.routes.find(r => r.id === 'R_AD_SKI'));
  assert.notEqual(S.journalId, J); assert.equal(jName(journal()), ma.name);
  assert.equal(S.journals.find(j => j.id === J).name, name);
  undo(ma);
  assert.deepEqual([S.journalId, budgetOf(), S.journals.length], [J, 4000, 1]);
});

test('con dos diarios en una ruta se vuelve al que usabas; con uno suelto, elegir una ruta con diario abre el suyo', () => {
  const {ma, ski} = two(); settleTrip();
  const A = S.journalId; S.expenses.push(entry({id: 'm1'}));
  S.journals.push({id: 'B', name: 'Otro', scenario: ma.id}, {id: 'isl', name: 'Islandia', scenario: null});
  useRoute(ski.id); useRoute(ma.id);
  assert.equal(S.journalId, A);
  S.expenses.push(entry({id: 'i1', journal: 'isl'})); useJournal('isl'); settleTrip();
  assert.equal(S.journalId, 'isl', 'al abrir la app sigue el que mirabas');
  useRoute(ma.id);
  assert.equal(S.journalId, A);
});

test('un gasto del diario de una ruta borrada se pasa a la ruta en uso', async () => {
  const {ma, ski} = two(); settleTrip(); S.expenses.push(entry({id: 'm1'})); const J = S.journalId;
  dropRoute(ma.id); useJournal(J);
  await handler('click', 'expEdit')({dataset: {id: 'm1'}});
  assert.match(String(gastos()), /id="e_r"><option value=""[^>]*>—/);
  els.set('#e_amt', input('10')); els.set('#e_r', input(ski.id)); els.set('#e_cur', input('EUR')); els.set('#e_c', input('ES')); els.set('#e_cat', input('vida')); els.set('#e_date', input('2026-12-20')); els.set('#e_pay', input('')); els.set('#e_n', input(''));
  await handler('submit', 'expSave')({dataset: {id: 'm1'}, querySelectorAll: () => []});
  assert.equal(S.expenses[0].journal, routeJournal(ski).id);
});

test('una ruta de la app con la que ya has viajado no se reutiliza como nueva', () => {
  const {ski} = two(), r = DB.routes.find(x => x.id === 'R_AD_SKI');
  assert.equal(untouched(r), ski);
  S.journals.push({id: 'x', name: '', scenario: ski.id}); S.expenses.push(entry({id: 'e', journal: 'x'}));
  assert.equal(untouched(r), undefined);
});

test('un gasto que espera a la red se queda en el viaje en que se apuntó', async () => {
  const {ski} = two(); settleTrip(); const J = S.journalId, trip = tripNow();
  useRoute(ski.id);
  const e = await addExpense({trip, date: '2026-12-20', country: 'MA', cat: 'vida', amount: 5, cur: 'EUR'});
  assert.equal(e.journal, J);
});

test('contestar no borra el presupuesto de antes si la ruta ya tiene el suyo; con una sola ruta, se lo lleva ella', () => {
  const {ma, ski} = two(true); S.settings.budget = 4000; ski.budget = 600;
  assignJournal(journal(), ski.id);
  assert.deepEqual([budgetOf(ski), budgetOf(ma)], [600, 4000]);
  const one = two(true); S.scenarios = [one.ma]; S.settings.budget = 4000; settleTrip();
  assert.deepEqual([one.ma.budget, S.settings.budget], [4000, null]);
});

test('cada ruta se calcula con su vehículo, y al borrar uno las rutas que lo llevaban lo olvidan', () => {
  const {ma, ski} = two(); settleTrip(); delete S.vehicle.example;
  const truck = S.vehicleId; S.vehicles.push({...structuredClone(S.vehicle), id: 'coche', consumption: S.vehicle.consumption / 4});
  ma.vehicle = truck; const withTruck = compute(ma).cost.combustible;
  useRoute(ski.id); useVehicle('coche');
  assert.equal(compute(ma).cost.combustible, withTruck); assert.equal(S.vehicleId, 'coche');
  ma.vehicle = 'coche'; dropVehicle('coche');
  assert.deepEqual([ma.vehicle, S.vehicleId, ski.vehicle], [undefined, truck, truck]);
});

test('sincronizar: lo apuntado en un diario que el otro borró por vacío no se queda sin diario; el vehículo de cada ruta no viaja', () => {
  const {ma, ski} = two(); S.journals = [{id: 'j1', name: '', scenario: null}]; S.journalId = 'j1';
  const A = structuredClone(S), B = structuredClone(S); syncInfo(A).me = 'A'; syncInfo(B).me = 'B';
  const p1 = pack(A, {}), b1 = mergeSync(B, p1.pkg, {}).state, p2 = pack(b1, {}), a1 = mergeSync(A, p2.pkg, p1.sent).state; // los dos, al día
  const st = structuredClone(b1); st.expenses.push(entry({id: 'deB', journal: 'j1'})); st.scenarios[0].vehicle = 'vB';
  a1.journals = [{id: 'j_' + ma.id, name: '', scenario: ma.id}]; a1.journalId = a1.journals[0].id; a1.scenarios[0].vehicle = 'vA';
  const p3 = pack(a1, p1.sent), b2 = mergeSync(st, p3.pkg, p2.sent).state;
  assert.ok(b2.journals.some(j => j.id === 'j1')); assert.equal(b2.scenarios.find(x => x.id === ma.id).vehicle, 'vB');
  const p4 = pack(b2, p2.sent), a2 = mergeSync(a1, p4.pkg, p3.sent).state;
  assert.ok(a2.expenses.some(e => e.id === 'deB') && a2.journals.some(j => j.id === 'j1'));
  assert.equal(a2.scenarios.find(x => x.id === ma.id).vehicle, 'vA'); assert.ok(ski);
});

test('sincronizar por primera vez: la misma ruta es una aunque solo uno le haya puesto presupuesto, con las personas de los dos', () => {
  const {ma} = two(); S.scenarios = [ma];
  const mk = (id, people, budget) => { const s = structuredClone(S); syncInfo(s).me = 'm' + id; Object.assign(s.scenarios[0], {id, ...budget && {budget}}); s.active = id; s.journals = [{id: 'j_' + id, name: '', scenario: id, ...people && {people, weights: {Ana: 2}}}]; s.journalId = 'j_' + id; s.expenses = [entry({id: 'e' + id, journal: 'j_' + id})]; return s; };
  const r = mergeSync(mk('a', ['Manu', 'Ana'], 4000), pack(mk('b'), {}).pkg, {}).state;
  assert.equal(r.scenarios.length, 1); assert.equal(r.scenarios[0].budget, 4000);
  assert.deepEqual(r.journals.map(j => [j.id, j.people, j.weights]), [['j_b', ['Manu', 'Ana'], {Ana: 2}]]);
  assert.deepEqual(r.expenses.map(e => e.journal), ['j_b', 'j_b']); assert.equal(r.journalId, 'j_b');
});

test('un diario enviado a otro móvil lleva el nombre de su ruta y llega sin ruta si allí no está', () => {
  const {ma} = two(); settleTrip(); S.expenses.push(entry({id: 'm1'}));
  const pkg = structuredClone(packJournal(S.journalId)), name = ma.name;
  two(); mergeJournal(pkg);
  const J = S.journals.at(-1);
  assert.deepEqual([J.name, J.scenario], [name, null]);
});

test('la ruta con la que ya viajaste recuerda su vehículo, aunque sea el de ejemplo y el diario aún no tenga ruta', () => {
  const {ma, ski} = two(true), truck = S.vehicleId;
  assert.ok(S.vehicle.example);
  S.vehicles.push({...structuredClone(S.vehicle), id: 'coche', example: undefined});
  useRoute(ski.id); useVehicle('coche'); useRoute(ma.id);
  assert.equal(S.vehicleId, truck);
  const b = two(true); S.active = b.ski.id; assignJournal(journal(), b.ma.id); // al actualizar ya estabas en la otra
  assert.equal(b.ma.vehicle, S.vehicleId);
});

/* ---------- Segunda revisión ---------- */
test('pasar un gasto a una ruta que ya tiene ese día: las fotos y las salidas del día de antes van con él', async () => {
  const {ma, ski} = two(); settleTrip(); const A = S.journalId; useRoute(ski.id); const B = S.journalId; useRoute(ma.id);
  S.journals.push({id: B, name: '', scenario: ski.id});
  S.expenses.push(entry({id: 'e', journal: A, date: '2026-12-20', odo: 900}));
  S.days.push({id: 'da', journal: A, date: '2026-12-20', odo: 900, from: 'gasto', photos: ['ph1'], photoAt: {ph1: [1, 2]}, place: {}}, {id: 'db', journal: B, date: '2026-12-20', odo: 100, photos: ['ph2'], place: {}});
  S.layers = [{id: 'l', day: 'da'}];
  await editExpense(S.expenses[0], {...S.expenses[0], journal: B});
  assert.deepEqual(S.days.map(d => [d.id, d.odo, d.photos, d.photoAt]), [['db', 900, ['ph2', 'ph1'], {ph1: [1, 2]}]]);
  assert.equal(S.layers[0].day, 'db');
});

test('sincronizar: la ruta que el otro borró se queda si aquí hay algo nuevo apuntado en ella', () => {
  const {ma} = two(); settleTrip();
  const A = structuredClone(S), B = structuredClone(S); syncInfo(A).me = 'A'; syncInfo(B).me = 'B';
  const p1 = pack(A, {}), b1 = mergeSync(B, p1.pkg, {}).state, p2 = pack(b1, {}), a1 = mergeSync(A, p2.pkg, p1.sent).state;
  const gone = structuredClone(a1); gone.scenarios = gone.scenarios.filter(x => x.id !== ma.id); gone.journals = [{id: 'otro', name: '', scenario: gone.scenarios[0].id}];
  const pkg = pack(gone, p1.sent).pkg, here = structuredClone(b1);
  assert.ok(!mergeSync(here, pkg, p2.sent).state.scenarios.some(x => x.id === ma.id), 'sin nada nuevo, se borra');
  here.expenses.push(entry({id: 'n', journal: 'j_' + ma.id}));
  const r = mergeSync(here, pkg, p2.sent).state;
  assert.ok(r.scenarios.some(x => x.id === ma.id)); assert.ok(r.journals.some(j => j.id === 'j_' + ma.id));
});

test('sustituir la ruta no se queda con un diario de otro viaje; un apunte sin su diario vuelve a salir', () => {
  const {ma} = two(); S.scenarios = [ma]; settleTrip();
  S.journals.unshift({id: 'isl', name: 'Islandia', scenario: null, apart: true}); S.expenses.push(entry({id: 'i', journal: 'isl'}));
  applyRoute(ma, DB.routes.find(r => r.id === 'R_AD_SKI'));
  assert.equal(journal().scenario, ma.trip); assert.equal(S.journals[0].scenario, null);
  useState({...structuredClone(S), expenses: [entry({id: 'h', journal: 'perdido'})]});
  assert.equal(looseJournal().id, 'perdido');
});

test('con una sola ruta que ya tiene diario, otro diario abierto no se le une solo; «de ninguna» lo deja aparte y no se vuelve a preguntar', async () => {
  const {ma} = two(); S.scenarios = [ma]; settleTrip(); S.expenses.push(entry({id: 'm'}), entry({id: 'a', journal: 'ana'}));
  const J = S.journalId; S.journals.push({id: 'ana', name: 'Ana', scenario: null}); S.journalId = 'ana'; settleTrip();
  assert.equal(looseJournal().id, 'ana'); assert.match(String(gastos()), /dejarlos aparte/);
  els.set('#tripRoute', {value: ''}); await handler('click', 'tripAssign')();
  assert.deepEqual([looseJournal(), S.journalId, S.expenses.length], [null, J, 2]);
});

test('si la ruta ya tenía diario, al abrirla sale el que acabas de decir, y se avisa de que hay dos', async () => {
  const {ma, ski} = two(true), old = S.journalId;
  S.journals.push({id: 'jb', name: '', scenario: ski.id}); S.expenses.push(entry({id: 'b', journal: 'jb'}));
  useRoute(ski.id); useRoute(ma.id);
  assert.equal(looseJournal().id, old, 'ir y volver no quita la pregunta');
  els.set('#tripRoute', {value: ski.id}); await handler('click', 'tripAssign')();
  assert.match(toasts.at(-1), /dos diarios/);
  useRoute(ski.id); assert.equal(S.journalId, old);
});

test('corregir la ruta de un diario se lleva el presupuesto que le tocó por error', () => {
  const {ma, ski} = two(true); S.settings.budget = 4000; const J = journal();
  assignJournal(J, ski.id); assignJournal(J, ma.id);
  assert.deepEqual([budgetOf(ma), budgetOf(ski)], [4000, null]);
});

test('al migrar: un diario con apuntes unido a una ruta que no es la que está en uso sigue a la vista y pregunta', () => {
  const s = migrate({version: 9, active: 'a', scenarios: [{id: 'a', legs: []}, {id: 'b', legs: []}], journals: [{id: 'j', scenario: 'b'}], journalId: 'j', settings: {budget: 4000}, expenses: [{id: 'e', journal: 'j'}], days: []});
  assert.deepEqual([s.journals[0].scenario, s.settings.budget], [null, 4000]);
});

test('deshacer el cambio de ruta: lo apuntado en la nueva se pregunta, y vuelve el vehículo', () => {
  const {ma} = two(); S.vehicles.push({...structuredClone(S.vehicle), id: 'coche', example: undefined}); ma.vehicle = S.vehicleId; settleTrip();
  const truck = S.vehicleId, J = S.journalId; S.expenses.push(entry({id: 'm'}));
  applyRoute(ma, DB.routes.find(r => r.id === 'R_AD_SKI')); useVehicle('coche'); const N = S.journalId; S.expenses.push(entry({id: 'n'}));
  undo(ma);
  assert.deepEqual([S.journalId, S.vehicleId, looseJournal().id], [J, truck, N]);
});

test('un gasto que espera y cuyo diario vacío se fue al cambiar de ruta vuelve con él', async () => {
  const {ma, ski} = two(); S.journals = [{id: 'j1', name: '', scenario: ma.id}]; S.journalId = 'j1';
  const trip = tripNow(); useRoute(ski.id);
  assert.ok(!S.journals.some(j => j.id === 'j1'));
  await addExpense({trip, date: '2026-12-20', country: 'MA', cat: 'vida', amount: 5, cur: 'EUR'});
  useRoute(ma.id); assert.equal(S.expenses[0].journal, S.journalId);
});

test('las etapas de las demás rutas no cambian con el vehículo de la que está en uso', () => {
  const {ma, ski} = two(); delete S.vehicle.example; ma.vehicle = S.vehicleId; S.vehicle.speed = 60; const km = stageKm(ma);
  S.vehicles.push({...structuredClone(S.vehicle), id: 'coche', speed: 110}); useRoute(ski.id); useVehicle('coche');
  assert.equal(stageKm(ma), km);
});
