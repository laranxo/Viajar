// Avisos oficiales e incendios por delante, de fuentes públicas gratuitas y sin clave. En EE. UU. y Canadá: NWS
// (servicio meteorológico de EE. UU., dominio público), Environment Canada (MSC GeoMet, licencia abierta del Gobierno
// de Canadá) e incendios en curso del NIFC (centro interagencias de incendios de EE. UU., WFIGS, dominio público).
// En el resto (Europa, norte de África, Turquía): incendios de los últimos días de EFFIS (Copernicus, CC BY 4.0), que el
// workflow Incendios deja cada 3 horas en Hugging Face porque EFFIS no se deja leer desde el navegador.
// Aquí solo las URL, la lectura de las respuestas y el resumen: la descarga está en online.js. Sin DOM: se prueba con node --test.
import {t, getLang} from './i18n.js';
import {haversine, fdate} from './util.js';

const FIRES_API = 'https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query';
/** Fuentes (nombres propios: sin traducir). */
export const ALERT_SRC = {
  nws: {name: 'NWS (weather.gov)', url: 'https://www.weather.gov/', api: 'https://api.weather.gov/alerts/active'}, // i18n: no
  eccc: {name: 'Environment Canada', url: 'https://weather.gc.ca/', api: 'https://api.weather.gc.ca/collections/weather-alerts/items'}, // i18n: no
  fires: {name: 'NIFC WFIGS', url: 'https://data-nifc.opendata.arcgis.com/', api: FIRES_API}, // i18n: no
  effis: {name: 'EFFIS (Copernicus)', url: 'https://forest-fire.emergency.copernicus.eu/', api: 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/incendios.json'} // i18n: no
};
/** Días hacia atrás de los incendios de EFFIS (el archivo trae 7; se vuelve a filtrar por si está viejo). */
export const EFFIS_DAYS = 7;
/** Incendios a menos de estos km de la ruta, mirando cada 25 km de los próximos 300 km (los avisos, en los puntos del viento). */
export const FIRE_KM = 50;
export const FIRE_STEPS = Array.from({length: 13}, (_, i) => i * 25);
/** Antigüedad (h) a partir de la cual se renuevan solos al abrir En ruta (como el viento). */
export const ALERTS_STALE = 1;

/** Norteamérica a grandes rasgos (EE. UU., Canadá, Alaska y Hawái): solo ahí hay fuentes de avisos. */
export const inNorthAmerica = p => p && +p.lat > 18 && +p.lat < 84 && +p.lon < -52 && +p.lon > -180;

/** Puntos donde preguntar al NWS: fuera de Canadá al norte del paralelo 49 (salvo Alaska, al oeste del meridiano 141). */
export const nwsPoint = p => inNorthAmerica(p) && (+p.lat < 49 || +p.lon < -141);
/** Avisos en vigor del NWS en un punto (una petición por punto; fuera de EE. UU. contesta con error y se ignora). */
export const nwsUrl = p => `${ALERT_SRC.nws.api}?status=actual&point=${(+p.lat).toFixed(4)},${(+p.lon).toFixed(4)}`;

/** Rectángulo [oeste, sur, este, norte] que cubre los puntos con un margen de km. */
export function bboxOf(pts, km = 0) {
  const lat = pts.map(p => +p.lat), lon = pts.map(p => +p.lon), dLat = km / 110.57;
  const dLon = km / (111.32 * Math.cos(Math.max(...lat.map(Math.abs)) * Math.PI / 180) || 1);
  const r = x => +x.toFixed(3);
  return [r(Math.min(...lon) - dLon), r(Math.min(...lat) - dLat), r(Math.max(...lon) + dLon), r(Math.max(...lat) + dLat)];
}
/** Avisos de Environment Canada que tocan el rectángulo de los puntos (una sola petición). */
export const ecccUrl = pts => `${ALERT_SRC.eccc.api}?f=json&limit=200&bbox=${bboxOf(pts).join(',')}`;
/** Incendios forestales en curso del NIFC alrededor de los puntos (una sola petición, solo los campos que se usan). */
export const firesUrl = pts => {
  const [w, s, e, n] = bboxOf(pts, FIRE_KM);
  return `${ALERT_SRC.fires.api}?where=${encodeURIComponent("IncidentTypeCategory='WF'")}&geometry=${w},${s},${e},${n}` + // i18n: no (consulta)
    '&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outSR=4326' +
    '&outFields=IncidentName,IncidentSize,PercentContained,FireDiscoveryDateTime,POOState&returnGeometry=true&f=json';
};

/** Clase del aviso por su nombre (inglés o francés), para el icono: fuego, crecida, nieve, calor, viento, tormenta, humo. */
const KINDS = [['fire', /red flag|fire|feu/i], ['flood', /flood|inond|crue/i], ['winter', /winter|snow|blizzard|ice|freez|frost|neige|glace|gel|poudrerie|froid|cold|wind ?chill/i],
  ['heat', /heat|chaleur/i], ['storm', /thunder|tornado|hurricane|tropical|orage|ouragan/i], ['wind', /wind|dust|vent|poussi/i], ['smoke', /smoke|air quality|fum|qualit/i]];
export const ALERT_ICON = {fire: '🔥', flood: '🌊', winter: '❄', heat: '🥵', storm: '⛈', wind: '💨', smoke: '🌫', other: '⚠'};
/** Clase de un aviso por su nombre (inglés o francés), para elegir su icono en ALERT_ICON; 'other' si no la reconoce. */
export const alertKind = name => (KINDS.find(([, re]) => re.test(name || '')) || ['other'])[0];

const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
/** Nivel 2 (peligro) para lo extremo o grave y los «warning»; 1 (aviso) para el resto. */
const NWS_LVL = {Extreme: 2, Severe: 2};

/**
 * Respuesta del NWS (GeoJSON) de un punto p ({km, to}) → [{id, src, lvl, kind, name, area, ends, km, to}].
 * Sin respuesta o sin avisos, lista vacía. Los mensajes de anulación no cuentan.
 */
export function parseNws(json, p = {}) {
  return (json?.features || []).map(f => f.properties || {}).filter(x => x.event && x.messageType !== 'Cancel').map(x => ({ // i18n: no (valor de la API)
    id: x.id || x['@id'] || `${x.event}|${x.areaDesc}`, src: 'nws', lvl: NWS_LVL[x.severity] || (/warning/i.test(x.event) ? 2 : 1),
    kind: alertKind(x.event), name: norm(x.event), area: norm(x.areaDesc).slice(0, 120), ends: x.ends || x.expires || null, km: p.km ?? 0, to: p.to || ''
  }));
}

/** ¿Está el punto [lon, lat] dentro del anillo? (rayo horizontal). */
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** ¿Cae el punto dentro de un Polygon o MultiPolygon de GeoJSON (con sus huecos)? */
export function inGeometry(p, g) {
  const pt = [+p.lon, +p.lat], polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []; // i18n: no (tipos GeoJSON)
  return polys.some(([outer, ...holes]) => outer && inRing(pt, outer) && !holes.some(h => inRing(pt, h)));
}

const ECCC_LVL = {warning: 2};
/**
 * Respuesta de Environment Canada → avisos que caen en alguno de los puntos (el primero por delante),
 * en francés si la app está en francés y si no en inglés. Los terminados o anulados no cuentan.
 */
export function parseEccc(json, pts, lang = getLang()) {
  const L = lang === 'fr' ? 'fr' : 'en', out = new Map();
  for (const f of json?.features || []) {
    const x = f.properties || {}, name = norm(x[`alert_name_${L}`] || x.alert_name_en);
    if (!name || /ended|cancel|termin|annul/i.test(`${x.status_en || ''} ${x.display_status || ''}`)) continue;
    const p = pts.find(q => inGeometry(q, f.geometry));
    if (!p) continue;
    const id = `${x.alert_code || name}|${x[`feature_name_${L}`] || x.feature_id || ''}`;
    if (out.has(id)) continue;
    out.set(id, {id, src: 'eccc', lvl: ECCC_LVL[String(x.alert_type).toLowerCase()] || 1, kind: alertKind(`${x.alert_name_en} ${name}`), name,
      area: norm(x[`feature_name_${L}`] || x.feature_name_en || x.province).slice(0, 120), ends: x.event_end_datetime || x.expiration_datetime || null, km: p.km ?? 0, to: p.to || ''});
  }
  return [...out.values()];
}

const ACRE_HA = 0.4046856;
/**
 * Respuesta del NIFC (ArcGIS, JSON) → incendios forestales sin contener del todo a menos de FIRE_KM de algún punto,
 * del más cercano por delante al más lejano: [{name, ha, pct, lat, lon, km (de ruta), off (km a la ruta), to}].
 */
export function parseFires(json, pts) {
  return (json?.features || []).flatMap(f => {
    const a = f.attributes || {}, g = f.geometry || {};
    if (!Number.isFinite(+g.y) || !Number.isFinite(+g.x) || +a.PercentContained >= 100) return [];
    const at = {lat: +g.y, lon: +g.x}, near = pts.map(p => ({p, d: haversine(p, at)})).sort((x, y) => x.d - y.d)[0];
    if (!near || near.d > FIRE_KM) return [];
    return [{name: norm(a.IncidentName) || '—', ha: a.IncidentSize != null ? Math.round(+a.IncidentSize * ACRE_HA) : null,
      pct: a.PercentContained != null ? Math.round(+a.PercentContained) : null, ...at, km: near.p.km ?? 0, off: Math.round(near.d), to: near.p.to || ''}];
  }).sort((x, y) => x.km - y.km || x.off - y.off);
}

/**
 * incendios.json de EFFIS (tools/incendios.py: [[lat, lon, ha, fecha, país, lugar]]) → los de los últimos EFFIS_DAYS
 * días a menos de FIRE_KM de algún punto, como parseFires y con su fecha (date). Son áreas ya quemadas: pueden estar apagados.
 */
export function parseEffis(json, pts, now = new Date()) {
  const since = new Date(now - EFFIS_DAYS * 864e5).toISOString().slice(0, 10);
  return (json?.fires || []).flatMap(([lat, lon, ha, date, , place]) => {
    if (!Number.isFinite(+lat) || !Number.isFinite(+lon) || !(date >= since)) return [];
    const at = {lat: +lat, lon: +lon}, near = pts.map(p => ({p, d: haversine(p, at)})).sort((x, y) => x.d - y.d)[0];
    if (!near || near.d > FIRE_KM) return [];
    return [{name: norm(place) || '—', ha: +ha || null, pct: null, date, ...at, km: near.p.km ?? 0, off: Math.round(near.d), to: near.p.to || ''}];
  }).sort((x, y) => x.km - y.km || x.off - y.off);
}

/** Junta los avisos de todos los puntos sin repetir (el mismo aviso sale en varios puntos: se queda el más cercano). */
export function mergeAlerts(lists) {
  const m = new Map();
  lists.flat().forEach(a => { const o = m.get(a.id); if (!o || a.km < o.km) m.set(a.id, a); });
  return [...m.values()].sort((a, b) => b.lvl - a.lvl || a.km - b.km);
}

/** Línea de un incendio: el de EFFIS (con fecha) ya ardió; el del NIFC está activo. */
const fireText = (f, where) => f.date ? t('al.burnt', {name: f.name, off: f.off, where, date: fdate(`${f.date}T12:00`, 'weekday')}) : t('al.fire', {name: f.name, off: f.off, where});

/** Resumen para la franja de En ruta: nivel peor (0 nada, 1 aviso, 2 peligro) y una línea por aviso o incendio. */
export function alertsSummary(A) {
  const where = x => x.km ? t('wx.ahead', {km: x.km, to: x.to}) : t('wx.here');
  const items = [...(A?.alerts || []).map(a => ({lvl: a.lvl, text: `${ALERT_ICON[a.kind]} ${a.name} (${where(a)})`})),
    ...(A?.fires || []).map(f => ({lvl: f.off <= 10 && !f.date ? 2 : 1, text: `🔥 ${fireText(f, where(f))}${f.ha ? ` · ${t('al.ha', {n: f.ha})}` : ''}${f.pct != null ? ` · ${t('al.pct', {n: f.pct})}` : ''}`}))];
  return {lvl: Math.max(0, ...items.map(x => x.lvl)), items: items.sort((a, b) => b.lvl - a.lvl)};
}
