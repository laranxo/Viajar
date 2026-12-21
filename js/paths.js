// Caminos y marcha, para la bici y a pie: tipo de firme de una vía de OpenStreetMap (asfalto, tierra o sendero), dificultad
// de un sendero (escala SAC) y tiempo de marcha a pie con la regla de Naismith. Sin DOM ni red: se prueba con node --test.

/** Firmes de OSM (clave surface) que cuentan como asfalto; los demás conocidos, como tierra. Fuente: wiki de OSM, Key:surface. */
const PAVED = new Set(['paved', 'asphalt', 'chipseal', 'concrete', 'concrete:plates', 'concrete:lanes', 'paving_stones', // i18n: no (etiquetas OSM)
  'sett', 'unhewn_cobblestone', 'cobblestone', 'metal', 'wood', 'bricks']); // i18n: no
const UNPAVED = new Set(['unpaved', 'compacted', 'fine_gravel', 'gravel', 'shells', 'rock', 'pebblestone', 'ground', 'dirt', 'earth', // i18n: no (etiquetas OSM)
  'grass', 'grass_paver', 'mud', 'sand', 'woodchips', 'snow', 'ice', 'salt']); // i18n: no
/** Vías de OSM que son senderos de verdad (clave highway); path solo si no es un carril señalizado para bicis o peatones. */
const TRAILS = new Set(['bridleway', 'via_ferrata']); // i18n: no (etiquetas OSM)
/** Aceras, escaleras y carriles bici o peatonales: sin firme apuntado, se suponen asfaltados (casi siempre en ciudad). */
const WALKWAYS = new Set(['footway', 'steps', 'cycleway', 'pedestrian']); // i18n: no (etiquetas OSM)
export const SURFACE_SRC = {name: 'OpenStreetMap, Key:surface', url: 'https://wiki.openstreetmap.org/wiki/Key:surface'}; // i18n: no

/**
 * Firme de una vía por sus etiquetas de OSM: {cls: 'asfalto' | 'tierra' | 'sendero', guess}. Un sendero (path sin
 * firme asfaltado, con escala SAC, de herradura o vía ferrata) es sendero. guess = true cuando no tiene firme apuntado y
 * se deduce del tipo de vía (pista → tierra salvo grade1; path → sendero salvo carril señalizado; acera o carretera → asfalto).
 */
export function surfaceOf(tags = {}) {
  const s = tags.surface, hw = tags.highway, lane = [tags.bicycle, tags.foot].includes('designated');
  if (PAVED.has(s)) return {cls: 'asfalto', guess: false};
  if (TRAILS.has(hw) || (hw === 'path' || WALKWAYS.has(hw)) && tags.sac_scale) return {cls: 'sendero', guess: false};
  if (hw === 'path' && UNPAVED.has(s)) return {cls: lane ? 'tierra' : 'sendero', guess: false};
  if (UNPAVED.has(s)) return {cls: 'tierra', guess: false};
  if (hw === 'track') return {cls: tags.tracktype === 'grade1' ? 'asfalto' : 'tierra', guess: true};
  if (hw === 'path') return {cls: lane ? 'asfalto' : 'sendero', guess: true};
  return {cls: 'asfalto', guess: true};
}

/** Km por firme de una lista de trozos [{km, tags}]: {asfalto, tierra, sendero, guess (km deducidos)}. */
export function surfaceKm(parts) {
  const out = {asfalto: 0, tierra: 0, sendero: 0, guess: 0};
  for (const {km, tags} of parts) { const s = surfaceOf(tags); out[s.cls] += km; if (s.guess) out.guess += km; }
  return out;
}

/** Escala SAC de senderismo (clave sac_scale de OSM) de T1 a T6. Fuente: wiki de OSM, Key:sac_scale. */
export const SAC = ['hiking', 'mountain_hiking', 'demanding_mountain_hiking', 'alpine_hiking', 'demanding_alpine_hiking', // i18n: no (etiquetas OSM)
  'difficult_alpine_hiking']; // i18n: no
export const SAC_SRC = {name: 'OpenStreetMap, Key:sac_scale', url: 'https://wiki.openstreetmap.org/wiki/Key:sac_scale'}; // i18n: no
/** Grado SAC (1-6) de una vía, o 0 si no lo tiene. */
export const sacGrade = (tags = {}) => SAC.indexOf(tags.sac_scale) + 1;

/** Regla de Naismith: 5 km/h en llano y una hora más por cada 600 m de subida (editables). */
export const NAISMITH = {kmh: 5, climbMh: 600, src: {name: 'Naismith (1892)', url: 'https://en.wikipedia.org/wiki/Naismith%27s_rule'}}; // i18n: no
/** Horas de marcha a pie para km y metros de subida, a kmh en llano y climbMh metros de subida por hora. */
export const walkHours = (km, upM = 0, kmh = NAISMITH.kmh, climbMh = NAISMITH.climbMh) => Math.max(0, km) / kmh + Math.max(0, upM) / climbMh;

/**
 * Tipo de camino de cada tramo de la ruta, con la misma idea que las restricciones (js/limits.js): OSRM da los nodos de
 * OpenStreetMap por los que pasa y Overpass, las vías (highway) que los contienen y la posición de cada nodo.
 */
export const PATHS_FORMAT = 1;
/** Consulta de Overpass: los nodos (posición) y las vías con highway que pasan por ellos. */
export const pathsQuery = ids => `[out:json][timeout:120];node(id:${ids.join(',')})->.n;.n out skel qt;way(bn.n)["highway"];out body qt;`; // i18n: no (consulta)
const KM_LAT = 111.195, RAD = Math.PI / 180;
/**
 * Respuesta de Overpass + nodos del tramo en orden → km por firme del tramo y la dificultad SAC más alta:
 * {asfalto, tierra, sendero, guess, sac, km}. Cada par de nodos seguidos cuenta con la vía que los une (si dos vías
 * comparten el par, la primera); los pares sin vía (huecos en la respuesta) no cuentan.
 */
export function parsePaths(json, ids) {
  const at = new Map(), pair = new Map(), els = json?.elements || [];
  for (const e of els) if (e.type === 'node') at.set(e.id, e);
  for (const w of els) if (w.type === 'way' && w.nodes) for (let k = 1; k < w.nodes.length; k++) {
    const key = `${Math.min(w.nodes[k - 1], w.nodes[k])}-${Math.max(w.nodes[k - 1], w.nodes[k])}`;
    if (!pair.has(key)) pair.set(key, w.tags || {});
  }
  const out = {asfalto: 0, tierra: 0, sendero: 0, guess: 0, sac: 0, km: 0};
  for (let i = 1; i < ids.length; i++) {
    const a = at.get(ids[i - 1]), b = at.get(ids[i]), tags = pair.get(`${Math.min(ids[i - 1], ids[i])}-${Math.max(ids[i - 1], ids[i])}`);
    if (!a || !b || !tags) continue;
    const km = Math.hypot(b.lat - a.lat, (b.lon - a.lon) * Math.cos((a.lat + b.lat) / 2 * RAD)) * KM_LAT, s = surfaceOf(tags);
    out[s.cls] += km; out.km += km;
    if (s.guess) out.guess += km;
    out.sac = Math.max(out.sac, sacGrade(tags));
  }
  return out;
}
/** Suma de varios tramos (los de surfaceKm/parsePaths) en uno. */
export const addPaths = list => list.reduce((s, x) => Object.fromEntries(Object.keys(s).map(k => [k, k === 'sac' ? Math.max(s.sac, x.sac || 0) : s[k] + (x[k] || 0)])),
  {asfalto: 0, tierra: 0, sendero: 0, guess: 0, sac: 0, km: 0});
