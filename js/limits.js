// Restricciones de la ruta para tu vehículo (OpenStreetMap): gálibos, anchos, largos y pesos máximos, prohibido a
// camiones o a vehículos de motor y pistas solo 4x4, en las calles y pistas por las que pasa la ruta. Es la idea del
// MVUM de los bosques de EE. UU. (qué pistas valen para cada vehículo) llevada a todos los países con datos libres.
// Cómo: OSRM da los nodos de OpenStreetMap por los que pasa cada tramo (annotations=nodes) y Overpass devuelve las
// vías con restricciones que contienen dos de esos nodos seguidos: las de la ruta, no las que solo la cruzan.
// Se guardan las vías con sus etiquetas (S.live.limits) y se comparan con el vehículo al pintar: si cambias de
// vehículo, no hay que descargar de nuevo. Sin DOM ni red: aquí la consulta, la lectura y la comparación.
import {osmMeters} from './sites.js';
import {hasEngine, isAwd, isTruck, HGV_KG} from './vehicles.js';

/** Etiquetas de OpenStreetMap que se miran. */
export const LIMIT_KEYS = ['maxheight', 'maxheight:physical', 'maxwidth', 'maxwidth:physical', 'maxlength', 'maxweight', 'maxweightrating', 'maxweight:hgv', 'maxaxleload', 'hgv', 'motor_vehicle', 'access', '4wd_only']; // i18n: no (etiquetas de OSM)
/** Formato de lo guardado: si sube, se descarga otra vez. */
export const LIMITS_FORMAT = 2; // 2: con peso para camiones, por eje y access (B-10)
/** Nodos por consulta: una consulta por tramo, partida si el tramo es muy largo. */
export const NODES_PER_QUERY = 6000;
export const LIMITS_SOURCE = {source: 'OpenStreetMap (ODbL) · OSRM', url: 'https://www.openstreetmap.org/copyright'}; // i18n: no

/** Consulta de Overpass: las vías con alguna de esas etiquetas que pasan por los nodos (con sus nodos y coordenadas). */
export const limitsQuery = ids => `[out:json][timeout:120];node(id:${ids.join(',')});way(bn)[~"^(${LIMIT_KEYS.join('|')})$"~"."];out body geom;`; // i18n: no (consulta)

/** Peso de una etiqueta (maxweight) en kg: «7.5», «7,5 t», «12000 kg», «10 st» (toneladas cortas), «20000 lbs». */
export function osmKg(v) {
  if (!v) return null;
  const m = /^(\d+(?:\.\d+)?)\s*(t|kg|st|lbs?)?$/.exec(String(v).trim().replace(',', '.'));
  if (!m) return null;
  return Math.round(+m[1] * ({kg: 1, st: 907.185, lb: 0.453592, lbs: 0.453592}[m[2]] ?? 1000));
}

/**
 * Respuesta de Overpass + nodos del tramo en orden → vías de la ruta con restricción, en el orden de la ruta:
 * [{id, tags (solo las de LIMIT_KEYS y el nombre), at (fracción del tramo, 0-1), lat, lon}].
 */
export function parseLimits(json, routeIds) {
  const pos = new Map(routeIds.map((id, i) => [id, i])), n = Math.max(1, routeIds.length - 1);
  return (json?.elements || []).flatMap(w => {
    if (w.type !== 'way' || !w.nodes) return [];
    // dos nodos seguidos de la vía también seguidos en la ruta (en un sentido u otro): la ruta va por ella
    // (se queda el primero en el sentido de la ruta: por donde entra en la vía)
    let hit = -1;
    for (let k = 1; k < w.nodes.length && hit < 0; k++) {
      const a = pos.get(w.nodes[k - 1]), b = pos.get(w.nodes[k]);
      if (a != null && b != null && Math.abs(a - b) === 1) hit = a < b ? k - 1 : k;
    }
    if (hit < 0) return [];
    const tags = Object.fromEntries(Object.entries(w.tags || {}).filter(([k]) => LIMIT_KEYS.includes(k) || k === 'name' || k === 'ref'));
    const g = w.geometry?.[hit] || {};
    return [{id: w.id, tags, at: +(pos.get(w.nodes[hit]) / n).toFixed(4), lat: +(+g.lat).toFixed(5), lon: +(+g.lon).toFixed(5)}];
  }).sort((a, b) => a.at - b.at);
}

const NO_MOTOR = ['no', 'private', 'agricultural', 'forestry', 'agricultural;forestry']; // i18n: no (valores de OSM)
/** Margen en metros por debajo del cual un gálibo, un ancho o un largo se avisa como «justo» (B-04). */
export const TIGHT_M = 0.10;
/**
 * Lo que no vale para este vehículo en una vía: [{kind, limit, mine, lvl, tight?, load?}] (lvl 2: no pasas; 1: ojo).
 * kind: height, width, length, weight (limit y mine en m o kg), hgv, motor, 4wd.
 * Medidas: por debajo de lo tuyo, no pasas; igual o con menos de TIGHT_M de margen, «justo» (tight).
 * Peso: se compara con la MMA que pusiste y con el peso en orden de marcha (B-02): por debajo de los dos, no pasas;
 * entre uno y otro, depende de la carga (load). Las medidas son siempre las del vehículo del usuario.
 */
export function wayIssues(tags, V) {
  const out = [], num = x => +x || 0;
  const dim = (kind, keys, mine) => {
    const lim = Math.min(...keys.map(k => osmMeters(tags[k])).filter(x => x != null));
    if (!Number.isFinite(lim) || !(mine > 0)) return;
    if (lim < mine) out.push({kind, limit: lim, mine, lvl: 2});
    else if (lim - mine < TIGHT_M) out.push({kind, limit: lim, mine, lvl: 1, tight: true});
  };
  dim('height', ['maxheight', 'maxheight:physical'], num(V.height));
  dim('width', ['maxwidth', 'maxwidth:physical'], num(V.width));
  dim('length', ['maxlength'], num(V.length));
  const heavy = isTruck(V) || num(V.mma) > HGV_KG;
  const kg = Math.min(...['maxweight', 'maxweightrating', ...heavy ? ['maxweight:hgv'] : []].map(k => osmKg(tags[k])).filter(x => x != null));
  const run = num(V.weight), mma = num(V.mma), low = Math.min(...[run, mma].filter(x => x > 0)), high = Math.max(run, mma);
  if (Number.isFinite(kg) && high > 0) {
    if (kg < low) out.push({kind: 'weight', limit: kg, mine: low, lvl: 2});
    else if (kg < high) out.push({kind: 'weight', limit: kg, mine: high, lvl: 1, load: true});
  }
  // peso por eje: la app no sabe el de cada eje; si todo el vehículo pesa más que el límite, se avisa para que lo mires
  const axle = osmKg(tags.maxaxleload);
  if (axle != null && high > axle) out.push({kind: 'axle', limit: axle, mine: high, lvl: 1, load: true});
  if (heavy && tags.hgv === 'no') out.push({kind: 'hgv', lvl: 2});
  else if (heavy && tags.hgv === 'destination') out.push({kind: 'hgv', lvl: 1});
  if (hasEngine(V) && (NO_MOTOR.includes(tags.motor_vehicle) || NO_MOTOR.includes(tags.access))) out.push({kind: 'motor', lvl: 2});
  if (!isAwd(V) && hasEngine(V) && ['yes', 'recommended'].includes(tags['4wd_only'])) out.push({kind: '4wd', lvl: tags['4wd_only'] === 'yes' ? 2 : 1});
  return out;
}

/**
 * Restricciones de la ruta para el vehículo: por cada vía guardada que no vale, una línea con el tramo y los km
 * desde el inicio del tramo. legs: R.legs de compute(); saved: S.live.limits.legs ({legKey: [vías]}).
 * Devuelve [{i (tramo), km, lat, lon, id, name, issues}] en el orden de la ruta.
 */
export function routeLimits(legs, saved, V, keyOf) {
  return legs.flatMap((r, i) => (saved?.[keyOf(r.l)] || []).flatMap(w => {
    const issues = wayIssues(w.tags, V);
    return issues.length ? [{i, km: Math.round(w.at * (r.km || 0)), lat: w.lat, lon: w.lon, id: w.id, name: w.tags.name || w.tags.ref || '', issues}] : [];
  }));
}
