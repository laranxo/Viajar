// Enlaces al foro de la comunidad (Discourse). La dirección y las categorías vienen de la base (DB.forum):
// se cambian publicando otra base, sin versión nueva de la app. Sin dirección no se pinta ningún enlace.
// El foro no se puede meter entero en la app (Discourse solo deja incrustar la lista de temas y, en un marco de otro
// sitio, el navegador no guarda la sesión). Por eso se abre el foro de verdad:
// - App instalada: en la misma ventana. Android e iOS abren las direcciones de otro sitio en una hoja encima de la
//   app, con ✕ para volver, y ahí funciona todo (sesión, escribir, avisos, administración).
// - En el navegador: en otra pestaña, para no perder la app.
import {html} from './html.js';
import {DB} from './model.js';
import {safeUrl} from './util.js';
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

/** Línea «Preguntar en el foro» que lleva a la categoría del tema de la pantalla (clave de DB.forum.categories). */
export function askForum(key, text) {
  const c = DB?.forum?.categories?.[key];
  if (!forumUrl() || !c?.slug) return '';
  const path = `/c/${encodeURIComponent(c.slug)}${Number.isInteger(c.id) ? '/' + c.id : ''}`; // con el número, aunque se renombre
  return html`<p class="small ask-forum">💬 ${forumLink(path, text || `Preguntar en el foro: ${c.name}`)}</p>`;
}
