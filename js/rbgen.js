// Generador de roadbooks desde la pista (fase 2 del editor de roadbooks, Manu 2026-12-21): propone viñetas donde
// ayudan a orientarse, no en cada curva, cada una con su confianza para revisarla. Solo con la geometría de la pista
// (sin conexión): un giro brusco (todo en pocos metros) suele ser un cruce; uno que se reparte en cientos de metros,
// una curva de la carretera. Sin el mapa no se sabe si hay otro camino: por eso se dice con qué confianza y la fase 3
// lo completa con los cruces de OpenStreetMap. Sin DOM ni red.
import {t} from './i18n.js';

/**
 * Perfiles (como piden los usuarios de DMD2 y Rally Navigator): ángulo mínimo de giro (grados), distancia mínima entre
 * viñetas y máxima sin ninguna (km; null: sin «Sigue») y si se meten las gasolineras.
 */
export const RB_PROFILES = {
  rally: {angle: 25, minGap: 0.1, maxGap: 2, fuel: false, straight: true},
  adventure: {angle: 35, minGap: 0.2, maxGap: 5, fuel: true, straight: true},
  overland: {angle: 45, minGap: 0.3, maxGap: 10, fuel: true, straight: true},
  touring: {angle: 60, minGap: 1, maxGap: null, fuel: true, straight: false},
  hiking: {angle: 40, minGap: 0.1, maxGap: 1.5, fuel: false, straight: true, foot: true}
};
/** Lo menos que se admite (km) entre viñetas y sin viñeta: menos, saldrían miles de viñetas sin sentido. */
export const GAP_MIN = {minGap: 0.02, maxGap: 0.1};
/** Perfil de serie de cada grupo de vehículo (drive.js driveGroup): moto y 4x4 primero, como pidió Manu. */
const BY_GROUP = {moto: 'adventure', awd: 'overland', bike: 'adventure', foot: 'hiking'};
/** Perfil de serie para un grupo de vehículo. */
export const profileFor = group => BY_GROUP[group] || 'touring';

/** Ventanas para medir un giro (km a cada lado): corta (lo brusco, un cruce) y larga (el giro entero). */
const SHORT = 0.03, LONG = 0.15;
/** Hasta dónde puede moverse una viñeta de giro hacia su esquina (km): lo de antes a menos de esto es el mismo giro. */
export const TURN_NEAR = LONG;
/** Diferencia con signo entre dos rumbos (−180 a 180; positivo: a la derecha). */
export const turn = (a, b) => ((b - a + 540) % 360) - 180;

/** Icono y clase de un giro por su ángulo: ligero, giro o media vuelta, a un lado u otro. */
export function turnKind(a) {
  const R = a > 0, x = Math.abs(a), side = R ? 'R' : 'L';
  return x < 60 ? {kind: 'slight', side, icon: R ? '↗' : '↖'} : x < 135 ? {kind: 'turn', side, icon: R ? '➡' : '⬅'} : {kind: 'sharp', side, icon: R ? '↪' : '↩'};
}

/**
 * Suma de lo que gira la pista (vt[i]: en el punto i, del tramo que llega al que sale, con signo) a menos de w km a
 * cada lado de cada punto, sin pasar de una línea a otra (line[i]: su línea; el salto entre dos no es un giro).
 */
function windowSums(T, vt, line, w) {
  const n = vt.length, out = new Float64Array(n);
  let lo = 0, hi = 0;
  for (let i = 0; i < n; i++) {
    while (T.cum[i] - T.cum[lo] > w) lo++;
    while (hi < n && T.cum[hi] - T.cum[i] <= w) hi++;
    for (let j = lo; j < hi; j++) if (line[j] === line[i]) out[i] += vt[j];
  }
  return out;
}

/**
 * Giros de la pista preparada (follow.prepare) que pasan del ángulo del perfil, uno por sitio (el mayor a menos de
 * minGap km), cada uno con su confianza (0-1). El giro de un sitio es la suma de lo que gira cada punto en 150 m a cada
 * lado; es brusco (un cruce) si casi todo cae en 30 m. Así cuenta igual una pista grabada (un punto cada pocos metros)
 * que una simplificada al importarla (una curva queda en varios puntos separados, cada uno con parte del giro).
 * [{km, angle, conf, kind, side, icon}]
 */
export function findTurns(T, {angle, minGap}) {
  const n = T.line.length, vt = new Float64Array(n), line = new Int32Array(n);
  for (let i = 1; i < n; i++) {
    line[i] = line[i - 1] + (T.dir[i] == null ? 1 : 0);
    if (i < n - 1 && T.dir[i] != null && T.dir[i + 1] != null) vt[i] = turn(T.dir[i], T.dir[i + 1]);
  }
  const long = windowSums(T, vt, line, LONG), short = windowSums(T, vt, line, SHORT), out = [];
  for (let i = 1; i < n - 1; i++) {
    const L = long[i];
    if (Math.abs(L) < angle || Math.abs(vt[i]) < 1) continue; // solo en un punto que gira (no en los rectos de al lado)
    out.push({i, L, rank: Math.abs(L) + Math.abs(short[i]) / 100});
  }
  // el giro más fuerte de cada sitio: una curva da muchos puntos seguidos
  const kept = [];
  for (const x of out.sort((a, b) => b.rank - a.rank)) if (!kept.some(k => Math.abs(T.cum[k.i] - T.cum[x.i]) < Math.max(minGap, LONG))) kept.push(x);
  // la viñeta va en el punto que más gira del sitio, hacia el mismo lado (la esquina, no un punto de al lado con un poco
  // más de giro por el ruido del GPS; en una pista limpia, el propio vértice): así el dibujo del cruce (js/tulip.js), que
  // mira unos metros a cada lado, enseña el mismo giro que el texto. Si al moverse dos quedan juntas, queda la mayor.
  // sin pasar de medio camino a otro giro (cada uno, a su esquina)
  const at = kept.map(x => T.cum[x.i]).sort((a, b) => a - b);
  const moved = kept.map(({i, L, rank}) => {
    let j = i;
    const p = at.indexOf(T.cum[i]), lo = Math.max(T.cum[i] - LONG, p > 0 ? (at[p - 1] + T.cum[i]) / 2 : -Infinity);
    const hi = Math.min(T.cum[i] + LONG, p < at.length - 1 ? (at[p + 1] + T.cum[i]) / 2 : Infinity);
    const better = k => line[k] === line[i] && Math.sign(vt[k]) === Math.sign(L) && Math.abs(vt[k]) > Math.abs(vt[j]) + 0.5;
    for (let k = i - 1; k > 0 && T.cum[k] > lo; k--) if (better(k)) j = k;
    for (let k = i + 1; k < n - 1 && T.cum[k] < hi; k++) if (better(k)) j = k;
    const abrupt = Math.min(1, Math.max(0, short[j] / L));
    const conf = Math.min(0.85, 0.25 + 0.45 * abrupt * abrupt + (Math.abs(L) >= 75 ? 0.15 : 0));
    return {km: T.cum[j], angle: Math.round(L), conf: +conf.toFixed(2), ...turnKind(L), rank};
  });
  const done = [];
  for (const x of moved.sort((a, b) => b.rank - a.rank)) if (!done.some(k => Math.abs(k.km - x.km) < minGap)) done.push(x);
  return done.sort((a, b) => a.km - b.km).map(({rank: _r, ...x}) => x);
}

/** Confianza de lo que sale de OpenStreetMap (rbosm.js): datos, pero el mapa puede no estar al día. */
export const OSM_CONF = 0.95;
/** Un giro de la forma de la pista sin cruce de OpenStreetMap a menos de esto (km) es una curva: dudoso. */
const NO_JUNCTION = 0.06, CURVE_CONF = 0.35;
/** Clases de cruce de rbosm.osmFeatures (las usan también su dibujo, js/tulip.js, y rbosm para no repetir cruces). */
export const JUNCTIONS = new Set(['straight', 'fork', 'xturn', 'roundabout']);
/** ¿Hay caminos del mapa junto a la pista en el km? (cover: tramos [desde, hasta] de rbosm.osmFeatures). */
const covered = (cover, km) => (cover || []).some(([a, b]) => km >= a - 0.05 && km <= b + 0.05);
/** ¿Hay un cruce del mapa (osm: {items} de rbosm.osmFeatures) a menos de NO_JUNCTION del km? */
const junctionAt = (osm, km) => (osm?.items || []).some(x => JUNCTIONS.has(x.kind) && Math.abs(x.km - km) < NO_JUNCTION);
/** Un giro de la pista en km es una curva si el mapa tiene caminos allí y ningún cruce cerca. */
export const isCurve = (osm, km) => covered(osm?.cover, km) && !junctionAt(osm, km);
/**
 * Viñetas propuestas para la pista T con el perfil P (o sus valores cambiados): salida y llegada, puntos con nombre
 * de la pista, gasolineras (si el perfil las lleva), giros y, donde pasan más de maxGap km sin nada, «Sigue».
 * Con osm ({items, cover} de rbosm.osmFeatures, descargado antes): cruces (recto si el perfil lo lleva; con senderos,
 * solo a pie), rotondas, vados, puentes, túneles, barreras y firme, con su fuente; y donde hay mapa, los giros sin
 * cruce cerca quedan como dudosos (son curvas). Donde el mapa no tiene caminos, los giros valen como siempre.
 * Cada una: {km, kind, conf, icon, name?, side?, angle?, src?}; las de datos (salida, puntos) con confianza 1.
 */
export function suggest(T, P0, osm = null) {
  if (!T?.total) return [];
  const P = {...P0, minGap: Math.max(GAP_MIN.minGap, +P0.minGap || 0), maxGap: P0.maxGap > 0 ? Math.max(GAP_MIN.maxGap, P0.maxGap) : null};
  const rows = [{km: 0, kind: 'start', conf: 1, icon: '🏁'},
    ...T.pts.filter(x => (x.kind !== 'fuel' || P.fuel) && x.along > 0.05 && x.along < T.total - 0.05)
      .map(x => ({km: x.along, kind: x.kind === 'fuel' ? 'fuel' : 'pt', conf: 1, icon: x.kind === 'fuel' ? '⛽' : '📍', name: x.name})),
    {km: T.total, kind: 'end', conf: 1, icon: '🏁'}];
  const items = (osm?.items || []).filter(x => (P.straight || x.kind !== 'straight') && (P.foot || !x.foot));
  const map = items.map(({foot: _f, ...x}) => ({...x, conf: OSM_CONF, src: 'osm'})).filter(x => !rows.some(r => Math.abs(r.km - x.km) < Math.min(P.minGap, 0.05)));
  // un giro junto a un punto de la pista o a lo del mapa ya tiene viñeta; donde hay mapa y no cruce, es una curva
  const turns = findTurns(T, P).filter(x => ![...rows, ...map].some(r => Math.abs(r.km - x.km) < P.minGap) && !junctionAt(osm, x.km))
    .map(x => isCurve(osm, x.km) ? {...x, conf: Math.min(x.conf, CURVE_CONF)} : x);
  rows.push(...map);
  const all = [...rows, ...turns].sort((a, b) => a.km - b.km);
  if (!(P.maxGap > 0)) return all;
  const go = [];
  all.forEach((r, i) => { const b = all[i + 1]; if (!b) return; const n = Math.ceil((b.km - r.km) / P.maxGap) - 1;
    for (let k = 1; k <= n; k++) go.push({km: r.km + (b.km - r.km) * k / (n + 1), kind: 'go', conf: 1, icon: '⬆'}); });
  return [...all, ...go].sort((a, b) => a.km - b.km);
}

/** Texto de una propuesta: el nombre de la pista en la salida y la llegada, el del punto o gasolinera, o el del giro. */
export const genText = (x, ly) => x.kind === 'start' || x.kind === 'end' ? ly.name : x.kind === 'pt' || x.kind === 'fuel' ? x.name || t('u.unnamed')
  : t(`rb.g.${x.kind}${x.side || ''}`);

/** Confianza en palabras (clave de texto): seguro (datos), probable o dudoso. */
export const confLevel = c => c >= 0.9 ? 'sure' : c >= 0.6 ? 'likely' : 'doubt';
