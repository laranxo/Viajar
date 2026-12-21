// ¿Puede ir tu vehículo por esta pista? (fase 2 de las ideas de apps 4x4 y moto, Manu 2026-12-21). Con los caminos de
// OpenStreetMap que ya se descargan para el roadbook (js/rbosm.js), cada trozo de una pista importada sale apto, dudoso
// o no apto para TU vehículo: el estado del firme (smoothness) y el tipo de pista (tracktype) según la clase de vehículo,
// el ancho del camino contra el tuyo, y los gálibos, pesos, accesos y «solo 4x4» de js/limits.js. Si el mapa no dice
// nada de una pista, queda «sin dato»: nunca apta por suponer. Las medidas son siempre las del vehículo del usuario.
// Sin DOM ni red: se prueba con node --test.
import {LIMIT_KEYS, wayIssues} from './limits.js';
import {osmMeters} from './sites.js';
import {hasEngine, isAwd, isFoot} from './vehicles.js';

/** De dónde salen las escalas (cada dato con su fuente). */
export const FIT_SRC = [{name: 'OpenStreetMap, Key:smoothness', url: 'https://wiki.openstreetmap.org/wiki/Key:smoothness'}, // i18n: no
  {name: 'OpenStreetMap, Key:tracktype', url: 'https://wiki.openstreetmap.org/wiki/Key:tracktype'}]; // i18n: no
/** Etiquetas de OSM de un camino que cuentan para la aptitud: se guardan solo estas, para que la pista pese poco. */
export const FIT_KEYS = [...LIMIT_KEYS, 'highway', 'tracktype', 'smoothness', 'surface', 'width', 'est_width']; // i18n: no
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
  if (motor && PATHS.test(hw) && !['yes', 'designated', 'permissive'].includes(tags.motor_vehicle)) why.push({kind: 'path', lvl: 2});
  if (c === 'bike' && hw === 'steps') why.push({kind: 'path', lvl: 2});
  const w = Math.min(...['width', 'est_width'].map(k => osmMeters(tags[k])).filter(x => x != null)), mine = +V.width || 0;
  if (motor && Number.isFinite(w) && mine > 0 && !tags.maxwidth && w < mine + WIDTH_MARGIN) why.push({kind: 'width', limit: w, mine, lvl: w < mine ? 2 : 1});
  why.push(...wayIssues(tags, V));
  const known = tags.smoothness || tags.tracktype || PAVED.test(tags.surface || '');
  if (!why.length && hw === 'track' && !known && c !== 'foot') return {lvl: -1, why: [{kind: 'nodata', lvl: -1}]};
  return {lvl: Math.max(0, ...why.map(x => x.lvl)), why};
}

/**
 * Aptitud de toda una pista: ways = [[desde, hasta, etiquetas], …] (km de la pista, de rbosm) y total (km). Devuelve
 * {parts: [{from, to, lvl, why}] tramos seguidos con lo mismo, km: {ok, doubt, no, nodata, none}}; none son los km sin
 * camino del mapa junto a la pista (una pista que el mapa no tiene).
 */
export function trackFit(ways, V, total) {
  const parts = [], km = {ok: 0, doubt: 0, no: 0, nodata: 0, none: 0}, KEY = {0: 'ok', 1: 'doubt', 2: 'no', '-1': 'nodata'};
  for (const [from, to, tags] of ways || []) {
    const f = wayFit(tags, V), sig = JSON.stringify(f.why), last = parts.at(-1);
    km[KEY[f.lvl]] += to - from;
    if (last && last.sig === sig && from - last.to < 0.05) last.to = to;
    else parts.push({from, to, lvl: f.lvl, why: f.why, sig});
  }
  km.none = Math.max(0, total - km.ok - km.doubt - km.no - km.nodata);
  return {parts: parts.map(({sig: _s, ...p}) => p), km};
}

/** El siguiente trozo dudoso o no apto por delante de along (km), o en el que estás, a menos de within km; null si no hay. */
export const fitAhead = (parts, along, within = 20) => parts.find(p => p.lvl > 0 && p.to > along && p.from - along <= within) || null;
