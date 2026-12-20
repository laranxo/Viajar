// Franja «Cambios en la seguridad» de En ruta y del Panel: fichas oficiales que han cambiado hace poco en los países
// del viaje (js/safety.js securityNews), con su enlace y «Visto» para quitarla. La descarga está en weathernet.js.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S, cname} from './model.js';
import {link} from './components.js';
import {fdate} from './util.js';
import {on, commit} from './events.js';
import {SEC_SRC, SEC_DAYS, securityNews} from './safety.js';

/** ¿Salen la recomendación y las alertas de las embajadas de EE. UU.? (Ajustes; encendido de serie). */
export const usOn = () => S.settings.usAlerts !== false;
/** Lo marcado «Visto» ({clave: día}); vacío si el estado guardado trae otra cosa. */
const seenMap = () => S.secSeen && typeof S.secSeen === 'object' ? S.secSeen : {};

/** Franja con los cambios por mirar en esos países; nada si no hay (o si aún no se ha descargado nunca). */
export function securityStrip(countries) {
  const F = S.live.security;
  const news = F ? securityNews(F, countries, seenMap(), {us: usOn(), cname}) : [];
  if (!news.length) return '';
  const src = [...new Set(news.map(x => x.src === 'usa' ? 'us' : x.src))];
  const row = x => html`<li>${x.text} ${link(x.url, t('sec.see'))} <button class="sm" data-act="secSeen" data-k="${x.key}">${t('sec.seen')}</button></li>`;
  return html`<div class="warn ${news.some(x => x.lvl > 1) ? 'bad' : ''} small" role="status"><b>🛡 ${t('sec.title')}</b> ${hq('enruta.seguridad')}
    <ul class="dense">${news.map(row)}</ul>
    <span class="muted">${t('sec.at', {when: fdate(F.at || F.got, 'stamp')})} · ${src.map((k, i) => html`${i ? ', ' : ''}${link(SEC_SRC[k].url, SEC_SRC[k].name)}`)}${src.includes('fcdo') ? html` (${link(SEC_SRC.fcdo.licence, 'OGL v3.0')})` : ''}</span></div>`; // i18n: no (nombre de la licencia)
}

/** «Visto»: se apunta con el día; los vistos de hace más de SEC_DAYS × 2 se olvidan (ya no salen). */
on('click', 'secSeen', el => {
  const day = new Date().toISOString().slice(0, 10), old = new Date(Date.now() - SEC_DAYS * 2 * 864e5).toISOString().slice(0, 10);
  S.secSeen = Object.fromEntries(Object.entries(seenMap()).filter(([, d]) => d >= old));
  S.secSeen[el.dataset.k] = day;
  return commit();
});
