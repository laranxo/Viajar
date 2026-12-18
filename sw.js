// Service worker: la app funciona sin conexión.
// - Archivos de la app (código, estilos, iconos): de su copia guardada. Una versión nueva se descarga sola, pero
//   espera a que el usuario acepte («Actualizar» en el aviso o en Ajustes › Acerca de) antes de usarse.
// - Datos (data/, y maps/ si los mapas propios se sirven desde la propia web): red primero para que estén al día,
//   copia guardada si no hay red. Los mapas propios vienen de Hugging Face (otro origen: no pasan por aquí) y
//   los descargados se guardan aparte, en xeito-maps-v1 (js/basemap.js).
const VERSION = '2.220.0'; // igual que package.json y js/install.js
const C = 'xeito-overland-v262';
const CORE = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'data/db.json', 'data/pro.json', 'data/db.en.json', 'data/db.fr.json', 'data/db.de.json', 'data/db.it.json', 'data/map.json', 'data/offline/index.json', 'js/offline.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/images/layers.png', 'vendor/images/layers-2x.png', 'vendor/images/marker-icon.png', 'vendor/images/marker-icon-2x.png', 'vendor/images/marker-shadow.png',
  'js/main.js', 'js/route.js', 'js/stopsui.js', 'js/i18n.js', 'js/dbtext.js', 'js/brands.js', 'locales/es.json', 'locales/en.json', 'locales/fr.json', 'locales/de.json', 'locales/it.json', 'js/money.js', 'js/fxcalc.js', 'js/theme.js', 'js/apoyo.js', 'js/apoyoui.js', 'js/admin.js', 'js/adminui.js', 'js/stats.js', 'js/nav.js', 'js/menu.js', 'js/fold.js', 'js/maxi.js', 'js/scrollnav.js', 'js/trip.js', 'js/views/enruta.js', 'js/consumo.js', 'js/newcountry.js', 'js/journal.js', 'js/cats.js', 'js/catsui.js', 'js/track.js', 'js/xlsx.js', 'js/netlog.js', 'js/docs.js', 'js/packing.js', 'js/share.js', 'js/split.js', 'js/basemap.js', 'vendor/pmtiles.js', 'vendor/protomaps-leaflet.js', 'js/supplies.js', 'js/convoy.js', 'js/safety.js', 'js/importer.js', 'js/views/papeles.js', 'js/views/diario.js', 'js/views/hoy.js', 'js/install.js', 'js/photos.js', 'js/profiles.js', 'js/sync.js', 'js/formalities.js', 'js/views/fronteras.js', 'js/climate.js', 'js/help.js', 'js/helpitems.js', 'js/panel.js', 'js/feedback.js', 'js/views/ayuda.js', 'js/views/cuaderno.js', 'js/views/libro.js', 'js/book.js', 'js/routeinfo.js', 'data/rutas.json', 'js/tour.js', 'js/views/guia.js', 'js/util.js', 'js/errors.js', 'js/onewin.js', 'js/backup.js', 'js/migrate.js', 'js/html.js', 'js/store.js', 'js/model.js', 'js/geo.js', 'js/calc.js', 'js/online.js', 'js/gpx.js', 'js/events.js', 'js/components.js', 'js/mapsvg.js', 'js/twofinger.js', 'js/views/panel.js', 'js/views/mapa.js', 'js/views/ruta.js', 'js/views/combustible.js', 'js/views/presupuesto.js', 'js/views/calendario.js', 'js/views/escenarios.js', 'js/views/gastos.js', 'js/views/paises.js', 'js/views/vehiculo.js', 'js/vehicles.js', 'js/rules.js', 'js/stages.js', 'js/fitdays.js', 'js/meteo.js', 'js/alerts.js', 'js/retplan.js', 'js/radio.js', 'js/pets.js', 'js/landui.js', 'js/land.js', 'js/limitsui.js', 'js/limits.js', 'js/ready.js', 'js/ics.js', 'js/drive.js', 'js/tripexport.js', 'js/ice.js', 'js/units.js', 'js/maint.js', 'js/views/mantenimiento.js', 'js/workshops.js', 'js/sites.js', 'js/sitesui.js', 'js/ioverlander.js', 'js/views/datos.js', 'js/views/ajustes.js', 'js/views/foro.js', 'js/forum.js', 'js/valid.js', 'js/relief.js', 'js/changelog.js', 'CHANGELOG.md'];
// cache: 'reload' salta la caché HTTP del navegador: la versión nueva se guarda entera desde el servidor.
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'}))))); });
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting(); // el usuario aceptó la actualización
  else if (e.data === 'version') e.ports[0]?.postMessage(VERSION);
  // ¿Está guardado todo para abrirla sin conexión? (Ajustes: «✓ Lista sin conexión»; A-13)
  else if (e.data === 'offline') e.waitUntil(caches.open(C).then(c => Promise.all(CORE.map(u => c.match(u, {ignoreSearch: true}))))
    .then(r => e.ports[0]?.postMessage({v: VERSION, missing: r.filter(x => !x).length})));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'xeito-offline-v1' && x !== 'xeito-maps-v1').map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// copia guardada marcada con x-sw-cache, para que la app sepa que no vino de la red (comprobador de conexiones)
const fromCache = r => new Response(r.body, {status: r.status, statusText: r.statusText, headers: [...r.headers, ['x-sw-cache', '1']]});
// Carpetas de datos (base, mapas): cambian sin nueva versión de la app, así que van por red primero.
const DATA = ['data/', 'maps/'].map(d => new URL(d, self.registration.scope).href);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Las teselas de mapas externos no se guardan: sus normas (p. ej. OpenStreetMap) prohíben el uso sin conexión.
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // APIs externas: siempre red
  if (u.pathname.endsWith('.pmtiles')) return; // mapas propios: se leen por rangos o desde su caché (basemap.js)
  e.respondWith(DATA.some(d => u.href.startsWith(d)) ? fromNetwork(e) : fromApp(e.request));
});
/** Guarda en la caché de esta versión una respuesta buena; devuelve la promesa del guardado (o null). */
const keep = (req, r) => {
  if (!r.ok) return null;
  const cp = r.clone(); // ya: luego la página empieza a leer r y no se podría copiar
  return caches.open(C).then(c => c.put(req, cp));
};
const put = (req, r) => { keep(req, r); return r; };
// Datos: red primero; sin red, la copia guardada (aquí o en la caché de datos sin conexión). Con la red muy lenta
// (una raya de cobertura, el wifi de un camping), a los SLOW ms se usa la copia guardada para que la app arranque;
// la descarga sigue y la deja guardada para la próxima vez. Las actualizaciones pedidas a propósito (cache
// 'no-store', p. ej. «Actualizar ahora») esperan a la red: la app ya está abierta y ellas ponen su límite. No vale
// 'no-cache': Safari lo pone en todo lo que pide la página al recargarla, y entonces no arrancaría con la red lenta.
const SLOW = 3000;
const fromNetwork = e => new Promise(resolve => {
  const req = e.request;
  let done = false;
  let timer;
  const end = r => { if (!done && r) { done = true; clearTimeout(timer); resolve(r); } };
  const saved = () => caches.match(req, {ignoreSearch: true}).then(r => r && fromCache(r));
  let saving = null;
  const net = fetch(req, {cache: 'no-cache'}).then(r => { saving = keep(req, r); return r; });
  e.waitUntil(net.then(() => saving).catch(() => {})); // que el service worker siga vivo hasta guardar la descarga entera
  net.then(end, () => saved().then(r => end(r || Response.error())));
  if (req.cache !== 'no-store') timer = setTimeout(() => saved().then(end), SLOW);
});
// App: solo de la caché de ESTA versión (no de la de una versión nueva que espera), red si falta algo.
const fromApp = req => caches.open(C).then(c => c.match(req, {ignoreSearch: true}))
  .then(r => r || fetch(req).then(r => put(req, r)))
  .catch(() => req.mode === 'navigate' ? caches.open(C).then(c => c.match('index.html')).then(r => r || Response.error()) : Response.error());
