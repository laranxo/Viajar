// Reglas de los botones (docs/DISENO.md › Botones, Manu 2026-12-21), las que se pueden mirar sin abrir la app:
// - regla 3: un botón solo con icono únicamente lleva ✕ ✎ ⋯ ? ⛶ (y las flechas de mover o pasar, 🧮 y ⇄ dentro de un
//   campo y − + ⏸ del parcial y el crono de Navegar), siempre con aria-label o title;
// - regla 4: un icono por verbo, en los botones del código y en lo que la ayuda cita entre «».
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const url = f => new URL('../' + f, import.meta.url);
const read = f => readFileSync(url(f), 'utf8');
const list = dir => readdirSync(url(dir)).filter(f => f.endsWith('.js')).map(f => dir + f);
const FILES = [...list('js/'), ...list('js/views/')];
const ES = JSON.parse(read('locales/es.json'));

/**
 * Iconos que pueden ir solos en un botón: los cinco de la regla 3 y, como excepción, mover (↑ ↓), pasar (◀ ▶), los de
 * un campo (🧮 ⇄) y los del parcial y el crono de Navegar (− + ⏸), que se tocan conduciendo.
 */
const ICON_ONLY = new Set(['✕', '✎', '⋯', '?', '⛶', '↑', '↓', '◀', '▶', '🧮', '⇄', '−', '+', '⏸']);
/** Regla 4: qué icono lleva cada verbo (primera palabra del texto, en español). Descargar: 💾 si es un archivo, ↻ si son datos. */
const VERB = {añadir: ['＋'], apuntar: ['＋'], crear: ['＋'], editar: ['✎'], corregir: ['✎'], cambiar: ['✎'], renombrar: ['✎'], borrar: ['✕'],
  quitar: ['✕'], eliminar: ['✕'], guardar: ['💾'], exportar: ['💾'], descargar: ['💾', '↻'], abrir: ['📂'], importar: ['📂'], recibir: ['📂'],
  restaurar: ['📂'], enviar: ['📤'], compartir: ['📤'], mandar: ['📤'], imprimir: ['🖨️'], actualizar: ['↻']};
/** Iconos de una cosa (no de un verbo), que pueden ir con cualquiera: ubicación, foto, repostaje, portapapeles y favorito. */
const THING = new Set(['📍', '📷', '⛽', '📋', '☆', '★']);

/** Cada botón del código ({file, open, body}): button, y label, a o summary con clase btn; body es lo de dentro, sin etiquetas. */
function buttons() {
  const out = [];
  for (const file of FILES) {
    const s = read(file);
    for (const m of s.matchAll(/<(button|label|a|summary)\b/g)) {
      const end = tagEnd(s, m.index), tag = m[1], open = s.slice(m.index, end + 1);
      if (tag !== 'button' && !/class="[^"]*\bbtn\b/.test(open)) continue;
      const close = s.indexOf(`</${tag}>`, end); if (close < 0) continue;
      const body = s.slice(end + 1, close);
      if (!body.includes('<')) out.push({file, open, body: body.trim()});
    }
  }
  return out;
}
/** Dónde acaba la etiqueta que empieza en i (el primer «>» fuera de ${…}). */
function tagEnd(s, i) {
  for (let depth = 0; i < s.length; i++) {
    if (s[i] === '$' && s[i + 1] === '{') { depth++; i++; } else if (s[i] === '}' && depth) depth--; else if (s[i] === '>' && !depth) return i;
  }
  return i;
}
const BUTTONS = buttons();
/** Texto visible de un botón para mirarlo: las llamadas t('clave') se cambian por su texto en español. */
const visible = body => body.replace(/\$\{t\('([\w.]+)'(?:, \{[^}]*\})?\)\}/g, (_, k) => ES[k] ?? k);
/** Fallo de la regla 4 en un texto «icono verbo…» o «icono verbo y verbo…» (vale el icono de cualquiera de los dos), o ''. */
function iconFault(text) {
  const m = text.match(/^(\S+)\s+(\p{L}+)(?:\s+y\s+(\p{L}+))?/u);
  if (!m || !/^(\p{Extended_Pictographic}|[＋✎✕↻])\uFE0F?$/u.test(m[1]) || THING.has(m[1])) return '';
  const want = [m[2], m[3]].flatMap(v => VERB[v?.toLowerCase()] || []);
  return want.length && !want.includes(m[1]) ? `${m[1]} ${m[2]} (va con ${want.join(' o ')})` : '';
}

test('regla 3: solo con icono, únicamente ✕ ✎ ⋯ ? ⛶ (y mover, pasar o dentro de un campo), con su nombre para el lector', () => {
  const bad = [];
  for (const b of BUTTONS) {
    // un cuerpo que es solo ${…} sin t(): se miran los textos fijos que puede poner ('★' : '☆'); si no, el cuerpo tal cual
    const lits = b.body.startsWith('${') && !b.body.includes('t(') ? [...b.body.matchAll(/'([^']*)'/g)].map(m => m[1]) : [b.body];
    for (const x of lits.map(x => x.trim()).filter(x => x && !/[\p{L}\d$]/u.test(x))) {
      if (!ICON_ONLY.has(x)) bad.push(`${b.file}: «${x}» solo`);
      else if (b.body === x && !/aria-label=|title=/.test(b.open)) bad.push(`${b.file}: «${x}» sin aria-label ni title`);
    }
  }
  assert.deepEqual(bad, []);
});

test('regla 4: un icono por verbo en los botones', () => {
  const bad = BUTTONS.map(b => ({b, f: iconFault(visible(b.body))})).filter(x => x.f).map(({b, f}) => `${b.file}: ${f}`);
  assert.deepEqual(bad, []);
});

test('regla 4: un icono por verbo en los textos (botones citados en la ayuda y textos que empiezan por icono)', () => {
  const bad = [];
  for (const [k, v] of Object.entries(ES).filter(([, v]) => typeof v === 'string')) {
    for (const m of v.matchAll(/«([^»]+)»/g)) for (const part of m[1].split(' › ')) { const f = iconFault(part); if (f) bad.push(`${k}: ${f}`); }
    const f = iconFault(v); if (f && !v.includes('\n')) bad.push(`${k}: ${f}`);
  }
  assert.deepEqual(bad, []);
});
