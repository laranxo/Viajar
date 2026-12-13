// Plantillas HTML con escapado automático: html`<b>${texto}</b>` escapa el texto;
// los fragmentos creados con html`` o raw() se insertan tal cual.
import {esc} from './util.js';
import {t} from './i18n.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Safe(String(s));
const part = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return new Safe(out);
}

/** Texto traducido (t de i18n.js) cuyos {valores} pueden llevar HTML (html`` o raw()): el texto se escapa y los valores
 *  se insertan como en html``. Así los textos de locales/ no llevan etiquetas: <b>, enlaces y botones van en los valores. */
export function th(key, v = {}) {
  const vals = Object.values(v), marks = Object.fromEntries(Object.keys(v).map((k, i) => [k, `\u0000${i}\u0000`]));
  return new Safe(esc(t(key, {...v, ...marks})).replace(/\u0000(\d+)\u0000/g, (m, i) => part(vals[i])));
}
