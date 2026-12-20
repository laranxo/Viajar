// Roadbook en pantalla (fase 6): en Navegar, las siguientes casillas en grande; en Mapa › 📋 Roadbook, la lista entera
// para mirarla o imprimirla. Las casillas salen de js/roadbook.js.
import {html} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {TERRAINS} from './defaults.js';
import {on, render} from './events.js';
import {fmt} from './util.js';
import {pointsAlongLeg, fuelPoints} from './geo.js';
import {prepare} from './follow.js';
import {routeRows, trackRows, nextRow} from './roadbook.js';

/** Gasolineras a menos de estos km del trazado de un tramo. */
export const RB_FUEL_KM = 2;
/** Casillas que se ven en Navegar. */
const RB_SHOW = 3;

/** La pista que sigues (como en Navegar), o null. */
/** La pista que sigues en Navegar (🧭 Seguir), si se ve y tiene línea. */
export const followed = () => S.layers.find(l => l.follow && !l.hide && l.lines?.length) || null;
/** Casillas: de la pista que sigues (T ya preparada, si la hay) o de las paradas de la ruta (legs). */
export function rbRows(legs, T = null) {
  const ly = T ? null : followed();
  if (T || ly) return trackRows(T || prepare(ly, fuelPoints()));
  return routeRows(legs, l => pointsAlongLeg(l, fuelPoints(), RB_FUEL_KM));
}

/** Km con un decimal por debajo de 10 (como en un roadbook). */
export const km = v => `${fmt(v, v < 10 ? 1 : 0)} km`; // i18n: no (unidad)
/** Una casilla: km totales, km desde la anterior, icono, nombre y el terreno que sigue. */
const row = (r, cls = '') => html`<tr class="${cls}"><td class="num">${fmt(r.km, 1)}</td><td class="num">${r.d ? '+' + fmt(r.d, 1) : ''}</td>
  <td class="ic">${r.icon}</td><td>${r.name || t('u.unnamed')}${r.terrain && r.terrain !== 'convencional' ? html` <small class="muted">→ ${TERRAINS[r.terrain]}</small>` : ''}</td></tr>`;
/** La tabla entera; at: km donde estás (la siguiente casilla, marcada) o null. */
export const rbTable = (rows, at = null, leg = null) => {
  const n = at == null ? -1 : nextRow(rows, at, leg);
  return html`<table class="roadbook"><thead><tr><th>${t('rb.total')}</th><th>${t('rb.partial')}</th><th></th><th>${t('rb.what')}</th></tr></thead>
    <tbody>${rows.map((r, i) => row(r, i < n ? 'done' : i === n ? 'next' : ''))}</tbody></table>`;
};

/** Dato «Roadbook» de Navegar: la siguiente casilla en grande (a cuántos km) y las dos de después; debajo, todas. leg: el tramo, por la ruta. */
export function rbItem(rows, at, leg = null) {
  if (!rows.length) return '';
  const n = nextRow(rows, at, leg), ahead = rows.slice(n, n + RB_SHOW);
  if (!ahead.length) return html`<div class="drive-rb"><p>🏁 ${t('rb.end')}</p></div>`;
  const [a, ...rest] = ahead;
  return html`<div class="drive-rb"><div class="rb-next"><small>${t('rb.next')}</small><b>${a.icon} ${km(Math.max(0, a.km - at))}</b><span>${a.name || t('u.unnamed')}</span></div>
    ${rest.length ? html`<ol class="rb-more">${rest.map(r => html`<li><b>${r.icon} ${km(Math.max(0, r.km - at))}</b> ${r.name || t('u.unnamed')}</li>`)}</ol>` : ''}
    <details class="rb-all"${open ? ' open' : ''}><summary data-act="rbAll">📋 ${t('rb.all', {n: rows.length})}</summary>${open ? rbTable(rows, at, leg) : ''}</details></div>`;
}
/** ¿Lista entera abierta en Navegar? (se recuerda mientras dura la sesión). */
let open = false;
on('click', 'rbAll', (el, e) => { e?.preventDefault?.(); open = !open; render(); });
