// OpenStreetMap por Overpass: gasolineras de zonas escasas, tiendas y talleres, sitios por la ruta, restricciones
// (con los nodos de OSRM) y «¿Puedo dormir aquí?» (con PAD-US en EE. UU.).
import {S, DB, place, save, scn} from './model.js';
import {compute} from './calc.js';
import {legKey, legLine, lineInBox, cachedRoute, nearestCountry, isScarceZone, pointsAlongLeg} from './geo.js';
import {osmPoint, parseOsmSites, routeBoxes, sitesQuery, sitesKey, sitesFresh, BOXES_PER_QUERY, SITE_CORRIDOR, SITES_SOURCE, SITES_FORMAT, routeKey} from './sites.js';
import {bigMobile} from './metered.js';
import {sitesFromFiles, fuelFromFiles, shopsFromFiles, limitsFromFiles, hasLimits, inBoxes} from './sitefiles.js';
import {today, sleep, haversine, segDist} from './util.js';
import {t} from './i18n.js';
import {logNet} from './netlog.js';
import {shopKind, SHOP_LABELS, hasEngine, routeProfile} from './vehicles.js';
import {brandOf, brandRegex, hasBrand} from './brands.js';
import {limitsQuery, parseLimits, routeVias, NODES_PER_QUERY, LIMITS_FORMAT, LIMITS_SOURCE} from './limits.js';
import {landQuery, parseLand, padusUrl, parsePadus, landVerdict} from './land.js';
import {net, POLITE_DELAY, osrmFor} from './net.js';
import {pathsQuery, parsePaths, addPaths, PATHS_FORMAT} from './paths.js';
import {osmChunks, osmQuery, parseOsm, osmFeatures} from './rbosm.js';

/** Overpass trabaja hasta 90 s ([timeout:90] en las consultas): se le da algo más antes de cortar. */
const OVERPASS_MS = 120000;
/**
 * Servidores públicos de Overpass sin clave (wiki de OSM, «Overpass API», consultada el 2026-12-23). overpass-api.de va
 * el último: pide que las apps no lo usen de diario (y no admite las comerciales) y a menudo da 502/504. kumi.systems es
 * hoy private.coffee. El de VK no se usa: la UE sancionó a la empresa el 2026-07-13 (docs/ARQUITECTURA.md).
 */
const OVERPASS = ['https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter'];
/** Días que vale la descarga de gasolineras de OpenStreetMap en las zonas de suministro escaso. */
const OSM_FUEL_MAX_DAYS = 30;

const BUSY_WAIT = [0, 8000, 20000]; // esperas antes de cada ronda por los servidores (ms)
/** Tras un fallo del principal se empieza por el de reserva este rato (ms); luego se vuelve a probar el principal. */
const RESERVE_MS = 10 * 60000;
let overpassFirst = 0, reserveUntil = 0; // índice en OVERPASS del último servidor que contestó bien y hasta cuándo vale
/**
 * Consulta a Overpass (el buscador de datos de OpenStreetMap), probando cada servidor público y empezando por el
 * último que contestó (si es el de reserva, solo RESERVE_MS). Si todos fallan (429, 502, 504…), se espera y se da otra ronda. Una respuesta cortada por tiempo
 * llega con código 200 pero con «remark» de error: no vale, porque faltarían datos.
 * Devuelve {json} o {error} con el motivo del último fallo (y el servidor).
 */
export async function overpass(key, q, waits = BUSY_WAIT) {
  let error = t('net.noResp');
  if (Date.now() >= reserveUntil) overpassFirst = 0;
  for (const wait of waits) {
    if (wait) await sleep(wait);
    for (const url of [...OVERPASS.slice(overpassFirst), ...OVERPASS.slice(0, overpassFirst)]) {
      const host = new URL(url).host;
      try {
        const r = await net(key, url, {method: 'POST', body: 'data=' + encodeURIComponent(q), headers: {'Content-Type': 'application/x-www-form-urlencoded'}}, OVERPASS_MS); // i18n: no
        if (!r.ok) { error = `${r.status === 429 ? t('net.busy429') : r.status === 504 ? t('net.busy504') : 'HTTP ' + r.status} (${host})`; continue; }
        const json = await r.json();
        if (/error/i.test(json.remark || '')) { error = `${t('net.incomplete')} (${host}): ${json.remark.slice(0, 80)}`; logNet(S.live, key, false, error); continue; }
        const at = OVERPASS.indexOf(url);
        if (at !== overpassFirst) reserveUntil = at ? Date.now() + RESERVE_MS : 0;
        overpassFirst = at;
        return {json};
      } catch (e) { error = `${e.message || t('net.noResp')} (${host})`; }
    }
  }
  return {error};
}

/** Convierte la respuesta de Overpass en gasolineras de la app. */
export function parseOsmFuel(json, date = today()) {
  return (json.elements || []).map(e => {
    const g = e.tags || {}, {lat, lon, url} = osmPoint(e), dz = g['fuel:diesel'];
    // se guardan con los textos del idioma de ese momento, como los datos que escribe el usuario
    return {id: `OSM_${e.type}_${e.id}`, name: g.name || g.brand || g.operator || t('osm.station'), country: nearestCountry(lat, lon), lat, lon,
      diesel: dz === 'yes' ? 'sí' : dz === 'no' ? 'no' : '?', approx: false, source: 'osm', source_name: 'OpenStreetMap', // i18n: no (valor de la base y marca)
      url, consulted: date, source_type: 'E', status: 'estimado',
      notes: dz ? '' : t('osm.noDiesel')};
  }).filter(p => p.lat != null && p.diesel !== 'no');
}

/** ¿Sin conexión? (en las pruebas sin navegador no se sabe: se intenta). */
const offline = () => navigator.onLine === false;
/** ¿Son los datos de los países guardados más antiguos que los que ya hay en old? Entonces se quedan los que hay. */
const older = (got, old) => got.saved && !!old && got.date < (old.data || old.date);
/** Permiso de serie para bajar archivos sin preguntar: no con datos móviles si ocupan mucho. */
const smallOnly = b => !bigMobile(b);
/** Gasolineras de OpenStreetMap en las zonas de suministro escaso de la ruta (una vez al mes o si cambia la zona). */
export async function updateOsmFuel(sc) {
  const pts = sc.legs.flatMap(l => [place(l.a), place(l.b)]).filter(isScarceZone);
  if (!pts.length) return 0;
  const pad = 0.3, bbox = [Math.min(...pts.map(p => p.lat)) - pad, Math.min(...pts.map(p => p.lon)) - pad, Math.max(...pts.map(p => p.lat)) + pad, Math.max(...pts.map(p => p.lon)) + pad].map(x => +x.toFixed(2));
  const key = bbox.join(','), old = S.live.osmFuel;
  if (old?.key === key && (Date.now() - new Date(old.date)) / 864e5 < OSM_FUEL_MAX_DAYS) return 0;
  // de los archivos por país; si no se pueden bajar, de Overpass. Con datos móviles, si ocupan mucho, otro día
  const need = [...new Set(pts.map(p => p.country))], lines = sc.legs.filter(l => [l.a, l.b].every(id => isScarceZone(place(id)))).map(legLine);
  const got = await fuelFromFiles(bbox, {need, lines, ask: smallOnly}).catch(() => null);
  if (got ? got.stop || old?.key === key && older(got, old) : offline()) return 0;
  const {json} = got ? {json: {elements: got.items}} : await overpass('fuel', `[out:json][timeout:90];nwr["amenity"="fuel"](${key});out center tags;`); // i18n: no (consulta)
  if (!json) return 0;
  const points = parseOsmFuel(json);
  // de un país guardado, la fecha de los datos: si son viejos, se vuelve a mirar en cuanto haya conexión
  S.live.osmFuel = {key, date: got?.saved ? got.date : today(), points, ...(got ? {data: got.date} : {})};
  return points.length;
}

/**
 * Convierte la respuesta de Overpass en talleres y tiendas de recambios (formato de DB.workshops). kind: SHOP_LABELS;
 * brand: marca del vehículo (brands.brandOf): los que la llevan en el nombre quedan marcados con mark y una nota.
 */
export function parseOsmShops(json, country, date = today(), kind = 'camion', brand = null) {
  return (json.elements || []).map(e => {
    const g = e.tags || {}, {lat, lon, url} = osmPoint(e);
    const mark = brand && hasBrand(g, brand) ? brand.name : '';
    const type = ['car_parts', 'motorcycle', 'tyres'].includes(g.shop) ? 'recambios' : 'taller';
    const street = [g['addr:street'], g['addr:housenumber']].filter(Boolean).join(' ');
    return {id: `OSM_${e.type}_${e.id}`, country, city: g['addr:city'] || '', name: g.name || g.brand || g.operator || (type === 'taller' ? t('osm.workshop', {kind: SHOP_LABELS[kind]}) : t('osm.parts')),
      kind: type, mark, address: street, phone: g.phone || g['contact:phone'] || '', lat, lon, approx: false,
      notes: [mark ? t('osm.brand', {b: mark}) : '', g.opening_hours ? t('osm.hours', {h: g.opening_hours}) : ''].filter(Boolean).join(' '),
      source: 'osm', source_name: 'OpenStreetMap', url, consulted: date, source_type: 'E', reliability: 'baja', status: 'estimado'}; // i18n: no (marca)
  }).filter(w => w.lat != null);
}

/** Tiendas de recambios que son de camión, por el nombre. */
const TRUCK_PARTS = /truck|camion|poids|kamion|tır|φορτηγ|شاحن/i; // i18n: no (consulta)
/** Qué se busca en OpenStreetMap según el tipo de taller (shopKind del vehículo): [etiqueta, valor, nombre]. De aquí salen la consulta a Overpass y el filtro de los archivos por país. */
const SHOP_TAGS = { // i18n: no (etiquetas de OpenStreetMap)
  camion: [['shop', 'truck_repair'], ['shop', 'truck'], ['shop', 'car_parts', TRUCK_PARTS]], // i18n: no
  coche: [['shop', 'car_repair'], ['shop', 'car_parts'], ['shop', 'tyres']], // i18n: no
  moto: [['shop', 'motorcycle_repair'], ['shop', 'motorcycle']], // i18n: no
  bici: [['shop', 'bicycle'], ['service:bicycle:repair', 'yes']], // i18n: no
  pie: [['shop', 'outdoor'], ['shop', 'shoe_repair']] // i18n: no
};
const shopQuery = kind => SHOP_TAGS[kind].map(([k, v, name]) => `nwr(area.a)["${k}"="${v}"]${name ? `["name"~"${name.source}",i]` : ''};`).join(''); // i18n: no
const shopTest = (kind, g) => SHOP_TAGS[kind].some(([k, v, name]) => g[k] === v && (!name || name.test(g.name || '')));
/** Talleres guardados por país como mucho: en Alemania hay decenas de miles. */
export const SHOPS_MAX = 400;
/** Menor y mayor valor de una coordenada (k). */
const range = (es, k) => es.reduce(([a, b], x) => [Math.min(a, x[k]), Math.max(b, x[k])], [180, -180]);
/** Los max mejores: primero los de la marca y, después, los más cercanos a la ruta de sc. */
export function nearestShops(elements, brand, sc, max = SHOPS_MAX) {
  if (elements.length <= max) return elements;
  // la línea de la ruta en trozos de unos 5 km, sin los que quedan lejos del país: hay decenas de miles de talleres que medir
  const [s, n] = range(elements, 'lat'), [w, e] = range(elements, 'lon');
  const segs = (sc?.legs || []).flatMap(l => {
    const line = legLine(l), out = [];
    let a = line[0];
    line.forEach((p, i) => { if (i && (i === line.length - 1 || haversine(a, p) > 5)) { out.push([a, p]); a = p; } });
    return out;
  });
  const near = segs.filter(x => lineInBox(x, [w - 1, s - 1, e + 1, n + 1])), use = near.length ? near : segs;
  return elements.map(x => ({x, other: brand && hasBrand(x.tags, brand) ? 0 : 1, km: use.reduce((m, [a, b]) => Math.min(m, segDist(x, a, b).d), 1e9)}))
    .sort((a, b) => a.other - b.other || a.km - b.km).slice(0, max).map(r => r.x);
}
/** Concesionarios, talleres y tiendas que llevan la marca del vehículo en el nombre (brands.brandRegex), en el área a. */
export const brandQuery = b => { const re = brandRegex(b); return re ? `nwr(area.a)["shop"][~"^(name|brand|operator)$"~"${re}",i];` : ''; }; // i18n: no
/**
 * Talleres y tiendas de recambios para el vehículo activo (de camión, coche, moto o bici; a pie, de montaña) en OpenStreetMap, en un país,
 * más los concesionarios y talleres de su marca. Salen de los archivos por país (js/sitefiles.js) y, si no se pueden bajar,
 * de Overpass. Se guardan con el tipo y la marca para no mezclar búsquedas y, si hay más de SHOPS_MAX, los de la marca y los
 * más cercanos a la ruta (total: cuántos había). ask(bytes): permiso para bajar los archivos. Devuelve {n (cuántos
 * guarda), error (no se pudo), stop (ask dijo que no) u offline (sin conexión ni país guardado)}, como updateOsmSites.
 */
export async function updateOsmShops(country, {ask = smallOnly} = {}) {
  const kind = shopKind(S.vehicle), brand = brandOf(S.vehicle, DB.brands);
  const q = `[out:json][timeout:120];area["ISO3166-1"="${country}"][admin_level=2]->.a;(${shopQuery(kind)}${brandQuery(brand)});out center tags 400;`; // i18n: no
  const got = await shopsFromFiles(country, kind, g => shopTest(kind, g) || !!g.shop && !!brand && hasBrand(g, brand), {ask}).catch(() => null);
  if (got?.stop) return {n: 0, stop: true};
  if (!got && offline()) return {n: 0, offline: true};
  const old = S.live.osmShops?.[country];
  if (got && old?.kind === kind && old.brand === (brand?.id || '') && older(got, old)) return {n: old.items.length};
  const {json, error} = got ? {json: {elements: nearestShops(got.items, brand, scn())}} : await overpass('shops', q);
  if (!json) return {n: 0, error};
  const items = parseOsmShops(json, country, today(), kind, brand);
  (S.live.osmShops ||= {})[country] = {date: today(), items, ...(got ? {data: got.date, total: got.items.length} : {}), kind, brand: brand?.id || ''};
  return {n: items.length};
}

let sitesRun = null;
/** Progreso de la descarga en marcha ({i, total}) o null, para enseñarlo en pantalla. */
export const sitesProgress = {now: null, listeners: new Set()};
/**
 * Sitios útiles (pernocta, agua, vaciado…) a menos de SITE_CORRIDOR km de la ruta del escenario, de OpenStreetMap.
 * Salen de los archivos por país (js/sitefiles.js) y, si no se pueden bajar, de Overpass. Sin force, solo si cambió la
 * ruta, quedó a medias o pasaron SITE_MAX_DAYS. ask(bytes): permiso para
 * bajar los archivos; de serie, no con datos móviles si ocupan mucho. Si ya hay una
 * descarga en marcha (p. ej. la de al abrir la app), se espera a esa.
 * Devuelve {n, error, stop}: sitios guardados; si no se completó, el motivo, y stop si ask dijo que no.
 */
export function updateOsmSites(sc, opts = {}) {
  return (sitesRun ??= fetchSites(sc, opts).finally(() => { sitesRun = null; sitesProgress.now = null; }));
}
const sitesStep = (i, total) => { sitesProgress.now = {i, total}; sitesProgress.listeners.forEach(f => f()); };
/** De los sitios found, los que están de verdad a menos de SITE_CORRIDOR km de algún tramo (los rectángulos y los archivos cogen de más). */
function nearRoute(legs, found) {
  const near = new Set(legs.flatMap(l => {
    const line = legLine(l), boxes = line.length ? routeBoxes([line]) : [];
    return pointsAlongLeg(l, found.filter(p => inBoxes(p, boxes)), SITE_CORRIDOR).map(x => x.p.id);
  }));
  return found.filter(s => near.has(s.id));
}
async function fetchSites(sc, {force = false, ask = smallOnly} = {}) {
  const legs = sc?.legs.filter(l => l.terrain !== 'ferry') || [];
  if (!legs.length) return {n: 0};
  const cats = S.settings.siteCats || [], key = sitesKey(sc.legs, S.live.osrm, cats), old = S.live.osmSites;
  const fresh = sitesFresh(old, sc.legs, S.live.osrm, cats);
  if (!force && fresh && !old.partial) return {n: 0};
  const boxes = routeBoxes(legs.map(legLine).filter(l => l.length)), saved = {key, fmt: SITES_FORMAT, date: today(), ...SITES_SOURCE};
  sitesStep(0, 0); // el botón lo dice ya, mientras llega la lista de archivos
  // sin archivos (el motivo queda en «Probar conexiones»), se piden a Overpass
  const got = await sitesFromFiles(boxes, cats, {ask, onStep: sitesStep, need: compute(sc).crossed, lines: legs.map(legLine)}).catch(() => null);
  if (!got && offline()) return {n: 0, offline: true};
  if (!got) return sitesFromOverpass(legs, boxes, cats, saved);
  if (got.stop) return {n: 0, stop: true};
  if (old?.key === key && old.fmt === SITES_FORMAT && !old.partial && older(got, old)) return {n: force ? old.items.length : 0};
  // de los países guardados, la fecha de los datos: si son viejos, se vuelven a pedir en cuanto haya conexión
  S.live.osmSites = {...saved, date: got.saved ? got.date : saved.date, data: got.date, items: nearRoute(legs, got.items)};
  await save();
  return {n: S.live.osmSites.items.length};
}
/**
 * Los sitios de la ruta, por partes, de Overpass: cada parte se guarda en S.live.osmSites al llegar. Si una falla, lo
 * descargado se queda (sirve sin conexión) y la próxima vez, si tampoco hay archivos, se sigue desde ahí.
 */
async function sitesFromOverpass(legs, boxes, cats, saved) {
  const old = S.live.osmSites, total = Math.ceil(boxes.length / BOXES_PER_QUERY);
  // se sigue una descarga a medias de esta misma ruta; si no, se empieza de cero (lo de antes se conserva hasta que llegue algo)
  const resume = old?.key === saved.key && old.fmt === SITES_FORMAT && old.partial && old.total === total;
  let part = resume ? old.next : 0, items = resume ? old.items : null;
  for (; part < total; part++) {
    if (part) await sleep(POLITE_DELAY);
    sitesStep(part + 1, total);
    const {json, error} = await overpass('sites', sitesQuery(boxes.slice(part * BOXES_PER_QUERY, (part + 1) * BOXES_PER_QUERY), cats));
    if (!json) {
      if (items) S.live.osmSites = {...S.live.osmSites, partial: true, next: part, total, error};
      return {n: items?.length || 0, error};
    }
    items = [...new Map([...(items || []), ...nearRoute(legs, parseOsmSites(json))].map(s => [s.id, s])).values()];
    S.live.osmSites = {...saved, items, partial: part + 1 < total, next: part + 1, total};
    await save(); // cada parte queda guardada aunque se cierre la app
  }
  return {n: items.length};
}

/** Por dónde pasa la ruta por los puntos pts ([lon, lat]) según OSRM: {ids: nodos de OpenStreetMap en orden (annotations=nodes), line: su línea}. */
async function osrmNodes(pts, prof) {
  const r = await net('limits', `${osrmFor(prof)}${pts.map(p => p.join(',')).join(';')}?overview=full&geometries=geojson&annotations=nodes${pts.length > 2 ? '&continue_straight=false' : ''}`);
  // sin carretera, OSRM contesta 400 con NoRoute o NoSegment: no es un fallo, es un tramo que no se puede comprobar
  if (r.status === 400 && ['NoRoute', 'NoSegment'].includes((await r.json().catch(() => ({}))).code)) return {ids: []}; // i18n: no (códigos de OSRM)
  if (!r.ok) throw new Error('OSRM ' + r.status); // i18n: no (marca)
  const route = (await r.json()).routes?.[0];
  return {ids: route?.legs?.flatMap(l => l.annotation?.nodes || []) || [], line: (route?.geometry?.coordinates || []).map(([lon, lat]) => ({lat, lon}))};
}
/** Progreso de la comprobación de la ruta en marcha ({i, total}) o null. */
export const limitsProgress = {now: null, listeners: new Set()};
let limitsRun = null;
/**
 * Comprueba la ruta en OpenStreetMap: con motor, las restricciones (js/limits.js); en bici o a pie, el tipo de camino
 * (js/paths.js). Por cada tramo, los nodos de OSRM y las vías: los límites, de los archivos por país (o de Overpass si
 * fallan); los caminos, de Overpass. Cada tramo queda guardado al llegar y, si se corta, la siguiente vez sigue por ahí. Devuelve {n (vías con alguna restricción; 0 sin motor), error}.
 */
export function updateLimits(sc) {
  const run = () => hasEngine(S.vehicle) ? fetchLegs(sc, 'limits', LIMITS_FORMAT, LIMITS_SOURCE, limitWays, limitFiles) : fetchLegs(sc, 'paths', PATHS_FORMAT, LIMITS_SOURCE, pathKm);
  return (limitsRun ??= run().then(r => ({n: countLimits(), ...r})).finally(() => { limitsRun = null; limitsProgress.now = null; limitsProgress.listeners.forEach(f => f()); }));
}
/** Overpass por trozos de NODES_PER_QUERY nodos con uno de solape (no se pierde la vía entre dos): parse(json, trozo) de cada uno, o {error}. */
async function byChunks(ids, query, parse) {
  const out = [];
  for (let k = 0; k < ids.length; k += NODES_PER_QUERY - 1) {
    const part = ids.slice(k, k + NODES_PER_QUERY), {json, error} = await overpass('limits', query(part));
    if (!json) return {error};
    out.push(parse(json, part));
  }
  return {value: out};
}
/**
 * Límites de los tramos de found ([{ids, line}]) a partir de los archivos por país: {date, value(tramo)}, o null si no se
 * puede. cache: lo ya bajado en esta comprobación. Con datos móviles, si los archivos ocupan mucho, tampoco: Overpass gasta menos.
 */
async function limitFiles(found, cache) {
  const lines = found.map(f => f.line).filter(l => l?.length > 1);
  if (!lines.length || lines.length < found.length) return null; // sin la línea no se sabe qué archivos hacen falta
  const got = await limitsFromFiles(routeBoxes(lines, LIMITS_MARGIN), new Set(found.flatMap(f => f.ids)), {ask: smallOnly, cache}).catch(() => null);
  // la línea lleva un punto por nodo (alguno de más o de menos en los pasos intermedios)
  const at = ({ids, line}) => i => line[Math.round(i * (line.length - 1) / Math.max(1, ids.length - 1))];
  return got?.items ? {date: got.date, value: f => parseLimits({elements: got.items}, f.ids, at(f))} : null;
}
/** Vías con restricción de los nodos ids, de Overpass. */
async function limitWays(ids) {
  const {value, error} = await byChunks(ids, limitsQuery, json => parseLimits(json, ids));
  return value ? {value: [...new Map(value.flat().map(w => [`${w.node ? 'n' : 'w'}${w.id}`, w])).values()].sort((a, b) => a.at - b.at)} : {error};
}
/** Km por tipo de camino de los nodos ids. */
async function pathKm(ids) {
  const {value, error} = await byChunks(ids, pathsQuery, parsePaths);
  return value ? {value: addPaths(value)} : {error};
}
/** Margen (km) alrededor de la ruta para elegir los archivos de límites: interesa la propia vía, no lo de alrededor. */
const LIMITS_MARGIN = 2;
/** Tramos que se miran de una vez en los archivos: pocos, para no perder mucho si se corta. */
const FILE_LEGS = 12;
/**
 * Recorre los tramos de la ruta que faltan, guarda lo de cada uno en S.live[slot].legs y devuelve {error} si se corta.
 * Se guarda con el perfil de ruta (prof): el tipo de camino en bici no vale a pie, que va por otras vías.
 * work(ids) busca lo de un tramo; files(tramos, cache), si se da, lo de varios a la vez (limitFiles) y, si no puede, work.
 */
async function fetchLegs(sc, slot, fmt, src, work, files) {
  const legs = sc?.legs.filter(l => l.terrain !== 'ferry' && place(l.a) && place(l.b)) || [];
  const key = routeKey(sc?.legs || [], S.live.osrm), old = S.live[slot], prof = routeProfile(S.vehicle);
  const keep = old?.key === key && old.fmt === fmt && (slot === 'limits' || old.prof === prof) ? old.legs : {};
  S.live[slot] = {key, fmt, prof, date: today(), ...src, ...(keep === old?.legs && old.data && {data: old.data}), legs: keep, total: legs.length, noRoad: []};
  // la fecha más antigua de los datos: los tramos que ya estaban pueden ser de otro mes
  let oldest = Object.keys(keep).length ? old.data || old.date : today();
  const todo = legs.filter(l => !keep[legKey(l)]), cache = new Map();
  const step = i => { limitsProgress.now = {i: legs.length - todo.length + i + 1, total: legs.length}; limitsProgress.listeners.forEach(f => f()); };
  if (todo.length) step(0); // antes de la primera espera: el botón cambia al pulsarlo
  if (files && todo.length && !await hasLimits(cache)) files = null;
  for (let i = 0; i < todo.length;) {
    const found = [];
    let fail = '';
    for (const l of todo.slice(i, i + (files ? FILE_LEGS : 1))) {
      step(i);
      if (i++) await sleep(POLITE_DELAY);
      try { found.push({l, ...await osrmNodes(routeVias(cachedRoute(l), place(l.a), place(l.b)), prof)}); } catch (e) { fail = e.message; break; }
    }
    // sin carretera (pista, desierto): sin comprobar, no «nada prohibido» (B-05); se vuelve a intentar la próxima vez
    const roads = found.filter(f => f.ids.length);
    S.live[slot].noRoad.push(...found.filter(f => !f.ids.length).map(f => legKey(f.l)));
    const got = files && roads.length ? await files(roads, cache) : null;
    if (got) {
      S.live[slot].data = oldest = [oldest, got.date].sort()[0];
      for (const f of roads) S.live[slot].legs[legKey(f.l)] = got.value(f);
    } else {
      if (roads.length) files = null; // si fallan, no se insiste en cada grupo de tramos
      for (const [n, f] of roads.entries()) {
        if (n) await sleep(POLITE_DELAY);
        const {value, error} = await work(f.ids);
        if (error) return {error};
        S.live[slot].legs[legKey(f.l)] = value;
        await save();
      }
    }
    await save();
    if (fail) return {error: fail};
  }
  return {};
}
const countLimits = () => Object.values(S.live.limits?.legs || {}).reduce((n, w) => n + w.length, 0);

/**
 * «¿Puedo dormir aquí?» para un punto: zonas de OpenStreetMap (todos los países) y, en EE. UU., de PAD-US, a la vez.
 * Guarda el último resultado en S.live.land para verlo sin conexión. Devuelve {error, land}: land es null si no llegó
 * ninguna de las dos; error, lo que falló (con land, OSM falló y solo llegó PAD-US).
 */
export async function updateLand(p) {
  const us = nearestCountry(p.lat, p.lon) === 'US';
  const [o, pd] = await Promise.all([overpass('land', landQuery(p), [0, 8000]),
    us ? net('padus', padusUrl(p)).then(r => r.ok ? r.json() : null).catch(() => null) : null]);
  const padus = pd && !pd.error ? parsePadus(pd) : null;
  if (!o.json && !padus) return {error: o.error, land: null};
  S.live.land = {at: new Date().toISOString(), lat: +p.lat, lon: +p.lon, name: p.name || '', us, padus: !!padus, osm: !!o.json,
    ...landVerdict(o.json ? parseLand(o.json) : [], padus || [])};
  await save();
  return {error: o.json ? '' : o.error, land: S.live.land};
}

/**
 * Cruces y obstáculos de OpenStreetMap a lo largo de la pista preparada T (roadbook, fase 3): un trozo por consulta,
 * con la pausa de cortesía entre ellas; onStep(i, n) dice por cuál va. Devuelve {value: {items, cover}} o {error}.
 */
export async function trackOsm(T, onStep) {
  const parts = osmChunks(T), jsons = [];
  for (const [i, c] of parts.entries()) {
    onStep?.(i + 1, parts.length);
    if (i) await sleep(POLITE_DELAY);
    const {json, error} = await overpass('roadbook', osmQuery(c));
    if (error) return {error};
    jsons.push(json);
  }
  return {value: osmFeatures(T, parseOsm(jsons))};
}
