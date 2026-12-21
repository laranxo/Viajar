// Salidas (js/outings.js): pistas colgadas de un día con su medio; datos de antes sin cambios y nada se pierde al
// borrar un día. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {handler} from '../js/events.js';
import {MODES, cleanOutings, outingsOf, outingDay, setOuting, outingStats, guessMode, lineTimes} from '../js/outings.js';
import {askOuting, outingAsk, outingTag, dayOutings} from '../js/outingsui.js';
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

test('km, tiempo en movimiento (sin paradas), fecha y medio sugerido por la velocidad', () => {
  const t0 = Math.round(new Date('2026-11-05T10:00:00').getTime() / 1000);
  // 1,11 km cada 10 min (6,7 km/h → bici), una parada de 1 h en el mismo sitio y otra línea sin horas
  const ly = {lines: [[[-8, 31, t0], [-8, 31.01, t0 + 600], [-8, 31.01, t0 + 4200], [-8, 31.02, t0 + 4800]], [[-8.1, 31], [-8.1, 31.1]]]};
  const o = outingStats(ly);
  assert.ok(Math.abs(o.km - 13.34) < 0.01, `km ${o.km}`); assert.ok(Math.abs(o.mkm - 2.22) < 0.01, 'en movimiento, solo lo que tiene hora');
  assert.equal(o.h, 1200 / 3600, 'la parada no cuenta'); assert.equal(o.total, 4800 / 3600);
  assert.equal(o.date, '2026-11-05');
  assert.equal(guessMode(ly), 'bici', 'la línea sin horas no acelera la media');
  // invertida (⇄): igual
  const flip = {lines: ly.lines.map(l => [...l].reverse()).reverse()};
  assert.deepEqual([outingStats(flip).h, guessMode(flip)], [o.h, 'bici']);
  const walk = {lines: [[[-8, 31, t0], [-8, 31.01, t0 + 900]]]}, moto = {lines: [[[-8, 31, t0], [-8, 31.1, t0 + 600]]]};
  assert.equal(guessMode(walk), 'pie'); assert.equal(guessMode(moto), 'moto');
  assert.deepEqual([guessMode({lines: [[[-8, 31], [-8, 31.1]]]}), outingStats({lines: [[[-8, 31], [-8, 31.1]]]}).h], ['pie', null], 'sin horas: a pie, sin tiempo');
  // fechas no creíbles (reloj a cero, futuro): sin fecha
  assert.equal(outingStats({lines: [[[-8, 31, 0], [-8, 31.01, 600]]]}).date, null);
  assert.equal(lineTimes([[[-8, 31, t0], [-8, 31.01, t0 + 600]]], (t0 - 5 * 86400) * 1000).date, null);
  // las importadas: los tiempos medidos antes de aclarar (layer.times) mandan; si no valen, de los puntos
  assert.equal(outingStats({lines: walk.lines, times: {mkm: 20, h: 1, total: 2, date: '2026-11-06'}}).date, '2026-11-06');
  assert.equal(outingStats({lines: walk.lines, times: {h: 'x'}}).h, 0.25);
});

test('pantallas: preguntar tras grabar o importar, guardar en el día con un toque, corregir y verlo en el Diario', async () => {
  fresh();
  const at = Math.round(new Date('2026-11-05T10:00:00').getTime() / 1000);
  const ly = layer('salida', {lines: [[[-8, 31, at], [-8, 31.01, at + 900]]]});
  S.layers.push(ly, layer('otra'));
  askOuting(ly);
  const ask = String(outingAsk());
  assert.match(ask, /salida del/); assert.match(ask, /data-mode="pie"[^>]*>🥾/); assert.match(ask, /class="sm pri" data-act="outingSet" data-mode="pie"/, 'el sugerido, el primero y resaltado');
  await handler('click', 'outingSet')({dataset: {mode: 'kayak'}});
  const d = S.days.find(x => x.date === '2026-11-05');
  assert.ok(d && d.journal === S.journalId, 'crea el día de la pista en el diario activo');
  assert.deepEqual([ly.day, ly.mode, S.live.askOuting], [d.id, 'kayak', undefined]);
  assert.equal(outingAsk(), '', 'ya no pregunta');
  assert.match(String(outingTag(ly, 0)), /<option value="kayak" selected>/);
  assert.match(dayOutings(d).map(String).join(''), /🛶 salida · 1,1 km · 0 h 15 min/);
  // otra pista del mismo día: va al mismo día, no a uno nuevo
  const ly2 = layer('otra2', {lines: [[[-8, 31, at + 3600], [-8, 31.001, at + 4500]]]}); S.layers.push(ly2); askOuting(ly2);
  await handler('click', 'outingSet')({dataset: {mode: 'pie'}});
  assert.equal(S.days.filter(x => x.date === '2026-11-05').length, 1); assert.equal(ly2.day, d.id);
  // corregir el medio y quitarla del día
  await handler('change', 'outingMode')({dataset: {i: '0'}, value: 'bici'}); assert.equal(ly.mode, 'bici');
  await handler('change', 'outingMode')({dataset: {i: '0'}, value: ''}); assert.equal('day' in ly, false);
  assert.equal(outingTag(ly, 0), '');
  // «No»: no pregunta más por esa pista
  askOuting(ly); assert.notEqual(outingAsk(), '');
  await handler('click', 'outingNo')({dataset: {}}); assert.equal(outingAsk(), '');
});
