// Rutas base que cuadran (js/fitdays.js y fitNights de js/stages.js): al cargar cualquier ruta base, las etapas con
// las noches de cada parada duran lo mismo que los días por país, y no sale el aviso de Ruta. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, DB, newScenario, ensureScenario} from '../js/model.js';
import {handler, commit} from '../js/events.js';
import {applyRoute} from '../js/route.js';
import {compute} from '../js/calc.js';
import {stages, stageDays, fitNights} from '../js/stages.js';
import {stageKm, fitAll, adoptBase} from '../js/fitdays.js';
import {legKey as key} from '../js/geo.js';
import * as ruta from '../js/views/ruta.js';

const WARN = 'data-act="daysFromStages"';
const scn = () => S.scenarios.find(x => x.id === S.active);
/** Días de las etapas del escenario activo, como los cuenta Ruta. */
const stageTotal = sc => stages(compute(sc).legs, stageKm(), S.settings.start).length;
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
/** Una ruta base en el escenario en uso, como sin sitio para otra. */
const load = id => { applyRoute(scn(), DB.routes.find(r => r.id === id)); return commit(); };

test('cada ruta base, cargada en Ruta, cuadra: sin aviso y con tantos días por país como etapas', async () => {
  fresh();
  assert.ok(DB.routes.length >= 15);
  for (const r of DB.routes) {
    await load(r.id);
    const sc = scn();
    assert.equal(sc.base, r.id);
    assert.ok(!String(ruta.view()).includes(WARN), `${r.id}: sale el aviso de días`);
    assert.equal(sum(sc.days), stageTotal(sc), `${r.id}: días por país = días de las etapas`);
    const D = stageDays(stages(compute(sc).legs, stageKm(), S.settings.start));
    for (const c of new Set([...Object.keys(sc.days), ...Object.keys(D)])) assert.equal(sc.days[c], D[c] || 0, `${r.id}: ${c}`);
    assert.ok(sc.legs.some(l => l.nights > 0), `${r.id}: sin noches en ninguna parada`);
  }
});

test('las rutas de invierno y las largas conservan sus días por país con el Xeito', async () => {
  fresh();
  for (const id of ['R_AL_SUR', 'R_AL_KOR', 'R_ME_INV', 'R_HR_SUR', 'R_ADR_NAV', 'R_AD_SKI', 'R_MA', 'R_US', 'R_CA', 'R_MX']) {
    await load(id);
    const r = DB.routes.find(x => x.id === id);
    for (const [c, d] of Object.entries(r.days)) assert.equal(scn().days[c], d, `${id}: ${c}`);
  }
});

test('con otro vehículo (bici, moto) o con otros km al día, la ruta base sigue cuadrando', async () => {
  for (const [speed, stageKmSet] of [[15, null], [75, null], [60, 120], [60, 600]]) {
    fresh();
    S.vehicle.speed = speed; S.settings.stageKm = stageKmSet;
    for (const r of DB.routes) {
      await load(r.id);
      assert.ok(!String(ruta.view()).includes(WARN), `${r.id} a ${stageKm()} km/día`);
    }
  }
});

test('al cambiar los km (km reales) o tus km al día se vuelve a cuadrar, pero no si ya la has tocado', async () => {
  fresh();
  await load('R_AL_SUR');
  const sc = scn(), before = JSON.stringify(sc.legs);
  // km reales mucho más largos en dos tramos, como si llegaran de OSRM al abrir con conexión
  S.live.osrm[key(sc.legs[0])] = {km: 400, date: '2026-12-18'};
  S.live.osrm[key(sc.legs[3])] = {km: 380, date: '2026-12-18'};
  assert.ok(String(ruta.view()).includes(WARN), 'sin cuadrar, saldría el aviso');
  assert.equal(fitAll(), 1);
  assert.notEqual(JSON.stringify(sc.legs), before);
  assert.ok(!String(ruta.view()).includes(WARN));
  assert.equal(fitAll(), 0, 'sin cambios no se rehace');
  await handler('change', 'stageKm')({value: '150'});
  assert.ok(!String(ruta.view()).includes(WARN), 'con otros km al día, al guardar');
  // cambias tú los días: ya es tuya y sale el aviso con su botón
  await handler('change', 'days')({dataset: {c: 'AL'}, value: '30'});
  assert.equal(sc.fit, undefined);
  assert.equal(sc.days.AL, 30);
  assert.ok(String(ruta.view()).includes(WARN));
  await handler('click', 'daysFromStages')();
  assert.ok(!String(ruta.view()).includes(WARN), '«Usar los días de las etapas» lo arregla');
  assert.equal(fitAll(), 0, 'y no se vuelve a repartir solo');
});

test('cambiar las noches de una parada o las paradas la hace tuya', async () => {
  fresh();
  await load('R_HR_SUR');
  const at = i => ({closest: () => ({dataset: {i: String(i)}}), dataset: {f: 'nights'}, value: '5'});
  await handler('change', 'leg')(at(0));
  assert.equal(scn().fit, undefined);
  assert.equal(scn().legs[0].nights, 5, 'tus noches se quedan');
  await load('R_HR_SUR');
  assert.equal(scn().fit !== undefined, true, 'volver a cargarla la cuadra otra vez');
  await handler('click', 'routeReverse')();
  assert.equal(scn().fit, undefined);
});

test('un perfil nuevo crea las rutas base ya cuadradas; las de antes sin tocar se cuadran al abrir', () => {
  fresh();
  S.scenarios = [];
  ensureScenario();
  assert.equal(fitAll(), DB.routes.length);
  for (const sc of S.scenarios) assert.equal(sum(sc.days), stageTotal(sc), sc.base);
  // un escenario de una versión anterior: sin base ni noches, tal cual la ruta base
  const old = newScenario(DB.routes.find(r => r.id === 'R_AL_KOR'));
  delete old.base; delete old.fit;
  const mine = newScenario(DB.routes.find(r => r.id === 'R_AL_SUR'));
  delete mine.base; delete mine.fit; mine.days.AL = 9; // ya cambiado por ti: no se toca
  S.scenarios = [old, mine];
  assert.equal(adoptBase(), 1);
  assert.equal(old.base, 'R_AL_KOR');
  assert.equal(mine.base, undefined);
  fitAll();
  assert.equal(sum(old.days), stageTotal(old));
  assert.equal(mine.days.AL, 9);
});

test('fitNights: reparte por la ruta, cuadra siempre y no pierde los países de paso', () => {
  fresh();
  const r = DB.routes.find(x => x.id === 'R_GB'), R = compute(newScenario(r));
  for (const kmDay of [100, 300, 700]) {
    const {nights, days} = fitNights(R.legs, kmDay, '2027-01-10', r.days);
    const D = stageDays(stages(R.legs.map((x, i) => ({...x, l: {...x.l, nights: nights[i]}})), kmDay, '2027-01-10'));
    for (const c of new Set([...Object.keys(days), ...Object.keys(D)])) assert.equal(days[c], D[c] || 0, `${kmDay}: ${c}`);
    assert.ok(nights.every(n => Number.isInteger(n) && n >= 0));
  }
  const empty = fitNights([], 300, '2027-01-10', {AL: 7});
  assert.deepEqual(empty, {nights: [], days: {AL: 0}});
});

test('revisión: tramo con lugar desconocido, ferri cambiado, km al día negativos y escenarios viejos con datos tuyos', async () => {
  fresh();
  await load('R_ME_INV');
  const sc = scn();
  // un lugar que ya no existe: las noches siguen en sus paradas (compute se salta ese tramo)
  sc.legs[2] = {...sc.legs[2], b: 'NO_EXISTE'}; sc.legs[3] = {...sc.legs[3], a: 'NO_EXISTE'};
  sc.fit = ''; fitAll();
  assert.ok(!sc.legs[2].nights && !sc.legs[3].nights, 'sin noches en los tramos que no se calculan');
  // un ferri que pasa a ser de noche cambia las etapas: se vuelve a cuadrar
  await load('R_TN');
  const f = DB.ferries.find(x => [x.from, x.to].includes(scn().legs[0].a) && [x.from, x.to].includes(scn().legs[0].b));
  const was = f.hours, before = scn().fit;
  f.hours = was >= 8 ? 4 : 12;
  try { assert.equal(fitAll(), 1); assert.notEqual(scn().fit, before); assert.ok(!String(ruta.view()).includes(WARN)); } finally { f.hours = was; }
  // km al día negativos: se usan los del vehículo, nunca días a 0
  S.settings.stageKm = -100;
  assert.ok(stageKm() > 0);
  assert.deepEqual(fitNights([{l: {}, km: 10}], -100, '2027-01-10', {AL: 7}).days, {AL: 7});
  S.settings.stageKm = null;
  // un escenario viejo con km tuyos en un tramo no se adopta
  const old = newScenario(DB.routes.find(r => r.id === 'R_AL_KOR'));
  delete old.base; delete old.fit; old.legs[1].km = 123;
  S.scenarios = [old];
  assert.equal(adoptBase(), 0);
});

test('B-06: un tramo con un lugar que ya no existe no rompe el cálculo: avisa y sigue con los demás', () => {
  fresh();
  const sc = newScenario(DB.routes.find(r => r.id === 'R_AL_SUR'));
  sc.legs[2].b = 'NO_EXISTE';
  const R = compute(sc);
  assert.equal(R.legs.length, sc.legs.length - 1);
  assert.ok(R.warn.some(([, m]) => /3/.test(m)), 'avisa del tramo 3');
});
