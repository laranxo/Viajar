// Ayuda de cada pantalla (qué es, cómo se usa y trucos), en la ventana del «?» de la cabecera, y ventana del «?» de cada bloque.
import {html, th, md} from './html.js';
import {t, seq} from './i18n.js';
import {item, itemContent} from './helpitems.js';
import {showPanel} from './panel.js';
import {feedbackLine} from './feedback.js';

/** Ayuda de una pantalla con sus textos en locales/ (help.<pestaña>.what, .step.N y .tip.N, leídos al pintarse):
 *  para qué sirve, pasos y trucos; tour = tutorial relacionado (ver tour.js). */
const screen = (tab, tour = null) => ({
  tour,
  get what() { return t(`help.${tab}.what`); },
  get steps() { return seq(`help.${tab}.step`); },
  get tips() { return seq(`help.${tab}.tip`); }
});

/** Por pestaña, su ayuda (null en la Guía y la Ayuda completa, que ya lo son). */
export const HELP = {
  panel: screen('panel', 'inicio'),
  mapa: screen('mapa', 'mapa'),
  ruta: screen('ruta', 'ruta'),
  combustible: screen('combustible', 'combustible'),
  presupuesto: screen('presupuesto', 'presupuesto'),
  calendario: screen('calendario'),
  fronteras: screen('fronteras'),
  escenarios: screen('escenarios'),
  gastos: screen('gastos', 'gastos'),
  paises: screen('paises', 'paises'),
  vehiculo: screen('vehiculo', 'inicio'),
  enruta: screen('enruta', 'enruta'),
  hoy: screen('hoy'),
  diario: screen('diario', 'diario'),
  papeles: screen('papeles'),
  mantenimiento: screen('mantenimiento'),
  datos: screen('datos', 'datos'),
  ajustes: screen('ajustes', 'datos'),
  foro: screen('foro'),
  cuaderno: screen('cuaderno'),
  libro: screen('libro'),
  guia: null,
  ayuda: null
};

/** Para qué sirve una pantalla, sus pasos y sus trucos (ventana del «?» de la cabecera y Ayuda completa). */
export const screenHelp = h => h ? html`${md(h.what)}<ol>${h.steps.map(x => html`<li>${x}</li>`)}</ol>
  ${h.tips.length ? html`<p class="small"><b>${t('help.tips')}</b></p><ul class="small">${h.tips.map(x => html`<li>${x}</li>`)}</ul>` : ''}` : '';

/** Contenido de la ayuda de una pestaña (se muestra en el panel del botón «?» de la cabecera). */
export function helpContent(tab) {
  const h = HELP[tab];
  return html`<h2>${t('help.title')}</h2>
    ${h ? screenHelp(h) : html`<p>${t('help.guide')}</p>`}
    <p class="small muted">${th('help.blocks', {q: html`<b>?</b>`})}</p>
    <div class="row">${h?.tour ? html`<button class="sm pri" data-help="tour" data-t="${h.tour}">${t('help.tour')}</button>` : ''}
      <a class="btn sm" href="#ayuda" data-help="close" data-goto="ay-${tab}">${t('help.full')}</a>
      <a class="btn sm" href="#guia" data-help="close">${t('help.guideLink')}</a><button class="sm" data-help="close">${t('u.close')}</button></div>
    ${feedbackLine()}`;
}

/** Punto de la Ayuda completa al que ir al abrirla (id de su ancla), o null. */
export const helpTarget = {id: null};

/** Ventana de ayuda: los enlaces a la Ayuda completa la abren en el punto de este bloque o pantalla. */
function showHelp(content, onTour) {
  showPanel(content, onTour);
  document.getElementById('helpPanel').addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (!b) return;
    if (location.hash === '#ayuda') { e.preventDefault(); document.getElementById(b.dataset.goto)?.scrollIntoView(); }
    else helpTarget.id = b.dataset.goto;
  }, true);
}

/** Abre la ayuda de la pantalla actual. */
export const openHelp = (tab, onTour) => showHelp(String(helpContent(tab)), onTour);

/** Abre la ayuda de un bloque (botón «?» con data-hq). */
export function openItem(id) {
  const x = item(id);
  if (x) showHelp(String(itemContent(x)));
}
