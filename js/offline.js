// Mapas sin conexión por zonas: paquetes vectoriales propios (carreteras y poblaciones de Natural Earth,
// dominio público) que se guardan en el móvil al pedirlo. No se descargan teselas de OpenStreetMap
// porque su política prohíbe bajarlas para uso sin conexión ni se guardan las vistas.
import {S, save} from './model.js';

export const OFFLINE_CACHE = 'xeito-offline-v1';
const hasCache = () => typeof caches !== 'undefined';

/** Lista de zonas disponibles: [{zone, name, bbox, file, bytes, roads, towns}]. */
export async function zoneIndex() {
  try { const r = await fetch('data/offline/index.json'); return r.ok ? await r.json() : []; } catch { return []; }
}
/** Zonas guardadas en el móvil. */
export const savedZones = () => S.settings.offlineZones || [];

/** Guarda en el móvil el paquete de una zona y la apunta como guardada. */
export async function saveZone(z) {
  if (hasCache()) await (await caches.open(OFFLINE_CACHE)).add(z.file);
  S.settings.offlineZones = [...new Set([...savedZones(), z.zone])];
  await save();
}
/** Borra del móvil el paquete de una zona y la quita de las guardadas. */
export async function removeZone(z) {
  if (hasCache()) await (await caches.open(OFFLINE_CACHE)).delete(z.file);
  S.settings.offlineZones = savedZones().filter(x => x !== z.zone);
  await save();
}
/** Paquete de una zona (de la red o, sin conexión, del móvil). */
export async function loadZone(file) {
  try { const r = await fetch(file); if (r.ok) return await r.json(); } catch { /* sin conexión */ }
  if (hasCache()) { const r = await caches.match(file); if (r) return r.json(); }
  return null;
}
/** Zonas que toca la ruta, por los países visitados; country(z) da el país de cada zona (mapa ligero: z.zone; mapa detallado: su country). */
export const routeZones = (index, visited, country = z => z.zone) => index.filter(z => visited.includes(country(z)));
