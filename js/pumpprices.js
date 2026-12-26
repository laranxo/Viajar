// Precio de cada gasolinera de España, Francia e Italia (D-11): datos abiertos oficiales que el workflow Gasolineras
// sube cada día a Hugging Face (tools/gasolineras.py). Se bajan solo los países de la ruta al actualizar y se guardan
// en el móvil (IndexedDB, aparte del estado: son miles de puntos), así que sirven también sin conexión.
import * as store from './store.js';
import {net} from './net.js';
import {haversine, today} from './util.js';
import {pointsAlongLeg} from './geo.js';

/** Dónde publica el workflow Gasolineras un archivo por país. */
export const PRICES_URL = 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/gasolineras/';
/** Países con precio por gasolinera en datos abiertos que se pueden reutilizar. */
export const PRICE_COUNTRIES = ['ES', 'FR', 'IT'];
/** Fuente oficial de cada archivo (su clave src). */
export const PRICE_SRC = {
  miteco_eess: {name: 'Ministerio para la Transición Ecológica – Geoportal de gasolineras', url: 'https://geoportalgasolineras.es/'}, // i18n: no
  prix_carb: {name: 'prix-carburants.gouv.fr – Licence Ouverte 2.0', url: 'https://www.prix-carburants.gouv.fr/'}, // i18n: no
  mimit_carb: {name: 'MIMIT – Osservaprezzi carburanti (IODL 2.0)', url: 'https://carburanti.mise.gov.it/'} // i18n: no
};
/** Radio (km) en el que se busca la gasolinera más barata alrededor de un repostaje. */
export const NEAR_KM = 15;
/** Margen (grados) del rectángulo de un tramo en el que se buscan gasolineras: la carretera se aparta de la recta. */
const BOX_PAD = 0.3;
const KEY = c => `prices:${c}`;
const mem = {};

/** Solo filas con sitio y precios de verdad: el archivo llega de fuera. */
const clean = j => Array.isArray(j?.s) ? {date: String(j.date || '').slice(0, 10), src: Object.hasOwn(PRICE_SRC, j.src) ? j.src : '',
  s: j.s.filter(r => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1]) && [r[2], r[3]].some(Number.isFinite))
    .map(([lat, lon, d, p, name, date]) => [lat, lon, Number.isFinite(d) ? d : null, Number.isFinite(p) ? p : null, String(name || '').slice(0, 60), String(date || '').slice(0, 10)])} : null;

/** Precios guardados de un país ya leídos ({date, src, s}), o undefined si aún no se han leído del móvil. */
export const pricesOf = c => mem[c];

/** Lee del móvil los precios de los países que falten (también si otra pestaña los bajó). true si ha leído alguno (para repintar). */
export async function loadPrices(countries) {
  const todo = [...new Set(countries)].filter(c => PRICE_COUNTRIES.includes(c) && !mem[c]);
  await Promise.all(todo.map(async c => { mem[c] = await store.get(KEY(c)).catch(() => null) ?? null; }));
  return todo.some(c => mem[c]);
}

/** Baja los precios de los países de la ruta que los tengan (uno por país y día). Devuelve cuántos países bajó. */
export async function updatePrices(countries) {
  // miles de puntos por país: sin IndexedDB llenarían el localStorage y no se podría guardar el viaje
  if (!await store.native()) return 0;
  const todo = [...new Set(countries)].filter(c => PRICE_COUNTRIES.includes(c));
  await loadPrices(todo);
  // a la vez (Hugging Face no pide pausas); el día de la descarga va con los datos, así que no se separan
  const got = await Promise.all(todo.filter(c => mem[c]?.got !== today()).map(async c => {
    try {
      const r = await net('prices', `${PRICES_URL}${c}.json`);
      const j = r.ok ? clean(await r.json()) : null;
      if (!j?.s.length) return 0;
      j.got = today();
      await store.set(KEY(c), j);
      mem[c] = j;
      return 1;
    } catch { return 0; } // sin red o sin archivo: se queda el guardado
  }));
  return got.reduce((a, b) => a + b, 0);
}

/** Fuentes de los precios guardados de esos países, para citarlas (las licencias lo piden). */
export const priceSources = countries => [...new Set(countries.map(c => pricesOf(c)?.src).filter(Boolean))].map(k => PRICE_SRC[k]);

/** Índice del precio en cada fila para el combustible del vehículo. */
const col = fuel => fuel === 'gasolina' ? 3 : 2;

/** Búsquedas ya hechas en cada archivo de precios (miles de filas): el presupuesto repite las mismas muchas veces. */
const found = new WeakMap();
/** La gasolinera más barata a menos de km de un punto, para ese combustible: {name, eur, km, date, lat, lon} o null. */
export function cheapestNear(data, at, fuel, km = NEAR_KM) {
  if (!data) return null;
  const memo = found.get(data) || found.set(data, new Map()).get(data), key = [at.lat, at.lon, fuel, km].join();
  if (!memo.has(key)) memo.set(key, nearest(data, at, fuel, km));
  return memo.get(key);
}
function nearest(data, at, fuel, km) {
  const i = col(fuel), dLat = km / 111;
  let best = null;
  for (const r of data.s) {
    if (r[i] == null || Math.abs(r[0] - at.lat) > dLat) continue;
    const d = haversine(at, {lat: r[0], lon: r[1]});
    if (d <= km && (!best || r[i] < best.eur)) best = {name: r[4], eur: r[i], km: d, date: r[5], lat: r[0], lon: r[1]};
  }
  return best;
}

/** Gasolineras con precio a menos de km del trazado de los tramos (para el Mapa), con el precio de ese combustible. */
export function pricesAlong(legs, fuel, km = 3) {
  const i = col(fuel), out = [];
  for (const r of legs) {
    // un tramo que cruza la frontera pasa por los dos países
    const data = [...new Set([r.A.country, r.B.country])].map(pricesOf).filter(Boolean);
    if (!data.length) continue;
    // rectángulo del tramo con margen para las curvas de la carretera; solo lo de dentro se mide contra el trazado
    const lat = [r.A.lat, r.B.lat], lon = [r.A.lon, r.B.lon], s = Math.min(...lat) - BOX_PAD, n = Math.max(...lat) + BOX_PAD;
    const w = Math.min(...lon) - BOX_PAD, e = Math.max(...lon) + BOX_PAD;
    const box = data.flatMap(d => d.s.filter(x => x[i] != null && x[0] > s && x[0] < n && x[1] > w && x[1] < e).map(x => ({lat: x[0], lon: x[1], x, src: d.src})));
    pointsAlongLeg(r.l, box, km).forEach(({p}) => out.push({lat: p.lat, lon: p.lon, name: p.x[4], eur: p.x[i], date: p.x[5], src: p.src}));
  }
  return out;
}
