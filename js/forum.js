// Enlaces al foro de la comunidad (Discourse). La dirección y las categorías vienen de la base (DB.forum):
// se cambian publicando otra base, sin versión nueva de la app. Sin dirección no se pinta ningún enlace.
// El foro no se puede meter entero en la app (Discourse solo deja incrustar la lista de temas y, en un marco de otro
// sitio, el navegador no guarda la sesión). Por eso se abre el foro de verdad:
// - App instalada: en la misma ventana. Android e iOS abren las direcciones de otro sitio en una hoja encima de la
//   app, con ✕ para volver, y ahí funciona todo (sesión, escribir, avisos, administración).
// - En el navegador: en otra pestaña, para no perder la app.
import {html} from './html.js';
import {DB, S} from './model.js';
import {vtype} from './vehicles.js';
import {safeUrl, list} from './util.js';
import {t, dbText} from './i18n.js';
import {isInstalled} from './install.js';

/** Dirección del foro sin barra final, o '' si no hay o no es https. */
export const forumUrl = () => safeUrl(DB?.forum?.url).replace(/\/+$/, '');

/** Atributos de un enlace al foro (ver arriba por qué cambia según esté instalada o no). */
const target = () => isInstalled() ? '' : html` target="_blank" rel="noopener"`;

/** Enlace a una dirección del foro (path empieza por /, o '' para la portada); '' si no hay foro. */
export function forumLink(path, text, cls = '') {
  const url = forumUrl();
  return url ? html`<a${cls ? html` class="${cls}"` : ''} href="${url}${path}"${target()}>${text}</a>` : '';
}

/** Dirección de una categoría (clave de DB.forum.categories): /c/<slug>/<id>, con el número para que siga valiendo aunque se renombre. */
const catPath = c => `/c/${encodeURIComponent(c.slug)}${Number.isInteger(c.id) ? '/' + c.id : ''}`;

/** Etiquetas del foro que corresponden al tipo del vehículo activo (DB.forum.tags; [] si no hay). */
export const vehicleTags = (V = S?.vehicle) => (DB?.forum?.tags?.[V?.type] || []).filter(t => /^[a-z0-9-]+$/.test(t));

/** Nombre legible de unas etiquetas: «camiones y buses», «todoterrenos 4x4» (en otro idioma, su traducción: data/db.<idioma>.json). */
export const tagsLabel = tags => list(tags.map(x => dbText(x).replace(/-/g, ' ')));

/** Dirección con los temas de esas etiquetas, de una categoría si se da. En Discourse una etiqueta tiene su propia
 *  lista, como una categoría (/tag/x, o /tags/c/<slug>/<id>/x dentro de una categoría). Varias (un camión o bus) se
 *  piden a la búsqueda, que con tags:a,b da los temas que tengan cualquiera de ellas. */
export function tagPath(tags, c) {
  if (!tags.length) return '';
  if (tags.length === 1) return c?.slug ? `/tags${catPath(c)}/${tags[0]}` : `/tag/${tags[0]}`;
  return '/search?q=' + encodeURIComponent(`${c?.slug ? '#' + c.slug + ' ' : ''}tags:${tags.join(',')} order:latest`);
}

/** Tema nuevo con la etiqueta del vehículo ya puesta (si su tipo tiene una sola; con varias, la elige quien escribe). */
export const newTopicPath = (tags = vehicleTags()) => '/new-topic' + (tags.length === 1 ? '?tags=' + tags[0] : '');

/** Enlace a los temas del tipo del vehículo activo («🚚 Solo camiones y buses»), de una categoría si se da; '' si no hay. */
export function vehicleForumLink(c, text) {
  const tags = vehicleTags();
  return tags.length ? forumLink(tagPath(tags, c), `${vtype(S.vehicle).icon} ${text || t('forum.only')} ${tagsLabel(tags)}`) : '';
}

/** Línea «💬 <lead>: <categoría>» que lleva a la categoría del tema de la pantalla (clave de DB.forum.categories),
 *  con el atajo a los temas de ese tipo de vehículo dentro de ella. */
export function askForum(key, lead = t('forum.ask')) {
  const c = DB?.forum?.categories?.[key];
  if (!forumUrl() || !c?.slug) return '';
  const only = vehicleForumLink(c);
  return html`<p class="small ask-forum">💬 ${forumLink(catPath(c), `${lead}: ${c.name}`)}${only ? html` · ${only}` : ''}</p>`;
}
