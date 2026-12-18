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

/** Línea de lista: «- » (viñeta) o «1. » (numerada) al principio. */
const LI = /^(?:(-)|\d+\.)\s+/;
/** HTML ya escapado con el formato mínimo de los textos largos de locales/ → bloques: párrafos separados por una línea en
 *  blanco, líneas con «- » (viñetas) o «1. » (lista numerada) y **negritas**. Una línea normal seguida de viñetas queda
 *  como entrada de la lista («Qué es…:» + puntos). */
function blocks(s) {
  const out = [];
  for (const b of s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n\s*\n/)) {
    let list = null, para = [];
    const endPara = () => { if (para.length) out.push(`<p>${para.join(' ')}</p>`); para = []; };
    const endList = () => { if (list) out.push(`<${list.tag} class="md">${list.items.map(x => `<li>${x}</li>`).join('\n')}</${list.tag}>`); list = null; };
    for (const line of b.trim().split('\n').map(l => l.trim()).filter(Boolean)) {
      const m = LI.exec(line);
      if (!m) { endList(); para.push(line); continue; }
      const tag = m[1] ? 'ul' : 'ol';
      if (list?.tag !== tag) { endPara(); endList(); list = {tag, items: []}; }
      list.items.push(line.slice(m[0].length));
    }
    endPara(); endList();
  }
  return out.join('\n'); // con saltos: textContent separa las frases (foldNotes, buscador)
}

/** ¿Lleva el texto alguna línea de lista? (para no pegarle delante un título en la misma línea). */
export const hasList = s => String(s).split('\n').some(l => LI.test(l.trim()));

/** Texto largo ya traducido (p. ej. los de la ayuda) con el formato mínimo de tmd(): párrafos y viñetas. Se escapa todo. */
export const md = text => raw(blocks(esc(text)));

/** Texto largo traducido con un formato mínimo que cualquiera puede escribir en locales/ sin HTML: párrafos separados
 *  por una línea en blanco, listas con «- » o «1. » al principio de cada línea y **negritas**. Valores como en th().
 *  Los textos largos van en viñetas, una idea por línea (Manu 2026-12-18; tools/listas.mjs los pasa). */
export const tmd = (key, v = {}) => raw(blocks(String(th(key, v))));
