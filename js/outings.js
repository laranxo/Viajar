// Salidas (entrega 2 del viaje multimodal, fase 1): una pista de Mapas y pistas (S.layers) grabada o importada puede
// colgar de un día del Diario (layer.day = id del día) y llevar su medio (layer.mode, de MODES): la salida a pie, en
// bici o en kayak de ese día, con el vehículo parado. Campos opcionales: sin ellos la pista es una pista como siempre,
// así que los datos de antes no cambian. Borrar el día no toca la pista (se lee como suelta): así una sincronización
// que devuelve el día no la deja sin su salida. Sin DOM: se prueba con node --test.
import {haversine} from './util.js';

/** Medios de una salida, con su icono. */
export const MODES = {pie: '🥾', bici: '🚲', moto: '🏍', kayak: '🛶', otro: '🧭'};

/**
 * Deja las salidas en orden al abrir, restaurar o recibir datos: un día que no es un id de texto, o un medio que no está
 * en MODES, se quitan. Un día que ya no existe NO se quita: la pista se lee como suelta (outingDay) y, si el día vuelve
 * al sincronizar (el otro móvil lo cambió), vuelve con su salida. Devuelve cuántas arregló.
 */
export function cleanOutings(st) {
  let n = 0;
  for (const l of Array.isArray(st.layers) ? st.layers : []) {
    if (!l || typeof l !== 'object') continue;
    if ('day' in l && typeof l.day !== 'string') { delete l.day; n++; }
    if ('mode' in l && !(l.day && Object.hasOwn(MODES, l.mode))) { delete l.mode; n++; }
  }
  return n;
}

/** El día del que cuelga una pista, o null si es suelta (sin día o con uno que ya no existe). */
export const outingDay = (l, st) => (l?.day && Array.isArray(st.days) && st.days.find(d => d?.id === l.day)) || null;

/** Las salidas de un día (pistas con layer.day = su id), en el orden de la lista. */
export const outingsOf = (dayId, st) => (Array.isArray(st.layers) ? st.layers : []).filter(l => l?.day === dayId);

/** Cuelga una pista de un día con su medio, o la suelta (dayId vacío). */
export function setOuting(layer, dayId, mode = 'pie') {
  if (!dayId) { delete layer.day; delete layer.mode; return layer; }
  layer.day = dayId; layer.mode = Object.hasOwn(MODES, mode) ? mode : 'otro';
  return layer;
}

/** Hasta qué velocidad media (km/h, en movimiento) se supone a pie y en bici; por encima, moto. Siempre se pregunta. */
export const WALK_MAX_KMH = 6, BIKE_MAX_KMH = 25;
/** Entre dos puntos más despacio que esto (km/h) es una parada: no cuenta como tiempo en movimiento. */
const STOP_KMH = 1;
/** Fechas creíbles de una pista: ni de antes de 2000 (relojes a cero) ni del futuro. */
const MIN_S = 946684800;

/**
 * Tiempos de unas líneas con hora en cada punto ([lon, lat, segundos], las grabadas y las de un GPX antes de aclararlo):
 * {mkm: km en movimiento, h: horas en movimiento, total: horas de principio a fin, date: AAAA-MM-DD local del principio}.
 * Cada dato, null si no se sabe (sin horas, o fecha no creíble). Da igual el sentido (una pista invertida, también).
 */
export function lineTimes(lines, now = Date.now()) {
  let mkm = 0, moving = 0, first = null, last = null;
  for (const l of lines) for (let i = 0; i < l.length; i++) {
    const p = l[i], s = p[2];
    if (!Number.isFinite(s)) continue;
    if (first == null || s < first) first = s;
    if (last == null || s > last) last = s;
    const q = l[i - 1], dt = Math.abs(s - q?.[2]);
    if (!(dt > 0)) continue; // primer punto, o el anterior sin hora
    const d = haversine({lat: q[1], lon: q[0]}, {lat: p[1], lon: p[0]});
    if (d / (dt / 3600) >= STOP_KMH) { moving += dt; mkm += d; }
  }
  const timed = first != null && last > first, sane = timed && first >= MIN_S && first * 1000 <= now + 864e5;
  return {mkm: moving ? mkm : null, h: moving ? moving / 3600 : null, total: timed ? (last - first) / 3600 : null, date: sane ? ymd(new Date(first * 1000)) : null};
}
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Los tiempos guardados al importar (layer.times, de lineTimes), si valen. */
const savedTimes = x => x && typeof x === 'object' && ['mkm', 'h', 'total'].every(k => x[k] == null || Number.isFinite(x[k]))
  && (x.date == null || /^\d{4}-\d{2}-\d{2}$/.test(x.date)) ? x : null;

/**
 * Km, km y horas en movimiento, horas de principio a fin y fecha de una pista. Las importadas traen sus tiempos en
 * layer.times (medidos antes de aclararla: aclarada, una parada en una recta se comería en un tramo); las grabadas, de
 * la hora de cada punto.
 */
export function outingStats(ly) {
  const lines = ly?.lines || [];
  let km = 0;
  for (const l of lines) for (let i = 1; i < l.length; i++) km += haversine({lat: l[i - 1][1], lon: l[i - 1][0]}, {lat: l[i][1], lon: l[i][0]});
  const T = savedTimes(ly?.times) || lineTimes(lines);
  return {km, mkm: T.mkm ?? null, h: T.h ?? null, total: T.total ?? null, date: T.date ?? null};
}

/** Medio que se propone por la velocidad media en movimiento; 'pie' si no hay horas para saberlo. */
export function guessMode(ly) {
  const {mkm, h} = outingStats(ly);
  if (!h) return 'pie';
  const v = mkm / h; // solo lo que tiene hora: un trozo sin horas no acelera la media
  return v < WALK_MAX_KMH ? 'pie' : v <= BIKE_MAX_KMH ? 'bici' : 'moto';
}
