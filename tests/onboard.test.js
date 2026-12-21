// Primer uso en 3 pasos (n.º 4 de «más intuitiva», Manu 2026-12-20): aviso corto, vehículo y ruta, y al final el tutorial.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, input} from './helpers.mjs';
import {S, DB, scn} from '../js/model.js';
import {handler} from '../js/events.js';
import {onboard} from '../js/onboard.js';

const click = (act, dataset = {}) => handler('click', act)({dataset});

test('de uno en uno: aviso, vehículo con sus medidas, ruta base y tutorial; solo en el Panel', async () => {
  fresh();
  let h = String(onboard('panel'));
  assert.match(h, /Bienvenido[\s\S]*orientativo[\s\S]*no descarga nada sola/);
  assert.equal(String(onboard('ruta')), '', 'solo en el Panel');
  await click('obNotice');
  assert.ok(S.settings.noticeOk && S.settings.privacyNoted, 'el aviso de datos y el de privacidad, vistos de una vez');
  h = String(onboard('panel'));
  assert.match(h, /¿Con qué viajas\?/);
  assert.match(h, /Usar el de ejemplo/);
  assert.doesNotMatch(h, /data-ch="obSize"/, 'sin tipo elegido no pide medidas');
  await click('obVeh', {k: 'camper'});
  assert.equal(S.vehicle.type, 'camper');
  assert.ok(!S.vehicle.example && S.vehicles.some(v => v.example), 'el tuyo, nuevo; el de ejemplo se queda');
  const n = S.vehicles.length;
  await click('obVeh', {k: 'furgoneta'});
  assert.equal(S.vehicles.length, n, 'cambiar de tipo no crea otro');
  assert.equal(S.vehicle.type, 'furgoneta');
  assert.deepEqual(S.settings.nights, {camping: 50, libre: 50, hotel: 0}, 'el tipo propone cómo se duerme (Presupuesto › Parámetros)');
  h = String(onboard('panel'));
  assert.equal([...h.matchAll(/data-ch="obSize"/g)].length, 3, 'largo, alto y MMA');
  await handler('change', 'obSize')(input('3,1', {k: 'height'}));
  assert.equal(S.vehicle.height, 3.1);
  await click('obNext');
  const r = DB.routes.at(-1);
  assert.match(String(onboard('panel')), new RegExp(`<option value="${r.id}"`));
  await handler('change', 'obRoute')({value: r.id, dataset: {}});
  assert.equal(scn().base, r.id);
  assert.equal(scn().name, r.name);
  assert.match(String(onboard('panel')), /¿Por dónde vas\?/, 'elegir la ruta no pasa de paso: se ve antes de seguir');
  await click('obNext');
  assert.match(String(onboard('panel')), /¿Quieres un tutorial[\s\S]*data-act="welcomeTour"/);
  await click('welcomeClose');
  assert.equal(String(onboard('panel')), '', 'terminado, no vuelve');
});

test('ruta vacía; quien ya vio el aviso empieza en el vehículo; quien ya terminó no ve nada', async () => {
  fresh();
  S.settings.noticeOk = true;
  assert.match(String(onboard('panel')), /¿Con qué viajas\?/);
  await click('obNext');
  await click('obEmpty');
  assert.equal(scn().legs.length, 0);
  assert.equal(scn().base, undefined);
  fresh();
  S.settings.welcomed = true;
  assert.equal(String(onboard('panel')), '');
});

test('quien ya usaba la app (con sus datos) no pasa por vehículo ni ruta: solo el aviso y el tutorial, sin tocar lo suyo', async () => {
  fresh();
  S.expenses.push({id: 'x', journal: S.journalId, kind: 'gasto', date: '2027-01-01', eur: 5});
  const legs = scn().legs.length;
  assert.match(String(onboard('panel')), /data-act="obNotice"/);
  await click('obNotice');
  assert.match(String(onboard('panel')), /¿Quieres un tutorial/);
  assert.equal(scn().legs.length, legs);
  fresh();
  S.settings.noticeOk = true; S.vehicles[0].example = false; // su propio vehículo
  assert.match(String(onboard('panel')), /¿Quieres un tutorial/);
});

test('elegir una ruta base que ya tiene escenario de ejemplo pasa a ese, sin duplicarlo', async () => {
  fresh();
  S.settings.onboard = 3;
  const r = DB.routes[1], n = S.scenarios.length, had = S.scenarios.find(x => x.base === r.id);
  await handler('change', 'obRoute')({value: r.id, dataset: {}});
  assert.equal(S.scenarios.length, n);
  if (had) assert.equal(S.active, had.id);
  assert.equal(S.scenarios.filter(x => x.base === r.id).length, 1);
});
