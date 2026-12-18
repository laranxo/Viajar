// «¿Puedo dormir aquí?»: de quién es el terreno de un punto y qué se suele permitir. Es la idea de las tierras públicas
// de EE. UU. (dormir gratis y legal en BLM y bosques nacionales) llevada a todos los países con datos libres:
// - En todos los países: los espacios protegidos de OpenStreetMap (ODbL) que contienen el punto (Overpass, is_in):
//   parques nacionales, espacios protegidos, reservas naturales, zonas militares y tierras indígenas.
// - En EE. UU., además: el inventario de tierras públicas PAD-US del Servicio Geológico (USGS, CC0),
//   que dice quién gestiona el terreno (BLM, Servicio Forestal, Parques Nacionales…) y si está abierto al público.
// Las normas que se enseñan son las generales de cada gestor, con su fuente; las de cada sitio pueden ser otras.
// Sin DOM ni red: aquí las consultas, la lectura de las respuestas y la regla de cada terreno.

/** Fuentes de los datos y de las normas generales (consultadas el 2026-12-17). */
export const LAND_SRC = {
  osm: {name: 'OpenStreetMap (ODbL)', url: 'https://www.openstreetmap.org/copyright'}, // i18n: no
  padus: {name: 'USGS PAD-US 3.0', url: 'https://doi.org/10.5066/P9Q9LQ4B', // i18n: no
    api: 'https://services.arcgis.com/v01gqwM5QqNysAAi/ArcGIS/rest/services/Manager_Name/FeatureServer/0/query'},
  blm: {name: 'BLM, Camping on Public Lands', url: 'https://www.blm.gov/programs/recreation/camping'}, // i18n: no
  usfs: {name: 'USDA Forest Service, Dispersed camping', url: 'https://www.fs.usda.gov/r04/recreation/dispersed-camping'}, // i18n: no
  nps: {name: '36 CFR 2.10(b)(10)', url: 'https://www.ecfr.gov/current/title-36/chapter-I/part-2/section-2.10'}, // i18n: no
  wild: {name: '16 U.S.C. 1133(c)', url: 'https://www.law.cornell.edu/uscode/text/16/1133'} // i18n: no
};

/** Consulta de Overpass: las zonas de OpenStreetMap que contienen el punto y pueden cambiar lo que se permite. */
export const landQuery = p => `[out:json][timeout:25];is_in(${+p.lat},${+p.lon})->.a;(area.a[boundary~"^(national_park|protected_area|aboriginal_lands)$"];area.a[leisure=nature_reserve];area.a[landuse=military];);out tags;`; // i18n: no (consulta)

/** Consulta de PAD-US para un punto: gestor, figura, nombre y acceso público de cada zona que lo contiene. */
export const padusUrl = p => `${LAND_SRC.padus.api}?geometry=${+p.lon},${+p.lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=Mang_Name,Mang_Type,Des_Tp,Unit_Nm,Pub_Access&returnGeometry=false&f=json`; // i18n: no (consulta)

/**
 * Regla general de cada tipo de terreno: nivel (0 verde: se suele poder; 1 ámbar: mira sus normas; 2 rojo: no) y
 * fuente. El texto sale de las claves land.rule.<tipo>.
 */
export const LAND_RULES = {
  blm: {lvl: 0, src: 'blm'}, usfs: {lvl: 0, src: 'usfs'}, nps: {lvl: 1, src: 'nps'}, wild: {lvl: 1, src: 'wild'},
  park: {lvl: 1, src: 'osm'}, protected: {lvl: 1, src: 'osm'}, tribal: {lvl: 1, src: 'osm'}, ask: {lvl: 1, src: 'padus'},
  closed: {lvl: 2, src: 'padus'}, mil: {lvl: 2, src: 'osm'}, none: {lvl: 1, src: 'osm'}
};

/** Tipo de terreno de una zona de PAD-US según su gestor, su figura y su acceso. */
export function padusKind(a) {
  if (a.Pub_Access === 'XA' || a.Mang_Type === 'DOD' || a.Mang_Name === 'DOD') return a.Mang_Name === 'DOD' ? 'mil' : 'closed';
  if (a.Des_Tp === 'WA') return 'wild'; // zona virgen (Wilderness): sin vehículos
  if (a.Mang_Type === 'TRIB' || a.Mang_Name === 'BIA' || a.Mang_Name === 'TRIB') return 'tribal';
  return {BLM: 'blm', USFS: 'usfs', NPS: 'nps'}[a.Mang_Name] || 'ask';
}

/** Respuesta de PAD-US → zonas [{name, kind, mgr, src: 'padus'}], la más restrictiva primero. */
export function parsePadus(json) {
  const seen = new Set();
  return (json?.features || []).map(f => f.attributes || {}).map(a => ({name: a.Unit_Nm || '', mgr: a.Mang_Name || '', kind: padusKind(a), src: 'padus'}))
    .filter(z => { const k = z.kind + z.name; return !seen.has(k) && seen.add(k); }).sort(byLevel);
}

/** Tipo de terreno de una zona de OpenStreetMap según sus etiquetas. */
export function osmKind(tg) {
  if (tg.landuse === 'military') return 'mil';
  if (tg.boundary === 'aboriginal_lands') return 'tribal';
  if (tg.boundary === 'national_park' || ['1', '1a', '1b', '2'].includes(tg.protect_class)) return 'park';
  return 'protected';
}

/** Respuesta de Overpass → zonas [{name, kind, cls (protect_class), title, id, web, src: 'osm'}], la más restrictiva primero. */
export function parseLand(json) {
  return (json?.elements || []).filter(e => e.tags).map(e => ({
    name: e.tags.name || '', kind: osmKind(e.tags), cls: e.tags.protect_class || '', title: e.tags.protection_title || '', web: e.tags.website || '',
    id: e.id > 36e8 ? `relation/${e.id - 36e8}` : e.id > 24e8 ? `way/${e.id - 24e8}` : '', src: 'osm' // i18n: no (tipos de OSM)
  })).sort(byLevel);
}
const byLevel = (a, b) => LAND_RULES[b.kind].lvl - LAND_RULES[a.kind].lvl;

/**
 * Resultado para un punto: las zonas de PAD-US y de OpenStreetMap juntas, la más restrictiva primero, y el nivel
 * que manda (el peor). Sin zonas: «none» (nada protegido marcado; rigen las normas del país y puede ser privado).
 */
export function landVerdict(osmZones = [], padusZones = []) {
  // con PAD-US, sobran las zonas de OSM de uso sostenible (clases 5 y 6, como los bosques nacionales): PAD-US ya
  // dice quién las gestiona y su norma
  const osm = padusZones.length ? osmZones.filter(z => !['5', '6'].includes(z.cls)) : osmZones;
  const zones = [...padusZones, ...osm].sort(byLevel);
  const kind = zones[0]?.kind || 'none';
  return {zones, kind, lvl: LAND_RULES[kind].lvl};
}
