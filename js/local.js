// Ajustes de este móvil en localStorage (tema, idioma, borrador, registro de errores, código de apoyo…): lo que no va
// en la copia de seguridad ni en el estado de IndexedDB (eso es js/store.js). Sin almacenamiento (navegación privada
// estricta, cuota llena) no falla: leer da el valor por defecto y guardar vale solo para esta sesión.
// No importa nada de la app: se puede usar desde cualquier módulo, también desde i18n.js.

/** Texto guardado en la clave k, o def si no hay o no se puede leer. */
export const localGet = (k, def = '') => { try { return localStorage.getItem(k) ?? def; } catch { return def; } };

/** Guarda el texto v en la clave k; un valor vacío (''/null/undefined) la borra. */
export function localPut(k, v) {
  try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin almacenamiento: vale para esta sesión */ }
}

/** Valor JSON guardado en la clave k, o def si no hay, está dañado o no se puede leer. */
export const localJson = (k, def = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };

/** Guarda v como JSON en la clave k (null/undefined la borra). */
export const localPutJson = (k, v) => localPut(k, v == null ? '' : JSON.stringify(v));
