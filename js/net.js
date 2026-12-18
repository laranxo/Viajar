// Lo común a las conexiones (js/online.js y los módulos de cada servicio): peticiones anotadas en el registro de
// conexiones, el ritmo que piden los servidores públicos y el OSRM de coche.
import {S} from './model.js';
import {tracked} from './netlog.js';

/** Petición anotada en el registro de conexiones de la app (S.live.net) con su clave de servicio. */
export const net = (key, url, opts, ms) => tracked(S.live, key, url, opts, ms);
/** Pausa entre peticiones: los servicios públicos piden como máximo una por segundo. */
export const POLITE_DELAY = 1100;
/** Servidor de demostración de OSRM (coche), sin clave. */
export const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
/** Error de una respuesta HTTP que no vale, con su código (429 = demasiadas peticiones). */
export const httpError = status => Object.assign(new Error('HTTP ' + status), {status});
