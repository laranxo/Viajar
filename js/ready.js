// «Preparar sin conexión» (D-01; antes «¿Listo para desconectar?»): antes de un tramo sin cobertura, una lista que se comprueba sola con lo que
// hace falta guardado en el móvil (mapas y relieve de los países de la ruta, sitios, restricciones, tiempo, cambio
// de moneda, copia, plan de regreso y papeles con foto) y un botón que descarga lo que falta. Sin servidor.
import {html} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {ccur, cname} from './countries.js';
import {fmt, fdate, list, hoursAgo, daysSince} from './util.js';
import {routeMapsState, downloadMap, sumBytes} from './basemap.js';
import {zoneIndex, savedZones, saveZone, routeZones} from './offline.js';
import {sitesFresh} from './sites.js';
import {savedSites, siteCats} from './sitesui.js';
import {savedLimits} from './limitsui.js';
import {legKey} from './geo.js';
import {hasEngine} from './vehicles.js';
import {backupFresh} from './backup.js';
import {updateFx} from './online.js';
import {updateOsmSites, updateLimits} from './osmnet.js';
import {okBig} from './metered.js';
import {updateMeteo} from './weathernet.js';

/** Días que vale el cambio de moneda guardado. */
export const FX_DAYS = 7;
/** Horas que vale el tiempo guardado (la previsión es de 5 días, pero a más de un día pierde mucho). */
export const METEO_HOURS = 24;

/** Monedas de los países de la ruta (sin el euro, que es la base del cambio). */
const routeCurs = crossed => [...new Set(crossed.map(ccur))].filter(c => c !== 'EUR');
const names = cs => list([...new Set(cs)].map(cname));

/**
 * Estado de lo que hace falta sin conexión para la ruta R (compute()): [{k, st, text}], st 'ok', 'warn', 'bad' o
 * 'info' (no imprescindible). maps: routeMapsState(R); zones: [{zone, saved}] del mapa ligero de la ruta.
 * Cuenta todos los países por los que pasa la ruta, también los de paso sin días (B-15).
 */
export function readyItems(R, {maps = [], zones = []} = {}, now = new Date()) {
  const out = [], add = (k, st, text) => out.push({k, st, text});
  // mapa detallado y relieve de cada zona; sin índice publicado (o sin red y sin descargar nada) solo el mapa ligero
  for (const set of ['maps', 'relief']) {
    const zs = maps.filter(x => x[0] === set);
    if (!zs.length) continue;
    const miss = zs.filter(x => !x[3]), countries = x => x.map(([, c, m]) => m.country || c);
    add(set, miss.length ? 'bad' : 'ok', miss.length ? t(`ready.${set}.miss`, {list: names(countries(miss)), mb: fmt(missingBytes(zs) / 1e6)})
      : t(`ready.${set}.ok`, {list: names(countries(zs))}));
  }
  if (zones.length) {
    const miss = zones.filter(z => !z.saved).map(z => z.zone);
    add('zones', miss.length ? (maps.length ? 'warn' : 'bad') : 'ok', miss.length ? t('ready.zones.miss', {list: names(miss)}) : t('ready.zones.ok'));
  }
  const legs = R.legs.map(r => r.l), D = savedSites();
  if (legs.some(l => l.terrain !== 'ferry')) {
    const fresh = !D?.partial && sitesFresh(D, legs, S.live.osrm, siteCats(), now);
    add('sites', fresh ? 'ok' : D ? 'warn' : 'bad', fresh ? t('ready.sites.ok', {n: fmt(D.items.length), date: fdate(D.date)}) : D ? t('ready.sites.old') : t('ready.sites.miss'));
    // restricciones: todos los tramos comprobados (una comprobación cortada guarda solo los que llegaron)
    const L = savedLimits(R.legs), done = L && R.legs.every(r => r.l.terrain === 'ferry' || L.legs[legKey(r.l)]);
    if (hasEngine(S.vehicle)) add('limits', done ? 'ok' : 'warn', done ? t('ready.limits.ok') : t('ready.limits.miss'));
  }
  const M = S.live.meteo, mh = M?.points?.length ? hoursAgo(M.at, now) : null;
  add('meteo', mh !== null && mh < METEO_HOURS ? 'ok' : 'warn', mh === null ? t('ready.meteo.miss')
    : mh < METEO_HOURS ? t('ready.meteo.ok', {date: fdate(M.at, 'when')}) : t('ready.meteo.old', {h: fmt(mh)}));
  const curs = routeCurs(R.crossed), old = curs.filter(c => !S.live.fx[c]?.date || daysSince(S.live.fx[c].date, now) >= FX_DAYS);
  if (curs.length) add('fx', old.length ? 'warn' : 'ok', old.length ? t('ready.fx.old', {list: list(old), d: FX_DAYS}) : t('ready.fx.ok', {list: list(curs)}));
  const B = S.live.backup?.date, bst = !B ? 'bad' : backupFresh(now) ? 'ok' : 'warn';
  add('backup', bst, B ? t(bst === 'ok' ? 'ready.backup.ok' : 'ready.backup.old', {date: fdate(B)}) : t('ready.backup.never'));
  // plan de regreso: solo vale si se envió (cambiar la hora lo deja sin enviar) y la hora no ha pasado
  const P = S.ret, due = P?.due && new Date(P.due) > now;
  add('ret', due && P.sent ? 'ok' : due ? 'warn' : 'info', due && P.sent ? t('ready.ret.ok', {date: fdate(P.due, 'when')}) : due ? t('ready.ret.unsent') : t('ready.ret.miss'));
  const docs = (S.docs || []).filter(d => d.name), photos = docs.filter(d => d.photo || d.files?.length).length;
  if (docs.length) add('docs', photos ? 'ok' : 'info', photos ? t('ready.docs.ok', {n: photos, total: docs.length}) : t('ready.docs.miss'));
  return out;
}

/** Lo que el botón puede descargar: true si alguna casilla de las que se bajan solas no está al día. */
export const canGet = items => items.some(x => x.st !== 'ok' && x.st !== 'info' && x.k !== 'backup');

/** Lo que se espera al índice de mapas publicado; con poca cobertura, el guardado en el móvil (si hay). */
const INDEX_WAIT = 4000;
/** Datos que readyItems necesita y se leen de forma asíncrona: mapas y zonas del mapa ligero de la ruta. */
export async function readyData(R) {
  const [maps, index] = await Promise.all([routeMapsState(R, INDEX_WAIT).catch(() => []), zoneIndex()]);
  return {maps, zones: routeZones(index, R.crossed).map(z => ({...z, saved: savedZones().includes(z.zone)}))};
}

const ICON = {ok: '✅', warn: '⚠️', bad: '❌', info: 'ℹ️'};
/** Lista de comprobaciones, con el botón de descargar lo que falta (bytes: lo que pesan los mapas; busy: lo que dice mientras baja) y el de la copia (que necesita que elijas dónde guardarla). */
export function readyList(items, {busy = '', bytes = 0} = {}) {
  const get = canGet(items), bk = items.find(x => x.k === 'backup')?.st !== 'ok';
  return html`<ul class="dense small">${items.map(x => html`<li class="${x.st === 'bad' ? 'bad' : ''}">${ICON[x.st]} ${x.text}</li>`)}</ul>
  ${get || bk || busy ? html`<div class="btns">${get || busy ? html`<button class="sm pri" data-act="readyGet" ${busy ? 'disabled' : ''}>${
    busy || `⬇ ${t('ready.get')}${bytes ? ` · ${fmt(bytes / 1e6)} MB` : ''}`}</button>` : ''}${bk ? html`<a class="btn sm" href="#ajustes">${t('ready.backup.do')}</a>` : ''}</div>`
    : html`<div class="warn info small">🟢 ${t('ready.all')}</div>`}`;
}

/** Lo que pesan los mapas y el relieve que faltan (maps de readyData). */
export const missingBytes = maps => sumBytes(maps.filter(x => !x[3]).map(x => x[2]));

/**
 * Descarga lo que falta para la ruta (según readyData(R)): mapas y relieve de sus zonas, mapa ligero, sitios, restricciones, tiempo de
 * meteoPts y cambio de moneda. Sigue aunque falle una parte; onStep(texto) cuenta por dónde va. Devuelve los fallos.
 */
export async function getMissing(R, sc, {maps, zones}, meteoPts, onStep = () => {}) {
  const fails = [], step = async (k, fn) => { onStep(t(`ready.step.${k}`)); try { if (await fn() === false) fails.push(k); } catch { fails.push(k); } };
  const items = readyItems(R, {maps, zones}), due = k => items.some(x => x.k === k && x.st !== 'ok');
  for (const [set, c, info] of maps.filter(x => !x[3])) {
    await step(set, () => downloadMap(info, p => onStep(`${t(`ready.step.${set}`)} ${cname(info.country || c)} ${Math.round(p * 100)} %`), set));
  }
  if (due('zones')) await step('zones', async () => { for (const z of zones.filter(z => !z.saved)) await saveZone(z); });
  if (due('sites')) await step('sites', async () => { const r = await updateOsmSites(sc, {ask: okBig}); return !r.error && !r.stop; });
  if (due('limits')) await step('limits', async () => !(await updateLimits(sc)).error);
  if (due('meteo') && meteoPts.length) await step('meteo', () => updateMeteo(meteoPts));
  if (due('fx')) await step('fx', async () => await updateFx() > 0);
  return fails;
}
