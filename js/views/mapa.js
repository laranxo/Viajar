// Mapa con capas a elegir, buscador de lugares, planificador por paradas y GPX para OsmAnd.
// Fondos, búsqueda y rutas necesitan conexión; lo demás funciona sin ella.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, scn, journal, cname, allPlaces, save, newScenario, isEurope} from '../model.js';
import {daysOf, entriesOf} from '../journal.js';
import {trackPoints, trackSegments, pointText, TRACK_LAYER, OLD_TRACK_LAYER, mapFocus} from '../track.js';
import {compute, fuelEur} from '../calc.js';
import {legKey, cachedRoute, findFerry, nearestCountry, fuelPoints, ROAD_FACTOR} from '../geo.js';
import {routePair, searchPlaces, reverseGeocode, AVOID} from '../online.js';
import {toGpx, parseGeo} from '../gpx.js';
import {getWorld, loadWorld} from '../mapsvg.js';
import {options} from '../components.js';
import {on, commit, render} from '../events.js';
import {logNet} from '../netlog.js';
import {mapIndex, savedMaps, downloadMap, removeMap, ownBaseLayer} from '../basemap.js';
import {zoneIndex, savedZones, saveZone, removeZone, loadZone, routeZones} from '../offline.js';
import {SITE_CATS} from '../sites.js';
import {fuelName} from '../vehicles.js';
import {sitesOnRoute, siteFilters, siteRow, sitesStatus, sitePopup, mapSites} from '../sitesui.js';
import {$, esc, fmt, sum, today, uid, toast, sleep, download, shortName} from '../util.js';
import {eur} from '../money.js';

const BASES = {
  'Callejero (OpenStreetMap)': ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© colaboradores de OpenStreetMap', 19],
  'Relieve (OpenTopoMap)': ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenStreetMap, SRTM · estilo © OpenTopoMap (CC-BY-SA)', 17],
  'Satélite (Esri World Imagery)': ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imágenes © Esri, Maxar, Earthstar Geographics', 19]
};
const SITES_LAYER = 'Sitios útiles (OpenStreetMap)';
const OFFLINE_BASE = 'Sin conexión (solo fronteras)', OWN_BASE = 'Mapa propio (OpenStreetMap, sin conexión)';
const LAYERS = ['Ruta del escenario', 'Ruta planificada', 'Lugares (ciudades, puertos, fronteras)', 'Ferris', 'Estado de fronteras', 'Precio del combustible por país', 'Repostajes simulados', 'Capas importadas (GPX/KML)', 'Gasolineras conocidas (Sáhara, Mauritania)', 'Carreteras y poblaciones (zonas guardadas)', TRACK_LAYER, SITES_LAYER];
const DEFAULT_LAYERS = [0, 1, 2, 4, 6, 7, 8, 9, 10, 11].map(i => LAYERS[i]);
const COLORS = {real: '#b5179e', route: '#c4621d', plan: '#7b2cbf', ferry: '#2b6cb0', open: '#2e7d4f', closed: '#b3261e', refuel: '#e8a23a', user: '#0f766e', city: '#2b2a26'};

let map = null, results = [];
const plan = () => (S.plan ??= {stops: [], legs: [], engine: 'osrm'});

export function view() {
  const P = plan();
  const legs = P.legs.filter(Boolean);
  return html`<h1>Mapa y planificador</h1>
  <div class="card">
    <form class="srch" data-sub="search"><input id="q" placeholder="Buscar lugar, ciudad, puerto, frontera…" aria-label="Buscar lugar"><button class="pri">Buscar</button></form>
    <ul class="res" id="qres"></ul>
    <p class="small muted">También puedes tocar el mapa para añadir un punto. La búsqueda usa Nominatim (OpenStreetMap) con conexión; sin conexión busca en los lugares guardados. ${hq('mapa.buscar')}</p>
  </div>
  <div id="lmap"></div>
  <p class="small">${[['route', 'ruta del escenario'], ['plan', 'ruta planificada'], ['ferry', 'ferris'], ['open', 'frontera abierta'], ['closed', 'cerrada'], ['refuel', 'repostaje'], ['real', 'ruta recorrida']].map(([k, t]) => html`<span class="lg" style="background:${COLORS[k]}"></span>${t} `)} ${hq('mapa.leyenda')} ${hq('mapa.mapa')}</p>
  ${sitesCard()}
  <h2>Paradas de la ruta planificada ${hq('mapa.paradas')}</h2>
  ${P.stops.length ? html`<ol class="stops">${P.stops.map((s, i) => html`<li><span>${s.name} <span class="small muted">(${cname(s.country)})${P.legs[i] ? ` → ${fmt(P.legs[i].km)} km, ${fmt(P.legs[i].hours, 1)} h` : ''}</span></span>
    <span><button class="sm" data-act="stopUp" data-i="${i}" aria-label="Subir parada">↑</button> <button class="sm" data-act="stopDel" data-i="${i}" aria-label="Quitar parada">✕</button></span></li>`)}</ol>`
    : html`<p class="muted">Busca o toca el mapa para añadir la salida, paradas y destino.</p>`}
  <div class="card row">
    <div><label for="eng">Motor de rutas</label><select id="eng" data-ch="engine">${options([['osrm', 'OSRM (coche, sin clave)'], ['ors', 'OpenRouteService (camión o turismo según tu vehículo)']], P.engine)}</select></div>
    <div><label for="avd">Evitar</label><select id="avd" data-ch="avoid">${options(Object.entries(AVOID), P.avoid || '')}</select></div>
    <button class="pri" data-act="planCalc">Calcular ruta</button><button data-act="planSave">Guardar como escenario</button><button data-act="planClear">Vaciar</button>${hq('mapa.motor', true)}
  </div>
  ${P.engine === 'ors' && !S.settings.orsKey ? html`<div class="warn small">OpenRouteService necesita tu clave gratuita de OpenRouteService: pégala en <a href="#ajustes">Ajustes</a>.</div>` : ''}
  ${legs.length ? html`<p><b>${fmt(sum(legs.map(l => l.km)))} km · ${fmt(sum(legs.map(l => l.hours)), 1)} h de conducción</b> <span class="small muted">(${legs[0].engine}${P.avoid ? `, evitando ${AVOID[P.avoid].toLowerCase()}` : ''}; horas de coche, tu vehículo puede ir más lento)</span></p>` : ''}
  <h2>Mapa propio sin conexión ${hq('mapa.propio')}</h2>
  <div class="card">
    <p class="small">Mapa detallado de OpenStreetMap por país, publicado con la app: con conexión se ve sin descargar; descárgalo antes de salir para tenerlo sin cobertura. Es la capa «${OWN_BASE}».</p>
    <ul class="stops dl" id="ownmaps"><li class="muted">Cargando mapas…</li></ul>
  </div>
  <h2>Mapas sin conexión por zonas ${hq('mapa.zonas')}</h2>
  <div class="card">
    <p class="small">Guarda en el móvil las carreteras principales y poblaciones de cada zona (Natural Earth, dominio público). Se ven en la capa «Carreteras y poblaciones» sobre el mapa de fronteras, sin cobertura.</p>
    <ul class="stops dl" id="zones"><li class="muted">Cargando zonas…</li></ul>
    <div class="row"><button data-act="zonesRoute">Guardar las zonas de mi ruta</button></div>
    <p class="small muted">Para navegar con detalle de calles y pistas sin conexión usa OsmAnd: descarga allí los mapas de cada país (Menú → Descargar mapas) e importa el GPX de tu ruta. OpenStreetMap no permite descargar sus teselas para usarlas sin conexión desde otras apps.</p>
  </div>
  <h2>OsmAnd y archivos GPX ${hq('mapa.gpx')}</h2>
  <div class="card">
    <div class="row"><button data-act="gpxScenario">Exportar escenario activo a GPX</button><button data-act="gpxPlan">Exportar ruta planificada a GPX</button>
      <label class="btn" for="gpxIn">Importar GPX o KML</label><input type="file" id="gpxIn" data-ch="gpxImport" accept=".gpx,.kml,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden></div>
    <p class="small muted">El GPX lleva la ruta y los puntos clave (repostajes, fronteras, ferris). Ábrelo con OsmAnd (Mis lugares → Pistas → Importar, o «Abrir con» desde Descargas) y navega con sus mapas sin conexión. Desde OsmAnd puedes exportar favoritos o pistas en GPX e importarlos aquí como capa.</p>
    ${S.layers.length ? html`<p class="small">Capas importadas: ${S.layers.map((l, i) => html`${l.name} (${l.pts.length} puntos, ${l.lines.length} líneas) <button class="sm" data-act="layerDel" data-i="${i}" aria-label="Quitar capa">✕</button> `)}</p>` : ''}
  </div>`;
}

/** Sitios útiles a lo largo de la ruta del escenario: filtros, descarga y lista por tramo. */
function sitesCard() {
  const R = compute(scn());
  if (!R.legs.length) return '';
  const byLeg = sitesOnRoute(R.legs), n = byLeg.reduce((a, l) => a + l.length, 0);
  return html`<h2>Sitios útiles en la ruta ${hq('mapa.sitios')}</h2>
  ${askForum('dormir')}
  <div class="card">
    ${siteFilters()}
    ${sitesStatus()}
    ${n ? R.legs.map((r, k) => byLeg[k].length ? html`<details><summary>${r.A.name} → ${r.B.name} <span class="small muted">· ${byLeg[k].length}</span></summary>
      <ul class="stops dl">${byLeg[k].map(x => siteRow(x, x.along))}</ul></details>` : '') : ''}
    <p class="small muted">Datos de OpenStreetMap (ODbL), que pone cualquiera: compruébalos. «No cabe» sale solo si OpenStreetMap lo indica (altura o largo máximos, autocaravanas o pesados no admitidos), y casi nunca lo hace. Se ven en el mapa en la capa «${SITES_LAYER}».</p>
  </div>`;
}

/* ---------- Leaflet ---------- */
const popupPlace = p => `<b>${esc(p.name)}</b><br>${esc(cname(p.country))} · ${esc(p.type)}<br><a href="geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}">Abrir en OsmAnd / app de mapas</a><br>` +
  `<button class="sm" data-act="stopAdd" data-lat="${p.lat}" data-lon="${p.lon}" data-n="${esc(p.name)}" data-c="${esc(p.country)}">Añadir a la ruta planificada</button>`;
const toLatLng = coords => coords.map(([lon, lat]) => [lat, lon]);
const dot = (L, lat, lon, color, r = 5) => L.circleMarker([lat, lon], {radius: r, color: '#fff', weight: 1.5, fillColor: color, fillOpacity: .95});
const polygons = (iso, fn) => getWorld().filter(c => c.iso === iso || !iso).forEach(c => c.p.forEach(poly => {
  const ll = []; for (let i = 0; i < poly.length; i += 2) ll.push([poly[i + 1], poly[i]]); fn(ll, c);
}));

function buildLayers(L) {
  const R = compute(scn()), P = plan();
  const g = Object.fromEntries(LAYERS.map(n => [n, L.layerGroup()]));
  const [route, planned, places, ferries, borders, fuel, refuels, user, stations, offline, real, sites] = LAYERS.map(n => g[n]);
  mapSites(R.legs).forEach(s => sites.addLayer(dot(L, s.lat, s.lon, SITE_CATS[s.cat].color, 5).bindPopup(sitePopup(s))));
  drawTrack(L, real);
  drawSavedZones(L, offline);
  fuelPoints().forEach(p => stations.addLayer(dot(L, p.lat, p.lon, p.diesel === 'sí' ? COLORS.refuel : '#8a8577', 5)
    .bindPopup(html`<b>⛽ ${p.name}</b><br>Gasóleo: ${p.diesel}${p.approx ? ' · posición aproximada' : ''}<br>${p.notes}<br><span class="small">${p.source_name} (${p.consulted})</span>`.toString())));
  R.legs.forEach(r => {
    const o = cachedRoute(r.l), ferry = r.l.terrain === 'ferry';
    route.addLayer(L.polyline(o?.geom ? toLatLng(o.geom) : [[r.A.lat, r.A.lon], [r.B.lat, r.B.lon]], {color: ferry ? COLORS.ferry : COLORS.route, weight: 4, dashArray: ferry || !o ? '6 6' : null})
      .bindTooltip(`${r.A.name} → ${r.B.name} · ${fmt(r.km)} km`));
  });
  P.legs.forEach(l => { if (l?.geom) planned.addLayer(L.polyline(toLatLng(l.geom), {color: COLORS.plan, weight: 5})); });
  P.stops.forEach((s, i) => planned.addLayer(dot(L, s.lat, s.lon, COLORS.plan, 8).bindTooltip(`${i + 1}. ${s.name}`)));
  allPlaces().forEach(p => places.addLayer(dot(L, p.lat, p.lon, p.type === 'puerto' ? COLORS.ferry : p.type === 'frontera' ? COLORS.open : COLORS.city, p.type === 'frontera' ? 6 : 5).bindPopup(popupPlace(p))));
  DB.ferries.forEach(f => {
    const a = allPlaces().find(p => p.id === f.from), b = allPlaces().find(p => p.id === f.to); if (!a || !b) return;
    ferries.addLayer(L.polyline([[a.lat, a.lon], [b.lat, b.lon]], {color: COLORS.ferry, weight: 2, dashArray: '4 6'})
      .bindPopup(`<b>${esc(a.name)} ⇄ ${esc(b.name)}</b><br>${esc(f.operators)}<br>${f.hours ? fmt(f.hours, 1) + ' h · ' : ''}${esc(f.frequency)}<br>Autocaravana: ${f.price_camper_from_eur ? 'desde ' + eur(f.price_camper_from_eur) : 'pendiente'}`));
  });
  DB.borders.forEach(b => {
    const p = allPlaces().find(x => x.type === 'frontera' && (x.country === b.a || x.country === b.b) && b.name.toLowerCase().includes(x.name.split(' ')[0].toLowerCase()));
    if (p) borders.addLayer(L.circleMarker([p.lat, p.lon], {radius: 10, color: b.status === 'abierta' ? COLORS.open : COLORS.closed, weight: 3, fillOpacity: 0}).bindPopup(`<b>${esc(b.name)}</b>: ${esc(b.status)}<br>${esc(b.notes)}`));
  });
  const prices = {};
  Object.keys(DB.countries).forEach(c => { const pl = allPlaces().find(p => p.country === c && p.region !== 'sahara'); if (pl) { const d = fuelEur(pl); if (d.flag !== 'supuesto') prices[c] = d.eur; } });
  const max = Math.max(...Object.values(prices), 0.01);
  Object.entries(prices).forEach(([c, e]) => polygons(c, ll => fuel.addLayer(L.polygon(ll, {weight: 0, fillColor: `hsl(${120 - 120 * e / max},65%,45%)`, fillOpacity: .4}).bindTooltip(`${cname(c)}: ${fuelName(S.vehicle)} por litro ${eur(e, 2, c)}`, {sticky: true}))));
  R.refuels.forEach(x => refuels.addLayer(dot(L, x.place.lat, x.place.lon, COLORS.refuel, 7).bindTooltip(`Repostar ${fmt(x.liters)} l en ${x.place.name} (${eur(x.eur, 0, x.country)})`)));
  S.layers.forEach(ly => {
    ly.lines.forEach(l => user.addLayer(L.polyline(toLatLng(l), {color: COLORS.user, weight: 3}).bindTooltip(ly.name)));
    ly.pts.forEach(p => user.addLayer(dot(L, p.lat, p.lon, COLORS.user).bindPopup(popupPlace({name: p.name || ly.name, lat: p.lat, lon: p.lon, country: nearestCountry(p.lat, p.lon), type: 'importado'}))));
  });
  return g;
}

const RF = fmt(ROAD_FACTOR, 2);
const HOW = {carretera: 'por carretera (OSRM)', estimado: `sin trazar: línea recta × ${RF} (estimado)`, dudoso: `dato dudoso: la carretera da un rodeo poco creíble; línea recta × ${RF}`, ferri: 'en ferri (línea recta)'};
/** Ruta realmente recorrida con el diario activo: carretera trazada (continua) o línea recta (discontinua); pernoctas grandes, apuntes pequeños. */
function drawTrack(L, group) {
  const J = journal(), pts = trackPoints(entriesOf(J.id), daysOf(J.id));
  trackSegments(pts, S.live.track).forEach(s => group.addLayer(
    L.polyline(s.how === 'carretera' ? toLatLng(s.road.geom) : [[s.a.lat, s.a.lon], [s.b.lat, s.b.lon]], {color: COLORS.real, weight: 4, opacity: .85, dashArray: s.how === 'carretera' ? null : '6 6'})
      .bindTooltip(`${s.a.date} → ${s.b.date} · ${fmt(s.km)} km ${HOW[s.how]}`)));
  pts.forEach(p => { const t = pointText(p, S.settings);
    group.addLayer(dot(L, p.lat, p.lon, COLORS.real, p.kind === 'noche' ? 7 : 4).bindPopup(`<b>${esc(t.name)}</b>${t.desc ? `<br>${esc(t.desc)}` : ''}`)); });
}

export async function after() {
  const el = $('#lmap'), L = window.L;
  if (!el) return;
  if (!L) { el.innerHTML = '<p class="muted" style="padding:12px">Mapa no disponible.</p>'; return; }
  fillZones();
  fillMaps();
  await loadWorld();
  const idx = await mapIndex(), mine = idx ? await savedMaps() : [], own = idx ? await ownBaseLayer(L, idx) : null;
  if (!el.isConnected) return; // se cambió de pantalla mientras se preparaba
  map?.remove();
  map = L.map(el, {preferCanvas: true});
  const bases = Object.fromEntries(Object.entries(BASES).map(([n, [url, attribution, maxZoom]]) => [n, L.tileLayer(url, {attribution, maxZoom, subdomains: 'abc'})]));
  // comprobador de conexiones: una anotación por visita al mapa (la primera tesela que carga o falla)
  let logged = false;
  Object.values(bases).forEach(b => b.on?.('tileload tileerror', ev => {
    if (logged || !navigator.onLine) return; logged = true;
    logNet(S.live, 'tiles', ev.type === 'tileload', 'no cargan las teselas'); save();
  }));
  if (own) bases[OWN_BASE] = own;
  bases[OFFLINE_BASE] = L.layerGroup();
  polygons(null, ll => bases[OFFLINE_BASE].addLayer(L.polygon(ll, {weight: .7, color: '#9a8f7a', fillColor: '#ece3cf', fillOpacity: 1})));
  const chosen = bases[S.settings.mapBase] && (navigator.onLine || [OWN_BASE, OFFLINE_BASE].includes(S.settings.mapBase)) ? S.settings.mapBase
    : idx && (navigator.onLine || mine.length) ? OWN_BASE : navigator.onLine ? Object.keys(BASES)[0] : OFFLINE_BASE;
  if (!navigator.onLine && chosen !== OFFLINE_BASE) {
    // sin conexión con un mapa de teselas: fronteras debajo, para que las teselas no guardadas no queden en gris
    map.createPane('bg').style.zIndex = 150;
    polygons(null, ll => L.polygon(ll, {pane: 'bg', weight: .7, color: '#9a8f7a', fillColor: '#ece3cf', fillOpacity: 1, interactive: false}).addTo(map));
  }
  bases[chosen].addTo(map);
  // capas que no existían cuando guardaste tu elección: se ven si van por defecto
  const known = S.settings.mapLayersAll || LAYERS.filter(n => n !== SITES_LAYER);
  const layers = buildLayers(L), visible = (S.settings.mapLayers || DEFAULT_LAYERS).map(n => n === OLD_TRACK_LAYER ? TRACK_LAYER : n)
    .concat(DEFAULT_LAYERS.filter(n => !known.includes(n)));
  Object.entries(layers).forEach(([n, l]) => { if (visible.includes(n)) l.addTo(map); });
  L.control.layers(bases, layers).addTo(map);
  L.control.scale({imperial: false}).addTo(map);
  map.on('baselayerchange', e => { S.settings.mapBase = e.name; save(); });
  map.on('overlayadd overlayremove', () => { S.settings.mapLayers = LAYERS.filter(n => map.hasLayer(layers[n])); S.settings.mapLayersAll = LAYERS; save(); });
  const group = (...names) => L.featureGroup(names.flatMap(n => layers[n].getLayers())).getBounds();
  let bounds = mapFocus.track ? group(TRACK_LAYER) : group(LAYERS[0], LAYERS[1]);
  if (!bounds.isValid()) bounds = group(TRACK_LAYER); // sin escenario ni plan: la ruta recorrida
  mapFocus.track = false;
  if (bounds.isValid()) map.fitBounds(bounds, {padding: [20, 20]}); else map.setView([30, 2], 4);
  map.on('click', e => {
    const lat = +e.latlng.lat.toFixed(5), lon = +e.latlng.lng.toFixed(5);
    L.popup().setLatLng(e.latlng).setContent(`<b>${lat}, ${lon}</b><br><button class="sm" data-act="stopAdd" data-lat="${lat}" data-lon="${lon}" data-n="" data-c="">Añadir a la ruta planificada</button><br><a href="geo:${lat},${lon}?q=${lat},${lon}">Abrir en OsmAnd</a>`).openOn(map);
  });
}
/** Pinta las carreteras y poblaciones de las zonas guardadas. */
async function drawSavedZones(L, group) {
  const index = await zoneIndex();
  for (const z of index.filter(z => savedZones().includes(z.zone))) {
    const pack = await loadZone(z.file);
    if (!pack) continue;
    pack.roads.forEach(([cls, pts]) => group.addLayer(L.polyline(pts.map(([x, y]) => [y, x]), {color: cls === 1 ? '#b5651d' : cls === 2 ? '#8a6d3b' : '#a99f8a', weight: cls === 1 ? 2.5 : 1.5, dashArray: cls === 3 ? '3 4' : null, interactive: false})));
    pack.towns.forEach(([n, x, y, pop]) => group.addLayer(L.circleMarker([y, x], {radius: pop > 500000 ? 5 : 3, color: '#2b2a26', weight: 1, fillOpacity: .9}).bindTooltip(n, {permanent: pop > 200000, direction: 'right', className: 'town'})));
  }
}

/** Lista de mapas propios por país con su estado (se rellena tras dibujar). */
async function fillMaps() {
  const box = $('#ownmaps');
  if (!box) return;
  const idx = await mapIndex();
  if (!idx) { box.innerHTML = String(html`<li class="muted">Aún no hay mapas publicados${navigator.onLine ? '' : ' o no hay conexión para consultarlos'}.</li>`); return; }
  // mapas guardados que ya no se publican (p. ej. un país que ahora va en zonas): se liberan
  for (const c of await savedMaps()) if (!idx.countries[c]) await removeMap({file: c + '.pmtiles'});
  const mine = await savedMaps(), R = compute(scn());
  const inRoute = ([c, m]) => R.visited.includes(m.country || c);
  const list = Object.entries(idx.countries).sort((a, b) => inRoute(b) - inRoute(a)); // primero los de tu ruta
  box.innerHTML = String(html`${list.map(([c, m]) => { const on = mine.includes(c), where = m.name.match(/\((.*)\)/)?.[1];
    return html`<li><span><b>${shortName(m.name)}</b>${inRoute([c, m]) ? html` <span class="st">en tu ruta</span>` : ''}<br>
      <span class="small muted">${fmt(m.bytes / 1e6)} MB · zoom ${m.maxzoom}${where ? ` · ${where}` : ''}</span><span class="small" id="mp_${c}"></span></span>
      <button class="sm ${on ? '' : 'pri'}" data-act="${on ? 'mapDel' : 'mapGet'}" data-c="${c}">${on ? '✓ Quitar' : 'Descargar'}</button></li>`; })}
    <li class="small muted">Copia del ${idx.build.replace(/(\d{4})(\d\d)(\d\d)/, '$3-$2-$1')} · ${idx.source} · ${idx.license}</li>`);
}

/** Sección de zonas sin conexión (se rellena tras dibujar). */
async function fillZones() {
  const box = $('#zones');
  if (!box) return;
  const index = await zoneIndex(), R = compute(scn()), mine = routeZones(index, R.visited).map(z => z.zone);
  box.innerHTML = String(html`${index.map(z => { const on = savedZones().includes(z.zone);
    return html`<li><span><b>${z.name}</b> <span class="small muted">${fmt(z.bytes / 1024)} KB · ${z.roads} carreteras · ${z.towns} poblaciones${mine.includes(z.zone) ? ' · en tu ruta' : ''}</span></span>
      <button class="sm ${on ? '' : 'pri'}" data-act="${on ? 'zoneDel' : 'zoneSave'}" data-z="${z.zone}">${on ? '✓ Guardada · quitar' : 'Guardar'}</button></li>`; })}`);
}

export function leave() { map?.remove(); map = null; }

/* ---------- Acciones ---------- */
async function addStop(lat, lon, name, cc) {
  if (!name || !DB.countries[cc]) {
    let r = {cc: nearestCountry(lat, lon), name: ''};
    if (navigator.onLine) { try { r = await reverseGeocode(lat, lon); } catch { /* respaldo sin conexión */ } }
    name ||= r.name || `${lat}, ${lon}`;
    cc = DB.countries[r.cc] ? r.cc : DB.countries[cc] ? cc : nearestCountry(lat, lon);
  }
  const P = plan(); P.stops.push({name: name.split(',')[0], lat, lon, country: cc}); P.legs = [];
  toast('Añadido: ' + name.split(',')[0]);
  return commit();
}
on('submit', 'search', async () => {
  const q = $('#q').value.trim(), ul = $('#qres'); if (!q) return;
  ul.innerHTML = '<li class="muted">Buscando…</li>';
  results = [];
  if (navigator.onLine) { try { results = await searchPlaces(q); } catch { toast('Búsqueda en línea no disponible; busco en lugares guardados.'); } }
  if (!results.length) { const k = q.toLowerCase(); results = allPlaces().filter(p => p.name.toLowerCase().includes(k)).map(p => ({name: `${p.name}, ${cname(p.country)}`, short: p.name, lat: p.lat, lon: p.lon, country: p.country})); }
  ul.innerHTML = String(results.length ? html`${results.map((r, i) => html`<li><span>${r.name}</span><span><button class="sm" data-act="resultSee" data-i="${i}">Ver</button> <button class="sm pri" data-act="resultAdd" data-i="${i}">Añadir a la ruta</button></span></li>`)}` : html`<li class="muted">Sin resultados.</li>`);
});
on('click', 'resultAdd', el => { const r = results[+el.dataset.i]; return addStop(r.lat, r.lon, r.short, r.country); });
on('click', 'resultSee', el => { const r = results[+el.dataset.i]; map?.setView([r.lat, r.lon], 12); });
on('click', 'stopAdd', el => { map?.closePopup(); return addStop(+el.dataset.lat, +el.dataset.lon, el.dataset.n, el.dataset.c); });
on('click', 'stopDel', el => { const P = plan(); P.stops.splice(+el.dataset.i, 1); P.legs = []; return commit(); });
on('click', 'stopUp', el => { const P = plan(), i = +el.dataset.i; if (i > 0) { [P.stops[i - 1], P.stops[i]] = [P.stops[i], P.stops[i - 1]]; P.legs = []; } return commit(); });
on('click', 'planClear', () => { S.plan = null; return commit(); });
on('change', 'avoid', el => { plan().avoid = el.value; plan().legs = []; return commit(); });
on('change', 'engine', el => { plan().engine = el.value; plan().legs = []; return commit(); });
on('click', 'planCalc', async () => {
  const P = plan();
  if (P.stops.length < 2) return toast('Añade al menos salida y destino.');
  if (!navigator.onLine) return toast('Calcular la ruta necesita conexión.');
  if (P.engine === 'ors' && !S.settings.orsKey) return toast('Para OpenRouteService pega tu clave de OpenRouteService en Ajustes.');
  P.legs = [];
  for (let i = 0; i < P.stops.length - 1; i++) {
    toast(`Calculando tramo ${i + 1} de ${P.stops.length - 1}`);
    try { P.legs.push(await routePair(P.stops[i], P.stops[i + 1], P.engine, P.avoid)); }
    catch (e) { P.legs.push(null); toast(`Tramo ${i + 1}: ${e.message}. Puede ser un ferri o no haber carretera.`); }
    await sleep(1100);
  }
  return commit();
});
on('click', 'planSave', () => {
  const P = plan(); if (P.stops.length < 2) return toast('Faltan paradas.');
  const ids = P.stops.map(s => {
    let p = allPlaces().find(x => Math.abs(x.lat - s.lat) < 0.01 && Math.abs(x.lon - s.lon) < 0.01);
    if (!p) { p = {id: 'U_' + uid(), name: s.name, country: s.country, lat: s.lat, lon: s.lon, type: 'usuario', region: ''}; S.customPlaces.push(p); }
    return p.id;
  });
  const sc = {...newScenario(null), name: `${P.stops[0].name} → ${P.stops.at(-1).name}`, legs: [], days: {}};
  ids.slice(1).forEach((b, i) => {
    const a = ids[i], l = {a, b, terrain: findFerry(a, b) ? 'ferry' : 'convencional', km: null, toll: null, ferryEur: null};
    if (P.legs[i]) S.live.osrm[legKey(l)] = {...P.legs[i], date: today()};
    sc.legs.push(l);
    [P.stops[i].country, P.stops[i + 1].country].forEach(c => { if (DB.countries[c] && !isEurope(c)) sc.days[c] ??= 7; });
  });
  S.scenarios.push(sc); S.active = sc.id;
  toast('Escenario creado. Revisa tipos de tramo y días en Ruta.');
  location.hash = '#ruta';
  return commit();
});
on('click', 'gpxScenario', () => {
  const sc = scn(), R = compute(sc), lines = [], pts = [], seen = new Set();
  R.legs.forEach(r => {
    if (r.l.terrain === 'ferry') { pts.push({lat: r.A.lat, lon: r.A.lon, name: 'Ferri a ' + r.B.name, desc: r.ferry?.operators || ''}); return; }
    const o = cachedRoute(r.l); lines.push(o?.geom || [[r.A.lon, r.A.lat], [r.B.lon, r.B.lat]]);
    [r.A, r.B].forEach(p => { if (!seen.has(p.id)) { seen.add(p.id); pts.push({lat: p.lat, lon: p.lon, name: p.name, desc: p.type}); } });
  });
  R.refuels.forEach(x => pts.push({lat: x.place.lat, lon: x.place.lon, name: `Repostar ${Math.round(x.liters)} l`, desc: x.place.name}));
  download(sc.name.replace(/[^\w\- ]+/g, '').slice(0, 60) + '.gpx', toGpx(sc.name, lines, pts), 'application/gpx+xml');
});
on('click', 'gpxPlan', () => {
  const P = plan(); if (!P.stops.length) return toast('No hay ruta planificada.');
  download('ruta-planificada.gpx', toGpx('Ruta planificada', P.legs.filter(Boolean).map(l => l.geom), P.stops.map((s, i) => ({lat: s.lat, lon: s.lon, name: `${i + 1}. ${s.name}`}))), 'application/gpx+xml');
});
on('change', 'gpxImport', async el => {
  const f = el.files[0]; if (!f) return;
  const {pts, lines} = parseGeo(await f.text());
  if (!pts.length && !lines.length) return toast('No he encontrado puntos ni líneas en el archivo.');
  S.layers.push({name: f.name, pts, lines});
  toast(`Importado: ${pts.length} puntos y ${lines.length} líneas.`);
  return commit();
});
on('click', 'layerDel', el => { S.layers.splice(+el.dataset.i, 1); return commit(); });

const zoneByCode = async c => (await zoneIndex()).find(z => z.zone === c);
on('click', 'zoneSave', async el => { const z = await zoneByCode(el.dataset.z); try { await saveZone(z); toast(`${z.name} guardada para usar sin conexión.`); } catch { toast('Sin conexión: no se pudo guardar.'); } render(); });
on('click', 'zoneDel', async el => { await removeZone(await zoneByCode(el.dataset.z)); render(); });
on('click', 'zonesRoute', async () => {
  const zs = routeZones(await zoneIndex(), compute(scn()).visited).filter(z => !savedZones().includes(z.zone));
  try { for (const z of zs) await saveZone(z); toast(zs.length ? `Guardadas: ${zs.map(z => z.name).join(', ')}.` : 'Las zonas de tu ruta ya estaban guardadas.'); } catch { toast('Sin conexión: no se pudo guardar.'); }
  render();
});

/* ---------- Mapa propio ---------- */
const mapInfo = async c => (await mapIndex())?.countries[c];
on('click', 'mapGet', async el => {
  const info = await mapInfo(el.dataset.c), out = $('#mp_' + el.dataset.c);
  if (!info) return toast('Mapa no disponible.');
  el.disabled = true;
  try {
    await downloadMap(info, p => { if (out) out.textContent = ` · ${Math.round(p * 100)} %`; });
    toast(`${info.name}: mapa guardado en el móvil.`);
  } catch (e) { toast('No se pudo descargar: ' + e.message); }
  render();
});
on('click', 'mapDel', async el => { const info = await mapInfo(el.dataset.c); if (info) await removeMap(info); render(); });
