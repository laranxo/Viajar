// Generador de roadbooks desde la pista (fase 2 del editor de roadbooks, Manu 2026-12-21): propone viñetas donde
// ayudan a orientarse, no en cada curva, cada una con su confianza para revisarla. Solo con la geometría de la pista
// (sin conexión): un giro brusco (todo en pocos metros) suele ser un cruce; uno que se reparte en cientos de metros,
// una curva de la carretera. Sin el mapa no se sabe si hay otro camino: por eso se dice con qué confianza y la fase 3
// lo completa con los cruces de OpenStreetMap. Sin DOM ni red.
import {bearing} from './util.js';
import {pointAt} from './rbedit.js';

/**
 * Perfiles (como piden los usuarios de DMD2 y Rally Navigator): ángulo mínimo de giro (grados), distancia mínima entre
 * viñetas y máxima sin ninguna (km; null: sin «Sigue») y si se meten las gasolineras.
 */
export const RB_PROFILES = {
  rally: {angle: 25, minGap: 0.1, maxGap: 2, fuel: false},
  adventure: {angle: 35, minGap: 0.2, maxGap: 5, fuel: true},
  overland: {angle: 45, minGap: 0.3, maxGap: 10, fuel: true},
  touring: {angle: 60, minGap: 1, maxGap: null, fuel: true},
  hiking: {angle: 40, minGap: 0.1, maxGap: 1.5, fuel: false}
};
/** Perfil de serie de cada grupo de vehículo (drive.js driveGroup): moto y 4x4 primero, como pidió Manu. */
const BY_GROUP = {moto: 'adventure', awd: 'overland', bike: 'adventure', foot: 'hiking'};
/** Perfil de serie para un grupo de vehículo. */
export const profileFor = group => BY_GROUP[group] || 'touring';

/** Ventanas para medir un giro (km): corta (lo brusco, un cruce) y larga (el giro entero). */
const SHORT = 0.03, LONG = 0.15;
/** Diferencia con signo entre dos rumbos (−180 a 180; positivo: a la derecha). */
export const turn = (a, b) => ((b - a + 540) % 360) - 180;

/** Giro en el km along: rumbo de los w km de antes frente al de los w de después (null cerca de un extremo o salto). */
function turnAt(T, along, w) {
  if (along - w < 0 || along + w > T.total) return null;
  const a = pointAt(T, along - w), p = pointAt(T, along), b = pointAt(T, along + w);
  if (!a || !b || (a.lat === p.lat && a.lon === p.lon) || (b.lat === p.lat && b.lon === p.lon)) return null;
  return turn(bearing(a, p), bearing(p, b));
}

/** Icono y clase de un giro por su ángulo: ligero, giro o media vuelta, a un lado u otro. */
export function turnKind(a) {
  const R = a > 0, x = Math.abs(a);
  return x < 60 ? {kind: 'slight', side: R ? 'R' : 'L', icon: R ? '↗' : '↖'} : x < 135 ? {kind: 'turn', side: R ? 'R' : 'L', icon: R ? '➡' : '⬅'}
    : {kind: 'sharp', side: R ? 'R' : 'L', icon: R ? '↪' : '↩'};
}

/**
 * Giros de la pista preparada (follow.prepare) que pasan del ángulo del perfil, uno por sitio (el mayor a menos de
 * minGap km), cada uno con su confianza (0-1): más si es brusco (cruce) y si es grande. [{km, angle, conf, kind, side, icon}]
 */
export function findTurns(T, {angle, minGap}) {
  const out = [];
  for (let i = 1; i < T.line.length - 1; i++) {
    if (T.dir[i] == null || T.dir[i + 1] == null) continue; // salto entre dos líneas
    const km = T.cum[i], long = turnAt(T, km, LONG);
    if (long == null || Math.abs(long) < angle) continue;
    const short = turnAt(T, km, SHORT) ?? long, abrupt = Math.min(1, Math.abs(short) / Math.abs(long));
    const conf = Math.min(0.85, 0.3 + 0.4 * abrupt + (Math.abs(long) >= 75 ? 0.15 : 0));
    out.push({km, angle: Math.round(long), conf: +conf.toFixed(2), ...turnKind(long), rank: Math.abs(long) + Math.abs(short) / 100});
  }
  // el giro más fuerte de cada sitio (y, a igual giro, el más brusco: la esquina): una curva da muchos puntos seguidos
  const kept = [];
  for (const x of out.sort((a, b) => b.rank - a.rank)) if (!kept.some(k => Math.abs(k.km - x.km) < Math.max(minGap, LONG))) kept.push(x);
  return kept.sort((a, b) => a.km - b.km).map(({rank: _r, ...x}) => x);
}

/**
 * Viñetas propuestas para la pista T con el perfil P (o sus valores cambiados): salida y llegada, puntos con nombre
 * de la pista, gasolineras (si el perfil las lleva), giros y, donde pasan más de maxGap km sin nada, «Sigue».
 * Cada una: {km, kind, conf, icon, name?, side?, angle?}; las de datos (salida, puntos) con confianza 1.
 */
export function suggest(T, P) {
  if (!T?.total) return [];
  const rows = [{km: 0, kind: 'start', conf: 1, icon: '🏁'},
    ...T.pts.filter(x => (x.kind !== 'fuel' || P.fuel) && x.along > 0.05 && x.along < T.total - 0.05)
      .map(x => ({km: x.along, kind: x.kind === 'fuel' ? 'fuel' : 'pt', conf: 1, icon: x.kind === 'fuel' ? '⛽' : '📍', name: x.name})),
    {km: T.total, kind: 'end', conf: 1, icon: '🏁'}];
  // un giro junto a un punto de la pista ya tiene viñeta: el punto
  const turns = findTurns(T, P).filter(x => !rows.some(r => Math.abs(r.km - x.km) < P.minGap));
  const all = [...rows, ...turns].sort((a, b) => a.km - b.km);
  if (!(P.maxGap > 0)) return all;
  const go = [];
  all.forEach((r, i) => { const b = all[i + 1]; if (!b) return; const n = Math.ceil((b.km - r.km) / P.maxGap) - 1;
    for (let k = 1; k <= n; k++) go.push({km: r.km + (b.km - r.km) * k / (n + 1), kind: 'go', conf: 1, icon: '⬆'}); });
  return [...all, ...go].sort((a, b) => a.km - b.km);
}

/** Confianza en palabras (clave de texto): seguro (datos), probable o dudoso. */
export const confLevel = c => c >= 0.9 ? 'sure' : c >= 0.6 ? 'likely' : 'doubt';
