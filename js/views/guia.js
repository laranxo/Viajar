// Guía completa: del primer arranque al viaje y la vuelta, con tutoriales guiados y glosario.
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {tabLabel} from '../nav.js';
import {hq} from '../helpitems.js';
import {S, save} from '../model.js';
import {TUTORIALS, startTour} from '../tour.js';
import {on, commit} from '../events.js';
import {feedbackLine} from '../feedback.js';
import {tourMark} from '../menu.js';

const go = (tab, text = t('guide.goTo', {tab: tabLabel(tab)})) => html`<a class="btn sm" href="#${tab}">${text} →</a>`;
/** Botón de un tutorial; si pasa por pantallas que quitaste del menú, lo dice (las abre igual). */
const tut = name => html`<button class="sm pri" data-act="tour" data-t="${name}">${t('guide.tour', {name: TUTORIALS[name].title})}${tourMark(TUTORIALS[name].steps)}</button>`;

/** Capítulos: número (textos guide.<n>.t y guide.<n>.body en locales/, con **negritas** y listas), pantallas a las que
 *  llevan sus botones («Ir a …» o [pantalla, clave del texto]) y tutorial relacionado. */
const CHAPTERS = [
  {n: '1', links: [['ajustes', 'guide.1.link']]},
  {n: '1b', links: ['enruta']},
  {n: '2', links: ['vehiculo'], tour: 'inicio'},
  {n: '3', links: ['ruta', 'mapa'], tour: 'mapa'},
  {n: '4', links: ['combustible'], tour: 'combustible'},
  {n: '5', links: ['presupuesto'], tour: 'presupuesto'},
  {n: '6', links: ['calendario', 'escenarios']},
  {n: '7', links: ['paises'], tour: 'paises'},
  {n: '8', links: ['datos', 'ajustes', 'mapa'], tour: 'datos'},
  {n: '9', links: ['fronteras', 'gastos', 'hoy'], tour: 'gastos'},
  {n: '10', links: ['gastos']}
];

/** Glosario: siglas y términos, con su explicación en locales/ (gloss.<id>.k y .v). */
const GLOSS = ['pwa',  'gpx',  'osrm',  'osm',  'maec',  'esfera',  'cv',  'tvip',  'cpd',  'mma',  'cap',  'sync',  'perfil',  'estados',  'fuentes'];
/** Glosario en el idioma de la app: [[término, explicación]]. */
export const glossary = () => GLOSS.map(id => [t(`gloss.${id}.k`), t(`gloss.${id}.v`)]);

/** Pinta la Guía: pasos del primer arranque a la vuelta, tutoriales y glosario. */
export function view() {
  return html`<h1>${t('guide.title')}</h1>
  <p>${th('guide.intro', {q: html`<b>?</b>`, full: html`<a href="#ayuda">${t('ay.title')}</a>`})} ${hq('guia.capitulos')}</p>
  <div class="card"><h3>${t('guide.tours')} ${hq('guia.tutoriales')}</h3><div class="row">${Object.keys(TUTORIALS).map(tut)}</div></div>
  ${CHAPTERS.map(c => html`<details class="card"${c === CHAPTERS[0] && !S.settings.guideSeen ? ' open' : ''}><summary>${t(`guide.${c.n}.t`)}</summary>${tmd(`guide.${c.n}.body`)}
    <div class="row">${c.links.map(l => Array.isArray(l) ? go(l[0], t(l[1])) : go(l))}${c.tour ? tut(c.tour) : ''}</div></details>`)}
  <h2>${t('ay.glossary')} ${hq('guia.glosario')}</h2>
  <dl class="small">${glossary().map(([k, v]) => html`<dt><b>${k}</b></dt><dd>${v}</dd>`)}</dl>
  ${feedbackLine()}`;
}

/** Apunta que la Guía ya se vio. */
export function after() {
  if (!S.settings.guideSeen) { S.settings.guideSeen = true; save(); }
}

on('click', 'tour', el => startTour(el.dataset.t));
on('click', 'welcomeTour', () => { S.settings.welcomed = true; save(); startTour('inicio'); });
on('click', 'noticeOk', () => { S.settings.noticeOk = true; return commit(); });
on('click', 'welcomeClose', () => { S.settings.welcomed = true; return commit(); });
