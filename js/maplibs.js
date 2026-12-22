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

/** Leaflet 1.9 deja a veces un repintado del lienzo pedido para el siguiente fotograma cuando el mapa ya se ha quitado (al
 * mover el mapa repinta en el acto y se olvida de anular el que tenía pendiente): sin lienzo, ese repintado no hace nada.
 * Antes daba «this._ctx.clearRect» y salía el aviso de fallo al cerrar Navegar. */
function guardCanvas(L) {
  const redraw = L.Canvas.prototype._redraw;
  if (redraw.guarded) return;
  L.Canvas.include({_redraw: Object.assign(function () { if (this._ctx) redraw.call(this); }, {guarded: true})});
}

/** Carga lo que falte de las librerías del mapa. Devuelve window.L, o null si Leaflet no llegó (el mapa lo dice). */
export function loadMapLibs() {
  return (loading ??= Promise.all(LIBS.filter(([, there]) => !there()).map(([src]) => script(src).catch(() => { /* se reintenta la próxima vez */ })))
    .then(() => { loading = null; if (!globalThis.L?.map) return null; guardCanvas(globalThis.L); return globalThis.L; }));
}
