// Ayuda: todo en una pantalla (n.º 6 de «más intuitiva», Manu 2026-12-20). Primeros pasos y tutoriales (lo que era la
// Guía), y la ayuda de cada pantalla y de cada bloque («?») juntas, con índice, buscador, glosario e impresión (o PDF).
// Se genera de HELP (help.js), ITEMS (helpitems.js) y guide.* de locales/: no hay texto duplicado.
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {HELP, helpTarget, screenHelp} from '../help.js';
import {ITEMS, hq, itemBody} from '../helpitems.js';
import {SECTIONS, HEADER, screensOf, screenOn, tabLabel, secLabel} from '../nav.js';
import {S, save} from '../model.js';
import {TUTORIALS, startTour} from '../tour.js';
import {on} from '../events.js';
import {feedbackLine, feedbackBtn} from '../feedback.js';
import {hiddenMark, blockMark, tourMark} from '../menu.js';
import {openForPrint} from '../fold.js';
import {loadVideos, videoBtn, addVideoBtns} from '../videos.js';
import {exampleBtn} from '../ejemploui.js';

/** Clases del botón del viaje de ejemplo: destacado, como los tutoriales. */
const PRI = 'sm pri'; // i18n: no (clases)

const go = (tab, text = t('guide.goTo', {tab: tabLabel(tab)})) => html`<a class="btn sm" href="#${tab}">${text} →</a>`;
/** Botón de un tutorial; si pasa por pantallas que quitaste del menú, lo dice (las abre igual). */
const tut = name => html`<button class="sm pri" data-act="tour" data-t="${name}">${t('guide.tour', {name: TUTORIALS[name].title})}${tourMark(TUTORIALS[name].steps)}</button>${videoBtn(name)}`;

/** Primeros pasos: número (textos guide.<n>.t y guide.<n>.body en locales/, con **negritas** y listas), pantallas a las que
 *  llevan sus botones («Ir a …» o [pantalla, clave del texto]) y tutoriales relacionados. */
const CHAPTERS = [
  {n: '1', links: [['ajustes', 'guide.1.link']]},
  {n: '1b', links: ['enruta'], tours: ['ajustes']},
  {n: '2', links: ['vehiculo'], tours: ['inicio', 'mantenimiento']},
  {n: '3', links: ['ruta', 'mapa'], tours: ['mapa', 'ruta']},
  {n: '4', links: ['combustible'], tours: ['combustible']},
  {n: '5', links: ['presupuesto'], tours: ['presupuesto']},
  {n: '6', links: ['calendario', 'escenarios'], tours: ['calendario']},
  {n: '7', links: ['paises'], tours: ['paises']},
  {n: '8', links: ['datos', 'ajustes', 'mapa'], tours: ['datos', 'sitios']},
  {n: '9', links: ['fronteras', 'gastos', 'hoy'], tours: ['hoy', 'gastos', 'papeles']},
  {n: '9b', links: ['mapa', 'enruta'], tours: ['navegar', 'enruta']},
  {n: '10', links: ['gastos'], tours: ['diario']}
];

/** Glosario: siglas y términos, con su explicación en locales/ (gloss.<id>.k y .v). */
const GLOSS = ['pwa', 'gpx', 'osrm', 'osm', 'maec', 'esfera', 'cv', 'tvip', 'cpd', 'mma', 'cap', 'sync', 'perfil', 'estados', 'fuentes'];
/** Glosario en el idioma de la app: [[término, explicación]]. */
export const glossary = () => GLOSS.map(id => [t(`gloss.${id}.k`), t(`gloss.${id}.v`)]);

/** Primeros pasos (desplegados hasta que se ven una vez) y tutoriales, arriba de la ayuda por pantallas. */
const start = () => html`<details class="card" id="ay-empezar"${S.settings.guideSeen ? '' : ' open'}>
    <summary>${t('ay.start')} ${hq('ayuda.capitulos')}</summary>
    ${CHAPTERS.map(c => html`<details class="ay-ch"><summary>${t(`guide.${c.n}.t`)}</summary>${tmd(`guide.${c.n}.body`)}
      <div class="row">${c.links.map(l => Array.isArray(l) ? go(l[0], t(l[1])) : go(l))}${(c.tours || []).map(tut)}</div></details>`)}</details>
  <div class="card" id="ay-tutoriales"><h3>${t('guide.tours')} ${hq('ayuda.tutoriales')}</h3><div class="row">${exampleBtn(PRI)}${Object.keys(TUTORIALS).map(tut)}</div></div>`;

/** Pantallas en el orden del menú (secciones de abajo y luego la cabecera), con el nombre de su sección en el idioma actual. */
const order = () => [...SECTIONS.flatMap(s => screensOf(s).filter(screenOn).map(x => [x, secLabel(s)])), ...screensOf(HEADER).map(x => [x, t('ay.header')])];

const items = screen => (ITEMS[screen] || []).map(x => html`<div class="ay-item" id="ay-${screen}-${x.key}">
  <h3>${x.t}<span class="small muted">${blockMark(`${screen}.${x.key}`)}</span></h3>${itemBody(x)}</div>`);

/** De qué va la sugerencia «Pedir que se explique» (la leen los administradores). */
const ASK_ABOUT = 'Ayuda completa: falta explicar algo'; // i18n: no (para los administradores)

/** «↑ Índice» al final de cada apartado: subir por partes, sin ir al principio del todo (las flechas ↑ ↓ son de scrollnav.js). */
const upIndex = () => html`<a class="ay-up small" href="#ayuda" data-act="ayGo" data-to="ay-indice">${t('ay.up')}</a>`;

/** Pinta la Ayuda: primeros pasos, tutoriales, la de cada pantalla y la de cada «?», con índice, buscador, glosario e impresión. */
export function view() {
  const ORDER = order();
  return html`<h1>${t('ay.title')}</h1>
  <p>${th('ay.intro', {q: html`<b>?</b>`})}</p>
  <div class="card row ay-tools">
    <div class="wide-field"><label for="ay_q">${t('ay.search')}</label><input id="ay_q" type="search" placeholder="${t('ay.searchEg')}"></div>
    <button data-act="ayPrint">${t('ay.print')}</button>${hq('ayuda.buscar')}
  </div>
  <p id="ay_none" class="muted" hidden>${t('ay.none')} ${feedbackBtn(t('ay.ask'), 'idea', ASK_ABOUT)}</p>
  ${start()}
  <h2 class="ay-all">${t('ay.all')}</h2>
  <nav class="card ay-index" id="ay-indice" aria-label="${t('ay.index')}"><b>${t('ay.index')}</b>
    <p class="small"><a href="#ayuda" data-act="ayGo" data-to="ay-app">${t('ay.app')}</a>${ORDER.map(([x, s], i) => html`${i && ORDER[i - 1][1] === s ? ' · ' : html`<br><b>${s}:</b> `}<a href="#ayuda" data-act="ayGo" data-to="ay-${x}">${tabLabel(x)}</a>`)}<br><a href="#ayuda" data-act="ayGo" data-to="ay-glosario">${t('ay.glossary')}</a></p></nav>
  <section class="ay-screen" id="ay-app"><h2>${t('ay.app')}</h2>${items('app')}${upIndex()}</section>
  ${ORDER.map(([x, s]) => html`<section class="ay-screen" id="ay-${x}"><h2>${tabLabel(x)} <span class="small muted">· ${s}${hiddenMark(x)}</span></h2>
    ${screenHelp(HELP[x])}${items(x)}<p class="small"><a href="#${x}">${t('ay.goTo', {tab: tabLabel(x)})}</a> ${upIndex()}</p></section>`)}
  <section class="ay-screen" id="ay-glosario"><h2>${t('ay.glossary')} ${hq('ayuda.glosario')}</h2>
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
  // primeros pasos: quedan (y se abren) los capítulos que lo contienen; los tutoriales y los títulos, solo sin buscar
  const chs = [...main.querySelectorAll('.ay-ch')];
  chs.forEach(c => { c.hidden = !!k && !has(c); if (k && !c.hidden) c.open = true; });
  const first = document.getElementById('ay-empezar');
  first.hidden = !!k && chs.every(c => c.hidden);
  if (k && !first.hidden) first.open = true;
  any ||= !!k && !first.hidden;
  for (const el of main.querySelectorAll('.ay-index, .ay-up, #ay-tutoriales, .ay-all')) el.hidden = !!k; // i18n: no (selectores) // al buscar no hay índice al que subir
  document.getElementById('ay_none').hidden = any;
}

const goTo = id => { const el = document.getElementById(id); if (el) { el.scrollIntoView(); el.classList.add('ay-hit'); setTimeout(() => el.classList.remove('ay-hit'), 1600); } };

/** Activa el buscador, apunta que ya se vieron los primeros pasos, si se llegó desde un «?» salta a ese apartado y pide la lista de vídeos. */
export function after() {
  if (!S.settings.guideSeen) { S.settings.guideSeen = true; save(); }
  document.getElementById('ay_q')?.addEventListener('input', e => filter(e.target.value));
  if (helpTarget.id) { const id = helpTarget.id; helpTarget.id = null; requestAnimationFrame(() => goTo(id)); }
  loadVideos(() => { const main = document.getElementById('main'); if (main && location.hash === '#ayuda') addVideoBtns(main); }); // con conexión: 🎬 junto a cada tutorial con vídeo
}

on('click', 'ayGo', (el, e) => { e.preventDefault(); goTo(el.dataset.to); });
on('click', 'ayPrint', () => { openForPrint(); print(); });
on('click', 'tour', el => startTour(el.dataset.t));
