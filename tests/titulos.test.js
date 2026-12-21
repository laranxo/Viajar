// El primer bloque de cada pantalla lleva título con su «?» (se pliega, abierto de serie), como el resto de bloques
// (Manu, 2026-12-21). Panel, Hoy, En ruta, Ruta, Países, Mapa, Cuaderno, Ajustes, Fronteras y Libro se quedan como
// estaban. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {FOLDED} from '../js/fold.js';
import {item} from '../js/helpitems.js';

const FIRST = {presupuesto: 'presupuesto.cifras', gastos: 'gastos.cifras', calendario: 'calendario.fechas', combustible: 'combustible.cifras',
  diario: 'diario.cifras', escenarios: 'escenarios.tabla', mantenimiento: 'mantenimiento.km', datos: 'datos.base', papeles: 'papeles.lista'};

for (const [screen, id] of Object.entries(FIRST)) test(`${screen}: el primer título es «${item(id).t}», con su «?» y abierto de serie`, async () => {
  fresh();
  const h = String((await import(`../js/views/${screen}.js`)).view());
  const first = /<h2>([^<]*?) <button[^>]*data-hq="([\w.]+)"/.exec(h);
  assert.ok(first, 'hay un título con «?»');
  assert.deepEqual([first[1], first[2]], [item(id).t, id]);
  assert.equal([...h.matchAll(new RegExp(`data-hq="${id.replace('.', '\\.')}"`, 'g'))].length, 1, 'el «?» solo en el título');
  assert.ok(!FOLDED.includes(id), 'abierto de serie');
  const before = h.slice(0, first.index);
  assert.doesNotMatch(before, /class="(kpis|scroll)"|<table/, 'ni cifras ni tablas antes del título');
});

test('gastos: «Apuntar un gasto» con título pero sin plegarse (lo de apuntar a diario nunca se pliega)', () => {
  fresh();
  return import('../js/views/gastos.js').then(g => {
    const h = String(g.view());
    assert.match(h, /<h2>Apuntar un gasto o ingreso<\/h2>\s*<form id="qf"[^>]*>\s*<button type="button" class="hq corner" data-hq="gastos.apuntar"/);
  });
});
