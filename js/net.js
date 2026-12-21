// Lo común a las conexiones (js/online.js y los módulos de cada servicio): peticiones anotadas en el registro de
// conexiones, el ritmo que piden los servidores públicos y los servidores OSRM (coche, bici y a pie).
import {S} from './model.js';
import {tracked} from './netlog.js';

/** Petición anotada en el registro de conexiones de la app (S.live.net) con su clave de servicio. */
export const net = (key, url, opts, ms) => tracked(S.live, key, url, opts, ms);
/** Pausa entre peticiones: los servicios públicos piden como máximo una por segundo. */
export const POLITE_DELAY = 1100;
/** Servidor de demostración de OSRM (coche), sin clave. */
export const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
/**
 * OSRM de bici y a pie de FOSSGIS (el que usa openstreetmap.org): gratis y sin clave, como mucho una petición por segundo,
 * con atribución a OpenStreetMap (routing.openstreetmap.de/about.html, consultado el 2026-12-20). El servidor de
 * demostración de OSRM solo tiene coche.
 */
export const OSRM_BY = {bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/', foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/'};
/** Servidor OSRM de un perfil de ruta (routeProfile): el de bici, el de a pie o, si no, el de coche (también para camión). */
export const osrmFor = prof => OSRM_BY[prof] || OSRM;
