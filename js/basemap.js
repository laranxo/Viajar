// Mapa propio: recortes por país del mapa base de Protomaps (datos de OpenStreetMap, licencia ODbL),
// publicados por .github/workflows/mapas.yml en un repositorio de datos gratuito de Hugging Face (fuera de
// GitHub Pages, que admite sitios de 1 GB como mucho). Con conexión se leen por partes desde allí;
// descargados, quedan enteros en el móvil y funcionan sin cobertura. Nada de teselas de terceros guardadas.
import {logNet} from './netlog.js';
import {S} from './model.js';
import {space} from './store.js';

/** Dirección por defecto de los mapas publicados. Se puede cambiar en Ajustes por si un día se mudan. */
export const MAPS_URL = 'https://huggingface.co/datasets/Laranxo/viajar-mapas/resolve/main/';
/** Dirección en uso (ajuste del usuario o la de por defecto), absoluta y terminada en «/». */
export const mapsUrl = () => new URL(S.settings.mapsUrl || MAPS_URL, location.href).href.replace(/\/*$/, '/');
// Las copias del móvil se guardan con claves locales fijas: siguen valiendo aunque cambie la dirección.
const LOCAL = 'maps/', CACHE = 'xeito-maps-v1';
export const ATTRIBUTION = 'Mapa © <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> (ODbL) · <a href="https://protomaps.com">Protomaps</a>';

/** Índice de mapas publicados ({build, generated, countries: {MA: {name, file, bytes, maxzoom, bbox}}}) o null si aún no hay. */
export async function mapIndex() {
  try {
    const r = await fetch(mapsUrl() + 'index.json', {cache: 'no-cache'});
    if (r.ok) return await r.json();
  } catch { /* sin red: la copia guardada al descargar */ }
  const hit = await (await caches.open(CACHE)).match(LOCAL + 'index.json');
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
  const r = await fetch(mapsUrl() + info.file, {cache: 'no-store'});
  logNet(S.live, 'maps', r.ok, r.ok ? '' : 'HTTP ' + r.status);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || info.bytes;
  let got = 0;
  const body = r.body.pipeThrough(new TransformStream({transform(chunk, out) { got += chunk.length; onProgress(Math.min(1, got / total)); out.enqueue(chunk); }}));
  const cache = await caches.open(CACHE);
  await cache.put(LOCAL + info.file, new Response(body, {headers: {'content-type': 'application/octet-stream'}}));
  const idx = await mapIndex(); // el índice va con los mapas, para encontrarlos sin red
  if (idx) await cache.put(LOCAL + 'index.json', new Response(JSON.stringify(idx), {headers: {'content-type': 'application/json'}}));
}
export const removeMap = async info => (await caches.open(CACHE)).delete(LOCAL + info.file);

/**
 * Lectura por rangos que sigue la redirección una sola vez: Hugging Face manda cada archivo a una dirección
 * firmada de su red de distribución, válida un tiempo, y cada redirección cuenta en su límite de peticiones
 * (3000 cada 5 minutos sin cuenta). Si la dirección firmada caduca o falla, se vuelve a pedir una vez.
 * En un servidor sin redirección (p. ej. GitHub Pages) funciona igual, con una petición de más al empezar.
 */
// Direcciones ya resueltas, compartidas por todas las capas: repintar el Mapa no vuelve a pedir la redirección.
const resolved = new Map();
class RedirectedSource {
  constructor(url) { this.url = url; }
  getKey() { return this.url; }
  async getBytes(offset, length, signal, etag) {
    for (let retry = false; ; retry = true) {
      let src = resolved.get(this.url);
      if (!src) {
        src = fetch(this.url, {headers: {range: 'bytes=0-0'}}).then(r => {
          r.body?.cancel();
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return new window.pmtiles.FetchSource(r.url);
        });
        resolved.set(this.url, src);
      }
      try { return await (await src).getBytes(offset, length, signal, etag); } catch (e) {
        // Leaflet cancela las teselas que ya no se ven: eso no es un fallo de la dirección firmada.
        if (signal?.aborted) throw e;
        if (resolved.get(this.url) === src) resolved.delete(this.url);
        if (retry) throw e;
      }
    }
  }
}

/** Fuente PMTiles: la copia del móvil si existe (lee trozos del archivo), si no la web por rangos. */
async function source(c, info) {
  const hit = await (await caches.open(CACHE)).match(LOCAL + info.file);
  if (hit) {
    // El archivo se lee la primera vez que se pide una tesela suya: solo ocupan memoria los mapas que se ven
    // (cada uno puede pasar de 80 MB y iOS cierra la app si usa demasiada).
    let blob = null;
    return new window.pmtiles.PMTiles({getKey: () => c, getBytes: async (offset, length) => ({data: await (await (blob ??= hit.blob())).slice(offset, offset + length).arrayBuffer()})});
  }
  return navigator.onLine ? new window.pmtiles.PMTiles(new RedirectedSource(mapsUrl() + info.file)) : null;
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
