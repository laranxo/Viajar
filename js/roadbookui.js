// Roadbook en pantalla (fase 6): en Navegar, las siguientes casillas en grande; en Mapa › 📋 Roadbook, la lista entera
// para mirarla o imprimirla. Las casillas salen de js/roadbook.js.
import {html, raw} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {TERRAINS} from './defaults.js';
import {on, render} from './events.js';
import {fmt} from './util.js';
import {pointsAlongLeg, fuelPoints} from './geo.js';
import {prepare} from './follow.js';
import {routeRows, trackRows, reliefRows, mergeRows, nextRow} from './roadbook.js';
import {driveGroup} from './drive.js';
import {savedLimits, limitsOf, issuesText} from './limitsui.js';
import {kmBefore} from './trip.js';
import {hasEngine} from './vehicles.js';
import {rbRowsOf, rbStale, rbSig, rowMedia, dangerMark, capText} from './rbedit.js';
import {tulipOf, tulipSvg} from './tulip.js';

/** Gasolineras a menos de estos km del trazado de un tramo. */
export const RB_FUEL_KM = 2;
/** Casillas que se ven en Navegar. */
const RB_SHOW = 3;

/** La pista que sigues en Navegar (🧭 Seguir), si se ve y tiene línea. */
export const followed = () => S.layers.find(l => l.follow && !l.hide && l.lines?.length) || null;
/** Cruces de OpenStreetMap guardados para la pista tal como está (los de otra forma de la pista no valen), o null. */
export const osmOf = ly => ly?.rbOsm?.sig === rbSig(ly.lines) ? ly.rbOsm : null;
/**
 * Forma del roadbook según el vehículo (Manu 2026-12-20): «road» (km, parcial y qué; camión y autocaravana con las
 * bajadas largas), «rally» (con el CAP de cada casilla, como DMD2: 4x4 y moto) y «time» (tiempo desde la salida a
 * tu media en vez del parcial, y las subidas: bici).
 */
const STYLE = {awd: 'rally', moto: 'rally', bike: 'time', foot: 'time'};
/** Forma del roadbook del vehículo de ahora. */
export const rbStyle = () => STYLE[driveGroup(S.vehicle?.type)] || 'road';
/** Subidas o bajadas que se apuntan como casillas, por grupo. */
const RELIEF = {truck: ['down'], home: ['down'], bike: ['up'], foot: ['up']};

/**
 * Casillas: de la pista que sigues (T ya preparada, si la hay; sus viñetas si hiciste su roadbook, js/rbedit.js) o de
 * las paradas de la ruta (legs), con subidas o bajadas según el vehículo.
 */
export function rbRows(legs, T = null) {
  const ly = followed();
  if (T || ly) {
    const P = T || prepare(ly, fuelPoints());
    // tus viñetas, con la foto y la nota de voz de lo que marcaste allí (al grabar)
    const rows = ly?.rb ? rbRowsOf(ly.rb, P, rbStale(ly)).map(r => ({...r, photo: rowMedia(r, ly.pts, 'photo'), audio: rowMedia(r, ly.pts, 'audio')}))
      : trackRows(P);
    if (rbStyle() !== 'rally') return rows;
    const o = osmOf(ly); // en rally (4x4 y moto), cada casilla con el dibujo de su cruce
    return rows.map(r => ({...r, tulip: tulipOf(P, r.km, o)}));
  }
  const rows = routeRows(legs, l => pointsAlongLeg(l, fuelPoints(), RB_FUEL_KM)), kinds = RELIEF[driveGroup(S.vehicle?.type)];
  if (!rows.length) return rows;
  return mergeRows(rows, kinds ? reliefRows(legs, kinds) : [], limitRows(legs));
}
/** Casillas ⚠ de lo que no vale para tu vehículo (gálibo, ancho, largo o peso; Ruta › Restricciones), si lo comprobaste. */
function limitRows(legs) {
  if (!hasEngine(S.vehicle) || !savedLimits(legs)) return [];
  return limitsOf(legs).map(x => ({km: kmBefore(legs, x.i) + x.km, icon: '⚠', kind: 'limit', name: [issuesText(x), x.name].filter(Boolean).join(' · ')}));
}

/** Km con un decimal por debajo de 10 (como en un roadbook). */
export const km = v => `${fmt(v, v < 10 ? 1 : 0)} km`; // i18n: no (unidad)
/** Nombre de una casilla (las de subida o bajada: su largo y su %). */
const rbName = r => r.kind === 'up' || r.kind === 'down'
  ? `${r.kind === 'up' ? t('drv.climb') : t('drv.descent')} ${fmt(r.len, 1)} km · ${fmt(r.grade * 100, 1)} %${r.name ? ` · ${r.name}` : ''}` // i18n: no (unidades)
  : r.name || (r.kind === 'rb' ? '' : t('u.unnamed'));
/** Peligro (! a !!!) y nota de una viñeta de tu roadbook; «?» si es una propuesta sin revisar que no es segura. */
const rbDanger = r => html`${r.auto && r.auto.c < 0.9 ? html`<small class="rb-auto" title="${t('rb.unreviewed')}">?</small> ` : ''}${
  r.danger ? html`<b class="rb-danger d${r.danger}">${dangerMark(r.danger)}</b> ` : ''}`;
const rbNote = r => r.note ? html` <small class="muted rb-note">${r.note}</small>` : '';
/** CAP como en un roadbook: tres cifras y el signo de grado. */
const cap = r => capText(r.cap);
/** Tiempo desde la salida hasta los km de la casilla a tu media (Vehículo). */
const eta = r => { const v = +S.vehicle?.speed, m = v > 0 ? Math.round(r.km / v * 60) : null; return m == null ? '' : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }; // i18n: no (hora)
/** Columnas: km desde la salida y desde la casilla anterior. */
const TOTAL = [() => t('rb.total'), r => fmt(r.km, 1)], PART = [() => t('rb.partial'), r => r.d ? '+' + fmt(r.d, 1) : ''];
/** Columnas de cada forma: cabecera y celda. */
const COLS = {
  road: [TOTAL, PART], rally: [TOTAL, PART, [() => t('rb.cap'), cap]], time: [[() => t('rb.time'), eta], TOTAL]
};
/** Texto de una casilla como en la tabla: su nombre (o la subida o bajada) y el terreno que sigue (para el papel). */
export const rbLabel = r => `${rbName(r)}${r.terrain && r.terrain !== 'convencional' ? ` → ${TERRAINS[r.terrain]}` : ''}`;
/** Una casilla: las columnas de la forma, icono, nombre y el terreno que sigue. */
const row = (r, cols, cls = '') => html`<tr class="${cls}">${cols.map(([, f]) => html`<td class="num">${f(r)}</td>`)}
  <td class="ic">${r.tulip ? html`<span class="rb-tul">${raw(tulipSvg(r.tulip, 40))}${r.icon}</span>` : r.icon}</td><td>${
    rbDanger(r)}${rbName(r)}${rbNote(r)}${r.terrain && r.terrain !== 'convencional' ? html` <small class="muted">→ ${TERRAINS[r.terrain]}</small>` : ''}</td></tr>`;
/** La tabla entera, en la forma del vehículo; at: km donde estás (la siguiente casilla, marcada) o null; idx: la que viene, si ya se sabe. */
export const rbTable = (rows, at = null, leg = null, idx = null) => {
  const n = idx ?? (at == null ? -1 : nextRow(rows, at, leg)), st = rbStyle(), cols = COLS[st];
  return html`<table class="roadbook rb-${st}"><thead><tr>${cols.map(([h]) => html`<th>${h()}</th>`)}<th></th><th>${t('rb.what')}</th></tr></thead>
    <tbody>${rows.map((r, i) => row(r, cols, i < n ? 'done' : i === n ? 'next' : ''))}</tbody></table>`;
};

/**
 * Dato «Roadbook» de Navegar: la siguiente casilla en grande (a cuántos km), su foto y su nota de voz (de lo marcado al
 * grabar: la ves antes de llegar) y las dos de después; debajo, todas.
 * leg: el tramo, por la ruta; idx: la que viene si ya se sabe (por la pista, rbnav.js); hand: con ◀ ▶ para pasarlas a mano.
 */
export function rbItem(rows, at, leg = null, idx = null, hand = false) {
  if (!rows.length) return '';
  const n = idx ?? nextRow(rows, at, leg), ahead = rows.slice(n, n + RB_SHOW);
  const ctl = hand ? html`<div class="btns rb-hand"><button class="sm" data-act="rbHand" data-d="-1" aria-label="${t('rb.prev')}" ${n ? '' : 'disabled'}>◀</button>
    <button class="sm" data-act="rbHand" data-d="1" aria-label="${t('rb.nextBtn')}" ${n < rows.length ? '' : 'disabled'}>▶</button></div>` : '';
  if (!ahead.length) return html`<div class="drive-rb"><p>🏁 ${t('rb.end')}</p>${ctl}</div>`;
  const [a, ...rest] = ahead, st = rbStyle();
  // en rally, el CAP de la casilla; en bici, cuánto falta a tu media
  const extra = st === 'rally' && a.cap != null ? ` · ${t('rb.cap')} ${cap(a)}` : st === 'time' ? ` · ≈ ${eta({km: Math.max(0, a.km - at)})} h` : ''; // i18n: no (unidad)
  return html`<div class="drive-rb"><div class="rb-next"><small>${t('rb.next')}</small><b>${
    a.tulip ? raw(tulipSvg(a.tulip, 64)) : ''}${a.icon} ${km(Math.max(0, a.km - at))}</b><span>${rbDanger(a)}${rbName(a)}${extra}${rbNote(a)}</span></div>
    ${a.photo || a.audio ? html`<div class="rb-media">${a.photo ? html`<img data-ph="${a.photo}" alt="${t('rb.photo', {n: n + 1})}">` : ''}${
      a.audio ? html`<audio controls preload="none" data-au="${a.audio}" aria-label="${t('rb.voice', {n: n + 1})}"></audio>` : ''}</div>` : ''}
    ${rest.length ? html`<ol class="rb-more">${rest.map(r => html`<li><b>${r.icon} ${km(Math.max(0, r.km - at))}</b> ${rbDanger(r)}${rbName(r)}</li>`)}</ol>` : ''}
    ${ctl}<details class="rb-all"${open ? ' open' : ''}><summary data-act="rbAll">📋 ${t('rb.all', {n: rows.length})}</summary>${open ? allTable(rows, at, leg, idx) : ''}</details></div>`;
}
/**
 * La lista entera en Navegar: por la pista (idx ya sabido) no cambia con cada lectura del GPS, así que se hace una vez
 * por casillas, viñeta que viene y forma (con cientos de casillas y sus dibujos, pesa).
 */
let allMemo = null;
function allTable(rows, at, leg, idx) {
  if (idx == null) return rbTable(rows, at, leg, idx);
  const st = rbStyle();
  if (allMemo?.rows !== rows || allMemo.idx !== idx || allMemo.st !== st) allMemo = {rows, idx, st, h: rbTable(rows, at, leg, idx)};
  return allMemo.h;
}
/** ¿Lista entera abierta en Navegar? (se recuerda mientras dura la sesión). */
let open = false;
on('click', 'rbAll', (el, e) => { e?.preventDefault?.(); open = !open; render(); });
