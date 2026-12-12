// Mapa propio: recortes por país del mapa base de Protomaps (datos de OpenStreetMap, licencia ODbL),
// publicados junto a la app por .github/workflows/mapas.yml. Con conexión se leen por partes desde la web;
// descargados, quedan enteros en el móvil y funcionan sin cobertura. Nada de teselas de terceros guardadas.
import {logNet} from './netlog.js';
import {S} from './model.js';
import {space} from './store.js';

const DIR = 'maps/', CACHE = 'xeito-maps-v1';
export const ATTRIBUTION = 'Mapa © <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> (ODbL) · <a href="https://protomaps.com">Protomaps</a>';

/** Índice de mapas publicados ({build, generated, countries: {MA: {name, file, bytes, maxzoom, bbox}}}) o null si aún no hay. */
export async function mapIndex() {
  try {
    const r = await fetch(DIR + 'index.json');
    if (r.ok) return await r.json();
  } catch { /* sin red: la copia guardada al descargar */ }
  const hit = await (await caches.open(CACHE)).match(DIR + 'index.json');
  return hit ? hit.json() : null;
}

/** Países con el mapa guardado en el móvil. */
export async function savedMaps() {
  const keys = await (await caches.open(CACHE)).keys();
  return keys.map(k => new URL(k.url).pathname.split('/').pop()).filter(f => f.endsWith('.pmtiles')).map(f => f.replace('.pmtiles', ''));
}

/** Descarga entera del mapa de un país; onProgress(0..1). Comprueba antes que quepa y guarda el archivo
 * a medida que llega (sin juntarlo en memoria: los mapas pasan de 80 MB y en móviles modestos cerrarían la app). */
export async function downloadMap(info, onProgress = () => {}) {
  const sp = await space();
  if (sp && sp.free < info.bytes * 1.1) throw new Error(`no cabe: hacen falta ${Math.ceil(info.bytes / 1e6)} MB y quedan ${Math.floor(sp.free / 1e6)} MB libres para la app`);
  const r = await fetch(DIR + info.file, {cache: 'no-store'});
  logNet(S.live, 'maps', r.ok, r.ok ? '' : 'HTTP ' + r.status);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || info.bytes;
  let got = 0;
  const body = r.body.pipeThrough(new TransformStream({transform(chunk, out) { got += chunk.length; onProgress(Math.min(1, got / total)); out.enqueue(chunk); }}));
  const cache = await caches.open(CACHE);
  await cache.put(DIR + info.file, new Response(body, {headers: {'content-type': 'application/octet-stream'}}));
  const idx = await mapIndex(); // el índice va con los mapas, para encontrarlos sin red
  if (idx) await cache.put(DIR + 'index.json', new Response(JSON.stringify(idx), {headers: {'content-type': 'application/json'}}));
}
export const removeMap = async info => (await caches.open(CACHE)).delete(DIR + info.file);

/** Fuente PMTiles: la copia del móvil si existe (lee trozos del archivo), si no la web por rangos. */
async function source(c, info) {
  const hit = await (await caches.open(CACHE)).match(DIR + info.file);
  if (hit) {
    const blob = await hit.blob();
    return new window.pmtiles.PMTiles({getKey: () => c, getBytes: async (offset, length) => ({data: await blob.slice(offset, offset + length).arrayBuffer()})});
  }
  return navigator.onLine ? new window.pmtiles.PMTiles(new URL(DIR + info.file, location.href).href) : null;
}

/** Capa de Leaflet con todos los países disponibles (los descargados aunque no haya red). */
export async function ownBaseLayer(L, index) {
  const group = L.layerGroup();
  if (!index || !window.protomapsL || !window.pmtiles) return group;
  for (const [c, info] of Object.entries(index.countries)) {
    const url = await source(c, info);
    if (url) group.addLayer(window.protomapsL.leafletLayer({url, flavor: 'light', lang: 'es', maxDataZoom: info.maxzoom, attribution: ATTRIBUTION, bounds: [[info.bbox[1], info.bbox[0]], [info.bbox[3], info.bbox[2]]]}));
  }
  return group;
}
