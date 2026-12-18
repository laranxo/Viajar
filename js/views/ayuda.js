// Ayuda completa: la ayuda de cada pantalla y la de cada bloque («?») juntas en un solo documento,
// con índice, buscador e impresión (o PDF). Se genera de HELP (help.js) e ITEMS (helpitems.js): no hay texto duplicado.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {HELP, helpTarget, screenHelp} from '../help.js';
import {ITEMS, hq, itemBody} from '../helpitems.js';
import {SECTIONS, HEADER, screensOf, screenOn, tabLabel, secLabel} from '../nav.js';
import {glossary} from './guia.js';
import {on} from '../events.js';
import {feedbackLine, feedbackBtn} from '../feedback.js';
import {hiddenMark, blockMark} from '../menu.js';
import {openForPrint} from '../fold.js';

/** Pantallas en el orden del menú (secciones de abajo y luego la cabecera), con el nombre de su sección en el idioma actual. */
const order = () => [...SECTIONS.flatMap(s => screensOf(s).filter(screenOn).map(x => [x, secLabel(s)])), ...HEADER.tabs.map(x => [x, t('ay.header')])];

const items = screen => (ITEMS[screen] || []).map(x => html`<div class="ay-item" id="ay-${screen}-${x.key}">
  <h3>${x.t}<span class="small muted">${blockMark(`${screen}.${x.key}`)}</span></h3>${itemBody(x)}</div>`);

/** De qué va la sugerencia «Pedir que se explique» (la leen los administradores). */
const ASK_ABOUT = 'Ayuda completa: falta explicar algo'; // i18n: no (para los administradores)

/** «↑ Índice» al final de cada apartado: subir por partes, sin ir al principio del todo (las flechas ↑ ↓ son de scrollnav.js). */
const upIndex = () => html`<a class="ay-up small" href="#ayuda" data-act="ayGo" data-to="ay-indice">${t('ay.up')}</a>`;

/** Pinta la Ayuda completa: la de cada pantalla y la de cada «?», con índice, buscador, glosario e impresión. */
export function view() {
  const ORDER = order();
  return html`<h1>${t('ay.title')}</h1>
  <p>${th('ay.intro', {q: html`<b>?</b>`})}</p>
  <div class="card row ay-tools">
    <div class="wide-field"><label for="ay_q">${t('ay.search')}</label><input id="ay_q" type="search" placeholder="${t('ay.searchEg')}"></div>
    <button data-act="ayPrint">${t('ay.print')}</button>${hq('ayuda.buscar')}
  </div>
  <p id="ay_none" class="muted" hidden>${t('ay.none')} ${feedbackBtn(t('ay.ask'), 'idea', ASK_ABOUT)}</p>
  <nav class="card ay-index" id="ay-indice" aria-label="${t('ay.index')}"><b>${t('ay.index')}</b>
    <p class="small"><a href="#ayuda" data-act="ayGo" data-to="ay-app">${t('ay.app')}</a>${ORDER.map(([x, s], i) => html`${i && ORDER[i - 1][1] === s ? ' · ' : html`<br><b>${s}:</b> `}<a href="#ayuda" data-act="ayGo" data-to="ay-${x}">${tabLabel(x)}</a>`)}<br><a href="#ayuda" data-act="ayGo" data-to="ay-glosario">${t('ay.glossary')}</a></p></nav>
  <section class="ay-screen" id="ay-app"><h2>${t('ay.app')}</h2>${items('app')}${upIndex()}</section>
  ${ORDER.map(([x, s]) => html`<section class="ay-screen" id="ay-${x}"><h2>${tabLabel(x)} <span class="small muted">· ${s}${hiddenMark(x)}</span></h2>
    ${screenHelp(HELP[x])}${items(x)}<p class="small"><a href="#${x}">${t('ay.goTo', {tab: tabLabel(x)})}</a> ${upIndex()}</p></section>`)}
  <section class="ay-screen" id="ay-glosario"><h2>${t('ay.glossary')}</h2>
  <dl class="small">${glossary().map(([k, v]) => html`<dt><b>${k}</b></dt><dd>${v}</dd>`)}</dl>${upIndex()}</section>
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
  for (const el of main.querySelectorAll('.ay-index, .ay-up')) el.hidden = !!k; // i18n: no (selectores) // al buscar no hay índice al que subir
  document.getElementById('ay_none').hidden = any;
}

const goTo = id => { const el = document.getElementById(id); if (el) { el.scrollIntoView(); el.classList.add('ay-hit'); setTimeout(() => el.classList.remove('ay-hit'), 1600); } };

/** Activa el buscador y, si se llegó desde un «?», salta a ese apartado. */
export function after() {
  document.getElementById('ay_q')?.addEventListener('input', e => filter(e.target.value));
  if (helpTarget.id) { const id = helpTarget.id; helpTarget.id = null; requestAnimationFrame(() => goTo(id)); }
}

on('click', 'ayGo', (el, e) => { e.preventDefault(); goTo(el.dataset.to); });
on('click', 'ayPrint', () => { openForPrint(); print(); });
