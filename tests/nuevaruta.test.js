// «＋ Nueva ruta» (js/newrouteui.js) y su pantalla (js/routeformui.js): vacía, copia o ya hecha, en la misma pantalla y sin
// tocar la que tenías; nombre y días por país que salen solos. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, toasts} from './helpers.mjs';
import {S, DB, scn, place, newScenario, startOf, tripKey} from '../js/model.js';
import {handler, commit} from '../js/events.js';
import {stopsOf, clearHistory} from '../js/route.js';
import {setProOn, LIMITS} from '../js/apoyo.js';
import {newRouteCard, myRoutesCard, closeNewRoute} from '../js/newrouteui.js';
import {closeRouteForm, routeFormOpen} from '../js/routeformui.js';
import {today} from '../js/util.js';
import {compute} from '../js/calc.js';
import {addToRoute, addPoint} from '../js/stopsui.js';
import * as ruta from '../js/views/ruta.js';
import * as escenarios from '../js/views/escenarios.js';

globalThis.location ??= {hash: '#ruta'};
const click = act => handler('click', act)({dataset: {}});
const click2 = (act, dataset) => handler('click', act)({dataset});
const day = d => d.toISOString().slice(0, 10);
const view = () => String(ruta.view());
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const WARN = 'data-act="daysFromStages"';
const start = () => { fresh(); clearHistory(); closeNewRoute(); closeRouteForm(); };
const set = (name, el) => handler('change', name)(el);
const create = () => click('nrCreate');

test('con mis paradas: pregunta salida y llegada, y el nombre y los días por país salen solos', async () => {
  start();
  await commit(); // las rutas base, ya cuadradas
  const old = scn(), was = JSON.stringify(old), n = S.scenarios.length;
  await click('newRouteEmpty');
  let h = view();
  assert.match(h, /id="nrForm"/);
  assert.match(h, /¿De dónde sales\?/);
  assert.match(h, /id="nrName" data-ch="nrName" value=""/, 'sin nombre: sale solo');
  assert.doesNotMatch(h, /data-act="legsReal"|id="stStart"|data-ch="days"/, 'solo lo de crear la ruta');
  await addToRoute(place('ALG'));
  assert.match(view(), /¿A dónde vas\?/);
  await addToRoute(place('TNM'));
  h = view();
  assert.match(h, new RegExp(`value="${place('ALG').name} → ${place('TNM').name}"`));
  assert.match(h, /Salen solos de las etapas/);
  await click('nrCancel');
  assert.deepEqual([S.scenarios.length, scn()], [n, old], 'Cancelar no deja nada');
  assert.doesNotMatch(view(), /id="nrForm"/);
  // otra vez, hasta el final
  await click('newRouteEmpty');
  await addToRoute(place('ALG')); await addToRoute(place('TNM'));
  assert.equal(S.scenarios.length, n, 'hasta «Crear ruta» no está entre las tuyas');
  await create();
  const sc = scn();
  assert.equal(S.scenarios.length, n + 1);
  assert.equal(JSON.stringify(old), was, 'la que tenías no se toca');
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
  await addToRoute(place('TNM')); await addToRoute(place('FEZ')); await create();
  const sc = scn();
  await handler('change', 'scnName')({value: 'Semana Santa'});
  await handler('change', 'days')({dataset: {c: 'MA'}, value: '9'});
  await addToRoute(place('RAK'), 'end');
  assert.equal(sc.name, 'Semana Santa');
  assert.equal(sc.days.MA, 9);
  assert.doesNotMatch(view(), /Salen solos de las etapas/);
  await click('scnDup'); await create();
  assert.match(scn().name, /^Copia de Semana Santa$/);
});

test('una copia conserva su nombre al cambiar paradas; deshacer pone el nombre que toca', async () => {
  start();
  await click('newRouteEmpty');
  await addToRoute(place('TNM')); await addToRoute(place('FEZ')); await create(); await addToRoute(place('RAK'), 'end');
  await handler('click', 'routeUndo')();
  assert.equal(scn().name, `${place('TNM').name} → ${place('FEZ').name}`);
  await click('scnDup'); await create();
  const name = scn().name;
  await addToRoute(place('RAK'), 'end');
  assert.equal(scn().name, name);
});

test('una ya hecha: pasa a la que sigue sin tocar o crea otra si la cambiaste', async () => {
  start();
  const r = DB.routes[1], same = S.scenarios.find(x => x.base === r.id), n = S.scenarios.length;
  const use = async () => { await click('newRoute'); await click('newRouteBase'); await set('newrBase', {value: r.id}); await create(); };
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
  // cambiada en la pantalla antes de crearla: es tuya, no la que sigue sin tocar
  await use(); const k = S.scenarios.length;
  await click('newRouteBase'); await set('newrBase', {value: r.id}); await addToRoute(place('RAK'), 'end'); await create();
  assert.equal(S.scenarios.length, k + 1);
  assert.ok(stopsOf(scn()).length > r.legs.length + 1);
});

test('la tarjeta: se abre con el botón, dice que la tuya no se toca y se cierra; Escenarios tiene el mismo botón', async () => {
  start();
  assert.equal(String(newRouteCard()), '');
  await click('newRoute');
  let h = String(newRouteCard());
  assert.match(h, /data-act="newRouteEmpty"/);
  assert.match(h, /no se toca/);
  for (const x of ['Ruta vacía', 'Copiar la actual', 'Una ya hecha']) assert.match(h, new RegExp(`<b>${x}</b>`));
  assert.doesNotMatch(h, /<select/, 'la lista, en la pantalla de «Una ya hecha»');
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
    const was = structuredClone(sc), stops = stopsOf(sc), key = tripKey();
    await click('newRoute');
    assert.match(String(newRouteCard()), /sustituye a/);
    assert.doesNotMatch(String(newRouteCard()), /data-act="scnDup"/, 'sin sitio no se ofrece copiar');
    let yes = false, asked = 0; globalThis.confirm = () => { asked++; return yes; };
    await click('newRouteEmpty'); await create();
    assert.deepEqual(stopsOf(sc), stops, 'sin confirmar, sigue');
    assert.ok(routeFormOpen(), 'y el borrador también');
    yes = true;
    await create();
    assert.equal(S.scenarios.length, n);
    assert.equal(scn(), sc);
    assert.notEqual(tripKey(), key, 'otra ruta en el mismo sitio es otro viaje');
    assert.deepEqual([stopsOf(sc), sc.base, sc.notes, sc.avoid], [[], undefined, '', undefined], 'nada de la de antes');
    await addToRoute(place('RAK'));
    await handler('click', 'routeUndo')(); await handler('click', 'routeUndo')();
    assert.deepEqual(scn(), was, 'Deshacer la devuelve entera');
    await handler('click', 'routeRedo')();
    assert.deepEqual([stopsOf(sc), sc.autoDays], [[], true]);
    // pasar a una ruta ya hecha que sigue sin tocar no sustituye nada: no pregunta
    S.scenarios.push(newScenario(DB.routes[2])); await commit(); asked = 0;
    await click('newRouteBase'); await set('newrBase', {value: DB.routes[2].id}); await create();
    assert.deepEqual([asked, scn().base], [0, DB.routes[2].id]);
  } finally { setProOn(false); globalThis.confirm = real; closeNewRoute(); }
});

test('copiar la actual: la misma pantalla con sus datos; la original no cambia', async () => {
  start(); await commit();
  const old = scn(); old.trip = 't1';
  const was = JSON.stringify(old), n = S.scenarios.length;
  await click('newRoute');
  assert.match(String(newRouteCard()), /data-act="scnDup"/);
  await click('scnDup');
  assert.equal(String(newRouteCard()), '');
  assert.match(view(), /id="nrForm"/);
  assert.match(view(), new RegExp(`value="Copia de ${old.name.slice(0, 12)}`));
  await addToRoute(place('FEZ'), 'end');
  assert.equal(S.scenarios.length, n);
  await create();
  assert.equal(S.scenarios.length, n + 1);
  assert.equal(scn().name, `Copia de ${old.name}`);
  assert.deepEqual(stopsOf(scn()), [...stopsOf(old), 'FEZ']);
  assert.notEqual(tripKey(), tripKey(old), 'la copia es otro viaje');
  assert.match(toasts.at(-1), /Ruta creada/);
  assert.equal(JSON.stringify(old), was);
});

test('la misma pantalla para los tres: mismos campos y en el mismo orden; solo cambia lo relleno', async () => {
  const fields = h => ['id="nrName"', 'Salida y llegada', 'Paradas de en medio', 'Fecha de salida y días', 'id="nrStart"', 'data-act="nrCreate"', 'data-act="nrCancel"'].map(x => h.indexOf(x));
  for (const b of ['newRouteEmpty', 'scnDup', 'newRouteBase']) {
    start(); await commit(); await click(b);
    const h = view(), at = fields(h);
    assert.ok(at.every((x, i) => x > (at[i - 1] ?? -1)), `${b}: ${at}`);
    assert.equal([...h.matchAll(/id="newrBase"/g)].length, b === 'newRouteBase' ? 1 : 0);
  }
});

test('«Nueva ruta»: cambiar la salida y la llegada, ordenar y quitar paradas, y borrar el nombre para que salga solo', async () => {
  start(); await click('newRouteEmpty');
  for (const id of ['ALG', 'RAK']) await addToRoute(place(id));
  await click2('nrSlot', {k: 'mid'}); assert.match(view(), /id="swhere"/);
  await addToRoute(place('TNM'), 'best'); await addToRoute(place('FEZ'), 2);
  const li = i => ({closest: () => ({dataset: {s: String(i)}})});
  await handler('click', 'stopUp')(li(2));
  await click2('nrSlot', {k: 'start'}); await addToRoute(place('TNM'));
  await click2('nrSlot', {k: 'end'}); await addToRoute(place('ALG'));
  await set('nrName', {value: ' Mi viaje '}); assert.match(view(), /value="Mi viaje"/);
  await set('nrName', {value: ''});
  await handler('click', 'stopDel')(li(2));
  await create();
  assert.deepEqual(stopsOf(scn()), ['TNM', 'FEZ', 'ALG']);
  assert.equal(scn().name, `${place('TNM').name} → ${place('ALG').name}`);
});

test('cancelar no deja lugares sueltos; los que ya tenías o usa otra ruta se quedan', async () => {
  start(); await commit();
  const had = S.customPlaces.length;
  await click('newRouteEmpty');
  await addPoint(40.123, -3.456, 'Mi finca', 'ES');
  assert.equal(S.customPlaces.length, had + 1);
  await click('nrCancel');
  assert.equal(S.customPlaces.length, had);
  await click('newRouteEmpty');
  await addPoint(40.123, -3.456, 'Mi finca', 'ES'); await addToRoute(place('RAK')); await create();
  assert.equal(S.customPlaces.length, had + 1);
  assert.equal(place(stopsOf(scn())[0]).name, 'Mi finca');
});

test('al salir de Ruta: un borrador con algo escrito espera (y el Mapa edita la ruta en uso); sin nada, se cierra', async () => {
  start(); await commit();
  await click('newRouteEmpty'); view(); ruta.leave();
  assert.equal(routeFormOpen(), false);
  await click('newRouteEmpty'); await addToRoute(place('ALG')); ruta.leave();
  assert.ok(routeFormOpen());
  const n = stopsOf(scn()).length;
  await addToRoute(place('FEZ'), 'end');
  assert.equal(stopsOf(scn()).length, n + 1, 'desde el Mapa, a la que está en uso');
  assert.match(view(), /id="nrForm"/);
  await addToRoute(place('RAK')); await create();
  assert.deepEqual(stopsOf(scn()), ['ALG', 'RAK']);
});

test('cada ruta con su fecha de salida: cambiar una no cambia las demás; las de antes conservan la que había', async () => {
  start(); S.settings.start = '2030-05-01'; await commit();
  const old = scn();
  assert.equal(day(compute(old).cal[0].from), '2030-05-01');
  await click('newRouteBase');
  assert.match(view(), /id="nrStart" data-ch="nrStart" value="2030-05-01"/);
  await set('nrStart', {value: '2031-02-03'}); await set('newrBase', {value: DB.routes[2].id});
  await create();
  assert.equal(startOf(), '2031-02-03', 'elegir otra de la lista conserva la fecha puesta');
  assert.equal(day(compute(scn()).cal[0].from), '2031-02-03');
  await set('tripStart', {value: '2031-03-04'});
  assert.deepEqual([startOf(), startOf(old), S.settings.start], ['2031-03-04', '2030-05-01', '2030-05-01']);
  // si la que había ya pasó, hoy
  set('tripStart', {value: '2020-01-01'}); await click('newRouteEmpty');
  assert.match(view(), new RegExp(`id="nrStart" data-ch="nrStart" value="${today()}"`));
  await click('nrCancel');
});

test('«Mis rutas»: la que está en uso arriba, las tuyas antes que las de la app, con km y días; tocar una la usa', async () => {
  start(); S.scenarios.push(newScenario(DB.routes[2])); await commit();
  await click('newRouteEmpty'); await create(); const empty = scn();
  S.scenarios[1].name = 'Mi verano'; // una de la app, cambiada: ya es tuya
  await click2('mine', {k: 'rutas'});
  let h = view();
  assert.match(h, /id="mine"/);
  assert.doesNotMatch(h, /data-act="mine"/, 'abierta, no hace falta el botón');
  assert.match(h, /aria-current="true"><b>★ Ruta nueva<\/b><span class="small muted">En uso · Sin paradas todavía/);
  const ids = [...String(myRoutesCard()).matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...ids].sort(), S.scenarios.filter(x => x !== empty).map(x => x.id).sort(), 'todas, una vez');
  assert.equal(ids[0], S.scenarios[1].id, 'las tuyas, primero');
  assert.ok(h.indexOf('Mi verano') < h.indexOf('De la app, sin cambiar'));
  assert.match(h, /<b>Mi verano<\/b><span class="small muted">[\d.]+ km · \d+ días/);
  // solo una tarjeta a la vez
  await click('newRoute'); assert.equal(String(myRoutesCard()), ''); assert.notEqual(String(newRouteCard()), '');
  await click2('mine', {k: 'rutas'}); assert.equal(String(newRouteCard()), '');
  await click('mineClose'); assert.equal(String(newRouteCard()), '', 'al cerrar «Mis rutas» no reaparece la otra');
  await click2('mine', {k: 'rutas'});
  const was = JSON.stringify(S.scenarios);
  await handler('click', 'scnUse')({dataset: {id: ids[0]}});
  assert.equal(scn().name, 'Mi verano');
  assert.equal(JSON.stringify(S.scenarios), was, 'cambiar de ruta no cambia ninguna');
  assert.match(toasts.at(-1), /Ahora usas «Mi verano»/);
  assert.equal(String(myRoutesCard()), '');
  // un botón viejo de una ruta ya borrada no hace nada
  await click2('scnUse', {id: 'nada'}); assert.equal(scn().name, 'Mi verano');
  // al salir de Ruta se cierra
  await click2('mine', {k: 'rutas'}); ruta.leave(); assert.equal(String(myRoutesCard()), '');
});

test('«Nueva ruta»: una parada de en medio nunca pasa a ser la salida ni la llegada, y una búsqueda a la vez', async () => {
  start(); await set('stopWhere', {value: '7'}); // «antes de la parada 7» era de la otra ruta
  await click('newRouteEmpty'); await addToRoute(place('ALG'));
  await click2('nrSlot', {k: 'start'});
  assert.equal([...view().matchAll(/id="sq"/g)].length, 1);
  await click2('nrSlot', {k: ''}); assert.match(view(), /¿A dónde vas\?/, 'Cancelar deja la salida y sigue');
  await addToRoute(place('FEZ'));
  await click2('nrSlot', {k: 'mid'});
  assert.doesNotMatch(view(), /<option value="(start|end)"/);
  await addPoint(place('RAK').lat, place('RAK').lon, place('RAK').name, 'MA');
  assert.match(view(), /Algeciras → Fez/);
  await create();
  assert.deepEqual([stopsOf(scn())[0], stopsOf(scn()).length, stopsOf(scn()).at(-1)], ['ALG', 3, 'FEZ']);
});

test('una ya hecha con otra fecha que la que ya tienes: es otra ruta; el nombre escrito se conserva al elegir otra', async () => {
  start(); await commit(); const r = DB.routes[1];
  const use = async date => { await click('newRouteBase'); await set('newrBase', {value: r.id}); await set('nrStart', {value: date}); await create(); };
  await use('2030-04-01'); const april = scn(), n = S.scenarios.length;
  await use('2030-10-01');
  assert.deepEqual([S.scenarios.length, april.start, scn().start], [n + 1, '2030-04-01', '2030-10-01']);
  await click('newRouteBase'); await set('nrName', {value: 'Mi viaje'}); await set('newrBase', {value: DB.routes[2].id});
  ruta.leave(); assert.ok(routeFormOpen(), 'elegir una ruta ya cuenta como empezada');
  view(); await create();
  assert.deepEqual([scn().name, scn().base], ['Mi viaje', DB.routes[2].id]);
});

test('con una ruta a medio crear, «Copiar la actual» pregunta antes de descartarla', async () => {
  start(); await commit(); const real = globalThis.confirm; let yes = false; globalThis.confirm = () => yes;
  try {
    await click('newRouteEmpty'); await addToRoute(place('ALG')); ruta.leave();
    await click('scnDup'); assert.match(view(), /¿A dónde vas\?/, 'sigue la de antes');
    yes = true; await click('scnDup'); assert.match(view(), /value="Copia de /);
  } finally { globalThis.confirm = real; }
});

test('un borrador no pasa a otros datos (otro perfil, copia restaurada), y lo que llega tarde no va a otra ruta', async () => {
  start(); await commit();
  const gps = []; const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {onLine: false, geolocation: {getCurrentPosition: f => gps.push(f)}}});
  try {
    const n = stopsOf(scn()).length;
    await click('newRouteEmpty'); const wait = click('stopHere'); await click('nrCancel');
    assert.match(toasts.at(-1), /Buscando dónde estás/);
    gps[0]({coords: {latitude: 40.4, longitude: -3.7}}); await wait;
    assert.equal(stopsOf(scn()).length, n);
  } finally { Object.defineProperty(globalThis, 'navigator', nav); }
  await click('newRouteEmpty'); await addToRoute(place('ALG'));
  fresh();
  assert.equal(routeFormOpen(), false);
  assert.doesNotMatch(view(), /id="nrForm"/);
});
