// Todas las pantallas pintadas sin navegador, con cada ruta base, cada tipo de vehículo y un diario con apuntes.
// Atrapa cifras rotas (NaN, Infinity, undefined), botones sin manejador y campos numéricos sin validar.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {fresh, entry} from './helpers.mjs';
import {S, DB, newScenario} from '../js/model.js';
import {defaultVehicle} from '../js/defaults.js';
import {handler} from '../js/events.js';
import {VTYPES, typePreset} from '../js/vehicles.js';
import {VEHICLE, SETTINGS, HYP} from '../js/valid.js';
import {LANGS, setLang, missing} from '../js/i18n.js';

const NAMES = readdirSync(new URL('../js/views', import.meta.url)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
const VIEWS = Object.fromEntries(await Promise.all(NAMES.map(async n => [n, await import(`../js/views/${n}.js`)])));
const BROKEN = /NaN|Infinity|undefined|\[object |null €|i18n:/; // i18n: comentario de código que se coló dentro de una plantilla
const TYPES = {act: 'click', ch: 'change', in: 'input', sub: 'submit'};

/** Pinta todas las pantallas y devuelve [pantalla, html]. */
const renderAll = () => NAMES.map(n => [n, String(VIEWS[n].view())]);
function checkAll(ctx) {
  for (const [n, h] of renderAll()) {
    const bad = BROKEN.exec(h);
    assert.ok(!bad, `${ctx} · ${n}: «${bad?.[0]}» en …${h.slice(Math.max(0, (bad?.index || 0) - 80), (bad?.index || 0) + 40)}…`);
  }
}
/** Un diario con de todo: gastos, ingresos, repostajes de lleno a lleno, días con km y noche. */
function populate() {
  const j = S.journalId;
  S.settings.budget = 3000;
  S.expenses.push(entry({date: '2027-01-10', eur: 40, cat: 'vida'}), entry({date: '2027-01-11', eur: 120, cat: 'combustible', liters: 80, odo: 100000, full: true}),
    entry({date: '2027-01-13', eur: 150, cat: 'combustible', liters: 100, odo: 100450, full: true, terrain: 'pista'}),
    entry({date: '2027-01-12', eur: 200, kind: 'ingreso', cat: 'trabajo'}), entry({date: '2027-01-12', eur: 25, cat: 'peajes', pay: 'tarjeta', country: 'ES'}));
  S.days.push({id: 'd1', journal: j, date: '2027-01-10', odo: 99800, country: 'MA', place: {name: 'Camping', kind: 'camping', lat: 35, lon: -5.8}, notes: 'Llegada'},
    {id: 'd2', journal: j, date: '2027-01-13', odo: 100450, country: 'MA', place: {name: '', kind: 'libre'}, notes: ''});
}

test('hay pantallas que probar', () => assert.ok(NAMES.length >= 20, NAMES.join(', ')));

test('todas las pantallas, con cada ruta base: sin NaN, Infinity ni undefined', () => {
  fresh();
  for (const r of DB.routes) {
    S.scenarios = [newScenario(r)]; S.active = S.scenarios[0].id;
    checkAll(r.name);
  }
});

test('todas las pantallas, con cada tipo de vehículo y un diario lleno', () => {
  for (const t of Object.keys(VTYPES)) {
    fresh(); populate();
    S.vehicles = [{...defaultVehicle(), ...typePreset(t), id: 'v1'}]; S.vehicleId = 'v1';
    checkAll(t);
  }
});

test('todas las pantallas con un escenario vacío (sin tramos) y sin escenarios', () => {
  fresh();
  S.scenarios = [{...newScenario(null), legs: [], days: {}}]; S.active = S.scenarios[0].id;
  checkAll('escenario vacío');
  S.scenarios = [];
  for (const n of ['panel', 'ajustes', 'vehiculo', 'paises', 'hoy']) assert.doesNotThrow(() => String(VIEWS[n].view()), n);
});

test('todas las pantallas con otra nacionalidad (sin datos de visado)', () => {
  fresh(); populate(); S.settings.nationality = 'GB';
  checkAll('pasaporte GB');
});

test('todas las pantallas en cada idioma: sin cifras rotas ni textos que falten', async () => {
  try {
    for (const code of Object.keys(LANGS).filter(c => c !== 'es')) {
      await setLang(code);
      fresh(); populate();
      checkAll(code);
      assert.deepEqual(missing(), [], `${code}: claves sin traducir`);
    }
  } finally { await setLang('es'); }
});

test('cada botón, selector y formulario pintado tiene su manejador', () => {
  fresh(); populate();
  const miss = new Set();
  for (const [n, h] of renderAll())
    for (const [, k, name] of h.matchAll(/data-(act|ch|in|sub)="([^"]+)"/g)) if (!handler(TYPES[k], name)) miss.add(`${n}: data-${k}="${name}"`);
  assert.deepEqual([...miss], []);
});

test('cada campo numérico que se guarda tiene su regla de validación', () => {
  fresh();
  const RULES = {vehicle: [VEHICLE, 'k'], setting: [SETTINGS, 's'], hyp: [HYP, 'k']};
  const miss = [];
  let seen = 0;
  for (const [n, h] of renderAll())
    for (const tag of h.match(/<input[^>]*(type="number"|data-num)[^>]*>/g) || []) { // data-num: campos de field() (texto con coma decimal)
      const ch = /data-ch="(\w+)"/.exec(tag)?.[1];
      if (!RULES[ch]) continue;
      const [rules, attr] = RULES[ch], key = new RegExp(`data-${attr}="(\\w+)"`).exec(tag)?.[1];
      if (!rules[key]) miss.push(`${n}: ${ch}.${key}`);
      seen++;
    }
  assert.deepEqual(miss, []);
  assert.ok(seen >= 30, `solo ${seen} campos: ¿ha cambiado el HTML de los campos?`);
});

test('Hoy: litros y 📍 se ven al apuntar sin desplegar «Más» (fallo visto en iPhone)', () => {
  fresh();
  const h = String(VIEWS.hoy.view()), more = h.slice(h.indexOf('<details class="fx"'), h.indexOf('</details>'));
  // Combustible no apunta al tocarlo: abre su bloque de repostaje, que tiene su propio botón
  assert.match(h, /<button class="chip" name="cat" value="combustible" data-fuel aria-controls="q_fuel" aria-expanded="false">/);
  assert.match(h, /<div id="q_fuel" class="fuelbox" hidden>[\s\S]*id="q_l"[\s\S]*id="q_odo"[\s\S]*<button class="pri" name="cat" value="combustible">/);
  for (const id of ['q_l', 'q_odo', 'q_full', 'q_loc', 'q_photo']) assert.doesNotMatch(more, new RegExp(`id="${id}"`), `${id} no va escondido en «Más»`);
  assert.match(h, /id="q_loc"/);
  // Intro en el importe no debe apuntar: el primer botón del formulario es uno desactivado
  assert.match(h, /<form id="qf"[^>]*><button hidden disabled/);
});

test('nunca dos «?» seguidos: cada sitio tiene una sola ayuda (pedido por Manu)', () => {
  fresh(); populate();
  const TWO = /data-hq="([^"]+)"[^>]*>\?<\/button>\s*<button[^>]*data-hq="([^"]+)"/g;
  const bad = renderAll().flatMap(([n, h]) => [...h.matchAll(TWO)].map(m => `${n}: ${m[1]} + ${m[2]}`));
  assert.deepEqual(bad, [], '«?» juntos; une sus textos en js/helpitems.js');
});
