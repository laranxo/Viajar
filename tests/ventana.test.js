// La misma ventana para crear y para editar (js/formui.js): gastos, averías, «Hecho hoy», tareas, documentos, talleres,
// diarios, países, ferris, pasos y datos. Hasta «Guardar» no se crea nada, y lo corregido llega a toda la app.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, toasts} from './helpers.mjs';
import * as M from '../js/model.js';
import {handler, commitData} from '../js/events.js';
import {formOpen} from '../js/formui.js';
import {today} from '../js/util.js';
import {odoNow} from '../js/tripnow.js';
import {defaultMaint} from '../js/maint.js';
import {view as hoy} from '../js/views/hoy.js';
import {view as gastos} from '../js/views/gastos.js';
import {view as mant} from '../js/views/mantenimiento.js';
import '../js/views/papeles.js';
import '../js/views/vehiculo.js';
import '../js/views/paises.js';
import '../js/views/diario.js';
import {open, save, fields} from './ventana.js';

const val = k => fields().find(f => f.dataset.k === k)?.value;
const spend = (S, x) => { const e = {id: 'g1', journal: M.journal().id, kind: 'gasto', date: today(), country: 'MA', city: '', cat: 'vida', amount: 100, cur: 'MAD', rate: 10, rateKind: 'del día', eur: 10, notes: 'Cena', photo: false, pay: 'efectivo', ...x}; S.expenses.push(e); return e; };

test('«Cancelar» no crea nada, y sin lo imprescindible la ventana sigue abierta', async () => {
  const S = fresh(); handler('click', 'docAdd')({dataset: {}});
  const all = () => JSON.stringify([S.vehicle.maint.tasks.length, S.vehicle.maint.log, S.docs?.length, S.vehicles.length, S.journals.length, S.customWorkshops, S.customFerries, S.customBorders, S.customData, S.customCountries]);
  const was = all();
  for (const [act, data] of [['mAdd'], ['mLogNew'], ['docAdd'], ['vehAdd'], ['vehDup'], ['jNew'], ['wsNew'], ['ferryAdd'], ['borderAdd', {c: 'MA'}], ['dataAdd', {c: 'MA'}], ['cAddOpen']]) {
    open(act, data); assert.ok(formOpen(), act);
    handler('click', 'winCancel')(); assert.equal(formOpen(), null); assert.equal(all(), was, act);
  }
  for (const [act, data] of [['mAdd'], ['mLogNew'], ['docAdd'], ['wsNew'], ['borderAdd', {c: 'MA'}], ['dataAdd', {c: 'MA'}], ['cAddOpen']]) {
    toasts.length = 0; open(act, data); await save(); assert.ok(formOpen(), act + ' sigue abierta'); assert.equal(toasts.length, 1, act + ' dice qué falta'); assert.equal(all(), was, act);
  }
  handler('click', 'winCancel')();
});

test('un gasto sale igual en Hoy y en Gastos, con «✎ Editar» y «✕ Borrar»', () => {
  const S = fresh(); spend(S);
  for (const h of [String(hoy()), String(gastos())]) assert.match(h, /<details class="exp" id="exp_g1"[^]*data-act="expEdit" data-id="g1"[^]*data-act="expDel" data-id="g1"/);
});

test('guardar un gasto sin tocar nada lo deja como estaba', async () => {
  const S = fresh();
  for (const x of [{}, {rateKind: 'propio'}, {cat: 'combustible', liters: 50, odo: 1000}, {cat: 'combustible', liters: 50, full: false, terrain: 'pista'}, {by: 'Ana', for: ['Ana', 'Luis']}]) {
    S.expenses = []; S.days = []; const e = spend(S, x), was = structuredClone(e);
    open('expEdit', {id: 'g1'}); await save();
    for (const k of Object.keys(was)) assert.deepEqual(e[k], was[k], `${JSON.stringify(x)}: ${k}`);
  }
});

test('corregir un repostaje: litros, tu cambio y el cuentakilómetros, que llega al día y a Mantenimiento', async () => {
  const S = fresh(), e = spend(S, {cat: 'combustible', liters: 50, full: true, odo: 100500});
  S.days.push({id: 'd1', journal: e.journal, date: e.date, odo: 100500, country: 'MA', place: {name: '', kind: ''}, notes: '', from: 'gasto'});
  S.vehicle.maint.odo = 100500;
  open('expEdit', {id: 'g1'}); assert.deepEqual([val('liters'), val('odo'), val('full'), val('rate')], ['50', '100500', '1', '']);
  await save({liters: '45,5', odo: '10050', rate: '12,5'});
  assert.deepEqual([e.liters, e.odo, e.rate, e.rateKind, e.eur, e.full], [45.5, 10050, 12.5, 'propio', 8, true]);
  assert.deepEqual([S.days[0].id, S.days[0].odo, S.vehicle.maint.odo, odoNow().odo], ['d1', 10050, 10050, 10050]);
  // sin cuentakilómetros ni noche, el día que salió del gasto se va
  open('expEdit', {id: 'g1'}); await save({odo: ''});
  assert.ok(!('odo' in e)); assert.equal(S.days.length, 0);
});

test('un día guardado a mano se corrige sin perder su nota', async () => {
  const S = fresh(), e = spend(S, {odo: 900, sleep: 'camping'});
  S.days.push({id: 'd1', journal: e.journal, date: e.date, odo: 900, country: 'MA', place: {name: 'Zagora', kind: 'camping'}, notes: 'Dunas'});
  open('expEdit', {id: 'g1'}); await save({odo: '800', sleep: 'hotel'});
  assert.deepEqual([S.days[0].odo, S.days[0].place.kind, S.days[0].place.name, S.days[0].notes], [800, 'hotel', 'Zagora', 'Dunas']);
});

test('«Hecho hoy» abre la ventana del arreglo rellena; con coste, queda también en Gastos y los dos cambian a la vez', async () => {
  const S = fresh(), m = S.vehicle.maint; Object.assign(m, defaultMaint(), {odo: 50000}); S.expenses = [];
  const id = m.tasks[0].id;
  open('mDone', {id});
  assert.equal(m.tasks[0].lastKm ?? null, null, 'hasta guardar, nada');
  assert.deepEqual([val('kind'), val('km'), val('date')], ['revision', '50000', today()]); assert.ok(val('title'));
  await save({km: '50100', cost: '80', cur: 'EUR', shop: 'Taller Pepe'});
  assert.deepEqual([m.tasks[0].lastKm, m.tasks[0].lastDate, m.odo], [50100, today(), 50100], 'la tarea y el cuentakilómetros');
  assert.equal(S.expenses.length, 1); assert.equal(S.expenses[0].cat, 'mantenimiento');
  const log = m.log[0];
  assert.match(String(mant()), new RegExp(`id="mlog_${log.id}"[^]*data-act="mLogEdit"[^]*data-act="mLogDel"`));
  open('mLogEdit', {id: log.id}); await save({cost: '95', km: '50050'});
  assert.deepEqual([S.expenses.length, S.expenses[0].amount, log.cost, m.tasks[0].lastKm], [1, 95, 95, 50050]);
  // sin coste en Gastos: editarlo no lo apunta por su cuenta
  open('mLogNew'); await save({title: 'Pinchazo', cost: '20', cur: 'EUR', toExpense: false});
  const other = m.log.find(x => x.title === 'Pinchazo');
  open('mLogEdit', {id: other.id}); await save({note: 'Rueda trasera'});
  assert.equal(S.expenses.length, 1); assert.equal(other.note, 'Rueda trasera');
});

test('una tarea: nombre al crearla y al editarla; lo que no tocas del plan no se guarda como tuyo', async () => {
  const S = fresh(), m = S.vehicle.maint; Object.assign(m, defaultMaint());
  const n = m.tasks.length, base = structuredClone(m.tasks[0]);
  open('mAdd'); await save({name: 'Engrasar la escalera', months: '6'});
  const mine = m.tasks.at(-1);
  assert.deepEqual([m.tasks.length, mine.name, mine.months, mine.every], [n + 1, 'Engrasar la escalera', 6, null]);
  open('mEdit', {id: mine.id}); await save({name: 'Escalera'}); assert.equal(mine.name, 'Escalera');
  open('mEdit', {id: base.id}); await save({lastKm: '1000'});
  assert.deepEqual({...m.tasks[0], lastKm: base.lastKm}, base);
  assert.equal(m.tasks[0].lastKm, 1000);
});

test('documento, diario, taller, ferri, paso y dato: crear y corregir con la misma ventana', async () => {
  const S = fresh();
  open('docAdd'); await save({name: 'Visado', who: 'Ana', expires: '2027-06-01'});
  const d = S.docs.at(-1); assert.deepEqual([d.name, d.who, d.expires, d.photo], ['Visado', 'Ana', '2027-06-01', false]);
  d.photo = true; open('docEdit', {id: d.id}); assert.equal(val('name'), 'Visado'); await save({margin: '6'});
  assert.deepEqual([d.name, d.margin, d.photo], ['Visado', 6, true]);
  open('jNew'); await save({name: 'Norte'}); assert.equal(M.journal().name, 'Norte');
  open('wsNew'); await save({name: 'Mohamed'}); const w = S.customWorkshops[0];
  open('wsEdit', {id: w.id}); await save({phone: '+212 1'}); assert.deepEqual([S.customWorkshops.length, w.name, w.phone], [1, 'Mohamed', '+212 1']);
  open('borderAdd', {c: 'MA'}); await save({b: 'DZ', name: 'Figuig'}); const b = S.customBorders[0];
  assert.deepEqual([b.a, b.b, b.source], ['MA', 'DZ', 'usuario']);
  open('borderEdit', {id: b.id}); await save({name: 'Figuig norte', status: 'cerrada'});
  assert.equal(M.DB.borders.find(x => x.id === b.id).name, 'Figuig norte');
  const ports = M.DB.places.filter(p => p.type === 'puerto').map(p => p.id);
  open('ferryAdd'); await save({from: ports[0], to: ports[0]}); assert.ok(formOpen(), 'mismo puerto: sigue abierta');
  await save({from: ports[0], to: ports[1], hours: '3,5'}); assert.equal(S.customFerries[0].hours, 3.5);
  open('dataAdd', {c: 'MA'}); await save({label: 'Agua', value: '2'}); assert.equal(S.customData[0].label, 'Agua');
});

test('un dato de país: corregirlo, volver al original y dar de alta un país', async () => {
  const S = fresh(), x = M.DB.data.find(d => d.country === 'MA' && typeof d.value === 'number'), was = x.value;
  await commitData(); open('ovEdit', {id: x.id}); assert.equal(formOpen().reset, undefined);
  await save({value: '99', note: 'visto'}); assert.equal(M.datum(x.id).value, 99);
  globalThis.confirm = () => true; open('ovEdit', {id: x.id}); await handler('click', 'winReset')();
  assert.equal(M.datum(x.id).value, was); assert.equal(formOpen(), null);
  open('cAddOpen'); await save({code: 'sn', name: 'Senegal', cur: 'xof'});
  assert.deepEqual(S.customCountries.SN, {name: 'Senegal', cur: 'XOF', region: 'usuario'});
  const p = M.DB.places.find(y => y.country === 'MA');
  open('placeEdit', {id: p.id}); assert.equal(val('name'), p.name); await save({fuel: 'no'});
  assert.equal(M.place(p.id).fuel, false);
});

test('corregir no estropea lo de alrededor: moneda del arreglo, última vez de la tarea y repostaje sin marcar', async () => {
  const S = fresh(), m = S.vehicle.maint; Object.assign(m, defaultMaint(), {log: [], odo: 50000, odoDate: today()});
  const e = spend(S, {cat: 'mantenimiento', amount: 2000, cur: 'XXA', rate: 655, eur: 2000 / 655});
  m.log.push({id: 'l1', kind: 'arreglo', date: e.date, km: 49000, title: 'Ballesta', cost: 2000, cur: 'XXA', expense: e.id});
  open('mLogEdit', {id: 'l1'}); await save({note: 'Soldada'});
  assert.deepEqual([e.amount, e.cur, e.rate], [2000, 'XXA', 655], 'una moneda que ya no está en la lista se conserva');
  // la última vez de la tarea, corregida después: cambiar solo el taller del apunte no la pisa
  const k = m.tasks[0];
  open('mDone', {id: k.id}); await save(); const log = m.log.at(-1);
  open('mEdit', {id: k.id}); await save({lastKm: '49800'});
  open('mLogEdit', {id: log.id}); await save({shop: 'Taller Pepe'}); assert.equal(k.lastKm, 49800);
  // repostaje de antes, sin marca de «lleno» ni cuentakilómetros: al ponerle los km, lleno es lo que dice la ventana
  for (const full of ['0', '1']) {
    S.expenses = []; S.days = []; const g = spend(S, {cat: 'combustible', liters: 30});
    open('expEdit', {id: 'g1'}); assert.equal(val('full'), '0'); await save({odo: '100500', full}); assert.equal(g.full, full === '1');
  }
});

test('un arreglo viejo no cambia el cuentakilómetros de hoy', async () => {
  const S = fresh(), m = S.vehicle.maint; Object.assign(m, {odo: null, odoDate: null, log: []}); S.days = [];
  open('mLogNew'); await save({title: 'Embrague', km: '30000', date: '2020-05-01'}); assert.equal(m.odo, null);
  S.days.push({id: 'a', journal: M.journal().id, date: '2026-01-01', odo: 51000, country: 'MA', place: {name: '', kind: ''}});
  open('mLogNew'); await save({title: 'Pinchazo', km: '50500', date: '2025-12-01'}); assert.deepEqual([m.odo, S.days[0].odo], [null, 51000]);
  open('mLogNew'); await save({title: 'Correa', km: '51500'}); assert.equal(m.odo, 51500);
});

test('quitar el cuentakilómetros o la noche de un gasto los quita del día y de Mantenimiento; cada lectura, a su vehículo', async () => {
  const S = fresh(), m = S.vehicle.maint, J = M.journal().id, day = (id, date, x) => S.days.push({id, journal: J, date, country: 'MA', place: {name: '', kind: ''}, notes: '', ...x});
  S.days = []; day('a', '2026-01-01', {odo: 100000});
  const e = spend(S, {odo: 1005000, sleep: 'camping'}); day('d1', e.date, {odo: 1005000, place: {name: 'Zagora', kind: 'camping'}, notes: 'Dunas'}); m.odo = 1005000;
  open('expEdit', {id: 'g1'}); await save({odo: '', sleep: ''});
  assert.deepEqual([S.days[1].odo, S.days[1].place.kind, S.days[1].place.name, m.odo], [null, '', 'Zagora', 100000]);
  // el diario es de un vehículo y ahora usas otro
  const own = S.vehicle; M.journal().vehicle = own.id; e.odo = 120000; S.days[1].odo = 120000; m.odo = 120000;
  const moto = structuredClone({...own, id: 'moto'}); moto.maint.odo = 5000; S.vehicles.push(moto); S.vehicleId = 'moto';
  open('expEdit', {id: 'g1'}); await save({odo: '120500'});
  assert.deepEqual([moto.maint.odo, own.maint.odo, M.journal().vehicle], [5000, 120500, own.id]);
});

test('un dato de la base: guardarlo sin tocarlo no lo hace tuyo, y un lugar que vuelve a su sitio olvida los km de donde estaba', async () => {
  const S = fresh(), x = M.DB.data.find(d => d.country === 'MA' && typeof d.value === 'number'), p = M.DB.places.find(y => y.country === 'MA'), was = [p.lat, p.lon], {id} = p;
  await commitData(); open('ovEdit', {id: x.id}); await save(); assert.equal(formOpen(), null); assert.equal(S.overrides[x.id], undefined);
  open('placeEdit', {id}); await save(); assert.equal(S.edit.places[id], undefined);
  open('placeEdit', {id}); await save({lat: String(was[0] + 0.5)}); S.live.osrm = {[`${id}>X`]: {km: 1}, 'Y>Z': {km: 2}};
  globalThis.confirm = () => true; open('placeEdit', {id}); await handler('click', 'winReset')();
  assert.deepEqual([M.place(id).lat, M.place(id).lon], was); assert.deepEqual(Object.keys(S.live.osrm), ['Y>Z']);
});

test('mientras se guarda, «Cancelar» no cierra la ventana', async () => {
  const S = fresh(), e = spend(S); let go; const old = globalThis.fetch;
  Object.defineProperty(globalThis.navigator, 'onLine', {value: true, configurable: true}); globalThis.fetch = () => new Promise(r => { go = r; });
  try {
    open('expEdit', {id: 'g1'}); const done = save({date: '2026-02-02'});
    handler('click', 'winCancel')(); assert.ok(formOpen());
    await new Promise(r => setTimeout(r)); go?.({ok: false, json: async () => ({})}); await done; assert.equal(formOpen(), null); assert.equal(e.date, '2026-02-02');
  } finally { globalThis.fetch = old; }
});
