// Lista de equipaje (js/packing.js y Papeles). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {packContext, packTemplate, missingItems, packProgress, PACK_GROUPS, requiredGear} from '../js/packing.js';
import {S, DB} from '../js/model.js';
import {isEurope} from '../js/countries.js';
import {compute} from '../js/calc.js';
import {handler} from '../js/events.js';
import * as papeles from '../js/views/papeles.js';

const keys = ctx => packTemplate(ctx).map(x => x.k);
const base = {engine: true, moto: false, car: true, offroad: false, sand: false, away: false, camp: true};

test('las sugerencias dependen del vehículo y de la ruta', () => {
  const car = keys(base);
  assert.ok(car.includes('triangles') && car.includes('spare') && car.includes('stove'));
  assert.ok(!car.includes('sandTracks') && !car.includes('purifier') && !car.includes('tubes'));
  const desert = keys({...base, offroad: true, sand: true, away: true});
  for (const k of ['strap', 'shovel', 'sandTracks', 'jerrycan', 'purifier', 'repellent', 'adapter']) assert.ok(desert.includes(k), k);
  const bike = keys({...base, engine: false, car: false, bike: true});
  assert.ok(bike.includes('tubes') && bike.includes('pump') && bike.includes('helmet'));
  assert.ok(!bike.includes('triangles') && !bike.includes('filters') && !bike.includes('compressor') && !bike.includes('boots'));
  const foot = keys({...base, engine: false, car: false, foot: true});
  for (const k of ['boots', 'poles', 'backpack', 'tent', 'mat']) assert.ok(foot.includes(k), k);
  for (const k of ['tubes', 'pump', 'helmet', 'lock', 'bikeRepair', 'vest', 'chain']) assert.ok(!foot.includes(k), k);
  const hotel = keys({...base, camp: false});
  assert.ok(!hotel.includes('stove') && !hotel.includes('sleepingBag'));
  for (const x of packTemplate(base)) { assert.ok(PACK_GROUPS.includes(x.g)); assert.doesNotMatch(x.name, /^pack\./, 'cada sugerencia tiene su texto'); }
});

test('el contexto sale del vehículo y de la ruta: arena y fuera de Europa', () => {
  fresh();
  scenario([['MRS', 'TNM', 'ferry'], ['TNM', 'MRZ', 'arena']], {MA: 10});
  const c = packContext(S.vehicle, compute(S.scenarios[0]), isEurope);
  assert.ok(c.sand && c.offroad && c.away && c.engine);
});

test('missingItems trae solo las que faltan y packProgress cuenta por grupo', () => {
  const list = packTemplate(base);
  list.splice(0, 2);
  list[0].done = true;
  assert.equal(missingItems(list, base).length, 2);
  assert.equal(missingItems(list, {...base, away: true}).length, 2 + keys({...base, away: true}).length - keys(base).length);
  const p = packProgress(list);
  assert.equal(p.done, 1);
  assert.equal(p.n, list.length);
  assert.equal(Object.values(p.by).reduce((a, b) => a + b.n, 0), list.length);
});

test('Papeles: la lista se crea la primera vez y se marca, se añade y se quita', async () => {
  fresh();
  assert.equal(S.packing, null);
  const out = String(papeles.view());
  assert.match(out, /Equipaje/);
  assert.ok(S.packing.length > 20);
  const x = S.packing[0];
  await handler('change', 'packCheck')({dataset: {id: x.id}, checked: true});
  assert.equal(x.done, true);
  await handler('submit', 'packAdd')({dataset: {g: 'ropa'}, elements: {name: {value: '  Bañador '}}});
  assert.equal(S.packing.at(-1).name, 'Bañador');
  assert.equal(S.packing.at(-1).g, 'ropa');
  const n = S.packing.length;
  let asked = ''; globalThis.confirm = m => { asked = m; return false; }; // como en toda la app, pregunta antes de borrar
  await handler('click', 'packDel')({dataset: {id: x.id}});
  assert.equal(S.packing.length, n, 'si no se confirma, no se quita');
  assert.ok(asked.startsWith(`¿Borrar «${x.name}»?`), asked);
  globalThis.confirm = () => true;
  await handler('click', 'packDel')({dataset: {id: x.id}});
  assert.equal(S.packing.length, n - 1);
  assert.match(String(papeles.view()), /Añadir 1 sugerencia que falta/);
});

test('equipo obligatorio por país: lo de la ruta, lo de más de 3,5 t solo con un vehículo pesado y la fuente (D-16)', () => {
  fresh();
  const E = DB.equipment;
  assert.ok(E.FR && E.ES && E.SI, 'la base trae el equipo de los países de Your Europe');
  for (const [c, e] of Object.entries(E)) assert.ok(e.url.startsWith('https://europa.eu/youreurope/') && e.checked && e.items.length, c);
  const truck = {type: 'camion', mma: 10000}, car = {type: 'coche', mma: 1500};
  assert.deepEqual(requiredGear(truck, ['ES', 'MA'], E).extinguisher, ['ES'], 'extintor en España para más de 3,5 t');
  assert.equal(requiredGear(car, ['ES'], E).extinguisher, undefined);
  assert.deepEqual(requiredGear({type: 'bici'}, ['FR'], E), {}, 'en bici, nada');
  assert.deepEqual(requiredGear({type: 'moto'}, ['FR', 'SI'], E), {vest: ['FR', 'SI'], helmet: ['FR']}, 'en moto, el chaleco y, en Francia, los guantes (lo demás es de coche)');
  assert.equal(requiredGear(car, ['FR'], E).helmet, undefined, 'los guantes de Francia son solo para motos');
  assert.deepEqual(requiredGear(car, ['SI', 'HR'], E).bulbs, ['SI', 'HR']);
  // las bombillas solo se proponen si algún país de la ruta las pide
  assert.ok(!packTemplate({car: true, engine: true, required: {}}).some(x => x.k === 'bulbs'));
  assert.ok(packTemplate({car: true, engine: true, required: {bulbs: ['SI']}}).some(x => x.k === 'bulbs'));
  // en Papeles: «obligatorio en …», invierno y la fuente; los que no tienen fuente oficial, dicho
  scenario([['ALG', 'LJU'], ['LJU', 'TNM', 'ferry']], {SI: 3, MA: 5});
  const out = String(papeles.view());
  assert.match(out, /obligatorio en [A-Z, ]*SI/);
  assert.match(out, /❄️ <b>Eslovenia<\/b>: neumáticos de invierno o cadenas del 15 nov\.? al 15 mar/);
  assert.match(out, /href="https:\/\/europa\.eu\/youreurope\/[^"]+slovenia/);
  assert.match(out, /Sin fuente oficial del equipo obligatorio en [^<]*Marruecos/);
});
