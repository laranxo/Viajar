// Plantillas HTML con escapado automático: html`<b>${texto}</b>` escapa el texto;
// los fragmentos creados con html`` o raw() se insertan tal cual.
import {esc} from './util.js';
import {t} from './i18n.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
/** Marca un texto como HTML seguro para que html lo inserte sin escapar. Solo para HTML que controlas tú. */
export const raw = s => new Safe(String(s));
const part = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
/** Plantilla HTML: escapa cada valor salvo los creados con html o raw(); las listas se unen y null, undefined y false no pintan nada. Devuelve un HTML seguro. */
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

/** Texto largo traducido con un formato mínimo que cualquiera puede escribir en locales/ sin HTML: párrafos separados
 *  por una línea en blanco, listas con «- » o «1. » al principio de cada línea y **negritas**. Valores como en th(). */
export function tmd(key, v = {}) {
  const block = b => {
    const lines = b.split('\n'), list = re => lines.every(l => re.test(l)) && lines.map(l => `<li>${l.replace(re, '')}</li>`).join('');
    const ol = list(/^\d+\.\s+/), ul = !ol && list(/^-\s+/);
    return ol ? `<ol>${ol}</ol>` : ul ? `<ul>${ul}</ul>` : `<p>${b}</p>`;
  };
  return raw(String(th(key, v)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n\s*\n/).map(b => block(b.trim())).join(''));
}
