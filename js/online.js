// Lo que necesita conexión y no tiene módulo propio: divisas, km reales (OSRM/ORS), ruta recorrida, búsqueda de
// lugares, «Actualizar ahora» y la comprobación de conexiones. Alturas en elevnet.js, Overpass en osmnet.js y tiempo
// y avisos en weathernet.js.
import {S, place, routeCountries, loadDB, save, scn, journal, optIn} from './model.js';
import {currencies} from './countries.js';
import {entriesOf, daysOf} from './journal.js';
import {fitAll} from './fitdays.js';
import {legKey, cachedRoute} from './geo.js';
import {today, toast, sleep, thin, validRate} from './util.js';
import {t, getLang} from './i18n.js';
import {logNet} from './netlog.js';
import {pendingSegments, trackPoints} from './track.js';
import {mapsUrl, reliefUrl} from './basemap.js';
import {routeProfile, hasEngine} from './vehicles.js';
import {curviest, curveSegs} from './curves.js';
import {sampleLine, needsRelief, stepFor, TERRAIN, tileOf} from './relief.js';
import {windUrl, dustUrl} from './meteo.js';
import {ALERT_SRC, nwsUrl, ecccUrl, firesUrl} from './alerts.js';
import {padusUrl} from './land.js';
import {net, POLITE_DELAY, OSRM, OSRM_BY, osrmFor} from './net.js';
import {elevations, meteoElevUrl} from './elevnet.js';
import {updateOsmFuel, updateOsmSites, overpass} from './osmnet.js';
import {SITES_INDEX} from './sitefiles.js';
import {PISTES_INDEX} from './pistes.js';
import {updatePrices, PRICES_URL} from './pumpprices.js';
import {updateSecurity} from './weathernet.js';
import {SEC_SRC} from './safety.js';
import {ROUTES_FILE, setRouteInfo, hasRouteInfo} from './routeinfo.js';

/** Salto máximo creíble del cambio de una divisa entre dos descargas (0,5 = 50 %). */
const FX_JUMP = 0.5;
/**
 * Divisas que no se actualizan en vivo: la libra siria (la base va en libras nuevas, sin dos ceros desde 2026) y el rial yemení
 * (dos cambios, Adén y Saná). Los servicios de cambio pueden dar otra cosa y los precios saldrían 10 o 100 veces mal.
 */
export const FX_BASE_ONLY = ['SYP', 'YER'];
const FX_SOURCES = [ // i18n: no (nombres de los servicios)
  {name: 'ExchangeRate-API (open.er-api.com)', url: 'https://open.er-api.com/v6/latest/EUR', pick: j => j.rates}, // i18n: no
  {name: 'fawazahmed0 currency-api (jsDelivr)', // i18n: no
   url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
    pick: j => Object.fromEntries(Object.entries(j.eur).map(([k, v]) => [k.toUpperCase(), v]))}
];
/** OpenRouteService por perfil (routeProfile): camión (con medidas y peso), turismo, bici o a pie. */
const ORS_PROFILE = {hgv: 'driving-hgv', car: 'driving-car', bike: 'cycling-regular', foot: 'foot-hiking'};
const ORS = p => `https://api.openrouteservice.org/v2/directions/${ORS_PROFILE[p]}/geojson`;
// Motor con el que se calculó cada tramo: identificadores guardados en S.live.osrm (engineMode los lee)
const ORS_NAME = {hgv: 'ORS camión', car: 'ORS turismo', bike: 'ORS bici', foot: 'ORS a pie'}; // i18n: no
const OSRM_NAME = {bike: 'OSRM bici', foot: 'OSRM a pie'}; // i18n: no
/** Forma de viajar con la que se calculó un trazado, por el nombre de su motor: 'bike', 'foot' o 'motor'. */
export const engineMode = name => /bici/.test(name || '') ? 'bike' : /a pie/.test(name || '') ? 'foot' : 'motor';
/** Forma de viajar de un perfil de ruta (routeProfile): la de coche y la de camión valen igual. */
const profileMode = prof => OSRM_BY[prof] ? prof : 'motor';
const NOMINATIM = 'https://nominatim.openstreetmap.org/';
const AUTO_TRACE = 30; // tramos de la ruta recorrida que se trazan solos al abrir (el resto, con «Trazar por carretera»)

/** ¿El salto a v ya se vio (±10 %) un día anterior y quedó apartado? Entonces es un cambio real, no un error de la fuente. */
const confirmedJump = (c, v) => S.live.fxHistory.some(h => h.cur === c && h.held && h.date < today() && Math.abs(v / h.to - 1) < 0.1);
/** Actualiza los tipos de cambio y guarda el histórico. Devuelve cuántas divisas se actualizaron. */
export async function updateFx() {
  for (const src of FX_SOURCES) {
    try {
      const r = await net('fx', src.url, {cache: 'no-store'}); if (!r.ok) continue;
      const rates = src.pick(await r.json()); let n = 0;
      currencies().filter(c => c !== 'EUR' && !FX_BASE_ONLY.includes(c)).forEach(c => {
        const v = +rates[c], old = S.live.fx[c], prev = validRate(old?.rate) ? old.rate : null;
        if (!validRate(v)) return; // solo números mayores que 0: uno raro haría desaparecer gastos del total (B-12)
        // un salto de más del 50 % de un día para otro es casi siempre un error de la fuente: se apunta y se sigue con el anterior
        // si el salto sigue otro día (una devaluación de verdad), se acepta: no se queda el cambio viejo para siempre
        if (prev && Math.abs(v / prev - 1) > FX_JUMP && !confirmedJump(c, v)) {
          if (!S.live.fxHistory.some(h => h.cur === c && h.held && h.date === today())) S.live.fxHistory.push({cur: c, date: today(), from: prev, to: v, held: true});
          return;
        }
        if (prev && Math.abs(prev - v) / prev > 1e-4) S.live.fxHistory.push({cur: c, date: today(), from: prev, to: v});
        S.live.fx[c] = {rate: v, date: today(), src: src.name, url: src.url}; n++;
      });
      S.live.fxHistory = S.live.fxHistory.slice(-500);
      return n;
    } catch { /* probar la siguiente fuente */ }
  }
  return 0;
}

/**
 * Qué se puede evitar al calcular la ruta, y cómo se pide a cada servicio. «curvas» (para la moto) evita las autopistas
 * y, de las rutas alternativas de OSRM, se queda con la más revirada (js/curves.js); siempre con OSRM y solo con perfil
 * de turismo (curvyRoute).
 */
export const AVOID = ['', 'autopistas', 'peajes', 'curvas']; // nombres: map.avoid.*
const AVOID_ORS = {autopistas: 'highways', peajes: 'tollways'}, AVOID_OSRM = {autopistas: 'motorway', peajes: 'toll', curvas: 'motorway'};
/** Qué se evita en un tramo: lo suyo si lo tiene (l.avoid, aunque sea '' = nada) o lo del escenario. */
export const legAvoid = (sc, l) => l.avoid ?? sc?.avoid ?? '';
/** ¿Se buscan curvas en este escenario con este vehículo? Solo con perfil de turismo: el camión no deja sus límites. */
export const curvyRoute = (sc, V = S.vehicle) => sc?.avoid === 'curvas' && routeProfile(V) === 'car';
/** Rutas alternativas que se piden a OSRM para buscar la de más curvas (el servidor da como mucho las que encuentra). */
export const CURVY_ALTS = 3;
/**
 * Ruta por carretera entre dos puntos: OpenRouteService si hay clave y se pide (camión con medidas y peso,
 * turismo o bici, según el vehículo), si no OSRM coche (o bici). Con full, devuelve además la geometría completa («full», sin
 * guardar) para el perfil de altura: la que se guarda (geom) va reducida a 150 puntos.
 */
export async function routePair(a, b, engine = 'osrm', avoid = '', full = false) {
  const V = S.vehicle, prof = routeProfile(V), hgv = prof === 'hgv', osrm = OSRM_BY[prof];
  if (osrm) avoid = ''; // en bici o a pie ya no se va por autopistas; esos servicios no admiten «evitar»
  const out = (km, s, coords, name) => ({km: Math.round(km / 1000), hours: +(s / 3600).toFixed(1), geom: thin(coords), engine: name, ...full && {full: coords}});
  // buscar curvas es para motos y coches (OSRM coche): un camión sigue con sus medidas y peso y solo evita autopistas
  const curvy = curvyRoute({avoid}, V);
  if (avoid === 'curvas' && !curvy) avoid = 'autopistas';
  if (engine === 'ors' && S.settings.orsKey && !curvy) {
    const options = {...hgv && {vehicle_type: 'hgv', profile_params: {restrictions: {
      height: +V.height || 3.5, width: +V.width || 2.5, length: +V.length || 7.5, weight: (+V.mma || 12000) / 1000}}}, ...avoid && {avoid_features: [AVOID_ORS[avoid]]}};
    const body = {coordinates: [[a.lon, a.lat], [b.lon, b.lat]], ...Object.keys(options).length && {options}};
    const r = await net('km', ORS(prof), {method: 'POST', headers: {'Authorization': S.settings.orsKey, 'Content-Type': 'application/json'}, body: JSON.stringify(body)}); // i18n: no
    if (!r.ok) throw new Error('OpenRouteService ' + r.status); // i18n: no (marca)
    const f = (await r.json()).features[0];
    return out(f.properties.summary.distance, f.properties.summary.duration, f.geometry.coordinates, ORS_NAME[prof]);
  }
  // con curvas hace falta el trazado completo: el simplificado quita justo las curvas
  const r = await net('km', `${osrmFor(prof)}${a.lon},${a.lat};${b.lon},${b.lat}?overview=${full || curvy ? 'full' : 'simplified'}&geometries=geojson${
    avoid ? '&exclude=' + AVOID_OSRM[avoid] : ''}${curvy ? '&alternatives=' + CURVY_ALTS : ''}`);
  if (!r.ok) throw new Error('OSRM ' + r.status);
  const routes = (await r.json()).routes || [], best = curvy ? curviest(routes.map(x => x.geometry.coordinates)) : {i: 0}, route = routes[best.i];
  if (!route) throw new Error(t('net.noRoute'));
  const coords = route.geometry.coordinates;
  return {...out(route.distance, route.duration, coords, OSRM_NAME[prof] || 'OSRM coche'), // i18n: no
    ...curvy && {curvy: {perKm: Math.round(best.perKm), of: routes.length}}};
}



/**
 * Calcula los km reales y el perfil de altura de los tramos del escenario que aún no los tienen (también los que
 * tienen km de antes del relieve: el trazado se vuelve a pedir, completo, al mismo servicio y evitando lo mismo, para que
 * el perfil siga la misma carretera). Si fallan las alturas, el tramo queda con sus km y se reintenta otro día (con retry, en seguida: el botón «Calcular km reales»).
 * Devuelve cuántos tramos tienen km reales nuevos.
 */
export async function updateLegs(sc, onProgress, {retry = false, onWait, onStop} = {}) {
  const day = today(), mode = profileMode(routeProfile(S.vehicle));
  // un trazado de coche no vale para la bici ni a pie, ni al revés: se vuelve a pedir entero
  const otherMode = r => !!r && engineMode(r.engine) !== mode;
  // en moto, también los tramos con perfil de antes de guardar las curvas (Navegar las dice por delante)
  const noCurves = r => S.vehicle?.type === 'moto' && !!r?.relief?.z && !r.relief.curves;
  // trazado con otro «evitar» que el que toca ahora al tramo (deshacer, ida y vuelta, otro escenario): se vuelve a pedir
  const otherAvoid = (l, r) => !!r && (r.avoid || '') !== legAvoid(sc, l);
  const todo = sc.legs.filter(l => { const r = cachedRoute(l); return otherMode(r) || otherAvoid(l, r) || needsRelief(l, r, day, retry) || noCurves(r); });
  let n = 0, k = 0;
  for (const l of todo) {
    const A = place(l.a), B = place(l.b); if (!A || !B) continue;
    // un tramo que ya tiene trazado se repite igual; uno nuevo, con el motor del escenario y lo que se evita en él
    const cached = cachedRoute(l), old = otherMode(cached) || otherAvoid(l, cached) ? null : cached;
    const engine = old ? (old.engine?.startsWith('ORS') ? 'ors' : 'osrm') : sc.engine || 'osrm', avoid = legAvoid(sc, l);
    try {
      const {full, ...route} = await routePair(A, B, engine, avoid, true);
      // guardado en el otro sentido (b>a): lo que se mide de a a b se da la vuelta antes de guardarlo con él
      const rev = !!old && !S.live.osrm[legKey(l)], line = rev ? [...full].reverse() : full;
      let relief;
      if (old && !needsRelief(l, old, day, retry)) relief = old.relief; // solo faltaban las curvas: el perfil se queda
      else try {
        const step = stepFor(route.km), {points, km} = sampleLine(line, step);
        relief = {...await elevations(points, onWait), step, km, date: day};
      } catch (e) { relief = {failed: day, why: e.message}; }
      relief = {...relief, curves: curveSegs(line)}; // curvas km a km: Navegar en moto
      // un tramo que ya tenía km conserva su trazado y sus km (y los sitios útiles ya descargados para él): solo gana el perfil
      if (old) old.relief = relief; else S.live.osrm[legKey(l)] = {...route, date: day, relief, ...avoid && {avoid}};
      if (!old) n++;
      onProgress?.(++k, todo.length);
    } catch (e) {
      // cupo agotado o clave rechazada (ORS 429/403, OSRM 429): se para y se avisa, no se sigue tramo a tramo (B-21)
      if (/ (429|403)$/.test(e.message)) { onStop?.(e.message); break; }
      /* si no, tramo sin ruta (p. ej. pista) */
    }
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
 * No toca los de modo paralelo (Argelia, Libia, Irán) ni los que llevan cambio puesto a mano.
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
  let stop = '';
  const nl = sc ? await updateLegs(sc, (i, n) => toast(t('upd.km', {i, n})), {onStop: m => { stop = m; }}) : 0;
  const nfp = sc ? await updateOsmFuel(sc) : 0;
  const nsi = sc ? (await updateOsmSites(sc)).n : 0;
  await updateSecurity(); // cambios en las fichas de seguridad (sale en En ruta y en el Panel)
  const nex = await fixExpenseRates();
  await save(); // lo de arriba, a salvo: los precios de España pueden tardar
  const npp = sc ? (await updatePrices(routeCountries(sc))).came.length : 0; // precio por gasolinera (D-11)
  const J = journal(), nt = !optIn('autoTrace') ? 0 : (await traceTrack(trackPoints(entriesOf(J.id), daysOf(J.id)), {max: AUTO_TRACE})).done; // tus puntos reales, solo si lo permites (A-18)
  S.live.lastUpdate = new Date().toISOString();
  fitAll(); // con los km reales, las rutas base sin tocar vuelven a cuadrar sus días
  await save();
  const parts = [t('upd.fx', {n: nf}), t('upd.legs', {n: nl}), nfp && t('upd.fuel', {n: nfp}), npp && t('upd.prices', {n: npp}), nsi && t('upd.sites', {n: nsi}),
    nex && t('upd.exp', {n: nex}), nt && t('upd.track', {n: nt}), stop && t('ruta.quota', {error: stop})];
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
 * Busca un lugar en Nominatim si hay conexión: {results, offline}; offline: true si no se pudo preguntar (sin conexión o
 * si falla), para buscar solo en lo guardado y avisar.
 */
export async function findPlaces(q) {
  if (!navigator.onLine) return {results: [], offline: true};
  try { return {results: await searchPlaces(q), offline: false}; } catch { return {results: [], offline: true}; }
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
    db: () => fetch('data/db/core.json', {cache: 'no-store'}).then(r => { logNet(S.live, 'db', r.ok && !r.headers.get('x-sw-cache'), r.headers.get('x-sw-cache') ? t('net.cached') : r.ok ? '' : 'HTTP ' + r.status); return r; }),
    fx: () => net('fx', FX_SOURCES[0].url, {cache: 'no-store'}),
    fxday: () => net('fxday', `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json`),
    km: () => net('km', `${OSRM}-5.60,35.89;-5.50,35.78?overview=false`),
    // la lista de los archivos por país; Overpass, solo donde es lo primero que se pide
    sites: () => net('sites', SITES_INDEX), fuel: () => net('fuel', SITES_INDEX), shops: () => net('shops', SITES_INDEX), pistes: () => net('pistes', PISTES_INDEX),
    limits: () => hasEngine(S.vehicle) ? net('limits', SITES_INDEX) : overpassProbe('limits'), // en bici o a pie, el tipo de camino
    // Overpass: la consulta más pequeña posible, por los mismos servidores y en el mismo orden que las descargas de verdad
    land: () => overpassProbe('land'),
    padus: () => net('padus', padusUrl({lat: 38.5, lon: -110.5})),
    meteo: () => net('meteo', windUrl([{lat: 35.78, lon: -5.81}])),
    relief: () => net('relief', meteoElevUrl([{lat: 35.78, lon: -5.81}])),
    reliefAlt: () => { const T = tileOf({lat: 35.78, lon: -5.81}); return net('reliefAlt', TERRAIN.url(TERRAIN.z, T.x, T.y)); },
    dust: () => net('dust', dustUrl([{lat: 35.78, lon: -5.81}])),
    alerts: () => net('alerts', nwsUrl({lat: 39.74, lon: -104.99})),
    alertsCa: () => net('alertsCa', ecccUrl([{lat: 51.05, lon: -114.07}])),
    fires: () => net('fires', firesUrl([{lat: 39.74, lon: -104.99}])),
    firesEu: () => net('firesEu', ALERT_SRC.effis.api),
    security: () => net('security', SEC_SRC.api, {method: 'HEAD'}),
    prices: () => net('prices', `${PRICES_URL}FR.json`, {method: 'HEAD'}),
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

/** Lee las fichas de las rutas base: de la red si hay conexión y, si no, la copia que guardó el service worker. */
export async function loadRouteInfo() {
  try { const r = await fetch(ROUTES_FILE); if (r.ok) setRouteInfo(await r.json()); } catch { /* sin fichas: la ruta sigue igual */ }
  return hasRouteInfo();
}
