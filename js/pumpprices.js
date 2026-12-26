// Precio de cada gasolinera (D-11) en los países que lo publican con permiso para reutilizarlo (PRICE_COUNTRIES), en su moneda.
// Los sube cada día a Hugging Face el workflow Gasolineras (tools/gasolineras.py); los de España se piden al Ministerio, que
// no contesta a los servidores de GitHub. Se bajan solo los países de la ruta al actualizar y se guardan
// en el móvil (IndexedDB, aparte del estado: son miles de puntos), así que sirven también sin conexión.
import * as store from './store.js';
import {net} from './net.js';
import {okBig, bigMobile} from './metered.js';
import {haversine, today} from './util.js';
import {toEur} from './countries.js';
import {pointsAlongLeg, cachedRoute, legKm} from './geo.js';

/** Dónde publica el workflow Gasolineras un archivo por país. */
export const PRICES_URL = 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/gasolineras/';
/** Precios de toda España en el servicio del Ministerio (contesta a la web desde diciembre de 2026) y lo que ocupan (bytes). */
export const ES_URL = 'https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
export const ES_BYTES = 12e6, ES_TIMEOUT = 60e3;
/**
 * Qué se sabe del precio por gasolinera de cada país (revisado el 26-12-2026; el detalle, en docs/DATOS.md). Los usa la app:
 * official (dato y origen oficiales), copy (dato oficial leído de una copia pública) y unofficial. No los usa: banned
 * (publicados, pero sus condiciones o la forma de darlos no lo permiten) y unclear (falta aclarar el permiso o están repartidos).
 */
const KINDS = {official: ['ES', 'FR', 'IT'], copy: ['SI', 'GB'], unofficial: ['IS'],
  banned: ['DE', 'AT', 'PT', 'LT', 'KR'], unclear: ['MX', 'HR', 'CY', 'DK', 'CA']};
/** Clase de un país en KINDS; none si no nos consta que publique sus precios por gasolinera. */
export const priceKind = c => Object.keys(KINDS).find(k => KINDS[k].includes(c)) || 'none';
/** Todas las clases, en el orden en que se cuentan. */
export const PRICE_KINDS = [...Object.keys(KINDS), 'none'];
/** Países con precio por gasolinera en la app. */
export const PRICE_COUNTRIES = [...KINDS.official, ...KINDS.copy, ...KINDS.unofficial];
/** Fuente de cada archivo (su clave src). */
export const PRICE_SRC = {
  miteco_eess: {name: 'Ministerio para la Transición Ecológica – Geoportal de gasolineras', url: 'https://geoportalgasolineras.es/'}, // i18n: no
  prix_carb: {name: 'prix-carburants.gouv.fr – Licence Ouverte 2.0', url: 'https://www.prix-carburants.gouv.fr/'}, // i18n: no
  mimit_carb: {name: 'MIMIT – Osservaprezzi carburanti (IODL 2.0)', url: 'https://carburanti.mise.gov.it/'}, // i18n: no
  goriva_si: {name: 'Vir: goriva.si', url: 'https://goriva.si/'}, // i18n: no
  gasvaktin: {name: 'Gasvaktin (MIT)', url: 'https://gasvaktin.is/'}, // i18n: no
  fuel_finder: {short: 'Fuel Finder (OGL v3.0)', url: 'https://fuelpricetoday.co.uk/data', // i18n: no
    name: 'Contains public sector information licensed under the Open Government Licence v3.0. Data via fuelpricetoday.co.uk'} // i18n: no
};
/** Radio (km) en el que se busca la gasolinera más barata alrededor de un repostaje. */
export const NEAR_KM = 10;
/** De cada trozo de carretera de estos km, la gasolinera más barata puede ser una parada del plan. */
export const ROAD_STEP = 100;
/** Margen (grados) del rectángulo de un tramo en el que se buscan gasolineras: la carretera se aparta de la recta. */
const BOX_PAD = 0.3;
const KEY = c => `prices:${c}`;
const mem = {};

/** Solo filas con sitio y precios de verdad: el archivo llega de fuera. */
const clean = j => Array.isArray(j?.s) ? {date: String(j.date || '').slice(0, 10), src: Object.hasOwn(PRICE_SRC, j.src) ? j.src : '', cur: /^[A-Z]{3}$/.test(j.cur) ? j.cur : 'EUR',
  s: j.s.filter(r => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1]) && [r[2], r[3]].some(Number.isFinite))
    .map(([lat, lon, d, p, name, date]) => [lat, lon, Number.isFinite(d) ? d : null, Number.isFinite(p) ? p : null, String(name || '').slice(0, 60), String(date || '').slice(0, 10)])} : null;

/** La respuesta del Ministerio («1,459», «28/12/2026 9:30:00») con la forma de los archivos de Hugging Face, sin las de venta restringida (R: solo socios). */
export function fromMinistry(j) {
  const n = x => x ? parseFloat(String(x).replace(',', '.')) : NaN, price = x => n(x) > 0.3 && n(x) < 5 ? n(x) : null; // fuera de ahí, un dato mal escrito
  const m = /^(\d+)\/(\d+)\/(\d{4})/.exec(j?.Fecha || ''), date = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : today();
  return {date, src: 'miteco_eess', s: (j?.ListaEESSPrecio || []).filter(x => x['Tipo Venta'] !== 'R').map(x => [n(x['Latitud']), n(x['Longitud (WGS84)']), // i18n: no (campos del servicio)
    price(x['Precio Gasoleo A']), price(x['Precio Gasolina 95 E5']), `${x['Rótulo'] || ''} ${x['Localidad'] || ''}`.trim(), date])}; // i18n: no (campos del servicio)
}

/** Tiempo (ms) sin recibir nada a partir del cual una descarga se da por cortada (net() solo limita lo que tarda en empezar). */
const STALL = 30e3;
/** El JSON de una respuesta, avisando con onStep de los bytes que lleva. Si se queda parada, se corta con un error. */
export async function readJson(r, onStep, stall = STALL) {
  if (!r.body?.getReader) return r.json();
  const rd = r.body.getReader(), parts = [];
  let n = 0, timer;
  const next = () => Promise.race([rd.read(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('stall')), stall); })]) // i18n: no
    .finally(() => clearTimeout(timer));
  try {
    for (let x = await next(); !x.done; x = await next()) { parts.push(x.value); onStep?.(n += x.value.length); }
  } catch (e) { rd.cancel().catch(() => {}); throw e; }
  return new Response(new Blob(parts)).json();
}

/** Archivo de precios de un país. big: se puede bajar algo grande (España); onStep recibe los bytes que lleva. */
async function fetchPrices(c, big, onStep) {
  if (c === 'ES' && big) try {
    const r = await net('prices', ES_URL, {}, ES_TIMEOUT), j = r.ok ? clean(fromMinistry(await readJson(r, onStep))) : null;
    if (j?.s.length) return {...j, got: today()};
  } catch { /* sin respuesta: por si está en Hugging Face */ }
  const r = await net('prices', `${PRICES_URL}${c}.json`);
  const j = r.ok ? clean(await readJson(r)) : null;
  return j && {...j, got: c === 'ES' ? '' : today()}; // el respaldo de España no cuenta como el de hoy: se vuelve a pedir al Ministerio
}

/** Precios guardados de un país ya leídos ({date, src, s}), o undefined si aún no se han leído del móvil. */
export const pricesOf = c => mem[c];

/** Lee del móvil los precios de los países que falten (también si otra pestaña los bajó). true si ha leído alguno (para repintar). */
export async function loadPrices(countries) {
  const todo = [...new Set(countries)].filter(c => PRICE_COUNTRIES.includes(c) && !mem[c]);
  await Promise.all(todo.map(async c => { mem[c] = await store.get(KEY(c)).catch(() => null) ?? null; }));
  return todo.some(c => mem[c]);
}

/**
 * Baja los precios de los países de la ruta que los tengan (uno por país y día). Devuelve {came, failed}: los países que han llegado y los que no. Los de
 * España ocupan mucho: solos, únicamente si se sabe que hay wifi (el iPhone no lo dice); con «Descargar precios» (ask), siempre,
 * y con datos móviles se pregunta antes. onStep(bytes) dice por dónde va España (0 al empezar).
 */
export async function updatePrices(countries, ask = false, onStep) {
  // miles de puntos por país: sin IndexedDB llenarían el localStorage y no se podría guardar el viaje
  const todo = [...new Set(countries)].filter(c => PRICE_COUNTRIES.includes(c));
  if (!await store.native()) return {came: [], failed: todo};
  await loadPrices(todo);
  const need = todo.filter(c => (ask ? mem[c]?.date : mem[c]?.got) !== today()), big = need.includes('ES') && (ask ? okBig(ES_BYTES) : !!navigator.connection?.type && !bigMobile(ES_BYTES));
  if (big) onStep?.(0);
  // a la vez (cada país, de un servidor); el día de la descarga va con los datos, así que no se separan
  const got = await Promise.all(need.map(async c => {
    try {
      const j = await fetchPrices(c, big, onStep);
      // el respaldo puede ser más viejo que lo guardado: no lo pisa y se vuelve a intentar
      if (!j?.s.length || mem[c]?.date > j.date) return false;
      await store.set(KEY(c), j);
      mem[c] = j;
      return true;
    } catch { return false; } // sin red o sin archivo: se queda el guardado
  }));
  return {came: need.filter((_, i) => got[i]), failed: need.filter((_, i) => !got[i])};
}

/** Fuentes de los precios guardados de esos países, para citarlas (las licencias lo piden). */
export const priceSources = countries => [...new Set(countries.map(c => pricesOf(c)?.src).filter(Boolean))].map(k => PRICE_SRC[k]);

/** Índice del precio en cada fila para el combustible del vehículo. */
const col = fuel => fuel === 'gasolina' ? 3 : 2;

/** Euros por unidad de la moneda de un archivo, con el cambio en uso (null si no lo hay: sus precios no se pueden comparar). */
const rate = d => toEur(1, d.cur || 'EUR');
/** El precio de una fila: {eur, local (como en el surtidor), cur}. */
const priceOf = (x, i, d) => ({eur: x[i] * rate(d), local: x[i], cur: d.cur || 'EUR'});

/** Búsquedas ya hechas en cada archivo de precios (miles de filas): el presupuesto repite las mismas muchas veces. */
const found = new WeakMap();
/** La gasolinera más barata a menos de km de un punto, para ese combustible: {name, eur, local, cur, km, date, lat, lon} o null. */
export function cheapestNear(data, at, fuel, km = NEAR_KM) {
  if (!data || !rate(data)) return null;
  const memo = found.get(data) || found.set(data, new Map()).get(data), key = [at.lat, at.lon, fuel, km, rate(data)].join();
  if (!memo.has(key)) memo.set(key, nearest(data, at, fuel, km));
  return memo.get(key);
}
function nearest(data, at, fuel, km) {
  const i = col(fuel), dLat = km / 111;
  let best = null, min = Infinity;
  for (const r of data.s) {
    if (r[i] == null || Math.abs(r[0] - at.lat) > dLat) continue;
    const d = haversine(at, {lat: r[0], lon: r[1]});
    if (d <= km && r[i] < min) min = r[i], best = {name: r[4], ...priceOf(r, i, data), km: d, date: r[5], lat: r[0], lon: r[1]};
  }
  return best;
}

/** Gasolineras con precio de un tramo de compute(), a menos de km del trazado: [{p: {lat, lon, x (su fila), c (país), src, eur, local, cur}, off, along}]. */
function stationsAlong(r, i, km) {
  // un tramo que cruza la frontera pasa por los dos países
  const data = [...new Set([r.A.country, r.B.country])].map(c => ({c, d: pricesOf(c)})).filter(x => x.d && rate(x.d));
  if (!data.length) return [];
  // rectángulo del tramo con margen para las curvas de la carretera; solo lo de dentro se mide contra el trazado
  const line = cachedRoute(r.l)?.geom || [], lat = [r.A.lat, r.B.lat], lon = [r.A.lon, r.B.lon];
  for (const [x, y] of line) { lat.push(y); lon.push(x); }
  const edge = (xs, f) => xs.reduce((a, b) => f(a, b)); // sin Math.min(...xs): un trazado largo desborda en Safari
  const s = edge(lat, Math.min) - BOX_PAD, n = edge(lat, Math.max) + BOX_PAD, w = edge(lon, Math.min) - BOX_PAD, e = edge(lon, Math.max) + BOX_PAD;
  return pointsAlongLeg(r.l, data.flatMap(({c, d}) => d.s.filter(x => x[i] != null && x[0] > s && x[0] < n && x[1] > w && x[1] < e)
    .map(x => ({lat: x[0], lon: x[1], x, c, src: d.src, ...priceOf(x, i, d)}))), km);
}

/** Gasolineras con precio a menos de km del trazado de los tramos (para el Mapa), con el precio de ese combustible. */
export function pricesAlong(legs, fuel, km = 3) {
  const i = col(fuel);
  return legs.flatMap(r => stationsAlong(r, i, km).map(({p}) => ({lat: p.lat, lon: p.lon, name: p.x[4], eur: p.eur, local: p.local, cur: p.cur, date: p.x[5], src: p.src, c: p.c})));
}

/** Clave de una gasolinera de carretera donde no se quiere repostar (S.settings.fuelSkip): lleva el sitio y el nombre, para enseñarla sin buscarla. */
const roadId = p => `g:${p.lat},${p.lon},${p.x[4]}`;
/** La gasolinera de una clave de roadId ({id, name, lat, lon}), o undefined si no lo es. */
export function roadPlace(k) {
  const m = /^g:(-?[\d.]+),(-?[\d.]+),(.*)$/.exec(k);
  return m ? {id: k, lat: +m[1], lon: +m[2], name: m[3], road: true} : undefined;
}

/** Lo ya buscado en cada trazado: el plan y sus comparaciones lo piden muchas veces. */
const roads = new WeakMap();
/**
 * Posibles paradas dentro de un tramo: la más barata de cada ROAD_STEP km a menos de near km de la carretera; las de
 * skip (Set de países y claves), solo donde no hay otra: el plan las usa si no se llega sin ellas. counted: si se reposta en su salida y en su llegada; las de cerca de ellas ya cuentan allí.
 * Sin trazado real no se sabe por dónde pasa la carretera: ninguna. Devuelve [{place, at (km desde el inicio), station}], por orden.
 */
export function roadStops(r, fuel, near, skip, counted) {
  const geom = cachedRoute(r.l)?.geom;
  if (!geom?.length || !(r.km > 0)) return [];
  const memo = roads.get(geom) || roads.set(geom, new Map()).get(geom), data = [r.A.country, r.B.country].map(c => pricesOf(c));
  const key = [r.l.a, r.km, fuel, near, counted, ...data.map(d => d && rate(d)), ...skip].join('|');
  const was = memo.get(key);
  if (was && was.data.every((d, k) => d === data[k])) return was.out;
  const i = col(fuel), best = [], scale = r.km / (legKm(r.l).km || r.km);
  const mine = (pl, p) => pl.country === p.c && haversine(pl, p) <= near; // la búsqueda de ese lugar ya la encuentra
  for (const {p, off, along} of stationsAlong(r, i, near)) {
    const at = along * scale, k = Math.floor(at / ROAD_STEP), id = roadId(p);
    if ((counted[0] && mine(r.A, p)) || (counted[1] && mine(r.B, p))) continue;
    const avoid = skip.has(p.c) || skip.has(id), was = best[k];
    if (was && (was.avoid === avoid ? was.station.eur <= p.eur : avoid)) continue;
    best[k] = {at, avoid, place: {...roadPlace(id), country: p.c}, station: {name: p.x[4], eur: p.eur, local: p.local, cur: p.cur, km: off, date: p.x[5], lat: p.lat, lon: p.lon}};
  }
  const out = best.filter(Boolean);
  memo.set(key, {data, out});
  return out;
}
