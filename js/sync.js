// Sincronizar un perfil entre dos móviles por archivo (WhatsApp, Quick Share, Bluetooth, correo…), sin servidor
// y sin conexión. Cada envío lleva el perfil entero; quien lo recibe lo junta con el suyo comparando los dos con
// la última versión que ambos tenían en común (la «base»): así se sabe quién cambió o borró cada cosa.
//  - Cambió solo uno: gana su cambio. Borró uno y el otro no lo tocó: se borra.
//  - Cambiaron los dos lo mismo: se junta campo a campo; si chocan en el mismo campo, se queda lo de este móvil.
//  - Borró uno y el otro lo cambió: se conserva (nunca se pierde un cambio por un borrado).
//  - La primera vez no hay base: solo se añade lo que falta, nada se borra ni se cambia.
// La base es la copia que este móvil mandó y el otro confirma haber juntado (ack), así que dos envíos que se
// cruzan no se toman por borrados. Sin DOM: se prueba con node --test.
import {tripKey} from './model.js';
import {uid, today} from './util.js';
import {t} from './i18n.js';
import {migrate, versionOf, STATE_VERSION} from './migrate.js';
import {rbShared} from './rbedit.js';

export const TYPE = 'xeito-sync';
/** Lo que no viaja: ajustes del móvil, datos en línea, lo que cada uno tiene elegido en pantalla, el propio registro y la
 *  ficha de emergencia (datos médicos de quien lleva el móvil, no del viaje). */
const SKIP_TOP = new Set(['live', 'sync', 'active', 'vehicleId', 'journalId', 'ice', 'osmNotes']); // osmNotes: la cola de avisos a OSM sale de un solo móvil
/** Clave del almacén con los envíos guardados (es de cada perfil). */
export const SENT = 'sync:sent';
const SKIP_SETTINGS = new Set(['orsKey', 'mapsUrl', 'offlineZones', 'regions', 'mapBase', 'mapLayers', 'mapLayersAll', 'skiKinds', 'mapFull', 'driveMap', 'drvBgSeen', 'odo', 'power', 'powerSlow',
  'charts', 'hiddenTabs', 'autoUpdate', 'autoTrace', 'privacyNoted', 'voice', 'goal']);
/** Envíos de este móvil que se guardan para usarlos de base (los más recientes). */
const KEEP_SENT = 5;
/** Listas en las que un registro igual salvo el id es el mismo (los escenarios y el vehículo de ejemplo de cada móvil). */
const DEDUPE = new Set(['scenarios', 'vehicles']);

const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const isRecords = a => Array.isArray(a) && a.length > 0 && a.every(x => isObj(x) && x.id != null);
/** Texto de un valor con las claves ordenadas: dos objetos iguales con las claves en otro orden son iguales. */
const canon = x => JSON.stringify(x, (k, v) => isObj(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a > b) - (a < b))) : v);
const same = (a, b) => canon(a) === canon(b);
const sameButId = (a, b) => same({...a, id: 0}, {...b, id: 0});
/** La misma ruta de ejemplo de los dos móviles, aunque solo en uno le hayas puesto fecha de salida, o cada uno lleve su presupuesto y sus noches. */
const OWN = {start: 0, budget: 0, nights: 0};
const twins = (a, b) => sameButId({...a, ...OWN}, {...b, ...OWN}) && (a.start == null || b.start == null || a.start === b.start);

// Listas con ids de fotos o archivos guardados solo en este móvil: [lista, campo] (fotos del día, archivos y foto de papeles,
// tickets)
// y lo que cada móvil elige para sí: el vehículo y el diario con los que lleva cada ruta
const LOCAL_FILES = [['days', 'photos'], ['days', 'photoAt'], ['docs', 'files'], ['docs', 'photo'], ['expenses', 'photo'], ['scenarios', 'vehicle'], ['scenarios', 'journal']]; // photoAt: dónde se hizo cada foto del día
/** Quita de un estado los campos que son de cada móvil (LOCAL_FILES). */
const dropLocal = o => { for (const [k, f] of LOCAL_FILES) if (Array.isArray(o?.[k])) o[k] = o[k].map(x => { if (!isObj(x)) return x; const {[f]: _, ...y} = x; return y; }); return o; };
/** Lo que viaja de un estado: copia sin lo que es de cada móvil ni las fotos. */
export function payload(st) {
  const o = {};
  for (const [k, v] of Object.entries(st)) if (!SKIP_TOP.has(k)) o[k] = structuredClone(v);
  o.settings = Object.fromEntries(Object.entries(o.settings || {}).filter(([k]) => !SKIP_SETTINGS.has(k)));
  dropLocal(o); // las fotos no viajan: sus ids, tampoco
  if (Array.isArray(o.layers)) o.layers = o.layers.map(travelLayer);
  return o;
}
/**
 * Una pista o capa de puntos tal como viaja: sin lo que es de este móvil (la grabación en marcha, su última lectura y
 * las fotos y notas de voz de los puntos marcados, que se quedan aquí) ni lo «comprobado por mí» de la pista y de sus
 * viñetas (lo comprobó quien lleva este móvil, no el compañero). Lo recibido pasa también por aquí.
 */
const travelLayer = l => {
  if (!isObj(l)) return l;
  const {recOn: _r, last: _l, checked: _c, ...x} = l;
  if (Array.isArray(x.pts)) x.pts = x.pts.map(p => { if (!isObj(p)) return p; const {photo: _p, audio: _a, ...y} = p; return y; });
  if (isObj(x.rb)) x.rb = rbShared(x.rb);
  return x;
};
/** Lo «comprobado por mí» de la pista m de aquí, vuelto a la juntada l: el de la pista y el de cada viñeta (por su id). */
function localChecks(m, l) {
  const ok = new Map((m.rb?.rows || []).filter(r => r?.ok).map(r => [r.id, r.ok]));
  const rb = ok.size && isObj(l.rb) && Array.isArray(l.rb.rows) ? {...l.rb, rows: l.rb.rows.map(r => ok.has(r?.id) ? {...r, ok: ok.get(r.id)} : r)} : l.rb;
  return {...l, ...m.checked ? {checked: m.checked} : {}, ...rb !== l.rb ? {rb} : {}};
}
/**
 * Tras juntar: a cada pista de aquí le vuelve lo suyo (grabación en marcha, fotos y voz de sus puntos, por su hora, y
 * lo comprobado por mí).
 */
function localLayers(mine, merged) {
  const L = new Map((mine || []).filter(l => isObj(l) && l.id != null).map(l => [l.id, l]));
  return merged.map(l0 => {
    const m = isObj(l0) && L.get(l0.id); if (!m) return l0;
    const l = localChecks(m, l0);
    const media = new Map((m.pts || []).filter(p => p?.at && (p.photo || p.audio)).map(p => [p.at, p]));
    // cada foto a un solo punto (el primero con esa hora): uno repetido no comparte la de aquí y no la borra al quitarlo
    const pts = Array.isArray(l.pts) ? l.pts.map(p => { const q = media.get(p?.at); if (!q) return p; media.delete(p.at);
      return {...p, ...q.photo && {photo: q.photo}, ...q.audio && {audio: q.audio}}; }) : l.pts;
    if (!m.recOn) return {...l, pts};
    const {follow: _f, ...x} = l; // la que se graba sigue aquí como está (ni invertida ni seguida desde otro móvil)
    return {...x, pts, lines: m.lines, recOn: true, last: m.last};
  });
}

/** Registro de sincronización del perfil: quién soy (me), mi nombre en los envíos (name) y qué sé de cada compañero. */
export const syncInfo = st => (st.sync ??= {me: 'm' + uid() + uid(), peers: {}});

/**
 * Prepara el archivo para enviar a cualquier compañero. `sent` es lo guardado de envíos anteriores
 * ({id: {date, data}}); se devuelve el paquete y lo que hay que guardar (con este envío y sin los viejos).
 */
export function pack(st, sent = {}) {
  const me = syncInfo(st), name = me.name || '', id = 's' + uid() + uid(), data = payload(st);
  const ack = Object.fromEntries(Object.entries(me.peers).filter(([, p]) => p.lastIn).map(([k, p]) => [k, p.lastIn]));
  const keep = {...sent, [id]: {date: today(), data}};
  const ids = Object.keys(keep);
  for (const old of ids.slice(0, Math.max(0, ids.length - KEEP_SENT))) delete keep[old];
  me.outDate = today();
  return {pkg: {type: TYPE, v: 1, from: me.me, name, id, date: today(), ack, data}, sent: keep};
}

/** Motivo por el que un archivo no es un envío de sincronización, o '' si lo es. */
export function syncProblem(o, st) {
  if (!isObj(o) || o.type !== TYPE) return t('sync.notSync');
  if (o.v > 1 || versionOf(o.data) > STATE_VERSION) return t('sync.newer');
  if (o.from === st.sync?.me) return t('sync.mine');
  if (!isObj(o.data)) return t('sync.notSync');
  return '';
}

/**
 * Junta un valor de tres versiones: mío (m), suyo (s) y base (b). Sin base (hasBase false) solo se añade lo que
 * falta. `n` cuenta los registros añadidos, cambiados y borrados, y los campos en los que chocan los dos (kept).
 */
function merge3(m, s, b, n, hasBase, key = '') {
  if (same(m, s)) return m;
  if (m === undefined) return s;
  if (isObj(m) && isObj(s)) return mergeObj(m, s, isObj(b) ? b : {}, n, hasBase);
  if (Array.isArray(m) && Array.isArray(s) && (isRecords(m) || isRecords(s))) return mergeRecords(m, s, Array.isArray(b) ? b : [], n, hasBase, DEDUPE.has(key));
  if (!hasBase) return m; // sin base no se sabe quién cambió: se queda lo de aquí
  if (same(m, b)) return s; // solo cambió el otro
  if (!same(s, b)) n.kept++; // los dos lo cambiaron, cada uno a su manera
  return m;
}
function mergeObj(m, s, b, n, hasBase) {
  const out = {};
  for (const k of new Set([...Object.keys(m), ...Object.keys(s)])) {
    const inB = hasBase && k in b;
    let v;
    if (k in m && k in s) v = merge3(m[k], s[k], b[k], n, inB, k);
    else if (k in m) v = inB && same(m[k], b[k]) ? undefined : m[k]; // el otro la quitó y aquí no se tocó: fuera
    else v = inB && same(s[k], b[k]) ? undefined : s[k]; // la quité yo: sigue quitada salvo que el otro la cambiara
    if (v !== undefined) out[k] = v;
  }
  return out;
}
/** Listas de registros con id (gastos, días, escenarios, vehículos…): uno a uno por id. */
function mergeRecords(m, s, b, n, hasBase, dedupe) {
  const M = new Map(m.map(x => [x.id, x])), Sx = new Map(s.map(x => [x.id, x])), B = new Map(hasBase ? b.map(x => [x.id, x]) : []);
  const out = [];
  for (const x of m) {
    const y = Sx.get(x.id), base = B.get(x.id);
    if (y) { const r = merge3(x, y, base, n, !!base); if (!same(r, x)) n.changed++; out.push(r); }
    else if (base && same(x, base)) n.removed++; // el otro lo borró y aquí no se tocó
    else out.push(x);
  }
  for (const y of s) {
    if (M.has(y.id)) continue;
    const base = B.get(y.id);
    if (base) { if (!same(y, base)) { out.push(y); n.changed++; } continue; } // lo borré yo; si el otro lo cambió, vuelve
    // el escenario o vehículo de ejemplo que aquí está igual con otro id: se queda uno solo, con el id del otro,
    // para que los dos móviles lo tengan con el mismo id
    const twin = dedupe ? out.findIndex(x => !Sx.has(x.id) && !B.has(x.id) && twins(x, y)) : -1;
    if (twin >= 0) {
      const mine = out[twin], own = Object.keys(OWN).filter(k => mine[k] != null).map(k => [k, mine[k]]);
      n.ids[mine.id] = y.id; out[twin] = {...y, ...Object.fromEntries(own)};
      continue;
    }
    out.push(y); n.added++;
  }
  return out;
}

/**
 * El nombre y los días por país que salen solos (autoName, autoDays) no son cambios de nadie: cada móvil los calcula con
 * sus km reales. Fuera al comparar, para que no tapen los que el otro escribió; se rehacen al guardar.
 */
function dropAuto(x) {
  for (const sc of Array.isArray(x?.scenarios) ? x.scenarios : []) {
    if (sc?.autoName) sc.name = '';
    if (sc?.autoDays) sc.days = {};
  }
}

/**
 * Cuando la misma ruta tenía un id en cada móvil, su diario automático (model.ensureJournal: 'j_' + ruta) también: se juntan
 * en el del otro, con todos sus días y apuntes, y con las personas, pesos y cuentas saldadas de los dos.
 */
function joinJournals(state, ids) {
  for (const [old, now] of Object.entries(ids)) {
    const from = 'j_' + old, to = 'j_' + now, J = state.journals.find(j => j.id === from && j.scenario === now), T = state.journals.find(j => j.id === to); // i18n: no (prefijo de id)
    if (!J || T && T.scenario !== now) continue; // lo pasaste a otra ruta: se queda como está
    const union = k => [...T?.[k] || [], ...(J[k] || []).filter(x => !T?.[k]?.some(y => same(x, y)))];
    const both = {...J, ...T, id: to, name: J.name || T?.name || '', people: union('people'), settled: union('settled'), readings: union('readings'), weights: {...T?.weights, ...J.weights}};
    for (const k of ['people', 'settled', 'readings', 'weights']) if (!Object.keys(both[k]).length) delete both[k];
    state.journals = state.journals.filter(j => j !== T).map(j => j === J ? both : j);
    if (state.journalId === from) state.journalId = to;
    for (const sc of state.scenarios) if (sc.journal === from) sc.journal = to;
    for (const k of ['expenses', 'days']) if (Array.isArray(state[k])) state[k] = state[k].map(x => x.journal === from ? {...x, journal: to} : x);
  }
}

/**
 * Junta lo recibido con el estado de aquí. `sent` son los envíos guardados de este móvil, para la base.
 * Devuelve {state, n, first}: el estado nuevo (sin normalizar), la cuenta y si fue la primera vez con ese móvil.
 */
export function mergeSync(st, pkg, sent = {}) {
  // lo recibido y la base pueden ser de una versión anterior de la app: se ponen al día antes de comparar
  const sentBase = sent[pkg.ack?.[syncInfo(st).me]]?.data, base = sentBase && dropLocal(migrate(structuredClone(sentBase))), n = {added: 0, changed: 0, removed: 0, kept: 0, ids: {}};
  // de lo recibido, solo lo que viaja: un envío viejo o manipulado no pisa lo de este móvil (ajustes, ficha, cola de avisos…)
  const theirs = dropLocal(migrate(structuredClone(pkg.data))); for (const k of SKIP_TOP) delete theirs[k];
  if (isObj(theirs.settings)) for (const k of SKIP_SETTINGS) delete theirs.settings[k];
  // una grabación en marcha es del móvil que graba (aquí llega como pista terminada) y las fotos y voz, de cada móvil
  if (Array.isArray(theirs.layers)) theirs.layers = theirs.layers.map(travelLayer);
  const mine = payload(st);
  const names = new Map([theirs, mine].flatMap(x => (Array.isArray(x.scenarios) ? x.scenarios : []).map(sc => [sc.id, sc.name])));
  for (const x of [mine, theirs, base]) dropAuto(x);
  const merged = mergeObj(mine, theirs, base || {}, n, !!base);
  const state = {...st, ...merged, settings: {...st.settings, ...merged.settings}};
  for (const k of Object.keys(mine)) if (!(k in merged)) delete state[k];
  for (const sc of state.scenarios || []) if (sc.autoName && !sc.name) sc.name = names.get(sc.id) || ''; // el que se ve; cambia solo con las paradas
  // una ruta que el otro borró sin saber que aquí habías apuntado algo nuevo en ella se queda
  const ids = new Set([...theirs.expenses || [], ...theirs.days || []].map(x => x.id));
  const news = new Set([...mine.expenses || [], ...mine.days || []].filter(x => !ids.has(x.id)).map(x => x.journal));
  for (const sc of st.scenarios || []) {
    if (state.scenarios.some(x => x.id === sc.id || x.id === n.ids[sc.id])) continue;
    const J = mine.journals?.find(j => j.scenario === tripKey(sc) && news.has(j.id));
    if (J) { state.scenarios.push(structuredClone(sc)); n.removed--; }
  }
  // ningún apunte se queda sin su diario: el que uno borró por vacío vuelve si el otro ya había apuntado en él
  state.journals ||= [];
  const logged = new Set([...state.expenses || [], ...state.days || []].map(x => x.journal));
  for (const J of [mine, theirs, base].flatMap(x => x?.journals || [])) if (logged.has(J.id) && !state.journals.some(j => j.id === J.id)) state.journals.push(structuredClone(J));
  // un lugar que el otro borró pero que aquí se usa en una ruta o un ferri se queda: sin él, esos tramos no se calculan
  const places = new Set((state.customPlaces || []).map(p => p.id));
  const used = new Set([...(state.scenarios || []).flatMap(sc => [sc.origin, ...(sc.legs || []).flatMap(l => [l.a, l.b])]), ...(state.customFerries || []).flatMap(f => [f.from, f.to])]);
  for (const p of st.customPlaces || []) if (used.has(p.id) && !places.has(p.id)) { state.customPlaces.push(p); n.removed--; }
  // lo que apuntaba a un escenario o vehículo que ahora lleva el id del otro móvil
  const id = x => n.ids[x] ?? x;
  state.active = id(state.active); state.vehicleId = id(state.vehicleId);
  for (const k of ['journals', 'expenses', 'days']) if (Array.isArray(state[k])) state[k] = state[k].map(x => x.scenario ? {...x, scenario: id(x.scenario)} : x);
  // fotos y archivos: los de este móvil; los de otro no llegan (un envío manipulado podría nombrar fotos de aquí y
  // borrarlas al borrar el día o el documento)
  for (const [k, f] of LOCAL_FILES) {
    const mineF = new Map((st[k] || []).filter(x => x[f] && (x[f] === true || Object.keys(x[f]).length)).map(x => [id(x.id), x[f]])); // lista, objeto, id o «sí»
    if (Array.isArray(state[k])) state[k] = state[k].map(({[f]: _, ...x}) => mineF.has(x.id) ? {...x, [f]: mineF.get(x.id)} : x);
  }
  if (Array.isArray(state.scenarios)) state.scenarios = state.scenarios.map(x => x.vehicle ? {...x, vehicle: id(x.vehicle)} : x);
  joinJournals(state, n.ids);
  if (Array.isArray(state.layers)) state.layers = localLayers(st.layers, state.layers);
  delete n.ids;
  const me = syncInfo(st);
  state.sync = {...me, peers: {...me.peers, [pkg.from]: {name: pkg.name, lastIn: pkg.id, inDate: today()}}};
  return {state, n, first: !base};
}
