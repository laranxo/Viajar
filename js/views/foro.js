// Foro de la comunidad (Discourse): noticias, opiniones e ideas entre viajeros.
// La dirección viene de la base de datos (DB.forum.url): si cambia, basta con publicar otra base, sin versión nueva
// de la app. Sin dirección la pestaña no sale en el menú. Leer y escribir necesita conexión.
// Los últimos temas se ven con el listado incrustable oficial de Discourse (/embed/topics). El marco se crea aquí y no
// con su embed-topics.js para no ejecutar código de otro sitio dentro de la app (tiene acceso a los datos del viaje).
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {DB} from '../model.js';
import {forumUrl, forumLink, newTopicPath, vehicleForumLink} from '../forum.js';
import {feedbackBtn} from '../feedback.js';

/** Identificador del listado: Discourse solo acepta «de-» seguido de letras y números. */
const EMBED_ID = 'de-viajar';

/** Atajo a los temas del tipo del vehículo activo: en el foro, el vehículo es una etiqueta obligatoria de cada tema. */
function vehicleTagsLine() {
  const a = vehicleForumLink(null, t('foro.topicsOf'));
  return a ? html`<p class="small">${a} <span class="muted">${t('foro.byVehicle')}</span></p>` : '';
}

/** Pinta Foro: enlaces a las categorías y, con conexión, los últimos temas en el marco de Discourse. */
export function view() {
  const url = forumUrl();
  if (!url) return html`<h1>${t('nav.tab.foro')}</h1><p class="muted">${t('foro.notYet')}</p>`;
  const name = DB.forum.name || t('app.forum');
  // fuera de la plantilla: un comentario dentro de ella saldría en la pantalla
  const links = [forumLink('', t('foro.open'), 'btn pri'), forumLink(newTopicPath(), t('foro.new'), 'btn'), forumLink('/latest', t('foro.latest'), 'btn')]; // i18n: no (clases)
  const legal = th('foro.legal', {rules: forumLink('/guidelines', t('foro.rules')), privacy: forumLink('/privacy', t('foro.privacy')), terms: forumLink('/tos', t('foro.terms')), platform: DB.forum.platform || 'Discourse'}); // i18n: no (marca)
  return html`<h1>${name}</h1>
  <div class="card">
    ${tmd('foro.intro')}
    <div class="row">${links}${hq('foro.foro')}</div>
    ${vehicleTagsLine()}
    <p class="small muted">${legal}</p>
  </div>
  <p class="small">${feedbackBtn(t('foro.idea'))}</p>
  <h2>${t('foro.topics')} ${hq('foro.temas')}</h2>
  ${navigator.onLine
    ? html`<iframe id="${EMBED_ID}" class="forum-list" title="${t('foro.topicsTitle')}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
        src="${url}/embed/topics?discourse_embed_id=${EMBED_ID}&template=complete&per_page=15"></iframe>` // i18n: no
    : html`<p class="muted">${t('foro.offline')}</p>`}`;
}

/** Discourse avisa de la altura de su listado para que el marco no tenga barra de desplazamiento propia. */
function onResize(e) {
  const url = forumUrl();
  if (!url || e.origin !== new URL(url).origin || e.data?.type !== 'discourse-resize' || e.data.embedId !== EMBED_ID) return;
  const f = document.getElementById(EMBED_ID);
  if (f && +e.data.height > 0) f.style.height = Math.ceil(+e.data.height) + 'px';
}
/** Empieza a escuchar la altura del listado de Discourse para ajustar el marco. */
export function after() { addEventListener('message', onResize); }
/** Deja de escuchar al salir de la pantalla. */
export function leave() { removeEventListener('message', onResize); }
