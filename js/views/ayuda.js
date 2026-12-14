// Ayuda completa: la ayuda de cada pantalla y la de cada bloque («?») juntas en un solo documento,
// con índice, buscador e impresión (o PDF). Se genera de HELP (help.js) e ITEMS (helpitems.js): no hay texto duplicado.
import {html} from '../html.js';
import {HELP, helpTarget} from '../help.js';
import {ITEMS, hq} from '../helpitems.js';
import {SECTIONS, HEADER, tabLabel, secLabel} from '../nav.js';
import {GLOSSARY} from './guia.js';
import {on} from '../events.js';
import {feedbackLine, feedbackBtn} from '../feedback.js';
import {hiddenMark, blockMark} from '../menu.js';

/** Pantallas en el orden del menú (secciones de abajo y luego la cabecera), con el nombre de su sección en el idioma actual. */
const order = () => [...SECTIONS.flatMap(s => s.tabs.map(t => [t, secLabel(s)])), ...HEADER.tabs.map(t => [t, 'Cabecera'])];

const steps = h => h ? html`<p>${h.what}</p><ol>${h.steps.map(s => html`<li>${s}</li>`)}</ol>
  ${h.tips.length ? html`<p class="small"><b>Trucos:</b></p><ul class="small">${h.tips.map(s => html`<li>${s}</li>`)}</ul>` : ''}` : '';
const items = screen => (ITEMS[screen] || []).map(([k, t, what, use]) => html`<div class="ay-item" id="ay-${screen}-${k}">
  <h3>${t}<span class="small muted">${blockMark(`${screen}.${k}`)}</span></h3><p>${what}</p><p><b>Cómo se usa:</b> ${use}</p></div>`);

/** «↑ Índice» al final de cada apartado: subir por partes, sin ir al principio del todo (las flechas ↑ ↓ son de scrollnav.js). */
const upIndex = html`<a class="ay-up small" href="#ayuda" data-act="ayGo" data-to="ay-indice">↑ Índice</a>`;

export function view() {
  const ORDER = order();
  return html`<h1>Ayuda completa</h1>
  <p>Todo lo que hace la app, pantalla a pantalla: para qué sirve cada una, los pasos y trucos, y qué es y cómo se usa cada bloque (lo mismo que sale en su <b>?</b>). En las pantallas, los bloques con ▸ delante del título salen plegados: tócalo para desplegarlos.</p>
  <div class="card row ay-tools">
    <div class="wide-field"><label for="ay_q">Buscar en la ayuda</label><input id="ay_q" type="search" placeholder="p. ej. Carta Verde, cuentakilómetros, GPX…"></div>
    <button data-act="ayPrint">🖨️ Imprimir o guardar en PDF</button>${hq('ayuda.buscar')}${hq('ayuda.indice')}
  </div>
  <p id="ay_none" class="muted" hidden>Nada coincide con la búsqueda. ${feedbackBtn('💡 Pedir que se explique', 'idea', 'Ayuda completa: falta explicar algo')}</p>
  <nav class="card ay-index" id="ay-indice" aria-label="Índice"><b>Índice</b>
    <p class="small"><a href="#ayuda" data-act="ayGo" data-to="ay-app">Cabecera y menús</a>${ORDER.map(([t, s], i) => html`${i && ORDER[i - 1][1] === s ? ' · ' : html`<br><b>${s}:</b> `}<a href="#ayuda" data-act="ayGo" data-to="ay-${t}">${tabLabel(t)}</a>`)}<br><a href="#ayuda" data-act="ayGo" data-to="ay-glosario">Glosario</a></p></nav>
  <section class="ay-screen" id="ay-app"><h2>Cabecera y menús</h2>${items('app')}${upIndex}</section>
  ${ORDER.map(([t, s]) => html`<section class="ay-screen" id="ay-${t}"><h2>${tabLabel(t)} <span class="small muted">· ${s}${hiddenMark(t)}</span></h2>
    ${steps(HELP[t])}${items(t)}<p class="small"><a href="#${t}">Ir a ${tabLabel(t)} →</a> ${upIndex}</p></section>`)}
  <section class="ay-screen" id="ay-glosario"><h2>Glosario</h2>
  <dl class="small">${GLOSSARY.map(([k, v]) => html`<dt><b>${k}</b></dt><dd>${v}</dd>`)}</dl>${upIndex}</section>
  ${feedbackLine()}`;
}

/** Filtra apartados y pantallas por la búsqueda (sin repintar: no se pierde lo escrito). */
function filter(q) {
  const k = q.trim().toLowerCase(), main = document.getElementById('main');
  const has = el => el.textContent.toLowerCase().includes(k);
  let any = false;
  for (const sec of main.querySelectorAll('.ay-screen')) {
    const parts = [...sec.querySelectorAll('.ay-item')];
    parts.forEach(p => { p.hidden = !!k && !has(p); });
    // la pantalla se ve si coincide su propia ayuda (título, pasos, trucos) o alguno de sus bloques
    const own = !k || [...sec.children].some(c => !c.classList.contains('ay-item') && has(c));
    sec.hidden = !own && parts.every(p => p.hidden);
    any ||= !sec.hidden;
  }
  for (const el of main.querySelectorAll('.ay-index, .ay-up')) el.hidden = !!k; // al buscar no hay índice al que subir
  document.getElementById('ay_none').hidden = any;
}

const goTo = id => { const el = document.getElementById(id); if (el) { el.scrollIntoView(); el.classList.add('ay-hit'); setTimeout(() => el.classList.remove('ay-hit'), 1600); } };

export function after() {
  document.getElementById('ay_q')?.addEventListener('input', e => filter(e.target.value));
  if (helpTarget.id) { const id = helpTarget.id; helpTarget.id = null; requestAnimationFrame(() => goTo(id)); }
}

on('click', 'ayGo', (el, e) => { e.preventDefault(); goTo(el.dataset.to); });
on('click', 'ayPrint', () => print());
