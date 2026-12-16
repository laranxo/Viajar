// Ayuda de cada elemento: el «?» que sale junto a cada bloque de cada pantalla (qué es y cómo se usa).
// Los textos (en locales/) se han sacado del código de cada pantalla; si cambias lo que hace un bloque, cambia su texto.
// Juntos forman la «Ayuda completa» (js/views/ayuda.js). npm test comprueba que cada «?» tiene texto y cada texto, su «?».
import {html} from './html.js';
import {t} from './i18n.js';
import {feedbackLine} from './feedback.js';

/** Por pantalla, en el orden en que salen, las claves de sus bloques. La clave completa es «pantalla.clave»; sus textos
 *  están en locales/: hq.<pantalla>.<clave>.t (título), .what (qué es) y .use (cómo se usa). */
const KEYS = {
  app: ['secciones', 'pestanas', 'escenario', 'instalar', 'cabecera', 'sugerir', 'flechas', 'hq', 'aviso', 'estados'],
  panel: ['cifras', 'compartir', 'mapa', 'dinero', 'avisos'],
  mapa: ['buscar', 'mapa', 'sitios', 'paradas', 'propio', 'zonas', 'gpx'],
  ruta: ['nombre', 'paradas', 'relieve', 'etapas', 'dias'],
  calendario: ['salida', 'fechas', 'clima', 'epoca', 'temporadas'],
  escenarios: ['botones', 'tabla', 'variables'],
  hoy: ['dia', 'gasto', 'mas', 'eldia', 'parte', 'calc', 'lista', 'medias'],
  enruta: ['viento', 'donde', 'cifras', 'siguiente', 'combustible', 'sitios', 'frontera', 'mantenimiento', 'tiempo', 'clima'],
  diario: ['diario', 'cifras', 'graficos', 'paises', 'dias', 'recorrida', 'exportar', 'compartir'],
  fronteras: ['lista'],
  papeles: ['lista', 'margen', 'equipaje'],
  presupuesto: ['cifras', 'hipotesis', 'parametros', 'paises', 'garantias', 'avisos', 'fuentes'],
  gastos: ['cifras', 'apuntar', 'repostaje', 'calc', 'partidas', 'real', 'repartir', 'apuntes', 'importar'],
  vehiculo: ['activo', 'tipo', 'datos', 'noches', 'factores'],
  combustible: ['cifras', 'ahorro', 'repostajes', 'donde', 'paises', 'autonomia', 'agua', 'real', 'fuentes'],
  mantenimiento: ['km', 'plan', 'viaje', 'tareas', 'talleres'],
  paises: ['pais', 'seguridad', 'datos', 'fronteras', 'ferris', 'lugares', 'nuevo'],
  datos: ['estados', 'base', 'tipos', 'pendientes', 'viejos', 'historico', 'notas'],
  ajustes: ['apariencia', 'menu', 'calculos', 'partidas', 'servicios', 'conexiones', 'perfiles', 'sincronizar', 'copia', 'movil', 'instalar', 'apoyo', 'acerca'],
  foro: ['foro', 'temas'],
  guia: ['tutoriales', 'capitulos', 'glosario'],
  ayuda: ['buscar']
};
/** Bloques de cada pantalla: {key, t, what, use}, con los textos en el idioma de cada momento. */
export const ITEMS = Object.fromEntries(Object.entries(KEYS).map(([screen, keys]) => [screen, keys.map(key => ({key,
  get t() { return t(`hq.${screen}.${key}.t`); }, get what() { return t(`hq.${screen}.${key}.what`); }, get use() { return t(`hq.${screen}.${key}.use`); }}))]));

/** Elemento de ayuda por su clave completa («pantalla.clave»): {screen, key, t, what, use} o undefined. */
export function item(id) {
  const [screen, key] = id.split('.'), x = ITEMS[screen]?.find(i => i.key === key);
  return x && {screen, key, t: x.t, what: x.what, use: x.use};
}

/** Botón «?» de un bloque. Va dentro de su título (h2, h3 o summary) o, con corner, en la esquina de su tarjeta o cifras. */
export function hq(id, corner = false) {
  const x = item(id);
  if (!x) throw new Error('Falta la ayuda de ' + id); // i18n: no (fallo de programación: npm test lo detecta antes)
  return html`<button type="button" class="hq${corner ? ' corner' : ''}" data-hq="${id}" aria-label="${t('hq.aria', {t: x.t})}" title="${t('hq.title')}">?</button>`;
}

const INLINE = /^(SPAN|B|STRONG|EM|SMALL)$/, NEXT = /^(BUTTON|A)$/;
/**
 * Une cada «?» a lo que lleva delante para que nunca baje solo a la línea siguiente: a la última palabra de su texto
 * (también dentro de un <span> del título) o, en una fila de botones, al botón o enlace anterior. Los de esquina no.
 */
export function glueHq(root) {
  for (const q of root.querySelectorAll('button.hq:not(.corner)')) {
    if (q.parentElement.classList.contains('hq-nw')) continue;
    let prev = q.previousSibling;
    while (prev?.nodeType === 3 && !prev.data.trim()) prev = prev.previousSibling;
    if (prev?.nodeType === 1 && NEXT.test(prev.tagName)) { glue(q, prev, prev); continue; }
    if (prev?.nodeType === 1 && INLINE.test(prev.tagName)) prev = lastText(prev);
    if (prev?.nodeType !== 3) continue;
    const m = /\S+(?=\s*$)/.exec(prev.data);
    if (m) glue(q, prev.splitText(m.index), null);
  }
}
const lastText = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, last = null; while ((n = w.nextNode())) if (n.data.trim()) last = n; return last; };
/** Mete en un envoltorio sin saltos de línea el nodo `from` (última palabra o botón anterior) y el «?». */
function glue(q, from, el) {
  const nw = document.createElement('span');
  nw.className = 'hq-nw' + (el ? ' hq-nwb' : ''); // i18n: no (clases)
  from.replaceWith(nw);
  if (!el) from.data = from.data.trimEnd();
  nw.append(from, ' ', q);
}

/** Qué es y cómo se usa un bloque (ventana de su «?» y Ayuda completa). */
export const itemBody = x => html`<p>${x.what}</p><p><b>${t('hq.how')}</b> ${x.use}</p>`;

/** Contenido de la ventana de un «?». */
export const itemContent = x => html`<h3>${x.t}</h3>${itemBody(x)}
  <div class="row"><a class="btn sm" href="#ayuda" data-help="close" data-goto="ay-${x.screen}-${x.key}">${t('hq.full')}</a><button class="sm" data-help="close">${t('u.close')}</button></div>
  ${feedbackLine(x.t)}`;
