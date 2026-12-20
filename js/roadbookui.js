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
import {routeRows, trackRows, reliefRows, mergeRows, nextRow} from './roadbook.js';
import {driveGroup} from './drive.js';
import {savedLimits, limitsOf, issueText} from './limitsui.js';
import {kmBefore} from './trip.js';
import {hasEngine} from './vehicles.js';

/** Gasolineras a menos de estos km del trazado de un tramo. */
export const RB_FUEL_KM = 2;
/** Casillas que se ven en Navegar. */
const RB_SHOW = 3;

/** La pista que sigues (como en Navegar), o null. */
/** La pista que sigues en Navegar (🧭 Seguir), si se ve y tiene línea. */
export const followed = () => S.layers.find(l => l.follow && !l.hide && l.lines?.length) || null;
/**
 * Forma del roadbook según el vehículo (Manu 2026-12-20): «road» (km, parcial y qué; camión y autocaravana con las
 * bajadas largas), «rally» (con el CAP de cada casilla, como DMD2: 4x4 y moto) y «time» (tiempo desde la salida a
 * tu media en vez del parcial, y las subidas: bici).
 */
const STYLE = {awd: 'rally', moto: 'rally', bike: 'time'};
/** Forma del roadbook del vehículo de ahora. */
export const rbStyle = () => STYLE[driveGroup(S.vehicle?.type)] || 'road';
/** Subidas o bajadas que se apuntan como casillas, por grupo. */
const RELIEF = {truck: ['down'], home: ['down'], bike: ['up']};

/** Casillas: de la pista que sigues (T ya preparada, si la hay) o de las paradas de la ruta (legs), con subidas o bajadas según el vehículo. */
export function rbRows(legs, T = null) {
  const ly = T ? null : followed();
  if (T || ly) return trackRows(T || prepare(ly, fuelPoints()));
  const rows = routeRows(legs, l => pointsAlongLeg(l, fuelPoints(), RB_FUEL_KM)), kinds = RELIEF[driveGroup(S.vehicle?.type)];
  if (!rows.length) return rows;
  return mergeRows(rows, kinds ? reliefRows(legs, kinds) : [], limitRows(legs));
}
/** Casillas ⚠ de lo que no vale para tu vehículo (gálibo, ancho, largo o peso; Ruta › Restricciones), si lo comprobaste. */
function limitRows(legs) {
  if (!hasEngine(S.vehicle) || !savedLimits(legs)) return [];
  return limitsOf(legs).map(x => ({km: kmBefore(legs, x.i) + x.km, icon: '⚠', kind: 'limit', name: [x.issues.map(issueText).join(' · '), x.name].filter(Boolean).join(' · ')}));
}

/** Km con un decimal por debajo de 10 (como en un roadbook). */
export const km = v => `${fmt(v, v < 10 ? 1 : 0)} km`; // i18n: no (unidad)
/** Nombre de una casilla (las de subida o bajada: su largo y su %). */
const rbName = r => r.kind === 'up' || r.kind === 'down'
  ? `${r.kind === 'up' ? t('drv.climb') : t('drv.descent')} ${fmt(r.len, 1)} km · ${fmt(r.grade * 100, 1)} %${r.name ? ` · ${r.name}` : ''}` // i18n: no (unidades)
  : r.name || t('u.unnamed');
/** CAP como en un roadbook: tres cifras y el signo de grado. */
const cap = r => r.cap == null ? '' : `${String(r.cap).padStart(3, '0')}°`; // i18n: no (rumbo)
/** Tiempo desde la salida hasta los km de la casilla a tu media (Vehículo). */
const eta = r => { const v = +S.vehicle?.speed, m = v > 0 ? Math.round(r.km / v * 60) : null; return m == null ? '' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }; // i18n: no (hora)
/** Columnas de cada forma: cabecera y celda. */
const COLS = {
  road: [[() => t('rb.total'), r => fmt(r.km, 1)], [() => t('rb.partial'), r => r.d ? '+' + fmt(r.d, 1) : '']],
  rally: [[() => t('rb.total'), r => fmt(r.km, 1)], [() => t('rb.partial'), r => r.d ? '+' + fmt(r.d, 1) : ''], [() => t('rb.cap'), cap]],
  time: [[() => t('rb.time'), eta], [() => t('rb.total'), r => fmt(r.km, 1)]]
};
/** Una casilla: las columnas de la forma, icono, nombre y el terreno que sigue. */
const row = (r, cols, cls = '') => html`<tr class="${cls}">${cols.map(([, f]) => html`<td class="num">${f(r)}</td>`)}
  <td class="ic">${r.icon}</td><td>${rbName(r)}${r.terrain && r.terrain !== 'convencional' ? html` <small class="muted">→ ${TERRAINS[r.terrain]}</small>` : ''}</td></tr>`;
/** La tabla entera, en la forma del vehículo; at: km donde estás (la siguiente casilla, marcada) o null. */
export const rbTable = (rows, at = null, leg = null) => {
  const n = at == null ? -1 : nextRow(rows, at, leg), cols = COLS[rbStyle()];
  return html`<table class="roadbook rb-${rbStyle()}"><thead><tr>${cols.map(([h]) => html`<th>${h()}</th>`)}<th></th><th>${t('rb.what')}</th></tr></thead>
    <tbody>${rows.map((r, i) => row(r, cols, i < n ? 'done' : i === n ? 'next' : ''))}</tbody></table>`;
};

/** Dato «Roadbook» de Navegar: la siguiente casilla en grande (a cuántos km) y las dos de después; debajo, todas. leg: el tramo, por la ruta. */
export function rbItem(rows, at, leg = null) {
  if (!rows.length) return '';
  const n = nextRow(rows, at, leg), ahead = rows.slice(n, n + RB_SHOW);
  if (!ahead.length) return html`<div class="drive-rb"><p>🏁 ${t('rb.end')}</p></div>`;
  const [a, ...rest] = ahead, st = rbStyle();
  // en rally, el CAP de la casilla; en bici, cuánto falta a tu media
  const extra = st === 'rally' && a.cap != null ? ` · ${t('rb.cap')} ${cap(a)}` : st === 'time' ? ` · ≈ ${eta({km: Math.max(0, a.km - at)})} h` : ''; // i18n: no (unidad)
  return html`<div class="drive-rb"><div class="rb-next"><small>${t('rb.next')}</small><b>${a.icon} ${km(Math.max(0, a.km - at))}</b><span>${rbName(a)}${extra}</span></div>
    ${rest.length ? html`<ol class="rb-more">${rest.map(r => html`<li><b>${r.icon} ${km(Math.max(0, r.km - at))}</b> ${rbName(r)}</li>`)}</ol>` : ''}
    <details class="rb-all"${open ? ' open' : ''}><summary data-act="rbAll">📋 ${t('rb.all', {n: rows.length})}</summary>${open ? rbTable(rows, at, leg) : ''}</details></div>`;
}
/** ¿Lista entera abierta en Navegar? (se recuerda mientras dura la sesión). */
let open = false;
on('click', 'rbAll', (el, e) => { e?.preventDefault?.(); open = !open; render(); });
