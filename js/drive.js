// Modo conducción de En ruta (D-15, Manu 2026-12-18): con el móvil en el soporte del salpicadero, solo lo que hace
// falta al volante (siguiente parada, autonomía, gasolinera, viento y avisos) en letra grande, a pantalla completa
// donde el navegador lo deja y con la pantalla siempre encendida (Wake Lock: Android y iPhone desde iOS 16.4).
// Al volver a la app desde otra (el navegador suelta el bloqueo al ocultarse) se pide otra vez. Sin red.
// Los datos que se ven y su orden los elige cada uno en Ajustes › Modo conducción (Manu 2026-12-18); el GPS
// (velocidad, rumbo y altitud) solo se escucha mientras el modo está en marcha y el dato «Velocidad» se ve.

import {VTYPES} from './vehicles.js';
import {isFresh} from './driveplan.js';
import {locate} from './util.js';

/** Todos los datos del modo conducción, en el orden en que se ofrecen los que no salen de serie. */
export const DRIVE_IDS = ['next', 'mark', 'track', 'trip', 'light', 'back', 'fuel', 'border', 'climb', 'curves', 'gauge', 'wind', 'speed', 'limits',
  'alerts', 'group', 'sos', 'compass', 'roadbook', 'sleep', 'water', 'time', 'share'];

/**
 * Grupo de un tipo de vehículo (su campo group en js/vehicles.js; el camión si no se conoce): los datos de serie cambian
 * con lo que se lleva (Manu 2026-12-20, «Navegar y roadbook según el vehículo»).
 */
export const driveGroup = type => VTYPES[type]?.group || 'truck';
const START = ['next', 'mark', 'track'], END = ['alerts', 'group', 'sos'];
/**
 * Datos de serie de cada grupo, en su orden. Camión: lo que puede pararlo (gálibos y pesos, pendientes, límites, última
 * gasolinera) y el parcial.
 * Autocaravana: dormir y agua. Coche: lo mínimo. 4x4: parcial y agua. Moto: pocos y grandes (depósito pequeño y luz).
 * Bici: subidas, agua y dormir; sin combustible ni límites. El viento según tu rumbo, donde más pesa (todos menos coche y 4x4).
 * Moto: además, las curvas por delante. A pie: la hora para volver con luz, el desnivel, el agua y el rumbo; el tiempo cuenta
 * más que los km.
 */
export const DRIVE_PRESETS = {
  truck: [...START, 'trip', 'gauge', 'climb', 'limits', 'fuel', 'border', 'wind', 'light', 'sleep', 'speed', ...END], // parcial: muchos son 4x4
  home: [...START, 'light', 'fuel', 'sleep', 'water', 'wind', 'gauge', 'climb', 'border', 'limits', ...END],
  car: [...START, 'light', 'fuel', 'limits', 'border', 'speed', ...END],
  awd: [...START, 'trip', 'light', 'fuel', 'water', 'border', 'limits', 'speed', ...END],
  moto: [...START, 'fuel', 'light', 'curves', 'wind', 'limits', ...END],
  bike: [...START, 'climb', 'wind', 'water', 'sleep', 'light', 'trip', ...END],
  foot: [...START, 'light', 'back', 'climb', 'water', 'compass', ...END]
};
/** Datos que no tienen sentido en un grupo: ni salen ni se ofrecen en Ajustes. Volver con luz: sin motor y en 4x4 (pista). */
const MOTOR = ['truck', 'home', 'car', 'moto'];
const NA = Object.fromEntries([...MOTOR, 'awd', 'bike', 'foot'].map(g => [g, [
  ...g === 'moto' ? [] : ['curves'], ...MOTOR.includes(g) ? ['back'] : [],
  ...g === 'bike' || g === 'foot' ? ['fuel', 'limits', 'gauge'] : [], ...g === 'foot' ? ['speed'] : []]]));

/** Lo del roadbook, que en pista sube solo (ver offroadOrder). */
export const OFFROAD = ['track', 'roadbook', 'trip', 'compass'];
/**
 * En un 4x4 por pista, arena o barro, o siguiendo una pista GPX (como DMD2, donde en pista manda el roadbook): la
 * pista, el roadbook, el parcial y la brújula suben detrás de la siguiente parada, aunque no estuvieran elegidos.
 * Al volver al asfalto, todo vuelve a su sitio (lo elegido no cambia).
 */
export function offroadOrder(ids) {
  const rest = ids.filter(id => !OFFROAD.includes(id)), head = rest[0] === 'next' ? 1 : 0;
  return [...rest.slice(0, head), ...OFFROAD, ...rest.slice(head)];
}
/**
 * Lo guardado para un grupo: S.settings.drive es {grupo: [{id, on}]}. Lo de antes (una sola lista para todos, hasta
 * la v2.254) vale para el vehículo de ahora: es el que tenía quien lo eligió. A pie iba con la bici hasta la v2.283: sin
 * lista propia, usa la de la bici.
 */
const savedFor = (saved, group) => Array.isArray(saved) ? saved : byGroup(saved)[group] ?? (group === 'foot' ? byGroup(saved).bike : undefined);
/** Lo guardado por grupo ({} si no lo es: nada o la lista de antes). */
const byGroup = s => s && typeof s === 'object' && !Array.isArray(s) ? s : {};

/**
 * Lista ({id, on} en orden) de un grupo a partir de lo guardado: quita lo que no existe, se repite o no aplica al
 * grupo; detrás, los de serie del grupo que falten (encendidos: así una versión nueva no los esconde) y luego el resto.
 */
export function driveItems(saved, group = 'truck') {
  const na = new Set(NA[group]), preset = DRIVE_PRESETS[group] || DRIVE_PRESETS.truck, out = [], seen = new Set();
  const add = (id, on) => { if (DRIVE_IDS.includes(id) && !na.has(id) && !seen.has(id)) { seen.add(id); out.push({id, on}); } };
  const mine = savedFor(saved, group);
  for (const x of Array.isArray(mine) ? mine : []) if (x) add(x.id, x.on !== false);
  for (const id of preset) add(id, true);
  for (const id of DRIVE_IDS) add(id, false);
  return out;
}
/** Guarda la lista de un grupo sin tocar la de los demás (lo de antes, una sola lista, pasa a ser la de este grupo). */
export const saveItems = (saved, group, list) => ({...byGroup(saved), [group]: list});
/** Vuelve a los de serie de un grupo (los demás no cambian); null si ya no queda nada guardado. */
export function resetItems(saved, group) {
  const {[group]: _, ...rest} = byGroup(saved);
  return Object.keys(rest).length ? rest : null;
}
/** Sube (d = -1) o baja (d = 1) un dato en la lista; devuelve la lista nueva (la de entrada no cambia). */
export function moveItem(list, id, d) {
  const a = list.map(x => ({...x})), i = a.findIndex(x => x.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= a.length) return a;
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

/** Última lectura del GPS: {lat, lon, speed (km/h o null), heading (grados o null), alt (m o null), acc, at}. */
export let fix = null;
/** Si hay una lectura del GPS reciente (de los últimos FIX_MIN minutos). */
export const fresh = () => isFresh(fix);
/** Dónde estás: la última lectura de Navegar si es reciente; si no, se pide una (avisa si no hay). */
export const whereAmI = async () => fresh() ? fix : locate();
let watch = null, tick = null, onFix = () => {};
/** Cada cuánto se repinta lo del GPS aunque no lleguen lecturas (para que una velocidad vieja pase a «—»). */
export const GPS_TICK_MS = 15000;
/**
 * Empieza a escuchar el GPS (si no lo hacía ya); cada lectura llama a cb y, cada GPS_TICK_MS, también every
 * (aunque no haya lecturas nuevas). Sin permiso o sin GPS, no hace nada.
 */
export function startGps(cb, every = null) {
  onFix = cb;
  if (watch != null || !on || !navigator.geolocation?.watchPosition) return;
  if (every) tick = setInterval(every, GPS_TICK_MS);
  watch = navigator.geolocation.watchPosition(p => {
    const c = p.coords;
    fix = {lat: c.latitude, lon: c.longitude, speed: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : null,
      heading: c.heading != null && !isNaN(c.heading) ? c.heading : null, alt: c.altitude ?? null, acc: c.accuracy, at: p.timestamp};
    onFix(fix);
  }, () => {}, {enableHighAccuracy: true, maximumAge: 2000, timeout: 30000});
}
/** Deja de escuchar el GPS. */
export function stopGps() {
  if (watch != null) navigator.geolocation.clearWatch(watch);
  clearInterval(tick);
  watch = null; tick = null; fix = null; onFix = () => {}; // al volver, nada de la lectura de la vez anterior
}

let on = false, lock = null, asking = null;
/** ¿Está en marcha el modo conducción? */
export const driving = () => on;
/** ¿Mantiene la pantalla encendida? false si el navegador no lo admite o lo ha negado (p. ej. con poca batería). */
export const awake = () => !!lock && !lock.released;

async function keepAwake() {
  if (!on || awake() || asking) return asking;
  asking = (async () => {
    let l = null;
    try { l = await navigator.wakeLock?.request('screen') ?? null; } catch { /* sin permiso o batería baja */ }
    if (on) lock = l; else await l?.release().catch(() => {}); // se salió mientras se pedía: se suelta en seguida
    asking = null;
  })();
  await asking;
  onChange();
}
const again = () => { if (document.visibilityState === 'visible') keepAwake(); };
let onChange = () => {};

/** Al salir de pantalla completa con el gesto atrás o Esc (el navegador se queda la tecla), se sale también del modo. */
const fsOut = () => { if (!document.fullscreenElement && on && document.visibilityState === 'visible') { stopDrive(); onChange(); } }; // al irse a otra app también sale de pantalla completa: eso no cuenta

/** Entra en el modo: pantalla completa si se puede (no en iPhone) y pantalla encendida. changed(): repintar el estado. */
export async function startDrive(changed = () => {}) {
  if (on) return;
  on = true; onChange = changed;
  document.documentElement.classList.add('drive-on');
  document.addEventListener('visibilitychange', again);
  try {
    await document.documentElement.requestFullscreen?.({navigationUI: 'hide'});
    if (on && document.fullscreenElement) document.addEventListener('fullscreenchange', fsOut);
  } catch { /* el navegador no deja: se queda en la ventana */ }
  await keepAwake();
}

/** Lo que se hace al salir del modo, por donde se salga (✕, Esc, otra pantalla o el gesto atrás): p. ej. callar la voz. */
const onStop = new Set();
/** Registra algo que hacer al salir del modo conducción. */
export const onDriveStop = fn => onStop.add(fn);

/** Sale del modo al momento (sin esperar al navegador): suelta la pantalla y la pantalla completa. */
export function stopDrive() {
  if (!on) return;
  on = false;
  onStop.forEach(fn => fn());
  document.documentElement.classList.remove('drive-on');
  document.removeEventListener('visibilitychange', again);
  document.removeEventListener('fullscreenchange', fsOut);
  lock?.release().catch(() => {}); lock = null;
  stopGps();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
