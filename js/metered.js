// Aviso antes de una descarga grande con datos móviles (Manu 2026-12-22). Solo donde el navegador dice por dónde va la
// conexión (Chrome en Android); en iPhone no se puede saber y manda el tamaño que ya enseña cada botón.
import {t} from './i18n.js';
import {fmt} from './util.js';

/** Desde cuántos bytes se pregunta: por debajo (relieve de una zona, mapa ligero) no merece la pena parar. */
export const BIG = 10e6;
/** ¿Va la conexión por datos móviles, o con el ahorro de datos del móvil activado? false si no se sabe. */
export const metered = (c = globalThis.navigator?.connection) => !!c && (c.type === 'cellular' || c.saveData === true); // i18n: no
/** ¿Es una descarga grande con datos móviles? */
export const bigMobile = (bytes, c) => bytes >= BIG && metered(c);
/** Antes de bajar bytes: true si se puede seguir (sin datos móviles, descarga pequeña o dice que sí). */
export const okBig = (bytes, c) => !bigMobile(bytes, c) || confirm(t('map.mobileAsk', {mb: fmt(bytes / 1e6)}));
