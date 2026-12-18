// Todo lo que necesita conexión: divisas, km reales, búsqueda de lugares y cálculo de rutas.
import {S, DB, place, loadDB, save, scn, currencies, journal, allPlaces, cname} from './model.js';
import {entriesOf, daysOf} from './journal.js';
import {fitAll} from './fitdays.js';
import {legKey, legLine, cachedRoute, nearestCountry, isScarceZone, pointsAlongLeg} from './geo.js';
import {osmPoint, parseOsmSites, routeBoxes, sitesQuery, sitesKey, BOXES_PER_QUERY, SITE_CORRIDOR, SITE_MAX_DAYS, SITES_SOURCE, SITES_FORMAT, routeKey} from './sites.js';
import {today, toast, sleep, thin} from './util.js';
import {t, getLang} from './i18n.js';
import {tracked, logNet} from './netlog.js';
import {pendingSegments, trackPoints} from './track.js';
import {mapsUrl, reliefUrl} from './basemap.js';
import {routeProfile, shopKind, SHOP_LABELS} from './vehicles.js';
import {brandOf, brandRegex, hasBrand} from './brands.js';
import {sampleLine, needsRelief, stepFor, TERRAIN, tileOf, terrarium} from './relief.js';
import {meteoUrl, parseMeteo, windUrl, dustUrl, parseWind, METEO_DAYS} from './meteo.js';
import {ALERT_SRC, inNorthAmerica, nwsPoint, nwsUrl, ecccUrl, firesUrl, parseNws, parseEccc, parseFires, parseEffis, mergeAlerts} from './alerts.js';
import {limitsQuery, parseLimits, NODES_PER_QUERY, LIMITS_FORMAT, LIMITS_SOURCE} from './limits.js';
import {landQuery, parseLand, padusUrl, parsePadus, landVerdict} from './land.js';

const net = (key, url, opts, ms) => tracked(S.live, key, url, opts, ms);
/** Overpass trabaja hasta 90 s ([timeout:90] en las consultas): se le da algo más antes de cortar. */
const OVERPASS_MS = 120000;

const FX_SOURCES = [ // i18n: no (nombres de los servicios)
  {name: 'ExchangeRate-API (open.er-api.com)', url: 'https://open.er-api.com/v6/latest/EUR', pick: j => j.rates}, // i18n: no
  {name: 'fawazahmed0 currency-api (jsDelivr)', // i18n: no
   url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
    pick: j => Object.fromEntries(Object.entries(j.eur).map(([k, v]) => [k.toUpperCase(), v]))}
];
/**
 * Servidores públicos de Overpass sin clave (wiki de OSM, «Overpass API», consultada el 2026-12-14). overpass-api.de va
 * el último: pide que las apps no lo usen de diario y a menudo da 502/504. kumi.systems es hoy private.coffee.
 */
const OVERPASS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.vk.com/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
/** Zonas de suministro escaso donde se buscan gasolineras en OpenStreetMap. */
const OSM_FUEL_MAX_DAYS = 30;
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
/**
 * OSRM de bici de FOSSGIS (el que usa openstreetmap.org): gratis y sin clave, como mucho una petición por segundo,
 * con atribución a OpenStreetMap (routing.openstreetmap.de/about.html, consultado el 2026-12-15). El servidor de
 * demostración de OSRM solo tiene coche.
 */
const OSRM_BIKE = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/';
/** OpenRouteService por perfil (routeProfile): camión (con medidas y peso), turismo o bici. */
const ORS = p => `https://api.openrouteservice.org/v2/directions/${p === 'bike' ? 'cycling-regular' : 'driving-' + p}/geojson`;
// Motor con el que se calculó cada tramo: identificadores guardados en S.live.osrm (se mira si llevan «bici»)
const ORS_NAME = {hgv: 'ORS camión', car: 'ORS turismo', bike: 'ORS bici'}; // i18n: no
const NOMINATIM = 'https://nominatim.openstreetmap.org/';
const POLITE_DELAY = 1100; // los servicios públicos piden como máximo una petición por segundo
const AUTO_TRACE = 30; // tramos de la ruta recorrida que se trazan solos al abrir (el resto, con «Trazar por carretera»)

/** Actualiza los tipos de cambio y guarda el histórico. Devuelve cuántas divisas se actualizaron. */
export async function updateFx() {
  for (const src of FX_SOURCES) {
    try {
      const r = await net('fx', src.url, {cache: 'no-store'}); if (!r.ok) continue;
      const rates = src.pick(await r.json()); let n = 0;
      currencies().filter(c => c !== 'EUR').forEach(c => {
        if (!rates[c]) return;
        const old = S.live.fx[c];
        if (old && Math.abs(old.rate - rates[c]) / old.rate > 1e-4) S.live.fxHistory.push({cur: c, date: today(), from: old.rate, to: rates[c]});
        S.live.fx[c] = {rate: rates[c], date: today(), src: src.name, url: src.url}; n++;
      });
      S.live.fxHistory = S.live.fxHistory.slice(-500);
      return n;
    } catch { /* probar la siguiente fuente */ }
  }
  return 0;
}

/** Qué se puede evitar al calcular la ruta, y cómo se pide a cada servicio. */
export const AVOID = ['', 'autopistas', 'peajes']; // nombres: map.avoid.*
const AVOID_ORS = {autopistas: 'highways', peajes: 'tollways'}, AVOID_OSRM = {autopistas: 'motorway', peajes: 'toll'};
/**
 * Ruta por carretera entre dos puntos: OpenRouteService si hay clave y se pide (camión con medidas y peso,
 * turismo o bici, según el vehículo), si no OSRM coche (o bici). Con full, devuelve además la geometría completa («full», sin
 * guardar) para el perfil de altura: la que se guarda (geom) va reducida a 150 puntos.
 */
export async function routePair(a, b, engine = 'osrm', avoid = '', full = false) {
  const V = S.vehicle, prof = routeProfile(V), hgv = prof === 'hgv', bike = prof === 'bike';
  if (bike) avoid = ''; // la ruta en bici ya no va por autopistas; los servicios de bici no admiten «evitar»
  const out = (km, s, coords, name) => ({km: Math.round(km / 1000), hours: +(s / 3600).toFixed(1), geom: thin(coords), engine: name, ...full && {full: coords}});
  if (engine === 'ors' && S.settings.orsKey) {
    const options = {...hgv && {vehicle_type: 'hgv', profile_params: {restrictions: {
      height: +V.height || 3.5, width: +V.width || 2.5, length: +V.length || 7.5, weight: (+V.mma || 12000) / 1000}}}, ...avoid && {avoid_features: [AVOID_ORS[avoid]]}};
    const body = {coordinates: [[a.lon, a.lat], [b.lon, b.lat]], ...Object.keys(options).length && {options}};
    const r = await net('km', ORS(prof), {method: 'POST', headers: {'Authorization': S.settings.orsKey, 'Content-Type': 'application/json'}, body: JSON.stringify(body)}); // i18n: no
    if (!r.ok) throw new Error('OpenRouteService ' + r.status); // i18n: no (marca)
    const f = (await r.json()).features[0];
    return out(f.properties.summary.distance, f.properties.summary.duration, f.geometry.coordinates, ORS_NAME[prof]);
  }
  const r = await net('km', `${bike ? OSRM_BIKE : OSRM}${a.lon},${a.lat};${b.lon},${b.lat}?overview=${full ? 'full' : 'simplified'}&geometries=geojson${avoid ? '&exclude=' + AVOID_OSRM[avoid] : ''}`);
  if (!r.ok) throw new Error('OSRM ' + r.status);
  const route = (await r.json()).routes?.[0];
  if (!route) throw new Error(t('net.noRoute'));
  return out(route.distance, route.duration, route.geometry.coordinates, bike ? 'OSRM bici' : 'OSRM coche'); // i18n: no
}

/** Error de una respuesta HTTP que no vale, con su código (429 = demasiadas peticiones). */
const httpError = status => Object.assign(new Error('HTTP ' + status), {status});

/** Lee un PNG a píxeles RGBA sin tocar el color (en el navegador; las pruebas con node lo cambian). */
export const png = {
  async pixels(blob) {
    const b = await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const c = new OffscreenCanvas(b.width, b.height).getContext('2d', {willReadFrequently: true});
    c.drawImage(b, 0, 0); b.close?.();
    return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
  }
};
const tiles = new Map(), TILE_CACHE = 40; // las últimas teselas de altura leídas (promesas de sus píxeles)
/** Píxeles de una tesela Terrarium; se guardan las últimas TILE_CACHE para los puntos siguientes del mismo tramo. */
function terrainTile(x, y) {
  const k = `${x}/${y}`;
  if (!tiles.has(k)) {
    const p = net('reliefAlt', TERRAIN.url(TERRAIN.z, x, y)).then(async r => { if (!r.ok) throw httpError(r.status); return png.pixels(await r.blob()); });
    p.catch(() => tiles.delete(k)); // una tesela que falló se vuelve a pedir la próxima vez
    tiles.set(k, p);
    if (tiles.size > TILE_CACHE) tiles.delete(tiles.keys().next().value);
  }
  return tiles.get(k);
}

/**
 * Fuentes de alturas, por orden: las teselas de AWS Terrain Tiles (sin límite ni clave, con CORS) y, si falla una tanda,
 * Open-Meteo (Copernicus DEM de 90 m, gratis sin clave para uso no comercial). Open-Meteo va de respaldo porque cuenta cada
 * punto como una llamada (5.000 por hora y 10.000 al día por conexión): el perfil de una ruta larga gastaba el cupo y el
 * tiempo en ruta, que sale del mismo sitio, se quedaba en «429». OpenTopoData no vale: no manda CORS y el navegador la bloquea.
 * get(puntos) devuelve una altura por punto o lanza un error (con status si es HTTP).
 */
const ELEVATION = [
  {src: 'terrain', get: p => Promise.all(p.map(async q => { const T = tileOf(q); return terrarium(await terrainTile(T.x, T.y), T.px, T.py); }))},
  {src: 'open-meteo', paced: true, url: p => `https://api.open-meteo.com/v1/elevation?latitude=${p.map(x => x.lat).join(',')}&longitude=${p.map(x => x.lon).join(',')}`,
    async get(p) { const r = await net('relief', this.url(p)); if (!r.ok) throw httpError(r.status); return (await r.json()).elevation; }}
];
/** Límite propio de puntos por minuto con Open-Meteo, y cuánto se deja descansar tras un 429 (las pruebas lo acortan). */
export const ELEVATION_LIMIT = {perMin: 500, minute: 60000};
let spent = [], busyUntil = 0; // [hora, puntos] pedidos a Open-Meteo en el último minuto; hasta cuándo no se le pide nada
/** Espera lo justo para no pasar de perMin puntos por minuto (Open-Meteo cuenta cada punto como una llamada). */
async function pace(E, n, onWait) {
  if (!E.paced) return;
  const {perMin, minute} = ELEVATION_LIMIT, now = Date.now();
  spent = spent.filter(([at]) => now - at < minute);
  if (spent.length && spent.reduce((a, [, k]) => a + k, 0) + n > perMin) {
    const ms = minute - (now - spent[0][0]) + 500;
    onWait?.(Math.ceil(ms / 1000));
    await sleep(ms);
    spent = [];
  }
  spent.push([Date.now(), n]);
}
/**
 * Alturas (m) de los puntos [{lat, lon}], de 100 en 100, de la primera fuente de ELEVATION que conteste. Si Open-Meteo
 * dice «demasiadas peticiones» (429), no se le vuelve a pedir en un rato: insistir solo alarga el bloqueo.
 * Devuelve {z, src} (src: la fuente o las dos, separadas por «+»). Si una tanda falla en todas, el error lleva el motivo de cada una.
 */
export async function elevations(points, onWait) {
  const z = [], used = new Set();
  for (let i = 0; i < points.length; i += 100) {
    const part = points.slice(i, i + 100), why = {}; // motivo de cada fuente, para verlos todos si fallan las dos
    let got = null;
    for (const E of ELEVATION) {
      if (E.paced && Date.now() < busyUntil) { why[E.src] = 'HTTP 429'; continue; } // i18n: no
      await pace(E, part.length, onWait);
      try {
        const v = await E.get(part);
        if (v?.length === part.length) { got = v; used.add(E.src); break; }
        why[E.src] = t('net.incomplete');
      } catch (e) {
        why[E.src] = e.message || t('net.noResp');
        if (E.paced && e.status === 429) busyUntil = Date.now() + ELEVATION_LIMIT.minute;
      }
    }
    if (!got) throw new Error(Object.entries(why).map(([k, v]) => `${k}: ${v}`).join('; ') || t('net.noElev'));
    z.push(...got.map(v => v == null ? null : Math.round(v)));
  }
  return {z, src: [...used].join('+')};
}

/**
 * Calcula los km reales y el perfil de altura de los tramos del escenario que aún no los tienen (también los que
 * tienen km de antes del relieve: el trazado se vuelve a pedir, completo, al mismo servicio y evitando lo mismo, para que
 * el perfil siga la misma carretera). Si fallan las alturas, el tramo queda con sus km y se reintenta otro día (con retry, en seguida: el botón «Calcular km reales»).
 * Devuelve cuántos tramos tienen km reales nuevos.
 */
export async function updateLegs(sc, onProgress, {retry = false, onWait} = {}) {
  const day = today(), bike = routeProfile(S.vehicle) === 'bike';
  // un trazado de coche no vale para la bici ni al revés: se vuelve a pedir entero
  const otherMode = r => !!r && /bici/.test(r.engine || '') !== bike;
  const todo = sc.legs.filter(l => otherMode(cachedRoute(l)) || needsRelief(l, cachedRoute(l), day, retry));
  let n = 0, k = 0;
  for (const l of todo) {
    const A = place(l.a), B = place(l.b); if (!A || !B) continue;
    // un tramo que ya tiene trazado se repite igual; uno nuevo, con el motor y lo que se evita del escenario
    const cached = cachedRoute(l), old = otherMode(cached) ? null : cached;
    const engine = old ? (old.engine?.startsWith('ORS') ? 'ors' : 'osrm') : sc.engine || 'osrm', avoid = (old ? old.avoid : sc.avoid) || '';
    try {
      const {full, ...route} = await routePair(A, B, engine, avoid, true);
      let relief;
      try {
        const step = stepFor(route.km), {points, km} = sampleLine(full, step);
        relief = {...await elevations(points, onWait), step, km, date: day};
      } catch (e) { relief = {failed: day, why: e.message}; }
      // un tramo que ya tenía km conserva su trazado y sus km (y los sitios útiles ya descargados para él): solo gana el perfil
      if (old) old.relief = relief; else S.live.osrm[legKey(l)] = {...route, date: day, relief, ...avoid && {avoid}};
      if (!old) n++;
      onProgress?.(++k, todo.length);
    } catch { /* tramo sin ruta (p. ej. pista) */ }
    await sleep(POLITE_DELAY);
  }
  return n;
}

let tracing = false; // una sola tanda a la vez (al abrir la app y con el botón)
/**
 * Traza por carretera (OSRM) los tramos de la ruta recorrida que aún no lo están y los guarda en S.live.track.
 * Un tramo que OSRM no sabe trazar se apunta como fallido y no se repite hasta pasados unos días (o si retry).
 * max limita las peticiones de una vez (al abrir la app). Devuelve {done, failed, left}.
 */
export async function traceTrack(points, {retry = false, max = Infinity, onProgress} = {}) {
  if (tracing) return {done: 0, failed: 0, left: 0, busy: true};
  tracing = true;
  try {
    const cache = S.live.track ??= {}, todo = pendingSegments(points, cache, {retry});
    let done = 0, failed = 0;
    for (const s of todo.slice(0, max)) {
      try { cache[s.key] = {...await routePair(s.a, s.b, 'osrm'), date: today()}; done++; }
      catch (e) { cache[s.key] = {failed: today(), why: e.message}; failed++; }
      onProgress?.(done + failed, Math.min(todo.length, max));
      await sleep(POLITE_DELAY);
    }
    return {done, failed, left: Math.max(0, todo.length - max)};
  } finally { tracing = false; }
}

/**
 * Consulta a Overpass (el buscador de datos de OpenStreetMap), probando cada servidor público y empezando por el
 * último que contestó. Si todos fallan (429, 502, 504…), se espera y se da otra ronda. Una respuesta cortada por tiempo
 * llega con código 200 pero con «remark» de error: no vale, porque faltarían datos.
 * Devuelve {json} o {error} con el motivo del último fallo (y el servidor).
 */
const BUSY_WAIT = [0, 8000, 20000]; // esperas antes de cada ronda por los servidores (ms)
let overpassFirst = 0; // índice en OVERPASS del último servidor que contestó bien
async function overpass(key, q, waits = BUSY_WAIT) {
  let error = t('net.noResp');
  for (const wait of waits) {
    if (wait) await sleep(wait);
    for (const url of [...OVERPASS.slice(overpassFirst), ...OVERPASS.slice(0, overpassFirst)]) {
      const host = new URL(url).host;
      try {
        const r = await net(key, url, {method: 'POST', body: 'data=' + encodeURIComponent(q), headers: {'Content-Type': 'application/x-www-form-urlencoded'}}, OVERPASS_MS); // i18n: no
        if (!r.ok) { error = `${r.status === 429 ? t('net.busy429') : r.status === 504 ? t('net.busy504') : 'HTTP ' + r.status} (${host})`; continue; }
        const json = await r.json();
        if (/error/i.test(json.remark || '')) { error = `${t('net.incomplete')} (${host}): ${json.remark.slice(0, 80)}`; logNet(S.live, key, false, error); continue; }
        overpassFirst = OVERPASS.indexOf(url);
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

/** Gasolineras de OpenStreetMap en las zonas de suministro escaso de la ruta (una vez al mes o si cambia la zona). */
export async function updateOsmFuel(sc) {
  const pts = sc.legs.flatMap(l => [place(l.a), place(l.b)]).filter(isScarceZone);
  if (!pts.length) return 0;
  const pad = 0.3, bbox = [Math.min(...pts.map(p => p.lat)) - pad, Math.min(...pts.map(p => p.lon)) - pad, Math.max(...pts.map(p => p.lat)) + pad, Math.max(...pts.map(p => p.lon)) + pad].map(x => +x.toFixed(2));
  const key = bbox.join(','), old = S.live.osmFuel;
  if (old?.key === key && (Date.now() - new Date(old.date)) / 864e5 < OSM_FUEL_MAX_DAYS) return 0;
  const {json} = await overpass('fuel', `[out:json][timeout:90];nwr["amenity"="fuel"](${key});out center tags;`); // i18n: no (consulta)
  if (!json) return 0;
  const points = parseOsmFuel(json);
  S.live.osmFuel = {key, date: today(), points};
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

/** Qué se busca en OpenStreetMap según el tipo de taller (shopKind del vehículo). */
const SHOP_QUERIES = { // i18n: no (consultas de Overpass)
  camion: 'nwr(area.a)["shop"="truck_repair"];nwr(area.a)["shop"="truck"];' + // i18n: no
    'nwr(area.a)["shop"="car_parts"]["name"~"truck|camion|poids|kamion|tır|φορτηγ|شاحن",i];', // i18n: no
  coche: 'nwr(area.a)["shop"="car_repair"];nwr(area.a)["shop"="car_parts"];nwr(area.a)["shop"="tyres"];', // i18n: no
  moto: 'nwr(area.a)["shop"="motorcycle_repair"];nwr(area.a)["shop"="motorcycle"];', // i18n: no
  bici: 'nwr(area.a)["shop"="bicycle"];nwr(area.a)["service:bicycle:repair"="yes"];' // i18n: no
};
/** Concesionarios, talleres y tiendas que llevan la marca del vehículo en el nombre (brands.brandRegex), en el área a. */
export const brandQuery = b => { const re = brandRegex(b); return re ? `nwr(area.a)["shop"][~"^(name|brand|operator)$"~"${re}",i];` : ''; }; // i18n: no
/**
 * Talleres y tiendas de recambios para el vehículo activo (de camión, coche, moto o bici) en OpenStreetMap, en un país,
 * más los concesionarios y talleres de su marca. Se guardan con el tipo y la marca para no mezclar búsquedas.
 */
export async function updateOsmShops(country) {
  const kind = shopKind(S.vehicle), brand = brandOf(S.vehicle, DB.brands);
  const q = `[out:json][timeout:120];area["ISO3166-1"="${country}"][admin_level=2]->.a;(${SHOP_QUERIES[kind]}${brandQuery(brand)});out center tags 400;`; // i18n: no
  const {json} = await overpass('shops', q);
  if (!json) return null;
  const items = parseOsmShops(json, country, today(), kind, brand);
  (S.live.osmShops ||= {})[country] = {date: today(), items, kind, brand: brand?.id || ''};
  return items.length;
}

let sitesRun = null;
/** Progreso de la descarga en marcha ({i, total}) o null, para enseñarlo en pantalla. */
export const sitesProgress = {now: null, listeners: new Set()};
/**
 * Sitios útiles (pernocta, agua, vaciado…) a menos de SITE_CORRIDOR km de la ruta del escenario, de OpenStreetMap.
 * Se piden por partes y cada parte se guarda en S.live.osmSites al llegar: si una falla, lo descargado se queda
 * (sirve sin conexión) y la próxima vez se sigue desde ahí. Sin force, solo si cambió la ruta, quedó a medias
 * o pasaron SITE_MAX_DAYS. Si ya hay una descarga en marcha (p. ej. la de al abrir la app), se espera a esa.
 * Devuelve {n, error}: sitios guardados y, si no se completó, el motivo.
 */
export function updateOsmSites(sc, opts = {}) {
  return (sitesRun ??= fetchSites(sc, opts).finally(() => { sitesRun = null; sitesProgress.now = null; }));
}
async function fetchSites(sc, {force = false} = {}) {
  const legs = sc?.legs.filter(l => l.terrain !== 'ferry') || [];
  if (!legs.length) return {n: 0};
  const cats = S.settings.siteCats || [], key = sitesKey(sc.legs, S.live.osrm, cats), old = S.live.osmSites;
  const fresh = old?.key === key && old.fmt === SITES_FORMAT && (Date.now() - new Date(old.date)) / 864e5 < SITE_MAX_DAYS;
  if (!force && fresh && !old.partial) return {n: 0};
  const boxes = routeBoxes(legs.map(legLine).filter(l => l.length)), total = Math.ceil(boxes.length / BOXES_PER_QUERY);
  // se sigue una descarga a medias de esta misma ruta; si no, se empieza de cero (lo de antes se conserva hasta que llegue algo)
  const resume = old?.key === key && old.fmt === SITES_FORMAT && old.partial && old.total === total;
  let part = resume ? old.next : 0, items = resume ? old.items : null;
  const prog = i => { sitesProgress.now = {i, total}; sitesProgress.listeners.forEach(f => f()); };
  for (; part < total; part++) {
    if (part) await sleep(POLITE_DELAY);
    prog(part + 1);
    const {json, error} = await overpass('sites', sitesQuery(boxes.slice(part * BOXES_PER_QUERY, (part + 1) * BOXES_PER_QUERY), cats));
    if (!json) {
      if (items) S.live.osmSites = {...S.live.osmSites, partial: true, next: part, total, error};
      return {n: items?.length || 0, error};
    }
    // los rectángulos cogen de más: se queda lo que está de verdad a menos de SITE_CORRIDOR km de algún tramo
    const found = parseOsmSites(json), near = new Set(legs.flatMap(l => pointsAlongLeg(l, found, SITE_CORRIDOR).map(x => x.p.id)));
    const map = new Map((items || []).map(s => [s.id, s]));
    found.forEach(s => { if (near.has(s.id)) map.set(s.id, s); });
    items = [...map.values()];
    S.live.osmSites = {key, fmt: SITES_FORMAT, date: today(), ...SITES_SOURCE, items, partial: part + 1 < total, next: part + 1, total};
    await save(); // cada parte queda guardada aunque se cierre la app
  }
  return {n: items.length};
}

/** Nodos de OpenStreetMap por los que pasa la ruta de a a b según OSRM (annotations=nodes), en orden. */
async function osrmNodes(a, b) {
  const r = await net('limits', `${OSRM}${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&annotations=nodes`);
  // sin carretera, OSRM contesta 400 con NoRoute o NoSegment: no es un fallo, es un tramo que no se puede comprobar
  if (r.status === 400 && ['NoRoute', 'NoSegment'].includes((await r.json().catch(() => ({}))).code)) return []; // i18n: no (códigos de OSRM)
  if (!r.ok) throw new Error('OSRM ' + r.status); // i18n: no (marca)
  return (await r.json()).routes?.[0]?.legs?.flatMap(l => l.annotation?.nodes || []) || [];
}
/** Progreso de la comprobación de restricciones en marcha ({i, total}) o null. */
export const limitsProgress = {now: null, listeners: new Set()};
let limitsRun = null;
/**
 * Comprueba las restricciones de la ruta (js/limits.js): por cada tramo, los nodos de OSRM y las vías con restricción
 * de Overpass. Cada tramo queda guardado al llegar; si se corta, la siguiente vez sigue por donde iba.
 * Devuelve {n (vías con alguna restricción), error}.
 */
export function updateLimits(sc) {
  return (limitsRun ??= fetchLimits(sc).finally(() => { limitsRun = null; limitsProgress.now = null; limitsProgress.listeners.forEach(f => f()); }));
}
async function fetchLimits(sc) {
  const legs = sc?.legs.filter(l => l.terrain !== 'ferry' && place(l.a) && place(l.b)) || [];
  const key = routeKey(sc?.legs || [], S.live.osrm), old = S.live.limits;
  const keep = old?.key === key && old.fmt === LIMITS_FORMAT ? old.legs : {};
  S.live.limits = {key, fmt: LIMITS_FORMAT, date: today(), ...LIMITS_SOURCE, legs: keep, total: legs.length, noRoad: []};
  const todo = legs.filter(l => !keep[legKey(l)]);
  for (const [i, l] of todo.entries()) {
    limitsProgress.now = {i: legs.length - todo.length + i + 1, total: legs.length}; limitsProgress.listeners.forEach(f => f());
    if (i) await sleep(POLITE_DELAY);
    let ids;
    try { ids = await osrmNodes(place(l.a), place(l.b)); } catch (e) { return {n: countLimits(), error: e.message}; }
    // sin carretera (pista, desierto): sin comprobar, no «nada prohibido» (B-05); se vuelve a intentar la próxima vez
    if (!ids.length) { S.live.limits.noRoad.push(legKey(l)); await save(); continue; }
    const ways = new Map();
    for (let k = 0; k < ids.length; k += NODES_PER_QUERY - 1) { // con un nodo de solape: no se pierde la vía entre dos trozos
      const {json, error} = await overpass('limits', limitsQuery(ids.slice(k, k + NODES_PER_QUERY)));
      if (!json) return {n: countLimits(), error};
      parseLimits(json, ids).forEach(w => ways.set(w.id, w));
    }
    S.live.limits.legs[legKey(l)] = [...ways.values()].sort((a, b) => a.at - b.at);
    await save();
  }
  return {n: countLimits()};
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

/** Pide a la vez el tiempo y el polvo; el polvo es un extra: si falla, el tiempo vale igual. null si el tiempo no llegó. */
async function weather(pts, url, dust, parse) {
  if (!pts.length) return null;
  try {
    const [r, d] = await Promise.all([net('meteo', url), net('dust', dust).then(x => x.ok ? x.json() : null).catch(() => null)]);
    return r.ok ? parse(await r.json(), pts, await d) : null;
  } catch { return null; }
}

/** Previsión de 5 días de Open-Meteo para las paradas ({name, lat, lon}); se guarda para verla sin conexión. Devuelve true si llegó. */
export async function updateMeteo(pts) {
  const points = await weather(pts, meteoUrl(pts), dustUrl(pts, METEO_DAYS), parseMeteo);
  if (points) S.live.meteo = {at: new Date().toISOString(), points};
  return !!points;
}

/** Viento, tormentas y polvo de las próximas horas en los puntos de routeAhead(); se guarda con la hora y si salió del GPS. */
export async function updateWind(pts, gps = false) {
  const points = await weather(pts, windUrl(pts), dustUrl(pts), parseWind);
  if (points) S.live.wind = {at: new Date().toISOString(), gps, points};
  return !!points;
}

const jsonOf = r => r.ok ? r.json() : null;
/**
 * Avisos oficiales (NWS en EE. UU., Environment Canada) en los puntos del viento y incendios del NIFC cerca de la ruta
 * (firePts, más densos y más lejos). Solo los puntos de Norteamérica; fuera, no se pide nada y se borra lo guardado.
 * Cada fuente va por su lado: si una falla, las otras valen. Devuelve true si llegó al menos una.
 */
export async function updateAlerts(pts, firePts = pts) {
  const na = pts.filter(inNorthAmerica), nf = firePts.filter(inNorthAmerica), eu = firePts.filter(p => !inNorthAmerica(p));
  if (!firePts.length && !na.length) { delete S.live.alerts; return false; }
  const get = (key, url) => net(key, url, {headers: {Accept: 'application/geo+json, application/json'}}).then(jsonOf).catch(() => null); // i18n: no (cabecera)
  const [nws, eccc, fires, effis] = await Promise.all([
    Promise.all(na.filter(nwsPoint).map(p => get('alerts', nwsUrl(p)).then(j => j && parseNws(j, p)))),
    na.length ? get('alertsCa', ecccUrl(na)).then(j => j && parseEccc(j, na)) : null,
    nf.length ? get('fires', firesUrl(nf)).then(j => j && !j.error ? parseFires(j, nf) : null) : null,
    eu.length ? get('firesEu', ALERT_SRC.effis.api).then(j => j && parseEffis(j, eu)) : null
  ]);
  const okNws = nws.some(Boolean);
  // un punto del sur de Canadá o del mar contesta con error en el NWS: si otro punto respondió, el servicio funciona
  if (okNws) logNet(S.live, 'alerts', true);
  if (!okNws && !eccc && !fires && !effis) return false;
  // src: las fuentes que se consultaron, para citarlas (fuera de Norteamérica solo EFFIS)
  const src = [na.some(nwsPoint) && 'nws', na.length && 'eccc', nf.length && 'fires', eu.length && 'effis'].filter(Boolean);
  S.live.alerts = {at: new Date().toISOString(), pos: pts[0] && {lat: pts[0].lat, lon: pts[0].lon}, src,
    alerts: mergeAlerts([...nws.filter(Boolean), eccc || []]), fires: [...fires || [], ...effis || []].sort((a, b) => a.km - b.km || a.off - b.off),
    ok: {nws: okNws, eccc: !!eccc, fires: !!fires, effis: !!effis}};
  return true;
}

/** Tipos de cambio de un día concreto (EUR → moneda), de currency-api (jsDelivr o Cloudflare). null si no hay. */
export async function dayRates(date) {
  const urls = [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/eur.json`, `https://${date}.currency-api.pages.dev/v1/currencies/eur.json`];
  for (const u of urls) {
    try {
      const r = await net('fxday', u);
      if (!r.ok) continue;
      const j = await r.json();
      return Object.fromEntries(Object.entries(j.eur).map(([k, v]) => [k.toUpperCase(), v]));
    } catch { /* siguiente */ }
  }
  return null;
}

/**
 * Pone el cambio del día de su fecha a los gastos que no lo tienen (apuntados sin conexión, sin cambio propio).
 * No toca los de modo paralelo (Argelia, Libia) ni los que llevan cambio puesto a mano.
 */
export async function fixExpenseRates(expenses = S.expenses) {
  const todo = expenses.filter(e => e.rateKind === 'pendiente' && e.cur !== 'EUR');
  const byDate = {};
  let n = 0;
  for (const e of todo) {
    byDate[e.date] ??= await dayRates(e.date);
    const r = byDate[e.date]?.[e.cur];
    if (!r) continue;
    e.rate = r; e.eur = e.amount / r; e.rateKind = 'del día'; n++; // i18n: no (valor guardado)
  }
  return n;
}

let updating = null;
/** Actualiza todo con conexión (al abrir, al volver la red o con «Actualizar ahora»); si ya hay una en marcha, se espera a esa en vez de lanzar otra. */
export function updateAll(manual, done) {
  return (updating ??= runUpdate(manual, done).finally(() => { updating = null; }));
}
/** Promesa que se cumple cuando acaba la actualización en marcha (o al momento si no hay ninguna). */
export const updateDone = () => updating || Promise.resolve();

async function runUpdate(manual, done) {
  if (!navigator.onLine) { if (manual) toast(t('upd.offline')); return; }
  toast(t('upd.running'));
  await loadDB(true);
  const nf = await updateFx();
  const sc = scn();
  const nl = sc ? await updateLegs(sc, (i, n) => toast(t('upd.km', {i, n}))) : 0;
  const nfp = sc ? await updateOsmFuel(sc) : 0;
  const nsi = sc ? (await updateOsmSites(sc)).n : 0;
  const nex = await fixExpenseRates();
  const J = journal(), nt = S.settings.autoTrace === false ? 0 : (await traceTrack(trackPoints(entriesOf(J.id), daysOf(J.id)), {max: AUTO_TRACE})).done; // tus puntos reales, solo si lo permites (A-18)
  S.live.lastUpdate = new Date().toISOString();
  fitAll(); // con los km reales, las rutas base sin tocar vuelven a cuadrar sus días
  await save();
  const parts = [t('upd.fx', {n: nf}), t('upd.legs', {n: nl}), nfp && t('upd.fuel', {n: nfp}), nsi && t('upd.sites', {n: nsi}), nex && t('upd.exp', {n: nex}), nt && t('upd.track', {n: nt})];
  toast(t('upd.done', {list: parts.filter(Boolean).join(', ')}));
  done?.();
}

/** Busca lugares en Nominatim: hasta 8 resultados {name, short, lat, lon, country}. Lanza un error si el servicio falla. */
export async function searchPlaces(q) {
  const r = await net('search', `${NOMINATIM}search?format=jsonv2&addressdetails=1&limit=8&accept-language=${getLang()}&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('Nominatim ' + r.status); // i18n: no (marca)
  return (await r.json()).map(x => ({name: x.display_name, short: x.name || x.display_name.split(',')[0], lat: +x.lat, lon: +x.lon, country: (x.address?.country_code || '').toUpperCase()}));
}
/**
 * Busca un lugar: con conexión en Nominatim; sin conexión, si falla o si no encuentra nada, en los lugares guardados.
 * offline: true si no se pudo preguntar a Nominatim (para avisar).
 */
export async function findPlaces(q) {
  let results = [], offline = !navigator.onLine;
  if (!offline) { try { results = await searchPlaces(q); } catch { offline = true; } }
  if (!results.length) { const k = q.toLowerCase(); results = allPlaces().filter(p => p.name.toLowerCase().includes(k)).map(p => ({name: `${p.name}, ${cname(p.country)}`, short: p.name, lat: p.lat, lon: p.lon, country: p.country})); }
  return {results, offline};
}
/** País y nombre del sitio en esas coordenadas (Nominatim): {cc, name}. */
export async function reverseGeocode(lat, lon) {
  const r = await net('search', `${NOMINATIM}reverse?format=jsonv2&zoom=10&accept-language=${getLang()}&lat=${lat}&lon=${lon}`);
  const j = await r.json(); const a = j.address || {};
  return {cc: (a.country_code || '').toUpperCase(), name: j.name || a.town || a.city || a.village || a.county || ''};
}

const overpassProbe = key => overpass(key, '[out:json][timeout:10];node(1);out ids;', [0]).then(({json}) => ({ok: !!json})); // i18n: no (consulta)

/**
 * Prueba ligera de cada servicio en línea (una petición pequeña a cada uno) para el comprobador de conexiones.
 * Devuelve cuántos respondieron bien. Respeta los límites de uso: una sola petición por servicio.
 */
export async function probeAll() {
  const tries = {
    db: () => fetch('data/db.json', {cache: 'no-store'}).then(r => { logNet(S.live, 'db', r.ok && !r.headers.get('x-sw-cache'), r.headers.get('x-sw-cache') ? t('net.cached') : r.ok ? '' : 'HTTP ' + r.status); return r; }),
    fx: () => net('fx', FX_SOURCES[0].url, {cache: 'no-store'}),
    fxday: () => net('fxday', `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json`),
    km: () => net('km', `${OSRM}-5.60,35.89;-5.50,35.78?overview=false`),
    // Overpass: la consulta más pequeña posible, por los mismos servidores y en el mismo orden que las descargas de verdad
    fuel: () => overpassProbe('fuel'), shops: () => overpassProbe('shops'), sites: () => overpassProbe('sites'), limits: () => overpassProbe('limits'), land: () => overpassProbe('land'),
    padus: () => net('padus', padusUrl({lat: 38.5, lon: -110.5})),
    meteo: () => net('meteo', windUrl([{lat: 35.78, lon: -5.81}])),
    relief: () => net('relief', ELEVATION[0].url([{lat: 35.78, lon: -5.81}])),
    reliefAlt: () => { const T = tileOf({lat: 35.78, lon: -5.81}); return net('reliefAlt', TERRAIN.url(TERRAIN.z, T.x, T.y)); },
    dust: () => net('dust', dustUrl([{lat: 35.78, lon: -5.81}])),
    alerts: () => net('alerts', nwsUrl({lat: 39.74, lon: -104.99})),
    alertsCa: () => net('alertsCa', ecccUrl([{lat: 51.05, lon: -114.07}])),
    fires: () => net('fires', firesUrl([{lat: 39.74, lon: -104.99}])),
    firesEu: () => net('firesEu', ALERT_SRC.effis.api),
    search: () => net('search', `${NOMINATIM}search?format=jsonv2&limit=1&q=Rabat`),
    maps: () => fetch(mapsUrl() + 'index.json', {cache: 'no-store'}).then(r => { logNet(S.live, 'maps', r.ok, r.ok ? '' : 'HTTP ' + r.status + (r.status === 404 ? t('net.notYetMaps') : '')); return r; }),
    shade: () => fetch(reliefUrl() + 'index.json', {cache: 'no-store'}).then(r => { logNet(S.live, 'shade', r.ok, r.ok ? '' : 'HTTP ' + r.status + (r.status === 404 ? t('net.notYetShade') : '')); return r; }),
    tiles: () => fetch('https://tile.openstreetmap.org/5/15/12.png', {mode: 'no-cors', cache: 'no-store'}).then(r => { logNet(S.live, 'tiles', true); return r; })
  };
  let ok = 0;
  for (const [k, f] of Object.entries(tries)) {
    try { const r = await f(); if (r.ok || r.type === 'opaque') ok++; } catch (e) { if (['tiles', 'db', 'maps', 'shade'].includes(k)) logNet(S.live, k, false, e.message); }
  }
  await save();
  return ok;
}
