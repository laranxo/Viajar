// Salidas (js/outings.js): pistas colgadas de un día con su medio; datos de antes sin cambios y nada se pierde al
// borrar un día. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {handler} from '../js/events.js';
import {MODES, cleanOutings, outingsOf, outingDay, setOuting} from '../js/outings.js';
import {pack, mergeSync} from '../js/sync.js';
import '../js/views/diario.js';

const day = (id, date = '2027-01-10') => ({id, journal: S.journalId, date, odo: null, country: 'MA', place: null, notes: ''});
const layer = (id, o = {}) => ({id, name: id, pts: [], lines: [[[-8, 31], [-8.01, 31.01]]], ...o});

test('una copia de antes (sin salidas) se abre igual', () => {
  fresh();
  S.days.push(day('d1')); S.layers.push(layer('l1'));
  const before = JSON.parse(JSON.stringify(S));
  const st = fresh(before);
  assert.deepEqual(st.layers, before.layers); assert.deepEqual(st.days, before.days);
});

test('al abrir: un día que no es texto o un medio raro se quitan; el de un día borrado se queda (se lee suelta)', () => {
  fresh();
  const st = fresh({...JSON.parse(JSON.stringify(S)), days: [day('d1')], layers: [
    layer('ok', {day: 'd1', mode: 'kayak'}), layer('huerfana', {day: 'd9', mode: 'pie'}), layer('rara', {day: 'd1', mode: '<b>'}),
    layer('sin-dia', {mode: 'bici'}), layer('num', {day: 7, mode: 'pie'})]});
  assert.deepEqual(st.layers.map(l => [l.id, l.day, l.mode]), [['ok', 'd1', 'kayak'], ['huerfana', 'd9', 'pie'], ['rara', 'd1', undefined], ['sin-dia', undefined, undefined], ['num', undefined, undefined]]);
  assert.equal(outingDay(st.layers[0], st).id, 'd1'); assert.equal(outingDay(st.layers[1], st), null, 'huérfana = suelta');
  assert.equal(cleanOutings(st), 0, 'ya en orden');
  assert.equal(cleanOutings({layers: {}, days: 3}), 0, 'listas rotas: no falla');
});

test('setOuting y outingsOf', () => {
  fresh(); S.days.push(day('d1'));
  const a = layer('a'), b = layer('b'); S.layers.push(a, b);
  setOuting(a, 'd1', 'bici'); setOuting(b, 'd1', 'patinete');
  assert.deepEqual(outingsOf('d1', S).map(l => [l.id, l.mode]), [['a', 'bici'], ['b', 'otro']]);
  setOuting(a, ''); assert.equal('day' in a || 'mode' in a, false);
  assert.ok(Object.keys(MODES).includes('pie'));
});

test('borrar un día no toca sus pistas; si vuelve al sincronizar, vuelve con su salida', async () => {
  fresh(); S.days.push(day('d1'), day('d2', '2027-01-11'));
  S.layers.push(layer('a', {day: 'd1', mode: 'pie'}), layer('b', {day: 'd2', mode: 'bici'}));
  globalThis.confirm = () => true;
  await handler('click', 'dayDel')({dataset: {id: 'd1'}});
  assert.equal(S.layers.length, 2);
  assert.equal(outingDay(S.layers[0], S), null); assert.deepEqual(outingsOf('d2', S).map(l => l.id), ['b']);
  S.days.push(day('d1')); // el día vuelve (otro móvil lo cambió)
  assert.deepEqual(outingsOf('d1', S).map(l => [l.id, l.mode]), [['a', 'pie']]);
});

test('las salidas viajan al sincronizar y siguen unidas a su día', () => {
  fresh(); S.days.push(day('d1')); S.layers.push(layer('a', {day: 'd1', mode: 'kayak'}));
  const sent = pack(structuredClone(S)).pkg;
  fresh();
  const got = fresh(mergeSync(structuredClone(S), {...sent, from: 'otro'}).state);
  assert.deepEqual(got.layers.map(l => [l.id, l.day, l.mode]), [['a', 'd1', 'kayak']]);
});
