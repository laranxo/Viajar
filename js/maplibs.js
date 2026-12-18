// Librerías del mapa (Leaflet, PMTiles y protomaps-leaflet, unos 300 KB) cargadas solo al abrir Mapa (A-15): el
// arranque no las lee ni las interpreta. Siguen en CORE del service worker, así que sin conexión también llegan.
const LIBS = ['vendor/leaflet.js', 'vendor/pmtiles.js', 'vendor/protomaps-leaflet.js']; // en este orden: protomaps usa L
let loading = null;

const script = src => new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => ko(new Error(src));
  document.head.append(s);
});

/** Carga las librerías del mapa una sola vez. Devuelve window.L, o null si no llegaron (el mapa dice que no hay mapa). */
export function loadMapLibs() {
  if (globalThis.L?.map) return Promise.resolve(globalThis.L);
  return (loading ??= (async () => {
    try { for (const src of LIBS) await script(src); return globalThis.L || null; } catch { loading = null; return null; }
  })());
}
