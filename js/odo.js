// Cuentakilómetros parcial, cronómetro y brújula del modo conducción (fase 4 de Navegar, Manu 2026-12-20, idea de
// DMD2): el parcial suma lo que recorres según el GPS y se corrige a mano con − y + (como en un roadbook).
// Funciones puras: se prueban con node --test.
import {haversine, bearing} from './util.js';

/** Lecturas con más error que esto (m) no suman: un salto del GPS no son kilómetros. */
export const ODO_ACC_M = 50;
/** Más rápido que esto (km/h) entre dos lecturas es un salto del GPS, no un trayecto. */
export const ODO_JUMP_KMH = 250;
/** Sin lecturas más de estos minutos (pantalla apagada, app cerrada): se vuelve a partir de la nueva sin sumar el hueco. */
export const ODO_GAP_MIN = 5;
/** Lo que corrigen − y + (km). */
export const ODO_STEP_KM = 0.1;

/** Parcial de serie: 0 km, sin lectura de partida y el crono parado a cero. */
export const odoNew = () => ({km: 0, last: null, ms: 0, run: null});

/**
 * Suma una lectura del GPS f ({lat, lon, acc, at}) al parcial o. Devuelve el parcial nuevo (o no cambia).
 * Parado, el GPS «se mueve» unos metros al azar: solo suma cuando te has alejado de la última lectura que contó más
 * que su error (y al menos 10 m); así parado no sube y andando no se pierde nada (lo de en medio se suma de golpe).
 */
export function odoStep(o, f) {
  if (!f || !(f.acc <= ODO_ACC_M) || !isFinite(f.lat) || !isFinite(f.lon)) return o;
  // last: el último punto que contó, con la hora de la última lectura (para ver huecos y la velocidad)
  const p = {lat: f.lat, lon: f.lon, at: f.at};
  if (!o.last) return {...o, last: p};
  const d = haversine(o.last, p), h = (p.at - o.last.at) / 36e5, min = Math.max(10, f.acc) / 1000;
  if (!(h >= 0) || h * 60 > ODO_GAP_MIN) return {...o, last: p}; // hueco: lo de en medio no se sabe por dónde fue
  if (d < min) return {...o, last: {...o.last, at: p.at}}; // sigue aquí: solo la hora
  if (jump(d, min, h)) return {...o, last: p}; // salto: se vuelve a partir de aquí sin sumarlo
  return {...o, km: o.km + d, last: p};
}

/**
 * ¿Es un salto del GPS? La velocidad desde la lectura anterior, sin contar lo que pudo moverse sin llegar al mínimo
 * (min, km): así en autopista con lecturas cada segundo no lo parece, y un rebote de 3 km tras un rato parado, sí.
 */
export const jump = (d, min, h) => (d - min) / Math.max(h, 1 / 3600) > ODO_JUMP_KMH;

/** Corrige el parcial d pasos (− o +), sin bajar de 0. */
export const odoAdjust = (o, d) => ({...o, km: Math.max(0, Math.round((o.km + d * ODO_STEP_KM) * 1000) / 1000)});
/** Parcial a cero (el crono sigue como estaba). */
export const odoReset = o => ({...o, km: 0});

/** Tiempo del crono (ms) ahora. */
export const chronoMs = (o, now = Date.now()) => o.ms + (o.run != null ? Math.max(0, now - o.run) : 0);
/** Pone en marcha o para el crono. */
export const chronoToggle = (o, now = Date.now()) => o.run != null ? {...o, ms: chronoMs(o, now), run: null} : {...o, run: now};
/** Crono a cero (si iba, sigue contando desde ahora). */
export const chronoReset = (o, now = Date.now()) => ({...o, ms: 0, run: o.run != null ? now : null});
/** «1:05:09» o «5:09». */
export function clock(ms) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
}

/**
 * Brújula hacia un punto: rumbo desde donde estás y, si te mueves, cuánto girar respecto a tu rumbo
 * (−180 a 180, negativo a la izquierda). Sin punto, null.
 */
export function toward(at, to, hdg = null) {
  if (!at || !to) return null;
  const b = bearing(at, to), km = haversine(at, to);
  return {deg: b, km, turn: hdg == null ? null : ((b - hdg + 540) % 360) - 180};
}
