// Ayuda de cada elemento: el «?» que sale junto a cada bloque de cada pantalla (qué es y cómo se usa).
// Los textos (en locales/) se han sacado del código de cada pantalla; si cambias lo que hace un bloque, cambia su texto.
// Juntos forman la «Ayuda completa» (js/views/ayuda.js). npm test comprueba que cada «?» tiene texto y cada texto, su «?».
import {html, md, hasList, raw} from './html.js';
import {t} from './i18n.js';
import {feedbackLine} from './feedback.js';

/** Por pantalla, en el orden en que salen, las claves de sus bloques. La clave completa es «pantalla.clave»; sus textos
 *  están en locales/: hq.<pantalla>.<clave>.t (título), .what (qué es) y .use (cómo se usa). */
const KEYS = {
  app: ['secciones', 'pestanas', 'escenario', 'instalar', 'cabecera', 'sugerir', 'flechas', 'ampliar', 'hq', 'aviso', 'estados'],
  panel: ['momento', 'cifras', 'compartir', 'mapa', 'dinero', 'avisos'],
  mapa: ['buscar', 'mapa', 'grupo', 'sitios', 'paradas', 'listo', 'otros', 'propio', 'zonas', 'fuera', 'gpx', 'esqui', 'roadbook'],
  ruta: ['nombre', 'ficha', 'paradas', 'relieve', 'restricciones', 'camino', 'etapas', 'dias'],
  calendario: ['salida', 'fechas', 'recordatorios', 'clima', 'epoca', 'temporadas'],
  escenarios: ['botones', 'tabla', 'variables'],
  hoy: ['dia', 'gasto', 'mas', 'eldia', 'fotos', 'parte', 'calc', 'lista', 'medias'],
  enruta: ['ahora', 'viento', 'avisos', 'seguridad', 'donde', 'conduccion', 'cifras', 'siguiente', 'combustible', 'sitios', 'terreno', 'frontera', 'listo', 'regreso', 'mantenimiento', 'tiempo', 'clima', 'mas'],
  diario: ['diario', 'cifras', 'graficos', 'paises', 'dias', 'recorrida', 'exportar', 'compartir'],
  fronteras: ['lista'],
  papeles: ['lista', 'margen', 'emergencia', 'mascotas', 'radio', 'equipaje'],
  presupuesto: ['cifras', 'ajustar', 'parametros', 'hipotesis', 'paises', 'garantias', 'avisos', 'fuentes'],
  gastos: ['cifras', 'apuntar', 'mas', 'calc', 'partidas', 'real', 'repartir', 'apuntes', 'importar'],
  vehiculo: ['activo', 'basico', 'mas', 'ident', 'tipo', 'medidas', 'consumo', 'agua', 'factores', 'convoy'],
  combustible: ['plan', 'repostajes', 'opciones', 'comparar', 'ahorro', 'detalle', 'autonomia', 'donde', 'agua', 'convoy', 'paises', 'real', 'fuentes'],
  mantenimiento: ['km', 'plan', 'viaje', 'tareas', 'historial', 'talleres'],
  paises: ['pais', 'seguridad', 'entrar', 'conducir', 'dinero', 'datos', 'fronteras', 'ferris', 'propios', 'lugares', 'nuevo'],
  datos: ['estados', 'base', 'tipos', 'pendientes', 'viejos', 'historico', 'notas'],
  ajustes: ['buscar', 'apariencia', 'accesibilidad', 'menu', 'conduccion', 'calculos', 'partidas', 'servicios', 'conexiones', 'perfiles', 'sincronizar',
    'copia', 'privacidad', 'fotos', 'movil', 'regiones', 'instalar', 'apoyo', 'admin', 'acerca'],
  guardar: ['copia', 'movil', 'enviar', 'abrir'],
  foro: ['foro', 'temas'],
  libro: ['portada', 'mapa', 'paises', 'dias', 'archivo'],
  cuaderno: ['portada', 'ruta', 'notas', 'etapas', 'paises', 'fronteras', 'avisos', 'dinero', 'papeles', 'fuentes'],
  ayuda: ['buscar', 'capitulos', 'tutoriales', 'glosario']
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

/** Bloque que ahora no tiene nada que enseñar (falta la ruta, un apunte, un motor…): su título y, siempre a la vista, qué hace
 *  falta para verlo. No desaparece sin más (Manu 2026-12-25: «faltan algunas secciones») y no se pliega (js/fold.js). */
export const missing = (id, text, {title = item(id).t, fold = ''} = {}) =>
  html`<h2${fold ? html` data-fold="${fold}"` : ''}>${title} ${hq(id)}</h2><p class="small muted miss">${text}</p>`;
/** Respuesta de un bloque plegado: su dato principal, a la derecha del título, después del «?» (Manu 2027-01-01: saber lo
 *  que cuesta el viaje sin abrir nada). Con el bloque abierto no se ve (app.css). Nada si no hay dato. */
export const ans = text => text == null || text === '' ? '' : html` <span class="fold-a">${text}</span>`;
/** Título (h2) de un bloque: el nombre de su ayuda, su «?» y, si se da, su respuesta (ans). Con el «?» en el título, el
 *  bloque se pliega (js/fold.js). */
export const titled = (id, text) => { const q = hq(id); return html`<h2>${item(id).t} ${q}${ans(text)}</h2>`; };

/**
 * Bloque que agrupa a otros (Manu 2027-01-01: «Más detalle» en vez de seis bloques seguidos): su título (con «?» y respuesta)
 * y, al abrirlo, lo de dentro. Los bloques de body bajan de h2 a h3 y siguen plegados, cada uno con su título.
 */
export const group = (id, text, body) => html`<section class="grp-s">${titled(id, text)}
  <div class="grp-in">${raw(String(html`${body}`).replace(/<(\/?)h2\b/g, '<$1h3'))}</div></section>`;

/**
 * Pega cada «?» a la última palabra que le precede (envueltos en un .nobr), para que nunca salte solo a la línea
 * siguiente en títulos y párrafos estrechos (móvil, textos largos en inglés o francés). Si esa palabra está en un
 * elemento de solo texto (el «· escenario» en gris de algunos títulos), se parte en dos con el mismo estilo. En una fila
 * de botones (.btns, .row) va con el botón o enlace anterior.
 * Se llama tras cada pintado.
 */
export function glueHelp(root) {
  const nobr = () => Object.assign(document.createElement('span'), {className: 'nobr'}); // i18n: no (clase)
  for (const q of root.querySelectorAll('.hq:not(.corner)')) { // i18n: no (selector)
    if (q.parentElement.classList.contains('nobr')) continue; // i18n: no (clase)
    if (q.parentElement.matches('.btns, .row')) { // i18n: no (selector) — fila de botones: con el botón o enlace anterior
      let b = q.previousElementSibling;
      while (b?.hidden) b = b.previousElementSibling; // el campo de archivo escondido no cuenta
      if (b) { const s = nobr(), group = []; for (let n = b; n !== q; n = n.nextSibling) group.push(n); b.before(s); s.append(...group, q); }
      continue;
    }
    let prev = q.previousSibling, gap = '';
    if (prev?.nodeType === 3 && !prev.data.trim() && prev.previousSibling?.nodeType === 1) { gap = ' '; prev.remove(); prev = q.previousSibling; }
    const el = prev?.nodeType === 1 && prev.childNodes.length === 1 && !prev.id && !prev.matches('button, input, select') ? prev : null; // i18n: no (selector)
    const text = el ? el.firstChild : prev, m = text?.nodeType === 3 && /(\S+)(\s*)$/.exec(text.data);
    if (!m) { if (gap) q.before(gap); continue; }
    const s = nobr(), word = el ? el.cloneNode(false) : document.createTextNode(m[1]);
    if (el) word.textContent = m[1];
    text.data = text.data.slice(0, m.index);
    if (el && !text.data.trim()) el.remove();
    q.replaceWith(s);
    s.append(word, m[2] || gap ? ' ' : '', q);
  }
}

/** Qué es y cómo se usa un bloque (ventana de su «?» y Ayuda completa). Los textos largos van en viñetas (html.md):
 *  «Cómo se usa:» va delante de su texto o, si es una lista, encima. */
export const itemBody = x => html`${md(x.what)}${md(`**${t('hq.how')}**${hasList(x.use) ? '\n' : ' '}${x.use}`)}`;

/** Contenido de la ventana de un «?». */
export const itemContent = x => html`<h3>${x.t}</h3>${itemBody(x)}
  <div class="row"><a class="btn sm" href="#ayuda" data-help="close" data-goto="ay-${x.screen}-${x.key}">${t('hq.full')}</a><button class="sm" data-help="close">${t('u.close')}</button></div>
  ${feedbackLine(x.t)}`;
