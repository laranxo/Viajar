// Modelo: base de datos (data/db.json), estado del usuario y consultas sobre ambos.
// DB y S se exportan como enlaces vivos: los demás módulos siempre ven el valor actual.
import * as store from './store.js';
import {getLang, labels, t, dbDict, onLang} from './i18n.js';
import {translateDb} from './dbtext.js';
import {today, uid, regionName, validRate} from './util.js';
import {defaultMaint, genericMaint} from './maint.js';
import {logNet, fetchWithin} from './netlog.js';
import {saveFailed} from './errors.js';
import {savingLock, lostWindow} from './onewin.js';
import {STATE_VERSION, migrate, versionOf} from './migrate.js';
import {VEHICLE, FACTOR, HYP, SETTINGS, repair, safeIds} from './valid.js';
import {VTYPES, typePreset} from './vehicles.js';

// Nombres en locales/ («terrain.*», «cat.*»); las claves de los objetos son los identificadores que se guardan.
export const TERRAINS = labels('terrain', ['autopista', 'convencional', 'montana', 'pista', 'arena', 'barro', 'ferry']); // i18n: claves terrain.*
export const CATS = labels('cat', ['combustible', 'peajes', 'ferris', 'visados', 'aduanas', 'seguros', 'vida', 'mantenimiento', 'generales', 'imprevistos']); // i18n: claves cat.*
export const RECURRENT = ['combustible', 'peajes', 'vida', 'mantenimiento', 'generales'];

/** Vehículo nuevo de un tipo (js/vehicles.js) con sus valores típicos, sin marca ni datos del de ejemplo, y su plan de mantenimiento genérico. */
export const typedVehicle = (k, name) => ({...defaultVehicle(), make: '', year: null, engine: '', power: null, tyres: '', weight: null, scale: null,
  maint: genericMaint(k), ...typePreset(k), name});
/** Vehículo de ejemplo (el Xeito): valores con los que empieza quien aún no ha creado el suyo. */
export const defaultVehicle = () => ({ // i18n: no (vehículo de ejemplo: datos del usuario, que los cambia)
  id: 'v1', type: 'camion', awd: null, name: 'Iveco Xeito', make: 'Iveco Eurocargo 95E21W 4x4', year: 1999, engine: 'Diésel mecánico 5,88 l (8060.45)', power: 207, // i18n: no
  length: 7.5, width: 2.5, height: 3.5, weight: 9000, scale: null, mma: 10000, axles: 2, fuel: 'gasoleo',
  cons: 22, tanks: [300, 100, 100], reserve: 50, speed: 60, occupants: 2, tyres: '365/80R20 / 13R20', // i18n: no
  water: null, waterPP: null, foodDays: null, nights: {camping: 100, libre: 0, hotel: 0}, tollClass: null, rental: false, trailer: null,
  // multiplicadores del consumo de referencia: supuestos iniciales para ajustar con consumos reales
  factors: {autopista: 1.0, convencional: 1.0, montana: 1.15, pista: 1.25, arena: 1.6, barro: 1.5},
  load: 1.0,
  maint: defaultMaint()
});
/** Ajustes de serie: lo que falte en un estado guardado se completa con esto (normalize). */
export const defaultSettings = () => ({
  nationality: 'ES', homeCur: 'EUR', start: today(), fxMode: 'oficial', initialFuel: 500, budget: null,
  defFood: 12, defCamp: 10, defHotel: 50, defOther: 5, defFuelEur: 1.4, maintKm: 0, healthDay: 0, bankPct: 0, contingency: 0,
  dzEscort: true, usAlerts: true, autoUpdate: false, autoTrace: false, customCats: {}, customInc: {}, catNames: {}, hiddenCats: [], charts: null, greenCard: [], offlineZones: [], orsKey: '', mapsUrl: '', reliefUrl: '', mapBase: null, mapLayers: null, mapFull: false, driveMap: true, phase: null,
  siteCats: ['pernocta', 'agua', 'vaciado'], siteKm: 10, hiddenTabs: [], hiddenBlocks: [], drive: null,
  hyp: {opt: {fuel: 0.95, life: 0.9, km: 1.0, extra: 0}, pro: {fuel: 1, life: 1, km: 1, extra: 0}, des: {fuel: 1.15, life: 1.15, km: 1.1, extra: 1500}}
});
const emptyState = () => ({
  v: STATE_VERSION, vehicles: [], vehicleId: null, settings: defaultSettings(), scenarios: [], active: null, expenses: [],
  overrides: {}, edit: {ferries: {}, borders: {}, places: {}, safety: {}, workshops: {}}, safetySeen: {}, secSeen: {}, customData: [], customCountries: {}, customFerries: [], customBorders: [], customPlaces: [], customWorkshops: [],
  layers: [], checks: {}, trip: {}, ret: {}, siteMarks: {}, siteFavs: {}, ioSites: null, journals: [], journalId: null, days: [], docs: null, packing: null, live: {fx: {}, fxHistory: [], osrm: {}, track: {}, lastUpdate: null}, dbHistory: []
});

/** Base de datos efectiva (base + ediciones del usuario). */
export let DB = null;
/** Estado del usuario (se guarda en el móvil). */
export let S = null;
let baseDB = null;
let index = {};

/** Para pruebas y restauración de copias. */
export function setState(s) { S = normalize(s); }
/** Pone en uso otro estado entero (copia restaurada, «Deshacer», otro perfil): con tus correcciones y al menos un escenario. */
export function useState(s) { setState(s); applyUserEdits(); ensureScenario(); }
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
  for (const h of Object.keys(DS.hyp)) { st.settings.hyp[h] = {...DS.hyp[h], ...st.settings.hyp[h]}; repair(st.settings.hyp[h], HYP, DS.hyp[h]); }
  // pantallas y bloques ocultos (js/menu.js): listas de nombres; lo que no lo sea, todo a la vista
  if (!Array.isArray(st.settings.drive)) st.settings.drive = null; // datos del modo conducción: drive.js driveItems() los limpia al leer
  for (const k of ['hiddenTabs', 'hiddenBlocks']) st.settings[k] = Array.isArray(st.settings[k]) ? st.settings[k].filter(x => typeof x === 'string') : [];
  // sin vehículos (primera vez): el Xeito como ejemplo, marcado para avisar de que no es el suyo
  const list = st.vehicles?.length ? st.vehicles : [{...defaultVehicle(), example: true}];
  st.vehicles = list.map((v, i) => {
    const D = defaultVehicle(), x = Object.assign(defaultVehicle(), {id: 'v' + (i + 1)}, v, {factors: {...D.factors, ...v.factors}, nights: {...D.nights, ...v.nights}});
    const P = {...D, ...(VTYPES[x.type] ? typePreset(x.type) : {})}; // valores típicos de su tipo de vehículo
    repair(x, VEHICLE, P);
    repair(x.factors, Object.fromEntries(Object.keys(x.factors).map(k => [k, FACTOR])), D.factors);
    if (!Array.isArray(x.tanks) || !x.tanks.some(t => +t > 0)) x.tanks = P.tanks;
    return x;
  });
  if (!st.vehicles.some(v => v.id === st.vehicleId)) st.vehicleId = st.vehicles[0].id;
  // S.vehicle = vehículo activo; no enumerable para que no se guarde duplicado
  Object.defineProperty(st, 'vehicle', {get() { return this.vehicles.find(v => v.id === this.vehicleId) || this.vehicles[0]; }, enumerable: false, configurable: true});
  st.edit = Object.assign({ferries: {}, borders: {}, places: {}, safety: {}, workshops: {}}, st.edit);
  st.live = Object.assign({fx: {}, fxHistory: [], osrm: {}, track: {}, lastUpdate: null}, st.live);
  // diario de viaje: siempre hay al menos uno, y uno activo
  // sin nombre = «Mi viaje» en el idioma de cada momento (jName); los creados con el nombre ya escrito, igual (C-05)
  st.journals.forEach(j => { j.name = ownName(j.name); });
  if (!st.journals.length) st.journals.push({id: 'j1', name: '', scenario: null, created: today()});
  if (!st.journals.some(j => j.id === st.journalId)) st.journalId = st.journals[0].id;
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
/**
 * Carga la base: la descargada si vale; si no, la guardada en el móvil. Con network = true pide la última a la red
 * (con tiempo máximo); con false, la que dé el service worker, que no hace esperar a una red lenta.
 */
export async function loadDB(network) {
  let fresh = null;
  try {
    const r = await fetchWithin('data/db.json', {cache: network ? 'no-store' : 'default'}) // no-store: el service worker espera a la red (sw.js);
    if (r.ok) fresh = await r.json();
    if (!validDb(fresh)) fresh = null;
    const cached = r.headers.get('x-sw-cache');
    if (network) logNet(S.live, 'db', !!fresh && !cached, cached ? t('net.cached') : !r.ok ? 'HTTP ' + r.status : fresh ? '' : t('net.incomplete'));
  } catch (e) { if (network) logNet(S.live, 'db', false, e.message); }
  let cached = await store.get('db').catch(() => null); // la base guardada solo es el respaldo de la descargada
  if (!validDb(cached)) cached = null;
  if (fresh && cached && fresh.meta.version !== cached.meta.version) recordDbChanges(cached, fresh);
  if (fresh) await store.set('db', fresh).catch(() => { /* sin espacio: se usa la base recién descargada igualmente */ });
  setBaseDB(fresh || cached);
  // La primera ficha de seguridad que llega cuenta como vista; desde ahí se avisa de cada cambio.
  for (const [c, x] of Object.entries((fresh || cached)?.safety || {})) S.safetySeen[c] ||= x.updated;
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
/** Países de las paradas de un escenario (con repeticiones). */
export const routeCountries = sc => sc?.legs.flatMap(l => [place(l.a)?.country, place(l.b)?.country]) || [];
/**
 * Lugar en esas coordenadas (a menos de tol grados: 0,01 ≈ 1 km) o, si no hay, uno tuyo nuevo con ese nombre y país.
 * Devuelve el lugar.
 */
export function ensurePlace({name, country, lat, lon}, tol = 0.01) {
  let p = allPlaces().find(x => Math.abs(x.lat - lat) < tol && Math.abs(x.lon - lon) < tol);
  if (!p) { p = {id: 'U_' + uid(), name, country, lat, lon, type: 'usuario', region: ''}; S.customPlaces.push(p); }
  return p;
}
/** Nombre del país: en español, el de la base de datos; en otro idioma, el del navegador (Intl) si lo sabe. */
export const cname = c => {
  const own = getLang() !== 'es' && regionName(c);
  return own && own !== c ? own : DB?.countries[c]?.name || regionName(c);
};
/** Monedas de los selectores y de la actualización de cambios: el euro, las de los países, el dólar y la tuya (Ajustes). */
export const currencies = () => [...new Set(['EUR', ...Object.values(DB?.countries || {}).map(x => x.cur).filter(Boolean), 'USD', S?.settings?.homeCur].filter(Boolean))];
/** Interruptor de privacidad k (autoUpdate, autoTrace): encendido solo si el usuario lo activó; apagado de serie (Manu 2026-12-18). */
export const optIn = k => S.settings[k] === true;
/** Moneda de un país (EUR si no la sabe). */
export const ccur = c => DB?.countries[c]?.cur || 'EUR';
/** País de Europa donde la matrícula de la UE vale como seguro (Carta Verde): origen (España, Francia…), UE, Reino Unido y Suiza. */
export const isEurope = c => ['europa', 'ue', 'resto_europa'].includes(DB.countries[c]?.region);
/** Año en que el país entró de pleno en el espacio Schengen (db.json «schengen.since»), o 0 si no está. */
export const schengenSince = c => DB?.schengen?.since?.[c] || DB?.countries[c]?.schengen || 0;
/** País del espacio Schengen: sin control fijo en la frontera con otro país Schengen. */
export const isSchengen = c => !!schengenSince(c);
/** País de la UE (unión aduanera): al entrar desde fuera hay aduana de la UE. */
export const isEU = c => !!(DB?.schengen?.eu?.includes(c) || DB?.countries[c]?.eu);
/** Pasaportes con libre circulación en Schengen (UE, EEE y Suiza): sin EES ni límite de 90 días en 180. */
export const FREE_MOVEMENT = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'IS', 'LI', 'NO', 'CH'];
/** País de origen o de paso hacia los puertos (España, Francia, Portugal, Andorra): no se le cuentan días ni gastos de estancia. */
export const isHome = c => DB.countries[c]?.region === 'europa';
/** País que usa el euro: no hay cambio de moneda, así que tampoco comisión de cambio. */
export const usesEuro = c => ccur(c) === 'EUR';
/** País de salida de un escenario (primer lugar de su ruta), o el de tu nacionalidad si la ruta está vacía. */
export const startCountry = sc => place(sc?.legs?.[0]?.a)?.country || (DB?.countries[S.settings.nationality] ? S.settings.nationality : 'ES');
/** Pasaportes habituales del selector de Ajustes (códigos ISO; el nombre lo da util.regionName en el idioma de la app). */
export const NATIONALITIES = ['ES', 'PT', 'FR', 'IT', 'DE', 'BE', 'NL', 'AT', 'CH', 'GB', 'IE', 'US', 'AR', 'MX'];
/** Nacionalidades que tienen datos de visado en la base (las demás salen como pendientes). */
export const natsWithData = () => [...new Set(DB.data.map(x => x.nationality).filter(Boolean))];
/** Diario de viaje activo. */
export const journal = () => S.journals.find(j => j.id === S.journalId) || S.journals[0];
/** Nombres del diario por defecto en los 5 idiomas: versiones anteriores lo guardaban escrito (y a veces en español). */
const DEFAULT_JOURNAL = ['Mi viaje', 'My trip', 'Mon voyage', 'Meine Reise', 'Il mio viaggio']; // i18n: no (solo para reconocerlos)
/** Nombre de diario para guardar: '' si es el nombre por defecto (en cualquier idioma), para que se traduzca al mostrarlo. */
export const ownName = n => DEFAULT_JOURNAL.includes(n) ? '' : n;
/** Nombre de un diario para mostrar: el suyo o, si no tiene, «Mi viaje» en el idioma de la app. */
export const jName = j => j?.name || t('j.default');
/** Escenario activo (o el primero, si el activo ya no existe). */
export const scn = () => S.scenarios.find(x => x.id === S.active) || S.scenarios[0];
/** Escenario de un diario: el que tiene asociado o, si no, el activo. */
export const journalScn = (J = journal()) => S.scenarios.find(x => x.id === J.scenario) || scn();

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

/* ---------- Divisas ---------- */
const USD_FALLBACK = 1.0762; // EUR→USD de la base (11-12-2026) si no hay dato en vivo
/** Unidades de moneda local por 1 EUR. Con «paralelo», usa el cambio de mercado paralelo del país si existe. */
export function fxRate(cur, country) {
  if (cur === 'EUR') return 1;
  if (S.settings.fxMode === 'paralelo' && country) { const p = val(country + '.economia.fx_paralelo'); if (p) return p; }
  if (validRate(S.live.fx[cur]?.rate)) return S.live.fx[cur].rate; // uno guardado raro (0, texto) no vale: el de la base
  const c = Object.keys(DB.countries).find(k => DB.countries[k].cur === cur);
  const v = c && val(c + '.economia.fx_eur');
  if (v) return v;
  return cur === 'USD' ? USD_FALLBACK : null;
}
/** Pasa un importe en moneda local a euros con el cambio en uso (fxRate); null si no hay cambio para esa moneda. */
export const toEur = (amount, cur, country) => { const r = fxRate(cur, country); return r ? amount / r : null; };
