// Etapas por días (js/stages.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB} from '../js/model.js';
import {compute} from '../js/calc.js';
import {stages, sunTimes, pointAtKm, FERRY_NIGHT_H, climbIn, VISIT_MAX} from '../js/stages.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));
const R = compute(newScenario(DB.routes.find(r => r.id === 'R_MA_MR')));
const road = R.legs.filter(r => r.l.terrain !== 'ferry');

test('ninguna etapa pasa del máximo más el margen, y suman los km de la ruta', () => {
  for (const kmDay of [150, 300, 500]) {
    const list = stages(R.legs, kmDay, '2027-01-10');
    assert.ok(list.every(s => s.km <= kmDay * 1.15 + 1e-6), `${kmDay}: ninguna se pasa`);
    assert.equal(Math.round(list.reduce((a, s) => a + s.km, 0)), Math.round(road.reduce((a, r) => a + r.km, 0)));
    assert.deepEqual(list.map(s => s.day), list.map((_, i) => i + 1));
    assert.equal(list[1].date.toISOString().slice(0, 10), '2027-01-11', 'un día por etapa');
    assert.ok(list.every(s => s.at && Number.isFinite(s.at.lat)), 'cada etapa acaba en un punto');
  }
});

test('el ferri corto se cruza dentro del día; uno de noche es su propia etapa', () => {
  const list = stages(R.legs, 300, '2027-01-10');
  assert.ok(R.legs[0].ferry && R.legs[0].ferry.hours < FERRY_NIGHT_H);
  assert.equal(list[0].ferries, 1);
  assert.ok(!list.some(s => s.ferry));
  assert.ok(list.every(s => s.km > 0), 'el ferri corto de vuelta no hace un día de 0 km');
  assert.equal(list.at(-1).to, R.legs.at(-1).B.name);
  const long = R.legs.map((r, i) => i === 0 ? {...r, ferry: {...r.ferry, hours: 30}} : r);
  const l2 = stages(long, 300, '2027-01-10');
  assert.ok(l2[0].ferry && l2[0].km === 0);
});

test('propone dónde dormir cerca del final de la etapa, el más cercano primero', () => {
  const i = R.legs.findIndex(r => r.l.terrain !== 'ferry' && r.km > 400);
  const camp = (along, off = 1) => ({p: {id: 'c' + along, cat: 'pernocta'}, along, off});
  const byLeg = R.legs.map((_, k) => k === i ? [camp(50), camp(280), camp(305), camp(400)] : []);
  const legs = R.legs.slice(i, i + 1);
  const list = stages(legs, 300, '2027-01-10', byLeg.slice(i, i + 1));
  assert.deepEqual(list[0].sleep.map(x => x.p.id), ['c305', 'c280']);
});

test('salida y puesta de sol razonables en Marrakech en invierno y verano, en hora de Marruecos', () => {
  const w = sunTimes(new Date('2027-01-10T12:00:00Z'), 31.63, -8.0, 'MA'), s = sunTimes(new Date('2027-07-10T12:00:00Z'), 31.63, -8.0, 'MA');
  const min = t => +t.slice(0, 2) * 60 + +t.slice(3);
  assert.ok(min(w.set) - min(w.rise) > 9.5 * 60 && min(w.set) - min(w.rise) < 11 * 60, JSON.stringify(w));
  assert.ok(min(s.set) - min(s.rise) > 13.5 * 60, JSON.stringify(s));
  assert.ok(min(w.rise) > 7 * 60 && min(w.rise) < 9 * 60, 'amanece entre las 7 y las 9');
});

test('punto a mitad de tramo sobre la recta', () => {
  const r = road[0], p = pointAtKm(r.l, r.km / 2, r.km);
  assert.ok(Math.abs(p.lat - (r.A.lat + r.B.lat) / 2) < 0.6);
});

test('las noches de un tramo son días de descanso en su destino, sin km', () => {
  const base = stages(R.legs, 300, '2027-01-10');
  const i = R.legs.findIndex(r => r.l.terrain !== 'ferry');
  const legs = R.legs.map((r, k) => k === i ? {...r, l: {...r.l, nights: 2}} : r);
  const list = stages(legs, 300, '2027-01-10');
  const rest = list.filter(s => s.rest);
  assert.equal(rest.length, 2, 'dos días de descanso');
  assert.ok(rest.every(s => s.km === 0 && s.to === R.legs[i].B.name && s.at.lat === R.legs[i].B.lat));
  assert.ok(list.length >= base.length + 2, 'el viaje dura al menos dos días más');
  assert.equal(Math.round(list.reduce((a, s) => a + s.km, 0)), Math.round(base.reduce((a, s) => a + s.km, 0)), 'mismos km');
  const k = list.indexOf(rest[0]);
  assert.equal(list[k - 1].to, R.legs[i].B.name, 'se llega al destino antes de descansar');
  assert.equal((rest[1].date - rest[0].date) / 864e5, 1, 'un día por noche');
});

test('hora del sol en la zona horaria del país o del punto, no en UTC (B-08)', async () => {
  const {tzAt} = await import('../js/stages.js');
  const s = sunTimes(new Date('2027-06-21T12:00:00Z'), 38.57, -109.55, 'US'); // Moab (Utah)
  assert.match(s.rise, /^0?5:5\d|^0?6:0\d/, `Moab sale ≈ 6:00 hora local, no ${s.rise}`);
  assert.match(s.set, /^20:[45]\d|^21:0\d/, `y se pone ≈ 20:45, no ${s.set}`);
  assert.equal(tzAt('US', 33.45, -112.07), 'America/Phoenix', 'Arizona, sin horario de verano');
  assert.equal(tzAt('US', 40.71, -74.0), 'America/New_York');
  assert.equal(tzAt('RU', 54.71, 20.51), 'Europe/Kaliningrad');
  assert.equal(tzAt('RU', 55.75, 37.62), 'Europe/Moscow');
  assert.equal(tzAt('RU', 55.03, 82.92), 'Asia/Novosibirsk');
  assert.equal(tzAt('RU', 43.12, 131.89), 'Asia/Vladivostok');
  assert.equal(tzAt('CA', 49.28, -123.12), 'America/Vancouver');
  assert.equal(tzAt('CA', 50.45, -104.6), 'America/Regina');
  assert.equal(tzAt('MX', 21.16, -86.85), 'America/Cancun');
  assert.equal(tzAt('MX', 19.43, -99.13), 'America/Mexico_City');
  assert.equal(tzAt('GB', 51.5, -0.12), 'Europe/London');
  assert.equal(tzAt('CH', 46.9, 7.4), 'Europe/Zurich');
});

test('diferencia de una zona horaria con UTC, con el horario de verano que toque (hora local en Navegar)', async () => {
  const {tzOffset} = await import('../js/stages.js');
  const winter = new Date('2027-01-15T12:00:00Z'), summer = new Date('2027-07-15T12:00:00Z');
  assert.equal(tzOffset('UTC', winter), 0);
  assert.equal(tzOffset('Europe/Madrid', winter), 60);
  assert.equal(tzOffset('Europe/Madrid', summer), 120, 'horario de verano');
  assert.equal(tzOffset('Africa/Casablanca', winter) - tzOffset('Europe/Madrid', winter), -60, 'de España a Marruecos, una hora menos');
  assert.equal(tzOffset('America/Phoenix', summer), -420, 'Arizona no cambia de hora');
  assert.equal(tzOffset('Asia/Kolkata', winter), 330, 'media hora');
});

test('subida de cada etapa: la de los trozos del perfil que caen en el día, en proporción', () => {
  // tramo de 40 km con perfil de 20 km (escala ×0,5): sube 100 m en cada km del 5 al 15 del perfil
  const segs = Array.from({length: 20}, (_, i) => ({at: i, km: 1, dh: i >= 5 && i < 15 ? 100 : -10}));
  const r = {km: 40, relief: {km: 20, segs}};
  assert.equal(climbIn(r, 0, 40), 1000);
  assert.equal(climbIn(r, 0, 20), 500, 'la mitad del tramo es la mitad del perfil');
  assert.equal(climbIn(r, 11, 13), 100, 'un trozo a medias cuenta en proporción');
  assert.equal(climbIn({km: 40}, 0, 40), 0, 'sin perfil, 0');
  const leg = (a, b) => ({l: {a, b, terrain: 'convencional'}, A: {name: a, lat: 40, lon: -3}, B: {name: b, lat: 40.3, lon: -3}, km: 40, relief: {km: 20, segs}});
  const list = stages([leg('A', 'B'), leg('B', 'C')], 20, '2027-01-10');
  assert.deepEqual(list.map(s => Math.round(s.up)), [500, 500, 500, 500]);
});

test('⏱ horas de visita: gastan día, el que no cabe acaba en la parada y lo que sobra va a la mañana siguiente', () => {
  const A = {name: 'A', lat: 40, lon: -4, country: 'ES'}, B = {name: 'B', lat: 40, lon: -3, country: 'ES'}, C = {name: 'C', lat: 40, lon: -2, country: 'ES'};
  const leg = (a, b, km, extra = {}) => ({A: a, B: b, km, l: {terrain: 'convencional', ...extra}});
  // 500 km al día = 5 h: 100 km por hora de visita
  let st = stages([leg(A, B, 100, {visit: 2}), leg(B, C, 200)], 500, '2027-05-01');
  assert.equal(st.length, 1); assert.equal(st[0].km, 300); assert.equal(st[0].visit, 2);
  st = stages([leg(A, B, 300, {visit: 3}), leg(B, C, 400)], 500, '2027-05-01');
  assert.deepEqual(st.map(s => [s.to, s.km, Math.round((s.visit || 0) * 10) / 10]), [['B', 300, 2], ['C', 400, 1]], 'el día acaba en B; 1 h de visita a la mañana');
  st = stages([leg(A, B, 300), leg(B, C, 400)], 500, '2027-05-01');
  assert.equal(st.length, 2); assert.equal(st[0].visit, undefined);
  assert.ok(!('busy' in st[0]), 'lo interno no sale');
  const h = st => Math.round(st.reduce((a, s) => a + (s.visit || 0), 0) * 10) / 10;
  st = stages([leg(A, B, 100, {visit: 99}), leg(B, C, 100)], 500, '2027-05-01');
  assert.equal(h(st), VISIT_MAX, 'como mucho VISIT_MAX horas, todas contadas');
  st = stages([leg(A, B, 425, {visit: 12})], 500, '2027-05-01');
  assert.deepEqual(st.map(s => [s.km, Math.round(s.visit * 100) / 100]), [[425, 0.75], [0, 5], [0, 5], [0, 1.25]], 'una visita larga llena días enteros en la parada');
  st = stages([leg(A, B, 570, {visit: 0.5}), leg(B, C, 100)], 500, '2027-05-01');
  assert.ok(st.every(s => !(s.visit < 0)) && h(st) === 0.5, 'tras un día largo, la visita entera al día siguiente');
  st = stages([leg(A, B, 300, {visit: 5})], 500, '2027-05-01');
  assert.equal(st.length, 2); assert.equal(h(st), 5, 'al final de la ruta no se pierde');
  st = stages([leg(A, B, 300, {visit: 4, nights: 1}), leg(B, C, 100)], 500, '2027-05-01');
  assert.ok(st[1].rest, 'con noche en la parada, la visita cabe en ella');
  st = stages([leg(A, B, 425, {visit: 12, nights: 1})], 500, '2027-05-01');
  assert.equal(h(st), 12, 'con noches tampoco se pierde nada'); assert.equal(st.length, 4);
  const ferry = (a, b, hours, extra = {}) => ({A: a, B: b, km: 0, ferry: {hours}, l: {terrain: 'ferry', ...extra}});
  st = stages([leg(A, B, 300, {visit: 5}), ferry(B, C, 10)], 500, '2027-05-01');
  assert.deepEqual(st.map(s => [s.from, !!s.ferry, Math.round((s.visit || 0) * 10) / 10]), [['A', false, 2], ['B', true, 3]], 'la mañana de visita, el día de embarcar');
  st = stages([leg(A, B, 300, {visit: 5}), ferry(B, C, 2)], 500, '2027-05-01');
  assert.deepEqual(st.map(s => [s.from, s.to, Math.round((s.visit || 0) * 10) / 10, s.ferries || 0]), [['A', 'B', 2, 0], ['B', 'C', 3, 1]], 'antes de cruzar, no al otro lado');
  st = stages([leg(A, B, 300, {visit: 5}), ferry(B, C, 2, {nights: 1}), leg(C, A, 100)], 500, '2027-05-01');
  assert.ok(st.filter(s => s.rest).every(s => !s.visit), 'un descanso al otro lado no se lleva la visita de antes');
  assert.equal(h(st), 5);
  st = stages([leg(A, B, 300), ferry(B, C, 2, {visit: 8})], 500, '2027-05-01');
  assert.equal(h(st), 0, 'en un ferri no hay visita');
});
