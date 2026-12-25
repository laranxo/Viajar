// Listas largas resumidas (n.º 10 de «más intuitiva», Manu 2026-12-20): el clima de Calendario en filas cortas que se
// abren, los desactualizados y pendientes de Fuentes plegados tras su resumen y las tareas sin dato de Mantenimiento juntas.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {t} from '../js/i18n.js';
import {genericMaint} from '../js/maint.js';
import {handler} from '../js/events.js';
import * as calendario from '../js/views/calendario.js';
import * as combustible from '../js/views/combustible.js';
import * as mantenimiento from '../js/views/mantenimiento.js';
import * as paises from '../js/views/paises.js';

test('clima: una fila corta por estación (máx./mín., días de lluvia e iconos) y el detalle al tocarla', () => {
  fresh();
  S.settings.start = '2027-07-01';
  const h = String(calendario.view());
  const rows = [...h.matchAll(/<details class="clim"><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)];
  assert.ok(rows.length > 2, 'una fila por estación');
  for (const [, sum, body] of rows) {
    assert.match(sum, /-?\d+\/-?\d+ °C/);
    assert.match(body, /<dt>Viento<\/dt>[\s\S]*<dt>Sol<\/dt>[\s\S]*<dt>Fuente<\/dt>/, 'el detalle conserva todos los datos');
  }
  assert.ok(rows.some(([, sum]) => /🔥/.test(sum)), 'en julio hay calor en alguna parada, con el icono de los avisos');
});

test('mantenimiento: las tareas sin dato van juntas y plegadas tras una línea; las que tienen cuenta, a la vista', async () => {
  fresh();
  S.vehicle.maint.odo = 200000;
  globalThis.confirm = () => true;
  await handler('click', 'mLoad')();
  const m = S.vehicle.maint, n = m.tasks.length;
  assert.ok(n > 3);
  m.tasks[0].lastKm = 195000;
  const h = String(mantenimiento.view());
  assert.match(h, new RegExp(`<details class="card grp-all" id="mt_sindato"><summary>${n - 1} tareas sin dato`));
  assert.ok(h.indexOf(`id="mtask_${m.tasks[0].id}"`) < h.indexOf('id="mt_sindato"'), 'la que tiene cuenta, antes');
  m.tasks.forEach(x => { x.lastKm = 195000; });
  assert.doesNotMatch(String(mantenimiento.view()), /mt_sindato/, 'sin tareas sin dato, no hay grupo');
});

test('mantenimiento: sin plan, sin km, sin ruta o sin nada que toque, «Toca en el viaje» y «Tareas» siguen ahí y dicen qué falta', () => {
  const V = fresh().vehicle, trip = () => String(mantenimiento.view()).match(/data-hq="mantenimiento.viaje"[\s\S]*?<\/h2>\s*<p class="small muted miss">([^<]*)/)?.[1];
  const wrapped = h => (h.match(/<div\b/g) || []).length === (h.match(/<\/div>/g) || []).length;
  V.maint = {...genericMaint(V.type), log: []};
  assert.equal(trip(), t('maint.needOdo'));
  V.maint.odo = 100000;
  assert.equal(trip(), t('need.maintNone'), 'sin datos de la última vez no se puede contar');
  scn().legs = [];
  assert.equal(trip(), t('need.route'));
  assert.ok(wrapped(String(mantenimiento.view())), 'cada <div> con su cierre');
  V.maint.tasks = [];
  assert.equal(trip(), t('need.plan'));
  const h = String(mantenimiento.view());
  assert.match(h, /id="tareas"[\s\S]*data-act="mGeneric"[\s\S]*data-act="mLoad"[\s\S]*data-act="mAdd"/);
  assert.ok(wrapped(h));
});

test('mantenimiento: cargar el plan Iveco sobre un plan con tareas pregunta antes, y conserva los km y el historial', async () => {
  const V = fresh().vehicle, asked = [];
  V.maint = {...genericMaint('camion'), odo: 5000, log: [{id: 'L1'}]};
  globalThis.confirm = q => { asked.push(q); return false; };
  assert.match(String(mantenimiento.view()), /data-act="mLoad"/, 'un Iveco con el plan orientativo puede cambiarlo');
  await handler('click', 'mLoad')();
  assert.equal(V.maint.plan, 'generico', 'si dices que no, no cambia');
  globalThis.confirm = () => true;
  await handler('click', 'mLoad')();
  assert.deepEqual([asked, V.maint.plan, V.maint.odo, V.maint.log.length], [[t('maint.loadAsk')], 'H', 5000, 1]);
});

test('Países: una categoría sin datos deja su título y dice que no los hay; en Mantenimiento, según la marca y si hay motor', () => {
  fresh();
  const line = () => String(paises.view()).match(/<h2 data-fold="mantenimiento">[\s\S]*?<p class="small muted miss">([^<]*)/)?.[1];
  Object.assign(S.vehicle, {type: 'coche', make: 'Toyota Land Cruiser'});
  assert.equal(line(), t('need.brand', {brand: 'Toyota'}));
  Object.assign(S.vehicle, {type: 'bici', make: ''});
  assert.equal(line(), t('need.country'));
});

test('Combustible y Calendario: la línea dice lo que falta de verdad (convoy ya puesto, temporadas fuera de tus fechas)', () => {
  const st = fresh(), miss = (v, id) => String(v.view()).match(new RegExp(`data-hq="${id}"[\\s\\S]*?<\\/h[23]>\\s*<p class="small muted miss">([^<]*)`))?.[1];
  assert.equal(miss(combustible, 'combustible.convoy'), t('need.convoy'));
  scn().legs = [];
  st.vehicles.push({...structuredClone(st.vehicle), id: 'otro'}); st.settings.convoy = ['otro'];
  assert.equal(miss(combustible, 'combustible.convoy'), t('need.route'), 'el otro vehículo ya está: falta la ruta');
  assert.equal(miss(combustible, 'combustible.donde'), t('need.route'));
  assert.equal(miss(calendario, 'calendario.temporadas'), t('need.route'));
  assert.match(t('need.seasons'), /tus fechas/, 'no dice que el país no tenga temporadas');
});
