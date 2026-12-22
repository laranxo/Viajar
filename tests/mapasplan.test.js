// Qué mapas detallados se rehacen al publicar (tools/mapas_plan.mjs): solo los nuevos o cambiados, para que los que ya
// están en el móvil no pidan «Actualizar» cada vez que se añade un país. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planMaps as plan, mapsIndex, getJson} from '../tools/mapas_plan.mjs';

const cfg = {maxzoom: 13, maxMB: 95, countries: {
  'ES-S': {name: 'España sur', country: 'ES', bbox: [-7, 36, -1, 39]},
  MA: {name: 'Marruecos', bbox: [-13, 27, -1, 36], maxzoom: 12, maxMB: 60}
}};
const files = ['README.md', 'index.json', 'ES-S.pmtiles', 'MA.pmtiles'];
// índice como el de antes (sin «top», «lim» ni «build» por zona)
const pub = {build: '20261201', countries: {
  'ES-S': {name: 'España sur', country: 'ES', file: 'ES-S.pmtiles', bytes: 9e7, maxzoom: 13, bbox: [-7, 36, -1, 39]},
  MA: {name: 'Marruecos', country: 'MA', file: 'MA.pmtiles', bytes: 5e7, maxzoom: 11, bbox: [-13, 27, -1, 36]}
}};
const NOW = new Date('2026-12-22');
const planMaps = (c, p, f, o) => plan(c, p, f, {now: NOW, ...o});
const codes = p => p.make.map(z => z.code);
const plus = (more, base = cfg) => ({...base, countries: {...base.countries, ...more}});

test('al añadir un país solo se recorta el nuevo; los publicados siguen con su archivo, tamaño y fecha', () => {
  const c = plus({AD: {name: 'Andorra', bbox: [1, 42, 2, 43]}}), p = planMaps(c, pub, files);
  assert.deepEqual(p.make, [{code: 'AD', bbox: [1, 42, 2, 43], top: 13, lim: 95e6}]);
  assert.deepEqual(p.drop, []);
  const idx = mapsIndex(c, p.keep, {AD: {bytes: 6e6, maxzoom: 13}}, '20261222', '2026-12-22');
  assert.deepEqual(Object.keys(idx.countries), ['ES-S', 'MA', 'AD']);
  assert.equal(idx.countries['ES-S'].bytes, 9e7, 'mismo tamaño: la app no ofrece «Actualizar»');
  assert.deepEqual([idx.countries['ES-S'].build, idx.countries.AD.build, idx.build], ['20261201', '20261222', '20261201']);
  assert.deepEqual(idx.countries.AD, {name: 'Andorra', country: 'AD', file: 'AD.pmtiles', bytes: 6e6, maxzoom: 13, bbox: [1, 42, 2, 43], build: '20261222', top: 13, lim: 95e6});
  // la vez siguiente no hay nada que hacer
  assert.deepEqual(codes(planMaps(c, idx, [...files, 'AD.pmtiles'])), []);
});

test('se rehace la zona que cambia de recorte, de zoom o de tope, o cuyo archivo falta; cambiar el nombre no la rehace', () => {
  const idx = mapsIndex(cfg, planMaps(cfg, pub, files).keep, {}, '20261222', '2026-12-22');
  const change = z => planMaps(plus({MA: {...cfg.countries.MA, ...z}}), idx, files);
  assert.deepEqual(codes(change({bbox: [-14, 27, -1, 36]})), ['MA']);
  assert.deepEqual(codes(change({maxzoom: 13})), ['MA']);
  assert.deepEqual(codes(change({maxzoom: 10})), ['MA']);
  assert.deepEqual(codes(change({maxMB: 80})), ['MA']);
  assert.deepEqual(codes(planMaps(cfg, idx, files.slice(0, 3))), ['MA'], 'sin su archivo');
  const c = plus({MA: {...cfg.countries.MA, name: 'Marruecos entero'}}), p = planMaps(c, idx, files);
  assert.deepEqual(codes(p), []);
  assert.equal(mapsIndex(c, p.keep, {}, 'x', 'x').countries.MA.name, 'Marruecos entero');
});

test('renovación (todas), zonas elegidas, primera publicación y zonas que se quitan', () => {
  assert.deepEqual(codes(planMaps(cfg, pub, files, {all: true})), ['ES-S', 'MA']);
  assert.deepEqual(codes(planMaps(cfg, pub, files, {zones: ['ES-']})), ['ES-S']);
  assert.deepEqual(codes(planMaps(cfg, null, [])), ['ES-S', 'MA']);
  const near = plus({'ES-SE': {name: 'Sureste', bbox: [-3, 36, 0, 39]}});
  assert.deepEqual(codes(planMaps(near, null, [], {zones: ['ES-S'], measure: true})), ['ES-S'], 'un código entero no arrastra a los que empiezan igual');
  assert.deepEqual(codes(planMaps(cfg, pub, files, {now: new Date('2027-03-20')})), ['ES-S', 'MA'], 'si se perdió la renovación, la recoge la siguiente');
  assert.deepEqual(codes(planMaps(cfg, pub, files, {now: new Date('2027-03-02')})), []);
  const p = planMaps({...cfg, countries: {MA: cfg.countries.MA}}, pub, files);
  assert.deepEqual([codes(p), p.drop], [[], ['ES-S.pmtiles']], 'solo borra mapas, nunca README ni index.json');
});

test('solo medir: las zonas elegidas (o todas), sin borrar ni quedarse con nada', () => {
  assert.deepEqual(planMaps(cfg, null, [], {zones: ['MA'], measure: true}), {make: [{code: 'MA', bbox: [-13, 27, -1, 36], top: 12, lim: 60e6}], keep: {}, generated: undefined, drop: []});
  assert.equal(planMaps(cfg, pub, files, {measure: true}).make.length, 2);
});

test('Hugging Face saturado: se reintenta con el token; si no existe, null; otro fallo para (sin índice se reharía todo)', async () => {
  const real = globalThis.fetch, had = process.env.HF_TOKEN, asked = [];
  process.env.HF_TOKEN = 'x';
  const reply = (...codes) => { asked.length = 0; globalThis.fetch = async (u, o) => { asked.push(o.headers.authorization); const s = codes.shift(); return new Response(s === 200 ? '{"a":1}' : '', {status: s}); }; };
  try {
    reply(429, 503, 200); assert.deepEqual(await getJson('https://x', {wait: 0}), {a: 1}); assert.deepEqual(asked, ['Bearer x', 'Bearer x', 'Bearer x']);
    reply(404); assert.equal(await getJson('https://x', {wait: 0}), null);
    reply(401); await assert.rejects(getJson('https://x', {wait: 0}), /401/);
    reply(429, 429); await assert.rejects(getJson('https://x', {wait: 0, tries: 2}), /429/);
  } finally { globalThis.fetch = real; if (had === undefined) delete process.env.HF_TOKEN; else process.env.HF_TOKEN = had; }
});

test('el workflow Mapas usa el plan y no borra todos los mapas al subir', () => {
  const yml = readFileSync(new URL('../.github/workflows/mapas.yml', import.meta.url), 'utf8');
  assert.match(yml, /mapas_plan\.mjs plan/); assert.match(yml, /mapas_plan\.mjs indice/);
  assert.doesNotMatch(yml, /--delete '\*\.pmtiles'/);
  assert.match(yml, /plan\['drop'\]/);
});
