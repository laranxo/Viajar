// «＋ Nueva ruta» (js/newrouteui.js): con tus paradas o desde una ruta ya hecha, sin tocar la que tenías; nombre y días
// por país que salen solos. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, els} from './helpers.mjs';
import {S, DB, scn, place} from '../js/model.js';
import {handler, commit} from '../js/events.js';
import {stopsOf, clearHistory} from '../js/route.js';
import {setProOn, LIMITS} from '../js/apoyo.js';
import {newRouteCard, closeNewRoute} from '../js/newrouteui.js';
import {addToRoute} from '../js/stopsui.js';
import * as ruta from '../js/views/ruta.js';
import * as escenarios from '../js/views/escenarios.js';

globalThis.location ??= {hash: '#ruta'};
const click = act => handler('click', act)({dataset: {}});
const view = () => String(ruta.view());
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const WARN = 'data-act="daysFromStages"';
const start = () => { fresh(); clearHistory(); closeNewRoute(); };

test('con mis paradas: pregunta salida y llegada, y el nombre y los días por país salen solos', async () => {
  start();
  await commit(); // las rutas base, ya cuadradas
  const old = scn(), was = JSON.stringify(old), n = S.scenarios.length;
  await click('newRouteMine');
  const sc = scn();
  assert.equal(S.scenarios.length, n + 1);
  assert.equal(JSON.stringify(old), was, 'la que tenías no se toca');
  let h = view();
  assert.match(h, /¿De dónde sales\?/);
  assert.doesNotMatch(h, /id="swhere"|data-act="legsReal"|id="stStart"|data-ch="days"/, 'vacía: solo lo de empezar');
  await addToRoute(place('ALG'));
  assert.match(view(), /¿A dónde vas\?/);
  assert.doesNotMatch(view(), /data-act="legsReal"/, 'con una parada no hay km que calcular');
  assert.equal(sc.name, 'Ruta nueva', 'con una parada aún no hay nombre');
  await addToRoute(place('TNM'));
  assert.deepEqual(stopsOf(sc), ['ALG', 'TNM']);
  await addToRoute(place('RAK'), 'end');
  assert.equal(sc.name, `${place('ALG').name} → ${place('RAK').name}`);
  h = view();
  assert.match(h, /id="swhere"/);
  assert.match(h, /Salen solos de las etapas/);
  assert.ok(!h.includes(WARN), 'sin aviso de días que no cuadran');
  assert.ok(sum(sc.days) > 0);
  // las noches de una parada suman a su país, sin tocar «Días por país»
  const before = sc.days.MA;
  await handler('change', 'leg')({closest: () => ({dataset: {i: '1'}}), dataset: {f: 'nights'}, value: '4'});
  assert.ok(sc.days.MA > before && !view().includes(WARN), `${before} → ${sc.days.MA}`);
  // la vuelta: el nombre va hasta lo más lejos
  await handler('click', 'routeRound')();
  assert.equal(sc.name, `${place('ALG').name} → ${place('RAK').name}`);
});

test('tu nombre y tus días mandan en cuanto los escribes', async () => {
  start();
  await click('newRouteMine');
  await addToRoute(place('TNM')); await addToRoute(place('FEZ'));
  const sc = scn();
  await handler('change', 'scnName')({value: 'Semana Santa'});
  await handler('change', 'days')({dataset: {c: 'MA'}, value: '9'});
  await addToRoute(place('RAK'), 'end');
  assert.equal(sc.name, 'Semana Santa');
  assert.equal(sc.days.MA, 9);
  assert.doesNotMatch(view(), /Salen solos de las etapas/);
  await click('scnDup');
  assert.match(scn().name, /^Semana Santa \(copia\)$/);
});

test('una copia conserva su nombre al cambiar paradas; deshacer pone el nombre que toca', async () => {
  start();
  await click('newRouteMine');
  await addToRoute(place('TNM')); await addToRoute(place('FEZ')); await addToRoute(place('RAK'), 'end');
  await handler('click', 'routeUndo')();
  assert.equal(scn().name, `${place('TNM').name} → ${place('FEZ').name}`);
  await click('scnDup');
  const name = scn().name;
  await addToRoute(place('RAK'), 'end');
  assert.equal(scn().name, name);
});

test('una ya hecha: pasa a la que sigue sin tocar o crea otra si la cambiaste', async () => {
  start();
  const r = DB.routes[1], same = S.scenarios.find(x => x.base === r.id), n = S.scenarios.length;
  els.set('#newrBase', {value: r.id});
  await click('newRouteBase');
  assert.equal(S.scenarios.length, same ? n : n + 1);
  const first = scn();
  assert.equal(first.base, r.id);
  await addToRoute(place('RAK'), 'end'); // ya es tuya
  const m = S.scenarios.length;
  await click('newRouteBase');
  assert.equal(S.scenarios.length, m + 1);
  assert.notEqual(scn(), first);
  assert.equal(scn().name, r.name);
  els.delete('#newrBase');
});

test('la tarjeta: se abre con el botón, dice que la tuya no se toca y se cierra; Escenarios tiene el mismo botón', async () => {
  start();
  assert.equal(String(newRouteCard()), '');
  await click('newRoute');
  const h = String(newRouteCard());
  assert.match(h, /data-act="newRouteMine"/);
  assert.match(h, /no se toca/);
  assert.equal([...h.matchAll(/<option/g)].length, DB.routes.length);
  await click('newRouteClose');
  assert.equal(String(newRouteCard()), '');
  await click('newRoute'); ruta.leave();
  assert.equal(String(newRouteCard()), '', 'al salir de Ruta se cierra');
  assert.match(String(escenarios.view()), /data-act="newRoute"/);
});

test('versión gratis sin sitio: pregunta antes de sustituir la que está en uso', async () => {
  start();
  const real = globalThis.confirm;
  setProOn(true);
  try {
    while (S.scenarios.length < LIMITS.escenarios) S.scenarios.push({...structuredClone(scn()), id: 'x' + S.scenarios.length});
    const sc = scn(), n = S.scenarios.length, stops = stopsOf(sc);
    await click('newRoute');
    assert.match(String(newRouteCard()), /sustituye a/);
    let yes = false; globalThis.confirm = () => yes;
    await click('newRouteMine');
    assert.deepEqual(stopsOf(sc), stops, 'sin confirmar, sigue');
    yes = true;
    await click('newRouteMine');
    assert.equal(S.scenarios.length, n);
    assert.equal(scn(), sc);
    assert.deepEqual([stopsOf(sc), sc.base], [[], undefined]);
    await handler('click', 'routeUndo')();
    assert.deepEqual(stopsOf(sc), stops, 'Deshacer devuelve las paradas');
  } finally { setProOn(false); globalThis.confirm = real; closeNewRoute(); }
});
