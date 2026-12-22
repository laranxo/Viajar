// ¿Puede ir tu vehículo por esta pista? (fase 2 de las ideas de apps 4x4 y moto, Manu 2026-12-21). Con los caminos de
// OpenStreetMap que ya se descargan para el roadbook (js/rbosm.js), cada trozo de una pista importada sale apto, dudoso
// o no apto para TU vehículo: el estado del firme (smoothness) y el tipo de pista (tracktype) según la clase de vehículo,
// el ancho del camino contra el tuyo, y los gálibos, pesos, accesos y «solo 4x4» de js/limits.js. Si el mapa no dice
// nada de una pista, queda «sin dato»: nunca apta por suponer. Las medidas son siempre las del vehículo del usuario.
// Sin DOM ni red: se prueba con node --test.
import {LIMIT_KEYS, wayIssues, fordIssue} from './limits.js';
import {osmMeters} from './sites.js';
import {hasEngine, isAwd, isFoot} from './vehicles.js';
import {pointAt} from './rbedit.js';

/** De dónde salen las escalas (cada dato con su fuente). */
export const FIT_SRC = [{name: 'OpenStreetMap, Key:smoothness', url: 'https://wiki.openstreetmap.org/wiki/Key:smoothness'}, // i18n: no
  {name: 'OpenStreetMap, Key:tracktype', url: 'https://wiki.openstreetmap.org/wiki/Key:tracktype'}]; // i18n: no
/** Etiquetas de OSM de un camino que cuentan para la aptitud: se guardan solo estas, para que la pista pese poco (los vados van aparte, por puntos: trackFit). */
export const FIT_KEYS = [...LIMIT_KEYS.filter(k => !['ford', 'depth'].includes(k)), 'highway', 'tracktype', 'smoothness', 'surface', 'width', 'est_width', 'motorcycle']; // i18n: no
/** Las etiquetas de un camino que cuentan (texto corto), sin las demás. */
export const fitTags = (tags = {}) => Object.fromEntries(FIT_KEYS.filter(k => tags[k] != null).map(k => [k, String(tags[k]).slice(0, 40)]));

/** Estado del firme de mejor a peor (Key:smoothness) y tipo de pista de más firme a más blanda (Key:tracktype). */
export const SMOOTH = ['excellent', 'good', 'intermediate', 'bad', 'very_bad', 'horrible', 'very_horrible', 'impassable']; // i18n: no
export const TRACK = ['grade1', 'grade2', 'grade3', 'grade4', 'grade5']; // i18n: no
/**
 * Hasta dónde va cada clase de vehículo: [lo peor que es apto, lo peor que es dudoso] en SMOOTH (sm) y TRACK (tt); más
 * allá, no apto. Según la wiki de OSM: «bad» lo pasa un coche normal o una bici de trekking, «very_bad» un coche alto o
 * una bici de montaña, «horrible» un todoterreno y «very_horrible» un tractor o un quad. Los coches, autocaravanas y
 * camiones sin 4x4 se quedan un escalón por debajo del coche normal (más peso y menos altura libre): «bad» ya es dudoso.
 * En tracktype, grade1 y grade2 son firmes; grade3 mezcla; grade4 y grade5 son blandos (barro con lluvia).
 */
export const FIT_MAX = {
  road: {sm: [2, 3], tt: [1, 2]},
  awd: {sm: [5, 6], tt: [4, 4]},
  moto: {sm: [3, 5], tt: [2, 4]},
  bike: {sm: [3, 5], tt: [2, 4]},
  foot: {sm: [7, 7], tt: [4, 4]}
};
/** Clase del vehículo para la pista: a pie, bici, moto, 4x4 o de carretera (coche, autocaravana o camión sin 4x4). */
export const fitClass = V => isFoot(V) ? 'foot' : !hasEngine(V) ? 'bike' : V.type === 'moto' ? 'moto' : isAwd(V) ? 'awd' : 'road'; // i18n: no
/** Margen (m) por encima de tu ancho por debajo del cual un camino es estrecho (dudoso). */
export const WIDTH_MARGIN = 0.5;
const PATHS = /^(path|footway|bridleway|steps|cycleway|pedestrian)$/; // i18n: no (etiquetas OSM)
const PAVED = /^(asphalt|paved|concrete|concrete:.*|paving_stones|sett|chipseal)$/; // i18n: no (etiquetas OSM)

/**
 * Aptitud de un camino (sus etiquetas de OSM) para el vehículo V: {lvl, why}. lvl 0 apto, 1 dudoso, 2 no apto, -1 sin
 * dato (una pista sin smoothness, tracktype ni firme asfaltado). why: [{kind, lvl, …}] con smooth y track (su valor
 * en v), width (limit y mine en m), path (senda que no es para vehículos), nodata y los de limits.wayIssues.
 */
export function wayFit(tags = {}, V) {
  const c = fitClass(V), M = FIT_MAX[c], why = [], hw = tags.highway || '';
  const scale = (kind, list, v, [ok, doubt]) => {
    const i = list.indexOf(v);
    if (i > ok) why.push({kind, v, lvl: i > doubt ? 2 : 1});
  };
  scale('smooth', SMOOTH, tags.smoothness, M.sm);
  scale('track', TRACK, tags.tracktype, M.tt);
  const motor = hasEngine(V);
  const open = v => ['yes', 'designated', 'permissive'].includes(v); // i18n: no (valores de OSM)
  if (motor && PATHS.test(hw) && !open(tags.motor_vehicle) && !(c === 'moto' && open(tags.motorcycle))) why.push({kind: 'path', lvl: 2});
  if (c === 'bike' && hw === 'steps') why.push({kind: 'path', lvl: 2});
  const w = Math.min(...['width', 'est_width'].map(k => osmMeters(tags[k])).filter(x => x != null)), mine = +V.width || 0;
  if (motor && Number.isFinite(w) && mine > 0 && !tags.maxwidth && w < mine + WIDTH_MARGIN) why.push({kind: 'width', limit: w, mine, lvl: w < mine ? 2 : 1});
  why.push(...wayIssues(tags, V));
  const known = SMOOTH.includes(tags.smoothness) || TRACK.includes(tags.tracktype) || PAVED.test(tags.surface || ''); // un valor raro no cuenta
  if (!why.length && hw === 'track' && !known && c !== 'foot') return {lvl: -1, why: [{kind: 'nodata', lvl: -1}]};
  return {lvl: Math.max(0, ...why.map(x => x.lvl)), why};
}

/**
 * Lo peor de varios vehículos (un convoy: Vs) en un camino: {lvl, why}. Un no apto o dudoso de cualquiera manda; si no
 * hay ninguno y a alguno le falta el dato, sin dato.
 */
export function groupFit(tags, Vs) {
  const all = Vs.map(V => wayFit(tags, V)), why = [];
  for (const f of all) for (const x of f.why) if (!why.some(y => JSON.stringify(y) === JSON.stringify(x))) why.push(x);
  const lvl = Math.max(...all.map(f => f.lvl));
  return lvl > 0 ? {lvl, why: why.filter(x => x.lvl > 0)} : all.some(f => f.lvl < 0) ? {lvl: -1, why: [{kind: 'nodata', lvl: -1}]} : {lvl: 0, why: []};
}

/**
 * Aptitud de toda una pista: ways = [[desde, hasta, etiquetas], …] (km de la pista, de rbosm), Vs = el vehículo o los
 * del convoy (manda el peor en cada trozo), total (km) e items (lo que encontró rbosm por la pista: de ahí salen los
 * vados, con su profundidad si el mapa la sabe). Devuelve {parts: [{from, to, lvl, why}] tramos seguidos con lo mismo,
 * km: {ok, doubt, no, nodata, none}, fords: [{from, to (el km del vado), depth, lvl, why}]}; none son los km sin
 * camino del mapa junto a la pista.
 */
export function trackFit(ways, Vs, total, items = []) {
  const list = [Vs].flat(), parts = [], km = {ok: 0, doubt: 0, no: 0, nodata: 0, none: 0}, KEY = {0: 'ok', 1: 'doubt', 2: 'no', '-1': 'nodata'};
  for (const [from, to, tags] of ways || []) {
    const f = groupFit(tags, list), sig = JSON.stringify(f.why), last = parts.at(-1);
    km[KEY[f.lvl]] += to - from;
    if (last && last.sig === sig && from - last.to < 0.05) last.to = to;
    else parts.push({from, to, lvl: f.lvl, why: f.why, sig});
  }
  km.none = Math.max(0, total - km.ok - km.doubt - km.no - km.nodata);
  return {parts: parts.map(({sig: _s, ...p}) => p), km, fords: fordsFit(items, list)};
}

/**
 * Los vados de la pista (items de rbosm) para tu vehículo o el convoy: con cada uno, lo peor de todos (limits.fordIssue).
 * En un convoy con motor, las bicis y los de a pie no cuentan (no tienen altura de vadeo), como en convoy.envelope.
 */
export function fordsFit(items, Vs) {
  if (Vs.some(hasEngine)) Vs = Vs.filter(hasEngine);
  return (items || []).filter(x => x.kind === 'ford').map(x => {
    const worst = Vs.map(V => fordIssue(x.depth, V)).filter(Boolean).sort((a, b) => b.lvl - a.lvl)[0];
    return {from: x.km, to: x.km, depth: x.depth ?? null, lvl: worst?.lvl || 0, why: worst ? [worst] : []};
  });
}

/**
 * Líneas [[lon, lat], …] de la pista preparada T (follow.prepare) entre los km from y to: empiezan y acaban justo ahí
 * (aunque no haya punto) y se parten donde la pista tiene un hueco (dos líneas). Búsqueda binaria: va bien con pistas largas.
 */
export function partLines(T, from, to) {
  const c = T.cum, out = [];
  let lo = 0, hi = c.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] <= from) lo = m + 1; else hi = m; }
  const at = km => { const p = pointAt(T, km); return [p.lon, p.lat]; };
  let cur = [at(from)];
  for (let k = lo; k < c.length && c[k] < to; k++) {
    if (T.dir[k] == null) { if (cur.length > 1) out.push(cur); cur = []; } // hueco: otra línea
    cur.push([T.line[k].lon, T.line[k].lat]);
  }
  cur.push(at(to));
  if (cur.length > 1) out.push(cur);
  return out;
}

/** El siguiente trozo dudoso o no apto por delante de along (km), o en el que estás, a menos de within km; null si no hay. */
export const fitAhead = (parts, along, within = 20) => parts.find(p => p.lvl > 0 && p.to > along && p.from - along <= within) || null;
