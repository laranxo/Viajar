// Mapa propio: recortes por país del mapa base de Protomaps (datos de OpenStreetMap, licencia ODbL),
// publicados junto a la app por .github/workflows/mapas.yml. Con conexión se leen por partes desde la web;
// descargados, quedan enteros en el móvil y funcionan sin cobertura. Nada de teselas de terceros guardadas.
import {logNet} from './netlog.js';
import {S} from './model.js';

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

/** Descarga entera del mapa de un país; onProgress(0..1). */
export async function downloadMap(info, onProgress = () => {}) {
  const r = await fetch(DIR + info.file, {cache: 'no-store'});
  logNet(S.live, 'maps', r.ok, r.ok ? '' : 'HTTP ' + r.status);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  // Va de la red a la caché por trozos, sin juntar el archivo en memoria (Safari no puede guardar un Blob de
  // decenas de MB hecho de trozos: «Blob loading failed»).
  const total = +r.headers.get('content-length') || info.bytes;
  let got = 0;
  const body = r.body.pipeThrough(new TransformStream({transform(chunk, out) { got += chunk.length; onProgress(got / total); out.enqueue(chunk); }}));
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
    // El archivo se lee la primera vez que se pide una tesela suya: solo ocupan memoria los mapas que se ven
    // (cada uno puede pasar de 80 MB y iOS cierra la app si usa demasiada).
    let blob = null;
    return new window.pmtiles.PMTiles({getKey: () => c, getBytes: async (offset, length) => ({data: await (await (blob ??= hit.blob())).slice(offset, offset + length).arrayBuffer()})});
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
