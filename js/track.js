// Ruta realmente recorrida: une en orden las ubicaciones que guardaste (pernoctas del diario y apuntes con 📍)
// y la traza por carretera con OSRM cuando hay conexión. Sin DOM: se prueba con node --test.
import {haversine} from './util.js';
import {ROAD_FACTOR} from './geo.js';
import {SLEEP, catName} from './journal.js';

/** Capa del mapa con la ruta recorrida (antes «Viaje real (pernoctas del diario)»). */
export const TRACK_LAYER = 'Ruta recorrida (ubicaciones guardadas)', OLD_TRACK_LAYER = 'Viaje real (pernoctas del diario)';
/** Al ir al mapa desde «Ver en el mapa», encuadrar la ruta recorrida en vez del escenario (se consume al pintar). */
export const mapFocus = {track: false};
/** Puntos seguidos a menos de esta distancia (km) se juntan: el súper y el camping de al lado son el mismo sitio. */
export const MIN_GAP_KM = 0.3;
/** Si la carretera sale más de SUSPECT veces más larga que la línea recta (y más de SUSPECT_KM), el trazado es dudoso (ferri, rodeo, punto mal tomado). */
export const SUSPECT = 3, SUSPECT_KM = 30;
/** Diferencia con el cuentakilómetros (fracción) a partir de la cual se avisa. */
export const ODO_TOLERANCE = 0.2;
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
  if (by('dudoso').length) warnings.push(`${by('dudoso').length} tramo(s) salen por carretera mucho más largos que en línea recta (¿ferri, rodeo o ubicación mal tomada?): se cuentan en línea recta × ${String(ROAD_FACTOR).replace('.', ',')}.`);
  if (by('estimado').length) warnings.push(`${by('estimado').length} de ${segs.length} tramos sin trazar por carretera: sus km son una estimación (línea recta × ${String(ROAD_FACTOR).replace('.', ',')}).`);
  if (odo && km && Math.abs(km - odo) / odo > ODO_TOLERANCE) warnings.push(`El cuentakilómetros marca ${Math.round(odo)} km entre la primera y la última ubicación y la ruta trazada da ${Math.round(km)} km: puede faltar alguna ubicación o haber un tramo en ferri.`);
  return {points: points.length, segments: segs, km, roadKm: road.reduce((s, x) => s + x.km, 0), ferries: by('ferri').length,
    estimated: by('estimado').length + by('dudoso').length, from: points[0]?.date || null, to: points.at(-1)?.date || null,
    consulted: dates.at(-1) || null, odo, warnings};
}

/** Líneas [[lon,lat],...] de la ruta para el GPX: la carretera cuando está trazada, si no línea recta. */
export const trackLines = segs => segs.map(s => s.how === 'carretera' ? s.road.geom : [[s.a.lon, s.a.lat], [s.b.lon, s.b.lat]]);

/** Nombre y descripción de una ubicación de la ruta (para el GPX y el mapa). st: ajustes (partidas propias). */
export function pointText(p, st) {
  const r = p.ref;
  if (p.kind === 'noche') return {name: `${p.date} · ${r.place.name || SLEEP[r.place.kind] || 'Noche'}`, desc: r.notes || ''};
  return {name: `${p.date} · ${catName(r, st)}${r.city ? ' · ' + r.city : ''}`, desc: [r.amount != null ? `${r.amount} ${r.cur || ''}`.trim() : '', r.notes].filter(Boolean).join(' · ')};
}
