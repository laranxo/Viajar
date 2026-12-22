// Traducciones de los textos de data/db.json (js/dbtext.js): qué falta y cómo añadirlo.
//   node tools/db_textos.mjs                  → cuántos textos faltan o sobran en cada idioma
//   node tools/db_textos.mjs faltan [n]       → los que faltan en algún idioma, numerados (n = cuántos; por defecto 60)
//   node tools/db_textos.mjs añadir x.json    → añade traducciones: {"texto en español" o número de «faltan»: {"en": "…", "fr": "…"}}
// Al añadir, cada data/db.<idioma>.json se reescribe en el orden de la base y sin los textos que ya no están en ella.
// Al traducir: mismas cifras, fechas y nombres propios que en español; números y fechas al uso de cada idioma.
import {readFileSync, writeFileSync} from 'node:fs';
import {dbTexts} from '../js/dbtext.js';
import {LANGS} from '../js/i18n.js';

const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const OTHER = Object.keys(LANGS).filter(l => l !== 'es');
const texts = dbTexts(read('data/db.json'));
const dicts = Object.fromEntries(OTHER.map(l => { try { return [l, read(`data/db.${l}.json`)]; } catch { return [l, {}]; } }));
const missing = () => texts.filter(s => OTHER.some(l => !dicts[l][s]));

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'faltan') {
  missing().slice(0, +arg || 60).forEach(s => console.log(`${texts.indexOf(s)}\t${s}`));
} else if (cmd === 'añadir') {
  for (const [k, v] of Object.entries(read(new URL(arg, `file://${process.cwd()}/`).href))) {
    const es = /^\d+$/.test(k) ? texts[+k] : k;
    if (!texts.includes(es)) { console.error(`No está en la base: ${k}`); process.exitCode = 1; continue; }
    for (const l of OTHER) if (v[l]) dicts[l][es] = v[l];
  }
  for (const l of OTHER) {
    dicts[l] = Object.fromEntries(texts.filter(s => dicts[l][s]).map(s => [s, dicts[l][s]])); // sin los que sobran
    const lines = Object.entries(dicts[l]).map(([s, v]) => `${JSON.stringify(s)}: ${JSON.stringify(v)}`);
    writeFileSync(new URL(`data/db.${l}.json`, root), `{\n${lines.join(',\n')}\n}\n`); // una línea por texto: diffs legibles
  }
  const {splitFiles} = await import('./split_db.mjs'); // y los archivos que baja la app (data/db/)
  for (const [f, txt] of Object.entries(splitFiles(read('data/db.json'), dicts))) writeFileSync(new URL(`data/db/${f}`, root), txt);
}
for (const l of OTHER) {
  const lack = texts.filter(s => !dicts[l][s]).length, extra = Object.keys(dicts[l]).filter(s => !texts.includes(s)).length;
  console.log(`${l}: ${texts.length - lack} de ${texts.length} textos traducidos${lack ? `, faltan ${lack}` : ''}${extra ? `, sobran ${extra}` : ''}`);
}
