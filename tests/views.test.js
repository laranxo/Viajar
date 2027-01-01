// Todas las pantallas pintadas sin navegador, con cada ruta base, cada tipo de vehículo y un diario con apuntes.
// Atrapa cifras rotas (NaN, Infinity, undefined), botones sin manejador y campos numéricos sin validar.
// Ejecutar: npm test
import {open, fields} from './ventana.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {fresh, entry} from './helpers.mjs';
import {S, DB, newScenario, applyUserEdits} from '../js/model.js';
import {defaultVehicle} from '../js/defaults.js';
import {handler} from '../js/events.js';
import {VTYPES, typePreset} from '../js/vehicles.js';
import {datumValue, amount, field} from '../js/components.js';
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
  for (const id of ['q_l', 'q_odo', 'q_full', 'q_loc']) assert.doesNotMatch(more, new RegExp(`id="${id}"`), `${id} no va escondido en «Más»`);
  assert.match(h, /id="q_loc"/);
  assert.match(more, /id="q_photo"/, 'la foto del ticket, en «Más» (Manu 2027-01-01)');
  // Intro en el importe no debe apuntar: el primer botón del formulario es uno desactivado
  assert.match(h, /<form id="qf"[^>]*><button hidden disabled/);
});

test('Hoy, «El día»: sitio, país, ubicación, fotos y nota a la vista, sin «Más», y «Guardar día» al final', () => {
  fresh();
  const h = String(VIEWS.hoy.view()), f = h.slice(h.indexOf('<form id="hf"')), form = f.slice(0, f.indexOf('</form>'));
  assert.doesNotMatch(form, /<details class="fx"/);
  const at = ['id="h_odo"', 'id="h_kind"', 'id="h_name"', 'id="h_c"', 'data-act="hoySpot"', 'id="h_photo"', 'id="h_n"', 'class="pri"', 'data-act="hoyReport"'].map(x => form.indexOf(x));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), `en este orden: ${at}`);
});

test('nunca dos «?» seguidos: cada sitio tiene una sola ayuda (pedido por Manu)', () => {
  fresh(); populate();
  const TWO = /data-hq="([^"]+)"[^>]*>\?<\/button>\s*<button[^>]*data-hq="([^"]+)"/g;
  const bad = renderAll().flatMap(([n, h]) => [...h.matchAll(TWO)].map(m => `${n}: ${m[1]} + ${m[2]}`));
  assert.deepEqual(bad, [], '«?» juntos; une sus textos en js/helpitems.js');
});

test('Mantenimiento: «Próximo a los…» con su negrita, sin enseñar etiquetas HTML', () => {
  fresh();
  const m = S.vehicle.maint; m.odo = 95000;
  Object.assign(m.tasks[0], {lastKm: 90000, every: 10000});
  const h = String(VIEWS.mantenimiento.view());
  assert.match(h, /<b>100\.000 km<\/b>/);
  assert.doesNotMatch(h, /&lt;\w/);
});

test('ninguna pantalla enseña HTML escapado, con un diario lleno', () => {
  fresh(); populate();
  for (const [n, h] of renderAll()) assert.doesNotMatch(h, /&lt;\/?(b|span|a|small)\b/, n);
});

test('campos de números de todas las pantallas: decimales con la coma del idioma', () => {
  fresh(); populate();
  S.settings.initialFuel = 80.5; S.vehicle.tanks = [140.5, 60]; for (const l of S.scenarios[0].legs) if (l.terrain !== 'ferry') Object.assign(l, {km: 12.5, toll: 3.4});
  for (const [n, h] of renderAll()) {
    for (const [f] of h.matchAll(/<input[^>]*data-num[^>]*>/g)) assert.doesNotMatch(f, / value="-?\d+\.\d/, `${n}: ${f}`);
  }
  assert.match(String(VIEWS.vehiculo.view()), /value="140,5 \+ 60"/);
  assert.match(String(VIEWS.combustible.view()), /value="80,5"/);
  assert.match(String(VIEWS.ruta.view()), /value="12,5"/);
});

test('valor de un dato: decimales del idioma, moneda una sola vez y unidad', () => {
  fresh();
  assert.equal(datumValue({key: 'fx_eur', value: 10.946, currency: 'MAD', unit: 'MAD/EUR'}), '10,946 MAD/EUR', 'sin «MAD MAD/EUR»');
  assert.equal(datumValue({key: 'gasoleo', value: 15.2, currency: 'MAD', unit: '/l'}), '15,2 MAD /l');
  assert.equal(datumValue({key: 'gasoleo', value: 15.2, currency: 'MAD', unit: '/l'}, 2), '15,20 MAD /l');
  assert.equal(datumValue({key: 'x', value: 30}), '30');
  assert.equal(datumValue({key: 'x', value: true}), 'Sí'); assert.equal(datumValue({key: 'x', value: false}), 'No');
  assert.equal(datumValue({key: 'x', value: 'gratis'}), 'gratis'); assert.equal(datumValue({key: 'x', value: null}), null);
  assert.doesNotMatch(String(VIEWS.paises.view()), /MAD MAD\/EUR/);
});

test('importe en una tabla: la equivalencia aparte y ninguna cifra se parte', () => {
  assert.equal(String(amount('875,00 MAD (≈ 81,02 €)')), '<span class="nobr">875,00 MAD</span> <small class="ref nobr">(≈ 81,02 €)</small>');
  assert.equal(String(amount('12,00 €')), '<span class="nobr">12,00 €</span>');
});

test('campos largos: long y url a todo el ancho; area, con varias líneas y su texto escapado', () => {
  assert.match(String(field('name', 'Nombre', 'Mi camión', 'long')), /^<div class="wide-field">.*type="text".*value="Mi camión"/);
  assert.match(String(field('u', 'Web', '', 'url')), /^<div class="wide-field">.*type="url"/);
  assert.match(String(field('notes', 'Notas', 'a < b\nc', 'area')), /^<div class="wide-field">.*<textarea[^>]*data-k="notes"[^>]*>a &lt; b\nc<\/textarea>/);
  assert.match(String(field('x', 'X', null, 'area')), /><\/textarea>/);
  assert.match(String(field('n', 'N', 1.5)), /^<div><label/);
});

test('Datos: el coste de un visado dice para qué pasaporte es', () => {
  fresh();
  const h = String(VIEWS.datos.view());
  assert.match(h, /Coste del visado · España/);
  assert.doesNotMatch(h, /<li>Coste del visado<\/li>/);
});

test('Países: unas notas de varias líneas se enseñan con sus saltos', () => {
  fresh();
  const f = DB.ferries.find(x => ['from', 'to'].some(k => DB.places.find(p => p.id === x[k])?.country === 'MA'));
  S.edit.ferries[f.id] = {notes: 'Llegar 2 h antes\nPedir cotización'};
  const h = String((applyUserEdits(), VIEWS.paises.view()));
  assert.match(h, /<p class="small nl">Llegar 2 h antes\nPedir cotización<\/p>/);
  open('ferryEdit', {id: f.id});
  assert.equal(fields().find(x => x.dataset.k === 'notes').value, 'Llegar 2 h antes\nPedir cotización');
});
