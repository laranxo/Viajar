// «＋ Nueva ruta» (js/newrouteui.js): con tus paradas o desde una ruta ya hecha, sin tocar la que tenías; nombre y días
// por país que salen solos. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, toasts} from './helpers.mjs';
import {S, DB, scn, place, newScenario} from '../js/model.js';
import {handler, commit} from '../js/events.js';
import {stopsOf, clearHistory} from '../js/route.js';
import {setProOn, LIMITS} from '../js/apoyo.js';
import {newRouteCard, myRoutesCard, closeNewRoute} from '../js/newrouteui.js';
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
  await click('newRouteEmpty');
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
  await click('newRouteEmpty');
  await addToRoute(place('TNM')); await addToRoute(place('FEZ'));
  const sc = scn();
  await handler('change', 'scnName')({value: 'Semana Santa'});
  await handler('change', 'days')({dataset: {c: 'MA'}, value: '9'});
  await addToRoute(place('RAK'), 'end');
  assert.equal(sc.name, 'Semana Santa');
  assert.equal(sc.days.MA, 9);
  assert.doesNotMatch(view(), /Salen solos de las etapas/);
  await click('scnDup');
  assert.match(scn().name, /^Copia de Semana Santa$/);
});

test('una copia conserva su nombre al cambiar paradas; deshacer pone el nombre que toca', async () => {
  start();
  await click('newRouteEmpty');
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
  const use = async () => { await click('newRoute'); await click('newRouteList'); await handler('change', 'newrBase')({value: r.id}); await click('newRouteBase'); };
  await use();
  assert.equal(S.scenarios.length, same ? n : n + 1);
  const first = scn();
  assert.equal(first.base, r.id);
  await addToRoute(place('RAK'), 'end'); // ya es tuya
  const m = S.scenarios.length;
  await use();
  assert.equal(S.scenarios.length, m + 1);
  assert.notEqual(scn(), first);
  assert.equal(scn().name, r.name);
  // con tu nombre, tus notas u otro motor también es tuya, aunque las paradas sigan igual
  for (const change of [{name: 'Verano'}, {notes: 'Reserva'}, {avoid: 'peajes'}]) {
    Object.assign(scn(), change);
    const k = S.scenarios.length, mine = scn();
    await use();
    assert.equal(S.scenarios.length, k + 1, JSON.stringify(change));
    assert.notEqual(scn(), mine);
  }
  // lo elegido sigue elegido si la pantalla se repinta
  await click('newRoute'); await click('newRouteList'); await handler('change', 'newrBase')({value: r.id});
  assert.match(String(newRouteCard()), new RegExp(`<option value="${r.id}" selected`));
});

test('la tarjeta: se abre con el botón, dice que la tuya no se toca y se cierra; Escenarios tiene el mismo botón', async () => {
  start();
  assert.equal(String(newRouteCard()), '');
  await click('newRoute');
  let h = String(newRouteCard());
  assert.match(h, /data-act="newRouteEmpty"/);
  assert.match(h, /no se toca/);
  for (const x of ['Ruta vacía', 'Copiar la actual', 'Una ya hecha']) assert.match(h, new RegExp(`<b>${x}</b>`));
  assert.doesNotMatch(h, /<select/, 'la lista, solo al pulsar «Una ya hecha»');
  await click('newRouteList');
  h = String(newRouteCard());
  assert.match(h, /aria-expanded="true"/);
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
    const sc = scn(), n = S.scenarios.length;
    Object.assign(sc, {notes: 'Reserva', avoid: 'peajes'}); sc.days.MA = 33; delete sc.fit; // días tuyos
    const was = structuredClone(sc), stops = stopsOf(sc);
    await click('newRoute');
    assert.match(String(newRouteCard()), /sustituye a/);
    assert.doesNotMatch(String(newRouteCard()), /data-act="scnDup"/, 'sin sitio no se ofrece copiar');
    let yes = false, asked = 0; globalThis.confirm = () => { asked++; return yes; };
    await click('newRouteEmpty');
    assert.deepEqual(stopsOf(sc), stops, 'sin confirmar, sigue');
    yes = true;
    await click('newRouteEmpty');
    assert.equal(S.scenarios.length, n);
    assert.equal(scn(), sc);
    assert.deepEqual([stopsOf(sc), sc.base, sc.notes, sc.avoid], [[], undefined, '', undefined], 'nada de la de antes');
    await addToRoute(place('RAK'));
    await handler('click', 'routeUndo')(); await handler('click', 'routeUndo')();
    assert.deepEqual(scn(), was, 'Deshacer la devuelve entera');
    await handler('click', 'routeRedo')();
    assert.deepEqual([stopsOf(sc), sc.autoDays], [[], true]);
    // pasar a una ruta ya hecha que sigue sin tocar no sustituye nada: no pregunta
    S.scenarios.push(newScenario(DB.routes[2])); await commit(); asked = 0;
    await handler('change', 'newrBase')({value: DB.routes[2].id}); await click('newRouteBase');
    assert.deepEqual([asked, scn().base], [0, DB.routes[2].id]);
  } finally { setProOn(false); globalThis.confirm = real; closeNewRoute(); }
});

test('copiar la actual desde la tarjeta: pasa a la copia, la original no cambia y la tarjeta se cierra', async () => {
  start(); await commit();
  const old = scn(), was = JSON.stringify(old), n = S.scenarios.length;
  await click('newRoute');
  assert.match(String(newRouteCard()), /data-act="scnDup"/);
  await click('scnDup');
  assert.equal(S.scenarios.length, n + 1);
  assert.notEqual(scn(), old);
  assert.equal(scn().name, `Copia de ${old.name}`);
  assert.deepEqual(stopsOf(scn()), stopsOf(old));
  assert.match(toasts.at(-1), /Estás en la copia/);
  assert.equal(String(newRouteCard()), '');
  await addToRoute(place('FEZ'), 'end');
  assert.equal(JSON.stringify(old), was);
});

test('«Mis rutas»: la que está en uso arriba, las tuyas antes que las de la app, con km y días; tocar una la usa', async () => {
  start(); S.scenarios.push(newScenario(DB.routes[2])); await commit();
  await click('newRouteEmpty'); const empty = scn();
  S.scenarios[1].name = 'Mi verano'; // una de la app, cambiada: ya es tuya
  await click('myRoutes');
  let h = view();
  assert.match(h, /id="mine"/);
  assert.doesNotMatch(h, /data-act="myRoutes"/, 'abierta, no hace falta el botón');
  assert.match(h, /aria-current="true"><b>★ Ruta nueva<\/b><span class="small muted">En uso · Sin paradas todavía/);
  const ids = [...String(myRoutesCard()).matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...ids].sort(), S.scenarios.filter(x => x !== empty).map(x => x.id).sort(), 'todas, una vez');
  assert.equal(ids[0], S.scenarios[1].id, 'las tuyas, primero');
  assert.ok(h.indexOf('Mi verano') < h.indexOf('De la app, sin cambiar'));
  assert.match(h, /<b>Mi verano<\/b><span class="small muted">[\d.]+ km · \d+ días/);
  // solo una tarjeta a la vez
  await click('newRoute'); assert.equal(String(myRoutesCard()), ''); assert.notEqual(String(newRouteCard()), '');
  await click('myRoutes'); assert.equal(String(newRouteCard()), '');
  const was = JSON.stringify(S.scenarios);
  await handler('click', 'scnUse')({dataset: {id: ids[0]}});
  assert.equal(scn().name, 'Mi verano');
  assert.equal(JSON.stringify(S.scenarios), was, 'cambiar de ruta no cambia ninguna');
  assert.match(toasts.at(-1), /Ahora usas «Mi verano»/);
  assert.equal(String(myRoutesCard()), '');
  // un botón viejo de una ruta ya borrada no hace nada
  await handler('click', 'scnUse')({dataset: {id: 'nada'}}); assert.equal(scn().name, 'Mi verano');
  // al salir de Ruta se cierra
  await click('myRoutes'); ruta.leave(); assert.equal(String(myRoutesCard()), '');
});
