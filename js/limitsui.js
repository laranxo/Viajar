// Restricciones de la ruta para tu vehículo (js/limits.js) en pantalla: bloque en Ruta con el botón de comprobar y
// la lista por tramo, y la línea de En ruta con las que quedan por delante.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S, scn} from './model.js';
import {legKey} from './geo.js';
import {routeKey} from './sites.js';
import {routeLimits, LIMITS_FORMAT} from './limits.js';
import {updateLimits, limitsProgress} from './osmnet.js';
import {envelope} from './convoy.js';
import {hasEngine} from './vehicles.js';
import {fmt, fmtDec, fdate, toast} from './util.js';
import {link} from './components.js';
import {on, commit, render} from './events.js';
import {compute} from './calc.js';
/** Lo guardado si es de esta ruta (null si no hay o cambió la ruta). */
/** Restricciones guardadas si son de esta ruta (null si no hay o cambió la ruta). */
export const savedLimits = legs => { const L = S.live.limits; return L?.fmt === LIMITS_FORMAT && L.key === routeKey(legs.map(r => r.l), S.live.osrm) ? L : null; };
/** Restricciones de la ruta para el vehículo activo (con convoy, las medidas del más grande). */
export const limitsOf = legs => routeLimits(legs, savedLimits(legs)?.legs, envelope(S.vehicle), legKey);

const ICON = {height: '↕️', width: '↔️', length: '📏', weight: '⚖️', axle: '⚖️', hgv: '🚚', motor: '⛔', '4wd': '🛻'};
/** Una restricción en una línea: qué limita, el límite y lo tuyo. */
export function issueText(x) {
  const m = ['weight', 'axle'].includes(x.kind) ? {limit: fmtDec(x.limit / 1000), mine: fmtDec(x.mine / 1000)} : {limit: fmtDec(x.limit), mine: fmtDec(x.mine)};
  const soft = x.lvl < 2 && ['hgv', '4wd'].includes(x.kind) ? '.soft' : x.tight ? '.tight' : x.load ? '.load' : '';
  return `${ICON[x.kind]} ${t(`lim.${x.kind}${soft}`, m)}`;
}
/** Todas las restricciones de una vía en una línea. */
export const issuesText = x => x.issues.map(issueText).join(' · ');
const osm = id => `https://www.openstreetmap.org/way/${id}`;
const btnText = L => limitsProgress.now ? t('lim.checking', {i: limitsProgress.now.i, n: limitsProgress.now.total}) : L ? t('lim.again') : t('lim.check');
limitsProgress.listeners.add(() => { const b = document.querySelector('[data-act=limitsGet]'); if (b) { b.textContent = btnText(S.live.limits); b.disabled = !!limitsProgress.now; } });

/** Bloque de Ruta: botón, estado y la lista de lo que no vale para el vehículo, tramo a tramo. */
export function limitsView(R) {
  const legs = R.legs.filter(r => r.l.terrain !== 'ferry');
  if (!legs.length) return '';
  const L = savedLimits(R.legs), V = envelope(S.vehicle), list = L ? limitsOf(R.legs) : [];
  const done = L ? legs.filter(r => L.legs[legKey(r.l)]).length : 0;
  return html`<h2>${t('lim.title')} ${hq('ruta.restricciones')}</h2>
  ${!hasEngine(V) ? html`<p class="small muted">${t('lim.bike')}</p>` : html`
  <p class="small muted">${t('lim.yours', {h: fmtDec(+V.height || 0), w: fmtDec(+V.width || 0), l: fmtDec(+V.length || 0), tn: fmtDec(((+V.mma || +V.weight) || 0) / 1000)})}</p>
  <div class="btns"><button class="sm" data-act="limitsGet" ${limitsProgress.now ? 'disabled' : ''}>${btnText(L)}</button></div>
  ${L ? html`<p class="small muted">${t('lim.checked', {n: done, total: legs.length, date: fdate(L.date)})} · ${link(L.url, L.source)}</p>` : ''}
  ${L?.noRoad?.length ? html`<div class="warn small">⚠️ ${t('lim.noRoad', {n: L.noRoad.length})}</div>` : ''}
  ${L && done === legs.length && !list.length ? html`<div class="warn info small">🟢 ${t('lim.none')}</div>` : ''}
  ${list.length ? html`<ul class="dense small">${list.map(x => html`<li class="${x.issues.some(i => i.lvl > 1) ? 'bad' : ''}">${x.issues.map(issueText).join(' · ')} — ${x.name ? html`<b>${x.name}</b>, ` : ''}${t('lim.where', {from: R.legs[x.i].A.name, to: R.legs[x.i].B.name, km: fmt(x.km)})} · ${link(osm(x.id), 'OSM')}</li>`)}</ul>
  <p class="small muted">${t('lim.note')}</p>` : ''}`}`;
}

/** Línea de En ruta: lo que no vale para el vehículo en los próximos km (ahead: km desde donde estás al inicio de cada tramo). */
export function limitsAhead(R, W, kmIn, max = 150) {
  if (!savedLimits(R.legs)) return [];
  let base = -kmIn;
  const start = {};
  R.legs.forEach((r, j) => { if (j >= W) { start[j] = base; base += r.km || 0; } });
  return limitsOf(R.legs).filter(x => x.i >= W && start[x.i] + x.km >= 0 && start[x.i] + x.km <= max).map(x => ({...x, ahead: Math.round(start[x.i] + x.km)}));
}

/** ¿Queda sin comprobar algún tramo por carretera de los próximos max km? (si se cortó la comprobación o no hay vía). */
export function limitsGap(R, W, kmIn, max = 150) {
  const L = savedLimits(R.legs);
  if (!L) return true;
  let base = -kmIn;
  return R.legs.some((r, j) => {
    if (j < W) return false;
    const a = base; base += r.km || 0;
    return a <= max && base >= 0 && r.l.terrain !== 'ferry' && !L.legs[legKey(r.l)];
  });
}

on('click', 'limitsGet', async () => {
  if (!navigator.onLine) return toast(t('site.offline'));
  const run = updateLimits(scn());
  render(); // el botón pasa a «Comprobando…»
  const {error} = await run, n = limitsOf(compute(scn()).legs).length;
  toast(error ? t('lim.error', {error}) : n ? t('lim.done', {n: fmt(n)}) : S.live.limits?.noRoad?.length ? t('lim.noRoad', {n: S.live.limits.noRoad.length}) : t('lim.none'));
  return commit();
});
