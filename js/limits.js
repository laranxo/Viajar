// Restricciones de la ruta para tu vehículo (OpenStreetMap): gálibos, anchos, largos y pesos máximos, prohibido a
// camiones o a vehículos de motor y pistas solo 4x4, en las calles y pistas por las que pasa la ruta. Es la idea del
// MVUM de los bosques de EE. UU. (qué pistas valen para cada vehículo) llevada a todos los países con datos libres.
// Cómo: OSRM da los nodos de OpenStreetMap por los que pasa cada tramo (annotations=nodes). De los archivos por país
// (js/sitefiles.js) o, si fallan, de Overpass salen las vías con restricciones que contienen dos de esos nodos seguidos:
// las de la ruta, no las que solo la cruzan.
// Se guardan las vías con sus etiquetas (S.live.limits) y se comparan con el vehículo al pintar: si cambias de
// vehículo, no hay que descargar de nuevo. Sin DOM ni red: aquí la consulta, la lectura y la comparación.
import {osmMeters} from './sites.js';
import {hasEngine, isAwd, isTruck, HGV_KG} from './vehicles.js';

/** Etiquetas de OpenStreetMap que se miran. */
export const LIMIT_KEYS = ['maxheight', 'maxheight:physical', 'maxwidth', 'maxwidth:physical', 'maxlength', // i18n: no (etiquetas de OSM)
  'maxweight', 'maxweightrating', 'maxweight:hgv', 'maxaxleload', 'hgv', 'motor_vehicle', 'vehicle', 'access', '4wd_only',
  'ford', 'depth']; // i18n: no
/** Formato de lo guardado: si sube, se descarga otra vez. */
export const LIMITS_FORMAT = 2; // 2: con peso para camiones, por eje y access (B-10); los vados no lo suben: lo guardado sigue valiendo
/** Nodos por consulta: una consulta por tramo, partida si el tramo es muy largo. */
export const NODES_PER_QUERY = 6000;
export const LIMITS_SOURCE = {source: 'OpenStreetMap (ODbL) · OSRM', url: 'https://www.openstreetmap.org/copyright'}; // i18n: no

/** Puntos de paso como mucho al pedir a OSRM los nodos de una ruta de ORS (la demo de OSRM admite pocos más). */
export const ORS_VIAS = 40;
/**
 * Puntos [lon, lat] por los que pedir a OSRM los nodos de un tramo de a a b: los dos extremos y, si la ruta guardada
 * es de ORS (camión, coche o bici), hasta ORS_VIAS puntos de su trazado, para comprobar las vías por las que va ORS y
 * no la ruta de coche de OSRM (B-10). route.geom puede estar guardado en el otro sentido (de b a a).
 */
export function routeVias(route, a, b) {
  const ends = [[+a.lon, +a.lat], [+b.lon, +b.lat]], g = route?.engine?.startsWith('ORS') && route.geom; // i18n: no (marca)
  if (!g || g.length < 3) return ends;
  const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  const pts = near(g[0], ends[0]) <= near(g[g.length - 1], ends[0]) ? g : [...g].reverse();
  const n = Math.min(ORS_VIAS, pts.length - 2);
  const mid = Array.from({length: n}, (_, i) => pts[Math.round((i + 1) * (pts.length - 1) / (n + 1))]);
  return [ends[0], ...mid, ends[1]];
}

/** Consulta de Overpass: las vías con alguna de esas etiquetas que pasan por los nodos (con sus nodos y coordenadas). */
// y los nodos de la ruta que son un vado (en OSM, casi todos los vados están en el nodo donde el camino cruza el agua)
export const limitsQuery = ids => `[out:json][timeout:120];node(id:${ids.join(',')})->.r;way(bn.r)[~"^(${LIMIT_KEYS.join('|')})$"~"."];out body geom;node.r[ford];out body;`; // i18n: no (consulta)

/** Peso de una etiqueta (maxweight) en kg: «7.5», «7,5 t», «12000 kg», «10 st» (toneladas cortas), «20000 lbs». */
export function osmKg(v) {
  if (!v) return null;
  const m = /^(\d+(?:\.\d+)?)\s*(t|kg|st|lbs?)?$/.exec(String(v).trim().replace(',', '.'));
  if (!m) return null;
  return Math.round(+m[1] * ({kg: 1, st: 907.185, lb: 0.453592, lbs: 0.453592}[m[2]] ?? 1000));
}

/** Etiquetas que se guardan de una vía: las restricciones y el nombre. */
export const limitTags = tags => Object.fromEntries([...LIMIT_KEYS, 'name', 'ref'].filter(k => tags[k]).map(k => [k, tags[k]]));
/**
 * Respuesta de Overpass + nodos del tramo en orden → vías de la ruta con restricción, en el orden de la ruta:
 * [{id, tags (solo las de LIMIT_KEYS y el nombre), at (fracción del tramo, 0-1), lat, lon}], y los vados en un nodo
 * de la ruta con node: true. where(i): posición del nodo i de la ruta, para las vías que no traen la de todos sus nodos.
 */
export function parseLimits(json, routeIds, where = () => ({})) {
  const pos = new Map(routeIds.map((id, i) => [id, i])), n = Math.max(1, routeIds.length - 1);
  return (json?.elements || []).flatMap(w => {
    if (w.type === 'node' && isFord(w.tags) && pos.has(w.id)) { // un vado en un nodo de la ruta
      const tags = Object.fromEntries(['ford', 'depth', 'name'].filter(k => w.tags[k] != null).map(k => [k, w.tags[k]]));
      return [{id: w.id, node: true, tags, at: +(pos.get(w.id) / n).toFixed(4), lat: +(+w.lat).toFixed(5), lon: +(+w.lon).toFixed(5)}];
    }
    if (w.type !== 'way' || !w.nodes) return [];
    // dos nodos seguidos de la vía también seguidos en la ruta (en un sentido u otro): la ruta va por ella
    // (se queda el primero en el sentido de la ruta: por donde entra en la vía)
    let hit = -1, first = Infinity;
    for (let k = 1; k < w.nodes.length; k++) {
      const a = pos.get(w.nodes[k - 1]), b = pos.get(w.nodes[k]);
      if (a == null || b == null || Math.abs(a - b) !== 1 || Math.min(a, b) > first) continue;
      first = Math.min(a, b); hit = a < b ? k - 1 : k;
    }
    if (hit < 0) return [];
    const tags = limitTags(w.tags || {});
    if (!restrictive(tags)) return [];
    const g = w.geometry?.[hit] || where(first);
    return [{id: w.id, tags, at: +(first / n).toFixed(4), lat: +(+g.lat).toFixed(5), lon: +(+g.lon).toFixed(5)}];
  }).sort((a, b) => a.at - b.at);
}

const NO_MOTOR = ['no', 'private', 'agricultural', 'forestry', 'agricultural;forestry'], OPEN = ['yes', 'designated']; // i18n: no (valores de OSM)
const NO_HGV = ['no', 'destination'], ONLY_4WD = ['yes', 'recommended']; // i18n: no (valores de OSM)
// acceso para vehículos de motor: manda la etiqueta más concreta (motor_vehicle, luego vehicle, luego access), como en OSM
const motorAccess = tags => tags.motor_vehicle ?? tags.vehicle ?? tags.access;
/** ¿La vía tiene alguna restricción para algún vehículo? Las que solo dicen «se puede pasar» (access=yes…) no se guardan. */
export const restrictive = tags => LIMIT_KEYS.some(k => tags[k] != null && !['hgv', 'motor_vehicle', 'vehicle', 'access', '4wd_only', 'ford', 'depth'].includes(k)) ||
  isFord(tags) || NO_MOTOR.includes(motorAccess(tags)) || NO_HGV.includes(tags.hgv) || ONLY_4WD.includes(tags['4wd_only']);
/** Vías de coche en las que cuenta también lo prohibido a vehículos de motor; en las de servicio (entradas, fincas), solo lo demás. Los transbordadores de coches cuentan como vías. */
const ROADS = /^((motorway|trunk|primary|secondary|tertiary)(_link)?|unclassified|residential|living_street|road|track)$/;
/** ¿Va esta vía en los archivos por país? Las de coche con alguna restricción; de las de servicio, no las que solo están prohibidas. */
export const inFiles = tags => ROADS.test(tags.highway) || tags.route === 'ferry' ? restrictive(tags)
  : tags.highway === 'service' && restrictive({...tags, motor_vehicle: undefined, vehicle: undefined, access: undefined}); // i18n: no
/** Etiquetas y valores que puede tener lo que va en los archivos ({etiqueta: [valores]}, sin valores = cualquiera), para filtrar OpenStreetMap. */
export const FILE_TAGS = {...Object.fromEntries(LIMIT_KEYS.filter(k => k.startsWith('max')).map(k => [k, []])), ford: [], hgv: NO_HGV, '4wd_only': ONLY_4WD,
  motor_vehicle: NO_MOTOR, vehicle: NO_MOTOR, access: NO_MOTOR};
/**
 * Grupo de los límites y vados en los archivos por país. Va aparte en la lista publicada (index.limites, no en files): las
 * versiones que no lo conocen no lo ven, porque guardan con cada país todo lo que hay en files.
 */
export const LIMITS = 'limites';
/** Todos los grupos de la lista publicada, también los límites: {grupo: [archivo]}. */
export const groupsIn = index => ({...index.files, [LIMITS]: index[LIMITS] || []});
/** ¿Es un vado (ford=yes, stepping_stones…; no ford=no)? */
export const isFord = tags => !!tags?.ford && tags.ford !== 'no';
/** Fuente de la profundidad de los vados (etiqueta depth en el vado). */
export const FORD_SRC = {name: 'OpenStreetMap, Key:ford', url: 'https://wiki.openstreetmap.org/wiki/Key:ford'}; // i18n: no
/** Parte de tu altura de vadeo por encima de la cual un vado con profundidad conocida es «justo» (el agua sube con la lluvia). */
export const FORD_MARGIN = 0.75;
/**
 * Un vado para el vehículo V: depth, su profundidad en el mapa (m, o null); V.ford, la altura de vadeo que puso el
 * usuario (la del manual de su vehículo). Más hondo que tu vadeo: no pasas (lvl 2); por encima de FORD_MARGIN de él:
 * justo (lvl 1, tight); sin profundidad o sin tu vadeo: mira antes (lvl 1); más somero: nada (null).
 * Devuelve {kind: 'ford', lvl, limit?, mine?, tight?}.
 */
export function fordIssue(depth, V) {
  const mine = +V?.ford > 0 ? +V.ford : 0, d = depth != null && Number.isFinite(+depth) ? +depth : null;
  if (d != null && mine) return d > mine ? {kind: 'ford', limit: d, mine, lvl: 2} : d > mine * FORD_MARGIN ? {kind: 'ford', limit: d, mine, lvl: 1, tight: true} : null;
  return {kind: 'ford', lvl: 1, ...d != null ? {limit: d} : {}, ...mine ? {mine} : {}};
}
/** Profundidad de un vado según sus etiquetas de OSM (m), o null. */
export const fordDepth = tags => osmMeters(tags?.depth);

/** Margen en metros por debajo del cual un gálibo, un ancho o un largo se avisa como «justo» (B-04). */
export const TIGHT_M = 0.10;
/**
 * Lo que no vale para este vehículo en una vía: [{kind, limit, mine, lvl, tight?, load?}] (lvl 2: no pasas; 1: ojo).
 * kind: height, width, length, weight (limit y mine en m o kg), hgv, motor, 4wd y ford (vado: fordIssue).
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
  if (hasEngine(V) && NO_MOTOR.includes(motorAccess(tags)) && !(heavy && OPEN.includes(tags.hgv))) out.push({kind: 'motor', lvl: 2});
  if (!isAwd(V) && hasEngine(V) && ['yes', 'recommended'].includes(tags['4wd_only'])) out.push({kind: '4wd', lvl: tags['4wd_only'] === 'yes' ? 2 : 1});
  const ford = isFord(tags) && fordIssue(fordDepth(tags), V);
  if (ford) out.push(ford);
  return out;
}

/**
 * Restricciones de la ruta para el vehículo: por cada vía guardada que no vale, una línea con el tramo y los km
 * desde el inicio del tramo. legs: R.legs de compute(); saved: S.live.limits.legs ({legKey: [vías]}).
 * Devuelve [{i (tramo), km, lat, lon, id, node? (un nodo de OSM: un vado), name, issues}] en el orden de la ruta.
 */
export function routeLimits(legs, saved, V, keyOf) {
  return legs.flatMap((r, i) => (saved?.[keyOf(r.l)] || []).flatMap(w => {
    const issues = wayIssues(w.tags, V);
    return issues.length ? [{i, km: Math.round(w.at * (r.km || 0)), lat: w.lat, lon: w.lon, id: w.id, ...w.node ? {node: true} : {}, name: w.tags.name || w.tags.ref || '', issues}] : [];
  }));
}
