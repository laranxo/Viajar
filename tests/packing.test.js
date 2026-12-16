// Lista de equipaje (js/packing.js y Papeles). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {packContext, packTemplate, missingItems, packProgress, PACK_GROUPS} from '../js/packing.js';
import {S, isEurope} from '../js/model.js';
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
  const bike = keys({...base, engine: false, car: false});
  assert.ok(bike.includes('tubes') && bike.includes('pump') && bike.includes('helmet'));
  assert.ok(!bike.includes('triangles') && !bike.includes('filters') && !bike.includes('compressor'));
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
  await handler('click', 'packDel')({dataset: {id: x.id}});
  assert.equal(S.packing.length, n - 1);
  assert.match(String(papeles.view()), /Añadir 1 sugerencia que falta/);
});
