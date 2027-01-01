// «¿Puedo dormir aquí?» (js/land.js) en pantalla: bloque de En ruta con el botón para donde estás y el último
// resultado, y botón en la ficha de cualquier punto tocado en el Mapa, que pinta el resultado en la misma ficha.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S} from './model.js';
import {LAND_RULES, LAND_SRC} from './land.js';
import {updateLand} from './osmnet.js';
import {fdate, toast, here, esc} from './util.js';
import {link} from './components.js';
import {on, commit} from './events.js';
import {localizeDom} from './units.js';

const LVL = [['info', '🟢'], ['', '🟡'], ['bad', '🔴']];
/** Una zona: su nombre (con enlace a OpenStreetMap si es de allí) y quién la gestiona o qué figura es. */
const zoneLine = z => html`<b>${z.name || t(`land.kind.${z.kind}`)}</b>${z.src === 'padus' && z.mgr ? ` (${z.mgr})` : z.title ? ` (${z.title})` : ''}${z.id ? html` · ${link(`https://www.openstreetmap.org/${z.id}`, 'OSM')}` : ''}${z.web ? html` · ${link(z.web, t('land.web'))}` : ''}`;

/** Resultado de un punto: la regla que manda (con su fuente), las zonas que lo contienen y de dónde salen los datos. */
export function landResult(L) {
  if (!L) return '';
  const R = LAND_RULES[L.kind], src = LAND_SRC[R.src], [cls, dot] = LVL[L.lvl];
  return html`<div class="warn ${cls} small">${dot} <b>${t(`land.kind.${L.kind}`)}</b>. ${t(`land.rule.${L.kind}`)} <span class="muted">(${link(src.url, src.name)})</span></div>
  ${L.zones.length > 1 || (L.zones.length && L.zones[0].name) ? html`<ul class="dense small">${L.zones.map(z => html`<li>${LVL[LAND_RULES[z.kind].lvl][1]} ${zoneLine(z)}</li>`)}</ul>` : ''}
  <p class="small muted">${L.name ? `${L.name} · ` : ''}${L.lat}, ${L.lon} · ${fdate(L.at, 'stamp')} · ${[L.osm && link(LAND_SRC.osm.url, LAND_SRC.osm.name), L.padus && link(LAND_SRC.padus.url, LAND_SRC.padus.name)].filter(Boolean).map((x, k) => html`${k ? ' · ' : ''}${x}`)}${L.us && !L.padus ? ` · ${t('land.noPadus')}` : ''}</p>`;
}

/** Bloque de En ruta: «¿Puedo dormir aquí?» para donde estás, con el último resultado guardado. */
export const landView = () => html`<h2 id="er-land">🏕 ${t('land.title')} ${hq('enruta.terreno')}</h2>
  <div class="btns"><button class="sm" data-act="landHere">📍 ${t('land.here')}</button></div>
  ${landResult(S.live.land)}
  <p class="small muted">${t('land.note')}</p>`;

/** Botón de la ficha de un punto del Mapa (texto: va en el HTML de Leaflet). */
export const landButton = p => `<button class="sm" data-act="landAt" data-lat="${p.lat}" data-lon="${p.lon}">🏕 ${esc(t('land.title'))}</button><div class="landres"></div>`;

/** Consulta un punto y avisa; devuelve el resultado guardado o null si no llegó. */
async function check(p) {
  if (!navigator.onLine) { toast(t('site.offline')); return null; }
  const {error, land} = await updateLand(p);
  if (error) toast(t('land.error', {error}));
  return land;
}

on('click', 'landHere', async el => {
  el.disabled = true; el.textContent = t('land.checking');
  const p = await here();
  if (!p) { toast(t('stops.noGps')); return commit(); }
  await check(p);
  return commit();
});

on('click', 'landAt', async el => {
  el.disabled = true; el.textContent = t('land.checking');
  const L = await check({lat: +el.dataset.lat, lon: +el.dataset.lon});
  el.disabled = false; el.textContent = `🏕 ${t('land.title')}`;
  const box = el.nextElementSibling;
  if (L && box) { box.innerHTML = String(landResult(L)); localizeDom(box, S.settings); }
});
