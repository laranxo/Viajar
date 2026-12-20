// Seguir una pista GPX en Mapa › Navegar (fase 3 de la navegación, Manu 2026-12-20; lo que más piden los usuarios de
// DMD2, OruxMaps y OsmAnd): cuánto queda, si te sales de la pista o vas al revés, y aviso al acercarte a sus puntos
// (los de la pista y las gasolineras junto a ella). Todo sin conexión y sin servidor: geometría plana local, que a
// estas distancias (metros a pocos km) se aleja de la esfera mucho menos que el propio GPS.
import {haversine, bearing} from './util.js';

/** Fuera de pista de serie (m) y aviso al acercarte a un punto (km); se cambian en Ajustes › Modo conducción. */
export const OFF_M = 100, NEAR_KM = 1;
/** Con pistas importadas antes de la 2.234.0 (reducidas a 150 puntos), las rectas se alejan del camino: más margen. */
export const OFF_M_COARSE = 500;
/** Más de esto entre tu rumbo y el de la pista (grados): vas al revés. */
export const WRONG_DEG = 120;
/** Gasolineras a menos de esto (km) de la pista cuentan como puntos de la pista. */
export const FUEL_KM = 0.5;

const K = lat => Math.cos(lat * Math.PI / 180) * 111.32, M = 110.57; // km por grado de longitud (a esa latitud) y de latitud

/** Distancia (km) de p al segmento a-b y fracción del segmento donde cae. */
function seg(p, a, b) {
  const k = K(p.lat), ax = (a.lon - p.lon) * k, ay = (a.lat - p.lat) * M, dx = (b.lon - a.lon) * k, dy = (b.lat - a.lat) * M, len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  return {d: Math.hypot(ax + t * dx, ay + t * dy), t};
}

/**
 * Simplifica una línea [[lon, lat], …] quitando puntos que se separan menos de tol km de la recta que queda
 * (Douglas-Peucker): las curvas se conservan y las rectas largas quedan en dos puntos. Como mucho max puntos.
 */
export function simplify(l, tol = 0.015, max = 5000) {
  if (l.length < 3) return l.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
  const P = l.map(([lon, lat]) => ({lat, lon})), keep = new Uint8Array(l.length), stack = [[0, l.length - 1]];
  keep[0] = keep[l.length - 1] = 1;
  while (stack.length) {
    const [i, j] = stack.pop();
    let far = 0, at = -1;
    for (let k = i + 1; k < j; k++) { const {d} = seg(P[k], P[i], P[j]); if (d > far) { far = d; at = k; } }
    if (far > tol) { keep[at] = 1; stack.push([i, at], [at, j]); }
  }
  let out = l.filter((_, i) => keep[i]);
  if (out.length > max) { const step = Math.ceil(out.length / max); out = out.filter((_, i) => i % step === 0 || i === out.length - 1); }
  return out.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
}

/**
 * Prepara una pista para seguirla: sus líneas una tras otra (el salto entre dos líneas no cuenta: ni km ni tramo),
 * los km acumulados, el rumbo de cada tramo y sus puntos con dónde caen.
 * ly: capa importada {name, lines: [[[lon, lat], …]], pts: [{lat, lon, name}], fine}; fuel: gasolineras [{lat, lon, name}].
 */
export function prepare(ly, fuel = []) {
  const line = [], cut = new Set();
  ly.lines.forEach(l => { if (line.length) cut.add(line.length); l.forEach(([lon, lat]) => line.push({lat, lon})); });
  const cum = line.reduce((c, p, i) => (c.push(i ? c[i - 1] + (cut.has(i) ? 0 : haversine(line[i - 1], p)) : 0), c), []);
  const dir = line.map((p, i) => i && !cut.has(i) ? bearing(line[i - 1], p) : null);
  const T = {name: ly.name, line, cum, dir, total: cum.at(-1) || 0, offKm: (ly.fine ? OFF_M : OFF_M_COARSE) / 1000, coarse: !ly.fine};
  // solo las gasolineras dentro del rectángulo de la pista (con margen): miles de gasolineras por miles de segmentos no
  const b = line.reduce((b, p) => [Math.min(b[0], p.lat), Math.max(b[1], p.lat), Math.min(b[2], p.lon), Math.max(b[3], p.lon)], [90, -90, 180, -180]), m = 0.02;
  const box = p => p.lat > b[0] - m && p.lat < b[1] + m && p.lon > b[2] - m && p.lon < b[3] + m;
  const named = (ly.pts || []).map(p => ({...p, kind: 'pt'})), gas = fuel.filter(box).map(p => ({...p, kind: 'fuel'}));
  T.pts = named.concat(gas).map(p => ({p, ...snap(T, p)})).filter(x => x.p.kind === 'pt' ? x.off < 2 : x.off <= FUEL_KM)
    .map(({p, along}) => ({name: p.name, kind: p.kind, lat: p.lat, lon: p.lon, along})).sort((a, b) => a.along - b.along);
  return T;
}

/**
 * Dónde cae p en la pista: off (km a la pista), along (km desde el principio), i (tramo) y rumbo del tramo.
 * Si la pista pasa dos veces cerca (ida y vuelta, circular que acaba donde empieza), a casi igual distancia gana el
 * tramo que sigue a donde ibas (near: km), luego el que va en tu rumbo (hdg, solo si te mueves) y luego el primero.
 * Esas preferencias suman como mucho 80 m: un tramo de verdad más cerca siempre gana.
 */
export function snap(T, p, near = null, hdg = null) {
  let best = null;
  for (let i = 1; i < T.line.length; i++) {
    if (T.dir[i] == null) continue; // salto entre dos líneas
    const {d, t} = seg(p, T.line[i - 1], T.line[i]), along = T.cum[i - 1] + t * (T.cum[i] - T.cum[i - 1]);
    const score = d + (near == null ? 0 : Math.min(0.05, Math.abs(along - near) * 0.01)) + (hdg != null && angle(hdg, T.dir[i]) > 90 ? 0.03 : 0) + along * 1e-7;
    if (!best || score < best.score) best = {score, off: d, along, i};
  }
  if (!best) return {off: Infinity, along: 0, i: 0, dir: null};
  return {off: best.off, along: best.along, i: best.i, dir: T.dir[best.i]};
}

/** Diferencia entre dos rumbos (0-180). */
export const angle = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/**
 * Estado al seguir la pista con una lectura del GPS f ({lat, lon, heading, acc}; heading null si vas parado o casi:
 * parado, el GPS da rumbos al azar) y los km por donde ibas (prev). off: te has salido (más de T.offKm, o lo que pongas en
 * Ajustes; no si el GPS va tan impreciso que no se sabe: acc en m mayor que eso); wrong: vas al revés;
 * left: km que quedan; next: el siguiente punto por delante, con los km hasta él.
 */
export function followState(T, f, prev = null, offKm = T.offKm) {
  const s = snap(T, f, prev, f.heading), out = s.off > offKm && !(f.acc > offKm * 1000);
  const wrong = !out && f.heading != null && s.dir != null && angle(f.heading, s.dir) > WRONG_DEG;
  const ahead = T.pts.filter(x => x.along > s.along + 0.05);
  const next = ahead[0] ? {...ahead[0], km: ahead[0].along - s.along} : null;
  return {off: s.off, out, wrong, along: s.along, left: Math.max(0, T.total - s.along), next, end: T.total - s.along < 0.05};
}

/**
 * Puntos a los que te acercas: los que están por delante a menos de km y aún no se avisaron (done: Set de claves).
 * Devuelve los nuevos y los marca en done.
 */
export function newNear(T, S, km, done) {
  const out = T.pts.filter(x => x.along >= S.along - 0.05 && x.along - S.along <= km && !done.has(key(x)));
  out.forEach(x => done.add(key(x)));
  return out;
}
const key = x => `${x.kind}:${x.lat},${x.lon}`; // i18n: no (clave)
