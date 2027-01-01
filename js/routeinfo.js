// Fichas de las rutas base (data/rutas.json): de qué va cada ruta, qué ver y sus fuentes, en cada idioma. Lo que se puede
// calcular (km, días, países, terreno, fronteras, ferris y mejor época) no va en la ficha: lo saca la app de sus datos,
// con sus fuentes, y así nunca se queda viejo. Sale en Ruta (bajo «Cargar ruta base») y en el Cuaderno de ruta.
// La ficha pintada está en js/routeinfoui.js y la descarga en js/online.js (loadRouteInfo).
import {DB, baseRoutes} from './model.js';
import {getLang} from './i18n.js';
import {cname} from './countries.js';
import {today} from './util.js';
import {departureMonths, monthScore} from './climate.js';
import {crossings} from './formalities.js';

export const ROUTES_FILE = 'data/rutas.json'; // i18n: no (ruta)
let info = null;
/** Pone en uso las fichas (las leídas o, en las pruebas, unas de ejemplo). */
export const setRouteInfo = x => { info = x?.routes ? x : null; };
/** true si hay fichas en uso. */
export const hasRouteInfo = () => !!info;

/** Ruta base de la que salió un escenario: sc.base (lo pone js/fitdays.js y sigue aunque le cambies el nombre) o, en los
 *  de antes que no lo tienen, la de su nombre en el idioma de la app o en español. */
export function baseRoute(sc) {
  const id = sc?.base || DB.routes.find(r => r.name === sc?.name)?.id || baseRoutes().find(r => r.name === sc?.name)?.id;
  return DB.routes.find(r => r.id === id) || null;
}
/** Ficha de la ruta base de un escenario, o null. */
export const sheetOf = sc => { const r = baseRoute(sc); return r && info?.routes[r.id] ? {r, ...info.routes[r.id]} : null; };

/** Texto de una ficha ({es, en, …}) en el idioma de la app, en español si falta. */
export const inLang = o => o?.[getLang()] || o?.es || '';
/** Temporada de la ruta base de un escenario, si solo tiene sentido en unos meses (esquí): {months, note}, o null. */
export const seasonOf = sc => { const s = sheetOf(sc)?.season; return s ? {months: s.months, note: inLang(s.note)} : null; };

/** Lo que se calcula de la ruta: km por tipo de vía, fronteras, ferris y meses de salida con menos avisos de clima. */
export function routeFacts(R, from = today()) {
  const km = {};
  R.legs.forEach(x => { km[x.l.terrain] = (km[x.l.terrain] || 0) + x.km; });
  const cross = crossings(R.legs), places = R.legs.filter(x => x.l.terrain !== 'ferry').flatMap(x => [x.A, x.B]);
  const months = departureMonths(R.cal, places, from, cname), best = Math.min(...months.map(monthScore));
  return {km, borders: cross.filter(x => x.via === 'tierra').length, ferries: R.legs.filter(x => x.l.terrain === 'ferry').length,
    best: months.filter(x => monthScore(x) === best).map(x => x.m)};
}
