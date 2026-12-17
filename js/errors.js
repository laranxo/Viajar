// Errores visibles: lo que falla se avisa en pantalla y queda en un registro local (Ajustes › Datos en el móvil)
// para poder diagnosticarlo en ruta sin consola. El registro va en localStorage: no depende de IndexedDB,
// que puede ser justo lo que falla.
import {toast} from './util.js';
import {t} from './i18n.js';

const KEY = 'xo.errores', MAX = 30;

/** Últimos errores, del más antiguo al más reciente: [{t, where, msg}]. */
export function errorLog() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
/** Vacía el registro de errores de este móvil. */
export function clearErrors() { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } }

/** Apunta el error y, salvo show = false, lo avisa con el texto dado o uno genérico. */
export function logError(err, where = '', show = true) {
  const msg = err?.message || String(err ?? t('err.unknown'));
  console.error(where, err);
  const list = errorLog();
  list.push({t: new Date().toISOString(), where, msg: err?.name && err.name !== 'Error' ? `${err.name}: ${msg}` : msg}); // i18n: no
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch { /* sin almacenamiento */ }
  if (show) toast(typeof show === 'string' ? show : t('err.failed', {msg}), {kind: 'fallo', about: where, label: t('err.report')});
}

/** Aviso al fallar el guardado: lo más grave, porque el usuario cree que sus datos están a salvo. */
export function saveFailed(err) {
  logError(err, 'guardar', err?.name === 'QuotaExceededError' ? t('err.saveFull') : t('err.save')); // i18n: no
}

/** Errores sueltos de la página: los de código se avisan; las promesas rechazadas sin manejar solo se apuntan. */
export function catchGlobal() {
  addEventListener('error', e => logError(e.error || e.message, 'página')); // i18n: no (dónde, para el registro)
  addEventListener('unhandledrejection', e => logError(e.reason, 'promesa', false));
}
