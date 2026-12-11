// Plantillas HTML con escapado automático: html`<b>${texto}</b>` escapa el texto;
// los fragmentos creados con html`` o raw() se insertan tal cual.
import {esc} from './util.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Safe(String(s));
const part = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return new Safe(out);
}
