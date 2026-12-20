// Modo conducción de En ruta (D-15, Manu 2026-12-18): con el móvil en el soporte del salpicadero, solo lo que hace
// falta al volante (siguiente parada, autonomía, gasolinera, viento y avisos) en letra grande, a pantalla completa
// donde el navegador lo deja y con la pantalla siempre encendida (Wake Lock: Android y iPhone desde iOS 16.4).
// Al volver a la app desde otra (el navegador suelta el bloqueo al ocultarse) se pide otra vez. Sin red.
// Los datos que se ven y su orden los elige cada uno en Ajustes › Modo conducción (Manu 2026-12-18); el GPS
// (velocidad, rumbo y altitud) solo se escucha mientras el modo está en marcha y el dato «Velocidad» se ve.

/**
 * Datos del modo conducción, en su orden de serie: id → si se ve de serie. Los recomendados (llegar con luz, litros,
 * frontera, puerto, velocidad, límites y emergencias) más la siguiente parada y los avisos de la ruta, que ya estaban.
 */
export const DRIVE_ITEMS = {next: true, mark: true, track: true, trip: true, light: true, fuel: true, border: true, climb: true, speed: true, limits: true, alerts: true, group: true, sos: true,
  compass: false, roadbook: false, sleep: false, water: false, time: false, share: false};

/**
 * Lista elegida ({id, on} en orden) a partir de lo guardado en S.settings.drive: quita lo que no existe o se repite
 * y añade al final, con su valor de serie, los datos nuevos que aún no estaban (así una versión nueva no los esconde).
 */
export function driveItems(saved) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(saved) ? saved : []) {
    if (x && Object.hasOwn(DRIVE_ITEMS, x.id) && !seen.has(x.id)) { seen.add(x.id); out.push({id: x.id, on: x.on !== false}); }
  }
  for (const [id, on] of Object.entries(DRIVE_ITEMS)) if (!seen.has(id)) out.push({id, on});
  return out;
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
/** Una lectura del GPS vale para «dónde estás» durante estos minutos. */
export const FIX_MIN = 2;
/** Si hay una lectura del GPS reciente (de los últimos FIX_MIN minutos). */
export const fresh = () => !!fix && Date.now() - fix.at < FIX_MIN * 6e4;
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
