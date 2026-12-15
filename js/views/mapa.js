// Mapa con capas a elegir, buscador de lugares, planificador por paradas y GPX para OsmAnd.
// Fondos, búsqueda y rutas necesitan conexión; lo demás funciona sin ella.
import {html, th} from '../html.js';
import {t, has} from '../i18n.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, scn, journal, cname, allPlaces, place, ensurePlace, save, newScenario, isEurope} from '../model.js';
import {daysOf, entriesOf} from '../journal.js';
import {trackPoints, trackSegments, pointText, TRACK_LAYER, mapFocus} from '../track.js';
import {compute, fuelEur} from '../calc.js';
import {legKey, cachedRoute, movePlace, findFerry, nearestCountry, fuelPoints, ROAD_FACTOR} from '../geo.js';
import {routePair, findPlaces, reverseGeocode, AVOID} from '../online.js';
import {toGpx, parseGeo} from '../gpx.js';
import {getWorld, loadWorld} from '../mapsvg.js';
import {twoFingerOptions, twoFingerHint} from '../twofinger.js';
import {options, actionBar} from '../components.js';
import {on, commit, commitData, render} from '../events.js';
import {logNet} from '../netlog.js';
import {mapIndex, savedMaps, downloadMap, removeMap, ownBaseLayer, reliefLayer} from '../basemap.js';
import {zoneIndex, savedZones, saveZone, removeZone, loadZone, routeZones} from '../offline.js';
import {SITE_CATS} from '../sites.js';
import {fuelName} from '../vehicles.js';
import {sitesOnRoute, siteFilters, siteRow, sitesStatus, sitePopup, mapSites} from '../sitesui.js';
import {$, esc, fmt, fdate, list, sum, today, toast, sleep, download, shortName, geoUrl} from '../util.js';
import {eur} from '../money.js';

// Fondos y capas van por identificador (es lo que se guarda en Ajustes); su nombre, en locales/: map.base.* y map.layer.*.
/** Fondos con teselas en línea: [dirección, atribución, zoom máximo]. Las atribuciones van tal cual (son legales). */
const BASES = {
  osm: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© colaboradores de OpenStreetMap', 19], // i18n: no (atribución)
  topo: ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenStreetMap, SRTM · estilo © OpenTopoMap (CC-BY-SA)', 17], // i18n: no
  sat: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imágenes © Esri, Maxar, Earthstar Geographics', 19] // i18n: no
};
const SITES_LAYER = 'sites', OFFLINE_BASE = 'offline', OWN_BASE = 'own', RELIEF_LAYER = 'relief';
const LAYERS = ['route', 'plan', 'places', 'ferries', 'borders', 'fuel', 'refuels', 'imported', 'stations', 'zones', TRACK_LAYER, SITES_LAYER, RELIEF_LAYER];
const DEFAULT_LAYERS = LAYERS.filter(n => !['ferries', 'fuel'].includes(n));
const baseName = id => t(`map.base.${id}`), layerName = id => t(`map.layer.${id}`);
const COLORS = {real: '#b5179e', route: '#c4621d', plan: '#7b2cbf', ferry: '#2b6cb0', open: '#2e7d4f', closed: '#b3261e', refuel: '#e8a23a', user: '#0f766e', city: '#2b2a26'};

let map = null, results = [];
const plan = () => (S.plan ??= {stops: [], legs: [], engine: 'osrm'});

export function view() {
  const P = plan();
  const legs = P.legs.filter(Boolean);
  return html`<h1>${t('map.title')}</h1>
  <div class="card">
    <form class="srch" data-sub="search"><input id="q" placeholder="${t('map.search.ph')}" aria-label="${t('map.search.label')}"><button class="pri">${t('map.search')}</button></form>
    <ul class="res" id="qres"></ul>
    <p class="small muted">${t('map.search.note')} ${hq('mapa.buscar')}</p>
  </div>
  <div id="lmap"></div>
  <p class="small">${['route', 'plan', 'ferry', 'open', 'closed', 'refuel', 'real'].map(k => html`<span class="lg" style="background:${COLORS[k]}"></span>${t(`map.legend.${k}`)} `)} ${hq('mapa.leyenda')} ${hq('mapa.mapa')}</p>
  ${sitesCard()}
  <h2>${t('map.stops')} ${hq('mapa.paradas')}</h2>
  ${P.stops.length ? html`<ol class="stops">${P.stops.map((s, i) => html`<li><span>${s.name} <span class="small muted">(${cname(s.country)})${P.legs[i] ? ` → ${fmt(P.legs[i].km)} km, ${fmt(P.legs[i].hours, 1)} h` : ''}</span></span>
    <span><button class="sm" data-act="stopUp" data-i="${i}" aria-label="${t('map.stopUp')}">↑</button> <button class="sm" data-act="stopDel" data-i="${i}" aria-label="${t('map.stopDel')}">✕</button></span></li>`)}</ol>`
    : html`<p class="muted">${t('map.noStops')}</p>`}
  <div class="card row">
    <div><label for="eng">${t('map.engine')}</label><select id="eng" data-ch="engine">${options([['osrm', t('map.engine.osrm')], ['ors', t('map.engine.ors')]], P.engine)}</select></div>
    <div><label for="avd">${t('map.avoid')}</label><select id="avd" data-ch="avoid">${options(Object.keys(AVOID).map(k => [k, t(`map.avoid.${k || 'none'}`)]), P.avoid || '')}</select></div>
    <button class="pri" data-act="planCalc">${t('map.calc')}</button><button data-act="planSave">${t('map.save')}</button><button data-act="planClear">${t('map.clear')}</button>${hq('mapa.motor', true)}
  </div>
  ${P.engine === 'ors' && !S.settings.orsKey ? html`<div class="warn small">${th('map.orsKey', {settings: html`<a href="#ajustes">${t('nav.tab.ajustes')}</a>`})}</div>` : ''}
  ${legs.length ? html`<p><b>${t('map.total', {km: fmt(sum(legs.map(l => l.km))), h: fmt(sum(legs.map(l => l.hours)), 1)})}</b> <span class="small muted">(${legs[0].engine}${P.avoid ? ', ' + t('map.avoiding', {what: t(`map.avoid.${P.avoid}`).toLowerCase()}) : ''}; ${t('map.carHours')})</span></p>` : ''}
  <h2>${t('map.own')} ${hq('mapa.propio')}</h2>
  <div class="card">
    <p class="small">${t('map.own.note', {layer: baseName(OWN_BASE), relief: layerName(RELIEF_LAYER)})}</p>
    <ul class="stops dl" id="ownmaps"><li class="muted">${t('map.own.loading')}</li></ul>
  </div>
  <h2>${t('map.zones')} ${hq('mapa.zonas')}</h2>
  <div class="card">
    <p class="small">${t('map.zones.note', {layer: layerName('zones')})}</p>
    ${actionBar('', html`<button class="pri" data-act="zonesRoute">${t('map.zones.route')}</button>`)}
    <ul class="stops dl" id="zones"><li class="muted">${t('map.zones.loading')}</li></ul>
    <p class="small muted">${t('map.zones.osmand')}</p>
  </div>
  <h2>${t('map.gpx')} ${hq('mapa.gpx')}</h2>
  <div class="card">
    <div class="row"><button data-act="gpxScenario">${t('map.gpx.scenario')}</button><button data-act="gpxPlan">${t('map.gpx.plan')}</button>
      <label class="btn" for="gpxIn">${t('map.gpx.import')}</label><input type="file" id="gpxIn" data-ch="gpxImport" accept=".gpx,.kml,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden></div>
    <p class="small muted">${t('map.gpx.note')}</p>
    ${S.layers.length ? html`<p class="small">${t('map.imported')} ${S.layers.map((l, i) => html`${l.name} (${t('map.imported.size', {pts: l.pts.length, lines: l.lines.length})}) <button class="sm" data-act="layerDel" data-i="${i}" aria-label="${t('map.layerDel')}">✕</button> `)}</p>` : ''}
  </div>`;
}

/** Sitios útiles a lo largo de la ruta del escenario: filtros, descarga y lista por tramo. */
function sitesCard() {
  const R = compute(scn());
  if (!R.legs.length) return '';
  const byLeg = sitesOnRoute(R.legs), n = byLeg.reduce((a, l) => a + l.length, 0);
  return html`<h2>${t('map.sites')} ${hq('mapa.sitios')}</h2>
  ${askForum('dormir')}
  <div class="card">
    ${siteFilters()}
    ${sitesStatus()}
    ${n ? R.legs.map((r, k) => byLeg[k].length ? html`<details><summary>${r.A.name} → ${r.B.name} <span class="small muted">· ${byLeg[k].length}</span></summary>
      <ul class="stops dl">${byLeg[k].map(x => siteRow(x, x.along))}</ul></details>` : '') : ''}
    <p class="small muted">${t('map.sites.note', {layer: layerName(SITES_LAYER)})}</p>
  </div>`;
}

/* ---------- Leaflet ---------- */
const popupPlace = p => `<b>${esc(p.name)}</b><br>${esc(cname(p.country))} · ${esc(has(`place.${p.type}`) ? t(`place.${p.type}`) : p.type)}<br><a href="${geoUrl(p)}">${esc(t('map.openApp'))}</a><br>` +
  `<button class="sm" data-act="stopAdd" data-lat="${p.lat}" data-lon="${p.lon}" data-n="${esc(p.name)}" data-c="${esc(p.country)}">${esc(t('map.addStop'))}</button>`;
const toLatLng = coords => coords.map(([lon, lat]) => [lat, lon]);
const dot = (L, lat, lon, color, r = 5) => L.circleMarker([lat, lon], {radius: r, color: '#fff', weight: 1.5, fillColor: color, fillOpacity: .95});
const polygons = (iso, fn) => getWorld().filter(c => c.iso === iso || !iso).forEach(c => c.p.forEach(poly => {
  const ll = []; for (let i = 0; i < poly.length; i += 2) ll.push([poly[i + 1], poly[i]]); fn(ll, c);
}));

function buildLayers(L) {
  const R = compute(scn()), P = plan();
  const g = Object.fromEntries(LAYERS.map(n => [n, L.layerGroup()]));
  const {route, plan: planned, places, ferries, borders, fuel, refuels, imported: user, stations, zones: offline, [TRACK_LAYER]: real, [SITES_LAYER]: sites} = g;
  mapSites(R.legs).forEach(s => sites.addLayer(dot(L, s.lat, s.lon, SITE_CATS[s.cat].color, 5).bindPopup(sitePopup(s))));
  drawTrack(L, real);
  drawSavedZones(L, offline);
  fuelPoints().forEach(p => stations.addLayer(dot(L, p.lat, p.lon, p.diesel === 'sí' ? COLORS.refuel : '#8a8577', 5) // i18n: no (dato de la base)
    .bindPopup(html`<b>⛽ ${p.name}</b><br>${t('map.diesel', {v: p.diesel})}${p.approx ? ' · ' + t('map.approx') : ''}<br>${p.notes}<br><span class="small">${p.source_name} (${p.consulted})</span>`.toString())));
  R.legs.forEach(r => {
    const o = cachedRoute(r.l), ferry = r.l.terrain === 'ferry';
    route.addLayer(L.polyline(o?.geom ? toLatLng(o.geom) : [[r.A.lat, r.A.lon], [r.B.lat, r.B.lon]], {color: ferry ? COLORS.ferry : COLORS.route, weight: 4, dashArray: ferry || !o ? '6 6' : null})
      .bindTooltip(`${r.A.name} → ${r.B.name} · ${fmt(r.km)} km`));
  });
  P.legs.forEach(l => { if (l?.geom) planned.addLayer(L.polyline(toLatLng(l.geom), {color: COLORS.plan, weight: 5})); });
  P.stops.forEach((s, i) => planned.addLayer(dot(L, s.lat, s.lon, COLORS.plan, 8).bindTooltip(`${i + 1}. ${s.name}`)));
  allPlaces().forEach(p => places.addLayer(dot(L, p.lat, p.lon, p.type === 'puerto' ? COLORS.ferry : p.type === 'frontera' ? COLORS.open : COLORS.city, p.type === 'frontera' ? 6 : 5).bindPopup(popupPlace(p))));
  DB.ferries.forEach(f => {
    const a = place(f.from), b = place(f.to); if (!a || !b) return;
    ferries.addLayer(L.polyline([[a.lat, a.lon], [b.lat, b.lon]], {color: COLORS.ferry, weight: 2, dashArray: '4 6'})
      .bindPopup(`<b>${esc(a.name)} ⇄ ${esc(b.name)}</b><br>${esc(f.operators)}<br>${f.hours ? fmt(f.hours, 1) + ' h · ' : ''}${esc(f.frequency)}<br>${esc(t('map.camper', {v: f.price_camper_from_eur ? t('map.from', {v: eur(f.price_camper_from_eur)}) : t('st.pendiente')}))}`));
  });
  DB.borders.forEach(b => {
    const p = allPlaces().find(x => x.type === 'frontera' && (x.country === b.a || x.country === b.b) && b.name.toLowerCase().includes(x.name.split(' ')[0].toLowerCase()));
    if (p) borders.addLayer(L.circleMarker([p.lat, p.lon], {radius: 10, color: b.status === 'abierta' ? COLORS.open : COLORS.closed, weight: 3, fillOpacity: 0}).bindPopup(`<b>${esc(b.name)}</b>: ${esc(b.status)}<br>${esc(b.notes)}`));
  });
  const prices = {};
  Object.keys(DB.countries).forEach(c => { const pl = allPlaces().find(p => p.country === c && p.region !== 'sahara'); if (pl) { const d = fuelEur(pl); if (d.flag !== 'supuesto') prices[c] = d.eur; } });
  const max = Math.max(...Object.values(prices), 0.01);
  Object.entries(prices).forEach(([c, e]) => polygons(c, ll => fuel.addLayer(L.polygon(ll, {weight: 0, fillColor: `hsl(${120 - 120 * e / max},65%,45%)`, fillOpacity: .4}).bindTooltip(t('map.fuelTip', {c: cname(c), fuel: fuelName(S.vehicle), v: eur(e, 2, c)}), {sticky: true}))));
  R.refuels.forEach(x => refuels.addLayer(dot(L, x.place.lat, x.place.lon, COLORS.refuel, 7).bindTooltip(t('map.refuelTip', {l: fmt(x.liters), place: x.place.name, v: eur(x.eur, 0, x.country)}))));
  S.layers.forEach(ly => {
    ly.lines.forEach(l => user.addLayer(L.polyline(toLatLng(l), {color: COLORS.user, weight: 3}).bindTooltip(ly.name)));
    ly.pts.forEach(p => user.addLayer(dot(L, p.lat, p.lon, COLORS.user).bindPopup(popupPlace({name: p.name || ly.name, lat: p.lat, lon: p.lon, country: nearestCountry(p.lat, p.lon), type: 'importado'}))));
  });
  return g;
}

/** Cómo se trazó un tramo de la ruta recorrida: por carretera, estimado, dudoso o en ferri (map.how.*). */
const how = k => t(`map.how.${k}`, {f: fmt(ROAD_FACTOR, 2)});
/** Ruta realmente recorrida con el diario activo: carretera trazada (continua) o línea recta (discontinua); pernoctas grandes, apuntes pequeños. */
function drawTrack(L, group) {
  const J = journal(), pts = trackPoints(entriesOf(J.id), daysOf(J.id));
  trackSegments(pts, S.live.track).forEach(s => group.addLayer(
    L.polyline(s.how === 'carretera' ? toLatLng(s.road.geom) : [[s.a.lat, s.a.lon], [s.b.lat, s.b.lon]], {color: COLORS.real, weight: 4, opacity: .85, dashArray: s.how === 'carretera' ? null : '6 6'})
      .bindTooltip(`${s.a.date} → ${s.b.date} · ${fmt(s.km)} km ${how(s.how)}`)));
  pts.forEach(p => { const t = pointText(p, S.settings);
    group.addLayer(dot(L, p.lat, p.lon, COLORS.real, p.kind === 'noche' ? 7 : 4).bindPopup(`<b>${esc(t.name)}</b>${t.desc ? `<br>${esc(t.desc)}` : ''}`)); });
}

export async function after() {
  const el = $('#lmap'), L = window.L;
  if (!el) return;
  if (!L) { el.innerHTML = String(html`<p class="muted" style="padding:12px">${t('map.none')}</p>`); return; }
  fillZones();
  fillMaps();
  await loadWorld();
  const idx = await mapIndex(), mine = idx ? await savedMaps() : [], own = idx ? await ownBaseLayer(L, idx) : null;
  const shade = await reliefLayer(L, await mapIndex('relief'), RELIEF_LAYER);
  if (!el.isConnected) return; // se cambió de pantalla mientras se preparaba
  map?.remove();
  map = L.map(el, {preferCanvas: true, ...twoFingerOptions()});
  twoFingerHint(map);
  // sombreado de relieve encima del fondo y debajo de las capas, multiplicando: el blanco del llano no tapa nada
  Object.assign(map.createPane(RELIEF_LAYER).style, {zIndex: 250, mixBlendMode: 'multiply', pointerEvents: 'none'});
  const bases = Object.fromEntries(Object.entries(BASES).map(([n, [url, attribution, maxZoom]]) => [n, L.tileLayer(url, {attribution, maxZoom, subdomains: 'abc'})]));
  // comprobador de conexiones: una anotación por visita al mapa (la primera tesela que carga o falla)
  let logged = false;
  Object.values(bases).forEach(b => b.on?.('tileload tileerror', ev => { // i18n: no (eventos de Leaflet)
    if (logged || !navigator.onLine) return; logged = true;
    logNet(S.live, 'tiles', ev.type === 'tileload', t('map.tilesFail')); save();
  }));
  if (own) bases[OWN_BASE] = own;
  bases[OFFLINE_BASE] = L.layerGroup();
  polygons(null, ll => bases[OFFLINE_BASE].addLayer(L.polygon(ll, {weight: .7, color: '#9a8f7a', fillColor: '#ece3cf', fillOpacity: 1})));
  const chosen = bases[S.settings.mapBase] && (navigator.onLine || [OWN_BASE, OFFLINE_BASE].includes(S.settings.mapBase)) ? S.settings.mapBase
    : idx && (navigator.onLine || mine.length) ? OWN_BASE : navigator.onLine ? 'osm' : OFFLINE_BASE;
  if (!navigator.onLine && chosen !== OFFLINE_BASE) {
    // sin conexión con un mapa de teselas: fronteras debajo, para que las teselas no guardadas no queden en gris
    map.createPane('bg').style.zIndex = 150;
    polygons(null, ll => L.polygon(ll, {pane: 'bg', weight: .7, color: '#9a8f7a', fillColor: '#ece3cf', fillOpacity: 1, interactive: false}).addTo(map));
  }
  bases[chosen].addTo(map);
  // capas que no existían cuando guardaste tu elección: se ven si van por defecto
  const known = S.settings.mapLayersAll || LAYERS.filter(n => n !== SITES_LAYER);
  const layers = buildLayers(L);
  layers[RELIEF_LAYER].addLayer(shade);
  const visible = (S.settings.mapLayers || DEFAULT_LAYERS).concat(DEFAULT_LAYERS.filter(n => !known.includes(n)));
  Object.entries(layers).forEach(([n, l]) => { if (visible.includes(n)) l.addTo(map); });
  // el control de capas enseña los nombres en el idioma actual; lo guardado son los identificadores
  const named = (o, name) => Object.fromEntries(Object.entries(o).map(([id, l]) => [name(id), l]));
  L.control.layers(named(bases, baseName), named(layers, layerName)).addTo(map);
  L.control.scale({imperial: false}).addTo(map);
  map.on('baselayerchange', e => { S.settings.mapBase = Object.keys(bases).find(id => bases[id] === e.layer) || null; save(); });
  map.on('overlayadd overlayremove', () => { S.settings.mapLayers = LAYERS.filter(n => map.hasLayer(layers[n])); S.settings.mapLayersAll = LAYERS; save(); }); // i18n: no (eventos)
  const group = (...names) => L.featureGroup(names.flatMap(n => layers[n].getLayers())).getBounds();
  let bounds = mapFocus.track ? group(TRACK_LAYER) : group(LAYERS[0], LAYERS[1]);
  if (!bounds.isValid()) bounds = group(TRACK_LAYER); // sin escenario ni plan: la ruta recorrida
  mapFocus.track = false;
  const focus = place(mapFocus.place); mapFocus.place = null;
  if (focus) map.setView([focus.lat, focus.lon], 13); // «Ver en el mapa» de un lugar: centrado y con su ficha abierta
  else if (bounds.isValid()) map.fitBounds(bounds, {padding: [20, 20]}); else map.setView([30, 2], 4);
  if (focus) placeMarker(L, focus);
  map.on('click', e => {
    const lat = +e.latlng.lat.toFixed(5), lon = +e.latlng.lng.toFixed(5);
    L.popup().setLatLng(e.latlng).setContent(`<b>${lat}, ${lon}</b><br><button class="sm" data-act="stopAdd" data-lat="${lat}" data-lon="${lon}" data-n="" data-c="">${esc(t('map.addStop'))}</button><br><a href="${geoUrl({lat, lon})}">${esc(t('map.openOsmAnd'))}</a>`).openOn(map);
  });
}
/** Marcador del lugar de «Ver en el mapa»: se arrastra para corregir sus coordenadas, que se guardan al soltarlo. */
function placeMarker(L, p) {
  const m = L.marker([p.lat, p.lon], {draggable: true, autoPan: true}).addTo(map);
  m.bindPopup(popupPlace(p) + `<br><span class="small">${esc(t('map.dragPlace'))}</span>`).openPopup();
  m.on('dragend', () => { // i18n: no (evento de Leaflet)
    const {lat, lng} = m.getLatLng();
    movePlace(p.id, +lat.toFixed(5), +lng.toFixed(5));
    mapFocus.place = p.id; // al repintar, sigue centrado en él
    toast(t('map.placeMoved', {name: p.name, lat: fmt(lat, 4), lon: fmt(lng, 4)}));
    return commitData();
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

/** Botón para descargar o quitar el mapa (set 'maps') o el relieve ('relief') de una zona. */
const setButton = (set, c, on, label) => html`<button class="sm ${on ? '' : 'pri'}" data-act="${on ? 'mapDel' : 'mapGet'}" data-set="${set}" data-c="${c}">${label}</button>`;

/** Lista de mapas propios por país, con su relieve, y su estado (se rellena tras dibujar). */
async function fillMaps() {
  const box = $('#ownmaps');
  if (!box) return;
  const idx = await mapIndex(), rel = await mapIndex('relief');
  if (!idx) { box.innerHTML = String(html`<li class="muted">${navigator.onLine ? t('map.own.none') : t('map.own.noneOffline')}</li>`); return; }
  // archivos guardados que ya no se publican (p. ej. un país que ahora va en zonas): se liberan
  for (const [set, I] of [['maps', idx], ['relief', rel]]) for (const c of I ? await savedMaps(set) : []) if (!I.countries[c]) await removeMap({file: c + '.pmtiles'}, set);
  const mine = await savedMaps(), shaded = rel ? await savedMaps('relief') : [], R = compute(scn());
  const inRoute = ([c, m]) => R.visited.includes(m.country || c);
  const countries = Object.entries(idx.countries).sort((a, b) => inRoute(b) - inRoute(a)); // primero los de tu ruta
  box.innerHTML = String(html`${countries.map(([c, m]) => { const on = mine.includes(c), where = m.name.match(/\((.*)\)/)?.[1];
    return html`<li><span><b>${shortName(m.name)}</b>${inRoute([c, m]) ? html` <span class="st">${t('map.inRoute')}</span>` : ''}<br>
      <span class="small muted">${t('map.own.size', {mb: fmt(m.bytes / 1e6), z: m.maxzoom})}${where ? ` · ${where}` : ''}</span><span class="small" id="mp_${c}"></span></span>
      <span class="btns">${setButton('maps', c, on, on ? t('map.own.remove') : t('map.own.get'))}${rel?.countries[c] ? setButton('relief', c, shaded.includes(c),
        shaded.includes(c) ? t('map.relief.remove') : t('map.relief.get', {mb: fmt(rel.countries[c].bytes / 1e6, 1)})) : ''}</span></li>`; })}
    <li class="small muted">${t('map.own.copy', {date: fdate(idx.build.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'), 'num')})} · ${idx.source} · ${idx.license}</li>
    ${rel ? html`<li class="small muted">${t('map.relief.copy', {date: fdate(rel.generated, 'num')})} · ${rel.license}</li>` : ''}`);
}

/** Sección de zonas sin conexión (se rellena tras dibujar). */
async function fillZones() {
  const box = $('#zones');
  if (!box) return;
  const index = await zoneIndex(), R = compute(scn()), mine = routeZones(index, R.visited).map(z => z.zone);
  box.innerHTML = String(html`${index.map(z => { const on = savedZones().includes(z.zone);
    return html`<li><span><b>${z.name}</b> <span class="small muted">${t('map.zone.size', {kb: fmt(z.bytes / 1024), roads: z.roads, towns: z.towns})}${mine.includes(z.zone) ? ' · ' + t('map.inRoute') : ''}</span></span>
      <button class="sm ${on ? '' : 'pri'}" data-act="${on ? 'zoneDel' : 'zoneSave'}" data-z="${z.zone}">${on ? t('map.zone.remove') : t('map.zone.save')}</button></li>`; })}`);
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
  toast(t('map.added', {name: name.split(',')[0]}));
  return commit();
}
on('submit', 'search', async () => {
  const q = $('#q').value.trim(), ul = $('#qres'); if (!q) return;
  ul.innerHTML = String(html`<li class="muted">${t('map.searching')}</li>`);
  const r = await findPlaces(q);
  if (r.offline && navigator.onLine) toast(t('map.searchOffline'));
  results = r.results;
  ul.innerHTML = String(results.length ? html`${results.map((r, i) => html`<li><span>${r.name}</span><span><button class="sm" data-act="resultSee" data-i="${i}">${t('map.see')}</button> <button class="sm pri" data-act="resultAdd" data-i="${i}">${t('map.addRoute')}</button></span></li>`)}` : html`<li class="muted">${t('map.noResults')}</li>`);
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
  if (P.stops.length < 2) return toast(t('map.needStops'));
  if (!navigator.onLine) return toast(t('map.needNet'));
  if (P.engine === 'ors' && !S.settings.orsKey) return toast(t('map.needKey'));
  P.legs = [];
  for (let i = 0; i < P.stops.length - 1; i++) {
    toast(t('map.legCalc', {i: i + 1, total: P.stops.length - 1}));
    try { P.legs.push(await routePair(P.stops[i], P.stops[i + 1], P.engine, P.avoid)); }
    catch (e) { P.legs.push(null); toast(t('map.legFail', {i: i + 1, msg: e.message})); }
    await sleep(1100);
  }
  return commit();
});
on('click', 'planSave', () => {
  const P = plan(); if (P.stops.length < 2) return toast(t('map.fewStops'));
  const ids = P.stops.map(s => ensurePlace(s).id);
  const sc = {...newScenario(null), name: `${P.stops[0].name} → ${P.stops.at(-1).name}`, legs: [], days: {}};
  ids.slice(1).forEach((b, i) => {
    const a = ids[i], l = {a, b, terrain: findFerry(a, b) ? 'ferry' : 'convencional', km: null, toll: null, ferryEur: null};
    // con lo que se evitó, para que el perfil de altura (Calcular km reales) siga el mismo trazado
    if (P.legs[i]) S.live.osrm[legKey(l)] = {...P.legs[i], ...P.avoid && {avoid: P.avoid}, date: today()};
    sc.legs.push(l);
    [P.stops[i].country, P.stops[i + 1].country].forEach(c => { if (DB.countries[c] && !isEurope(c)) sc.days[c] ??= 7; });
  });
  S.scenarios.push(sc); S.active = sc.id;
  toast(t('map.created'));
  location.hash = '#ruta';
  return commit();
});
// «Ver en el mapa» de un lugar (Ruta › Tus lugares, Países › Lugares): el enlace lleva al mapa centrado en él
on('click', 'placeMap', el => { mapFocus.place = el.dataset.id; });
on('click', 'gpxScenario', () => {
  const sc = scn(), R = compute(sc), lines = [], pts = [], seen = new Set();
  R.legs.forEach(r => {
    if (r.l.terrain === 'ferry') { pts.push({lat: r.A.lat, lon: r.A.lon, name: t('map.gpx.ferry', {to: r.B.name}), desc: r.ferry?.operators || ''}); return; }
    const o = cachedRoute(r.l); lines.push(o?.geom || [[r.A.lon, r.A.lat], [r.B.lon, r.B.lat]]);
    [r.A, r.B].forEach(p => { if (!seen.has(p.id)) { seen.add(p.id); pts.push({lat: p.lat, lon: p.lon, name: p.name, desc: p.type}); } });
  });
  R.refuels.forEach(x => pts.push({lat: x.place.lat, lon: x.place.lon, name: t('map.gpx.refuel', {l: Math.round(x.liters)}), desc: x.place.name}));
  download(sc.name.replace(/[^\w\- ]+/g, '').slice(0, 60) + '.gpx', toGpx(sc.name, lines, pts), 'application/gpx+xml');
});
on('click', 'gpxPlan', () => {
  const P = plan(); if (!P.stops.length) return toast(t('map.noPlan'));
  download(t('map.gpx.file') + '.gpx', toGpx(layerName('plan'), P.legs.filter(Boolean).map(l => l.geom), P.stops.map((s, i) => ({lat: s.lat, lon: s.lon, name: `${i + 1}. ${s.name}`}))), 'application/gpx+xml');
});
on('change', 'gpxImport', async el => {
  const f = el.files[0]; if (!f) return;
  const {pts, lines} = parseGeo(await f.text());
  if (!pts.length && !lines.length) return toast(t('map.gpx.empty'));
  S.layers.push({name: f.name, pts, lines});
  toast(t('map.gpx.done', {pts: pts.length, lines: lines.length}));
  return commit();
});
on('click', 'layerDel', el => { S.layers.splice(+el.dataset.i, 1); return commit(); });

const zoneByCode = async c => (await zoneIndex()).find(z => z.zone === c);
on('click', 'zoneSave', async el => { const z = await zoneByCode(el.dataset.z); try { await saveZone(z); toast(t('map.zone.saved', {name: z.name})); } catch { toast(t('map.zone.fail')); } render(); });
on('click', 'zoneDel', async el => { await removeZone(await zoneByCode(el.dataset.z)); render(); });
on('click', 'zonesRoute', async () => {
  const zs = routeZones(await zoneIndex(), compute(scn()).visited).filter(z => !savedZones().includes(z.zone));
  try { for (const z of zs) await saveZone(z); toast(zs.length ? t('map.zone.savedAll', {list: list(zs.map(z => z.name))}) : t('map.zone.already')); } catch { toast(t('map.zone.fail')); }
  render();
});

/* ---------- Mapa propio y relieve ---------- */
const mapInfo = async (c, set) => (await mapIndex(set))?.countries[c];
on('click', 'mapGet', async el => {
  const {c, set} = el.dataset, info = await mapInfo(c, set), out = $('#mp_' + c);
  if (!info) return toast(t('map.none'));
  el.disabled = true;
  try {
    await downloadMap(info, p => { if (out) out.textContent = ` · ${Math.round(p * 100)} %`; }, set);
    toast(set === 'relief' ? t('map.relief.saved', {name: info.name}) : t('map.own.saved', {name: info.name}));
  } catch (e) { toast(t('map.own.fail', {msg: e.message})); }
  render();
});
on('click', 'mapDel', async el => { const {c, set} = el.dataset, info = await mapInfo(c, set); if (info) await removeMap(info, set); render(); });
