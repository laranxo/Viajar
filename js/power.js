// Potencia del móvil (Navegar, Manu 2026-12-20): el mapa se adapta al aparato en tres niveles, Ligero, Normal y Completo.
// De serie es automático (núcleos, memoria, ahorro de datos, batería y lo que tarda en pintar el mapa); en Ajustes se
// puede forzar. Lo elegido y lo medido son de este móvil: S.settings.power y S.settings.powerSlow no se sincronizan.
// Ojo: Safari dice siempre 4 u 8 núcleos (WebKit, bug 233381) y no dice la memoria; por eso en iPhone manda el pintado.
import {S} from './model.js';

/** Niveles que se pueden forzar en Ajustes (sin ninguno, automático). */
export const POWER_LEVELS = ['lite', 'normal', 'full']; // i18n: no (ids)
/**
 * Qué cambia en cada nivel: animaciones, relieve sombreado, sitios a la vez (los ★ siempre), cada cuánto se mueve el
 * mapa con el GPS y cuánto se simplifican las líneas al pintarlas (smoothFactor de Leaflet).
 */
export const POWER = {
  lite: {anim: false, relief: false, sites: 150, gapMs: 3000, smooth: 3},
  normal: {anim: true, relief: true, sites: Infinity, gapMs: 0, smooth: 1},
  full: {anim: true, relief: true, sites: Infinity, gapMs: 0, smooth: 0.5}
};
/** Batería que se considera baja (fuera del cargador). */
export const LOW_BATTERY = 0.2;
/** Mediana del tiempo entre fotogramas a partir de la cual el mapa va a tirones (20 fotogramas por segundo). */
export const SLOW_FRAME_MS = 50;

/**
 * Nivel automático con lo que dice el aparato: {cores, mem (GB), saveData, battery: {level 0-1, charging}, slow, reduced}.
 * Ligero con 2 núcleos o menos, 2 GB o menos, ahorro de datos, batería baja fuera del cargador o si ya fue a tirones;
 * Completo solo con 8 núcleos, 8 GB y enchufado (tablet u ordenador); si no, Normal. Lo que no se sabe no cuenta.
 */
export function autoLevel({cores = null, mem = null, saveData = false, battery = null, slow = false} = {}) {
  if (slow || saveData || (mem != null && mem <= 2) || (cores != null && cores <= 2) || (battery && !battery.charging && battery.level < LOW_BATTERY)) return 'lite';
  if (cores >= 8 && mem >= 8 && battery?.charging) return 'full';
  return 'normal';
}

/** Mediana de una lista de números (null si está vacía). */
export function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** ¿Va a tirones? Con 10 fotogramas como poco, si la mediana entre uno y otro pasa de SLOW_FRAME_MS. */
export const slowFrames = ms => ms.length >= 10 && median(ms) > SLOW_FRAME_MS;

/** Los sitios que se pintan: todos los ★ y, del resto, los primeros max (en el orden de la ruta). */
export function fewer(list, keep, max) {
  if (list.length <= max) return list;
  const fav = list.filter(keep), rest = list.filter(x => !keep(x));
  return [...fav, ...rest.slice(0, Math.max(0, max - fav.length))];
}

let battery = null;
/** Escucha la batería donde el navegador la da (Chrome en Android y ordenador; Safari y Firefox no). */
async function watchBattery() {
  try {
    const b = await globalThis.navigator?.getBattery?.(); if (!b) return;
    const read = () => { battery = {level: b.level, charging: b.charging}; };
    read(); b.addEventListener('levelchange', read); b.addEventListener('chargingchange', read); // i18n: no (eventos)
  } catch { /* sin permiso o sin batería: no cuenta */ }
}
watchBattery();
/** Batería baja fuera del cargador (para proponer «Sin mapa» en Navegar). */
export const lowBattery = () => !!battery && !battery.charging && battery.level < LOW_BATTERY;

/** Lo que dice este aparato (para autoLevel). */
export const deviceInfo = (st = S.settings) => {
  const n = globalThis.navigator || {};
  return {cores: n.hardwareConcurrency ?? null, mem: n.deviceMemory ?? null, saveData: !!n.connection?.saveData, battery, slow: !!st.powerSlow};
};
/** Nivel en uso: el forzado en Ajustes o el automático. */
export const powerLevel = (st = S.settings) => POWER_LEVELS.includes(st.power) ? st.power : autoLevel(deviceInfo(st));
/** Opciones del nivel en uso; sin animaciones también si el sistema pide menos movimiento. */
export function powerOpts(st = S.settings) {
  const o = POWER[powerLevel(st)];
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? {...o, anim: false} : o; // i18n: no (consulta CSS)
}

/**
 * Mide durante ms milisegundos lo que tarda en pintar (solo en automático, sin medir ya, con la página a la vista) y
 * llama a slow() si va a tirones y sigue en automático. Devuelve con qué cancelarlo (al quitar el mapa o salir).
 */
export function measurePaint(slow, ms = 2000, st = S.settings) {
  const auto = () => !POWER_LEVELS.includes(st.power) && !st.powerSlow;
  if (!auto() || globalThis.xoPaintCheck === false || document.hidden || !globalThis.requestAnimationFrame) return () => {};
  const gaps = [], end = performance.now() + ms;
  let last = null, off = false;
  const step = now => {
    if (off || document.hidden) return; // cancelado, o en otra app (no pinta): no cuenta
    if (last != null) gaps.push(now - last);
    last = now;
    if (now < end) requestAnimationFrame(step); else if (slowFrames(gaps) && auto()) slow();
  };
  requestAnimationFrame(step);
  return () => { off = true; };
}
