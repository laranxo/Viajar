// Fichas de las rutas base (data/rutas.json): de qué va cada ruta, qué ver y sus fuentes, en cada idioma. Lo que se puede
// calcular (km, días, países, terreno, fronteras, ferris y mejor época) no va en la ficha: lo saca la app de sus datos,
// con sus fuentes, y así nunca se queda viejo. Sale en Ruta (bajo «Cargar ruta base») y en el Cuaderno de ruta.
import {html} from './html.js';
import {t, getLang} from './i18n.js';
import {DB, cname, place, baseRoutes} from './model.js';
import {fmt, month, list, today} from './util.js';
import {link} from './components.js';
import {departureMonths, monthScore} from './climate.js';
import {crossings} from './formalities.js';

export const ROUTES_FILE = 'data/rutas.json'; // i18n: no (ruta)
let info = null;
/** Pone en uso las fichas (las leídas o, en las pruebas, unas de ejemplo). */
export const setRouteInfo = x => { info = x?.routes ? x : null; };
/** Lee las fichas: de la red si hay conexión y, si no, la copia que guardó el service worker. */
export async function loadRouteInfo() {
  try { const r = await fetch(ROUTES_FILE); if (r.ok) setRouteInfo(await r.json()); } catch { /* sin fichas: la ruta sigue igual */ }
  return !!info;
}

/** Ruta base de la que salió un escenario: la de su nombre (al crearlo o cargar una ruta base toma el de la ruta), en el
 *  idioma de la app o en español. Sin campo propio en el escenario: así los de antes y los sincronizados no cambian.
 *  Si el usuario le cambia el nombre, deja de tener ficha. */
export function baseRoute(sc) {
  const id = DB.routes.find(r => r.name === sc?.name)?.id || baseRoutes().find(r => r.name === sc?.name)?.id;
  return id ? DB.routes.find(r => r.id === id) : null;
}
/** Texto en el idioma de la app ({es, en, …}), en español si falta. */
const pick = o => o?.[getLang()] || o?.es || '';
/** Ficha de la ruta base de un escenario, o null. */
export const sheetOf = sc => { const r = baseRoute(sc); return r && info?.routes[r.id] ? {r, ...info.routes[r.id]} : null; };

/** Lo que se calcula de la ruta: km por tipo de vía, fronteras, ferris y meses de salida con menos avisos de clima. */
export function routeFacts(R, from = today()) {
  const km = {};
  R.legs.forEach(x => { km[x.l.terrain] = (km[x.l.terrain] || 0) + x.km; });
  const cross = crossings(R.legs), places = R.legs.filter(x => x.l.terrain !== 'ferry').flatMap(x => [x.A, x.B]);
  const months = departureMonths(R.cal, places, from, cname), best = Math.min(...months.map(monthScore));
  return {km, borders: cross.filter(x => x.via === 'tierra').length, ferries: R.legs.filter(x => x.l.terrain === 'ferry').length,
    best: months.filter(x => monthScore(x) === best).map(x => x.m)};
}

/** Ficha de la ruta base del escenario: de qué va, qué ver, cifras calculadas y fuentes. Vacío si no salió de una. */
export function routeSheet(sc, R, help) {
  const s = sheetOf(sc);
  if (!s) return '';
  const F = routeFacts(R), total = Object.values(F.km).reduce((a, b) => a + b, 0) || 1;
  const terr = Object.entries(F.km).filter(([k, v]) => k !== 'ferry' && v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${t(`terrain.${k}`)} ${fmt(v / total * 100)} %`);
  const wv = p => `https://${getLang()}.wikivoyage.org/w/index.php?search=${encodeURIComponent(p.name)}`; // i18n: no (dirección)
  return html`<div class="card sheet"><h3>${t('sheet.title', {name: s.r.name})} ${help}</h3>
    <p>${pick(s.summary)}</p>
    <p class="small"><b>${t('sheet.facts')}:</b> ${terr.join(' · ')}${F.borders ? ` · ${t('sheet.borders', {n: F.borders})}` : ''}${F.ferries ? ` · ${t('sheet.ferries', {n: F.ferries})}` : ''}</p>
    ${F.best.length ? html`<p class="small"><b>${t('sheet.best')}:</b> ${list(F.best.map(month))} <span class="muted">(${t('sheet.bestNote')})</span></p>` : ''}
    ${s.see?.length ? html`<p class="small"><b>${t('sheet.see')}:</b> ${s.see.map((x, i) => { const p = place(x.place);
      return p ? html`${i ? ' · ' : ''}${link(wv(p), p.name)} (${pick(x.what)})` : ''; })}</p>` : ''}
    <p class="small muted">${t('sheet.src')}: ${s.sources.map((x, i) => html`${i ? ' · ' : ''}${link(x.url, x.source_name)}`)} · ${t('sheet.note')}</p></div>`;
}
