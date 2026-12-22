// La base por regiones (js/regions.js, tools/split_db.mjs): los archivos de data/db/ al día, nada se pierde al partir y
// juntar, y la app baja solo el núcleo y las regiones que hacen falta (pedido por Manu el 2026-12-21).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {db, fresh, scenario} from './helpers.mjs';
import * as M from '../js/model.js';
import {splitDb, mergeDb, partOf, neededRegions, regionMissing, REGION_COLS, HOME_REGION} from '../js/regions.js';
import {splitFiles} from '../tools/split_db.mjs';
import {dbTexts} from '../js/dbtext.js';
import {setLang, dbDict} from '../js/i18n.js';

const root = new URL('../', import.meta.url);
const disk = f => readFileSync(new URL(`data/db/${f}`, root), 'utf8');
const LANGS = ['en', 'fr', 'de', 'it'];
const dict = l => JSON.parse(readFileSync(new URL(`data/db.${l}.json`, root), 'utf8'));

test('data/db/ está al día con data/db.json y sus traducciones (node tools/split_db.mjs)', () => {
  const files = splitFiles();
  for (const [f, s] of Object.entries(files)) assert.equal(disk(f), s, `data/db/${f}`);
  assert.deepEqual(readdirSync(new URL('data/db/', root)).sort(), Object.keys(files).sort(), 'ni archivos de más ni de menos');
});

test('partir y juntar no pierde nada: con todas las regiones sale la misma base', () => {
  const {core, parts} = splitDb(db), all = mergeDb(core, Object.values(parts));
  assert.deepEqual(core.meta.regions, [...new Set(Object.values(db.countries).map(c => c.region))].sort());
  for (const col of REGION_COLS) {
    assert.equal(core[col].length, 0, `${col}: todo es de alguna región`);
    assert.deepEqual(all[col].map(x => x.id).sort(), db[col].map(x => x.id).sort(), col);
  }
  for (const k of Object.keys(db).filter(k => !REGION_COLS.includes(k) && k !== 'meta')) assert.deepEqual(all[k], db[k], k);
  for (const [r, p] of Object.entries(parts)) for (const col of REGION_COLS) assert.ok(p[col].every(x => db.countries[x.country].region === r), `${r}.${col}`);
  // lo que pesa: el núcleo y Europa (lo que baja quien va por Europa) bastante menos que la base entera
  const kb = f => Buffer.byteLength(disk(f)) / 1024, full = Buffer.byteLength(readFileSync(new URL('data/db.json', root))) / 1024;
  assert.ok(kb('core.json') + kb('europa.json') + kb('ue.json') < full / 2, 'Europa sola pesa menos de la mitad');
  assert.ok(JSON.parse(disk('core.json')).meta.region_kb.ue > 100, 'Ajustes enseña lo que pesa cada región');
});

test('las traducciones partidas cubren todos los textos de su parte, y juntas son las de la base entera', () => {
  const {core, parts} = splitDb(db);
  for (const l of LANGS) {
    const full = dict(l), c = JSON.parse(disk(`core.${l}.json`));
    for (const s of dbTexts(core)) assert.ok(c[s], `${l}: núcleo sin «${s}»`);
    const merged = {...c};
    for (const [r, p] of Object.entries(parts)) {
      const d = JSON.parse(disk(`${r}.${l}.json`));
      for (const s of dbTexts(Object.fromEntries(REGION_COLS.map(k => [k, p[k]])))) assert.ok(c[s] || d[s], `${l}/${r}: sin «${s}»`);
      Object.assign(merged, d);
    }
    assert.deepEqual(Object.keys(merged).sort(), Object.keys(full).sort(), l);
  }
});

test('regiones que hacen falta: la de salida, las de las rutas de todos los escenarios y las elegidas', () => {
  const {core} = splitDb(db), byId = new Map(db.places.map(p => [p.id, p.country]));
  const of = sc => sc.legs.flatMap(l => [byId.get(l.a), byId.get(l.b)]);
  const S = {settings: {regions: []}, scenarios: []};
  assert.deepEqual(neededRegions(core, S, of), [HOME_REGION]);
  const ma = db.routes.find(r => r.legs.some(([a]) => byId.get(a) === 'MA')), jp = db.routes.find(r => r.id === 'R_JAPON_COREA');
  S.scenarios = [{legs: ma.legs.map(([a, b]) => ({a, b}))}, {legs: jp.legs.map(([a, b]) => ({a, b}))}];
  const need = neededRegions(core, S, of);
  assert.ok(need.includes('norte_africa') && need.includes('asia') && need.includes(HOME_REGION));
  assert.ok(!need.includes('america'), 'sin rutas por Norteamérica, no la baja');
  S.settings.regions = ['america', 'no_existe'];
  assert.ok(neededRegions(core, S, of).includes('america') && !neededRegions(core, S, of).includes('no_existe'));
  S.settings.regions = 'america'; // guardado raro: no se lee letra a letra
  assert.ok(!neededRegions(core, S, of).includes('a'));
  // una base entera de antes (sin «loaded») lo tiene todo
  assert.equal(regionMissing(db, 'asia'), false);
  assert.equal(regionMissing({meta: {loaded: ['europa']}}, 'asia'), true);
  assert.deepEqual(partOf(db, 'asia').data.map(x => x.id).sort(), db.data.filter(x => db.countries[x.country].region === 'asia').map(x => x.id).sort());
});

/** fetch falso que sirve data/db/ desde el disco y apunta lo que se pide; fallan las regiones de «down». */
function serve(down = []) {
  const asked = [], real = globalThis.fetch;
  globalThis.fetch = async (url, ...a) => {
    const m = String(url).match(/^data\/db\/(.+)$/);
    if (!m) return real(url, ...a);
    asked.push(m[1]);
    if (down.some(r => m[1].startsWith(r + '.'))) throw new TypeError('Load failed');
    return new Response(disk(m[1]), {status: 200, headers: {'content-type': 'application/json'}});
  };
  return {asked, restore: () => { globalThis.fetch = real; }};
}

test('la app baja el núcleo y solo las regiones de sus rutas; una ruta nueva por otro continente baja la suya', async () => {
  const S = fresh();
  scenario([['TNG', 'RAK']]);
  const net = serve();
  try {
    await M.loadDB(true);
    assert.deepEqual(M.DB.meta.loaded, ['europa', 'norte_africa']);
    assert.ok(net.asked.includes('core.json') && !net.asked.some(f => f.startsWith('asia') || f.startsWith('ue.')), net.asked.join());
    assert.ok(M.datum('MA.combustible.gasoleo') && !M.datum('JP.combustible.gasoleo'), 'Japón aún no está');
    assert.ok(M.DB.countries.JP && M.DB.places.some(p => p.country === 'JP'), 'países, lugares y rutas, siempre (núcleo)');
    // ruta por Japón: al guardar, se baja Asia oriental y se junta
    const ma = S.scenarios[0], jp = scenario([['YOK', 'KYO']]);
    S.scenarios = [ma, jp];
    assert.equal(await M.ensureRegions(), true);
    assert.deepEqual(M.DB.meta.loaded, ['asia', 'europa', 'norte_africa']);
    assert.ok(M.datum('JP.combustible.gasoleo') && M.datum('MA.combustible.gasoleo'));
    assert.equal(await M.ensureRegions(), false, 'ya está: no vuelve a pedir nada');
    // dos cambios seguidos (dos casillas en Ajustes): una región no se junta dos veces
    S.settings.regions = ['america']; const n = M.DB.data.length;
    const [x, y] = await Promise.all([M.ensureRegions(), M.ensureRegions(), M.loadDB(false)]);
    assert.ok(x && !y);
    assert.equal(new Set(M.DB.data.map(d => d.id)).size, M.DB.data.length, 'sin datos repetidos');
    assert.ok(M.DB.data.length > n && M.DB.meta.loaded.includes('america'));
    // la región elegida se queda aunque ya no se pida (otro perfil, otra copia): no se borra del móvil
    S.settings.regions = []; await M.loadDB(false);
    assert.ok(M.DB.meta.loaded.includes('america'));
  } finally { net.restore(); }
});

test('regiones elegidas: una lista de verdad (una copia rara no rompe las casillas) y de este móvil', async () => {
  const st = structuredClone(fresh()); st.settings.regions = 'america';
  M.setState(st);
  assert.deepEqual(M.S.settings.regions, []);
});

test('sin red para una región, se usa la que ya estaba guardada en el móvil', async () => {
  fresh(); scenario([['TNG', 'RAK']]);
  let net = serve();
  try { await M.loadDB(true); } finally { net.restore(); }
  net = serve(['norte_africa']);
  try {
    await M.loadDB(true);
    assert.ok(M.DB.meta.loaded.includes('norte_africa') && M.datum('MA.combustible.gasoleo'), 'Marruecos, de la copia guardada');
  } finally { net.restore(); }
});

test('textos de la base en otro idioma: los del núcleo y los de las regiones en uso', async () => {
  fresh(); scenario([['TNG', 'RAK']]);
  const net = serve();
  try {
    await setLang('en');
    await M.loadDB(true);
    const en = dict('en'), ma = db.data.find(x => x.id === 'MA.combustible.gasoleo');
    assert.equal(dbDict()[ma.label], en[ma.label], 'texto de una región en uso, traducido');
    assert.equal(M.datum('MA.combustible.gasoleo').label, en[ma.label]);
  } finally { net.restore(); await setLang('es'); }
});
