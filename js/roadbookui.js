// Roadbook en pantalla (fase 6): en Navegar, las siguientes casillas en grande; en Mapa › 📋 Roadbook, la lista entera
// para mirarla o imprimirla. Las casillas salen de js/roadbook.js.
import {html, raw} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {TERRAINS} from './defaults.js';
import {on, render, commit} from './events.js';
import {fmt, fdate, today, toast} from './util.js';
import {imperial} from './units.js';
import {trackOsm} from './osmnet.js';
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
/** Descarga de caminos de OSM en marcha (ver loadOsm). */
let osmBusy = null;
/**
 * Descarga (con conexión, por partes) los caminos de OpenStreetMap junto a la pista ly y los guarda con ella (ly.rbOsm):
 * los usan el generador del roadbook y «¿Apta para mi vehículo?» (js/fitui.js). Devuelve true si se guardaron.
 */
export async function loadOsm(ly) {
  if (!ly || osmBusy) return false;
  const sig = rbSig(ly.lines);
  osmBusy = {i: 0, n: 1, ly}; render();
  const {value, error} = await trackOsm(prepare(ly), (i, n) => { osmBusy = {i, n, ly}; render(); });
  osmBusy = null;
  if (error) { toast(t('rb.osm.fail', {error})); render(); return false; }
  if (rbSig(ly.lines) !== sig) { render(); return false; } // la pista cambió mientras: no vale
  ly.rbOsm = {sig, date: today(), ...value};
  await commit();
  return true;
}
/** La descarga de caminos en marcha ({i, n, ly}: parte i de n de la pista ly) o null. */
export const osmLoading = () => osmBusy;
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
    const o = osmOf(ly); // en rally (4x4 y moto), cada casilla con el dibujo de su cruce: el tuyo o el de la pista
    return rows.map(r => ({...r, tulip: r.tul || tulipOf(P, r.km, o)}));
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
/** Peligro (! a !!!) y nota de una viñeta de tu roadbook; «?» si es una propuesta sin revisar que no es segura; ✔ si la comprobaste. */
const rbDanger = r => html`${r.auto && r.auto.c < 0.9 ? html`<small class="rb-auto" title="${t('rb.unreviewed')}">?</small> ` : ''}${
  r.ok ? html`<small class="rb-ok" title="${t('rb.checked', {date: fdate(r.ok)})}">✔</small> ` : ''}${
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
  const hb = hand && [html`<button class="sm" data-act="rbHand" data-d="-1" aria-label="${t('rb.prev')}" ${n ? '' : 'disabled'}>◀</button>`,
    html`<button class="sm" data-act="rbHand" data-d="1" aria-label="${t('rb.nextBtn')}" ${n < rows.length ? '' : 'disabled'}>▶</button>`];
  const ctl = hb ? html`<div class="btns rb-hand">${hb}</div>` : '';
  if (!ahead.length) return html`<div class="drive-rb"><p>🏁 ${t('rb.end')}</p>${ctl}</div>`;
  const st = rbStyle();
  if (st === 'rally') return rbRally(rows, n, at, hb, leg, idx);
  const [a, ...rest] = ahead;
  // en rally, el CAP de la casilla; en bici, cuánto falta a tu media
  const extra = st === 'rally' && a.cap != null ? ` · ${t('rb.cap')} ${cap(a)}` : st === 'time' && at != null ? ` · ≈ ${eta({km: Math.max(0, a.km - at)})} h` : ''; // i18n: no (unidad)
  return html`<div class="drive-rb"><div class="rb-next"><small>${t('rb.next')}</small><b>${
    a.tulip ? raw(tulipSvg(a.tulip, 64)) : ''}${a.icon} ${toKm(a, at)}</b><span>${rbDanger(a)}${rbName(a)}${extra}${rbNote(a)}</span></div>
    ${media(a, n)}
    ${rest.length ? html`<ol class="rb-more">${rest.map(r => html`<li><b>${r.icon} ${toKm(r, at)}</b> ${rbDanger(r)}${rbName(r)}</li>`)}</ol>` : ''}
    ${ctl}<details class="rb-all"${open ? ' open' : ''}><summary data-act="rbAll">📋 ${t('rb.all', {n: rows.length})}</summary>${open ? allTable(rows, at, leg, idx) : ''}</details></div>`;
}
/** Km hasta la casilla r desde at («— km» si no se sabe dónde estás en la pista: lejos y sin haber pasado por ella). */
const toKm = (r, at) => at == null ? '— km' : km(Math.max(0, r.km - at)); // i18n: no (unidad)
/** Km como en un roadbook de rally: dos decimales («0,28», «12,40»); en millas si se eligen (sin unidad al lado: se convierte aquí). */
const rk = v => fmt(Math.max(0, imperial(S.settings) ? v / 1.609344 : v), 2);
/** La unidad de rk. */
const rkU = () => imperial(S.settings) ? 'mi' : 'km'; // i18n: no (unidad)
/** Partes de las viñetas grandes que eliges ver (Ajustes › Modo conducción); de serie, todas menos las coordenadas. */
export const RB_PARTS = ['num', 'part', 'tulip', 'text', 'note', 'cap', 'coord', 'to', 'past'];
/** Partes que escondes (un conjunto). */
export const rbHide = () => new Set(Array.isArray(S.settings.rbHide) ? S.settings.rbHide.filter(x => RB_PARTS.includes(x)) : ['coord']);
/** Cuántas viñetas grandes se ven a la vez (las que vienen). */
export const RB_COUNTS = [1, 2, 3, 4];
/** Las que eliges (de serie, 3). */
export const rbCount = () => RB_COUNTS.includes(S.settings.rbCount) ? S.settings.rbCount : RB_SHOW;
/** Coordenadas como en un roadbook de rally: grados y minutos con tres decimales (041°27.170'N). */
const ll = (v, p, n) => { const a = Math.abs(v), d = Math.floor(a); return `${String(d).padStart(n, '0')}°${((a - d) * 60).toFixed(3).padStart(6, '0')}'${p[v < 0 ? 1 : 0]}`; }; // i18n: no
/** Latitud y longitud de una viñeta así. */
export const rallyLL = r => `${ll(r.lat, 'NS', 2)} ${ll(r.lon, 'EW', 3)}`;
/** Una viñeta de rally: km total en grande con su número y el parcial en recuadro, el dibujo del cruce, el texto y el CAP. */
const card = (r, i, cls, h) => html`<li class="rb-card ${cls}"><div class="rb-km"><b style="--n:${rk(r.km).length}">${rk(r.km)}</b>${h.has('num') ? '' : html`<span class="rb-num">${i + 1}</span>`}${
  r.d && !h.has('part') ? html`<span class="rb-part">${rk(r.d)}</span>` : ''}</div>
  ${h.has('tulip') ? '' : html`<div class="rb-tul">${r.tulip ? raw(tulipSvg(r.tulip, 120)) : html`<span class="rb-ic">${r.icon}</span>`}</div>`}
  <div class="rb-txt"><span>${h.has('tulip') || r.tulip ? r.icon + ' ' : ''}${rbDanger(r)}${h.has('text') ? '' : rbName(r)}${h.has('note') ? '' : rbNote(r)}</span>${
    r.cap != null && !h.has('cap') ? html`<span class="rb-capb">${cap(r)}</span>` : ''}${
    r.lat != null && !h.has('coord') ? html`<small class="rb-ll">${rallyLL(r)}</small>` : ''}</div></li>`;
/**
 * Navegar en moto y 4x4, como un roadbook de rally (DMD2; Manu 2026-12-21: «viñetas mucho más grandes»): la que acabas
 * de pasar, atenuada, y las que vienen en tarjetas grandes; debajo, a cuántos km está la próxima. Qué partes se ven y
 * cuántas viñetas, a tu gusto (Ajustes › Modo conducción).
 */
function rbRally(rows, n, at, hb, leg, idx) {
  const h = rbHide(), a = rows[n], from = h.has('past') ? n : Math.max(0, n - 1), shown = rows.slice(from, n + rbCount());
  // ◀ ▶ (pasar la viñeta a mano) van a los lados de «Siguiente casilla»: así no se confunden con Anterior y Llegué (las paradas)
  const to = h.has('to') ? (hb ? html`<div class="btns rb-hand">${hb}</div>` : '')
    : html`<div class="rb-to">${hb ? hb[0] : ''}<small>${t('rb.next')}</small><b>${at == null ? '—' : rk(a.km - at)}</b><small>${rkU()}</small>${hb ? hb[1] : ''}</div>`;
  return html`<div class="drive-rb rb-rally${h.has('tulip') ? ' no-tul' : ''}"><ol class="rb-cards">${
    shown.map((r, k) => card(r, from + k, from + k < n ? 'done' : from + k === n ? 'next' : '', h))}</ol>
    ${to}${media(a, n)}<details class="rb-all"${open ? ' open' : ''}><summary data-act="rbAll">📋 ${t('rb.all', {n: rows.length})}</summary>${
  open ? allTable(rows, at, leg, idx) : ''}</details></div>`;
}
/** Foto y nota de voz de una viñeta (de lo marcado al grabar: la ves antes de llegar). */
const media = (a, n) => a.photo || a.audio ? html`<div class="rb-media">${a.photo ? html`<img data-ph="${a.photo}" alt="${t('rb.photo', {n: n + 1})}">` : ''}${
  a.audio ? html`<audio controls preload="none" data-au="${a.audio}" aria-label="${t('rb.voice', {n: n + 1})}"></audio>` : ''}</div>` : '';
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
