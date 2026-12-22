// Mapa propio: recortes por país del mapa base de Protomaps (datos de OpenStreetMap, licencia ODbL) y, aparte, el
// sombreado de relieve por zona (Copernicus DEM), publicados por .github/workflows/mapas.yml y relieve.yml en
// repositorios de datos gratuitos de Hugging Face (fuera de GitHub Pages, que admite sitios de 1 GB como mucho).
// Con conexión se leen por partes desde allí; descargados, quedan enteros en el móvil y funcionan sin cobertura.
// Nada de teselas de terceros guardadas. Cada juego («set»: 'maps' o 'relief') tiene su dirección y su índice.
import {logNet} from './netlog.js';
import {logError} from './errors.js';
import {S} from './model.js';
import {routeZones} from './offline.js';
import {routeZoneTest} from './routezones.js';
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
    const url = setUrl(set), r = await fetch(url + 'index.json', {cache: 'no-cache', ...wait && {signal: AbortSignal.timeout(wait)}});
    if (r.ok) return (last[url] = {idx: await r.json(), at: Date.now()}).idx;
  } catch { /* sin red: la copia guardada al descargar */ }
  return savedIndex(set);
}
/** La copia del índice guardada al descargar un mapa (null si nunca se bajó ninguno). */
const savedIndex = async set => { const hit = await (await caches.open(CACHE)).match(SETS[set].local + 'index.json'); return hit ? hit.json() : null; };
/** Último índice leído de la red en esta sesión, por dirección: {idx, at}. */
const last = {};
/** Cada cuánto (ms) se vuelve a mirar el índice en la red al abrir el mapa (en segundo plano: el mapa no espera). */
const INDEX_FRESH_MS = 10 * 6e4;
/**
 * Índice para pintar el mapa sin esperar a la red (Manu 2026-12-20: Navegar tardaba segundos con mala cobertura porque
 * cada apertura del mapa esperaba a Hugging Face): el de esta sesión o la copia guardada al descargar, y se refresca
 * por detrás; solo la primera vez sin ninguno espera a la red, como mucho wait ms.
 */
export async function quickIndex(set = 'maps', wait = 1500) {
  const url = setUrl(set), L = last[url];
  if (L && Date.now() - L.at < INDEX_FRESH_MS) return L.idx;
  const have = L?.idx || await savedIndex(set);
  if (!have && !tried[url]) { tried[url] = Date.now(); return mapIndex(set, wait); } // la primera vez, un poco
  // por detrás: la próxima vez, al día
  if (have || Date.now() - (tried[url] || 0) > INDEX_FRESH_MS) { tried[url] = Date.now(); mapIndex(set).catch(() => {}); }
  return have;
}
/** Cuándo se intentó leer el índice de la red en esta sesión, por dirección (sin red, no se espera cada vez). */
const tried = {};

/** Código de zona de una ruta guardada (archivo entero o trozo de una descarga a medias). */
const codeOf = p => p.split('/').pop().replace(/\.pmtiles(\..*)?$/, '');
/**
 * Lo que hay en el móvil de un juego, leyendo la caché una sola vez: saved (archivo entero), partial (descarga a
 * medias), stale (guardados con otro tamaño que el del índice: hay versión nueva; los de antes de apuntarlo no
 * cuentan) y orphans (guardados o a medias que el índice ya no publica). Sin índice, stale y orphans van vacíos.
 */
export async function mapsState(index, set = 'maps') {
  const cache = await caches.open(CACHE), dir = '/' + SETS[set].local;
  const paths = (await cache.keys()).map(k => new URL(k.url).pathname).filter(p => p.includes(dir));
  const saved = paths.filter(p => p.endsWith('.pmtiles')).map(codeOf);
  const partial = [...new Set(paths.filter(p => /\.pmtiles\.\d+\.part\d+$/.test(p)).map(codeOf))].filter(c => !saved.includes(c));
  if (!index) return {saved, partial, stale: [], orphans: []};
  const sizes = await Promise.all(saved.map(c => index.countries[c] && cache.match(SETS[set].local + index.countries[c].file).then(r => r?.headers.get('x-bytes'))));
  return {saved, partial, stale: saved.filter((c, i) => sizes[i] && +sizes[i] !== index.countries[c].bytes), orphans: [...saved, ...partial].filter(c => !index.countries[c])};
}
/** Fecha ISO de una copia del mapa base («20261222» → «2026-12-22»). */
export const isoDay = build => String(build).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
/** Lo que ocupan juntos varios mapas (sus fichas del índice). */
export const sumBytes = infos => infos.reduce((s, m) => s + m.bytes, 0);
/** Zonas o países con el archivo guardado en el móvil. */
export const savedMaps = async (set = 'maps') => (await mapsState(null, set)).saved;

/** Tamaño de cada trozo de la descarga (objeto para poder cambiarlo en las pruebas). */
export const DL = {part: 8 * 2 ** 20};
/** Nombre en la caché del trozo n de un archivo (con su tamaño publicado: los de otra versión no se mezclan). */
const partKey = (local, info, n) => `${local}${info.file}.${info.bytes}.part${n}`;

/** Cabeceras del archivo guardado; x-bytes: su tamaño publicado (si el índice trae otro, hay versión nueva). */
const savedHeaders = bytes => ({'content-type': 'application/octet-stream', ...bytes && {'x-bytes': String(bytes)}});
/** Cuenta lo que llega de una respuesta para el progreso (on(bytes de esta respuesta)). */
const counted = (r, on) => { let n = 0; return r.body.pipeThrough(new TransformStream({transform(chunk, out) { n += chunk.length; on(n); out.enqueue(chunk); }})); };
/** Une los trozos guardados en un solo cuerpo, leyendo uno tras otro (nunca todos a la vez en memoria, también en iPhone). */
const joined = (cache, keys) => new ReadableStream({
  async start(c) {
    for (const k of keys) {
      const r = await cache.match(k);
      if (!r) throw new Error(t('bm.cut'));
      const rd = r.body.getReader();
      for (let x = await rd.read(); !x.done; x = await rd.read()) c.enqueue(x.value);
    }
    c.close();
  }
});
const running = new Map();

/**
 * Descarga entera del mapa (o del relieve) de una zona; onProgress(0..1). Comprueba antes que quepa y baja el archivo
 * por trozos de DL.part bytes (peticiones con rango) que se guardan al llegar: si se corta (móvil bloqueado, sin
 * cobertura), la siguiente vez sigue por el primer trozo que falte (A-16). Al final los junta en un solo archivo, de uno
 * en uno (los mapas pasan de 80 MB y en móviles modestos cerrarían la app), y borra los trozos. Si el servidor no
 * admite rangos, el índice no trae el tamaño o no coincide con el real, se baja de una vez, como antes. La misma zona
 * pedida dos veces a la vez (Mapa y «¿Listo para desconectar?») es una sola descarga.
 */
export function downloadMap(info, onProgress = () => {}, set = 'maps') {
  const key = set + '/' + info.file;
  if (!running.has(key)) running.set(key, fetchMap(info, onProgress, set).finally(() => running.delete(key)));
  return running.get(key);
}
async function fetchMap(info, onProgress, set) {
  const cache = await caches.open(CACHE), local = SETS[set].local, url = setUrl(set) + info.file, total = +info.bytes;
  await dropParts(cache, local, info.file, total); // trozos de otra versión del archivo: ya no valen
  const whole = async r => { // de una vez, guardando a medida que llega
    const len = +r.headers.get('content-length') || total || 0;
    await cache.put(local + info.file, new Response(counted(r, n => len && onProgress(Math.min(1, n / len))), {headers: savedHeaders(total)}));
  };
  if (!(total > 0)) { await whole(await get(url, set)); return finish(cache, local, info, set); }
  const n = Math.ceil(total / DL.part), size = i => Math.min(total, (i + 1) * DL.part) - i * DL.part, keys = Array.from({length: n}, (_, i) => partKey(local, info, i));
  const have = await Promise.all(keys.map(k => cache.match(k).then(Boolean)));
  let got = have.reduce((s, h, i) => s + (h ? size(i) : 0), 0);
  // hace falta sitio para lo que queda y, al juntar, otra copia entera mientras se borran los trozos
  const sp = await space(), need = (total - got) + total * 1.1;
  if (sp && sp.free < need) throw new Error(t('bm.noRoom', {need: Math.ceil(need / 1e6), free: Math.floor(sp.free / 1e6)}));
  onProgress(got / total);
  for (let i = 0; i < n; i++) {
    if (have[i]) continue;
    const a = i * DL.part, r = await get(url, set, {Range: `bytes=${a}-${a + size(i) - 1}`});
    // sin rangos (200) o con otro tamaño real que el del índice: se baja entero, sin trozos
    const real = +(r.headers.get('content-range') || '').split('/')[1];
    if (r.status !== 206 || real && real !== total) {
      if (r.status === 206) { r.body.cancel(); await whole(await get(url, set)); } else await whole(r);
      await dropParts(cache, local, info.file);
      return finish(cache, local, info, set);
    }
    const blob = await new Response(counted(r, k => onProgress(Math.min(1, (got + k) / total)))).blob();
    if (blob.size !== size(i)) throw new Error(t('bm.cut'));
    await cache.put(keys[i], new Response(blob));
    got += blob.size;
  }
  // un trozo que falte al juntar (borrado por el sistema): error, y la próxima vez se baja solo ese
  for (const k of keys) if (!await cache.match(k)) throw new Error(t('bm.cut'));
  await cache.put(local + info.file, new Response(joined(cache, keys), {headers: savedHeaders(total)}));
  await dropParts(cache, local, info.file);
  return finish(cache, local, info, set);
}
/** Pide el archivo (o un trozo) y apunta la conexión; lanza un error si no llega. */
async function get(url, set, headers = {}) {
  const r = await fetch(url, {cache: 'no-store', headers});
  logNet(S.live, SETS[set].net, r.ok, r.ok ? '' : 'HTTP ' + r.status);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
/** Guarda el índice con los mapas, para encontrarlos sin red. */
async function finish(cache, local, info, set) {
  const idx = await mapIndex(set);
  if (idx) await cache.put(local + 'index.json', new Response(JSON.stringify(idx), {headers: {'content-type': 'application/json'}}));
}
/** Borra los trozos guardados de un archivo; con keep (tamaño publicado), solo los de otras versiones. */
async function dropParts(cache, local, file, keep) {
  const pre = new URL(local + file + '.', location.href).pathname;
  for (const k of await cache.keys()) {
    const p = new URL(k.url).pathname;
    if (p.startsWith(pre) && /\.part\d+$/.test(p) && !(keep && p.startsWith(pre + keep + '.part'))) await cache.delete(k);
  }
}
/** Borra del móvil una zona descargada del mapa propio (set 'maps') o del relieve ('relief'), y los trozos de una descarga a medias. */
export const removeMap = async (info, set = 'maps') => { const cache = await caches.open(CACHE); await dropParts(cache, SETS[set].local, info.file); return cache.delete(SETS[set].local + info.file); };
/** Índices publicados del mapa detallado y del relieve, pedidos a la vez: [idx, rel]. */
export const mapIndexes = (wait = 0) => Promise.all([mapIndex('maps', wait), mapIndex('relief', wait)]);
/** Los dos índices sin esperar a la red (ver quickIndex): para pintar el mapa. */
export const quickIndexes = () => Promise.all([quickIndex('maps'), quickIndex('relief')]);
/** Mapa detallado y relieve de cada zona que pisa la ruta R (compute()): [[set, código, info, guardado]] ([] sin índice
 * publicado). indexes: [idx, rel] ya leídos (si no, se piden con wait). */
export async function routeMapsState(R, wait = 0, indexes) {
  const [idx, rel] = indexes || await mapIndexes(wait), out = [];
  if (!idx) return out;
  const [maps, relief] = await Promise.all([savedMaps(), rel ? savedMaps('relief') : []]), have = {maps, relief};
  for (const [c, m] of routeZones(Object.entries(idx.countries), R.crossed, ([c, m]) => m.country || c)) {
    out.push(['maps', c, m, have.maps.includes(c)]);
    if (rel?.countries[c]) out.push(['relief', c, rel.countries[c], have.relief.includes(c)]);
  }
  const on = routeZoneTest(R);
  return out.filter(([, , info]) => on(info));
}
/** Lo que falta por descargar del mapa detallado de la ruta R: [[set, código, info]] (indexes como en routeMapsState). */
export const routeMapsTodo = async (R, indexes) => (await routeMapsState(R, 0, indexes)).filter(x => !x[3]);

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
        // Leaflet cancela las teselas que ya no se ven: eso no es un fallo de la dirección firmada. Safari lo da como
        // «TypeError: Load failed» y la capa de relieve de pmtiles solo calla los AbortError: se pasa como tal.
        if (signal?.aborted) throw e?.name === 'AbortError' ? e : new DOMException(e?.message || 'aborted', 'AbortError'); // i18n: no
        if (resolved.get(this.url) === src) resolved.delete(this.url);
        if (retry) throw e;
      }
    }
  }
}

/**
 * Memoria de cabeceras e índices de pmtiles que no guarda los que no llegaron: la de serie guarda también el fallo, y una
 * zona cuya primera lectura caía en un hueco sin cobertura seguía en blanco hasta volver a abrir el mapa.
 */
function tileCache() {
  const cache = new window.pmtiles.SharedPromiseCache();
  cache.cache = new class extends Map {
    set(k, v) { v.data.catch(() => { if (this.get(k) === v) this.delete(k); }); return super.set(k, v); }
  }();
  return cache;
}

/** Fuente PMTiles de una zona, {src, saved}: la copia del móvil si existe (lee trozos del archivo), si no la web por rangos; null si no hay. */
async function source(c, info, set) {
  const hit = await (await caches.open(CACHE)).match(SETS[set].local + info.file);
  if (hit) {
    // El archivo se lee la primera vez que se pide una tesela suya: solo ocupan memoria los mapas que se ven
    // (cada uno puede pasar de 80 MB y iOS cierra la app si usa demasiada).
    let blob = null;
    return {saved: true, src: new window.pmtiles.PMTiles({getKey: () => set + c,
      getBytes: async (offset, length) => ({data: await (await (blob ??= hit.blob())).slice(offset, offset + length).arrayBuffer()})})};
  }
  return navigator.onLine ? {saved: false, src: new window.pmtiles.PMTiles(new RedirectedSource(setUrl(set) + info.file), tileCache())} : null;
}
const bounds = b => [[b[1], b[0]], [b[3], b[2]]];

/** Cuánto más allá de lo que se ve (en tamaños de pantalla) se preparan las zonas, para que al mover el mapa ya estén. */
const ZONE_PAD = 0.5;
/** ¿Toca la zona [oeste, sur, este, norte] lo que se ve ({w, s, e, n})? También en las copias del mundo (longitudes de más de ±180°). */
export const inView = ([w, s, e, n], v) => s <= v.n && n >= v.s && Math.floor((v.e - w) / 360) >= Math.ceil((v.w - e) / 360);
/** Cada cuánto (ms) se mira si hay que volver a pedir lo que no llegó, y lo máximo que se espera entre intentos seguidos sin éxito. */
export const RETRY = {every: 10e3, max: 60e3};
/**
 * Capa que solo tiene en el mapa las zonas que tocan lo que se ve (zones: [{bbox, make, again}]; make() crea su capa la primera
 * vez; again(), si algo no llegó por falta de cobertura, lo vuelve a pedir sin tocar lo ya pintado) y las cambia al
 * moverlo. Con las 203 zonas de mapa y las 203 de relieve puestas a la vez, entrar en Navegar bloqueaba el móvil varios
 * segundos (2026-12-22): Leaflet recalcula la página por cada capa de teselas.
 * options: attribution (créditos, siempre a la vista) y maxZoom (límite del mapa, haya o no zonas a la vista).
 */
function zonesLayer(L, zones, options) {
  const Zones = L.Layer.extend({
    options,
    beforeAdd(map) { map._addZoomLimit(this); },
    onAdd(map) { map.on('moveend', this.sync, this); this.sync(); // i18n: no (evento de Leaflet)
      this.timer = setInterval(() => { if (navigator.onLine && !document.hidden) zones.forEach(z => z.layer?._map && z.again()); }, RETRY.every); },
    onRemove(map) {
      clearInterval(this.timer);
      map.off('moveend', this.sync, this); // i18n: no (evento de Leaflet)
      map._removeZoomLimit(this);
      zones.forEach(z => z.layer?.removeFrom(map));
    },
    sync() {
      const map = this._map, b = map.getBounds().pad(ZONE_PAD), v = {w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth()};
      for (const z of zones) {
        if (inView(z.bbox, v)) (z.layer ??= z.make()).addTo(map);
        else z.layer?.removeFrom(map);
      }
    }
  });
  return new Zones();
}
/**
 * Las zonas del índice que se pueden leer (guardadas o con conexión), para zonesLayer; layer(fuente, opciones, info): su
 * capa. El orden donde se pisan no depende de cuál se vio antes: las guardadas, encima de las que se leen de la red (que
 * sin cobertura pintan el fondo liso), y luego el del índice. dataZoom(z, info): zoom de los datos en el zoom z del mapa.
 */
async function readable(index, set, layer, dataZoom) {
  const all = Object.entries(index.countries), got = await Promise.all(all.map(([c, info]) => source(c, info, set)));
  return all.flatMap(([, info], i) => got[i] ? {bbox: info.bbox, lost: new Set(), next: 0, wait: 0,
    make() { return layer(noteLost(got[i].src, this.lost), {bounds: bounds(info.bbox), zIndex: i + 1 + (got[i].saved ? all.length : 0)}, info); },
    again() {
      const now = Date.now();
      if (now < this.next) return; // el último intento aún puede estar en marcha
      if (!redoLost(this.layer, this.lost, z => dataZoom(z, info))) { this.wait = 0; return; }
      this.wait = Math.min(this.wait * 2 || RETRY.every, RETRY.max); this.next = now + this.wait;
    }} : []);
}
/** La misma fuente, apuntando en lost («z/x/y») las teselas que no llegan por falta de red y borrando las que sí. */
const noteLost = (src, lost) => ({
  getHeader: () => src.getHeader(),
  getZxy: (z, x, y, signal) => src.getZxy(z, x, y, signal).then(d => { lost.delete(`${z}/${x}/${y}`); return d; }, e => {
    if (!signal?.aborted && e?.name === 'TypeError') lost.add(`${z}/${x}/${y}`); // i18n: no (sin red, fetch da TypeError)
    throw e;
  })
});
/** Tesela de datos, «z/x/y», con la que se pinta la del mapa {z, x, y}; dataZoom(z): zoom de los datos en el zoom z del mapa. */
export function dataKey({z, x, y}, dataZoom) { const d = dataZoom(z), n = z - d; return `${d}/${x >> n}/${y >> n}`; }
/** Vuelve a pedir solo las teselas del zoom de ahora cuyos datos no llegaron; las demás no se tocan. Devuelve si había alguna. */
function redoLost(layer, lost, dataZoom) {
  const redone = new Set();
  for (const k of lost.size ? Object.keys(layer._tiles) : []) {
    const c = layer._wrapCoords(layer._keyToTileCoords(k)), d = dataKey(c, dataZoom);
    if (c.z === layer._tileZoom && lost.has(d)) { redone.add(d); layer._removeTile(k); }
  }
  redone.forEach(d => lost.delete(d));
  if (redone.size) layer._update();
  return redone.size > 0;
}

/** Capa de Leaflet con los países disponibles (los descargados aunque no haya red); en el mapa, solo los que se ven. */
export async function ownBaseLayer(L, index) {
  if (!index || !window.protomapsL || !window.pmtiles) return L.layerGroup();
  const zones = await readable(index, 'maps', (url, opts, info) => window.protomapsL.leafletLayer({...opts, url, flavor: 'light', lang: getLang(),
    maxDataZoom: info.maxzoom, attribution: ''}), // los créditos, en la capa que las junta
  (z, info) => Math.max(0, Math.min(z - 1, info.maxzoom))); // protomaps pinta cada tesela con la de un zoom menos
  return zonesLayer(L, zones, {attribution: attribution()});
}

/**
 * Fuente de relieve para la capa de pmtiles, que solo calla los AbortError y no recoge el fallo de la cabecera: con mala
 * cobertura, cada tesela que no llega era un error sin capturar en el registro de Ajustes. Lo que no llega se queda sin
 * pintar (y debajo sigue el relieve menos detallado que ya hubiera), como una tesela cancelada. Lo que no es de la red
 * (archivo que ya no está o dañado) se pasa a broken, una vez por zona.
 */
export function quietTiles(src, broken) {
  let told = false;
  const fail = e => { if (!told && !['AbortError', 'TypeError'].includes(e?.name)) { told = true; broken(e); } }; // i18n: no (sin red, fetch da TypeError)
  return {
    getHeader: () => src.getHeader().catch(e => { fail(e); return {}; }),
    getZxy: (...a) => src.getZxy(...a).catch(e => {
      fail(e); throw e?.name === 'AbortError' ? e : new DOMException(e?.message || '', 'AbortError'); // i18n: no
    })
  };
}

/**
 * Capa de sombreado de relieve: una por zona a la vista (las descargadas aunque no haya red), en el panel «pane» del
 * mapa, que la pinta en modo multiplicar (el blanco del llano no tapa nada). Pasado su zoom máximo se amplían sus teselas.
 */
export async function reliefLayer(L, index, pane) {
  if (!index || !window.pmtiles?.leafletRasterLayer) return L.layerGroup();
  // Las teselas de relieve son decoración: alt vacío para que el lector de pantalla no las lea (WCAG 1.1.1; PMTiles no lo pone)
  const zones = await readable(index, 'relief', (src, opts, info) => window.pmtiles.leafletRasterLayer(quietTiles(src, e => logError(e, info.file, false)),
    {...opts, pane, maxNativeZoom: info.maxzoom, maxZoom: RELIEF_ZOOM}).on('tileloadstart', e => { e.tile.alt = ''; }), z => z);
  return zonesLayer(L, zones, {attribution: reliefAttribution(), maxZoom: RELIEF_ZOOM});
}
/** Zoom hasta el que se amplía el relieve (el del mapa de OpenStreetMap). */
const RELIEF_ZOOM = 19;
