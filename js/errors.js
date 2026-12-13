// Errores visibles: lo que falla se avisa en pantalla y queda en un registro local (Ajustes › Datos en el móvil)
// para poder diagnosticarlo en ruta sin consola. El registro va en localStorage: no depende de IndexedDB,
// que puede ser justo lo que falla.
import {toast} from './util.js';

const KEY = 'xo.errores', MAX = 30;

/** Últimos errores, del más antiguo al más reciente: [{t, where, msg}]. */
export function errorLog() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
export function clearErrors() { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } }

/** Apunta el error y, salvo show = false, lo avisa con el texto dado o uno genérico. */
export function logError(err, where = '', show = true) {
  const msg = err?.message || String(err ?? 'error desconocido');
  console.error(where, err);
  const list = errorLog();
  list.push({t: new Date().toISOString(), where, msg: err?.name && err.name !== 'Error' ? `${err.name}: ${msg}` : msg});
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* sin almacenamiento */ }
  if (show) toast(typeof show === 'string' ? show : `⚠ Algo ha fallado (${msg}). Queda apuntado en Ajustes › Datos en el móvil.`, {kind: 'fallo', about: where, label: 'Avisar'});
}

/** Aviso al fallar el guardado: lo más grave, porque el usuario cree que sus datos están a salvo. */
export function saveFailed(err) {
  const full = err?.name === 'QuotaExceededError';
  logError(err, 'guardar', full
    ? '⚠ No se ha guardado: el móvil no tiene espacio. Libera espacio o quita mapas descargados y descarga una copia en Ajustes.'
    : '⚠ No se ha guardado el último cambio. Descarga una copia de seguridad en Ajustes por si acaso.');
}

/** Errores sueltos de la página: los de código se avisan; las promesas rechazadas sin manejar solo se apuntan. */
export function catchGlobal() {
  addEventListener('error', e => logError(e.error || e.message, 'página'));
  addEventListener('unhandledrejection', e => logError(e.reason, 'promesa', false));
}
