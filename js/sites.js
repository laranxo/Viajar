// Sitios útiles a lo largo de la ruta (OpenStreetMap): dónde dormir, coger agua, vaciar, ducharse, lavar, gas, dinero y, si se eligen, hoteles, talleres, GLP y parques infantiles.
// Sin DOM ni red: aquí se arma la consulta, se leen los resultados y se cruzan con la ruta. Se prueba con node --test.
import {haversine} from './util.js';
import {pointsAlongLeg, legKey} from './geo.js';

/** Categorías: icono, nombre, color en el mapa y etiquetas de OpenStreetMap ([clave, valor]) que las definen. */
export const SITE_CATS = {
  pernocta: {icon: '⛺', label: 'Pernocta', color: '#2e7d4f', tags: [['tourism', 'camp_site'], ['tourism', 'caravan_site']]},
  agua: {icon: '🚰', label: 'Agua', color: '#1f6fb2', tags: [['amenity', 'drinking_water'], ['amenity', 'water_point']]},
  vaciado: {icon: '🚽', label: 'Vaciado', color: '#7b5a2e', tags: [['amenity', 'sanitary_dump_station']]},
  ducha: {icon: '🚿', label: 'Duchas', color: '#0e7c86', tags: [['amenity', 'shower']]},
  lavanderia: {icon: '🧺', label: 'Lavandería', color: '#7b2cbf', tags: [['shop', 'laundry']]},
  gas: {icon: '🔥', label: 'Gas', color: '#c4621d', tags: [['shop', 'gas']]},
  dinero: {icon: '🏧', label: 'Cajero o cambio', color: '#55606b', tags: [['amenity', 'atm'], ['amenity', 'bureau_de_change']]},
  // opcionales (opt): en Europa hay miles por ruta, así que solo se descargan si se eligen
  hotel: {icon: '🛏️', label: 'Hotel o albergue', color: '#b23a48', opt: true, tags: [['tourism', 'hotel'], ['tourism', 'guest_house'], ['tourism', 'hostel'], ['tourism', 'motel']]},
  taller: {icon: '🔧', label: 'Taller', color: '#5b6b2e', opt: true, tags: [['shop', 'car_repair'], ['shop', 'motorcycle_repair'], ['shop', 'motorcycle'], ['shop', 'tyres']]},
  glp: {icon: '⛽', label: 'GLP (autogás)', color: '#8a4fbf', opt: true, tags: [['fuel:lpg', 'yes']]},
  parque: {icon: '🛝', label: 'Parque infantil', color: '#d4498b', opt: true, tags: [['leisure', 'playground']]},
  // solo de los CSV de iOverlander importados (js/ioverlander.js): no se pide a OpenStreetMap
  otros: {icon: '📌', label: 'Otros de iOverlander', color: '#6b5b95', local: true, tags: []}
};
/** Categorías opcionales: solo se descargan si se eligen. */
export const OPT_CATS = Object.keys(SITE_CATS).filter(k => SITE_CATS[k].opt);
/** Categorías que se descargan: las de siempre y, de las opcionales, solo las elegidas (las locales, nunca). */
export const downloadCats = (cats = []) => Object.keys(SITE_CATS).filter(k => !SITE_CATS[k].local && (!SITE_CATS[k].opt || cats.includes(k)));
/**
 * Filtros de Overpass: uno por clave con todos sus valores (["amenity"~"^(drinking_water|…)$"]).
 * Pocas sentencias por rectángulo: cada una recorre el rectángulo entero en el servidor.
 */
export const siteFilters = cats => Object.entries(cats.flatMap(k => SITE_CATS[k].tags)
  .reduce((m, [k, v]) => ({...m, [k]: (m[k] || []).concat(v)}), {})).map(([k, vs]) => `["${k}"~"^(${vs.join('|')})$"]`);
export const DEFAULT_SITE_CATS = ['pernocta', 'agua', 'vaciado'];
/** Km a cada lado de la ruta que se descargan (lo que se ve se elige después, hasta este máximo). */
export const SITE_CORRIDOR = 20;
export const SITE_KM_OPTIONS = [2, 5, 10, 20];
/** Días que vale la descarga antes de renovarla al abrir con conexión. */
export const SITE_MAX_DAYS = 30;
/** Largo de cada trozo de ruta que se consulta: así el rectángulo de búsqueda se ciña al trazado. */
const CHUNK_KM = 80;

const yes = v => v === 'yes' || v === 'designated';
/** Categoría principal de un elemento de OpenStreetMap según sus etiquetas, o null. */
export const mainCat = t => Object.entries(SITE_CATS).find(([, c]) => c.tags.some(([k, v]) => t[k] === v))?.[0] ?? null;
/** Servicios que ofrece además un camping o área (agua, vaciado, duchas, lavandería). */
function services(t) {
  const s = [];
  if (yes(t.drinking_water) || yes(t.water_point)) s.push('agua');
  if (yes(t.sanitary_dump_station)) s.push('vaciado');
  if (yes(t.shower) || (t.shower && t.shower !== 'no')) s.push('ducha');
  if (yes(t.laundry) || yes(t.washing_machine)) s.push('lavanderia');
  return s;
}

/**
 * Medida en metros de una etiqueta de OpenStreetMap (maxheight, maxlength…): «3.5», «3,5 m», «11'6"».
 * null si no hay o no es un número («default», «none», «below_default»).
 */
export function osmMeters(v) {
  if (!v) return null;
  const s = String(v).trim().replace(',', '.');
  const ft = /^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*")?$/.exec(s);
  if (ft) return +((+ft[1] * 0.3048) + (+(ft[2] || 0) * 0.0254)).toFixed(2);
  const m = /^(\d+(?:\.\d+)?)\s*(m)?$/.exec(s);
  return m ? +m[1] : null;
}

/** Posición (los polígonos y relaciones vienen con su centro) y enlace a OpenStreetMap de un elemento de Overpass. */
export const osmPoint = e => ({lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, url: `https://www.openstreetmap.org/${e.type}/${e.id}`});

/**
 * Respuesta de Overpass → sitios de la app. Se guardan miles, así que cada uno lleva solo lo que tiene
 * (sin campos vacíos); la fuente y la fecha van una vez para todos (S.live.osmSites) y el enlace sale del id (siteUrl).
 */
export function parseOsmSites(json) {
  const seen = new Set();
  return (json.elements || []).flatMap(e => {
    const t = e.tags || {}, cat = mainCat(t), {lat, lon} = osmPoint(e), id = `OSM_${e.type}_${e.id}`;
    if (!cat || lat == null || seen.has(id)) return [];
    seen.add(id);
    const fee = t.fee === 'no' ? 'gratis' : t.fee === 'yes' || t.charge ? (t.charge ? 'de pago: ' + t.charge : 'de pago') : '';
    const s = {id, cat, svc: services(t).filter(x => x !== cat), name: t.name || t.brand || t.operator, lat: +lat.toFixed(5), lon: +lon.toFixed(5),
      kind: t.tourism || t.amenity || t.shop || t.leisure, fee, open: t.opening_hours, phone: t.phone || t['contact:phone'], maxh: osmMeters(t.maxheight), maxl: osmMeters(t.maxlength),
      motorhome: t.motorhome || t.caravans, hgv: t.hgv, potable: t.drinking_water === 'no' || t.potable === 'no' ? 'no' : '',
      // cuándo lo revisó alguien sobre el terreno (check_date) y cuándo se editó por última vez en OpenStreetMap (AAAA-MM)
      chk: (t.check_date || t['survey:date'] || '').slice(0, 7), ed: (e.timestamp || '').slice(0, 7)};
    return [Object.fromEntries(Object.entries(s).filter(([, v]) => v != null && v !== ''))];
  });
}
/** Enlace a la ficha del sitio en OpenStreetMap, sacado de su id (OSM_way_7 → /way/7). Los importados de iOverlander no tienen. */
export const siteUrl = s => s.id.startsWith('OSM_') ? 'https://www.openstreetmap.org/' + s.id.replace(/^OSM_/, '').replace('_', '/') : '';
/** Fuente común de todos los sitios (cada cifra con su fuente, fecha y fiabilidad). */
export const SITES_SOURCE = {source_name: 'OpenStreetMap (ODbL)', url: 'https://www.openstreetmap.org/copyright', source_type: 'E', reliability: 'baja', status: 'estimado'};

/**
 * ¿Cabe el vehículo? Lee las limitaciones que haya puesto en OpenStreetMap: altura y largo máximos,
 * autocaravanas no admitidas o pesados prohibidos (solo si tu MMA pasa de 3.500 kg).
 * Devuelve la lista de motivos por los que no cabe (vacía si nada lo impide; OpenStreetMap casi nunca lo dice).
 */
export function siteLimits(s, V) {
  const why = [];
  if (s.maxh && +V.height && s.maxh < +V.height) why.push(`altura máxima ${s.maxh} m`);
  if (s.maxl && +V.length && s.maxl < +V.length) why.push(`largo máximo ${s.maxl} m`);
  if (s.motorhome === 'no') why.push('no admite autocaravanas');
  if (s.hgv === 'no' && +V.mma > 3500) why.push('prohibido a pesados');
  if (s.bigrig === 'no' && (+V.mma > 3500 || +V.length > 7)) why.push('no apto para vehículos grandes según iOverlander');
  return why;
}

/** Nombre que se enseña: el suyo o el de su tipo. */
export const siteName = s => s.name || {camp_site: 'Camping', caravan_site: 'Área de autocaravanas', drinking_water: 'Fuente de agua potable', water_point: 'Punto de agua',
  sanitary_dump_station: 'Vaciado', shower: 'Duchas', laundry: 'Lavandería', gas: 'Gas embotellado', atm: 'Cajero', bureau_de_change: 'Casa de cambio',
  hotel: 'Hotel', guest_house: 'Casa de huéspedes', hostel: 'Albergue', motel: 'Motel', car_repair: 'Taller', motorcycle_repair: 'Taller de motos',
  motorcycle: 'Tienda de motos', tyres: 'Neumáticos', fuel: 'Gasolinera con GLP', playground: 'Parque infantil'}[s.kind] || SITE_CATS[s.cat]?.label;

/** Años sin que nadie lo revise o lo edite a partir de los cuales el sitio sale como dato viejo. */
export const SITE_OLD_YEARS = 3;
/** Fecha más reciente que se sabe del sitio (revisión o edición, AAAA-MM) y si es vieja. */
export function siteAge(s, now = new Date()) {
  const last = [s.chk, s.ed].filter(Boolean).sort().at(-1);
  if (!last) return null;
  const years = (now - new Date(last + '-15')) / (365.25 * 864e5);
  return {last, old: years > SITE_OLD_YEARS, checked: last === s.chk};
}

/** ¿El sitio sirve para alguna de las categorías elegidas (por lo que es o por lo que ofrece)? */
export const siteIn = (s, cats) => cats.includes(s.cat) || s.svc.some(x => cats.includes(x));

/**
 * Rectángulos de búsqueda a lo largo de las líneas ([{lat, lon}]), trozo a trozo de CHUNK_KM, con padKm de margen.
 * Devuelve [sur, oeste, norte, este] redondeados, sin repetir.
 */
export function routeBoxes(lines, padKm = SITE_CORRIDOR) {
  const out = new Map();
  const push = pts => {
    const la = pts.map(p => p.lat), lo = pts.map(p => p.lon), mid = (Math.min(...la) + Math.max(...la)) / 2;
    const dLat = padKm / 110.57, dLon = padKm / (111.32 * Math.max(0.2, Math.cos(mid * Math.PI / 180)));
    const b = [Math.min(...la) - dLat, Math.min(...lo) - dLon, Math.max(...la) + dLat, Math.max(...lo) + dLon].map(x => +x.toFixed(2));
    out.set(b.join(','), b);
  };
  for (const line of lines.map(densify)) {
    let chunk = [line[0]], km = 0;
    for (let i = 1; i < line.length; i++) {
      const d = haversine(line[i - 1], line[i]);
      // el trozo se cierra antes de pasarse de CHUNK_KM (densify asegura que ningún segmento lo supera)
      if (km + d > CHUNK_KM && chunk.length > 1) { push(chunk); chunk = [line[i - 1]]; km = 0; }
      chunk.push(line[i]); km += d;
    }
    push(chunk);
  }
  return [...out.values()];
}

/** Parte los segmentos largos (tramos sin trazar, en línea recta) para que ningún trozo pase de CHUNK_KM. */
function densify(line) {
  const out = line.slice(0, 1);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.ceil(haversine(a, b) / CHUNK_KM * 2); // trozos de media longitud: se agrupan sin pasarse
    for (let k = 1; k < n; k++) out.push({lat: a.lat + (b.lat - a.lat) * k / n, lon: a.lon + (b.lon - a.lon) * k / n});
    out.push(b);
  }
  return out;
}

/**
 * Sitios de las categorías elegidas a menos de km de cada tramo (los ferris, ninguno), con los km desde el inicio
 * del tramo y el desvío. Devuelve una lista por tramo, en el orden de R.legs.
 */
export const sitesByLeg = (legs, items, cats, km) => {
  const pts = items.filter(s => siteIn(s, cats));
  return legs.map(r => r.l.terrain === 'ferry' || !pts.length ? [] : pointsAlongLeg(r.l, pts, km));
};

/**
 * Los n siguientes sitios desde donde estás: tramo i, km hechos dentro de él (kmIn). byLeg: sitesByLeg().
 * Cada uno con «ahead», los km por la ruta hasta llegar a su altura. Se mira como mucho hasta maxKm por delante.
 */
export function sitesAhead(byLeg, legs, i, kmIn, n = 8, maxKm = 400) {
  const out = [];
  let base = -kmIn;
  for (let k = i; k < legs.length && base <= maxKm && out.length < n; k++) {
    for (const x of byLeg[k] || []) if (base + x.along >= -0.5 && base + x.along <= maxKm) out.push({...x, ahead: Math.max(0, base + x.along)});
    base += legs[k].l.terrain === 'ferry' ? 0 : legs[k].km;
  }
  return out.slice(0, n);
}

/**
 * Huella de una ruta para saber si los sitios guardados son suyos: tramos por carretera y si tienen trazado
 * (con trazado nuevo el pasillo cambia). osrm: S.live.osrm.
 */
export const routeKey = (legs, osrm) => legs.filter(l => l.terrain !== 'ferry').map(l => legKey(l) + (osrm[legKey(l)] ? '' : '~')).join('|');
/** Huella de una descarga: la ruta y las categorías opcionales elegidas (si cambian, hay que descargar otra vez). */
export const sitesKey = (legs, osrm, cats) => [routeKey(legs, osrm), ...OPT_CATS.filter(k => cats.includes(k))].join('#');

/** Rectángulos por consulta: pocas peticiones, pero ninguna tan grande que el servidor la rechace o la corte. */
export const BOXES_PER_QUERY = 10;
/**
 * Consulta de Overpass para todas las categorías en esos rectángulos. Tiempo máximo moderado:
 * los servidores públicos rechazan de entrada las consultas que piden mucho cuando están cargados.
 */
export const sitesQuery = (boxes, cats = []) => {
  const filters = siteFilters(downloadCats(cats));
  return `[out:json][timeout:90];(${boxes.flatMap(b => filters.map(f => `nwr${f}(${b.join(',')});`)).join('')});out center meta;`;
};
