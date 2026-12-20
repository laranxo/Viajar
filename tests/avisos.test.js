// Avisos agrupados (n.º 3 de «más intuitiva», Manu 2026-12-20): cada aviso lleva su tema, los graves y los de seguridad
// y papeles salen arriba, el resto plegado por tema, y Presupuesto solo enseña los de dinero sin repetir los demás.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, DB, newScenario} from '../js/model.js';
import {defaultVehicle} from '../js/defaults.js';
import {compute} from '../js/calc.js';
import {warnings, warnList, WARN_TOPICS} from '../js/components.js';
import {typePreset} from '../js/vehicles.js';
import * as presupuesto from '../js/views/presupuesto.js';

test('todo aviso de cada ruta base, con cada tipo de vehículo, lleva un tema conocido', () => {
  for (const type of ['camion', 'coche', 'moto']) {
    fresh();
    S.vehicles = [{...defaultVehicle(), ...typePreset(type), id: 'v1'}]; S.vehicleId = 'v1';
    for (const r of DB.routes) {
      S.scenarios = [newScenario(r)]; S.active = S.scenarios[0].id;
      const bad = compute(S.scenarios[0]).warn.filter(w => !WARN_TOPICS.includes(w[2]));
      assert.deepEqual(bad.map(w => w[1].slice(0, 60)), [], `${type} · ${r.name}`);
    }
  }
});

const R = {warn: [['warn', 'ferri A', 'dinero'], ['bad', 'tramo sin gasóleo', 'combustible'], ['warn', 'carné C', 'papeles'],
  ['warn', 'frío', 'clima'], ['warn', 'lluvia', 'clima'], ['warn', 'Carta Verde', 'dinero']], flags: new Set(['km'])};

test('arriba los graves y los de seguridad y papeles; el resto, plegado por tema en el orden de WARN_TOPICS', () => {
  fresh();
  const h = String(warnings(R));
  const groups = [...h.matchAll(/<details class="grp"><summary[^>]*><b>([^<]+)<\/b>/g)].map(m => m[1]);
  assert.deepEqual(groups, ['Clima', 'Dinero y precios', 'Datos por completar']);
  const first = h.indexOf('<details');
  assert.ok(h.indexOf('tramo sin gasóleo') < first && h.indexOf('carné C') < first, 'graves y papeles, a la vista');
  assert.ok(h.indexOf('frío') > first, 'el clima, dentro de su grupo');
  assert.ok(!String(warnings(R, {flat: true})).includes('<details'), 'el Cuaderno de ruta los imprime todos seguidos');
  const few = {warn: R.warn.slice(0, 2), flags: new Set()};
  assert.ok(!String(warnings(few)).includes('<details'), 'con pocos avisos no se agrupan');
});

test('solo los temas pedidos y los informativos como «datos»', () => {
  fresh();
  assert.deepEqual(warnList(R, ['dinero', 'datos']).map(x => x.tp), ['dinero', 'dinero', 'datos']);
  assert.equal(warnList(R).length, 7);
});

test('Presupuesto: solo avisos de dinero y datos, con el enlace a todos en el Panel', () => {
  fresh();
  const r = DB.routes.find(x => x.id === 'marruecos') || DB.routes[0];
  S.scenarios = [newScenario(r)]; S.active = S.scenarios[0].id;
  const all = warnList(compute(S.scenarios[0])), h = String(presupuesto.view());
  for (const x of all.filter(x => !['dinero', 'datos'].includes(x.tp))) assert.ok(!h.includes(x.txt.slice(0, 40)), `no repite: ${x.txt.slice(0, 40)}`);
  if (all.some(x => !['dinero', 'datos'].includes(x.tp))) assert.match(h, new RegExp(`href="#panel">Ver los ${all.length} avisos en el Panel`));
});
