// Fondos, capas y colores del Mapa: los comparten la pantalla (views/mapa.js) y «Mapas y pistas» (js/mapsui.js).
import {t} from './i18n.js';
import {TRACK_LAYER} from './track.js';
import {today} from './util.js';

// Fondos y capas van por identificador (es lo que se guarda en Ajustes); su nombre, en locales/: map.base.* y map.layer.*.
/**
 * Clave de Esri (cuenta gratuita de ArcGIS Location Platform, sin pago por uso) y día en que caduca (un año como mucho).
 * Está a la vista a propósito: solo vale para mapas base y desde nuestra web. Sin clave o caducada, no sale «Satélite».
 */
const ESRI_KEY = '', ESRI_KEY_UNTIL = '';
/** Fondo «Satélite» de Esri como {sat: [dirección, atribución, zoom]}, o {} si no hay clave o ya caducó (días AAAA-MM-DD). */
export const satBase = (key, until, day) => key && day <= until ? {
  sat: [`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(key)}`, // i18n: no
    'Powered by <a href="https://www.esri.com">Esri</a> | Esri, Maxar, Earthstar Geographics, and the GIS User Community', 19] // i18n: no (atribución)
} : {};
/** Fondos con teselas en línea: [dirección, atribución, zoom máximo]. Las atribuciones van tal cual (son legales). */
export const BASES = {
  osm: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© colaboradores de OpenStreetMap', 19], // i18n: no (atribución)
  topo: ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenStreetMap, SRTM · estilo © OpenTopoMap (CC-BY-SA)', 17], // i18n: no
  ...satBase(ESRI_KEY, ESRI_KEY_UNTIL, today())
};
/** Identificadores de capas y fondos que se nombran aparte (se guardan en Ajustes). */
export const SITES_LAYER = 'sites', GROUP_LAYER = 'group', OFFLINE_BASE = 'offline', OWN_BASE = 'own', RELIEF_LAYER = 'relief', SKI_LAYER = 'ski';
/** Capas que se pueden encender y apagar, en el orden del selector. */
export const LAYERS = ['route', 'places', 'ferries', 'borders', 'fuel', 'refuels', 'imported', 'stations', 'prices', 'zones', TRACK_LAYER, SITES_LAYER, GROUP_LAYER, SKI_LAYER, RELIEF_LAYER];
/** Capas encendidas de serie: todas menos ferris y gasolineras de la base. */
export const DEFAULT_LAYERS = LAYERS.filter(n => !['ferries', 'fuel'].includes(n));
/** Nombre de un fondo o de una capa en el idioma de la app (locales: map.base.*, map.layer.*). */
export const baseName = id => t(`map.base.${id}`), layerName = id => t(`map.layer.${id}`);
/** Colores de lo que se dibuja: recorrido real, ruta, ferris, fronteras, repostajes, lo tuyo y ciudades. */
export const COLORS = {real: '#b5179e', route: '#c4621d', ferry: '#2b6cb0', open: '#2e7d4f', closed: '#b3261e', refuel: '#e8a23a', user: '#0f766e', city: '#2b2a26'};
