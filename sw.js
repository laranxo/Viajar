// Service worker: la app funciona sin conexión. Base de datos: red primero (para actualizar), caché si no hay red.
const C = 'xeito-overland-v43';
const CORE = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'data/db.json', 'data/map.json', 'data/offline/index.json', 'js/offline.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/images/layers.png', 'vendor/images/layers-2x.png',
  'js/main.js', 'js/theme.js', 'js/nav.js', 'js/trip.js', 'js/views/enruta.js', 'js/consumo.js', 'js/newcountry.js', 'js/journal.js', 'js/track.js', 'js/xlsx.js', 'js/netlog.js', 'js/docs.js', 'js/basemap.js', 'vendor/pmtiles.js', 'vendor/protomaps-leaflet.js', 'js/supplies.js', 'js/safety.js', 'js/importer.js', 'js/views/papeles.js', 'js/views/diario.js', 'js/views/hoy.js', 'js/install.js', 'js/photos.js', 'js/formalities.js', 'js/views/fronteras.js', 'js/climate.js', 'js/help.js', 'js/tour.js', 'js/views/guia.js', 'js/util.js', 'js/html.js', 'js/store.js', 'js/model.js', 'js/geo.js', 'js/calc.js', 'js/online.js', 'js/gpx.js', 'js/events.js', 'js/components.js', 'js/mapsvg.js', 'js/views/panel.js', 'js/views/mapa.js', 'js/views/ruta.js', 'js/views/combustible.js', 'js/views/presupuesto.js', 'js/views/calendario.js', 'js/views/escenarios.js', 'js/views/gastos.js', 'js/views/paises.js', 'js/views/vehiculo.js', 'js/maint.js', 'js/views/mantenimiento.js', 'js/workshops.js', 'js/views/datos.js', 'js/views/ajustes.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'xeito-offline-v1' && x !== 'xeito-maps-v1').map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// copia guardada marcada con x-sw-cache, para que la app sepa que no vino de la red (comprobador de conexiones)
const fromCache = r => new Response(r.body, {status: r.status, statusText: r.statusText, headers: [...r.headers, ['x-sw-cache', '1']]});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Las teselas de mapas externos no se guardan: sus normas (p. ej. OpenStreetMap) prohíben el uso sin conexión.
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // APIs externas: siempre red
  if (u.pathname.endsWith('.pmtiles')) return; // mapas propios: se leen por rangos o desde su caché (basemap.js)
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r ? fromCache(r) : caches.match('index.html'))));
});
