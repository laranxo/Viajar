// Sincronizar por archivo entre dos móviles: se juntan altas, cambios y borrados de los dos sin perder nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, els, toasts} from './helpers.mjs';
import * as M from '../js/model.js';
import * as store from '../js/store.js';
import {pack, mergeSync, syncProblem, syncInfo, payload, SENT} from '../js/sync.js';
import {handler, setRenderer} from '../js/events.js';
import '../js/views/ajustes.js';

setRenderer(() => {});

/** Un móvil: su estado y sus envíos guardados. */
function phone(name, extra = {}) {
  const st = structuredClone(fresh());
  syncInfo(st).name = name;
  Object.assign(st.settings, {orsKey: 'clave-' + name}, extra);
  return {st, sent: {}};
}
/** «Enviar mis datos» en un móvil y «Recibir datos» en otro. Devuelve la cuenta del que recibe. */
function send(from, to) {
  const {pkg, sent} = pack(from.st, from.sent);
  from.sent = sent;
  const r = mergeSync(to.st, structuredClone(pkg), to.sent);
  to.st = r.state;
  return r;
}
const ids = st => st.expenses.map(e => e.id).sort();
const exp = (id, o = {}) => entry({id, journal: 'j1', ...o});

test('la primera vez solo se añade lo que falta: nada se borra ni se cambia, y los ejemplos no se duplican', () => {
  const A = phone('Ana'), B = phone('Bea');
  A.st.expenses.push(exp('a1')); B.st.expenses.push(exp('b1', {eur: 30}));
  A.st.settings.defFood = 15; B.st.settings.defFood = 9;
  const scn = B.st.scenarios.length;
  const r = send(A, B);
  assert.equal(r.first, true);
  assert.deepEqual(ids(B.st), ['a1', 'b1']);
  assert.equal(B.st.scenarios.length, scn, 'los escenarios de ejemplo iguales no se duplican');
  assert.equal(B.st.settings.defFood, 9, 'sin base, lo de aquí se queda');
  assert.equal(B.st.settings.orsKey, 'clave-Bea', 'la clave ORS no viaja');
  assert.equal(r.n.added, 1);
  assert.equal(B.st.sync.peers[A.st.sync.me].name, 'Ana');
  assert.ok(B.st.scenarios.some(x => x.id === B.st.active), 'el escenario activo sigue existiendo');
  // de vuelta, el ejemplo de cada uno no se toma por borrado: los dos acaban con los mismos escenarios
  send(B, A);
  assert.equal(A.st.scenarios.length, scn);
  assert.deepEqual(A.st.scenarios.map(x => x.id), B.st.scenarios.map(x => x.id));
});

test('la fecha de salida puesta en un móvil no duplica la ruta de ejemplo del otro, y se conserva', () => {
  for (const mine of [true, false]) {
    const A = phone('Ana'), B = phone('Bea'), n = B.st.scenarios.length;
    (mine ? B : A).st.scenarios[0].start = '2030-06-01';
    send(A, B);
    assert.deepEqual([B.st.scenarios.length, B.st.scenarios[0].start], [n, '2030-06-01']);
  }
});

test('ida y vuelta: cada uno ve las altas, cambios y borrados del otro, y conserva lo suyo', () => {
  const A = phone('Ana'), B = phone('Bea');
  A.st.expenses.push(exp('x1'), exp('x2'), exp('x3'));
  send(A, B); // Bea recibe los tres
  // Bea cambia x1, borra x2 y apunta b1; mientras, Ana apunta a1
  B.st.expenses.find(e => e.id === 'x1').eur = 99;
  B.st.expenses = B.st.expenses.filter(e => e.id !== 'x2');
  B.st.expenses.push(exp('b1'));
  A.st.expenses.push(exp('a1'));
  const r = send(B, A);
  assert.equal(r.first, false);
  assert.deepEqual(ids(A.st), ['a1', 'b1', 'x1', 'x3']);
  assert.equal(A.st.expenses.find(e => e.id === 'x1').eur, 99);
  assert.deepEqual([r.n.added, r.n.changed, r.n.removed], [1, 1, 1]);
  // y de vuelta, Bea recibe a1 y nada más cambia
  send(A, B);
  assert.deepEqual(ids(B.st), ids(A.st));
});

test('dos envíos que se cruzan no se toman por borrados', () => {
  const A = phone('Ana'), B = phone('Bea');
  A.st.expenses.push(exp('x1'));
  send(A, B);
  send(B, A); // ya tienen base en común
  A.st.expenses.push(exp('a2'));
  B.st.expenses.push(exp('b2'));
  const fromA = pack(A.st, A.sent), fromB = pack(B.st, B.sent); // los dos envían a la vez
  A.sent = fromA.sent; B.sent = fromB.sent;
  A.st = mergeSync(A.st, fromB.pkg, A.sent).state;
  B.st = mergeSync(B.st, fromA.pkg, B.sent).state;
  assert.deepEqual(ids(A.st), ['a2', 'b2', 'x1']);
  assert.deepEqual(ids(B.st), ['a2', 'b2', 'x1']);
});

test('si los dos cambian el mismo dato se queda el de aquí; campos distintos se juntan; borrar no pisa un cambio', () => {
  const A = phone('Ana'), B = phone('Bea');
  A.st.expenses.push(exp('x1', {notes: ''}), exp('x2'));
  send(A, B); send(B, A);
  const a = A.st.expenses.find(e => e.id === 'x1'), b = B.st.expenses.find(e => e.id === 'x1');
  a.eur = 11; b.eur = 22; b.notes = 'cena'; // mismo campo y otro distinto
  A.st.expenses.find(e => e.id === 'x2').eur = 50; B.st.expenses = B.st.expenses.filter(e => e.id !== 'x2'); // Ana cambia, Bea borra
  const r = send(B, A);
  const x1 = A.st.expenses.find(e => e.id === 'x1');
  assert.equal(x1.eur, 11);
  assert.equal(x1.notes, 'cena');
  assert.equal(r.n.kept, 1);
  assert.ok(A.st.expenses.some(e => e.id === 'x2'), 'el gasto cambiado aquí no se pierde porque el otro lo borrara');
});

test('ajustes del viaje viajan; lo de cada móvil, no', () => {
  const A = phone('Ana', {offlineZones: ['MA']}), B = phone('Bea', {offlineZones: ['TN']});
  send(A, B); send(B, A);
  A.st.settings.defFood = 20; A.st.active = 'otro';
  send(A, B);
  assert.equal(B.st.settings.defFood, 20);
  assert.deepEqual(B.st.settings.offlineZones, ['TN']);
  assert.notEqual(B.st.active, 'otro', 'el escenario que cada uno mira no cambia');
  assert.ok(!('live' in payload(A.st)) && !('orsKey' in payload(A.st).settings));
  // un envío manipulado que trae la clave, la dirección de mapas o la ficha de emergencia no pisa las de este móvil
  const fake = {from: 'x', id: 'f1', data: {...payload(A.st), settings: {...A.st.settings, orsKey: 'robada', mapsUrl: 'https://malo.example/'}, ice: {blood: '0-'}}};
  const {state} = mergeSync(B.st, fake);
  assert.equal(state.settings.orsKey, 'clave-Bea');
  assert.notEqual(state.settings.mapsUrl, 'https://malo.example/');
  assert.notDeepEqual(state.ice, {blood: '0-'});
});

test('archivos que no son un envío se rechazan con el motivo', () => {
  const A = phone('Ana');
  assert.match(syncProblem({type: 'xeito-diario'}, A.st), /no es un envío/);
  assert.match(syncProblem({type: 'xeito-sync', v: 2, data: {}}, A.st), /más nueva/);
  assert.match(syncProblem({type: 'xeito-sync', v: 1, data: {v: 99}}, A.st), /más nueva/, 'datos de una app más nueva');
  const {pkg} = pack(A.st);
  assert.match(syncProblem(pkg, A.st), /este mismo móvil/);
  assert.equal(syncProblem(pkg, phone('Bea').st), '');
});

test('«Recibir datos» en Ajustes junta, avisa y se puede deshacer', async () => {
  const A = phone('Ana');
  A.st.expenses.push(exp('a1'));
  const {pkg} = pack(A.st);
  fresh(); M.S.expenses.push(exp('mio'));
  for (const k of [SENT, 'state:antes']) await store.del(k);
  await handler('change', 'syncRecv')({files: [{text: async () => JSON.stringify(pkg)}]});
  assert.deepEqual(ids(M.S), ['a1', 'mio']);
  assert.match(toasts.at(-1), /Primera vez con Ana: 1 cosas nuevas/);
  await handler('click', 'backupUndo')();
  assert.deepEqual(ids(M.S), ['mio']);
  // enviar guarda el envío para usarlo de base la próxima vez
  els.clear();
  let shared = null;
  navigator.canShare = () => true; navigator.share = async o => { shared = o; };
  globalThis.File ??= class { constructor(parts, name) { this.name = name; this.text = parts.join(''); } };
  await handler('click', 'syncSend')();
  assert.match(shared.files[0].name, /^viajar-sync-/);
  assert.equal(Object.keys(await store.get(SENT)).length, 1);
  delete navigator.canShare; delete navigator.share;
});

test('la ficha de emergencia no viaja al sincronizar: es de quien lleva el móvil (D-04)', () => {
  const o = payload({settings: {}, ice: {blood: 'O-'}, docs: []});
  assert.equal('ice' in o, false);
  assert.deepEqual(o.docs, []);
});

test('los archivos de los papeles no viajan, ni sus ids: un envío no puede nombrar fotos de aquí (D-03)', () => {
  const A = phone('Ana'), B = phone('Bea');
  A.st.docs = [{id: 'd1', name: 'Pasaporte', files: ['docf_a.pdf']}];
  B.st.docs = [{id: 'd1', name: 'Pasaporte', files: ['docf_b']}, {id: 'd2', name: 'Carta verde'}];
  assert.equal('files' in payload(A.st).docs[0], false);
  send(A, B);
  assert.deepEqual(B.st.docs.find(d => d.id === 'd1').files, ['docf_b'], 'se quedan los de este móvil');
  const {pkg} = pack(A.st, A.sent); pkg.data.docs = [{id: 'd2', name: 'Carta verde', files: ['img_gasto_de_aqui']}];
  mergeSync(B.st, pkg, B.sent);
  assert.equal(B.st.docs.find(d => d.id === 'd2').files, undefined, 'un envío manipulado no mete ids de fotos de aquí');
});

test('una grabación en marcha llega al otro móvil como pista terminada (allí no sigue grabando)', () => {
  const A = phone('A'), B = phone('B');
  send(A, B); send(B, A); // ya se conocen: lo que cambia uno lo toma el otro
  A.st.layers = [{id: 'ly_a', name: '⏺ Recorrido', pts: [{lat: 2, lon: 1, at: 7, photo: 'pto_f', audio: 'pto_v'}], lines: [[[1, 2, 3], [1.1, 2.1, 4]]], recOn: true, last: {lat: 2.1, lon: 1.1, at: 4000}}];
  send(A, B);
  assert.deepEqual(B.st.layers[0].pts, [{lat: 2, lon: 1, at: 7}], 'las fotos y la voz no viajan');
  assert.equal(B.st.layers.length, 1);
  assert.equal(B.st.layers[0].recOn, undefined);
  assert.equal(B.st.layers[0].last, undefined);
  assert.deepEqual(B.st.layers[0].lines, A.st.layers[0].lines);
  assert.equal(A.st.layers[0].recOn, true, 'en el que graba, sigue');
  // el otro marca un punto en su propia capa y lo manda: A conserva su grabación, sus fotos y recibe la capa de B
  B.st.layers.push({id: 'ly_b', name: '📍 Puntos marcados', marks: true, pts: [{lat: 5, lon: 6, at: 9}], lines: []});
  send(B, A);
  assert.deepEqual(A.st.layers.map(l => l.id), ['ly_a', 'ly_b']);
  assert.equal(A.st.layers[0].recOn, true, 'sigue grabando tras recibir');
  assert.ok(A.st.layers[0].last, 'con su última lectura');
  assert.equal(A.st.layers[0].pts[0].photo, 'pto_f'); assert.equal(A.st.layers[0].pts[0].audio, 'pto_v');
});

test('un envío manipulado no trae ids de fotos a las capas de aquí', () => {
  const A = phone('A'), B = phone('B');
  send(A, B); send(B, A);
  const {pkg} = pack(B.st, B.sent);
  pkg.data.layers = [{id: 'ly_x', name: 'x', lines: [], pts: [{lat: 1, lon: 1, at: 1, photo: 'pto_secreto', audio: 'dia_y'}]}];
  const r = mergeSync(A.st, pkg, A.sent);
  assert.deepEqual(r.state.layers[0].pts[0], {lat: 1, lon: 1, at: 1});
});

test('dos móviles marcan puntos en la misma capa: se juntan los de los dos', () => {
  const A = phone('A'), B = phone('B');
  A.st.layers = [{id: 'ly_m', name: '📍 Puntos marcados', marks: true, lines: [], pts: [{id: 'pt_0', lat: 1, lon: 1, at: 1}]}];
  send(A, B); send(B, A);
  A.st.layers[0].pts.push({id: 'pt_a', lat: 2, lon: 2, at: 2});
  B.st.layers[0].pts.push({id: 'pt_b', lat: 3, lon: 3, at: 3});
  send(A, B); send(B, A);
  assert.deepEqual(A.st.layers[0].pts.map(p => p.id).sort(), ['pt_0', 'pt_a', 'pt_b']);
  assert.deepEqual(B.st.layers[0].pts.map(p => p.id).sort(), ['pt_0', 'pt_a', 'pt_b']);
});

test('la pista que se graba aquí no se invierte ni se sigue desde otro móvil', () => {
  const A = phone('A'), B = phone('B');
  A.st.layers = [{id: 'ly_r', name: '⏺', pts: [], lines: [[[1, 1, 1], [1, 2, 2]]], recOn: true, last: {lat: 2, lon: 1, at: 2000}}];
  send(A, B); send(B, A);
  B.st.layers[0].lines = [[[1, 2, 2], [1, 1, 1]]]; B.st.layers[0].follow = true;
  send(B, A);
  assert.deepEqual(A.st.layers[0].lines, [[[1, 1, 1], [1, 2, 2]]]);
  assert.equal(A.st.layers[0].follow, undefined);
  assert.equal(A.st.layers[0].recOn, true);
});

test('«comprobada por mí» de la pista y de sus viñetas no viaja al compañero, y aquí se conserva al juntar', () => {
  const A = phone('A'), B = phone('B');
  send(A, B); send(B, A);
  A.st.layers = [{id: 'ly_c', name: 'Pista', pts: [], lines: [[[1, 2], [1.1, 2.1]]], checked: '2026-12-21',
    rb: {v: 1, sig: 'x', rows: [{id: 'rb_1', km: 0, lat: 2, lon: 1, icon: '🏁', text: '', danger: 0, note: '', ok: '2026-12-21'}]}}];
  send(A, B);
  assert.equal(B.st.layers[0].checked, undefined);
  assert.equal(B.st.layers[0].rb.rows[0].ok, undefined);
  B.st.layers[0].rb.rows[0].note = 'barro'; // el compañero cambia la viñeta y lo manda: A conserva su marca
  send(B, A);
  assert.equal(A.st.layers[0].checked, '2026-12-21');
  assert.deepEqual([A.st.layers[0].rb.rows[0].ok, A.st.layers[0].rb.rows[0].note], ['2026-12-21', 'barro']);
});

test('el nombre y los días que salen solos no tapan los que escribió el otro', () => {
  const a = phone('A'), b = phone('B');
  const own = {id: 'own', name: 'Irún → Fez', notes: '', legs: [{a: 'ALG', b: 'TNM'}], days: {ES: 3, MA: 2}, autoName: true, autoDays: true};
  a.st.scenarios.push(own);
  send(a, b); send(b, a); send(a, b);
  const at = p => p.st.scenarios.find(x => x.id === 'own');
  assert.deepEqual([at(b).name, at(b).autoDays], ['Irún → Fez', true]);
  at(b).days = {ES: 5, MA: 5}; // sus km reales
  const mine = at(a); mine.days = {ES: 3, MA: 9}; mine.name = 'Mi viaje'; delete mine.autoDays; delete mine.autoName;
  send(a, b);
  assert.deepEqual([at(b).days, at(b).name, at(b).autoDays], [{ES: 3, MA: 9}, 'Mi viaje', undefined]);
  send(b, a);
  assert.deepEqual([at(a).days, at(a).name], [{ES: 3, MA: 9}, 'Mi viaje']);
});

test('un lugar tuyo que el otro borró se queda si aquí lo usa una ruta; si no, se borra', () => {
  const A = phone('Ana'), B = phone('Bea'), P = id => ({id, name: id, country: 'ES', lat: 40, lon: 0, type: 'usuario', region: ''});
  A.st.customPlaces.push(P('U_1'), P('U_2'));
  send(A, B); send(B, A);
  A.st.customPlaces = [];
  B.st.scenarios[0].legs.push({a: 'U_1', b: 'RAK', terrain: 'convencional'});
  send(A, B);
  assert.deepEqual(B.st.customPlaces.map(p => p.id), ['U_1']);
});

test('el ticket de un gasto y la foto de un papel son de cada móvil: borrarlos en uno no los quita en el otro', () => {
  const A = phone('Ana'), B = phone('Bea'), photos = st => [st.expenses.find(e => e.id === 'a1').photo, st.docs.find(d => d.id === 'd1').photo];
  A.st.docs = [{id: 'd1', name: 'Pasaporte', photo: true}]; B.st.docs = [];
  A.st.expenses.push(exp('a1', {photo: true}));
  send(A, B); send(B, A); send(A, B);
  assert.deepEqual(photos(B.st).map(Boolean), [false, false], 'la imagen no viaja: no dice que la hay');
  assert.deepEqual(photos(A.st), [true, true]);
  B.st.expenses.find(e => e.id === 'a1').photo = false; B.st.docs[0].photo = false; B.st.docs[0].name = 'Pasaporte de Ana';
  send(B, A);
  assert.deepEqual(photos(A.st), [true, true], 'sigue en el móvil que la tiene');
  assert.equal(A.st.docs[0].name, 'Pasaporte de Ana');
});
