// Caminos y marcha, para la bici y a pie: tipo de firme de una vía de OpenStreetMap (asfalto, tierra o sendero), dificultad
// de un sendero (escala SAC) y tiempo de marcha a pie con la regla de Naismith. Sin DOM ni red: se prueba con node --test.

/** Firmes de OSM (clave surface) que cuentan como asfalto; los demás conocidos, como tierra. Fuente: wiki de OSM, Key:surface. */
const PAVED = new Set(['paved', 'asphalt', 'chipseal', 'concrete', 'concrete:plates', 'concrete:lanes', 'paving_stones', // i18n: no (etiquetas OSM)
  'sett', 'unhewn_cobblestone', 'cobblestone', 'metal', 'wood', 'bricks']); // i18n: no
const UNPAVED = new Set(['unpaved', 'compacted', 'fine_gravel', 'gravel', 'shells', 'rock', 'pebblestone', 'ground', 'dirt', 'earth', // i18n: no (etiquetas OSM)
  'grass', 'grass_paver', 'mud', 'sand', 'woodchips', 'snow', 'ice', 'salt']); // i18n: no
/** Vías de OSM que son senderos o caminos estrechos (clave highway). */
const TRAILS = new Set(['path', 'footway', 'bridleway', 'steps', 'via_ferrata']); // i18n: no (etiquetas OSM)
export const SURFACE_SRC = {name: 'OpenStreetMap, Key:surface', url: 'https://wiki.openstreetmap.org/wiki/Key:surface'}; // i18n: no

/**
 * Firme de una vía por sus etiquetas de OSM: {cls: 'asfalto' | 'tierra' | 'sendero', guess}. guess = true cuando no
 * tiene firme apuntado y se deduce del tipo de vía (pista → tierra salvo grade1; carretera → asfalto).
 */
export function surfaceOf(tags = {}) {
  const s = tags.surface, hw = tags.highway;
  if (TRAILS.has(hw) && !PAVED.has(s)) return {cls: 'sendero', guess: false};
  if (PAVED.has(s)) return {cls: 'asfalto', guess: false};
  if (UNPAVED.has(s)) return {cls: 'tierra', guess: false};
  if (hw === 'track') return {cls: tags.tracktype === 'grade1' ? 'asfalto' : 'tierra', guess: true};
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
