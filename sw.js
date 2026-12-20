// Service worker: la app funciona sin conexión.
// - Archivos de la app (código, estilos, iconos): de su copia guardada. Una versión nueva se descarga sola, pero
//   espera a que el usuario acepte («Actualizar» en el aviso o en Ajustes › Acerca de) antes de usarse.
// - Datos (data/, y maps/ si los mapas propios se sirven desde la propia web): red primero para que estén al día,
//   copia guardada si no hay red. Los mapas propios vienen de Hugging Face (otro origen: no pasan por aquí) y
//   los descargados se guardan aparte, en xeito-maps-v1 (js/basemap.js).
const VERSION = '2.249.0'; // igual que package.json y js/install.js
const C = 'xeito-overland-v291';
const CORE = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'data/db.json', 'data/pro.json', 'data/db.en.json', 'data/db.fr.json', 'data/db.de.json', 'data/db.it.json', 'data/map.json', 'data/offline/index.json', 'js/offline.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/images/layers.png', 'vendor/images/layers-2x.png', 'vendor/images/marker-icon.png', 'vendor/images/marker-icon-2x.png', 'vendor/images/marker-shadow.png',
  'js/main.js', 'js/route.js', 'js/stopsui.js', 'js/i18n.js', 'js/dbtext.js', 'js/brands.js', 'locales/es.json', 'locales/en.json', 'locales/fr.json', 'locales/de.json', 'locales/it.json', 'js/money.js', 'js/fxcalc.js', 'js/theme.js', 'js/apoyo.js', 'js/apoyoui.js', 'js/admin.js', 'js/adminui.js', 'js/stats.js', 'js/nav.js', 'js/menu.js', 'js/fold.js', 'js/maxi.js', 'js/scrollnav.js', 'js/trip.js', 'js/views/enruta.js', 'js/consumo.js', 'js/newcountry.js', 'js/journal.js', 'js/cats.js', 'js/catsui.js', 'js/track.js', 'js/xlsx.js', 'js/netlog.js', 'js/docs.js', 'js/packing.js', 'js/share.js', 'js/split.js', 'js/basemap.js', 'vendor/pmtiles.js', 'vendor/protomaps-leaflet.js', 'js/supplies.js', 'js/convoy.js', 'js/safety.js', 'js/safetyui.js', 'js/importer.js', 'js/views/papeles.js', 'js/views/diario.js', 'js/views/hoy.js', 'js/quickexp.js', 'js/install.js', 'js/photos.js', 'js/profiles.js', 'js/sync.js', 'js/formalities.js', 'js/views/fronteras.js', 'js/climate.js', 'js/help.js', 'js/helpitems.js', 'js/panel.js', 'js/feedback.js', 'js/views/ayuda.js', 'js/views/cuaderno.js', 'js/views/libro.js', 'js/book.js', 'js/routeinfo.js', 'js/routeinfoui.js', 'js/restore.js', 'js/expenses.js', 'js/tripnow.js', 'data/rutas.json', 'js/tour.js', 'js/onboard.js', 'js/util.js', 'js/local.js', 'js/errors.js', 'js/onewin.js', 'js/backup.js', 'js/migrate.js', 'js/html.js', 'js/store.js', 'js/model.js', 'js/geo.js', 'js/calc.js', 'js/online.js', 'js/net.js', 'js/elevnet.js', 'js/osmnet.js', 'js/pumpprices.js', 'js/weathernet.js', 'js/gpx.js', 'js/events.js', 'js/components.js', 'js/mapsvg.js', 'js/twofinger.js', 'js/views/panel.js', 'js/views/mapa.js', 'js/views/ruta.js', 'js/views/combustible.js', 'js/views/presupuesto.js', 'js/views/calendario.js', 'js/views/escenarios.js', 'js/views/gastos.js', 'js/views/paises.js', 'js/views/vehiculo.js', 'js/vehicles.js', 'js/rules.js', 'js/stages.js', 'js/fitdays.js', 'js/meteo.js', 'js/alerts.js', 'js/retplan.js', 'js/radio.js', 'js/pets.js', 'js/landui.js', 'js/land.js', 'js/limitsui.js', 'js/limits.js', 'js/ready.js', 'js/ics.js', 'js/drive.js', 'js/driveui.js', 'js/follow.js', 'js/odo.js', 'js/rec.js', 'js/markui.js', 'js/roadbook.js', 'js/roadbookui.js', 'js/exif.js', 'js/power.js', 'js/speedlimits.js', 'js/tripexport.js', 'js/ice.js', 'js/units.js', 'js/maint.js', 'js/views/mantenimiento.js', 'js/workshops.js', 'js/sites.js', 'js/sitesui.js', 'js/maplibs.js', 'js/osmnote.js', 'js/ioverlander.js', 'js/views/datos.js', 'js/views/ajustes.js', 'js/views/foro.js', 'js/forum.js', 'js/valid.js', 'js/relief.js', 'js/changelog.js', 'CHANGELOG.md'];
// Huella de cada archivo de la app (npm run huellas; lo comprueba npm test). Los datos (data/) no llevan.
const H = {
  "./": "a0d5dc3a0dad",
  "index.html": "a0d5dc3a0dad",
  "app.css": "0f6d946a5f87",
  "manifest.webmanifest": "c419652fb094",
  "icon.svg": "7878f1b4a618",
  "icon-192.png": "871780badf75",
  "icon-512.png": "d04b24488cee",
  "apple-touch-icon.png": "4404c77dfac1",
  "js/offline.js": "f19122bba67b",
  "vendor/leaflet.js": "db49d009c841",
  "vendor/leaflet.css": "a78371028241",
  "vendor/images/layers.png": "1dbbe9d028e2",
  "vendor/images/layers-2x.png": "066daca850d8",
  "vendor/images/marker-icon.png": "574c3a5cca85",
  "vendor/images/marker-icon-2x.png": "00179c4c1ee8",
  "vendor/images/marker-shadow.png": "264f5c640339",
  "js/main.js": "01a8308530bf",
  "js/route.js": "200b5fa76755",
  "js/stopsui.js": "214a55c023cc",
  "js/i18n.js": "5cce3a004eb2",
  "js/dbtext.js": "ef8b99194757",
  "js/brands.js": "1384dc4b5360",
  "locales/es.json": "628559c5c22d",
  "locales/en.json": "3c76fb73b7ab",
  "locales/fr.json": "1709538880a4",
  "locales/de.json": "db90f8867d72",
  "locales/it.json": "f147abec937f",
  "js/money.js": "bb9bc197a969",
  "js/fxcalc.js": "0e1aec265de5",
  "js/theme.js": "4be14c12f79d",
  "js/apoyo.js": "ad2e14996742",
  "js/apoyoui.js": "d7fc5a49472e",
  "js/admin.js": "cc22038eeac4",
  "js/adminui.js": "5dd10cec3e4f",
  "js/stats.js": "32b773d4a97f",
  "js/nav.js": "43dcfd042b02",
  "js/menu.js": "46d812664be3",
  "js/fold.js": "1ee7b1be5336",
  "js/maxi.js": "4f4e77793155",
  "js/scrollnav.js": "a8f494f1225c",
  "js/trip.js": "9d148ca470a5",
  "js/views/enruta.js": "55558f907be4",
  "js/consumo.js": "765b740f91ad",
  "js/newcountry.js": "0a712d9ef130",
  "js/journal.js": "d19b41f52d0c",
  "js/cats.js": "b7feca679bcb",
  "js/catsui.js": "830b89a6309a",
  "js/track.js": "5152f11fd807",
  "js/xlsx.js": "b58eb8b7563f",
  "js/netlog.js": "6e39f6586997",
  "js/docs.js": "a92b37aa8a9c",
  "js/packing.js": "e0d396479d07",
  "js/share.js": "bb43b9982073",
  "js/split.js": "317e63500936",
  "js/basemap.js": "8192bc8c8149",
  "vendor/pmtiles.js": "caf981bc46f6",
  "vendor/protomaps-leaflet.js": "26af014f7b1a",
  "js/supplies.js": "c76276f31171",
  "js/convoy.js": "cedef4535f6a",
  "js/safety.js": "3b6d9dbac485",
  "js/safetyui.js": "af6a8ee286b6",
  "js/importer.js": "de5715c87320",
  "js/views/papeles.js": "30ed677efc4a",
  "js/views/diario.js": "6161b8c74bf0",
  "js/views/hoy.js": "2ff502e009f5",
  "js/quickexp.js": "ee8fa18b62dd",
  "js/install.js": "1c67721da2f5",
  "js/photos.js": "41382bfa162f",
  "js/profiles.js": "d5b8176b6e2e",
  "js/sync.js": "1d747bb70543",
  "js/formalities.js": "06323016d204",
  "js/views/fronteras.js": "45a5a798767a",
  "js/climate.js": "b1894e7708dd",
  "js/help.js": "8445da35ffe8",
  "js/helpitems.js": "4aeb246a6864",
  "js/panel.js": "fc3cf8d5f941",
  "js/feedback.js": "c3a7efbf5eca",
  "js/views/ayuda.js": "e14b359e8545",
  "js/views/cuaderno.js": "ce52fc2f837d",
  "js/views/libro.js": "a9e15dd59568",
  "js/book.js": "61ab1789c072",
  "js/routeinfo.js": "923a852b86e4",
  "js/routeinfoui.js": "ecc2719c88d9",
  "js/restore.js": "170c8370f23e",
  "js/expenses.js": "2b2064fea128",
  "js/tripnow.js": "6b26d666405c",
  "js/tour.js": "15851b8b05ed",
  "js/onboard.js": "b3b7106c8afe",
  "js/util.js": "36dc4b2b4208",
  "js/local.js": "7aa62123d017",
  "js/errors.js": "c2e648bdad2e",
  "js/onewin.js": "3fa5c656edc4",
  "js/backup.js": "84950204d1ed",
  "js/migrate.js": "a57256039075",
  "js/html.js": "7fa1b7fe8220",
  "js/store.js": "5a14d85d6060",
  "js/model.js": "221bcdb65e36",
  "js/geo.js": "fe01ebddbb73",
  "js/calc.js": "b4adc100e7ba",
  "js/online.js": "32ca495464c7",
  "js/net.js": "f625e0f07e6f",
  "js/elevnet.js": "82769344d62c",
  "js/osmnet.js": "b3a1cf96e696",
  "js/pumpprices.js": "48a5f6212007",
  "js/weathernet.js": "52074445e30e",
  "js/gpx.js": "c972b36f1155",
  "js/events.js": "10b9d46369c7",
  "js/components.js": "6e06b60113f8",
  "js/mapsvg.js": "db67b46baa3c",
  "js/twofinger.js": "c49e61f366e8",
  "js/views/panel.js": "e28b88933864",
  "js/views/mapa.js": "1a5a02150261",
  "js/views/ruta.js": "28829fe8c796",
  "js/views/combustible.js": "4d7807c0a2fd",
  "js/views/presupuesto.js": "f59c71c7915d",
  "js/views/calendario.js": "6dd9468b8735",
  "js/views/escenarios.js": "89db34917649",
  "js/views/gastos.js": "a485f106fa5a",
  "js/views/paises.js": "bb291b3fd7dd",
  "js/views/vehiculo.js": "a841365bef6d",
  "js/vehicles.js": "62aea26de0bd",
  "js/rules.js": "86a1801dcd2f",
  "js/stages.js": "0c4f82a282de",
  "js/fitdays.js": "53316ddc033e",
  "js/meteo.js": "e761da1ff24f",
  "js/alerts.js": "3650349b35e4",
  "js/retplan.js": "3cdf297fbbbc",
  "js/radio.js": "af034635588d",
  "js/pets.js": "bb57aa05a920",
  "js/landui.js": "21b98d87484e",
  "js/land.js": "91f725a1950d",
  "js/limitsui.js": "145221d1ec4b",
  "js/limits.js": "3d825e6a0007",
  "js/ready.js": "77316aec1a5c",
  "js/ics.js": "58e8c3303a24",
  "js/drive.js": "e1aa5d579332",
  "js/driveui.js": "540db28f1549",
  "js/follow.js": "b6f1921bf55b",
  "js/odo.js": "c622c4219cad",
  "js/rec.js": "d61b20fc92be",
  "js/markui.js": "1fd7ee1368f1",
  "js/roadbook.js": "024340245208",
  "js/roadbookui.js": "412e651c08be",
  "js/exif.js": "72a3df4803f3",
  "js/power.js": "a806fddded01",
  "js/speedlimits.js": "c7ea71221c75",
  "js/tripexport.js": "a1a314781c9d",
  "js/ice.js": "78cda442b1be",
  "js/units.js": "b233e7f18719",
  "js/maint.js": "76c946992336",
  "js/views/mantenimiento.js": "b18c1164b5ba",
  "js/workshops.js": "1d0adc014421",
  "js/sites.js": "c436a87c3f43",
  "js/sitesui.js": "87ff99c5afd8",
  "js/maplibs.js": "db39e25e6d72",
  "js/osmnote.js": "9fa8477fca2c",
  "js/ioverlander.js": "17e39aabe8d2",
  "js/views/datos.js": "d989a0542af0",
  "js/views/ajustes.js": "cd6f65f3bca9",
  "js/views/foro.js": "db0549510389",
  "js/forum.js": "3992a3a78c2e",
  "js/valid.js": "7dc82e3d2353",
  "js/relief.js": "b4968d16cb71",
  "js/changelog.js": "b2b346081cfa",
  "CHANGELOG.md": "d7dc3dfba35c"
};
const HASHES = 'sw-huellas', PREFIX = 'xeito-overland-v';
// Una versión nueva copia de la caché de la anterior lo que no cambió (misma huella; los datos, que se ponen al día
// solos) y solo descarga lo demás (A-07). cache: 'reload' salta la caché HTTP del navegador.
self.addEventListener('install', e => { e.waitUntil(install()); });
async function install() {
  const c = await caches.open(C), olds = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== C)
    .sort((a, b) => b.slice(PREFIX.length) - a.slice(PREFIX.length));
  let old = null, oldH = {};
  for (const k of olds) { const o = await caches.open(k), m = await o.match(HASHES); if (m) { old = o; oldH = await m.json(); break; } }
  await Promise.all(CORE.map(async u => {
    const r = old && (u.startsWith('data/') || (H[u] && oldH[u] === H[u])) && await old.match(u);
    if (r) return c.put(u, r);
    const n = await fetch(new Request(u, {cache: 'reload'}));
    if (!n.ok) throw new Error(u);
    return c.put(u, n);
  }));
  await c.put(HASHES, new Response(JSON.stringify(H)));
}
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
