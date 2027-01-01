// Service worker: la app funciona sin conexión.
// - Archivos de la app (código, estilos, iconos): de su copia guardada. Una versión nueva se descarga sola, pero
//   espera a que el usuario acepte («Actualizar» en el aviso o en Ajustes › Acerca de) antes de usarse.
// - Datos (data/, y maps/ si los mapas propios se sirven desde la propia web): red primero para que estén al día
//   (solo se baja lo que cambió, por su huella), copia guardada si no hay red. Los mapas propios vienen de Hugging Face (otro origen: no pasan por aquí) y
//   los descargados se guardan aparte, en xeito-maps-v1 (js/basemap.js).
const VERSION = '2.378.0'; // igual que package.json y js/install.js
const C = 'xeito-overland-v427';
const CORE = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'data/db/core.json', 'data/pro.json', 'data/db/europa.json', 'js/regions.js', 'js/formui.js', 'js/expenseui.js', 'data/map.json', 'data/offline/index.json', 'js/offline.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/images/layers.png', 'vendor/images/layers-2x.png', 'vendor/images/marker-icon.png', 'vendor/images/marker-icon-2x.png', 'vendor/images/marker-shadow.png',
  'js/main.js', 'js/pointui.js', 'js/views/guardar.js', 'js/openfile.js', 'js/pistesui.js', 'js/pistes.js', 'js/route.js', 'js/fuelplan.js', 'js/offsitesui.js', 'js/readyui.js', 'js/stopsui.js', 'js/mineui.js', 'js/newrouteui.js', 'js/routeformui.js', 'js/tripui.js', 'js/findlocal.js', 'js/i18n.js', 'js/dbtext.js', 'js/brands.js', 'locales/es.json', 'js/money.js', 'js/fxcalc.js', 'js/theme.js', 'js/a11y.js', 'js/a11yui.js', 'js/apoyo.js', 'js/apoyoui.js', 'js/admin.js', 'js/adminui.js', 'js/stats.js', 'js/nav.js', 'js/menu.js', 'js/fold.js', 'js/maxi.js', 'js/scrollnav.js', 'js/trip.js', 'js/views/enruta.js', 'js/consumo.js', 'js/newcountry.js', 'js/journal.js', 'js/cats.js', 'js/catsui.js', 'js/track.js', 'js/xlsx.js', 'js/netlog.js', 'js/docs.js', 'js/packing.js', 'js/share.js', 'js/split.js', 'js/basemap.js', 'vendor/pmtiles.js', 'vendor/protomaps-leaflet.js', 'js/supplies.js', 'js/convoy.js', 'js/safety.js', 'js/safetyui.js', 'js/importer.js', 'js/views/papeles.js', 'js/views/diario.js', 'js/views/hoy.js', 'js/quickexp.js', 'js/install.js', 'js/photos.js', 'js/profiles.js', 'js/sync.js', 'js/formalities.js', 'js/views/fronteras.js', 'js/climate.js', 'js/help.js', 'js/helpitems.js', 'js/panel.js', 'js/feedback.js', 'js/views/ayuda.js', 'js/views/cuaderno.js', 'js/views/libro.js', 'js/book.js', 'js/routeinfo.js', 'js/routeinfoui.js', 'js/restore.js', 'js/expenses.js', 'js/tripnow.js', 'data/rutas.json', 'js/tour.js', 'js/videos.js', 'js/onboard.js', 'js/ejemplo.js', 'js/ejemplopista.js', 'js/ejemplofotos.js', 'js/ejemploui.js', 'js/util.js', 'js/local.js', 'js/errors.js', 'js/onewin.js', 'js/backup.js', 'js/migrate.js', 'js/html.js', 'js/store.js', 'js/model.js', 'js/defaults.js', 'js/countries.js', 'js/geo.js', 'js/calc.js', 'js/online.js', 'js/net.js', 'js/metered.js', 'js/elevnet.js', 'js/osmnet.js', 'js/pumpprices.js', 'js/weathernet.js', 'js/gpx.js', 'js/events.js', 'js/components.js', 'js/mapsvg.js', 'js/twofinger.js', 'js/views/panel.js', 'js/views/mapa.js', 'js/mapsui.js', 'js/mapask.js', 'js/routezones.js', 'js/mapdefs.js', 'js/views/ruta.js', 'js/views/combustible.js', 'js/views/presupuesto.js', 'js/views/calendario.js', 'js/views/escenarios.js', 'js/views/gastos.js', 'js/views/paises.js', 'js/views/vehiculo.js', 'js/vehicles.js', 'js/rules.js', 'js/stages.js', 'js/fitdays.js', 'js/meteo.js', 'js/alerts.js', 'js/retplan.js', 'js/radio.js', 'js/drones.js', 'js/pets.js', 'js/landui.js', 'js/land.js', 'js/limitsui.js', 'js/limits.js', 'js/ready.js', 'js/ics.js', 'js/drive.js', 'js/driveplan.js', 'js/driveui.js', 'js/follow.js', 'js/odo.js', 'js/goal.js', 'js/goalui.js', 'js/fit.js', 'js/fitui.js', 'js/originals.js', 'js/originalsui.js', 'js/rbcheck.js', 'js/rec.js', 'js/markui.js', 'js/voice.js', 'js/groupalerts.js', 'js/groupui.js', 'js/roadbook.js', 'js/roadbookui.js', 'js/rbeditui.js', 'js/rbedit.js', 'js/rbgen.js', 'js/rbosm.js', 'js/rbprintui.js', 'js/rbprint.js', 'js/tulip.js', 'js/rbnav.js', 'js/exif.js', 'js/power.js', 'js/speedlimits.js', 'js/tripexport.js', 'js/trippack.js', 'js/trippackui.js', 'js/ice.js', 'js/units.js', 'js/maint.js', 'js/views/mantenimiento.js', 'js/workshops.js', 'js/sites.js', 'js/sitefiles.js', 'js/sitesui.js', 'js/maplibs.js', 'js/osmnote.js', 'js/ioverlander.js', 'js/views/datos.js', 'js/views/ajustes.js', 'js/datosui.js', 'js/exportall.js', 'js/outings.js', 'js/outingsui.js', 'js/netui.js', 'js/views/foro.js', 'js/forum.js', 'js/valid.js', 'js/relief.js', 'js/curves.js', 'js/paths.js', 'js/changelog.js', 'CHANGELOG.md'];
// Idiomas de la app además del español (que va en CORE): solo se baja y se guarda el que se usa (locales/ y los textos
// comunes de la base; los de cada región, al pedirlos la página). Cuál es lo apunta js/i18n.js en su propia caché.
const LANGS = ['en', 'fr', 'de', 'it'], LANG_CACHE = 'xeito-idioma-v1';
const langFiles = l => [`locales/${l}.json`, `data/db/core.${l}.json`];
// Huella de cada archivo de la app (npm run huellas; lo comprueba npm test). Las de los datos van en data/huellas.json: cambian sin versión nueva.
const H = {
  "./": "6072b7e51ce0",
  "index.html": "6072b7e51ce0",
  "app.css": "c341abee9975",
  "manifest.webmanifest": "c419652fb094",
  "icon.svg": "7878f1b4a618",
  "icon-192.png": "871780badf75",
  "icon-512.png": "d04b24488cee",
  "apple-touch-icon.png": "4404c77dfac1",
  "js/regions.js": "1ad98067fcd4",
  "js/formui.js": "0232d928ba78",
  "js/expenseui.js": "2417b1c85ea3",
  "js/offline.js": "f19122bba67b",
  "vendor/leaflet.js": "db49d009c841",
  "vendor/leaflet.css": "a78371028241",
  "vendor/images/layers.png": "1dbbe9d028e2",
  "vendor/images/layers-2x.png": "066daca850d8",
  "vendor/images/marker-icon.png": "574c3a5cca85",
  "vendor/images/marker-icon-2x.png": "00179c4c1ee8",
  "vendor/images/marker-shadow.png": "264f5c640339",
  "js/main.js": "bf48c6b556b4",
  "js/pointui.js": "a77e87c9bcf4",
  "js/views/guardar.js": "6e4050c82fd6",
  "js/openfile.js": "52d336386866",
  "js/pistesui.js": "e707bc82f8d4",
  "js/pistes.js": "66191ef88e1d",
  "js/route.js": "ba6b2aebc0ac",
  "js/fuelplan.js": "63a7f3cb366b",
  "js/offsitesui.js": "eab2aba5f9de",
  "js/readyui.js": "cab9824bd5cf",
  "js/stopsui.js": "b3012d4d71a9",
  "js/mineui.js": "97bd72dfeb6b",
  "js/newrouteui.js": "ef0985d100aa",
  "js/routeformui.js": "6f28f3809638",
  "js/tripui.js": "8e21237f8b62",
  "js/findlocal.js": "5b76c58d4798",
  "js/i18n.js": "a51a8d7a2977",
  "js/dbtext.js": "35fbd33b485a",
  "js/brands.js": "1beb88252dab",
  "locales/es.json": "61983edc457a",
  "js/money.js": "482c20d4f9a4",
  "js/fxcalc.js": "8088d53584d5",
  "js/theme.js": "4be14c12f79d",
  "js/a11y.js": "c1695d601a82",
  "js/a11yui.js": "35c31eb9f112",
  "js/apoyo.js": "9a606a05df52",
  "js/apoyoui.js": "45370384479e",
  "js/admin.js": "cc22038eeac4",
  "js/adminui.js": "2d3b46dec4c8",
  "js/stats.js": "640f21da48bc",
  "js/nav.js": "103ed7c2c52d",
  "js/menu.js": "6291a8812e8b",
  "js/fold.js": "4c3e600ebce7",
  "js/maxi.js": "4f4e77793155",
  "js/scrollnav.js": "e07496841468",
  "js/trip.js": "f3e32c346c12",
  "js/views/enruta.js": "30f4bbb48666",
  "js/consumo.js": "765b740f91ad",
  "js/newcountry.js": "0a712d9ef130",
  "js/journal.js": "53bf20242b9f",
  "js/cats.js": "f9b47283f3c4",
  "js/catsui.js": "6537bb1b6eae",
  "js/track.js": "b2b7e16763be",
  "js/xlsx.js": "5565cf8a6ab9",
  "js/netlog.js": "7aeded203f82",
  "js/docs.js": "a30fbb0fa3a3",
  "js/packing.js": "0318e5492b8b",
  "js/share.js": "bb43b9982073",
  "js/split.js": "317e63500936",
  "js/basemap.js": "662bcf022b33",
  "vendor/pmtiles.js": "caf981bc46f6",
  "vendor/protomaps-leaflet.js": "26af014f7b1a",
  "js/supplies.js": "c76276f31171",
  "js/convoy.js": "ec5925e8cdc5",
  "js/safety.js": "148960c94f06",
  "js/safetyui.js": "3192b6cf31bd",
  "js/importer.js": "1bc9a762113a",
  "js/views/papeles.js": "4224a85f7364",
  "js/views/diario.js": "debedc9ba534",
  "js/views/hoy.js": "3e7ebdd77280",
  "js/quickexp.js": "bf3e9593ddac",
  "js/install.js": "a7209fa9f39f",
  "js/photos.js": "671034099c22",
  "js/profiles.js": "46e42df720bd",
  "js/sync.js": "4b9f8f74355a",
  "js/formalities.js": "98dc9f5d5820",
  "js/views/fronteras.js": "fb8c2925418d",
  "js/climate.js": "b1894e7708dd",
  "js/help.js": "e5dbb3432e49",
  "js/helpitems.js": "5013bf0b6f7d",
  "js/panel.js": "5c362928054c",
  "js/feedback.js": "2eea3b186081",
  "js/views/ayuda.js": "6aa21a9c9d07",
  "js/views/cuaderno.js": "57de369483a7",
  "js/views/libro.js": "c37afe4eb9fd",
  "js/book.js": "05f4f6be91fe",
  "js/routeinfo.js": "d6e74208d14a",
  "js/routeinfoui.js": "75ddaed18e63",
  "js/restore.js": "6e9d349e49f8",
  "js/expenses.js": "31a636fa2297",
  "js/tripnow.js": "674c282d431c",
  "js/tour.js": "ede968c9d0bb",
  "js/videos.js": "1fce138e315c",
  "js/onboard.js": "feaf4b0dfc46",
  "js/ejemplo.js": "6f2fad205b6e",
  "js/ejemplopista.js": "d36f10c0956c",
  "js/ejemplofotos.js": "d15c6b0824c3",
  "js/ejemploui.js": "c6ae85021c01",
  "js/util.js": "487e4518094e",
  "js/local.js": "7aa62123d017",
  "js/errors.js": "c2e648bdad2e",
  "js/onewin.js": "3fa5c656edc4",
  "js/backup.js": "ab7d0562103d",
  "js/migrate.js": "f1c3d1642540",
  "js/html.js": "7fa1b7fe8220",
  "js/store.js": "5a14d85d6060",
  "js/model.js": "29c40fe645e3",
  "js/defaults.js": "8644b3ec5cd7",
  "js/countries.js": "40b8556a7c22",
  "js/geo.js": "58a069ff2cef",
  "js/calc.js": "ad0dab3d7a83",
  "js/online.js": "a26a7c6cc8e1",
  "js/net.js": "aa0f746ddc2c",
  "js/metered.js": "23d477b7781e",
  "js/elevnet.js": "82769344d62c",
  "js/osmnet.js": "6b3ac3622348",
  "js/pumpprices.js": "19564b60320e",
  "js/weathernet.js": "52074445e30e",
  "js/gpx.js": "3ecfe0245a23",
  "js/events.js": "3d6b4335182f",
  "js/components.js": "befa361093c6",
  "js/mapsvg.js": "e3963cbf70be",
  "js/twofinger.js": "c49e61f366e8",
  "js/views/panel.js": "3d522d46dd51",
  "js/views/mapa.js": "2c7f27407b5d",
  "js/mapsui.js": "f94afa8ec243",
  "js/mapask.js": "f98e1d701c01",
  "js/routezones.js": "55dba1eb20fa",
  "js/mapdefs.js": "31866cd9253c",
  "js/views/ruta.js": "f75a9c8ec6e8",
  "js/views/combustible.js": "3809699fd565",
  "js/views/presupuesto.js": "42c18d5fee24",
  "js/views/calendario.js": "e502e87cb321",
  "js/views/escenarios.js": "49e33e6682db",
  "js/views/gastos.js": "b297206d4ddf",
  "js/views/paises.js": "b2b869d754ee",
  "js/views/vehiculo.js": "216ea7279b75",
  "js/vehicles.js": "2638b587d911",
  "js/rules.js": "6c6f06af9c93",
  "js/stages.js": "0c53ae63a165",
  "js/fitdays.js": "81d9ac878c6f",
  "js/meteo.js": "acaec65a470d",
  "js/alerts.js": "3650349b35e4",
  "js/retplan.js": "5d4cbe395327",
  "js/radio.js": "9e9b41a49a75",
  "js/drones.js": "b78a4388cad5",
  "js/pets.js": "68dd6b17105c",
  "js/landui.js": "a68d0ff8b0b2",
  "js/land.js": "91f725a1950d",
  "js/limitsui.js": "f122234cac7d",
  "js/limits.js": "d79fc5847f3e",
  "js/ready.js": "875bd41bee17",
  "js/ics.js": "ff92f651bbf0",
  "js/drive.js": "0427440b76f7",
  "js/driveplan.js": "f2f5b3e26e60",
  "js/driveui.js": "a08fa84cf3ed",
  "js/follow.js": "6f0869e26220",
  "js/odo.js": "c622c4219cad",
  "js/goal.js": "c575a163f628",
  "js/goalui.js": "3f529ea8a7b8",
  "js/fit.js": "414008170c9d",
  "js/fitui.js": "82f1c9c391da",
  "js/originals.js": "ec7629c25730",
  "js/originalsui.js": "fe13f653da65",
  "js/rbcheck.js": "05245e77a0f2",
  "js/rec.js": "06bda7558589",
  "js/markui.js": "11aeb80a6774",
  "js/voice.js": "eb54ed0791ef",
  "js/groupalerts.js": "f48a4b59bdbb",
  "js/groupui.js": "a53f71599374",
  "js/roadbook.js": "fabe1ae91ad2",
  "js/roadbookui.js": "258ac388d23c",
  "js/rbeditui.js": "f396fca776fb",
  "js/rbedit.js": "8d4b2ddadf4d",
  "js/rbgen.js": "a88b14229d57",
  "js/rbosm.js": "96a0e5cea709",
  "js/rbprintui.js": "ab41e6c31130",
  "js/rbprint.js": "dff9510c89a8",
  "js/tulip.js": "647e038eecd6",
  "js/rbnav.js": "38ab9685edce",
  "js/exif.js": "2c5fd508baf2",
  "js/power.js": "4a11ad0d7223",
  "js/speedlimits.js": "1807ceac8b48",
  "js/tripexport.js": "899b6bc3a509",
  "js/trippack.js": "4f19bb10bdaa",
  "js/trippackui.js": "86fa2da05fc9",
  "js/ice.js": "78cda442b1be",
  "js/units.js": "b233e7f18719",
  "js/maint.js": "98f8219d9dc5",
  "js/views/mantenimiento.js": "caf430afee0d",
  "js/workshops.js": "d3c01d5779c6",
  "js/sites.js": "b503f52ef15a",
  "js/sitefiles.js": "7aa6e547e0ae",
  "js/sitesui.js": "f3ec74c061d0",
  "js/maplibs.js": "6322672051ba",
  "js/osmnote.js": "b66fd2b2a904",
  "js/ioverlander.js": "17e39aabe8d2",
  "js/views/datos.js": "1b8db63f8794",
  "js/views/ajustes.js": "08fa1c915d1a",
  "js/datosui.js": "7c4c82cc3f36",
  "js/exportall.js": "dba679e9d4f8",
  "js/outings.js": "f7cb34466a2b",
  "js/outingsui.js": "f355225397ad",
  "js/netui.js": "35b062db36b1",
  "js/views/foro.js": "db0549510389",
  "js/forum.js": "3992a3a78c2e",
  "js/valid.js": "e8280644b32f",
  "js/relief.js": "c2dacaaa6634",
  "js/curves.js": "fad844c4c775",
  "js/paths.js": "dd62a0f24717",
  "js/changelog.js": "b2b346081cfa",
  "CHANGELOG.md": "d470807e50a8",
  "locales/en.json": "26c1f7b75bb0",
  "locales/fr.json": "cce4f2f7c195",
  "locales/de.json": "a25cb673ec29",
  "locales/it.json": "3b7926411515"
};
const HASHES = 'sw-huellas', USED = 'sw-en-uso', PREFIX = 'xeito-overland-v', HASH = 'x-huella';
const scoped = req => new URL(req.url).href.slice(self.registration.scope.length).split(/[?#]/)[0];
const huella = r => r?.headers.get(HASH);
/** La respuesta con la huella de su contenido en una cabecera (si ya la lleva, tal cual): se compara con H o data/huellas.json. */
async function stamped(r) {
  if (huella(r)) return r;
  const body = await r.arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return new Response(body, {headers: {'content-type': r.headers.get('content-type') || '', [HASH]: [...sum].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12)}});
}
/** Idiomas que hay que guardar: el que usa la app o, si aún no lo ha apuntado, el del móvil (al venir de una versión que no lo apuntaba, todos: no se sabe cuál). */
async function langsUsed(updating) {
  const m = await (await caches.open(LANG_CACHE)).match('idioma'), used = m && await m.text();
  if (used) return LANGS.filter(l => l === used);
  if (updating) return LANGS;
  const known = (self.navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()).find(l => l === 'es' || LANGS.includes(l));
  return LANGS.filter(l => l === known);
}
/** Las cachés completas de otras versiones, de la más nueva a la más vieja. */
async function others() {
  const out = [];
  for (const k of (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== C).sort((a, b) => b.slice(PREFIX.length) - a.slice(PREFIX.length))) {
    const o = await caches.open(k);
    if (await o.match(HASHES)) out.push(o);
  }
  return out;
}
/** De esas, la de la versión en uso: la más nueva que llegó a activarse (USED); si ninguna lo dice (versiones de antes), la más vieja. */
async function inUse(olds) {
  for (const o of olds) if (await o.match(USED)) return o;
  return olds.at(-1);
}
// Una versión nueva copia de las cachés de las anteriores lo que no cambió (misma huella; los datos, que se ponen al día
// solos, de la versión en uso) y solo descarga lo demás (A-07). cache: 'no-cache' pregunta al servidor si cambió: al
// instalar no vuelve a bajar lo que acaba de pedir la página. Si algo falla, lo ya bajado se queda y el siguiente intento
// sigue por donde iba.
self.addEventListener('install', e => { e.waitUntil(install()); });
async function install() {
  const c = await caches.open(C), olds = await others(), used = await inUse(olds);
  const add = async u => {
    const data = u.startsWith('data/');
    for (const o of data ? [used, c] : [c, ...olds]) {
      const m = await o?.match(u), r = m && await stamped(m);
      if (r && (data || huella(r) === H[u])) return o === c && huella(m) ? undefined : c.put(u, r);
    }
    const n = await fetch(new Request(u, {cache: 'no-cache'}));
    if (!n.ok) throw new Error(u);
    return c.put(u, await stamped(n));
  };
  // todos, aunque uno falle: lo que llegue ya está para el siguiente intento
  const all = async files => { const bad = (await Promise.allSettled(files.map(add))).find(x => x.status === 'rejected'); if (bad) throw bad.reason; };
  const langs = await langsUsed(olds.length > 0);
  await all([...CORE, ...langs.flatMap(langFiles)]);
  await all((await langsUsed(olds.length > 0)).filter(l => !langs.includes(l)).flatMap(langFiles)); // elegido mientras se instalaba
  await c.put(HASHES, new Response(JSON.stringify(H))); // completa
}
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting(); // el usuario aceptó la actualización
  else if (e.data === 'version') e.ports[0]?.postMessage(VERSION);
  // ¿Está guardado todo para abrirla sin conexión? (Ajustes: «✓ Lista sin conexión»; A-13)
  else if (e.data === 'offline') e.waitUntil(Promise.all([caches.open(C), langsUsed(false)])
    .then(([c, langs]) => Promise.all([...CORE, ...langs.flatMap(langFiles)].map(u => c.match(u, {ignoreSearch: true}))))
    .then(r => e.ports[0]?.postMessage({v: VERSION, missing: r.filter(x => !x).length})));
});
self.addEventListener('activate', e => { e.waitUntil(activate()); });
/**
 * El usuario aceptó: de la versión que se usaba hasta ahora se trae lo que no se debe perder sin conexión: sus datos (más al
 * día que los copiados al descargar esta: regiones de js/regions.js y mapa ligero incluidos) y los textos del idioma, si se
 * cambió con esta ya descargada. Los de idiomas que ya no se usan, no.
 */
async function activate() {
  const c = await caches.open(C), prev = await inUse(await others()), langs = await langsUsed(!!prev);
  await c.put(USED, new Response(C)).catch(() => { /* sin espacio */ });
  const unused = LANGS.filter(l => !langs.includes(l)).map(l => `.${l}.json`);
  const copied = await Promise.allSettled((await prev?.keys() || []).map(async q => {
    const p = scoped(q), data = p.startsWith('data/');
    if (data ? unused.some(x => p.endsWith(x)) : !langs.some(l => p === `locales/${l}.json`)) return;
    const [have, m] = await Promise.all([c.match(q), prev.match(q).then(stamped)]);
    if (!have || data && huella(have) !== huella(m)) await c.put(q, m); // lo que ya está igual no se reescribe: retrasaría la recarga
  }));
  const full = copied.some(x => x.status === 'rejected'); // sin espacio: la anterior se queda, que tiene lo que falta (saved)
  const mine = [C, LANG_CACHE, 'xeito-offline-v1', 'xeito-maps-v1'];
  if (!full) await Promise.all((await caches.keys()).filter(x => !mine.includes(x)).map(x => caches.delete(x)));
  return self.clients.claim();
}
// copia guardada marcada con x-sw-cache, para que la app sepa que no vino de la red (comprobador de conexiones)
const fromCache = r => new Response(r.body, {status: r.status, statusText: r.statusText, headers: [...r.headers, ['x-sw-cache', '1']]});
// Carpetas de datos (base, mapas): cambian sin nueva versión de la app, así que van por red primero.
const inScope = d => new URL(d, self.registration.scope).href, DATA = ['data/', 'maps/'].map(inScope);
// Páginas públicas sueltas: siempre de la red, para que nadie lea una política o unos avisos viejos guardados. Sin red
// se vuelve a la app: instalada no hay botón «atrás» para salir de la página de error.
const PUBLIC = ['avisos/', 'privacidad/'].map(inScope);
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Las teselas de mapas externos no se guardan: sus normas (p. ej. OpenStreetMap) prohíben el uso sin conexión.
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // APIs externas: siempre red
  if (u.pathname.endsWith('.pmtiles')) return; // mapas propios: se leen por rangos o desde su caché (basemap.js)
  if (PUBLIC.some(d => u.href.startsWith(d))) {
    if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => Response.redirect(self.registration.scope)));
    return;
  }
  e.respondWith(DATA.some(d => u.href.startsWith(d)) ? fromNetwork(e) : fromApp(e.request));
});
/** Guarda en la caché de esta versión una respuesta buena, con su huella (sin ella, si es de otra versión de la app: así oldLang no la pide en cada arranque); devuelve la promesa del guardado (o null). */
const keep = (req, r) => {
  if (!r.ok) return null;
  const cp = r.clone(); // ya: luego la página empieza a leer r y no se podría copiar
  const want = H[scoped(req)];
  return Promise.all([caches.open(C), stamped(cp)])
    .then(([c, s]) => c.put(req, want && huella(s) !== want ? new Response(s.body, {headers: {'content-type': s.headers.get('content-type')}}) : s));
};
const put = (req, r) => { keep(req, r); return r; };
// Huellas de los datos publicados (data/huellas.json, 4 KB): GitHub Pages da por cambiados todos los archivos en cada
// publicación, así que preguntar uno a uno los bajaba enteros otra vez (0,5 MB). La misma respuesta vale HASHES_MS: al abrir
// se piden una docena de archivos a la vez. data/pro.json no está en la lista: se edita a mano en GitHub y se pide siempre.
const HASHES_MS = 10000;
let list = {at: 0, p: null, wait: false};
function published() {
  if (!list.p || Date.now() - list.at > HASHES_MS) {
    const l = list = {at: Date.now(), wait: true, p: fetch('data/huellas.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => { l.p = null; return null; }).finally(() => { l.wait = false; })};
  }
  return list.p;
}
/** La copia guardada de un archivo de datos si es igual que la publicada (o undefined: hay que bajarlo). */
async function current(req) {
  const h = published(), r = await caches.open(C).then(c => c.match(req, {ignoreSearch: true}));
  if (!huella(r)) return undefined; // sin copia no hay nada que comparar
  return huella(r) === (await h)?.[scoped(req)] ? r : undefined;
}
// Datos: red primero (solo se baja lo que cambió); sin red, la copia guardada (aquí o en la caché de datos sin conexión). Con la red muy lenta
// (una raya de cobertura, el wifi de un camping), a los SLOW ms se usa la copia guardada para que la app arranque;
// la descarga sigue y la deja guardada para la próxima vez. Las actualizaciones pedidas a propósito (cache
// 'no-store', p. ej. «Actualizar ahora») esperan a la red: la app ya está abierta y ellas ponen su límite. No vale
// 'no-cache': Safari lo pone en todo lo que pide la página al recargarla, y entonces no arrancaría con la red lenta.
// Los SLOW ms cuentan desde que se pidió la lista de huellas, no para cada archivo: la app los pide por tandas y se sumarían.
const SLOW = 3000;
const slowLeft = () => list.wait ? Math.max(0, SLOW - (Date.now() - list.at)) : SLOW;
const fromNetwork = e => new Promise(resolve => {
  const req = e.request;
  let done = false;
  let timer;
  const end = r => { if (!done && r) { done = true; clearTimeout(timer); resolve(r); } };
  const saved = () => caches.open(C).then(c => c.match(req, {ignoreSearch: true})).then(r => r || caches.match(req, {ignoreSearch: true})).then(r => r && fromCache(r));
  let saving = null;
  const net = current(req).catch(() => undefined).then(have => have || fetch(req, {cache: 'no-cache'}).then(r => { saving = keep(req, r); return r; }));
  e.waitUntil(net.then(() => saving).catch(() => {})); // que el service worker siga vivo hasta guardar la descarga entera
  net.then(end, () => saved().then(r => end(r || Response.error())));
  if (req.cache !== 'no-store') timer = setTimeout(() => saved().then(end), slowLeft());
});
/** ¿Son los textos de un idioma de la versión anterior? (los trajo activate(): se eligió ese idioma con esta ya descargada) */
const oldLang = (req, r) => { const p = scoped(req); return p.startsWith('locales/') && !!huella(r) && huella(r) !== H[p]; };
/** Los de esta versión, que se guardan; sin red, o si tarda más de SLOW ms, valen los anteriores (lo nuevo sale en español). */
const newLang = (req, old) => Promise.race([fetch(req, {cache: 'no-cache'}).then(r => r.ok ? put(req, r) : old).catch(() => old), new Promise(res => { setTimeout(() => res(old), SLOW); })]);
// App: solo de la caché de ESTA versión (no de la de una versión nueva que espera), red si falta algo.
const fromApp = req => caches.open(C).then(c => c.match(req, {ignoreSearch: true}))
  .then(r => !r ? fetch(req).then(r => put(req, r)) : oldLang(req, r) ? newLang(req, r) : r)
  .catch(() => req.mode === 'navigate' ? caches.open(C).then(c => c.match('index.html')).then(r => r || Response.error()) : Response.error());
