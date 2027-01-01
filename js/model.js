// Modelo: base de datos (data/db/: núcleo y regiones, js/regions.js), estado del usuario, su carga y guardado, y consultas sobre ambos (datos con
// fuente, lugares, diarios y escenarios). Los valores de serie están en js/defaults.js y lo de los países en
// js/countries.js. DB y S se exportan como enlaces vivos: los demás módulos siempre ven el valor actual.
import * as store from './store.js';
import {t, dbDict, onLang, setDbRegions} from './i18n.js';
import {DB_DIR, HOME_REGION, neededRegions, mergeDb, partOf} from './regions.js';
import {translateDb} from './dbtext.js';
import {today, uid} from './util.js';
import {logNet, fetchWithin} from './netlog.js';
import {saveFailed} from './errors.js';
import {savingLock, lostWindow} from './onewin.js';
import {STATE_VERSION, migrate, versionOf} from './migrate.js';
import {VEHICLE, FACTOR, HYP, SETTINGS, NIGHT, repair, safeIds} from './valid.js';
import {VTYPES, typePreset} from './vehicles.js';
import {defaultVehicle, defaultSettings, emptyState} from './defaults.js';
import {FUEL_MODES, FUEL_NEAR} from './fuelplan.js';
import {cleanAlert, purge} from './groupalerts.js';
import {cleanOutings} from './outings.js';

/** Base de datos efectiva (base + ediciones del usuario). */
export let DB = null;
/** Estado del usuario (se guarda en el móvil). */
export let S = null;
let baseDB = null;
let index = {};

/** Para pruebas y restauración de copias. */
export function setState(s) { S = normalize(s); }
/** Pone en uso otro estado entero (copia restaurada, «Deshacer», otro perfil): con tus correcciones y al menos un escenario. */
export function useState(s) { setState(s); applyUserEdits(); ensureScenario(); settleTrip(); }
/** Un estado sin escenarios (recién instalada, perfil nuevo) empieza con uno por cada ruta de ejemplo de la base. */
export function ensureScenario() {
  if (S.scenarios.length || !DB) return false;
  DB.routes.forEach(r => S.scenarios.push(newScenario(r)));
  S.active = S.scenarios[0].id;
  return true;
}
/** Pone en uso otra base de datos (la descargada o la guardada) y rehace la base efectiva con tus correcciones. */
export function setBaseDB(db) { baseDB = db; applyUserEdits(); }

/** Estado listo para usar: migrado a la versión actual y con los valores por defecto que falten. */
function normalize(s) {
  const st = Object.assign(emptyState(), safeIds(migrate(s) || {})); // ids sin caracteres de HTML (A-05)
  st.settings = Object.assign(defaultSettings(), st.settings);
  const DS = defaultSettings();
  st.settings.hyp = {...DS.hyp, ...st.settings.hyp};
  // números que ya no valen (campo vaciado en versiones anteriores, copias viejas): vuelven a su valor por defecto
  repair(st.settings, SETTINGS, DS);
  const nights = st.settings.nights;
  st.settings.nights = {...DS.nights, ...nights && typeof nights === 'object' && !Array.isArray(nights) ? nights : {}};
  repair(st.settings.nights, Object.fromEntries(Object.keys(DS.nights).map(k => [k, NIGHT])), DS.nights);
  for (const h of Object.keys(DS.hyp)) { st.settings.hyp[h] = {...DS.hyp[h], ...st.settings.hyp[h]}; repair(st.settings.hyp[h], HYP, DS.hyp[h]); }
  // pantallas y bloques ocultos (js/menu.js): listas de nombres; lo que no lo sea, todo a la vista
  if (!st.settings.drive || typeof st.settings.drive !== 'object') st.settings.drive = null; // datos de Navegar por grupo de vehículo: drive.js los limpia al leer
  // lo plegado y desplegado ya no se guarda (vale solo en la visita a cada pantalla, js/fold.js): lo de versiones anteriores se va
  delete st.settings.folds; delete st.settings.blockOpen;
  for (const k of ['hiddenTabs', 'hiddenBlocks', 'regions', 'fuelSkip']) st.settings[k] = Array.isArray(st.settings[k]) ? st.settings[k].filter(x => typeof x === 'string') : [];
  if (!FUEL_MODES.includes(st.settings.fuelMode)) st.settings.fuelMode = DS.fuelMode;
  if (!FUEL_NEAR.includes(st.settings.fuelNear)) st.settings.fuelNear = DS.fuelNear;
  // sin vehículos (primera vez): el Xeito como ejemplo, marcado para avisar de que no es el suyo
  const list = st.vehicles?.length ? st.vehicles : [{...defaultVehicle(), example: true}];
  st.vehicles = list.map((v, i) => {
    const D = defaultVehicle(), x = Object.assign(defaultVehicle(), {id: 'v' + (i + 1)}, v, {factors: {...D.factors, ...v.factors}});
    const P = {...D, ...(VTYPES[x.type] ? typePreset(x.type) : {})}; // valores típicos de su tipo de vehículo
    repair(x, VEHICLE, P);
    repair(x.factors, Object.fromEntries(Object.keys(x.factors).map(k => [k, FACTOR])), D.factors);
    if (!Array.isArray(x.tanks) || !x.tanks.some(t => +t > 0)) x.tanks = P.tanks;
    return x;
  });
  if (!st.vehicles.some(v => v.id === st.vehicleId)) st.vehicleId = st.vehicles[0].id;
  // S.vehicle = vehículo activo; no enumerable para que no se guarde duplicado
  Object.defineProperty(st, 'vehicle', {get() { return this.vehicles.find(v => v.id === this.vehicleId) || this.vehicles[0]; }, enumerable: false, configurable: true});
  // avisos del grupo (js/groupalerts.js): de fuera o de copias viejas, se validan uno a uno; los caducados hace mucho se van
  st.groupAlerts = purge((Array.isArray(st.groupAlerts) ? st.groupAlerts : []).map(a => cleanAlert(a)).filter(Boolean));
  st.edit = Object.assign({ferries: {}, borders: {}, places: {}, safety: {}, workshops: {}}, st.edit);
  st.live = Object.assign({fx: {}, fxHistory: [], osrm: {}, track: {}, lastUpdate: null}, st.live);
  // diario de viaje: siempre hay al menos uno, y uno activo
  // sin nombre = «Mi viaje» en el idioma de cada momento (jName); los creados con el nombre ya escrito, igual (C-05)
  st.journals.forEach(j => { j.name = ownName(j.name); });
  if (!st.journals.length) st.journals.push({id: 'j1', name: '', scenario: null, created: today()});
  // un apunte o un día sin su diario no se vería en ninguna pantalla: el diario vuelve, sin ruta, y la app pregunta de cuál es
  for (const {journal: id} of [...st.expenses, ...st.days]) if (id && !st.journals.some(j => j.id === id)) st.journals.push({id, name: '', scenario: null, created: today()});
  if (!st.journals.some(j => j.id === st.journalId)) {
    const sc = st.scenarios.find(x => x.id === st.active) || st.scenarios[0];
    st.journalId = (sc && st.journals.find(j => j.scenario === tripKey(sc)) || st.journals[0]).id;
  }
  // lo propio de cada ruta (presupuesto y noches): lo que no valga se quita y manda lo general
  for (const sc of st.scenarios) {
    if (sc.budget != null && !(Number.isFinite(sc.budget) && sc.budget >= 0)) delete sc.budget;
    if (sc.nights == null) continue;
    if (typeof sc.nights !== 'object' || Array.isArray(sc.nights)) { delete sc.nights; continue; }
    sc.nights = {...DS.nights, ...sc.nights};
    repair(sc.nights, Object.fromEntries(Object.keys(DS.nights).map(k => [k, NIGHT])), DS.nights);
  }
  cleanOutings(st); // salidas con un día o un medio que no valen
  return st;
}
/** true si al abrir no se pudieron leer los datos: entonces no se guarda nada, para no pisar los de verdad. */
let readFailed = false;
/** Clave de lo que llega de la red (S.live: sitios, rutas, traza…), aparte del estado del usuario (A-17). */
export const LIVE_KEY = 'state:live';
/** Lo último guardado en LIVE_KEY: su marca y su JSON, para no reescribirlo si no cambió. */
let saved = null;
/** true si la app se ha abierto en otra ventana: esta deja de guardar (js/onewin.js). */
let otherWindow = false;
/** Deja de guardar: la app se ha abierto en otra ventana, que es la que manda ahora. */
export function stopSaving() { otherWindow = true; }
/**
 * Lee el estado guardado en el móvil, lo migra a la versión actual y completa lo que falte.
 * Si no se puede leer (o falla la migración), rechaza y deja bloqueado el guardado: nunca se empieza vacío encima
 * de los datos.
 */
export async function loadState() {
  readFailed = true; // hasta que se lea y se prepare entero, no se guarda nada
  const [raw, L] = await Promise.all([store.get('state'), store.get(LIVE_KEY)]); // las dos a la vez: una espera menos al abrir
  saved = null;
  if (raw?.liveRev) { // lo de la red va en su propia clave (A-17); un estado con lo suyo dentro (de otro perfil, de antes) no la lee
    if (L) raw.live = L.live; // con otra marca (un guardado a medias sin IndexedDB) es más nueva: mejor que perderla
    if (L?.rev === raw.liveRev) saved = {rev: L.rev, json: JSON.stringify(L.live)}; // si no, el próximo guardado escribe las dos
    delete raw.liveRev;
  }
  // antes de migrar a la versión nueva, una copia tal cual: si la migración fallara, los datos siguen ahí
  if (raw && versionOf(raw) < STATE_VERSION) await store.set(`state:v${versionOf(raw)}`, raw).catch(() => { /* sin espacio: se migra igual */ });
  S = normalize(raw);
  S.dbHistory = (S.dbHistory || []).slice(-DB_HISTORY_MAX); // los guardados antes del límite (A-17)
  readFailed = false;
}
/** Cada cuánto, como mucho, se guarda lo que cambia con cada lectura del GPS (el parcial, la grabación): cada lectura sería escribir sin parar. */
export const SOON_MS = 20000;
let soonAt = 0, soonDirty = false;
/** Guarda ahora si hace SOON_MS del último guardado; si no, queda pendiente (flushSoon). */
export function saveSoon() { soonDirty = true; if (Date.now() - soonAt > SOON_MS) flushSoon(); }
/** Guarda lo pendiente de saveSoon: al salir de Navegar o al irse a otra app. */
export function flushSoon() { if (soonDirty) { soonDirty = false; soonAt = Date.now(); save(); } }
globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSoon(); }); // i18n: no (evento)

/**
 * Guarda el estado. Nunca rechaza: si falla (o si al abrir no se pudo leer lo guardado), lo avisa y devuelve false.
 * S.live va en su propia clave y solo se reescribe si cambió: lo grande (sitios, geometrías) no se copia en cada
 * apunte. Las dos claves se guardan juntas y el estado lleva la marca (liveRev) de la suya, así que nunca se mezclan
 * con las de otro perfil o de un guardado a medias.
 */
export function save() {
  return savingLock(async () => {
    if (otherWindow || lostWindow()) return false; // lo dice el aviso que tapa esta ventana
    if (readFailed) { saveFailed(new Error(t('store.readFail'))); return false; }
    try {
      const {live, ...rest} = S, L = JSON.stringify(live ?? {}), ops = [];
      const rev = saved?.json === L ? saved.rev : uid();
      if (rev !== saved?.rev) ops.push([LIVE_KEY, {rev, live}]);
      await store.batch([...ops, ['state', {...rest, liveRev: rev}]]);
      saved = {rev, json: L};
      return true;
    } catch (e) { saveFailed(e); return false; }
  });
}

/* ---------- Base de datos ---------- */
/**
 * true si parece una base de la app: lo mínimo para calcular. Una descarga rota, a medias o de otra cosa (un
 * portal de wifi que contesta con su página) no sustituye a la buena.
 */
export const validDb = d => !!d && typeof d === 'object' && typeof d.meta?.version === 'string' && d.countries && typeof d.countries === 'object'
  && ['data', 'places', 'borders', 'ferries'].every(k => Array.isArray(d[k]));
/** Pide un archivo de la base (data/db/) y lo apunta en el registro de conexiones; null si no llega o no es JSON. */
async function fetchPart(file, network, check = x => !!x) {
  try {
    const r = await fetchWithin(DB_DIR + file, {cache: network ? 'no-store' : 'default'}); // no-store: el service worker espera a la red (sw.js)
    const x = r.ok ? await r.json() : null, cached = r.headers.get('x-sw-cache');
    if (network) logNet(S.live, 'db', check(x) && !cached, cached ? t('net.cached') : !r.ok ? 'HTTP ' + r.status : check(x) ? '' : t('net.incomplete'));
    return check(x) ? x : null;
  } catch (e) { if (network) logNet(S.live, 'db', false, e.message); return null; }
}
/** Países de la ruta de un escenario con los lugares de la base que se está montando (aún no está en uso). */
const countriesWith = places => sc => { const by = new Map(places.concat(S?.customPlaces || []).map(p => [p.id, p.country])); return (sc?.legs || []).flatMap(l => [by.get(l.a), by.get(l.b)]); };
/** Regiones que necesita ahora la base en uso (js/regions.js): la de casa, las elegidas y las de tus rutas. */
export const regionsNeeded = (db = baseDB) => neededRegions(db, S, countriesWith(db?.places || []));
/**
 * Carga la base: el núcleo (data/db/core.json) y las regiones que hacen falta, descargados si valen; lo que no llegue,
 * de la guardada en el móvil. Con network = true pide lo último a la red (con tiempo máximo); con false, lo que dé el
 * service worker, que no hace esperar a una red lenta.
 */
export const loadDB = network => oneAtATime(() => loadDBNow(network));
/** Las cargas de la base, de una en una: dos a la vez juntarían la misma región dos veces o perderían la última. */
let dbBusy = Promise.resolve();
const oneAtATime = f => (dbBusy = dbBusy.then(f, f));
async function loadDBNow(network) {
  let cached = await store.get('db').catch(() => null); // la base guardada solo es el respaldo de la descargada
  if (!validDb(cached)) cached = null;
  // las regiones que ya tenía el móvil se piden a la vez que el núcleo (sin red lenta en cadena) y no se pierden
  const had = cached?.meta?.loaded || [HOME_REGION], early = new Map(had.map(r => [r, fetchRegion(r, network)]));
  const core = await fetchPart('core.json', network, validDb);
  const regions = core && [...new Set([...regionsNeeded(core), ...had.filter(r => core.meta.regions?.includes(r))])].sort();
  const db = await assemble(core, cached, regions, r => early.get(r) || fetchRegion(r, network));
  if (core && cached && db.meta.version !== cached.meta.version) recordDbChanges(cached, db);
  if (core) await store.set('db', db).catch(() => { /* sin espacio: se usa la base recién descargada igualmente */ });
  await setDbRegions(db?.meta?.loaded || [...new Set(Object.values(db?.countries || {}).map(c => c.region).filter(Boolean))]); // sin «loaded»: base entera de antes
  setBaseDB(db);
  // La primera ficha de seguridad que llega cuenta como vista; desde ahí se avisa de cada cambio.
  for (const [c, x] of Object.entries(db?.safety || {})) S.safetySeen[c] ||= x.updated;
}
/** Junta el núcleo con sus regiones; las que no se pueden bajar, de la base guardada (si las tenía). Sin núcleo, la guardada. */
async function assemble(core, cached, regions, get) {
  if (!core) return cached;
  const parts = await Promise.all(regions.map(async r => await get(r) || partOf(cached, r)));
  return mergeDb(core, parts.filter(Boolean));
}
const fetchRegion = (r, network) => fetchPart(r + '.json', network, x => x?.region === r);
/**
 * Baja las regiones que faltan (una ruta nueva por otro continente, una región elegida en Ajustes) y las junta a la base
 * en uso. true si ha añadido alguna (hay que repintar).
 */
export const ensureRegions = () => oneAtATime(addRegions);
async function addRegions() {
  if (!baseDB?.meta.loaded) return false; // sin «loaded»: una base entera de antes, que ya lo tiene todo
  const have = new Set(baseDB.meta.loaded || []), want = regionsNeeded().filter(r => !have.has(r));
  if (!want.length) return false;
  const parts = (await Promise.all(want.map(r => fetchRegion(r, false)))).filter(Boolean);
  if (!parts.length) return false;
  const db = mergeDb(baseDB, parts);
  db.meta.loaded = [...have, ...db.meta.loaded].sort();
  await store.set('db', db).catch(() => { /* sin espacio: vale para esta vez */ });
  await setDbRegions(db.meta.loaded);
  setBaseDB(db);
  return true;
}
/** Cambios de datos que se guardan (Fuentes y datos enseña los últimos 60): sin límite, el estado crecía siempre (A-17). */
const DB_HISTORY_MAX = 500;
/** Apunta un cambio de un dato (versión nueva de la base o corrección tuya) y olvida los más antiguos de DB_HISTORY_MAX. */
export function logDbChange(h) {
  S.dbHistory.push(h);
  if (S.dbHistory.length > DB_HISTORY_MAX) S.dbHistory.splice(0, S.dbHistory.length - DB_HISTORY_MAX);
}
/** No sobrescribir en silencio: guarda en el histórico los valores que cambian entre versiones. */
function recordDbChanges(oldDb, newDb) {
  const old = Object.fromEntries(oldDb.data.map(x => [x.id, x]));
  newDb.data.forEach(x => {
    const o = old[x.id];
    if (o && JSON.stringify(o.value) !== JSON.stringify(x.value)) logDbChange({id: x.id, date: today(), from: o.value, to: x.value, fromVersion: oldDb.meta.version, toVersion: newDb.meta.version});
  });
}
/** Aplica sobre una copia de la base todo lo que el usuario ha editado o añadido; el original no se toca. */
export function applyUserEdits() {
  if (!baseDB || !S) return;
  const E = S.edit;
  const db = translateDb(structuredClone(baseDB), dbDict()); // textos de la base en el idioma de la app (js/dbtext.js)
  db.ferries = db.ferries.concat(S.customFerries);
  db.borders = db.borders.concat(S.customBorders);
  db.ferries.forEach(f => { if (E.ferries[f.id]) Object.assign(f, E.ferries[f.id], {status: 'usuario'}); });
  db.borders.forEach(b => { if (E.borders[b.id]) Object.assign(b, E.borders[b.id], {source_name: (b.source_name || '') + t('u.editedByYou')}); });
  db.places.forEach(p => { if (E.places[p.id]) Object.assign(p, E.places[p.id]); });
  db.workshops = (db.workshops || []).concat(S.customWorkshops);
  db.workshops.forEach(w => { if (E.workshops[w.id]) Object.assign(w, E.workshops[w.id], {status: 'usuario'}); });
  db.safety ||= {};
  for (const [c, x] of Object.entries(E.safety || {})) db.safety[c] = {...db.safety[c], ...x, source_name: (db.safety[c]?.source_name || t('u.ownData')) + t('u.editedByYou')};
  for (const [c, x] of Object.entries(S.customCountries || {})) if (!db.countries[c]) db.countries[c] = {...x, custom: true};
  db.data = db.data.concat(S.customData);
  DB = db;
  index = Object.fromEntries(db.data.map(x => [x.id, x]));
}
// Al cambiar de idioma, la base en uso se rehace con sus textos en el nuevo idioma.
onLang(() => applyUserEdits());
/** Rutas base con su nombre en español, tal como vienen en la base (un escenario guarda el nombre del idioma en que se creó). */
export const baseRoutes = () => baseDB?.routes || [];
/** Valor original de la base para un dato, sin tus correcciones (para enseñar «base: …»). */
export const baseValue = id => (baseDB?.data.find(x => x.id === id) || {}).value;
/** Tus correcciones de datos (S.overrides) en texto, una por línea, para mandarlas al autor de una vez (D-14). */
export function correctionsText() {
  const show = v => v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return Object.entries(S.overrides).map(([id, o]) => `${id}: ${show(baseValue(id))} → ${show(o.value)}${o.note ? ` (${o.note})` : ''} · ${o.date || ''}`).join('\n');
}

/* ---------- Consultas ---------- */
/** Registro de los datos consultados durante un cálculo, para enseñar de dónde sale cada cifra. */
let trace = null;
/** Empieza a anotar qué datos de la base consulta un cálculo. */
export const startTrace = () => { trace = new Set(); };
/** Termina la anotación y devuelve los ids de los datos consultados. */
export const endTrace = () => { const t = [...(trace || [])]; trace = null; return t; };

/** Dato efectivo: la corrección del usuario si existe, si no el de la base (lo anota si hay un registro en marcha). */
export function datum(id) {
  trace?.add(id);
  const base = index[id], ov = S.overrides[id];
  if (!ov) return base || null;
  return {...(base || {id}), value: ov.value, status: 'usuario', notes: (ov.note || '') + (base ? ` (base: ${base.value})` : ''), consulted: ov.date};
}
/** Años tras los que un precio con fecha (data_date) sale como dudoso. */
const OLD_PRICE_YEARS = 2;
/**
 * Por qué un dato no es seguro: fuentes que se contradicen o fiabilidad baja. Cadena vacía si es fiable
 * o si es tuyo (lo corregiste tú). Sirve para datos, ferris (tarifa de vehículo alto) y cualquier objeto con fuente.
 */
export function doubt(d) {
  if (!d || d.status === 'usuario' || d.status === 'pendiente') return '';
  if (d.status === 'contradictorio') return t('doubt.contra');
  if (d.reliability === 'baja') return t('doubt.low'); // i18n: no (valor guardado «baja»)
  // un precio de hace más de OLD_PRICE_YEARS (la fecha de la cifra, no la de consulta: B-30)
  return d.currency && d.data_date && +today().slice(0, 4) - +d.data_date.slice(0, 4) > OLD_PRICE_YEARS ? t('doubt.old', {date: d.data_date}) : '';
}
/** Valor utilizable de un dato (null si está pendiente o no existe). */
export const val = id => { const d = datum(id); return d && d.status !== 'pendiente' ? d.value : null; };
/** Todos los lugares: los de la base y los que has añadido tú. */
export const allPlaces = () => DB.places.concat(S.customPlaces);
/** Lugar por su id (de la base o tuyo), o undefined. */
export const place = id => allPlaces().find(p => p.id === id);
/** Fecha de salida de una ruta: la suya o, si nunca se la has puesto, la que había para todas (hasta la v2.368.0 solo había una). */
export const startOf = (sc = scn()) => sc?.start ?? S.settings.start;
/** Fecha con la que empieza una ruta nueva: la de la ruta en uso, si no ha pasado; si no, hoy. */
export const nextStart = () => { const d = startOf(), now = today(); return d > now ? d : now; };
/** Países de las paradas de un escenario (con repeticiones). */
export const routeCountries = sc => sc?.legs.flatMap(l => [place(l.a)?.country, place(l.b)?.country]) || [];
/**
 * Lugar en esas coordenadas (a menos de tol grados: 0,01 ≈ 1 km) o, si no hay, uno tuyo nuevo con ese nombre y país.
 * Devuelve el lugar.
 */
export function ensurePlace({name, country, lat, lon}, tol = 0.01) {
  // de los que hay a menos de tol, el del mismo nombre o, si no, el más cerca (un pueblo y su puerto no se vuelven uno)
  const d = x => Math.hypot(x.lat - lat, x.lon - lon);
  let p = allPlaces().filter(x => Math.abs(x.lat - lat) < tol && Math.abs(x.lon - lon) < tol).sort((a, b) => (b.name === name) - (a.name === name) || d(a) - d(b))[0];
  if (!p) { p = {id: 'U_' + uid(), name, country, lat, lon, type: 'usuario', region: ''}; S.customPlaces.push(p); }
  return p;
}
/** Interruptor de privacidad k (autoUpdate, autoTrace): encendido solo si el usuario lo activó; apagado de serie (Manu 2026-12-18). */
export const optIn = k => S.settings[k] === true;
/** Diario de viaje activo. */
export const journal = () => S.journals.find(j => j.id === S.journalId) || S.journals[0];
/** Nombres del diario por defecto en los 5 idiomas: versiones anteriores lo guardaban escrito (y a veces en español). */
const DEFAULT_JOURNAL = ['Mi viaje', 'My trip', 'Mon voyage', 'Meine Reise', 'Il mio viaggio']; // i18n: no (solo para reconocerlos)
/** Nombre de diario para guardar: '' si es el nombre por defecto (en cualquier idioma), para que se traduzca al mostrarlo. */
export const ownName = n => DEFAULT_JOURNAL.includes(n) ? '' : n;
/** Nombre de un diario para mostrar: el suyo o, si no tiene, el de su ruta; sin ruta, «Mi viaje» en el idioma de la app. */
export const jName = j => j?.name || (S && routeOf(j)?.name) || t('j.default');
/** Escenario activo (o el primero, si el activo ya no existe). */
export const scn = () => S.scenarios.find(x => x.id === S.active) || S.scenarios[0];
/** Con qué viaje se apunta algo: la ruta en uso o, si se cambió entera por otra en el mismo escenario (applyRoute), su marca propia. */
export const tripKey = (sc = scn()) => sc?.trip || sc?.id || null;
/** Ruta de un diario (J.scenario guarda su tripKey), o undefined si no tiene o ya no está entre las tuyas. */
export const routeOf = J => J?.scenario ? S.scenarios.find(x => tripKey(x) === J.scenario) : undefined;
/** Escenario de un diario: el que tiene asociado o, si no, el activo. */
export const journalScn = (J = journal()) => routeOf(J) || scn();

/* ---------- Cada ruta, un viaje (Manu 2027-01-01) ----------
 * Al elegir otra ruta cambian con ella el diario (días y gastos), el presupuesto, las noches y el vehículo; al volver,
 * todo sigue como estaba. La ruta en uso solo se cambia con useRoute(), y el vehículo, con useVehicle(). */

/** Presupuesto de una ruta: el suyo o, si nunca se lo has puesto, el general (hasta la v2.371.0 solo había uno). */
export const budgetOf = (sc = scn()) => sc?.budget !== undefined ? sc.budget : S.settings.budget;
/** Reparto de las noches de una ruta: el suyo o, si nunca lo has tocado en ella, el general. */
export const nightsOf = (sc = scn()) => sc?.nights || S.settings.nights;
/** Diario de una ruta: el que usabas en ella (sc.journal) o, si no, el último unido; undefined si no tiene. */
export function routeJournal(sc) {
  const own = S.journals.filter(j => j.scenario === tripKey(sc));
  return own.find(j => j.id === sc.journal) || own.at(-1);
}
const hasLog = J => S.expenses.some(e => e.journal === J.id) || S.days.some(d => d.journal === J.id);
/** Diario sin nada que perder: ni apuntes, ni días, ni nombre, ni personas entre las que repartir, ni lecturas del cuentakilómetros. */
const blank = J => !hasLog(J) && !J.name && !J.people?.length && !J.readings?.length;
/** true si con esa ruta ya has viajado o echado cuentas: tiene presupuesto, noches o un diario con algo. */
export const hasTrip = sc => sc.budget !== undefined || !!sc.nights || S.journals.some(j => j.scenario === tripKey(sc) && !blank(j));
/** Diario de una ruta; si no tiene, uno nuevo. Su id sale del de la ruta: dos móviles que sincronizan crean el mismo. */
export function ensureJournal(sc) {
  const key = tripKey(sc), id = 'j_' + key; // i18n: no (prefijo de id)
  let J = routeJournal(sc);
  if (!J) S.journals.push(J = {id: S.journals.some(j => j.id === id) ? uid() : id, name: '', scenario: key, created: today()});
  return J;
}
/**
 * Deja en uso el diario de la ruta en uso. Uno con apuntes y sin ruta sigue al abrir la app; al pasar a otra ruta
 * (moved), solo si aún no has dicho de cuál es (looseJournal) y esa ruta no tiene el suyo.
 */
function openJournal(moved = false) {
  const sc = scn(), was = journal();
  if (!sc || was?.scenario === tripKey(sc)) return;
  if (was && (moved ? loose(was) && !routeJournal(sc) : !routeOf(was) && hasLog(was))) return;
  const J = ensureJournal(sc);
  S.journalId = J.id;
  if (was && blank(was)) S.journals = S.journals.filter(j => j !== was); // el de serie, o uno que se creó solo y no llegó a usarse
}
/** Al abrir o cambiar de datos: el diario y el vehículo en uso son los de la ruta en uso. moved: la ruta se acaba de cambiar por otra. */
export function settleTrip(moved = false) {
  const sc = scn(), J = S.journals.find(j => j.id === S.journalId);
  if (sc && !J) S.journalId = ensureJournal(sc).id;
  if (sc && S.vehicles.some(v => v.id === sc.vehicle)) S.vehicleId = sc.vehicle;
  if (J && loose(J) && S.scenarios.length === 1 && !routeJournal(sc)) assignJournal(J, sc.id); // con una sola ruta no hay nada que preguntar
  openJournal(moved);
}
/**
 * Pasa a otra ruta, con su diario, su presupuesto y su vehículo. Sin vehículo propio todavía, sigue el que llevabas. El de
 * ejemplo solo se apunta en la ruta que dejas si ya has viajado con ella: en las demás espera a que pongas el tuyo.
 */
export function useRoute(id) {
  const from = scn();
  const known = S.vehicles.some(x => x.id === from?.vehicle), used = !S.vehicle.example || from && hasTrip(from) || looseJournal();
  if (from && !known && used) from.vehicle = S.vehicleId; // al volver, el mismo
  if (from && S.journals.filter(j => j.scenario === tripKey(from)).length > 1 && journal().scenario === tripKey(from)) from.journal = S.journalId; // con varios, el que usabas
  S.active = id;
  const v = scn()?.vehicle;
  if (S.vehicles.some(x => x.id === v)) S.vehicleId = v;
  openJournal(true);
}
/** Pasa a otro vehículo y lo apunta como el de la ruta en uso. */
export function useVehicle(id) { S.vehicleId = id; const sc = scn(); if (sc) sc.vehicle = id; }
/** Calcula algo de una ruta con su vehículo (sc.vehicle); la que está en uso, y la que aún no tiene, con el que está en uso. */
export function withVehicle(sc, fn) {
  const now = S.vehicleId, own = sc !== scn() && S.vehicles.find(v => v.id === sc.vehicle)?.id;
  if (!own || own === now) return fn();
  S.vehicleId = own;
  try { return fn(); } finally { S.vehicleId = now; }
}
/** Borra un vehículo de la lista y de las rutas que lo llevaban; la ruta en uso pasa al primero que queda. */
export function dropVehicle(id) {
  S.vehicles = S.vehicles.filter(v => v.id !== id);
  for (const sc of S.scenarios) if (sc.vehicle === id) delete sc.vehicle;
  if (S.vehicleId === id) useVehicle(S.vehicles[0].id);
}
/** Pasa a otro diario y, si es de una ruta que sigue entre las tuyas, a esa ruta. */
export function useJournal(id) {
  const J = S.journals.find(j => j.id === id);
  if (!J) return;
  const sc = routeOf(J);
  if (sc && sc !== scn()) useRoute(sc.id);
  S.journalId = id;
}
/** Diario con apuntes o días que no es de ninguna ruta de la lista ni lo has dejado aparte (J.apart): hay que preguntar de cuál es. */
const loose = J => !J.apart && !routeOf(J) && hasLog(J);
/** El diario por el que hay que preguntar: el que está en uso o, si no, el primero; null si no hay ninguno. */
export const looseJournal = () => [journal(), ...S.journals].find(J => J && loose(J)) || null;
/** Deja un diario aparte, sin ruta: no se vuelve a preguntar por él y se sigue abriendo en Diario. */
export function setApart(J) { Object.assign(J, {scenario: null, apart: true}); S.journalId = ensureJournal(scn()).id; }
/**
 * Dice de qué ruta es un diario de antes: se lleva el presupuesto y las noches que había para todas, si esa ruta no los
 * tiene (si ya tiene presupuesto, el general se queda donde estaba). No mueve ningún apunte. La ruta en uso sigue siendo la misma, con su propio diario.
 */
export function assignJournal(J, id) {
  const sc = S.scenarios.find(x => x.id === id), from = routeOf(J);
  if (!sc || sc === from) return;
  J.scenario = tripKey(sc); delete J.apart;
  sc.journal = J.id; // si ya tenía otro, se abre este: es el que acabas de decir
  if (J.took && from) { // te habías equivocado de ruta: el presupuesto y las noches que se llevó van con él
    for (const k of ['budget', 'nights']) if (sc[k] === undefined && from[k] !== undefined) { sc[k] = from[k]; delete from[k]; }
  } else {
    J.took = true;
    if (S.settings.budget != null && sc.budget === undefined) { sc.budget = S.settings.budget; S.settings.budget = null; }
    sc.nights ||= {...S.settings.nights};
  }
  if (sc === scn()) S.journalId = J.id;
  if (sc !== scn() && !sc.vehicle && !scn().vehicle) sc.vehicle = S.vehicleId; // aún era el mismo para todas
  openJournal();
}
/** Borra una ruta. Su diario se queda, con el nombre de la ruta, salvo que esté vacío. */
export function dropRoute(id) {
  const sc = S.scenarios.find(x => x.id === id), next = S.scenarios.find(x => x.id !== id);
  if (!sc || !next) return;
  if (S.active === id) useRoute(next.id);
  keepJournals(sc);
  S.scenarios = S.scenarios.filter(x => x !== sc);
}
/** La ruta sc se borra o se cambia por otra: sus diarios con algo se quedan con su nombre, aparte (o, con ask, se pregunta de cuál son); los vacíos se van. */
export function keepJournals(sc, ask = false) {
  const key = tripKey(sc);
  S.journals = S.journals.filter(j => j.scenario !== key || !blank(j));
  for (const j of S.journals) if (j.scenario === key) { j.name ||= sc.name; if (ask) delete j.apart; else j.apart = true; }
}

/**
 * Escenario nuevo a partir de una ruta de ejemplo de la base (o vacío sin ruta), con sus tramos sin km ni costes.
 * El de una ruta base lleva base (su id) y fit: sus días se reparten en noches por parada (js/fitdays.js).
 */
export function newScenario(route = DB.routes[0]) {
  return {
    id: uid(), name: route ? route.name : t('scn.untitled'), notes: '',
    legs: (route ? route.legs : []).map(([a, b, terrain]) => ({a, b, terrain, km: null, toll: null, ferryEur: null})),
    days: {...(route ? route.days : {})}, ...route && {base: route.id, fit: ''}
  };
}

