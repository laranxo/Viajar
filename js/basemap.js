// Mapa propio: recortes por país del mapa base de Protomaps (datos de OpenStreetMap, licencia ODbL) y, aparte, el
// sombreado de relieve por zona (Copernicus DEM), publicados por .github/workflows/mapas.yml y relieve.yml en
// repositorios de datos gratuitos de Hugging Face (fuera de GitHub Pages, que admite sitios de 1 GB como mucho).
// Con conexión se leen por partes desde allí; descargados, quedan enteros en el móvil y funcionan sin cobertura.
// Nada de teselas de terceros guardadas. Cada juego («set»: 'maps' o 'relief') tiene su dirección y su índice.
import {logNet} from './netlog.js';
import {S} from './model.js';
import {routeZones} from './offline.js';
import {space} from './store.js';
import {t, getLang} from './i18n.js';
import {html, th} from './html.js';

/** Dirección por defecto de los mapas publicados. Se puede cambiar en Ajustes por si un día se mudan. */
export const MAPS_URL = 'https://huggingface.co/datasets/Laranxo/viajar-mapas/resolve/main/';
/** Dirección por defecto del sombreado de relieve (tools/relieve.json), también editable en Ajustes. */
export const RELIEF_URL = 'https://huggingface.co/datasets/Laranxo/viajar-relieve/resolve/main/';
// Las copias del móvil se guardan con claves locales fijas: siguen valiendo aunque cambie la dirección.
// net: clave del comprobador de conexiones (netlog.js)
const SETS = {maps: {url: () => S.settings.mapsUrl || MAPS_URL, local: 'maps/', net: 'maps'}, relief: {url: () => S.settings.reliefUrl || RELIEF_URL, local: 'relief/', net: 'shade'}};
const CACHE = 'xeito-maps-v1';
/** Dirección en uso de un juego (ajuste del usuario o la de por defecto), absoluta y terminada en «/». */
const setUrl = set => new URL(SETS[set].url(), location.href).href.replace(/\/*$/, '/');
/** Dirección en uso del mapa propio (la de Ajustes o MAPS_URL), absoluta y terminada en «/». */
export const mapsUrl = () => setUrl('maps');
/** Dirección en uso del sombreado de relieve (la de Ajustes o RELIEF_URL), absoluta y terminada en «/». */
export const reliefUrl = () => setUrl('relief');
/** Créditos que pide la licencia de cada capa, en el idioma de la app (Leaflet los pinta como HTML). */
const attribution = () => String(th('bm.attrib', {osm: html`<a href="https://www.openstreetmap.org/copyright">${t('bm.osm')}</a>`, pm: html`<a href="https://protomaps.com">Protomaps</a>`})); // i18n: no (marca)
const reliefAttribution = () => t('bm.reliefAttrib');

/** Índice publicado ({generated, countries: {MA: {name, file, bytes, maxzoom, bbox}}}) o null si aún no hay. wait: ms
 * como mucho esperando a la red (0: sin límite) antes de usar la copia guardada al descargar. */
export async function mapIndex(set = 'maps', wait = 0) {
  try {
    const r = await fetch(setUrl(set) + 'index.json', {cache: 'no-cache', ...wait && {signal: AbortSignal.timeout(wait)}});
    if (r.ok) return await r.json();
  } catch { /* sin red: la copia guardada al descargar */ }
  const hit = await (await caches.open(CACHE)).match(SETS[set].local + 'index.json');
  return hit ? hit.json() : null;
}

/** Zonas o países con el archivo guardado en el móvil. */
export async function savedMaps(set = 'maps') {
  const keys = await (await caches.open(CACHE)).keys(), dir = '/' + SETS[set].local;
  return keys.map(k => new URL(k.url).pathname).filter(p => p.includes(dir) && p.endsWith('.pmtiles')).map(p => p.split('/').pop().replace('.pmtiles', ''));
}

/** Descarga entera del mapa (o del relieve) de una zona; onProgress(0..1). Comprueba antes que quepa y guarda el
 * archivo a medida que llega (sin juntarlo en memoria: los mapas pasan de 80 MB y en móviles modestos cerrarían la app). */
export async function downloadMap(info, onProgress = () => {}, set = 'maps') {
  const sp = await space();
  if (sp && sp.free < info.bytes * 1.1) throw new Error(t('bm.noRoom', {need: Math.ceil(info.bytes / 1e6), free: Math.floor(sp.free / 1e6)}));
  const r = await fetch(setUrl(set) + info.file, {cache: 'no-store'});
  logNet(S.live, SETS[set].net, r.ok, r.ok ? '' : 'HTTP ' + r.status);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || info.bytes;
  let got = 0;
  const body = r.body.pipeThrough(new TransformStream({transform(chunk, out) { got += chunk.length; onProgress(Math.min(1, got / total)); out.enqueue(chunk); }}));
  const cache = await caches.open(CACHE), local = SETS[set].local;
  await cache.put(local + info.file, new Response(body, {headers: {'content-type': 'application/octet-stream', 'x-bytes': String(info.bytes)}})); // tamaño publicado: si cambia, hay versión nueva
  const idx = await mapIndex(set); // el índice va con los mapas, para encontrarlos sin red
  if (idx) await cache.put(local + 'index.json', new Response(JSON.stringify(idx), {headers: {'content-type': 'application/json'}}));
}
/** Mapa detallado y relieve de cada zona de los países visited: [[set, código, info, guardado]] ([] sin índice publicado). */
export async function routeMapsState(visited, wait = 0) {
  const [idx, rel] = await Promise.all([mapIndex('maps', wait), mapIndex('relief', wait)]), out = [];
  if (!idx) return out;
  const have = {maps: await savedMaps(), relief: rel ? await savedMaps('relief') : []};
  for (const [c, m] of routeZones(Object.entries(idx.countries), visited, ([c, m]) => m.country || c)) {
    out.push(['maps', c, m, have.maps.includes(c)]);
    if (rel?.countries[c]) out.push(['relief', c, rel.countries[c], have.relief.includes(c)]);
  }
  return out;
}
/** Códigos guardados cuyo archivo publicado ha cambiado (otro tamaño en el índice): hay versión nueva. Los guardados antes de apuntar el tamaño no cuentan. */
export async function staleMaps(index, set = 'maps') {
  if (!index) return [];
  const cache = await caches.open(CACHE), out = [];
  for (const c of await savedMaps(set)) {
    const info = index.countries[c], bytes = info && (await cache.match(SETS[set].local + info.file))?.headers.get('x-bytes');
    if (bytes && +bytes !== info.bytes) out.push(c);
  }
  return out;
}
/** Lo que falta por descargar del mapa detallado de los países visited: [[set, código, info]]. */
export const routeMapsTodo = async visited => (await routeMapsState(visited)).filter(x => !x[3]);
/** Borra del móvil una zona descargada del mapa propio (set 'maps') o del relieve ('relief'). */
export const removeMap = async (info, set = 'maps') => (await caches.open(CACHE)).delete(SETS[set].local + info.file);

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
async function source(c, info, set = 'maps') {
  const hit = await (await caches.open(CACHE)).match(SETS[set].local + info.file);
  if (hit) {
    // El archivo se lee la primera vez que se pide una tesela suya: solo ocupan memoria los mapas que se ven
    // (cada uno puede pasar de 80 MB y iOS cierra la app si usa demasiada).
    let blob = null;
    return new window.pmtiles.PMTiles({getKey: () => set + c, getBytes: async (offset, length) => ({data: await (await (blob ??= hit.blob())).slice(offset, offset + length).arrayBuffer()})});
  }
  return navigator.onLine ? new window.pmtiles.PMTiles(new RedirectedSource(setUrl(set) + info.file)) : null;
}
const bounds = b => [[b[1], b[0]], [b[3], b[2]]];

/** Capa de Leaflet con todos los países disponibles (los descargados aunque no haya red). */
export async function ownBaseLayer(L, index) {
  const group = L.layerGroup();
  if (!index || !window.protomapsL || !window.pmtiles) return group;
  for (const [c, info] of Object.entries(index.countries)) {
    const url = await source(c, info);
    if (url) group.addLayer(window.protomapsL.leafletLayer({url, flavor: 'light', lang: getLang(), maxDataZoom: info.maxzoom, attribution: attribution(), bounds: bounds(info.bbox)}));
  }
  return group;
}

/**
 * Capa de sombreado de relieve: una por zona (las descargadas aunque no haya red), en el panel «pane» del mapa,
 * que la pinta en modo multiplicar (el blanco del llano no tapa nada). Pasado su zoom máximo se amplían sus teselas.
 */
export async function reliefLayer(L, index, pane) {
  const group = L.layerGroup();
  if (!index || !window.pmtiles?.leafletRasterLayer) return group;
  for (const [c, info] of Object.entries(index.countries)) {
    const src = await source(c, info, 'relief');
    if (src) group.addLayer(window.pmtiles.leafletRasterLayer(src, {pane, maxNativeZoom: info.maxzoom, maxZoom: 19, bounds: bounds(info.bbox), attribution: reliefAttribution()}));
  }
  return group;
}
