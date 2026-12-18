// Unidades imperiales de EE. UU. (Ajustes › Apariencia › Unidades): millas, galones, libras, pies, °F, mph y mpg.
// La app calcula y guarda todo en el sistema métrico; esto solo cambia lo que se ve. En vez de tocar cada texto, el
// HTML que se pinta pasa por localizeHtml(), que busca «número + unidad» (1.988 km, 3,5 m, 500 l, 7,5 l/100 km,
// 1,45 €/l…) en el texto, fuera de las etiquetas, y lo convierte. Los campos para escribir siguen en métrico: su
// etiqueta dice «km», «l» o «kg» sin número, así que no se convierte. Sin DOM: se prueba con node --test.
import {locale} from './i18n.js';

/** ¿Unidades imperiales? (st: S.settings). */
export const imperial = st => st?.units === 'imperial';

const MI = 0.621371, FT = 3.28084, GAL = 0.264172, LB = 2.20462, IN = 0.0393701, AC = 2.47105;
/** Unidad métrica → [unidad imperial, conversión, decimales (función del valor convertido)]. La primera que encaje gana. */
const dec = v => Math.abs(v) < 10 ? 1 : 0;
export const UNITS = [ // i18n: no (símbolos de unidades)
  ['l/100 km', 'mpg', v => v ? 235.215 / v : 0, () => 1], // i18n: no
  ['km/h', 'mph', v => v * MI, () => 0], // i18n: no
  ['km', 'mi', v => v * MI, dec], // i18n: no
  ['mm', 'in', v => v * IN, () => 1], // i18n: no
  ['cm', 'in', v => v * IN * 10, dec], // i18n: no
  ['m', 'ft', v => v * FT, v => Math.abs(v) < 100 ? 1 : 0], // i18n: no (medidas del vehículo: con decimal, por los gálibos)
  ['°C', '°F', v => v * 9 / 5 + 32, () => 0], // i18n: no
  ['kg', 'lb', v => v * LB, () => 0], // i18n: no
  ['t', 'lb', v => v * 1000 * LB, () => 0], // i18n: no
  ['ha', 'ac', v => v * AC, () => 0], // i18n: no
  ['l', 'gal', v => v * GAL, dec] // i18n: no
];

let cache = null;
/** Separadores del idioma de la app (los mismos que usa fmt) y las expresiones que dependen de ellos. */
function seps() {
  const loc = locale();
  if (cache?.loc === loc) return cache;
  const parts = new Intl.NumberFormat(loc).formatToParts(12345.6), D = parts.find(p => p.type === 'decimal').value;
  const G = parts.find(p => p.type === 'group')?.value || ',';
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const g = `[${esc(G)}\\u00a0\\u202f]`, num = `-?\\d{1,3}(?:${g}\\d{3})+(?:${esc(D)}\\d+)?|-?\\d+(?:${esc(D)}\\d+)?`;
  const unit = UNITS.map(u => esc(u[0]).replace(/ /g, '[ \\u00a0]')).join('|'); // i18n: no (expresión regular)
  // número, otro opcional tras un guion (rangos «20–40 km»), espacio opcional y unidad que no siga con letra o cifra
  const re = new RegExp(`(?<![\\p{L}\\d.,/-])(${num})(?:(\\s?[–→-]\\s?)(${num}))?[ \\u00a0\\u202f]?(${unit})(?![\\p{L}\\d²³’'])`, 'gu'); // i18n: no (expresión regular)
  // medidas «7,5×2,5×3,5 m»: todas las cifras llevan la unidad del final
  const dims = new RegExp(`(?<![\\p{L}\\d.,])((?:(?:${num})\\s?×\\s?)+(?:${num}))[ \\u00a0]?(m|cm)(?![\\p{L}\\d²³/’'])`, 'gu'); // i18n: no (expresión regular)
  // precio por litro: «1,45 €/l», «0,95 USD/l»
  const perL = new RegExp(`(?<![\\p{L}\\d.,])(${num})([ \\u00a0\\u202f]?)([^\\s\\d/<>]{1,4})/l(?![\\p{L}\\d])`, 'gu'); // i18n: no (expresión regular)
  return cache = {loc, D, G, re, perL, dims, num: new RegExp(num, 'g')};
}

/** Número escrito en el idioma de la app → número (sin separador de miles, con punto decimal). */
const parse = (s, {D, G}) => +s.split(G).join('').replace(/[\u00a0\u202f]/g, '').replace(D, '.');
const show = (v, d) => new Intl.NumberFormat(locale(), {maximumFractionDigits: d, minimumFractionDigits: 0}).format(v);

/** Altura o anchura en pies y pulgadas, a la pulgada más cercana: «11 ft 5 in» (con decimales, 3,49 m y 3,5 m salían iguales). */
const feetInches = m => { const n = Math.round(Math.abs(m) * FT * 12), s = m < 0 ? '-' : ''; return `${s}${Math.floor(n / 12)} ft${n % 12 ? ` ${n % 12} in` : ''}`; }; // i18n: no (unidades)
/** Cambia a imperial cada «número + unidad» de un texto sin etiquetas. */
export function toImperial(text) {
  const S = seps();
  const conv = (s, U) => { const v = U[2](parse(s, S)); return show(v, U[3](v)); };
  return String(text)
    .replace(S.dims, (m, list, u) => { const U = UNITS.find(x => x[0] === u); return `${list.replace(S.num, n => conv(n, U)).replace(/\s?×\s?/g, '×')} ${U[1]}`; })
    .replace(S.perL, (m, n, sp, cur) => `${show(parse(n, S) / GAL, 2)}${sp}${cur}/gal`)
    .replace(S.re, (m, a, dash, b, u) => {
      const U = UNITS.find(x => x[0] === u.replace(/\u00a0/g, ' '));
      if (!U) return m;
      // en l/100 km el rango se da la vuelta: más litros son menos millas por galón
      const [x, y] = U[1] === 'mpg' && b ? [b, a] : [a, b];
      if (U[0] === 'm' && !b && Math.abs(parse(a, S)) < 10) return feetInches(parse(a, S)); // gálibos: 3,49 m y 3,5 m se distinguen (B-17)
      return `${conv(x, U)}${b ? dash + conv(y, U) : ''} ${U[1]}`;
    });
}

/** Lo mismo sobre HTML: solo el texto, nunca dentro de una etiqueta (atributos, valores de campos) ni de un <textarea>. */
export function localizeHtml(h, st) {
  if (!imperial(st)) return String(h);
  let skip = false;
  return String(h).split(/(<[^>]*>)/).map(part => {
    if (part[0] === '<') { if (/^<textarea\b/i.test(part)) skip = true; else if (/^<\/textarea/i.test(part)) skip = false; return part; }
    return skip || !part ? part : toImperial(part);
  }).join('');
}

/** Lo mismo sobre lo que ya está en pantalla (ventanas del mapa de Leaflet, que no pasan por localizeHtml). */
export function localizeDom(el, st) {
  if (!el || !imperial(st)) return;
  const w = el.ownerDocument.createTreeWalker(el, 4); // 4: NodeFilter.SHOW_TEXT
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.parentElement?.tagName !== 'TEXTAREA') { const v = toImperial(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
}
