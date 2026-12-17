// Perfiles: varios juegos de datos completos (viajes, gastos, vehículos, ajustes) en el mismo móvil.
// El perfil activo vive donde siempre ('state', 'state:antes'), así que no hay que migrar nada; los demás
// se guardan aparte con su id ('state@p2'…). Cambiar de perfil = guardar el activo aparte y traer el otro.
// Lo que describe el móvil y no el viaje (clave ORS, mapas descargados, tipos de cambio guardados) pasa de un
// perfil a otro: así un perfil nuevo funciona sin conexión desde el primer momento.
import * as store from './store.js';
import {uid, today} from './util.js';
import {t} from './i18n.js';
import {photoItems, delPhoto} from './photos.js';
import {SENT} from './sync.js';

const REG = 'profiles';
/** Lo que había antes de restaurar la última copia («Deshacer»); es de cada perfil. */
export const PREV = 'state:antes';
/** Claves de un perfil (estado, «Deshacer», envíos de sincronización): la activa sin sufijo; la de un perfil guardado, con «@id». */
const KEYS = ['state', PREV, SENT];
const stash = (k, id) => `${k}@${id}`;

/** Ajustes y datos en línea que son del móvil, no del viaje (también las pantallas ocultas del menú). */
const DEVICE_SETTINGS = ['orsKey', 'mapsUrl', 'reliefUrl', 'offlineZones', 'hiddenTabs'];
const DEVICE_LIVE = ['fx', 'fxHistory', 'osrm', 'net', 'lastUpdate'];

/**
 * Pasa al estado `to` lo que es del móvil y está en `from` (el estado que se deja). Devuelve `to`.
 * Los mapas sin conexión de `from` mandan siempre (son los que hay de verdad en este móvil); la clave ORS,
 * la dirección de mapas y los datos en línea, si `from` los tiene.
 */
export function keepDevice(from, to) {
  if (!from || !to) return to;
  to.settings ||= {}; to.live ||= {};
  for (const k of DEVICE_SETTINGS) if (k === 'offlineZones' || from.settings?.[k]) to.settings[k] = from.settings?.[k] ?? to.settings[k];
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

/** Guarda aparte las claves del perfil activo (`current` = su estado en memoria, el más reciente). */
async function stashActive(current) {
  for (const k of KEYS) {
    const v = k === 'state' ? current : await store.get(k);
    if (v != null) await store.set(stash(k, R.active), v);
  }
}
/** Trae el perfil guardado `id` a las claves activas y lo marca como activo. Devuelve su estado (null si es nuevo). */
async function bring(id) {
  let next = null;
  for (const k of KEYS) {
    const v = await store.get(stash(k, id));
    if (k === 'state') next = v;
    if (v != null) { await store.set(k, v); await store.del(stash(k, id)); } else await store.del(k);
  }
  R.active = id;
  await saveList();
  return next;
}
const swap = async (id, current) => { await stashActive(current); return bring(id); };

/** Cambia al perfil `id`. Devuelve el estado que hay que usar (sin normalizar), con lo del móvil puesto. */
export async function switchTo(id, current) {
  profiles();
  if (id === R.active || !R.list.some(p => p.id === id)) return current;
  return keepDevice(current, await swap(id, current) || {});
}

/** «Empezar de cero»: crea un perfil vacío y cambia a él. El anterior queda guardado tal cual. */
export async function create(name, current) {
  const p = {id: 'p' + uid(), name: name || t('prof.newName', {date: today()}), created: today()};
  profiles().list.push(p);
  return keepDevice(current, await swap(p.id, current) || {});
}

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
  const rest = profiles().list.filter(p => p.id !== R.active);
  const others = await Promise.all(rest.map(p => store.get(stash('state', p.id))));
  const shared = new Set(others.flatMap(s => s ? photoItems(s).map(x => x.id) : []));
  for (const x of photoItems(current)) if (!shared.has(x.id)) await delPhoto(x.id);
  for (const k of KEYS) await store.del(k);
  if (rest.length) { R.list = rest; return keepDevice(current, await bring(rest[0].id) || {}); }
  R = firstOnly();
  await saveList();
  return keepDevice(current, {});
}

/** Apuntes y días de un estado, para el aviso de borrar. */
export const records = st => (st.expenses?.length || 0) + (st.days?.length || 0);
