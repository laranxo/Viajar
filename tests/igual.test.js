// Cada función, igual en toda la app (Manu 2027-01-01): el cuentakilómetros, borrar y la ficha de un punto del mapa.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, toasts} from './helpers.mjs';
import * as M from '../js/model.js';
import {today} from '../js/util.js';
import {handler} from '../js/events.js';
import {withReadings} from '../js/trip.js';
import {stopsOf, editStops, clearHistory} from '../js/route.js';
import {els} from './helpers.mjs';
import {odoNow, odoDays, dayOdo, maintOdo, tripSaved} from '../js/tripnow.js';
import {pointBtns, pointMenu, favId} from '../js/pointui.js';
import {sitePopup, siteRow, favList, allSites} from '../js/sitesui.js';
import {gaPopup} from '../js/groupui.js';
import {addCat, catsOf} from '../js/cats.js';
import '../js/stopsui.js';
import '../js/catsui.js';
import '../js/workshops.js';
import '../js/views/paises.js';
import * as hoy from '../js/views/hoy.js';
import '../js/views/mantenimiento.js';

/** Responde a las preguntas de borrar y cuenta cuántas hubo. */
const ask = yes => { const q = []; globalThis.confirm = m => { q.push(m); return yes; }; return q; };
const day = (S, date, odo) => { const d = {id: 'd' + date, journal: M.journal().id, date, odo, country: 'ES', place: {name: '', kind: ''}, notes: ''}; S.days.push(d); return d; };

test('withReadings: las lecturas sueltas cuentan si casan con los días', () => {
  const D = [{date: '2027-01-01', odo: 1000}, {date: '2027-01-03', odo: null}], R = (odo, date) => withReadings(D, [{odo, date}]);
  assert.equal(withReadings(D), D);
  assert.equal(R(900, '2027-01-05'), D, 'menos que un día anterior');
  assert.equal(R(1100, '2026-12-31'), D, 'más que un día posterior');
  assert.equal(R(1100, '2027-01-01'), D, 'el día con su cuentakilómetros manda');
  assert.equal(R(900, '2026-12-31').length, 3, 'la de antes de salir vale');
  assert.deepEqual(R(1100, '2027-01-04').at(-1), {date: '2027-01-04', odo: 1100});
  assert.deepEqual(R(1100, '2027-01-03').map(d => d.odo), [1000, 1100], 'el día sin cuentakilómetros toma la lectura');
  assert.equal(D[1].odo, null, 'sin tocar lo guardado');
});

test('el cuentakilómetros de Mantenimiento llega a Hoy y a En ruta sin crear un día', async () => {
  const S = fresh();
  day(S, '2026-12-01', 100000); S.vehicle.maint.odo = 100000;
  await handler('change', 'mOdo')({value: '100500'});
  assert.equal(S.vehicle.maint.odo, 100500);
  assert.equal(odoNow().odo, 100500);
  assert.equal(S.days.length, 1, 'no aparece un día en el diario');
  const v = String(hoy.view());
  assert.match(v, /id="h_odo"\s+value="100500"/);
  assert.match(v, /500 km/, 'y los km del día');
  const d = day(S, today(), 100500);
  maintOdo(100600, today());
  assert.equal(d.odo, 100600, 'con el día de hoy apuntado, cambia ese día');
  maintOdo(null, today());
  assert.equal(odoNow().odo, 100600, 'vaciar Mantenimiento no borra el diario');
});

test('corregir a menos un cuentakilómetros mal puesto vale en los dos sentidos', () => {
  const S = fresh(), m = S.vehicle.maint;
  day(S, '2026-12-01', 100000);
  const bad = day(S, '2026-12-02', 1001000);
  dayOdo(1001000, '2026-12-02');
  assert.equal(m.odo, 1001000);
  Object.assign(tripSaved(), {i: 1, odo: 1001000, fuelOdo: 1001000});
  bad.odo = 100100; dayOdo(100100, '2026-12-02', 1001000);
  assert.equal(m.odo, 100100, 'de Hoy a Mantenimiento');
  assert.deepEqual([tripSaved().odo, tripSaved().fuelOdo], [100100, 100100], 'y la referencia de En ruta');
  bad.odo = m.odo = 1001000;
  const asked = [];
  maintOdo(100200, '2026-12-05', d => { asked.push(d); return false; });
  assert.deepEqual([asked[0], bad.odo, m.odo], [bad, 1001000, 100200], 'un día anterior no se cambia sin preguntar');
  m.odo = 1001000; maintOdo(100200, '2026-12-05', () => true);
  assert.equal(bad.odo, 100200); assert.equal(odoNow().odo, 100200);
  // vaciar la casilla antes de escribir el bueno no lo impide
  bad.odo = m.odo = 1001000; maintOdo(null, '2026-12-05'); maintOdo(100250, '2026-12-05', () => true);
  assert.equal(bad.odo, 100250);
  // un día antiguo corregido a menos no baja Mantenimiento si no venía de él
  m.odo = 100300; dayOdo(99900, '2026-12-01', 100000);
  assert.equal(m.odo, 100300);
});

test('una errata a menos en Mantenimiento no toca el diario ni En ruta', () => {
  const S = fresh(), m = S.vehicle.maint;
  day(S, '2026-12-01', 100000); const d = day(S, '2026-12-02', 100500); m.odo = 100500;
  Object.assign(tripSaved(), {i: 1, odo: 100500});
  maintOdo(10600, '2026-12-05', () => assert.fail('ni pregunta'));
  assert.deepEqual([d.odo, tripSaved().odo, odoNow().odo], [100500, 100500, 100500]);
  maintOdo(100600, '2026-12-05');
  assert.equal(odoNow().odo, 100600);
});

test('la lectura de antes de salir sigue valiendo al apuntar días después', () => {
  const S = fresh();
  day(S, '2026-12-20', 99000);
  maintOdo(100000, '2026-12-31');
  day(S, '2027-01-02', 100300); dayOdo(100300, '2027-01-02');
  assert.deepEqual(odoDays().map(d => d.odo).sort(), [100000, 100300, 99000]);
  maintOdo(100400, '2027-01-03');
  assert.equal(odoDays().length, 4, 'una lectura por fecha: la nueva no borra la anterior');
});

test('en Hoy se corrige lo mal puesto en Mantenimiento, también si antes añades una foto', async () => {
  const S = fresh(), m = S.vehicle.maint;
  const form = odo => { for (const [k, v] of Object.entries({odo, c: 'ES', name: '', kind: '', n: ''})) els.set('#h_' + k, {value: String(v)}); els.set('#hf', {}); };
  day(S, '2026-12-01', 100000); m.odo = 100000;
  maintOdo(1001000, today());
  Object.assign(tripSaved(), {i: 1, odo: 1001000});
  hoy.view(); form(100100);
  await handler('change', 'dayPhoto')({files: [{slice: () => ({arrayBuffer: async () => { throw new Error('x'); }}), name: 'a.jpg'}], value: ''}).catch(() => {});
  assert.deepEqual([m.odo, tripSaved().odo, odoNow().odo], [100100, 100100, 100100]);
  await handler('submit', 'hoyDay')();
  assert.equal(m.odo, 100100);
  els.clear();
});

test('el cuentakilómetros de otro vehículo no toca el diario', () => {
  const S = fresh();
  day(S, '2026-12-01', 100000); S.vehicle.maint.odo = 100000;
  S.vehicles.push({...structuredClone(S.vehicle), id: 'otro', maint: {odo: 5000, tasks: []}});
  S.vehicleId = 'otro';
  maintOdo(200000, today());
  assert.equal(S.vehicle.maint.odo, 200000);
  assert.equal(odoNow().odo, 100000);
  assert.equal(odoDays().length, 1);
  const d = day(S, today(), 100200);
  maintOdo(5000, today()); maintOdo(300000, today());
  assert.equal(d.odo, 100200, 'tampoco el día de hoy');
  S.vehicleId = S.vehicles[0].id; // aunque su cuentakilómetros no coincida con el del diario, el diario es suyo
  dayOdo(100200, today()); S.vehicle.maint.odo = 100250; maintOdo(100300, today());
  assert.equal(d.odo, 100300);
});

test('la ficha de un punto es la misma en todas partes y en el mismo orden', () => {
  fresh();
  const p = {lat: 40, lon: -3, name: 'Sitio <b>'};
  const acts = s => [...String(s).matchAll(/data-act="(\w+)"|(geo:)/g)].map(m => m[1] || 'mapas');
  const base = ['goHere', 'stopAdd', 'siteFav', 'gaAt', 'mapas'];
  assert.deepEqual(acts(pointBtns(p)), base);
  assert.deepEqual(acts(pointMenu(p)), base);
  assert.deepEqual(acts(pointBtns(p, {stop: true})), base.filter(x => x !== 'stopAdd'));
  assert.deepEqual(acts(pointBtns(p, {ends: true})), ['goHere', 'stopAdd', 'stopAdd', 'stopAdd', 'siteFav', 'gaAt', 'mapas']);
  assert.doesNotMatch(pointBtns(p), /Sitio <b>/, 'el nombre, como texto');
  const s = {id: 'OSM_node_1', cat: 'agua', svc: [], lat: 40, lon: -3, kind: 'drinking_water', name: 'Fuente'};
  const own = [...base, 'siteNote', 'siteClosed'];
  assert.deepEqual(acts(sitePopup(s)), own);
  assert.deepEqual(acts(siteRow({p: s, off: 0}, 3)), own);
  const a = {id: 'g1', kind: 'queue', lat: 40, lon: -3, at: Date.now(), until: Date.now() + 1e6, by: '', note: ''};
  assert.deepEqual(acts(gaPopup(a)), ['goHere', 'stopAdd', 'siteFav', 'mapas', 'gaSendOne', 'gaDel'], 'un aviso ya es del grupo');
});

test('cualquier punto se guarda en «Mis sitios» y, con nota, quitarlo pregunta', async () => {
  const S = fresh(), p = {lat: 40.12345, lon: -3.5, name: '⛽ Repsol'}, id = favId(p);
  await handler('click', 'siteFav')({dataset: {id, lat: String(p.lat), lon: String(p.lon), n: p.name}});
  assert.equal(S.siteFavs[id].s.cat, 'otros');
  assert.deepEqual(allSites().map(x => x.id), [id]);
  assert.match(String(favList()), /⛽ Repsol/);
  assert.doesNotMatch(sitePopup(S.siteFavs[id].s), /OpenStreetMap|siteClosed/, 'no es un dato de OpenStreetMap');
  assert.equal(favId(S.siteFavs[id].s), id, 'y desde su ficha es el mismo');
  S.siteFavs[id].note = 'barata';
  const q = ask(false);
  await handler('click', 'siteFav')({dataset: {id}});
  assert.equal(q.length, 1); assert.ok(S.siteFavs[id], 'si dices que no, sigue');
  ask(true);
  await handler('click', 'siteFav')({dataset: {id}});
  assert.equal(S.siteFavs[id], undefined);
});

test('una gasolinera descargada se guarda y se quita con el mismo identificador', async () => {
  const S = fresh(), id = 'OSM_node_5', el = {dataset: {id, lat: '40.12', lon: '-3.5', n: '⛽ Repsol'}};
  await handler('click', 'siteFav')(el);
  assert.equal(S.siteFavs[id].s.id, id);
  assert.match(String(favList()), /★ Quitar de mis sitios/);
  assert.match(sitePopup(S.siteFavs[id].s), /★ Quitar de mis sitios/);
  await handler('click', 'siteFav')(el);
  assert.deepEqual(Object.keys(S.siteFavs), []);
});

test('borrar pregunta siempre: avisos del grupo, caducados y «Volver al original»', async () => {
  const S = fresh(), now = Date.now();
  S.groupAlerts = [{id: 'a', kind: 'queue', lat: 1, lon: 1, at: now, until: now + 1e7, note: 'Larga'}, {id: 'b', kind: 'queue', lat: 1, lon: 1, at: 1, until: 2}];
  const box = {closest: () => ({dataset: {c: 'MA', ferry: 'F1', border: 'B1', id: 'X'}})};
  const all = () => JSON.stringify([S.groupAlerts.map(x => x.id), S.edit, S.overrides]);
  S.edit.ferries.F1 = {hours: 1}; S.edit.borders.B1 = {notes: 'x'}; S.edit.safety.MA = {level: 1}; S.edit.workshops.W1 = {name: 'x'}; S.overrides.X = {value: 1};
  const acts = [['gaDel', {dataset: {id: 'a'}}], ['gaClean', {}], ['ferryReset', box], ['borderReset', box], ['safetyReset', box], ['ovReset', box], ['wsReset', {dataset: {id: 'W1'}}]];
  const before = all();
  for (const [act, el] of acts) { const q = ask(false); await handler('click', act)(el); assert.equal(q.length, 1, act); assert.equal(all(), before, act + ': si dices que no, nada cambia'); }
  for (const [act, el] of acts) { const was = all(); ask(true); await handler('click', act)(el); assert.notEqual(all(), was, act); }
});

test('una partida tuya sin apuntes también pregunta', async () => {
  const S = fresh();
  addCat(S.settings, 'gasto', 'Esquís');
  const k = Object.keys(catsOf(S.settings, 'gasto')).find(x => catsOf(S.settings, 'gasto')[x] === 'Esquís'), has = () => !!catsOf(S.settings, 'gasto')[k];
  const q = ask(false); await handler('click', 'catDel')({dataset: {kind: 'gasto', k}});
  assert.match(q[0], /Esquís/); assert.ok(has());
  ask(true); await handler('click', 'catDel')({dataset: {kind: 'gasto', k}});
  assert.ok(!has());
});

test('tus ferris, pasos y lugares se pueden borrar; un lugar en uso, no', async () => {
  const S = fresh(), el = (k, id) => ({closest: () => ({dataset: {[k]: id}})});
  S.customPlaces.push({id: 'U_1', name: 'Puerto mío', country: 'ES', lat: 40, lon: 0, type: 'puerto'}, {id: 'U_2', name: 'Otro', country: 'ES', lat: 41, lon: 0, type: 'ciudad'});
  S.customFerries.push({id: 'UF_1', from: 'U_1', to: 'U_2', source: 'usuario'}); S.customBorders.push({id: 'UB_1', a: 'ES', b: 'FR', name: 'Paso mío', source: 'usuario'});
  const {commitData} = await import('../js/events.js'); await commitData();
  ask(true); toasts.length = 0;
  await handler('click', 'placeDel')(el('place', 'U_1'));
  assert.equal(S.customPlaces.length, 2); assert.match(toasts.at(-1), /Puerto mío/);
  const q = ask(true);
  await handler('click', 'ferryDel')(el('ferry', 'UF_1')); await handler('click', 'borderDel')(el('border', 'UB_1')); await handler('click', 'placeDel')(el('place', 'U_1'));
  assert.equal(q.length, 3);
  assert.deepEqual([S.customFerries.length, S.customBorders.length, S.customPlaces.map(p => p.id)], [0, 0, ['U_2']]);
});

test('un lugar que se puede recuperar con «Deshacer» en la ruta no se borra', async () => {
  const S = fresh(), sc = M.scn(); clearHistory();
  S.customPlaces.push({id: 'U_9', name: 'Desvío', country: 'ES', lat: 40, lon: 0, type: 'usuario'});
  editStops(sc, ids => [...ids, 'U_9']); editStops(sc, ids => ids.filter(x => x !== 'U_9'));
  assert.ok(!stopsOf(sc).includes('U_9'));
  ask(true); await handler('click', 'placeDel')({closest: () => ({dataset: {place: 'U_9'}})});
  assert.equal(S.customPlaces.length, 1);
  clearHistory(); await handler('click', 'placeDel')({closest: () => ({dataset: {place: 'U_9'}})});
  assert.equal(S.customPlaces.length, 0);
});
