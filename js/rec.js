// Grabar el recorrido y marcar puntos en Navegar (fase 5, Manu 2026-12-20, ideas de DMD2 y OsmAnd). Lo grabado es una
// pista más de Mapa › Mapas y pistas (S.layers): se ve, se sigue, se invierte y se exporta como las importadas.
// Solo con la pantalla encendida: una app web no puede escuchar el GPS en segundo plano. Sin DOM: se prueba con node --test.
import {haversine} from './util.js';
import {budget} from './gpx.js';
import {ODO_ACC_M, ODO_GAP_MIN, jump} from './odo.js';

/** Un punto nuevo de la grabación cada tantos metros como mínimo (o lo que diga el error del GPS, si es más). */
export const REC_MIN_M = 15;
/** Iconos para marcar un punto (el primero, de serie). */
export const MARK_ICONS = ['📍', '⛺', '💧', '⛽', '⚠️', '🔧', '📷', '⭐'];

/** La pista que se está grabando, o null. */
export const recording = layers => layers.find(l => l.recOn) || null;

/**
 * Suma una lectura del GPS f ({lat, lon, acc, at}) a la grabación ly ({lines: [[[lon, lat, s], …]], last}). Devuelve
 * {lines, last} nuevos, o null si la lectura no añade nada. Igual que el parcial: sin lecturas malas ni saltos; tras un
 * hueco (pantalla apagada) empieza una línea nueva, porque lo de en medio no se sabe por dónde fue.
 */
export function recStep(ly, f, max) {
  if (!f || !(f.acc <= ODO_ACC_M) || !isFinite(f.lat) || !isFinite(f.lon)) return null;
  const pt = [+f.lon.toFixed(5), +f.lat.toFixed(5), Math.round(f.at / 1000)], p = {lat: f.lat, lon: f.lon, at: f.at};
  const L = ly.lines || [], last = ly.last;
  const fresh = () => ({lines: [...cap(L, max - 1), [pt]], last: p}); // la línea nueva no se aclara: aún es un punto
  if (!last || !L.length) return fresh();
  const d = haversine(last, p), h = (p.at - last.at) / 36e5, min = Math.max(REC_MIN_M, f.acc) / 1000;
  if (!(h >= 0) || h * 60 > ODO_GAP_MIN) return fresh();
  if (d < min) return {lines: L, last: {...last, at: p.at}}; // sigue aquí: solo la hora
  if (jump(d, min, h)) return fresh(); // salto del GPS: se vuelve a empezar aquí
  const lines = L.slice(0, -1).concat([[...L[L.length - 1], pt]]);
  return {lines: cap(lines, max), last: p};
}
/** Minutos sin grabar entre la última lectura guardada de ly y la nueva f (pantalla apagada u otra app), si pasan del hueco; si no, 0. */
export const recGap = (ly, f) => { const m = ly?.last && f?.at ? (f.at - ly.last.at) / 6e4 : 0; return m > ODO_GAP_MIN ? Math.round(m) : 0; };
/**
 * Con más puntos que el tope (como las importadas), se aclaran todas las líneas por igual. La última, si aún es de un
 * punto (recién empezada tras un hueco), se queda: si no, lo siguiente se uniría a la anterior por encima del hueco.
 */
const cap = (lines, max) => {
  const n = lines.reduce((s, l) => s + l.length, 0);
  if (!max || n <= max) return lines;
  const one = lines.at(-1)?.length === 1;
  return one ? [...budget(lines.slice(0, -1), max - 1), lines.at(-1)] : budget(lines, max);
};

/** Km de unas líneas (el salto entre dos líneas no cuenta). */
export const linesKm = lines => lines.reduce((s, l) => s + l.reduce((a, p, i) => i ? a + haversine({lat: l[i - 1][1], lon: l[i - 1][0]}, {lat: p[1], lon: p[0]}) : 0, 0), 0);

/** Principio de los ids de las fotos y notas de voz de los puntos marcados. */
export const MARK_PREFIX = 'pto_'; // i18n: no (prefijo de id)
/** Fotos y notas de voz de los puntos de unas capas (para la copia de seguridad y para borrarlas con su capa). */
export const markMedia = layers => (layers || []).flatMap(l => Array.isArray(l?.pts) ? l.pts.flatMap(p => [p?.photo, p?.audio]) : [])
  .filter(x => typeof x === 'string' && x.startsWith(MARK_PREFIX)); // solo los suyos: un punto llegado de otro móvil no nombra (ni borra) fotos del diario

