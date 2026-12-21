// «🚦 ¿Apta para mi vehículo?» (fase 2 de las ideas de apps 4x4 y moto, Manu 2026-12-21; la lógica, en js/fit.js): en
// Mapa › Mapas y pistas, cada pista dice cuántos km son aptos, dudosos o no aptos para tu vehículo y por qué; en el mapa,
// los trozos dudosos y no aptos van en ámbar y rojo sobre la pista; en Navegar, el siguiente por delante. Usa los
// caminos de OpenStreetMap que se descargan una vez con conexión (los mismos del roadbook) y después va sin conexión.
import {t} from './i18n.js';
import {html} from './html.js';
import {S} from './model.js';
import {on} from './events.js';
import {esc, fmt, fmtDec, fdate, toast} from './util.js';
import {trackFit, fitAhead, partLines, FIT_SRC} from './fit.js';
import {prepare} from './follow.js';
import {convoyOthers} from './convoy.js';
import {vtype} from './vehicles.js';
import {osmOf, loadOsm, osmLoading} from './roadbookui.js';
import {issueText} from './limitsui.js';
import {link} from './components.js';

/** Aptitud guardada por pista (se rehace si cambian los caminos o el vehículo). */
const memo = new WeakMap();
/** Aptitud de la pista ly para tu vehículo (con convoy, lo peor de todos en cada trozo): {parts, km} o null sin caminos descargados. */
export function fitOf(ly) {
  const o = osmOf(ly);
  if (!o?.ways) return null;
  const Vs = [S.vehicle, ...convoyOthers()], sig = JSON.stringify(Vs), m = memo.get(o);
  if (m?.sig === sig) return m.F;
  const F = trackFit(o.ways, Vs, prepare(ly).total);
  memo.set(o, {sig, F});
  return F;
}

/** Color de cada nivel en el mapa y en la lista: dudoso ámbar, no apto rojo, sin dato gris (apto no se pinta). */
export const FIT_COLOR = {1: '#e8a317', 2: '#d62828', '-1': '#8a8577'};
const ICON = {0: '🟢', 1: '🟡', 2: '🔴', '-1': '⚪'};
const SMOOTH_TXT = k => t(`fit.sm.${k}`), TRACK_TXT = k => t(`fit.tt.${k}`);
/** Por qué un trozo es dudoso o no apto, en una línea. */
export function whyText(why) {
  return why.map(x => x.kind === 'smooth' ? `🪨 ${t('fit.why.smooth', {v: SMOOTH_TXT(x.v)})}` : x.kind === 'track' ? `🟫 ${t('fit.why.track', {v: TRACK_TXT(x.v)})}`
    : x.kind === 'width' ? `↔️ ${t('fit.why.width', {limit: fmtDec(x.limit), mine: fmtDec(x.mine)})}` : x.kind === 'path' ? `🥾 ${t('fit.why.path')}`
      : x.kind === 'nodata' ? t('fit.why.nodata') : issueText(x)).join(' · ');
}

/** Línea de una pista en Mapas y pistas: el resumen para tu vehículo y sus trozos, o el botón para comprobarlo. */
export function fitLine(ly, i) {
  if (!ly.lines?.length || ly.recOn) return '';
  const busy = osmLoading(), F = fitOf(ly), v = vtype(S.vehicle);
  if (busy?.ly === ly) return html`<p class="small fitl">⏳ ${t('rb.osm.busy', {i: busy.i, n: busy.n})}</p>`;
  const btn = html`<button class="sm" data-act="fitGet" data-i="${i}" ${busy ? 'disabled' : ''}>🚦 ${F ? t('fit.again') : osmOf(ly) ? t('fit.update') : t('fit.check')}</button>`;
  if (!F) return html`<p class="small fitl">${btn}</p>`;
  const k = F.km, bad = F.parts.filter(p => p.lvl !== 0);
  const chips = [[0, k.ok], [1, k.doubt], [2, k.no], [-1, k.nodata]].filter(([, km]) => km >= 0.05)
    .map(([l, km]) => `${ICON[l]} ${t(`fit.lvl.${l < 0 ? 'nodata' : l}`, {km: fmt(km, km < 10 ? 1 : 0)})}`);
  if (k.none >= 0.05) chips.push(t('fit.none', {km: fmt(k.none, k.none < 10 ? 1 : 0)}));
  return html`<details class="fitl"><summary class="small">🚦 ${t('fit.for', {v: `${v.icon} ${v.label}`})}: ${chips.join(' · ')}</summary>
    ${bad.length ? html`<ul class="small fitparts">${bad.map(p => html`<li>${ICON[p.lvl]} ${t('fit.km', {a: fmt(p.from, 1), b: fmt(p.to, 1)})}: ${whyText(p.why)}</li>`)}</ul>` : ''}
    <p class="small muted">${t('fit.note')} ${FIT_SRC.map((s, k) => html`${k ? ' · ' : ''}${link(s.url, s.name)}`)} (${fdate(osmOf(ly).date)}).</p>${btn}</details>`;
}

/** Trozos dudosos, no aptos y sin dato de las pistas que se ven, sobre ellas en el mapa (L: Leaflet; group: su capa). */
export function fitDraw(L, group, ly, toLatLng) {
  const F = !ly.hide && fitOf(ly);
  if (!F) return;
  const T = prepare(ly);
  for (const p of F.parts) {
    if (p.lvl === 0) continue;
    const tip = `${t('fit.km', {a: fmt(p.from, 1), b: fmt(p.to, 1)})}: ${whyText(p.why)}`;
    for (const pts of partLines(T, p.from, p.to)) {
      group.addLayer(L.polyline(toLatLng(pts), {color: FIT_COLOR[p.lvl], weight: 6, opacity: .9, dashArray: p.lvl < 0 ? '4 6' : null}).bindTooltip(esc(tip)));
    }
  }
}

/** En Navegar, por la pista que sigues (st: dónde estás en ella): el siguiente trozo dudoso o no apto por delante (o en el que estás), en una línea. */
export function fitNext(ly, st) {
  if (st.wrong) return ''; // al revés, lo que tiene más km queda detrás
  const along = st.along, F = fitOf(ly), p = F && fitAhead(F.parts.filter(x => x.lvl > 0), along);
  if (!p) return '';
  const where = p.from <= along ? t('fit.here') : t('fit.in', {km: fmt(p.from - along, p.from - along < 10 ? 1 : 0)});
  return html`<div class="warn${p.lvl > 1 ? ' bad' : ''}">${ICON[p.lvl]} ${p.lvl > 1 ? t('fit.next.no', {where}) : t('fit.next.doubt', {where})}: ${whyText(p.why)}</div>`;
}

on('click', 'fitGet', async el => {
  const ly = S.layers[+el.dataset.i];
  if (!navigator.onLine) return toast(t('fit.offline'));
  if (await loadOsm(ly)) toast(t('fit.done'));
});
