// Sitios útiles a lo largo de la ruta (OpenStreetMap): dónde dormir, coger agua, vaciar, ducharse, lavar, gas, dinero y, si se eligen, hoteles,
// talleres, soldadores, GLP, AdBlue, parques infantiles, refugios de montaña y tiendas de comida.
// Sin DOM ni red: aquí se arma la consulta, se leen los resultados y se cruzan con la ruta. Se prueba con node --test.
import {haversine, fmtDec, daysSince, KM_LAT, kmLon} from './util.js';
import {t, has} from './i18n.js';
import {pointsAlongLeg, legKey} from './geo.js';
import {livesIn, isFoot} from './vehicles.js';

/** Categorías: icono, nombre (label, de locales/), color en el mapa y etiquetas de OpenStreetMap ([clave, valor]) que las definen. */
export const SITE_CATS = {
  pernocta: {icon: '⛺', color: '#2e7d4f', tags: [['tourism', 'camp_site'], ['tourism', 'caravan_site']]},
  agua: {icon: '🚰', color: '#1f6fb2', tags: [['amenity', 'drinking_water'], ['amenity', 'water_point']]},
  vaciado: {icon: '🚽', color: '#7b5a2e', tags: [['amenity', 'sanitary_dump_station']]},
  ducha: {icon: '🚿', color: '#0e7c86', tags: [['amenity', 'shower']]},
  lavanderia: {icon: '🧺', color: '#7b2cbf', tags: [['shop', 'laundry']]},
  gas: {icon: '🔥', color: '#c4621d', tags: [['shop', 'gas']]},
  dinero: {icon: '🏧', color: '#55606b', tags: [['amenity', 'atm'], ['amenity', 'bureau_de_change']]},
  // puertos de montaña: pocos por ruta, se descargan siempre para poner nombre a las subidas del relieve (js/relief.js)
  paso: {icon: '⛰️', color: '#6d4c41', tags: [['mountain_pass', 'yes']]},
  // opcionales (opt): en Europa hay miles por ruta, así que solo se descargan si se eligen
  hotel: {icon: '🛏️', color: '#b23a48', opt: true, tags: [['tourism', 'hotel'], ['tourism', 'guest_house'], ['tourism', 'hostel'], ['tourism', 'motel']]},
  taller: {icon: '🔧', color: '#5b6b2e', opt: true, tags: [['shop', 'car_repair'], ['shop', 'motorcycle_repair'], ['shop', 'motorcycle'], ['shop', 'tyres']]},
  // soldador o cerrajero de metal: el arreglo de un chasis, un soporte o un enganche roto en ruta (craft de OpenStreetMap)
  soldador: {icon: '⚒️', color: '#4a5560', opt: true, tags: [['craft', 'welder'], ['craft', 'metal_construction']]},
  glp: {icon: '⛽', color: '#8a4fbf', opt: true, tags: [['fuel:lpg', 'yes']]},
  // gasolineras con AdBlue (el aditivo del gasóleo de muchos camiones, autocaravanas y coches diésel modernos)
  adblue: {icon: '🔵', color: '#1d4ed8', opt: true, tags: [['fuel:adblue', 'yes']]},
  parque: {icon: '🛝', color: '#d4498b', opt: true, tags: [['leisure', 'playground']]},
  // refugios de montaña, guardados o libres (de serie a pie)
  refugio: {icon: '🛖', color: '#8d6e63', opt: true, tags: [['tourism', 'alpine_hut'], ['tourism', 'wilderness_hut']]},
  // dónde comprar comida (de serie en bici y a pie: el avituallamiento marca las etapas)
  comida: {icon: '🛒', color: '#3d8b37', opt: true, tags: [['shop', 'supermarket'], ['shop', 'convenience']]},
  // solo de los CSV de iOverlander importados (js/ioverlander.js): no se pide a OpenStreetMap
  otros: {icon: '📌', color: '#6b5b95', local: true, tags: []}
};
// nombre de cada categoría en el idioma de la app (getter: cambia con el idioma)
for (const k of Object.keys(SITE_CATS)) Object.defineProperty(SITE_CATS[k], 'label', {get: () => t(`site.cat.${k}`), enumerable: true});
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
/** Km a cada lado de la ruta que se descargan (lo que se ve se elige después, hasta este máximo). */
export const SITE_CORRIDOR = 20;
export const SITE_KM_OPTIONS = [2, 5, 10, 20];
/**
 * Formato de la descarga: si sube, las guardadas se renuevan solas al abrir con conexión (2: con puertos de montaña;
 * 3: con quién lo gestiona, reserva y web, para los campings públicos).
 */
export const SITES_FORMAT = 3;
/** Días que vale la descarga antes de renovarla al abrir con conexión. */
export const SITE_MAX_DAYS = 30;
/** Largo de cada trozo de ruta que se consulta: así el rectángulo de búsqueda se ciña al trazado. */
const CHUNK_KM = 80;

const yes = v => v === 'yes' || v === 'designated';
/**
 * Gestores públicos en las etiquetas operator u owner de OpenStreetMap, en los idiomas de los países de la app: parques
 * y bosques nacionales, organismos de tierras públicas, parques estatales o provinciales y ayuntamientos.
 */
const AGENCY = /national park|forest service|bureau of land management|\bblm\b|usace|corps of engineers|fish and wildlife|state park|state forest|provincial park|parks canada|parcs canada|county|city of|parque nacional|parque natural|parc national|parc naturel|parco nazionale|parco naturale|nationalpark|naturpark|ayuntamiento|concello|ajuntament|udala|c[aâ]mara municipal|munic[ií]pi|commune|mairie|comune|gemeinde|općina|opcina|opština|opstina|bashkia|belediyesi|onf\b|office national des for[eê]ts|forestal|xunta|junta de|generalitat|gobierno|governo|gouvernement/i; // i18n: no (nombres de organismos en OSM)
/** ¿Lo gestiona un organismo público? operator:type (o owner:type) público, o el gestor o dueño es uno de AGENCY. */
export const isPublicOp = g => /^(public|government|state|municipal|national|federal|regional|local_authority)$/.test(g['operator:type'] || g['owner:type'] || '') || AGENCY.test(`${g.operator || ''} ${g.owner || ''}`);
/** true si las etiquetas de OpenStreetMap g son de la categoría k. */
const inCat = (g, k) => SITE_CATS[k].tags.some(([t, v]) => g[t] === v);
/** Categoría principal de un elemento de OpenStreetMap según sus etiquetas, o null. */
export const mainCat = g => Object.keys(SITE_CATS).find(k => inCat(g, k)) ?? null;
/** Servicios que ofrece además un camping o área (agua, vaciado, duchas, lavandería) o una gasolinera (AdBlue) o un taller (soldador). */
function services(g) {
  const s = [];
  if (yes(g.drinking_water) || yes(g.water_point)) s.push('agua');
  if (yes(g.sanitary_dump_station)) s.push('vaciado');
  if (yes(g.shower) || (g.shower && g.shower !== 'no')) s.push('ducha');
  if (yes(g.laundry) || yes(g.washing_machine)) s.push('lavanderia');
  // una gasolinera con GLP y AdBlue sale en los dos, y un taller que también suelda
  for (const k of ['adblue', 'soldador']) if (inCat(g, k)) s.push(k);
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
  const m = /^(\d+(?:\.\d+)?)\s*(m|ft)?$/.exec(s); // «3.5», «3.5 m» o «11 ft» (B-10)
  return m ? (m[2] === 'ft' ? +(+m[1] * 0.3048).toFixed(2) : +m[1]) : null;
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
    const g = e.tags || {}, cat = mainCat(g), {lat, lon} = osmPoint(e), id = `OSM_${e.type}_${e.id}`;
    if (!cat || lat == null || seen.has(id)) return [];
    seen.add(id);
    const s = {id, cat, svc: services(g).filter(x => x !== cat), name: g.name || g.brand || g.operator, lat: +lat.toFixed(5), lon: +lon.toFixed(5),
      // precio: fee 'no' (gratis) o 'yes' (de pago), y lo que cobran si lo dice (texto de OpenStreetMap)
      kind: g.tourism || g.amenity || g.shop || g.leisure, fee: g.fee === 'no' ? 'no' : g.fee === 'yes' || g.charge ? 'yes' : '', charge: g.charge,
      open: g.opening_hours, phone: g.phone || g['contact:phone'], maxh: osmMeters(g.maxheight), maxl: osmMeters(g.maxlength), ele: osmMeters(g.ele),
      motorhome: g.motorhome || g.caravans, hgv: g.hgv, potable: g.drinking_water === 'no' || g.potable === 'no' ? 'no' : '',
      // cuándo lo revisó alguien sobre el terreno (check_date) y cuándo se editó por última vez en OpenStreetMap (AAAA-MM)
      chk: (g.check_date || g['survey:date'] || '').slice(0, 7), ed: (e.timestamp || '').slice(0, 7),
      // campings públicos (idea de los campings oficiales de EE. UU. para todos los países): gestor, reserva y web
      pub: cat === 'pernocta' && isPublicOp(g) ? 1 : null, op: cat === 'pernocta' ? g.operator : null,
      res: cat === 'pernocta' && ['required', 'recommended', 'yes', 'no'].includes(g.reservation) ? g.reservation : null,
      web: cat === 'pernocta' ? g['reservation:website'] || g.website || g['contact:website'] || g.url : null};
    return [Object.fromEntries(Object.entries(s).filter(([, v]) => v != null && v !== ''))];
  });
}
/** Enlace a la ficha del sitio en OpenStreetMap, sacado de su id (OSM_way_7 → /way/7). Los importados de iOverlander no tienen. */
export const siteUrl = s => s.id.startsWith('OSM_') ? 'https://www.openstreetmap.org/' + s.id.replace(/^OSM_/, '').replace('_', '/') : '';
/** Fuente común de todos los sitios (cada cifra con su fuente, fecha y fiabilidad). */
export const SITES_SOURCE = {source_name: 'OpenStreetMap (ODbL)', // i18n: no (nombre de la fuente)
  url: 'https://www.openstreetmap.org/copyright', source_type: 'E', reliability: 'baja', status: 'estimado'};

/**
 * ¿Cabe el vehículo? Lee las limitaciones que haya puesto en OpenStreetMap: altura y largo máximos,
 * autocaravanas no admitidas (si duermes dentro) o pesados prohibidos (solo si tu MMA pasa de 3.500 kg).
 * Devuelve la lista de motivos por los que no cabe (vacía si nada lo impide; OpenStreetMap casi nunca lo dice).
 */
export function siteLimits(s, V) {
  const why = [];
  if (isFoot(V)) return why; // a pie se cabe en todas partes
  if (s.maxh && +V.height && s.maxh < +V.height) why.push(t('site.maxh', {m: fmtDec(s.maxh)}));
  if (s.maxl && +V.length && s.maxl < +V.length) why.push(t('site.maxl', {m: fmtDec(s.maxl)}));
  if (s.motorhome === 'no' && livesIn(V)) why.push(t('site.noMotorhome'));
  if (s.hgv === 'no' && +V.mma > 3500) why.push(t('site.noHgv'));
  if (s.bigrig === 'no' && (+V.mma > 3500 || +V.length > 7)) why.push(t('site.noBigrig'));
  return why;
}

/** Nombre que se enseña: el suyo o el de su tipo (site.kind.*, valores de OpenStreetMap) o el de su categoría. */
export const siteName = s => s.name || (has(`site.kind.${s.kind}`) ? t(`site.kind.${s.kind}`) : SITE_CATS[s.cat]?.label);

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
    const dLat = padKm / KM_LAT, dLon = padKm / kmLon(mid, 0.2);
    const b = [Math.min(...la) - dLat, Math.min(...lo) - dLon, Math.max(...la) + dLat, Math.max(...lo) + dLon].map(x => +x.toFixed(2));
    out.set(b.join(','), b);
  };
  for (const line of lines.map(l => densify(l))) {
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

/** Parte los segmentos largos (tramos sin trazar, en línea recta) para que ningún trozo pase de stepKm. */
export function densify(line, stepKm = CHUNK_KM / 2) {
  const out = line.slice(0, 1);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.ceil(haversine(a, b) / stepKm); // de serie, trozos de media longitud: se agrupan sin pasarse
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
/** Sitios guardados D al día para estos tramos y categorías: misma ruta y formato, de menos de SITE_MAX_DAYS días (puede ser una descarga a medias). */
export const sitesFresh = (D, legs, osrm, cats, now = new Date()) => !!D && D.key === sitesKey(legs, osrm, cats) && D.fmt === SITES_FORMAT && daysSince(D.date, now) < SITE_MAX_DAYS;

/** Rectángulos por consulta: pocas peticiones, pero ninguna tan grande que el servidor la rechace o la corte. */
export const BOXES_PER_QUERY = 10;
/**
 * Consulta de Overpass para todas las categorías en esos rectángulos. Tiempo máximo moderado:
 * los servidores públicos rechazan de entrada las consultas que piden mucho cuando están cargados.
 */
export const sitesQuery = (boxes, cats = []) => {
  const filters = siteFilters(downloadCats(cats));
  return `[out:json][timeout:90];(${boxes.flatMap(b => filters.map(f => `nwr${f}(${b.join(',')});`)).join('')});out center meta;`; // i18n: no (consulta)
};
