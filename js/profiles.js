// Perfiles: varios juegos de datos completos (viajes, gastos, vehículos, ajustes) en el mismo móvil.
// El perfil activo vive donde siempre ('state', 'state:antes'), así que no hay que migrar nada; los demás
// se guardan aparte con su id ('state@p2'…). Cambiar de perfil = guardar el activo aparte y traer el otro.
// Lo que describe el móvil y no el viaje (clave ORS, mapas descargados, tipos de cambio guardados) pasa de un
// perfil a otro: así un perfil nuevo funciona sin conexión desde el primer momento.
import * as store from './store.js';
import {uid, today} from './util.js';
import {t} from './i18n.js';
import {photoItems, delPhoto, photoKey, DAY_PREFIX} from './photos.js';
import {SENT} from './sync.js';
import {MARK_PREFIX} from './rec.js';

const REG = 'profiles';
/** Lo que había antes de restaurar la última copia («Deshacer»); es de cada perfil. */
export const PREV = 'state:antes';
/** Claves de un perfil (estado, «Deshacer», envíos de sincronización): la activa sin sufijo; la de un perfil guardado, con «@id». */
const KEYS = ['state', PREV, SENT];
const stash = (k, id) => `${k}@${id}`;

/** Ajustes y datos en línea que son del móvil, no del viaje (también las pantallas ocultas del menú). */
const DEVICE_SETTINGS = ['orsKey', 'mapsUrl', 'reliefUrl', 'offlineZones', 'hiddenTabs', 'autoUpdate', 'autoTrace', 'privacyNoted']; // los interruptores de privacidad (y su aviso), de este móvil
const DEVICE_LIVE = ['fx', 'fxHistory', 'osrm', 'net', 'lastUpdate'];

/**
 * Pasa al estado `to` lo que es del móvil y está en `from` (el estado que se deja). Devuelve `to`.
 * Los mapas sin conexión de `from` mandan siempre (son los que hay de verdad en este móvil); la clave ORS,
 * la dirección de mapas y los datos en línea, si `from` los tiene.
 */
export function keepDevice(from, to) {
  if (!from || !to) return to;
  to.settings ||= {}; to.live ||= {};
  for (const k of DEVICE_SETTINGS) { const v = from.settings?.[k]; if (v != null && v !== '') to.settings[k] = v; }
  for (const k of DEVICE_LIVE) if (from.live?.[k] != null) to.live[k] = from.live[k];
  return to;
}

/** Sin lista guardada hay un solo perfil, el de siempre, sin nombre propio (sale «Mi perfil» en tu idioma). */
const firstOnly = () => ({active: 'p1', list: [{id: 'p1', name: '', created: today()}]});
let R = null;
/** Lee la lista de perfiles al abrir la app. */
export async function loadProfiles() { const r = await store.get(REG); R = r?.list?.length ? r : firstOnly(); return R; }
/** Lista de perfiles y el activo ({active, list: [{id, name, created}]}). */
export const profiles = () => (R ??= firstOnly());
/** Perfil en uso (o el primero, si el activo ya no existe). */
export const activeProfile = () => profiles().list.find(p => p.id === R.active) || R.list[0];
/** Nombre que se enseña de un perfil (el primero, sin nombre, tiene uno de serie). */
export const profName = p => p.name || t('prof.first');
const saveList = () => store.set(REG, R);

/**
 * Pasa al perfil `id` en UNA sola transacción: guarda aparte las claves del activo (`current` = su estado en
 * memoria, el más reciente; con keep = false se descartan, al borrarlo), trae las de `id` a las claves activas y
 * guarda la lista con `list` y el nuevo activo. Si la app se cierra o falla a mitad, no se guarda nada y el perfil
 * activo sigue entero (antes eran escrituras sueltas y se podía perder un perfil). Devuelve el estado de `id`
 * (null si es nuevo).
 */
async function move(id, current, {keep = true, list = R.list} = {}) {
  const ops = [];
  let next = null;
  for (const k of KEYS) {
    if (keep) {
      const mine = k === 'state' ? current : await store.get(k);
      if (mine != null) ops.push([stash(k, R.active), mine]);
    }
    const v = await store.get(stash(k, id));
    if (k === 'state') next = v;
    ops.push([k, v ?? undefined]); // sin valor guardado: la clave activa queda vacía
    if (v != null) ops.push([stash(k, id), undefined]);
  }
  const reg = {...R, list, active: id};
  await store.batch([...ops, [REG, reg]]);
  R = reg; // solo cuando ya está guardado
  return next;
}

/** Cambia al perfil `id`. Devuelve el estado que hay que usar (sin normalizar), con lo del móvil puesto. */
export async function switchTo(id, current) {
  profiles();
  if (id === R.active || !R.list.some(p => p.id === id)) return current;
  return keepDevice(current, await move(id, current) || {});
}

/** «Empezar de cero»: crea un perfil vacío y cambia a él. El anterior queda guardado tal cual. */
export async function create(name, current) {
  const p = {id: 'p' + uid(), name: name || t('prof.newName', {date: today()}), created: today()};
  return keepDevice(current, await move(p.id, current, {list: [...profiles().list, p]}) || {});
}

/** Perfil del viaje de ejemplo (js/ejemplo.js), si ya está creado. */
export const exampleProfile = () => profiles().list.find(p => p.example);
/** ¿Estás en el perfil de ejemplo? */
export const inExample = () => !!activeProfile().example;

/**
 * Perfil nuevo para el viaje de ejemplo, marcado como tal y recordando de qué perfil vienes (para volver con un toque).
 * Devuelve su estado vacío (con lo del móvil): quien llama lo rellena (fillExample) y lo guarda.
 */
export async function createExample(name, current) {
  const from = profiles().active, st = await create(name, current);
  await markExample({from});
  return st;
}
/** Marca el perfil activo como el de ejemplo con más datos ({from, day}: de dónde vienes y el día en que se rellenó) y lo guarda. */
export async function markExample(o) {
  Object.assign(activeProfile(), {example: true}, o);
  await saveList();
}
/** Perfil al que volver desde el ejemplo: del que viniste o, si ya no está, el primero que no es de ejemplo. */
export const returnProfile = () => { const L = profiles().list, P = activeProfile(); return L.find(p => p.id === P.from && !p.example) || L.find(p => !p.example); };

/** Cambia el nombre del perfil activo (un nombre vacío no cambia nada). */
export async function rename(name) {
  if (!name) return;
  activeProfile().name = name;
  await saveList();
}

/**
 * Borra el perfil activo con sus fotos. Si hay otros, pasa al primero y devuelve su estado;
 * si era el único, la app queda como recién instalada (devuelve un estado vacío con lo del móvil).
 * Las fotos que también use otro perfil (por ejemplo, la misma copia restaurada en dos) no se borran.
 */
export async function removeActive(current) {
  const rest = profiles().list.filter(p => p.id !== R.active), shared = await othersPhotos(rest);
  let next = {};
  if (rest.length) next = await move(rest[0].id, current, {keep: false, list: rest}) || {};
  else { const reg = firstOnly(); await store.batch([...KEYS.map(k => [k, undefined]), [REG, reg]]); R = reg; }
  // las fotos, cuando el borrado del perfil ya está guardado: si fallara antes, no se pierden
  for (const x of photoItems(current)) if (!shared.has(x.id)) await delPhoto(x.id);
  return keepDevice(current, next);
}

/** Ids de las fotos que usan los otros perfiles de este móvil (rest: los perfiles que no son el activo). */
async function othersPhotos(rest = profiles().list.filter(p => p.id !== R.active)) {
  const others = await Promise.all(rest.map(p => store.get(stash('state', p.id))));
  return new Set(others.flatMap(s => s ? photoItems(s).map(x => x.id) : []));
}
/** Borra unas fotos (las de un día o un diario que se borra) salvo las que use otro perfil. Lo que falle se queda:
 *  solo ocupa sitio. */
export async function dropPhotos(ids) {
  if (!ids.length) return;
  const shared = profiles().list.length > 1 ? await othersPhotos().catch(() => null) : new Set();
  if (shared) for (const id of ids) if (!shared.has(id)) await delPhoto(id).catch(() => {});
}

/**
 * Borra las fotos de días que ya no nombra nadie: ni este perfil, ni los demás, ni su «Deshacer» (lo de antes de
 * restaurar o sincronizar). Quedan así cuando el día se borró en otro móvil y llegó al sincronizar, o si un borrado
 * falló. Solo las fotos de días (DAY_PREFIX): las de tickets y papeles se guardan antes de su apunte. Al abrir la app.
 */
export async function prunePhotos(current) {
  const stored = (await Promise.all([DAY_PREFIX, MARK_PREFIX].map(p => store.keys(photoKey(p))))).flat(); // fotos de días y de puntos marcados
  if (!stored.length) return 0;
  const others = profiles().list.filter(p => p.id !== R.active);
  const states = [current, (await store.get(PREV))?.state, ...await Promise.all(others.flatMap(p => [store.get(stash('state', p.id)), store.get(stash(PREV, p.id)).then(x => x?.state)]))];
  const used = new Set(states.flatMap(s => s ? photoItems(s).map(x => photoKey(x.id)) : []));
  const gone = stored.filter(k => !used.has(k));
  if (gone.length) await store.batch(gone.map(k => [k, undefined]));
  return gone.length;
}

/** Los demás perfiles de este móvil, guardados aparte: [{name, state}] (estado tal cual, sin normalizar), para «Llevarme todo». */
export async function otherStates() {
  const rest = profiles().list.filter(p => p.id !== R.active);
  const states = await Promise.all(rest.map(p => store.get(stash('state', p.id))));
  return rest.map((p, i) => ({name: profName(p), state: states[i]})).filter(x => x.state);
}

/** Apuntes y días de un estado, para el aviso de borrar. */
export const records = st => (st.expenses?.length || 0) + (st.days?.length || 0);
