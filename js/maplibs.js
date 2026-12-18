// Librerías del mapa (Leaflet, PMTiles y protomaps-leaflet, unos 300 KB) cargadas solo al abrir Mapa (A-15): el
// arranque no las lee ni las interpreta. Siguen en CORE del service worker, así que sin conexión también llegan.
// Leaflet es imprescindible; las otras dos (mapa propio y relieve), no: si fallan, el mapa sale sin ellas y se
// vuelven a pedir la próxima vez.
const LIBS = [['vendor/leaflet.js', () => globalThis.L?.map], ['vendor/pmtiles.js', () => globalThis.pmtiles],
  ['vendor/protomaps-leaflet.js', () => globalThis.protomapsL]]; // en este orden: protomaps usa L
let loading = null;

const script = src => new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.async = false; // se descargan a la vez y se ejecutan en orden
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error(src)); };
  document.head.append(s);
});

/** Carga lo que falte de las librerías del mapa. Devuelve window.L, o null si Leaflet no llegó (el mapa lo dice). */
export function loadMapLibs() {
  return (loading ??= Promise.all(LIBS.filter(([, there]) => !there()).map(([src]) => script(src).catch(() => { /* se reintenta la próxima vez */ })))
    .then(() => { loading = null; return globalThis.L?.map ? globalThis.L : null; }));
}
