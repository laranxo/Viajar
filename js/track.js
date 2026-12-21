// Ruta realmente recorrida: une en orden las ubicaciones que guardaste (pernoctas del diario y apuntes con 📍)
// y la traza por carretera con OSRM cuando hay conexión. Sin DOM: se prueba con node --test.
import {haversine, fmt, localDay} from './util.js';
import {ROAD_FACTOR} from './geo.js';
import {SLEEP} from './journal.js';
import {catName} from './cats.js';
import {t} from './i18n.js';
import {toGpx} from './gpx.js';

/** Identificador de la capa del mapa con la ruta recorrida (su nombre, en locales/: map.layer.real). */
export const TRACK_LAYER = 'real';
/**
 * Qué encuadrar al ir al mapa desde un «Ver en el mapa» (se consume al pintar): track, la ruta recorrida en vez del
 * escenario; place, el id de un lugar, que sale centrado y con su ficha abierta.
 */
export const mapFocus = {track: false, place: null};
/** Puntos seguidos a menos de esta distancia (km) se juntan: el súper y el camping de al lado son el mismo sitio. */
export const MIN_GAP_KM = 0.3;
/** Si la carretera sale más de SUSPECT veces más larga que la línea recta (y más de SUSPECT_KM), el trazado es dudoso (ferri, rodeo, punto mal tomado). */
export const SUSPECT = 3, SUSPECT_KM = 30;
/** Diferencia con el cuentakilómetros (fracción) a partir de la cual se avisa. */
export const ODO_TOLERANCE = 0.2;
/** Puntos que se guardan de una traza importada (la línea se adelgaza; los km se cuentan con todos). */
export const TRACE_MAX = 4000;
/** Km entre comprobaciones del país en una traza importada, y salto máximo creíble entre dos puntos seguidos (km/h). */
const TRACE_STEP_KM = 5, TRACE_MAX_KMH = 250, TRACE_RESYNC = 3;

/**
 * Traza grabada en otra app (D-09: GPX de OsmAnd, Organic Maps, Wikiloc…) por días y países. pts: [{lat, lon, time}]
 * en orden (time ISO o vacío); countryAt(lat, lon) → código o null (mar). Los saltos imposibles (más de
 * TRACE_MAX_KMH entre dos puntos con hora) no cuentan. Devuelve {km, days: [{date (null sin hora), km, countries: {c: km}}]}.
 */
export function traceDays(pts, countryAt) {
  const days = new Map();
  let km = 0, c = null, since = Infinity, a = pts[0], bad = 0; // a: último punto bueno (un punto loco no cuenta ni a la ida ni a la vuelta)
  for (let i = 1; i < pts.length; i++) {
    const b = pts[i], d = haversine(a, b), h = a.time && b.time ? (new Date(b.time) - new Date(a.time)) / 36e5 : null;
    if (!(d > 0)) continue;
    if (h != null && d > TRACE_MAX_KMH * Math.max(h, 1 / 60)) {
      // varios seguidos lejos del último bueno: el loco era él (primer punto del GPS en frío, trazas en otro orden);
      // se sigue desde aquí sin contar el salto
      if (++bad >= TRACE_RESYNC) { a = b; bad = 0; since = Infinity; }
      continue;
    }
    a = b; bad = 0;
    if ((since += d) >= TRACE_STEP_KM) { c = countryAt(b.lat, b.lon) || c; since = 0; }
    const date = b.time ? localDay(b.time) : null, D = days.get(date) || days.set(date, {date, km: 0, countries: {}}).get(date);
    D.km += d; km += d;
    if (c) D.countries[c] = (D.countries[c] || 0) + d;
  }
  return {km, days: [...days.values()].sort((x, y) => String(x.date).localeCompare(String(y.date)))};
}

/** Días tras los que se vuelve a intentar un tramo que OSRM no supo trazar. */
export const RETRY_DAYS = 30;

const ok = p => p && p.lat != null && p.lon != null && Number.isFinite(+p.lat) && Number.isFinite(+p.lon) && !(+p.lat === 0 && +p.lon === 0);

/**
 * Ubicaciones guardadas de un diario, en orden de viaje: por fecha y, dentro del día, los apuntes en el orden
 * en que se apuntaron y la pernocta al final. Junta los puntos seguidos casi iguales (se queda con la pernocta).
 * Devuelve [{lat, lon, date, kind: 'noche'|'apunte', ref}] (ref es el día o el apunte original).
 */
export function trackPoints(entries, days) {
  const nights = new Map(days.filter(d => d.date && ok(d.place)).map(d => [d.date, d]));
  const spots = entries.filter(e => e.date && ok(e));
  const dates = [...new Set([...spots.map(e => e.date), ...nights.keys()])].sort();
  const out = [];
  for (const date of dates) {
    const day = spots.filter(e => e.date === date).map(e => ({lat: +e.lat, lon: +e.lon, date, kind: 'apunte', ref: e}));
    const n = nights.get(date);
    if (n) day.push({lat: +n.place.lat, lon: +n.place.lon, date, kind: 'noche', ref: n});
    for (const p of day) {
      const last = out.at(-1);
      if (last && haversine(last, p) < MIN_GAP_KM) { if (p.kind === 'noche') out[out.length - 1] = p; continue; }
      out.push(p);
    }
  }
  return out;
}

/** Clave de un tramo para guardar su trazado (4 decimales ≈ 10 m). */
export const segKey = (a, b) => `${(+a.lat).toFixed(4)},${(+a.lon).toFixed(4)}>${(+b.lat).toFixed(4)},${(+b.lon).toFixed(4)}`;

/** Tramo en barco: se sale o se llega a una noche en el ferri. No se traza por carretera. */
const isFerry = (a, b) => a.ref?.place?.kind === 'ferri' || b.ref?.place?.kind === 'ferri';

/**
 * Tramos entre ubicaciones seguidas con sus km: por carretera si está trazado y es creíble;
 * si no, línea recta × ROAD_FACTOR (estimado). cache: {segKey: {km, geom, engine, date} | {failed: fecha}}.
 * how: 'carretera' | 'ferri' | 'estimado' | 'dudoso' (OSRM da un rodeo poco creíble; se usa la estimación).
 */
export function trackSegments(points, cache = {}) {
  return points.slice(1).map((b, i) => {
    const a = points[i], key = segKey(a, b), straight = haversine(a, b), road = cache[key];
    if (isFerry(a, b)) return {a, b, key, km: straight, straight, how: 'ferri'};
    if (road?.km != null && road.geom) {
      if (road.km > SUSPECT * straight && road.km - straight > SUSPECT_KM) return {a, b, key, km: straight * ROAD_FACTOR, straight, how: 'dudoso', road};
      return {a, b, key, km: road.km, straight, how: 'carretera', road};
    }
    return {a, b, key, km: straight * ROAD_FACTOR, straight, how: 'estimado', failed: road?.failed || null};
  });
}

/** Tramos que hay que pedir a OSRM: sin trazar, o fallidos hace más de RETRY_DAYS (o todos los fallidos si retry). */
export function pendingSegments(points, cache = {}, {retry = false, now = Date.now()} = {}) {
  return trackSegments(points, cache).filter(s => s.how === 'estimado' && s.straight >= MIN_GAP_KM &&
    (!s.failed || retry || (now - new Date(s.failed)) / 864e5 >= RETRY_DAYS));
}

/**
 * Km según el cuentakilómetros entre la primera y la última ubicación: la mayor lectura de la última fecha
 * menos la mayor de la primera (días y apuntes). null si no hay lecturas en las dos puntas.
 */
export function odoKm(points, entries, days) {
  if (points.length < 2) return null;
  const first = points[0].date, last = points.at(-1).date;
  const reads = [...days.map(d => [d.date, +d.odo]), ...entries.map(e => [e.date, +e.odo])].filter(([d, o]) => d && o > 0);
  const at = date => Math.max(0, ...reads.filter(([d]) => d === date).map(([, o]) => o)) || null;
  const a = at(first), b = at(last);
  return a && b && b > a ? b - a : null;
}

/**
 * Resumen de la ruta recorrida: km totales, por carretera y estimados, fechas, fuente y avisos
 * (tramos dudosos, sin trazar o diferencia con el cuentakilómetros).
 */
export function trackSummary(points, entries, days, cache = {}) {
  const segs = trackSegments(points, cache);
  const km = segs.reduce((s, x) => s + x.km, 0);
  const by = how => segs.filter(s => s.how === how);
  const road = by('carretera'), dates = road.map(s => s.road.date).filter(Boolean).sort();
  const odo = odoKm(points, entries, days);
  const warnings = [];
  const f = fmt(ROAD_FACTOR, 1);
  if (by('dudoso').length) warnings.push(t('track.w.odd', {n: by('dudoso').length, f}));
  if (by('estimado').length) warnings.push(t('track.w.est', {n: by('estimado').length, of: segs.length, f}));
  if (odo && km && Math.abs(km - odo) / odo > ODO_TOLERANCE) warnings.push(t('track.w.odo', {odo: fmt(odo), km: fmt(km)}));
  return {points: points.length, segments: segs, km, roadKm: road.reduce((s, x) => s + x.km, 0), ferries: by('ferri').length,
    estimated: by('estimado').length + by('dudoso').length, from: points[0]?.date || null, to: points.at(-1)?.date || null,
    consulted: dates.at(-1) || null, odo, warnings};
}

/** Líneas [[lon,lat],...] de la ruta para el GPX: la carretera cuando está trazada, si no línea recta. */
export const trackLines = segs => segs.map(s => s.how === 'carretera' ? s.road.geom : [[s.a.lon, s.a.lat], [s.b.lon, s.b.lat]]);

/** Nombre y descripción de una ubicación de la ruta (para el GPX y el mapa). st: ajustes (partidas propias). */
export function pointText(p, st) {
  const r = p.ref;
  if (p.kind === 'noche') return {name: `${p.date} · ${r.place.name || SLEEP[r.place.kind] || t('track.night')}`, desc: r.notes || ''};
  return {name: `${p.date} · ${catName(r, st)}${r.city ? ' · ' + r.city : ''}`, desc: [r.amount != null ? `${r.amount} ${r.cur || ''}`.trim() : '', r.notes].filter(Boolean).join(' · ')};
}

/**
 * GPX del recorrido de un diario (pernoctas y apuntes con 📍, unidos en orden y por carretera si está la traza guardada):
 * el texto, o '' si no hay ninguna ubicación. cache: S.live.track.
 */
export function journalGpx(name, entries, days, st, cache = {}) {
  const pts = trackPoints(entries, days);
  if (!pts.length) return '';
  const lines = pts.length > 1 ? trackLines(trackSegments(pts, cache)) : [];
  return toGpx(name, lines, pts.map(p => ({lat: p.lat, lon: p.lon, ...pointText(p, st)})));
}
