// Foro de la comunidad (Discourse): noticias, opiniones e ideas entre viajeros.
// La dirección viene de la base de datos (DB.forum.url): si cambia, basta con publicar otra base, sin versión nueva
// de la app. Sin dirección la pestaña no sale en el menú. Leer y escribir necesita conexión.
// Los últimos temas se ven con el listado incrustable oficial de Discourse (/embed/topics). El marco se crea aquí y no
// con su embed-topics.js para no ejecutar código de otro sitio dentro de la app (tiene acceso a los datos del viaje).
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {DB} from '../model.js';
import {forumUrl, forumLink, newTopicPath, vehicleForumLink} from '../forum.js';
import {feedbackBtn} from '../feedback.js';

/** Identificador del listado: Discourse solo acepta «de-» seguido de letras y números. */
const EMBED_ID = 'de-viajar';

/** La pestaña solo sale en el menú cuando hay foro. */
export const enabled = () => !!forumUrl();

/** Atajo a los temas del tipo del vehículo activo: en el foro, el vehículo es una etiqueta obligatoria de cada tema. */
function vehicleTagsLine() {
  const a = vehicleForumLink(null, 'Temas de');
  return a ? html`<p class="small">${a} <span class="muted">(según tu vehículo; se cambia en Vehículo)</span></p>` : '';
}

export function view() {
  const url = forumUrl();
  if (!url) return html`<h1>Foro</h1><p class="muted">El foro de la comunidad todavía no está abierto. Aparecerá aquí en cuanto lo esté.</p>`;
  const name = DB.forum.name || 'Foro de la comunidad';
  return html`<h1>${name}</h1>
  <div class="card">
    <p>Noticias de la ruta, opiniones e ideas con otros viajeros. Para escribir hace falta una cuenta gratuita del foro. Se abre el foro completo: leer, responder, crear temas y, si administras, su panel; para volver a la app, ✕ o atrás.</p>
    <div class="row">${forumLink('', 'Abrir el foro ↗', 'btn pri')}${forumLink(newTopicPath(), '＋ Tema nuevo', 'btn')}${forumLink('/latest', 'Novedades', 'btn')}${hq('foro.foro')}</div>
    ${vehicleTagsLine()}
    <p class="small muted">${forumLink('/guidelines', 'Normas')} · ${forumLink('/privacy', 'Privacidad')} · ${forumLink('/tos', 'Condiciones')}. Lo que se escribe en el foro es público y lo guarda ${DB.forum.platform || 'Discourse'}, no esta app.</p>
  </div>
  <p class="small">${feedbackBtn('💡 Proponer una idea o avisar de un fallo de la app')}</p>
  <h2>Últimos temas ${hq('foro.temas')}</h2>
  ${navigator.onLine
    ? html`<iframe id="${EMBED_ID}" class="forum-list" title="Últimos temas del foro" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
        src="${url}/embed/topics?discourse_embed_id=${EMBED_ID}&template=complete&per_page=15"></iframe>`
    : html`<p class="muted">Sin conexión: el foro necesita internet. Vuelve aquí cuando tengas cobertura.</p>`}`;
}

/** Discourse avisa de la altura de su listado para que el marco no tenga barra de desplazamiento propia. */
function onResize(e) {
  const url = forumUrl();
  if (!url || e.origin !== new URL(url).origin || e.data?.type !== 'discourse-resize' || e.data.embedId !== EMBED_ID) return;
  const f = document.getElementById(EMBED_ID);
  if (f && +e.data.height > 0) f.style.height = Math.ceil(+e.data.height) + 'px';
}
export function after() { addEventListener('message', onResize); }
export function leave() { removeEventListener('message', onResize); }
