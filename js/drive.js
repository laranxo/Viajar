// Modo conducción de En ruta (D-15, Manu 2026-12-18): con el móvil en el soporte del salpicadero, solo lo que hace
// falta al volante (siguiente parada, autonomía, gasolinera, viento y avisos) en letra grande, a pantalla completa
// donde el navegador lo deja y con la pantalla siempre encendida (Wake Lock: Android y iPhone desde iOS 16.4).
// Al volver a la app desde otra (el navegador suelta el bloqueo al ocultarse) se pide otra vez. Sin red.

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

/** Sale del modo al momento (sin esperar al navegador): suelta la pantalla y la pantalla completa. */
export function stopDrive() {
  if (!on) return;
  on = false;
  document.documentElement.classList.remove('drive-on');
  document.removeEventListener('visibilitychange', again);
  document.removeEventListener('fullscreenchange', fsOut);
  lock?.release().catch(() => {}); lock = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
