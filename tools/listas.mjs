// Pasa a listas los textos largos de locales/ (pedido por Manu 2026-12-18): cada frase de un texto largo va en su
// línea con «- » delante, que html.md() pinta como viñetas. En «qué es» (…what), notas y párrafos de la Guía, la primera
// frase queda como entrada y el resto en viñetas; en «cómo se usa» (…use) todo son viñetas.
//   node tools/listas.mjs ver [clave]   → enseña cómo quedarían (sin tocar nada)
//   node tools/listas.mjs aplicar       → lo escribe en los 5 idiomas
// Vale volver a pasarlo: lo que ya está en lista no se toca. tests/help.test.js comprueba que no queda ningún texto largo
// de la ayuda sin lista (LONG y KEYS, abajo, son los mismos que usa la prueba).
import {readFileSync, writeFileSync} from 'node:fs';

export const LANGS = ['es', 'en', 'fr', 'de', 'it'];
/** Caracteres a partir de los que un texto de varias frases pasa a lista. */
export const LONG = 220;
/** Textos que se pintan con html.md()/tmd() y por eso pueden llevar lista: ayuda de bloques y pantallas, Guía y notas largas. */
export const KEYS = k => /^hq\.\w+\.\w+\.(what|use)$|^help\.\w+\.what$|^guide\.\w+\.body$/.test(k) || NOTES.includes(k);
/** Notas y avisos largos fuera de la ayuda (cada una se pinta con tmd() en su pantalla). */
export const NOTES = ['app.notice', 'map.gpx.note', 'dat.update.note', 'sync.note', 'prof.note', 'map.own.note', 'set.privacyNet',
  'exp.import.note', 'fuel.saving.note', 'map.zones.osmand', 'set.autoUpdateWhat', 'set.andNote', 'fuel.sim.note',
  'map.sites.note', 'fuel.where.note', 'set.privacyData', 'foro.intro', 'set.iosWarn', 'j.share.note'];

// Palabras con punto que no cierran frase (abreviaturas en los 5 idiomas). Una sola letra con punto tampoco («z. B.», «p. ej.»).
const ABBR = new Set(['ej', 'pág', 'págs', 'p', 'ee', 'uu', 'e.g', 'i.e', 'vs', 'approx', 'ca', 'bzw', 'nr', 'st', 'dr', 'sr', 'sra',
  'ex', 'es', 'n', 'no', 'art', 'u.s', 'mr', 'mrs', 'av', 'avda', 'ss', 'sig', 'cfr', 'ecc', 'pagg', 'pag', 'usw', 'evtl', 'inkl', 'ggf',
  'z', 'b', 'd.h', 'u.a', 'min', 'max', 'tel', 'mt', 'etc', 'vol', 'fig', 'cap', 'p.ej', 'resp', 'env']);

/** Parte un texto en frases: tras . ! ? (o …) y un espacio, si lo siguiente no va en minúscula, fuera de paréntesis y comillas. */
export function sentences(text, lang) {
  const open = lang === 'de' ? '(«„‹' : '(«“‹', close = lang === 'de' ? ')»“›' : ')»”›';
  const out = []; let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (open.includes(c)) depth++;
    else if (close.includes(c)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && '.!?…'.includes(c) && /\s/.test(text[i + 1] || '')) {
      const rest = text.slice(i + 1), m = /^\s+(\S)/.exec(rest);
      if (!m || /\p{Ll}/u.test(m[1])) continue;
      const word = /([\p{L}.]+)$/u.exec(text.slice(start, i))?.[1]?.toLowerCase() || '';
      if (c === '.' && (word.length === 1 || ABBR.has(word) || /\.\p{L}$/u.test(word))) continue;
      out.push(text.slice(start, i + 1).trim()); start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

const isList = b => /^(-|\d+\.)\s/m.test(b);

/** El texto pasado a lista (o igual, si es corto, de menos de 3 frases o ya tiene lista). */
export function toList(key, text, lang) {
  if (typeof text !== 'string') return text;
  const allBullets = key.endsWith('.use');
  return text.split(/\n\s*\n/).map(b => {
    if (isList(b) || b.length < (key.startsWith('guide.') ? 160 : LONG)) return b;
    const s = sentences(b, lang);
    if (s.length < 3) return b;
    return allBullets ? s.map(x => '- ' + x).join('\n') : s[0] + '\n' + s.slice(1).map(x => '- ' + x).join('\n');
  }).join('\n\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, only] = process.argv.slice(2);
  for (const lang of LANGS) {
    const file = new URL(`../locales/${lang}.json`, import.meta.url), d = JSON.parse(readFileSync(file, 'utf8'));
    let raw = readFileSync(file, 'utf8');
    let n = 0;
    for (const [k, v] of Object.entries(d)) {
      if (!KEYS(k) || (only && k !== only)) continue;
      const nv = toList(k, v, lang);
      if (nv === v) continue;
      n++;
      if (cmd === 'ver') console.log(`[${lang}] ${k}\n${nv}\n`);
      // se cambia solo esa línea, para no reescribir el formato del resto del archivo
      const old = `${JSON.stringify(k)}: ${JSON.stringify(v)}`;
      if (!raw.includes(old)) throw new Error(`No encuentro ${k} en ${lang}.json`);
      raw = raw.replace(old, () => `${JSON.stringify(k)}: ${JSON.stringify(nv)}`);
    }
    if (cmd === 'aplicar') writeFileSync(file, raw);
    console.error(lang, n, 'textos');
  }
}
