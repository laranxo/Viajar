// Panel según el momento (n.º 2 de «más intuitiva», Manu 2026-12-20): antes de salir, los siguientes pasos; de viaje, el
// día de hoy; al volver, el resumen. La app elige el momento por las fechas y lo apuntado, y se puede cambiar a mano.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry} from './helpers.mjs';
import {S, scn, journal} from '../js/model.js';
import {compute} from '../js/calc.js';
import {handler} from '../js/events.js';
import {tripPhase} from '../js/trip.js';
import {localDay} from '../js/util.js';
import * as panel from '../js/views/panel.js';

test('tripPhase: antes sin fecha, sin apuntes o antes de salir; de viaje con apuntes; de vuelta pasada la llegada', () => {
  assert.equal(tripPhase('', '', '2027-01-05', true), 'antes');
  assert.equal(tripPhase('2027-01-01', '2027-01-20', '2026-12-30', true), 'antes');
  assert.equal(tripPhase('2027-01-01', '2027-01-20', '2027-01-05', false), 'antes', 'sin nada apuntado: seguramente aún no salió');
  assert.equal(tripPhase('2027-01-01', '2027-01-20', '2027-01-05', true), 'viaje');
  assert.equal(tripPhase('2027-01-01', '2027-01-20', '2027-01-20', true), 'viaje', 'el día de llegada sigue de viaje');
  assert.equal(tripPhase('2027-01-01', '2027-01-20', '2027-01-21', true), 'vuelta');
});

const ago = d => localDay(new Date(Date.now() - d * 864e5));

test('el Panel elige el momento por las fechas y lo apuntado, y se puede fijar a mano y volver a automático', async () => {
  fresh();
  S.settings.start = ago(2);
  const R = () => compute(scn());
  assert.equal(panel.phaseOf(R(), journal()).phase, 'antes');
  S.expenses.push(entry({date: ago(0), eur: 25, country: 'ES'}));
  assert.equal(panel.phaseOf(R(), journal()).phase, 'antes', 'un gasto en casa (seguro, guía…) no es estar de viaje');
  S.expenses.push(entry({date: ago(0), eur: 0, country: 'MA'}));
  assert.equal(panel.phaseOf(R(), journal()).phase, 'viaje');
  let h = String(panel.view());
  assert.match(h, /Hoy · día 3 de \d+/);
  assert.match(h, /Gastado hoy 25 €/);
  await handler('click', 'phaseSet')({dataset: {p: 'vuelta', auto: 'viaje'}});
  assert.equal(S.settings.phase, 'vuelta');
  h = String(panel.view());
  assert.match(h, /Viaje terminado/);
  assert.match(h, /↺ Automático/);
  await handler('click', 'phaseSet')({dataset: {p: 'viaje', auto: 'viaje'}});
  assert.equal(S.settings.phase, null, 'elegir el que detecta la app vuelve a automático');
  assert.doesNotMatch(String(panel.view()), /↺/);
  S.settings.phase = 'viaje'; S.settings.start = '';
  h = String(panel.view());
  assert.doesNotMatch(h, /NaN|data-act="phaseSet"/, 'sin fecha de salida: siguientes pasos y sin elegir momento');
  assert.match(h, /Siguientes pasos/);
});

test('sin calendario no se da el viaje por terminado; con él, el total es el de los días planeados', () => {
  fresh();
  S.settings.start = ago(3);
  S.days.push({id: 'd1', journal: journal().id, date: ago(1), odo: 1000, country: 'MA', place: {name: '', kind: ''}, notes: ''});
  const R = compute(scn());
  assert.equal(panel.phaseOf({...R, cal: []}, journal()).phase, 'viaje');
  assert.match(String(panel.view()), new RegExp(`Hoy · día 4 de ${Math.max(4, R.totalDays)}<`));
});

test('antes de salir: siguientes pasos que faltan, cada uno lleva a su pantalla', () => {
  fresh();
  const steps = panel.nextSteps(compute(scn()));
  assert.deepEqual(steps.map(x => x.k), ['veh', 'km', 'warn', 'prices', 'docs', 'backup', 'offline']);
  const by = Object.fromEntries(steps.map(x => [x.k, x]));
  assert.equal(by.veh.ok, false, 'el vehículo de ejemplo cuenta como pendiente');
  assert.equal(by.backup.ok, false);
  assert.equal(by.offline.ok, null, 'sin conexión no se marca: lo dice En ruta');
  S.vehicle.example = false;
  S.live.backup = {date: new Date().toISOString(), items: 0};
  (S.docs ??= []).push({id: 'd1', name: 'Pasaporte', expires: '2030-01-01'});
  const after = Object.fromEntries(panel.nextSteps(compute(scn())).map(x => [x.k, x.ok]));
  assert.equal(after.veh, true); assert.equal(after.backup, true); assert.equal(after.docs, true);
  const h = String(panel.view());
  assert.match(h, /Siguientes pasos \(\d de 6 hechos\)/);
  assert.match(h, /data-act="goTo" data-tab="enruta"\s+data-id="ready"/);
  assert.doesNotMatch(h, /data-id="copia"/, 'lo hecho no sale en la lista, solo cuenta en el título');
});
