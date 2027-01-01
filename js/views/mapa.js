// Mapa con capas a elegir, buscador de lugares, planificador por paradas y GPX para OsmAnd.
// Fondos, búsqueda y rutas necesitan conexión; lo demás funciona sin ella.
import {html, tmd} from '../html.js';
import {t, has} from '../i18n.js';
import {missing, hq, ans} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, scn, journal, allPlaces, place, save, routeCountries} from '../model.js';
import {cname} from '../countries.js';
import {daysOf, entriesOf} from '../journal.js';
import {trackPoints, trackSegments, pointText, TRACK_LAYER, mapFocus} from '../track.js';
import {compute, fuelEur} from '../calc.js';
import {cachedRoute, oncePerLine, legsToDraw, movePlace, nearestCountry, fuelPoints, ROAD_FACTOR} from '../geo.js';
import {recording, markMedia} from '../rec.js';
import {LAYERS_EVENT, stopVoice, markPhotoBtns} from '../markui.js';
import {POWER, powerOpts, fewer, measurePaint, lowBattery} from '../power.js';
import {fillPhotos} from '../photos.js';
import {dropPhotos} from '../profiles.js';
import {getWorld, loadWorld} from '../mapsvg.js';
import {twoFingerOptions, twoFingerHint} from '../twofinger.js';
import {actionBar, cols2, dangerItem} from '../components.js';
import {on, commit, commitData, render} from '../events.js';
import {landButton} from '../landui.js';
import {addStopForm, routeBar, stopsList, legSummary, legFields, movePoint, insertPoint} from '../stopsui.js';
import {stopsOf} from '../route.js';
import {logNet} from '../netlog.js';
import {quickIndexes, savedMaps, ownBaseLayer, reliefLayer} from '../basemap.js';
import {zoneIndex, savedZones, loadZone} from '../offline.js';
import {SITE_CATS, siteAge} from '../sites.js';
import {GROUP_KINDS} from '../groupalerts.js';
import {imperial, localizeDom} from '../units.js';
import {fuelName} from '../vehicles.js';
import {sitesOnRoute, siteFilters, siteRow, sitesStatus, sitePopup, mapSites, favList, isFav} from '../sitesui.js';
import {$, esc, fmt, fdate, toast, sure} from '../util.js';
import {eur, pumpPrice} from '../money.js';
import {loadPrices, pricesAlong, priceKind, PRICE_SRC} from '../pumpprices.js';
import {loadMapLibs} from '../maplibs.js';
import {driving, stopDrive, startGps, fix} from '../drive.js';
import {driveView, driveEmpty, driveTop, driveMap, paintGps, fresh, followed} from '../driveui.js';
import {heading} from '../driveplan.js';
import {rbRows, rbTable, rbLabel, RB_FUEL_KM, osmOf} from '../roadbookui.js';
import {rbPrint} from '../rbprintui.js';
import {tulipOf} from '../tulip.js';
import {pointAt} from '../rbedit.js';
import {has as hasPro} from '../apoyo.js';
import {rbEditing, rbEditor, rbButtons, rbStaleNote, rbGenPanel} from '../rbeditui.js';
import {prepare} from '../follow.js';
import {groupCard, gaAtSite, gaPopup, mapAlerts} from '../groupui.js';
import {goalNow, goalName} from '../goalui.js';
import {pointBtns} from '../pointui.js';
import {fitDraw} from '../fitui.js';
import {tripContext, refreshAhead} from './enruta.js';
import {BASES, SITES_LAYER, GROUP_LAYER, OFFLINE_BASE, OWN_BASE, RELIEF_LAYER, SKI_LAYER, LAYERS, DEFAULT_LAYERS, baseName, layerName, COLORS} from '../mapdefs.js';
import {mapsBlocks, fillMaps, fillZones} from '../mapsui.js';
import {fillOffSites} from '../offsitesui.js';
import {fillPistes, drawPistes, showStation} from '../pistesui.js';
import {loadStations} from '../pistes.js';
import {fillReady} from '../readyui.js';

let map = null;
/** Pestaña de la hoja, si la hoja está abierta, parada que se mueve con el centro del mapa y último encuadre. */
let tab = 'route', sheetOpen = null, moving = null, lastView = null;
/** Mapa a pantalla completa (con la hoja): Ajustes lo recuerda. */
const isFull = () => !!S.settings.mapFull;
/**
 * Navegar: pinta tu posición (del mapa de ahora), si el mapa la sigue (deja de seguirla al arrastrarlo; ◎ vuelve), si ya se
 * centró en ella al entrar y si el modo estaba en marcha en el último pintado. keep: el próximo pintado solo cambió la hoja
 * (una pestaña): se reutiliza el mapa tal cual, sin rehacer sus capas ni cerrar su ficha abierta.
 */
let drawMe = null, follow = true, centered = false, wasNav = false, keep = false;
/** Acercamiento con el que Navegar se centra en ti la primera vez: se ve la calle. */
const NAV_ZOOM = 14;
/** Acercamiento de «Ver» una estación de esquí: cabe casi entera y se distinguen las pistas. */
const SKI_ZOOM = 13;
/** Tu posición en Navegar: un punto o, si te mueves, una flecha que gira con el rumbo (las dos en el mismo dibujo). */
const ME_ICON = '<i><svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="11"/><path d="M17 3 30 30 17 23 4 30Z"/></svg></i>'; // i18n: no (dibujo)
/** Pestañas de la hoja del mapa a pantalla completa (nombre: map.tab.<id>). */
const TABS = ['route', 'sites', 'maps'];

/** Lo que va encima del mapa: la barra de «mover con el centro» y su cruz. */
const moveBar = () => moving == null ? '' : html`<div class="movebar">${t('stops.moveHint', {n: moving.map(i => i + 1).join('·')})}
  <span class="btns"><button class="sm pri" data-act="moveHere">${t('stops.moveHere')}</button><button class="sm" data-act="moveCancel">${t('u.cancel')}</button></span></div><div class="xhair" aria-hidden="true"></div>`;

/** Modos del Mapa: ✏️ Planificar (la ruta, los sitios y los mapas) y 🧭 Navegar (el modo conducción con el mapa). */
const modes = () => html`<nav class="mapmodes seg" aria-label="${t('map.modes')}"><button aria-pressed="${!rbOpen}" data-act="mapPlan" ${rbOpen ? '' : 'disabled'}>✏️ ${t('map.mode.plan')}</button>
  <button aria-pressed="false" data-act="driveOn">🧭 ${t('map.mode.nav')}</button>
  <button aria-pressed="${rbOpen}" data-act="mapRoadbook" ${rbOpen ? 'disabled' : ''}>📋 ${t('map.mode.rb')}</button></nav>`;
/** ¿Se ve el roadbook en vez del mapa? (modo de Mapa; al salir de la pantalla vuelve a Planificar). */
let rbOpen = false;
/** Mapa › 📋 Roadbook: la ruta (o la pista que sigues) como lista de casillas, para mirarla o imprimirla. */
function rbView() {
  const ly = followed(), T = ly ? prepare(ly, fuelPoints()) : null, rows = rbRows(compute(scn()).legs, T);
  const from = ly?.rb ? t('rb.from.mine', {name: ly.name, n: ly.rb.rows.length}) : ly ? t('rb.from.track', {name: ly.name}) : t('rb.from.route', {km: RB_FUEL_KM});
  return html`<h1>${t('map.title')}</h1>${modes()}
  <h2>📋 ${t('rb.title')} ${hq('mapa.roadbook')}</h2>
  <p class="small muted">${from}</p>${rbStaleNote(ly)}${rbGenPanel(ly)}
  ${rbEditing(ly) ? rbEditor(ly, T) : rows.length ? html`<div class="card">${rbTable(rows)}</div>` : html`<p class="muted">${t('map.tab.noRoute')}</p>`}
  ${actionBar('', rbButtons(ly, rows.length && !rbEditing(ly) ? printButtons() : {}))}`;
}
/** Imprimir: A4 (gratis) a la vista; rollo de 148 mm y PDF con fotos (Xeito Pro: ★ si no se tiene), en el «⋯». */
const printButtons = () => ({main: html`<button data-act="rbPrint" data-k="a4">🖨️ ${t('rb.print')}</button>`, more: [
  html`<button class="sm" data-act="rbPrint" data-k="roll">🖨️ ${t('rbp.roll')}${hasPro('rollo') ? '' : ' ★'}</button>`,
  html`<button class="sm" data-act="rbPrint" data-k="pdf">💾 ${t('rbp.pdf')}${hasPro('rbpdf') ? '' : ' ★'}</button>`]});

/** Lo que va en cada pestaña de la hoja: la ruta (buscar y paradas), los sitios útiles y los mapas y pistas. */
const TAB_BODY = {route: () => html`${addStopForm()}${routeBar()}${stopsList()}`, 
  sites: () => html`${groupCard()}${sitesCard() || html`<p class="muted">${t('map.tab.noRoute')}</p>`}`, maps: () => mapsBlocks()};

/** Pantalla completa: el mapa con los modos arriba y, abajo (a la derecha en pantallas anchas), la hoja con pestañas. */
function fullView() {
  const n = stopsOf(scn()).length;
  sheetOpen ??= !n; // sin paradas, abierta en «Ruta» para empezar
  return html`<div class="mapfull">${modes()}<div id="lmap"></div>${moveBar()}
  <section class="sheet" aria-label="${t('map.sheet')}">
    <div class="seg sheet-tabs" role="tablist">${TABS.map(k => html`<button role="tab" aria-selected="${sheetOpen && k === tab}" data-act="mapTab" data-k="${k}">${t(`map.tab.${k}`, {n})}</button>`)}</div>
    ${sheetOpen ? html`<div class="sheet-body" role="tabpanel">${TAB_BODY[tab]()}</div>` : ''}
  </section></div>`;
}

/** Navegar: el modo conducción (lo que eliges en Ajustes) con el mapa encima (a la izquierda en horizontal), o solo los datos. */
function navView() {
  const C = tripContext(), m = driveMap(), drive = C ? driveView(C, !m) : driveEmpty(!m);
  return m ? html`<div class="navi"><div class="navmap"><div id="lmap"></div>${driveTop(true)}</div>${drive}</div>` : drive;
}

/** Pinta el Mapa: Navegar, el mapa a pantalla completa o la página (buscador, mapa, sitios, paradas, mapas sin conexión y GPX); el mapa se crea en after(). */
export function view() {
  if (driving()) return navView();
  if (rbOpen) return rbView();
  if (isFull()) return fullView(); // se abre como lo dejaste
  return html`<h1>${t('map.title')}</h1>
  ${modes()}
  ${cols2(html`${addStopForm()}
  <p class="small muted">${t('map.search.note')} ${hq('mapa.buscar')}</p>`,
  html`<div class="mapbox"><div id="lmap"></div>${moveBar()}</div>
  <p class="small">${['route', 'ferry', 'open', 'closed', 'refuel', 'real'].map(k => html`<span class="lg" style="background:${COLORS[k]}"></span>${t(`map.legend.${k}`)} `)} ${hq('mapa.mapa')}</p>`,
  html`${groupCard()}${sitesCard()}
  <h2>${t('stops.title')} ${hq('mapa.paradas')}</h2>
  ${routeBar()}
  ${stopsList()}
  ${mapsBlocks()}`, 'map')}`;
}

/** Sitios útiles a lo largo de la ruta del escenario: filtros, descarga y lista por tramo. */
function sitesCard() {
  const R = compute(scn());
  if (!R.legs.length) return missing('mapa.sitios', t('need.route'));
  const byLeg = sitesOnRoute(R.legs), n = byLeg.reduce((a, l) => a + l.length, 0);
  return html`<h2>${t('map.sites')} ${hq('mapa.sitios')}${ans(n ? fmt(n) : '')}</h2>
  ${askForum('dormir')}
  <div class="card">
    ${siteFilters()}
    ${sitesStatus()}
    ${favList()}
    ${n ? R.legs.map((r, k) => byLeg[k].length ? html`<details><summary>${r.A.name} → ${r.B.name} <span class="small muted">· ${byLeg[k].length}</span></summary>
      <ul class="stops dl sitelegs">${byLeg[k].map(x => siteRow(x, x.along))}</ul></details>` : '') : ''}
    <div class="small muted note">${tmd('map.sites.note', {layer: layerName(SITES_LAYER)})}</div>
  </div>`;
}

/* ---------- Leaflet ---------- */
/** Ventana de un lugar: qué es, lo que se añada (more: HTML) y los botones de cualquier punto (o: opciones de pointBtns). */
const popupPlace = (p, o, more = '') => `<b>${esc(p.name)}</b><br>${esc(cname(p.country))} · ${esc(has(`place.${p.type}`) ? t(`place.${p.type}`) : p.type)}`
  + more + pointBtns(p, o);
const toLatLng = coords => coords.map(([lon, lat]) => [lat, lon]);
const dot = (L, lat, lon, color, r = 5, op = .95) => L.circleMarker([lat, lon], {radius: r, color: '#fff', weight: 1.5, fillColor: color, fillOpacity: op, opacity: Math.min(1, op + .05)});
/** Hueco sobre una ficha del mapa: que su ✕ no quede debajo del botón de las capas (arriba a la derecha). */
const POPUP_TOP = 62;
/** Opacidad de los sitios con dato viejo en el mapa. */
const OLD_OPACITY = .35;
const polygons = (iso, fn) => getWorld().filter(c => c.iso === iso || !iso).forEach(c => c.p.forEach(poly => {
  const ll = []; for (let i = 0; i < poly.length; i += 2) ll.push([poly[i + 1], poly[i]]); fn(ll, c);
}));

function buildLayers(L) {
  const R = compute(scn());
  const g = Object.fromEntries(LAYERS.map(n => [n, L.layerGroup()]));
  const {route, places, ferries, borders, fuel, refuels, imported: user, stations, prices: pumps, zones: offline, [TRACK_LAYER]: real, [SITES_LAYER]: sites, [GROUP_LAYER]: ga} = g;
  const shown = fewer(mapSites(R.legs), s => isFav(s.id), powerOpts().sites); // en Ligero, menos a la vez (los ★ siempre)
  // ★: más grandes; dato de más de SITE_OLD_YEARS años sin revisar: más claros, para que se vea de un vistazo
  shown.forEach(s => sites.addLayer(dot(L, s.lat, s.lon, SITE_CATS[s.cat].color, isFav(s.id) ? 8 : 5, siteAge(s)?.old ? OLD_OPACITY : undefined).bindPopup(sitePopup(s))));
  const gaIcon = a => L.divIcon({className: 'mark-ic ga-ic', html: esc(GROUP_KINDS[a.kind].icon), iconSize: [30, 30]}); // i18n: no (clase CSS)
  mapAlerts().forEach(a => ga.addLayer(L.marker([a.lat, a.lon], {zIndexOffset: 800, icon: gaIcon(a)}).bindPopup(gaPopup(a)))); // avisos del grupo
  drawTrack(L, real);
  drawSavedZones(L, offline);
  fuelPoints().forEach(p => stations.addLayer(dot(L, p.lat, p.lon, p.diesel === 'sí' ? COLORS.refuel : '#8a8577', 5) // i18n: no (dato de la base)
    .bindPopup(html`<b>⛽ ${p.name}</b><br>${t('map.diesel', {v: p.diesel})}${p.approx ? ' · ' + t('map.approx') : ''}<br>${p.notes}<br><span class="small">${p.source_name} (${fdate(p.consulted)})</span>`.toString()
      + gaAtSite(p) + pointBtns({...p, name: '⛽ ' + p.name}))));
  pricesAlong(R.legs, S.vehicle.fuel).forEach(p => pumps.addLayer(dot(L, p.lat, p.lon, COLORS.refuel, 4) // precio por gasolinera (D-11)
    .bindPopup(`⛽ ${esc(t('map.priceTip', {name: p.name, v: pumpPrice(p), date: fdate(p.date)}) + ' · '
      + (PRICE_SRC[p.src]?.short || PRICE_SRC[p.src]?.name || '') + (priceKind(p.c) === 'unofficial' ? ` · ${t('fuel.src.tag')}` : ''))}`
      + gaAtSite(p) + pointBtns({...p, name: '⛽ ' + p.name}))));
  const sc = scn(), drawn = new Set(legsToDraw(R.legs));
  R.legs.forEach(r => {
    const o = cachedRoute(r.l), ferry = r.l.terrain === 'ferry', line = o?.geom ? toLatLng(o.geom) : [[r.A.lat, r.A.lon], [r.B.lat, r.B.lon]];
    // tocar el tramo abre su ficha, que se edita ahí mismo (los mismos campos que en Ruta)
    if (drawn.has(r)) route.addLayer(L.polyline(line, {color: ferry ? COLORS.ferry : COLORS.route, weight: 5, dashArray: ferry || !o ? '6 6' : null})
      .bindPopup(String(html`<div data-i="${r.i}"><b>${r.i + 1} → ${r.i + 2}. ${r.A.name} → ${r.B.name}</b><br>${legSummary(r.l, r)}${legFields(r.l, r)}</div>`)));
    if (ferry) return;
    // «+» en mitad del tramo: se arrastra para meter una parada ahí
    const mid = line.length > 2 ? line[Math.floor(line.length / 2)] : [(r.A.lat + r.B.lat) / 2, (r.A.lon + r.B.lon) / 2];
    route.addLayer(L.marker(mid, {draggable: true, title: t('stops.plus'), icon: L.divIcon({className: 'legplus', html: '+', iconSize: [28, 28]})})
      .on('dragend', e => { const {lat, lng} = e.target.getLatLng(); return insertPoint(r.i + 1, lat, lng); })); // i18n: no (evento de Leaflet)
  });
  // paradas numeradas: se arrastran para moverlas; su ficha permite moverlas con el centro del mapa o quitarlas. Un lugar
  // que sale varias veces (ida y vuelta) lleva un solo número con todas sus vueltas, «1·13», y se mueve en todas
  const at = new Map();
  stopsOf(sc).forEach((id, i) => at.set(id, [...at.get(id) || [], i]));
  at.forEach((ii, id) => {
    const p = place(id); if (!p) return;
    const extra = [html`<button class="sm" data-act="moveStart">✥ ${t('stops.moveCenter')}</button>`,
      ...ii.map(i => html`<span data-s="${i}">${dangerItem('stopDel', ii.length > 1 ? t('stops.delN', {n: i + 1}) : t('stops.del'))}</span>`)];
    const label = ii.map(i => i + 1).join('·');
    route.addLayer(L.marker([p.lat, p.lon], {draggable: true, zIndexOffset: 500, icon: L.divIcon({className: 'stopnum', html: label, iconSize: [Math.max(24, 10 + 7 * label.length), 24]})})
      .bindPopup(`<div data-s="${ii[0]}" data-all="${ii.join(',')}">${popupPlace(p, {stop: true, extra})}</div>`)
      .on('dragend', e => { const {lat, lng} = e.target.getLatLng(); return movePoint(ii, lat, lng); })); // i18n: no (evento de Leaflet)
  });
  allPlaces().forEach(p => places.addLayer(dot(L, p.lat, p.lon, p.type === 'puerto' ? COLORS.ferry : p.type === 'frontera' ? COLORS.open : COLORS.city, p.type === 'frontera' ? 6 : 5).bindPopup(popupPlace(p))));
  DB.ferries.forEach(f => {
    const a = place(f.from), b = place(f.to); if (!a || !b) return;
    ferries.addLayer(L.polyline([[a.lat, a.lon], [b.lat, b.lon]], {color: COLORS.ferry, weight: 2, dashArray: '4 6'})
      .bindPopup(`<b>${esc(a.name)} ⇄ ${esc(b.name)}</b><br>${esc(f.operators)}<br>${esc(f.hours ? fmt(f.hours, 1) + ' h · ' : '')}${esc(f.frequency)}<br>${esc(t('map.camper', {v: f.price_camper_from_eur ? t('map.from', {v: eur(f.price_camper_from_eur)}) : t('st.pendiente')}))}`));
  });
  DB.borders.forEach(b => {
    const p = allPlaces().find(x => x.type === 'frontera' && (x.country === b.a || x.country === b.b) && b.name.toLowerCase().includes(x.name.split(' ')[0].toLowerCase()));
    if (p) borders.addLayer(L.circleMarker([p.lat, p.lon], {radius: 10, color: b.status === 'abierta' ? COLORS.open : COLORS.closed, weight: 3, fillOpacity: 0})
      .bindPopup(`<b>${esc(b.name)}</b>: ${esc(b.status)}<br>${esc(b.notes)}` + pointBtns({...p, name: b.name})));
  });
  const prices = {};
  Object.keys(DB.countries).forEach(c => { const pl = allPlaces().find(p => p.country === c && p.region !== 'sahara'); if (pl) { const d = fuelEur(pl); if (d.flag !== 'supuesto') prices[c] = d.eur; } });
  const max = Math.max(...Object.values(prices), 0.01);
  Object.entries(prices).forEach(([c, e]) => polygons(c, ll => fuel.addLayer(L.polygon(ll, {weight: 0, fillColor: `hsl(${120 - 120 * e / max},65%,45%)`, fillOpacity: .4}).bindTooltip(esc(t('map.fuelTip', {c: cname(c), fuel: fuelName(S.vehicle), v: eur(e, 2, c)})), {sticky: true}))));
  R.refuels.forEach(x => refuels.addLayer(dot(L, x.place.lat, x.place.lon, COLORS.refuel, 7).bindTooltip(esc(t('map.refuelTip', {l: fmt(x.liters), place: x.place.name, v: eur(x.eur, 0, x.country)})))));
  S.layers.filter(ly => !ly.hide).forEach(ly => {
    const color = ly.color || COLORS.user;
    // la que sigues, más gruesa · el nombre del archivo: texto, no HTML
    const lines = ly.lines.map(l => { const pl = L.polyline(toLatLng(l), {color, weight: ly.follow ? 7 : 4, opacity: ly.follow ? .9 : 1}).bindTooltip(esc(ly.name)); user.addLayer(pl); return pl; });
    fitDraw(L, user, ly, toLatLng); // 🚦 trozos dudosos y no aptos para tu vehículo, encima
    if (ly.recOn) recDraw = {L, group: user, lines, color, id: ly.id}; // la que se graba crece con cada lectura (gpsMark)
    ly.pts.forEach(p => user.addLayer((p.icon ? L.marker([p.lat, p.lon], {icon: L.divIcon({className: 'mark-ic', html: esc(p.icon), iconSize: [30, 30]})}) : dot(L, p.lat, p.lon, color))
      .bindPopup(popupPlace({name: p.name || ly.name, lat: p.lat, lon: p.lon, country: nearestCountry(p.lat, p.lon), type: 'importado'},
        {extra: p.at ? [...markPhotoBtns(p), dangerItem('markDel', t('mark.del'), `data-i="${S.layers.indexOf(ly)}" data-at="${+p.at}"`)] : []}, markExtra(p)))));
  });
  drawGoal(L, user);
  return g;
}

/** El destino de «🎯 Ir aquí» (o volver a la pista): su marca y, si se pidió, el camino por carretera hasta él, a rayas. */
function drawGoal(L, group) {
  const gl = goalNow();
  if (!gl) return;
  if (gl.road?.geom?.length > 1) group.addLayer(L.polyline(toLatLng(gl.road.geom), {color: COLORS.route, weight: 5, dashArray: '8 8', interactive: false}));
  group.addLayer(L.marker([gl.lat, gl.lon], {zIndexOffset: 1500, keyboard: false, icon: L.divIcon({className: 'mark-ic', html: '🎯', iconSize: [30, 30]})}) // i18n: no (icono)
    .bindTooltip(esc(goalName(gl))));
}

/** Lo de un punto marcado en Navegar: su foto y su nota de voz. */
const markExtra = p => p.at ? `${p.photo ? `<br><img class="mark-ph" data-ph="${esc(p.photo)}" alt="">` : ''}${p.audio ? `<br><audio controls data-au="${esc(p.audio)}"></audio>` : ''}` : '';
/** La pista que se graba: lo necesario para alargar su última línea con cada lectura sin rehacer el mapa. */
let recDraw = null;

/** Cómo se trazó un tramo de la ruta recorrida: por carretera, estimado, dudoso o en ferri (map.how.*). */
const how = k => t(`map.how.${k}`, {f: fmt(ROAD_FACTOR, 2)});
/** Ruta realmente recorrida con el diario activo: carretera trazada (continua) o línea recta (discontinua); pernoctas grandes, apuntes pequeños. */
function drawTrack(L, group) {
  const J = journal(), pts = trackPoints(entriesOf(J.id), daysOf(J.id));
  oncePerLine(trackSegments(pts, S.live.track), s => s.how === 'carretera' ? null : [`${s.a.lat},${s.a.lon}`, `${s.b.lat},${s.b.lon}`]).forEach(s => group.addLayer(
    L.polyline(s.how === 'carretera' ? toLatLng(s.road.geom) : [[s.a.lat, s.a.lon], [s.b.lat, s.b.lon]], {color: COLORS.real, weight: 4, opacity: .85, dashArray: s.how === 'carretera' ? null : '6 6'})
      .bindTooltip(esc(`${fdate(s.a.date)} → ${fdate(s.b.date)} · ${fmt(s.km)} km ${how(s.how)}`))));
  // traza grabada en otra app e importada en el Diario (D-09): línea continua, más fina
  if (J.trace?.line?.length > 1) group.addLayer(L.polyline(toLatLng(J.trace.line), {color: COLORS.real, weight: 3, opacity: .7}).bindTooltip(esc(`${J.trace.name} · ${fmt(J.trace.km)} km`)));
  pts.forEach(p => { const t = pointText(p, S.settings);
    group.addLayer(dot(L, p.lat, p.lon, COLORS.real, p.kind === 'noche' ? 7 : 4).bindPopup(`<b>${esc(t.name)}</b>${t.desc ? `<br>${esc(t.desc)}` : ''}`)); });
  // fotos del diario donde se hicieron (fase 7): por su GPS o por la hora en lo grabado
  daysOf(J.id).forEach(d => (d.photos || []).forEach(id => { const at = d.photoAt?.[id]; if (!at || !isFinite(at.lat) || !isFinite(at.lon)) return;
    group.addLayer(L.marker([at.lat, at.lon], {icon: L.divIcon({className: 'mark-ic', html: '📷', iconSize: [30, 30]})}) // i18n: no (icono)
      .bindPopup(`<b>${esc(fdate(d.date))}</b>${at.t ? ` · ${esc(fdate(at.t, 'time'))}` : ''}<br><img class="mark-ph" data-ph="${esc(id)}" alt="">`
        + `<br><span class="small muted">${esc(at.by === 'exif' ? t('ph.by.exif') : t('ph.by.track'))}</span>`)); }));
}

/** Pantalla completa: apunta en --tabs el alto de las pestañas de la hoja (cambia con la letra), para que la escala y los créditos queden justo encima (app.css). */
function liftCorners() {
  const tabs = $('.mapfull .sheet-tabs'); // i18n: no (selector)
  if (tabs) new ResizeObserver(() => tabs.closest('.mapfull')?.style.setProperty('--tabs', `${tabs.offsetHeight}px`)).observe(tabs);
}

/** Crea el mapa Leaflet con sus capas (mapa propio, relieve, ruta, lugares, sitios, GPX) y rellena las listas de zonas y mapas. */
export async function after() {
  const nav = driving(), full = isFull() && !rbOpen; // el roadbook es una página: se desplaza
  document.body.classList.toggle('mapfull-on', full && !nav);
  const enter = nav && nav !== wasNav;
  if (nav !== wasNav) { wasNav = nav; follow = true; centered = false; } // al entrar en Navegar, el mapa te sigue
  if (nav) refreshAhead(); // viento y avisos por delante, como en En ruta
  if (enter && lowBattery()) toast(t('power.lowBat'));
  // reutilizar en Navegar solo un mapa hecho para Navegar (drawMe): al entrar, el de Planificar aún puede estar a medio cambiar
  const el = $('#lmap'), reuse = map && (keep || nav && drawMe); keep = false;
  if (!el) return;
  if (full) liftCorners();
  // solo cambió la hoja, o Navegar sigue (otro tramo, avisos nuevos): el mismo mapa en su sitio nuevo, sin rehacer sus capas
  if (reuse) { el.replaceWith(map.getContainer()); map.invalidateSize(); if (nav) listenGps(); else { fillReady(); fillZones(); fillMaps(); fillOffSites(); fillPistes(); } return; }
  fillReady(); fillZones(); fillOffSites(); fillPistes(); // las listas de zonas y mapas para guardar no necesitan Leaflet: salen aunque tarde o falle
  fillMaps();
  // librerías solo al abrir Mapa (A-15), a la vez que lo demás; el índice de mapas sin esperar a la red
  const [L, , [idx, rel]] = await Promise.all([loadMapLibs(), loadWorld(), quickIndexes(), loadPrices(routeCountries(scn()))]);
  if (!el.isConnected) return;
  if (!L) { el.innerHTML = String(html`<p class="muted" style="padding:12px">${t('map.none')}</p>`); return; }
  const P = pw = powerOpts();
  const [mine, own, shade, ski] = await Promise.all([idx ? savedMaps() : [], idx ? ownBaseLayer(L, idx) : null, P.relief ? reliefLayer(L, rel, RELIEF_LAYER) : null, loadStations()]);
  if (!el.isConnected) return; // se cambió de pantalla mientras se preparaba
  if (map) { lastView = {c: map.getCenter(), z: map.getZoom()}; stopPaint(); map.remove(); drawMe = null; } // repintado tras un cambio: el mismo encuadre
  recDraw = null;
  // en la página, un dedo la desplaza y dos mueven el mapa; a pantalla completa y en Navegar no hay página: un dedo basta
  const alone = full || nav, anim = P.anim;
  L.Polyline.mergeOptions({smoothFactor: P.smooth}); // cuánto se simplifican las líneas al pintarlas, según la potencia
  map = L.map(el, {preferCanvas: true, zoomAnimation: anim, fadeAnimation: anim, markerZoomAnimation: anim, ...alone ? {} : twoFingerOptions()});
  map.attributionControl.setPrefix(false); // solo los créditos de los datos (OpenStreetMap los pide; Leaflet no)
  // una línea pequeña que se despliega al tocarla o con el teclado (ver app.css)
  const credits = map.attributionControl.getContainer();
  credits.tabIndex = 0; credits.setAttribute('role', 'group'); credits.setAttribute('aria-label', t('map.credits'));
  if (!alone) twoFingerHint(map);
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
  const known = S.settings.mapLayersAll || LAYERS.filter(n => ![SITES_LAYER, GROUP_LAYER, SKI_LAYER].includes(n));
  const layers = buildLayers(L);
  drawPistes(L, layers[SKI_LAYER], ski);
  if (shade) layers[RELIEF_LAYER].addLayer(shade);
  const visible = (S.settings.mapLayers || DEFAULT_LAYERS).concat(DEFAULT_LAYERS.filter(n => !known.includes(n)));
  // las pistas de esquí, debajo de todo lo demás: la última que se pone tapa a las otras y se lleva los toques
  const order = [SKI_LAYER, ...LAYERS.filter(n => n !== SKI_LAYER)];
  order.forEach(n => { if (visible.includes(n)) layers[n].addTo(map); });
  map.on('overlayadd', e => { if (e.layer === layers[SKI_LAYER]) order.slice(1).filter(n => map.hasLayer(layers[n])).forEach(n => layers[n].eachLayer(l => l.bringToFront?.())); }); // i18n: no (evento)
  // el control de capas enseña los nombres en el idioma actual; lo guardado son los identificadores
  const named = (o, name) => Object.fromEntries(Object.entries(o).map(([id, l]) => [name(id), l]));
  const lc = L.control.layers(named(bases, baseName), named(layers, layerName)).addTo(map);
  // ✕ para cerrar la lista (en Navegar sale como hoja abajo, fuera del mapa: Manu 2026-12-22)
  const x = document.createElement('button');
  Object.assign(x, {type: 'button', className: 'sheet-x', textContent: '✕', title: t('u.close')}); x.setAttribute('aria-label', t('u.close'));
  x.addEventListener('click', e => { e.stopPropagation(); lc.collapse(); });
  lc.getContainer().querySelector('.leaflet-control-layers-list')?.prepend(x); // i18n: no (selector)
  L.control.scale({metric: !imperial(S.settings), imperial: imperial(S.settings)}).addTo(map);
  map.on('popupopen tooltipopen', e => localizeDom((e.popup || e.tooltip).getElement(), S.settings)); // i18n: no (eventos) · millas, galones…
  // fotos y voz de los puntos marcados
  L.Popup.mergeOptions({autoPanPaddingTopLeft: [5, POPUP_TOP]});
  // al abrir el «⋯» de una ficha, crece hacia arriba: si se sale del mapa, se baja lo justo
  map.on('popupopen', e => e.popup.getElement()?.addEventListener('toggle', ev => { // i18n: no (eventos)
    if (!ev.target.open || !map) return;
    const over = map.getContainer().getBoundingClientRect().top + POPUP_TOP - e.popup.getElement().getBoundingClientRect().top;
    if (over > 0) map.panBy([0, -over]);
  }, true));
  map.on('popupopen', e => { const el = e.popup.getElement(); if (el?.querySelector('[data-ph],[data-au]')) fillPhotos(el); }); // i18n: no (evento)
  map.on('baselayerchange', e => { S.settings.mapBase = Object.keys(bases).find(id => bases[id] === e.layer) || null; save(); });
  map.on('overlayadd overlayremove', () => { S.settings.mapLayers = LAYERS.filter(n => map.hasLayer(layers[n])); S.settings.mapLayersAll = LAYERS; save(); }); // i18n: no (eventos)
  const group = (...names) => L.featureGroup(names.flatMap(n => layers[n].getLayers())).getBounds();
  let bounds = mapFocus.track ? group(TRACK_LAYER) : group(LAYERS[0]);
  if (!bounds.isValid()) bounds = group(TRACK_LAYER); // sin escenario ni plan: la ruta recorrida
  mapFocus.track = false;
  const focus = place(mapFocus.place); mapFocus.place = null;
  if (focus) map.setView([focus.lat, focus.lon], 13); // «Ver en el mapa» de un lugar: centrado y con su ficha abierta
  // al entrar en Navegar con el GPS ya listo, directo a tu posición: sin preparar antes la ruta entera
  else if (nav && follow && !centered && fresh()) map.setView([fix.lat, fix.lon], Math.max(lastView?.z ?? 0, NAV_ZOOM));
  else if (lastView) map.setView(lastView.c, lastView.z); // repintado tras un cambio: el mismo encuadre
  else if (bounds.isValid()) map.fitBounds(bounds, fitPad()); else map.setView([30, 2], 4);
  if (focus) placeMarker(L, focus);
  // tocar (o mantener pulsado) el mapa: salir, parada o llegar aquí
  map.on('click contextmenu', e => { // i18n: no (eventos de Leaflet)
    const lat = +e.latlng.lat.toFixed(5), lon = +e.latlng.lng.toFixed(5);
    L.popup().setLatLng(e.latlng).setContent(`<b>${lat}, ${lon}</b>${pointBtns({lat, lon}, {ends: true})}${landButton({lat, lon})}`).openOn(map);
  });
  // pantalla completa; en Navegar, ◎ vuelve a seguir tu posición
  const button = (act, text, label) => L.Control.extend({onAdd: () => { const b = L.DomUtil.create('button', 'leaflet-bar mapfull-btn'); b.type = 'button'; b.dataset.act = act; // i18n: no (clase CSS)
    b.textContent = text; b.title = b.ariaLabel = label; return b; }});
  const B = nav ? button('navFollow', '◎', t('map.follow')) : button('mapFull', full ? '✕' : '⛶', full ? t('map.fullExit') : t('map.full'));
  new B({position: 'topleft'}).addTo(map);
  if (nav) gpsMark(L);
  // automático: si el mapa va a tirones, pasa a Ligero y se rehace (con el mismo encuadre)
  stopPaint = measurePaint(() => { S.settings.powerSlow = true; save(); toast(t('power.slow')); drawMe = null; render(); });
}

/** Márgenes al encuadrar la ruta: que no quede debajo de los modos ni de la hoja (abajo en el móvil, a la derecha en pantalla ancha). */
function fitPad() {
  const sh = $('.mapfull .sheet')?.getBoundingClientRect(), top = isFull() ? 70 : 20; // i18n: no (selector)
  if (!sh) return {paddingTopLeft: [20, top], paddingBottomRight: [20, 20]};
  const side = sh.top <= 1 && sh.left > 0; // la hoja a la derecha, a toda la altura
  return {paddingTopLeft: [20, top], paddingBottomRight: side ? [innerWidth - sh.left + 20, 20] : [20, innerHeight - sh.top + 20]};
}

/** Navegar: tu posición (flecha con el rumbo si te mueves) y el mapa que la sigue hasta que lo mueves con el dedo. */
function gpsMark(L) {
  let me = null;
  drawMe = f => {
    const ll = [f.lat, f.lon], dir = heading(f) != null;
    if (!me) me = L.marker(ll, {interactive: false, keyboard: false, zIndexOffset: 2000, icon: L.divIcon({className: 'me', html: ME_ICON, iconSize: [34, 34]})}).addTo(map);
    else me.setLatLng(ll);
    const i = me.getElement()?.firstChild;
    if (i) { i.classList.toggle('dir', dir); i.style.transform = dir ? `rotate(${f.heading}deg)` : ''; }
    recGrow();
    if (!follow) return;
    // te sigue con el acercamiento que elijas; solo la primera vez (y con ◎) se acerca hasta ver la calle. Quieto, no se repinta
    const z = centered ? map.getZoom() : Math.max(map.getZoom(), NAV_ZOOM), dy = belowTop(map); centered = true;
    const want = map.getSize().divideBy(2).add([0, dy]);
    if (z !== map.getZoom() || map.latLngToContainerPoint(ll).distanceTo(want) > 3) map.setView(map.unproject(map.project(ll, z).subtract([0, dy]), z), z, {animate: false});
  };
  map.on('dragstart', () => { follow = false; }); // arrastrarlo para mirar más allá: deja de seguirte hasta ◎ (i18n: no, evento)
  drawn = 0; listenGps();
  if (fresh()) drawMe(fix);
}
/** Cuánto bajar tu posición del centro del mapa para que no la tapen el aviso, la siguiente parada y los botones de arriba (px). */
function belowTop(map) {
  const box = map.getContainer().getBoundingClientRect(), h = map.getSize().y;
  // solo lo que está encima del mapa y en su mitad de arriba (en horizontal van al lado; sin viñetas, marcar va abajo)
  const over = [...document.querySelectorAll('.navi :is(.drive-top,.drive-next,.drive-mark)')].map(e => e.getBoundingClientRect()) // i18n: no (selector)
    .filter(r => r.height && r.left < box.right && r.right > box.left && r.top < box.top + h / 2);
  const low = Math.max(box.top, ...over.map(r => r.bottom));
  return Math.round(Math.min(Math.max(0, low - box.top) / 2, h / 4));
}
// un punto marcado o una grabación nueva en Navegar: el siguiente pintado rehace el mapa (con el mismo encuadre)
globalThis.addEventListener?.(LAYERS_EVENT, () => { drawMe = null; });
/** La pista que se graba en el mapa: la última línea con sus puntos nuevos y, tras un hueco, la línea nueva. */
function recGrow() {
  const ly = recording(S.layers), R = recDraw;
  if (!ly || !R || ly.id !== R.id) return;
  ly.lines.forEach((l, k) => {
    if (!R.lines[k]) { R.lines[k] = R.L.polyline([], {color: R.color, weight: 4}); R.group.addLayer(R.lines[k]); }
    if (k >= ly.lines.length - 2) R.lines[k].setLatLngs(toLatLng(l)); // solo cambian las dos últimas
  });
}
/** Con cada lectura del GPS: la velocidad y su línea (sin repintar la pantalla) y tu posición en el mapa. */
const listenGps = () => startGps(f => { paintGps(f); drawGps(f); }, paintGps);
/** Potencia con la que se hizo el mapa (js/power.js); cancela su medida de tirones; cuándo se movió por última vez y el movimiento que espera. */
let pw = POWER.normal, stopPaint = () => {}, drawn = 0, drawLater = null;
/** Tu posición en el mapa: en Ligero, cada pw.gapMs como mucho, y la última lectura al acabar la espera (no se queda atrás). */
function drawGps(f) {
  clearTimeout(drawLater);
  if (!drawMe) return;
  const wait = pw.gapMs - (performance.now() - drawn);
  if (!pw.gapMs || wait <= 0) { drawn = performance.now(); return drawMe(f); }
  drawLater = setTimeout(() => drawGps(f), wait);
}

/** Marcador del lugar de «Ver en el mapa»: se arrastra para corregir sus coordenadas, que se guardan al soltarlo. */
function placeMarker(L, p) {
  const m = L.marker([p.lat, p.lon], {draggable: true, autoPan: true, zIndexOffset: 1000, icon: new L.Icon.Default({className: 'placefix'})}).addTo(map); // encima de su número de parada
  m.bindPopup(popupPlace(p, {}, `<br><span class="small">${esc(t('map.dragPlace'))}</span>`)).openPopup();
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
    const attribution = pack.license || undefined; // las zonas de OpenStreetMap (ODbL) llevan su atribución en el mapa
    pack.roads.forEach(([cls, pts]) => group.addLayer(L.polyline(pts.map(([x, y]) => [y, x]), {color: cls === 1 ? '#b5651d' : cls === 2 ? '#8a6d3b' : '#a99f8a', weight: cls === 1 ? 2.5 : 1.5, dashArray: cls === 3 ? '3 4' : null, interactive: false, attribution})));
    pack.towns.forEach(([n, x, y, pop]) => group.addLayer(L.circleMarker([y, x], {radius: pop > 500000 ? 5 : 3, color: '#2b2a26', weight: 1, fillOpacity: .9}).bindTooltip(esc(n), {permanent: pop > 200000, direction: 'right', className: 'town'})));
  }
}

/** Quita el mapa y sale de pantalla completa al cambiar de pantalla. */
export function leave() {
  stopDrive(); stopVoice(); // Navegar no sigue en otra pantalla (y la pantalla vuelve a apagarse sola); la nota de voz se guarda
  stopPaint(); clearTimeout(drawLater); map?.remove(); map = null; drawMe = null; sheetOpen = null; moving = null; lastView = null; keep = false; wasNav = false; rbOpen = false;
  document.body.classList.remove('mapfull-on');
}

/* ---------- Acciones ---------- */
on('click', 'mapRoadbook', () => { rbOpen = true; render(); });
on('click', 'mapPlan', () => { rbOpen = false; render(); });
on('click', 'rbPrint', el => {
  // en papel, cada casilla con su posición y el dibujo de su cruce (también en coche o camión: el papel es de rally)
  const ly = followed(), T = ly ? prepare(ly, fuelPoints()) : null, o = osmOf(ly);
  const rows = rbRows(compute(scn()).legs, T).map(r => ({...(T ? {...pointAt(T, r.km), ...r, tulip: r.tulip ?? r.tul ?? tulipOf(T, r.km, o)} : r), label: rbLabel(r)}));
  return rbPrint(el.dataset.k, rows, ly?.name || scn().name || t('rb.title'), ly);
});
on('click', 'mapFull', () => { S.settings.mapFull = !isFull(); save(); render(); });
on('click', 'mapTab', el => { const k = el.dataset.k; sheetOpen = !(sheetOpen && tab === k); tab = k; keep = true; render(); }); // la pestaña abierta, otra vez: se pliega
// «Ver» una estación guardada (js/pistesui.js): el mapa en ella, sin la hoja encima
on('click', 'skiSee', async el => {
  const c = [+el.dataset.lat, +el.dataset.lon], go = () => map?.setView(c, SKI_ZOOM, {animate: false});
  if (!map) return;
  // con la capa apagada o sin nada elegido de lo que tiene, el mapa saldría vacío
  if (showStation(el.dataset.kinds.split(','))) { lastView = {c, z: SKI_ZOOM}; go(); await commit(); }
  go();
  if (isFull()) { sheetOpen = false; keep = true; render(); } else $('#lmap').scrollIntoView({block: 'center'});
});
on('click', 'navFollow', () => { follow = true; centered = false; if (fresh()) drawMe?.(fix); });
on('click', 'moveStart', el => { moving = el.closest('[data-all]').dataset.all.split(',').map(Number); map?.closePopup(); render(); });
on('click', 'moveCancel', () => { moving = null; render(); });
on('click', 'moveHere', () => { const i = moving, c = map.getCenter(); moving = null; return movePoint(i, c.lat, c.lng); });
on('click', 'markDel', async el => { // el punto por su hora (no solo su posición en la lista, que cambia al quitar otro)
  const ly = S.layers[+el.dataset.i], k = ly?.pts.findIndex(p => p.at === +el.dataset.at) ?? -1, p = ly?.pts[k]; if (!p || !sure(p.name)) return;
  ly.pts.splice(k, 1); await dropPhotos(markMedia([{pts: [p]}])); map?.closePopup(); drawMe = null; return commit(); }); // el mapa se rehace sin él
