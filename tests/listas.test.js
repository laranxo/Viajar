// Listas largas resumidas (n.º 10 de «más intuitiva», Manu 2026-12-20): el clima de Calendario en filas cortas que se
// abren, los desactualizados y pendientes de Fuentes plegados tras su resumen y las tareas sin dato de Mantenimiento juntas.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {handler} from '../js/events.js';
import * as calendario from '../js/views/calendario.js';
import * as mantenimiento from '../js/views/mantenimiento.js';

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
