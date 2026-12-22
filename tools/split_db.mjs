// Parte la base (data/db.json y sus traducciones data/db.<idioma>.json) en los archivos que descarga la app (pedido
// por Manu el 2026-12-21: que la app baje solo los datos de las regiones que se usen):
//   data/db/core.json          → todo lo común (países, fuentes, lugares, fronteras, ferris, rutas, seguridad…)
//   data/db/<región>.json      → datos, clima y talleres de los países de esa región ({region, data, climate, workshops})
//   data/db/core.<idioma>.json y data/db/<región>.<idioma>.json → las traducciones de los textos de cada parte
// data/db.json sigue siendo la base entera (la leen las pruebas y las herramientas). Lo llaman tools/build_db.py y
// tools/db_textos.mjs al terminar; tests/regions.test.js comprueba que los archivos están al día.
//   node tools/split_db.mjs           → escribe los archivos
//   node tools/split_db.mjs --check   → sale con error si alguno no está al día
import {readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync} from 'node:fs';
import {dbTexts} from '../js/dbtext.js';
import {LANGS} from '../js/i18n.js';
import {splitDb, REGION_COLS} from '../js/regions.js';

const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const OTHER = Object.keys(LANGS).filter(l => l !== 'es');

/** Archivos {nombre: texto} que salen de la base y sus traducciones. */
export function splitFiles(db = read('data/db.json'), dicts = Object.fromEntries(OTHER.map(l => [l, read(`data/db.${l}.json`)]))) {
  const {core, parts} = splitDb(db);
  const out = {}, json = x => JSON.stringify(x) + '\n';
  for (const [r, p] of Object.entries(parts)) out[`${r}.json`] = json(p);
  core.meta.region_kb = Object.fromEntries(Object.keys(parts).sort().map(r => [r, Math.ceil(Buffer.byteLength(out[`${r}.json`]) / 1024)])); // lo que pesa cada una (Ajustes)
  out['core.json'] = json(core);
  const coreTexts = new Set(dbTexts(core));
  const pick = (texts, d) => Object.fromEntries(texts.filter(s => d[s]).map(s => [s, d[s]]));
  for (const l of OTHER) out[`core.${l}.json`] = json(pick([...coreTexts], dicts[l]));
  for (const [r, p] of Object.entries(parts)) {
    const texts = dbTexts(Object.fromEntries(REGION_COLS.map(c => [c, p[c]]))).filter(s => !coreTexts.has(s));
    for (const l of OTHER) out[`${r}.${l}.json`] = json(pick(texts, dicts[l]));
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = new URL('data/db/', root), files = splitFiles();
  let have = [];
  try { have = readdirSync(dir); } catch { /* aún no existe */ }
  if (process.argv.includes('--check')) {
    const bad = Object.entries(files).filter(([f, s]) => { try { return readFileSync(new URL(f, dir), 'utf8') !== s; } catch { return true; } }).map(([f]) => f)
      .concat(have.filter(f => !files[f]));
    if (bad.length) { console.error('Sin actualizar (node tools/split_db.mjs):', bad.join(', ')); process.exit(1); }
  } else {
    mkdirSync(dir, {recursive: true});
    for (const f of have) if (!files[f]) unlinkSync(new URL(f, dir));
    for (const [f, s] of Object.entries(files)) writeFileSync(new URL(f, dir), s);
    console.log(`data/db/: ${Object.keys(files).length} archivos`);
  }
}
