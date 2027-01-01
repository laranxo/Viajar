// Restricciones de la ruta para tu vehículo (js/limits.js) en pantalla: bloque en Ruta con el botón de comprobar y
// la lista por tramo, y la línea de En ruta con las que quedan por delante. En bici o a pie, el mismo botón da el tipo
// de camino de cada tramo (js/paths.js).
import {html} from './html.js';
import {t} from './i18n.js';
import {missing, hq, ans} from './helpitems.js';
import {S, scn} from './model.js';
import {legKey} from './geo.js';
import {routeKey} from './sites.js';
import {routeLimits, LIMITS_FORMAT} from './limits.js';
import {addPaths, PATHS_FORMAT, SURFACE_SRC, SAC_SRC} from './paths.js';
import {updateLimits, limitsProgress} from './osmnet.js';
import {envelope} from './convoy.js';
import {hasEngine, routeProfile} from './vehicles.js';
import {fmt, fmtDec, fdate, toast} from './util.js';
import {link} from './components.js';
import {on, commit, render} from './events.js';
import {compute} from './calc.js';
/** Lo guardado en S.live[slot] si es de esta ruta y de este formato (null si no hay o cambió la ruta). */
const saved = (slot, fmt) => legs => { const L = S.live[slot]; return L?.fmt === fmt && L.key === routeKey(legs.map(r => r.l), S.live.osrm) ? L : null; };
/** Restricciones guardadas si son de esta ruta. */
export const savedLimits = saved('limits', LIMITS_FORMAT);
const sameRoute = saved('paths', PATHS_FORMAT);
/** Tipo de camino guardado si es de esta ruta y de esta forma de viajar (en bici y a pie se va por vías distintas). */
export const savedPaths = legs => { const L = sameRoute(legs); return L?.prof === routeProfile(S.vehicle) ? L : null; };
/** Restricciones de la ruta para el vehículo activo (con convoy, las medidas del más grande). */
export const limitsOf = legs => routeLimits(legs, savedLimits(legs)?.legs, envelope(S.vehicle), legKey);

const ICON = {height: '↕️', width: '↔️', length: '📏', weight: '⚖️', axle: '⚖️', hgv: '🚚', motor: '⛔', '4wd': '🛻', ford: '🌊'};
/** Clave del texto de un vado: más hondo que tu vadeo, justo, con profundidad pero sin tu vadeo, o sin profundidad. */
const fordKey = x => x.lvl > 1 ? '' : x.tight ? '.tight' : x.limit != null ? '.depth' : '.soft';
/** Una restricción en una línea: qué limita, el límite y lo tuyo. */
export function issueText(x) {
  const m = ['weight', 'axle'].includes(x.kind) ? {limit: fmtDec(x.limit / 1000), mine: fmtDec(x.mine / 1000)} : {limit: fmtDec(x.limit), mine: fmtDec(x.mine)};
  const soft = x.kind === 'ford' ? fordKey(x) : x.lvl < 2 && ['hgv', '4wd'].includes(x.kind) ? '.soft' : x.tight ? '.tight' : x.load ? '.load' : '';
  return `${ICON[x.kind]} ${t(`lim.${x.kind}${soft}`, m)}`;
}
/** Todas las restricciones de una vía en una línea. */
export const issuesText = x => x.issues.map(issueText).join(' · ');
const osm = x => `https://www.openstreetmap.org/${x.node ? 'node' : 'way'}/${x.id}`;
const btnText = (L, k = 'lim') => limitsProgress.now ? t('lim.checking', {i: limitsProgress.now.i, n: limitsProgress.now.total}) : L ? t(`${k}.again`) : t(`${k}.check`);
limitsProgress.listeners.add(() => {
  const b = document.querySelector('[data-act=limitsGet]'), engine = hasEngine(S.vehicle);
  if (b) { b.textContent = btnText(S.live[engine ? 'limits' : 'paths'], engine ? 'lim' : 'paths'); b.disabled = !!limitsProgress.now; }
});
/** Km de cada tipo de camino en una línea («🛣️ 12 km de asfalto · 🟫 3 km de tierra»), sin los que no hay. */
const PATH_ICON = {asfalto: '🛣️', tierra: '🟫', sendero: '🥾'};
const pathLine = P => Object.keys(PATH_ICON).filter(k => P[k] >= 0.5).map(k => `${PATH_ICON[k]} ${t(`paths.${k}`, {km: fmt(P[k])})}`).join(' · ') +
  (P.sac ? ` · ${t('paths.sac', {n: P.sac})}` : '');

/** Bloque de Ruta en bici o a pie: tipo de camino de cada tramo y del total (km de asfalto, tierra y sendero). */
function pathsView(R, legs) {
  const L = savedPaths(R.legs), have = L ? legs.filter(r => L.legs[legKey(r.l)]) : [], tot = addPaths(have.map(r => L.legs[legKey(r.l)]));
  return html`<h2>${t('paths.title')} ${hq('ruta.camino')}${ans(have.length ? `${fmt(tot.asfalto + tot.tierra + tot.sendero)} km` : t('fold.a.unchecked'))}</h2>
  ${checkHead(L, have.length, legs.length, 'paths', [SURFACE_SRC, SAC_SRC])}
  ${have.length ? html`<p><b>${t('paths.total')}</b> ${pathLine(tot)}</p>
  <ul class="dense small">${have.map(r => html`<li>${r.A.name} → ${r.B.name}: ${pathLine(L.legs[legKey(r.l)])}</li>`)}</ul>
  ${tot.guess >= 1 ? html`<p class="small muted">${t('paths.guess', {km: fmt(tot.guess)})}</p>` : ''}` : ''}`;
}

/** Botón «Comprobar», cuántos tramos van comprobados (con sus fuentes) y los tramos sin carretera: común a restricciones y caminos. */
function checkHead(L, done, total, key, srcs = []) {
  return html`<div class="btns"><button class="sm" data-act="limitsGet" ${limitsProgress.now ? 'disabled' : ''}>${btnText(L, key)}</button></div>
  ${L ? html`<p class="small muted">${t('lim.checked', {n: done, total, date: fdate(L.date)})} · ${
    [{url: L.url, name: L.source}, ...srcs].map((x, i) => html`${i ? ' · ' : ''}${link(x.url, x.name)}`)}${L.data ? ' · ' + t('site.dataDate', {date: fdate(L.data)}) : ''}</p>` : ''}
  ${L?.noRoad?.length ? html`<div class="warn small">⚠️ ${t('lim.noRoad', {n: L.noRoad.length})}</div>` : ''}`;
}

/** Bloque de Ruta: botón, estado y la lista de lo que no vale para el vehículo, tramo a tramo (sin motor, el tipo de camino). */
export function limitsView(R) {
  const legs = R.legs.filter(r => r.l.terrain !== 'ferry');
  if (!legs.length) return missing(hasEngine(S.vehicle) ? 'ruta.restricciones' : 'ruta.camino', t('need.route'));
  if (!hasEngine(S.vehicle)) return pathsView(R, legs);
  const L = savedLimits(R.legs), V = envelope(S.vehicle), list = L ? limitsOf(R.legs) : [];
  const done = L ? legs.filter(r => L.legs[legKey(r.l)]).length : 0;
  return html`<h2>${t('lim.title')} ${hq('ruta.restricciones')}${ans(!L || done < legs.length ? t('fold.a.unchecked') : list.length ? fmt(list.length) : '✅')}</h2>
  <p class="small muted">${t('lim.yours', {h: fmtDec(+V.height || 0), w: fmtDec(+V.width || 0), l: fmtDec(+V.length || 0), tn: fmtDec(((+V.mma || +V.weight) || 0) / 1000)})}</p>
  ${checkHead(L, done, legs.length)}
  ${L && done === legs.length && !list.length ? html`<div class="warn info small">🟢 ${t('lim.none')}</div>` : ''}
  ${list.length ? html`<ul class="dense small">${list.map(x => html`<li class="${x.issues.some(i => i.lvl > 1) ? 'bad' : ''}">${x.issues.map(issueText).join(' · ')} — ${x.name ? html`<b>${x.name}</b>, ` : ''}${t('lim.where', {from: R.legs[x.i].A.name, to: R.legs[x.i].B.name, km: fmt(x.km)})} · ${link(osm(x), 'OSM')}</li>`)}</ul>
  <p class="small muted">${t('lim.note')}</p>` : ''}`;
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
  const {error} = await run, engine = hasEngine(S.vehicle), n = engine ? limitsOf(compute(scn()).legs).length : 0;
  const noRoad = S.live[engine ? 'limits' : 'paths']?.noRoad?.length;
  toast(error ? t('lim.error', {error}) : n ? t('lim.done', {n: fmt(n)}) : noRoad ? t('lim.noRoad', {n: noRoad}) : engine ? t('lim.none') : t('paths.done'));
  return commit();
});
