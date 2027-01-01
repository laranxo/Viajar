// La ruta del escenario activo como paradas: la única forma de crearla y cambiarla. La usan Ruta y el Mapa.
// «Añadir parada» (pueblo, dirección, coordenadas, enlace o tu ubicación), la lista de paradas con sus tramos plegados
// (se ordenan arrastrando ⠿) y la barra de la ruta (km reales, motor, deshacer, invertir, ida y vuelta, ordenar).
import {rteStops} from './gpx.js';
import {html, th, raw} from './html.js';
import {t, has} from './i18n.js';
import {S, DB, scn, place, ensurePlace, allPlaces} from './model.js';
import {TERRAINS} from './defaults.js';
import {cname, isEurope} from './countries.js';
import {compute} from './calc.js';
import {legKm, legKey, parseLocation, nearestCountry, GUESS_KM, cachedRoute} from './geo.js';
import {routeProfile, hasEngine} from './vehicles.js';
import {CURVE_SRC} from './curves.js';
import {updateLegs, findPlaces, reverseGeocode, AVOID, curvyRoute} from './online.js';
import {options, actionBar, NUM_INPUT, link, moreMenu, dangerItem} from './components.js';
import {on, commit, render} from './events.js';
import {$, esc, toast, fmt, fmtDec, days, sleep, numOrNull, inputNum, sum} from './util.js';
import {stopsOf, editStops, rememberLegs, insertStop, removeStop, replaceStop, moveStop, reverseStops, roundTrip, loopPoints, insertLoop, trimBefore, trimAfter, optimizeStops,
  undo, redo, canUndo, canRedo} from './route.js';
import {mapFocus} from './track.js';
import {POLITE_DELAY} from './net.js';
import {ownKm} from './fitdays.js';
import {VISIT_MAX} from './stages.js';
import {loadWorld, countryAt} from './mapsvg.js';
import {findSaved} from './findlocal.js';
import {SITE_CATS} from './sites.js';
import {goLink} from './goalui.js';

/** Dónde va la próxima parada: 'best', 'start', 'end' o el índice de la parada delante de la que va. */
let where = 'best', found = [];
/** Dónde va la próxima parada en esta ruta: con menos de dos no se pregunta (primero la salida y luego la llegada). */
const spot = (sc = target()) => stopsOf(sc).length < 2 ? 'end' : where;

/* ---------- Qué ruta se edita ---------- */

/**
 * La ruta que se edita si no es la que está en uso: el borrador de «Nueva ruta» (js/routeformui.js). sc: la ruta; swap():
 * qué parada sustituye el lugar elegido (null: se añade); done(): repinta. null = la que está en uso.
 */
let other = null;
/** Pasa a editar otra ruta (o null: la que está en uso). */
export const editOther = x => { if (x !== other) where = 'best'; other = x; }; // «antes de la parada n» es de la otra ruta
/** La ruta que se está editando. */
export const target = () => other?.sc || scn();
/** Después de un cambio: guarda y repinta; en un borrador, solo repinta. */
export const done = () => other ? other.done() : commit();

/* ---------- Vistas ---------- */

/**
 * «Añadir parada»: un campo para todo, 📍 tu ubicación y dónde va. ask: qué se pregunta si ya se sabe dónde va (cambiar la
 * salida o la llegada); con inside, solo entre la salida y la llegada.
 */
export function addStopForm(sc = scn(), ask = '', inside = false) {
  const ids = stopsOf(sc), first = ask || ids.length < 2; // empezando: primero de dónde sales y luego a dónde vas
  const spots = [['best', t('stops.where.best')], ...inside ? [] : [['start', t('stops.where.start')], ['end', t('stops.where.end')]],
    ...ids.slice(1).map((id, i) => [String(i + 1), t('stops.where.before', {n: i + 2, name: place(id)?.name || id})])];
  return html`<div class="card addstop">
    ${first ? html`<label class="ask" for="sq">${ask || (ids.length ? t('stops.askTo') : t('stops.askFrom'))}</label>` : ''}
    <form class="srch" data-sub="stopSearch"><input id="sq" placeholder="${t('stops.ph')}" ${first ? '' : html`aria-label="${t('stops.add')}"`} autocomplete="off">
      <button class="pri">${t('stops.add')}</button><button type="button" data-act="stopHere" aria-label="${t('stops.here')}">📍 ${t('stops.hereBtn')}</button></form>
    ${first ? '' : html`<div class="row small"><label for="swhere">${t('stops.where')}</label><select id="swhere" data-ch="stopWhere">${options(spots, where)}</select></div>`}
    <ul class="res" id="sres"></ul>
  </div>`;
}

/** Barra de la ruta: cuántos tramos tienen km reales y el botón que los calcula; motor y «evitar»; deshacer y demás. */
export function routeBar(sc = scn()) {
  const src = sc.legs.filter(l => l.terrain !== 'ferry').map(l => legKm(l).src);
  const n = src.length, real = src.filter(x => x === 'osrm').length, est = src.filter(x => x === 'estimado').length, many = stopsOf(sc).length;
  // con su nombre corto a la vista: un símbolo solo (⇅ ↺ ⚡) no se entendía y en el móvil no hay «title» al pasar el ratón
  const btn = (act, icon, label, off) => html`<button class="sm" data-act="${act}" title="${t(label)}" ${off ? 'disabled' : ''}>${icon} ${t(label + '.s')}</button>`; // i18n: claves stops.*
  // lo que cambia el orden de todas las paradas, junto en «Ordenar ▾» con su frase entera (reglas de los botones)
  const item = (act, icon, label, off) => html`<button class="sm" data-act="${act}" ${off ? 'disabled' : ''}>${icon} ${t(label)}</button>`; // i18n: claves stops.*
  return html`${actionBar(t('ruta.realCount', {real, n}) + (est ? ' · ' + t('ruta.estCount', {n: est}) : ''), html`<button class="pri" data-act="legsReal">${t('ruta.real')}</button>`)}
  <div class="row routebar">
    <div><label for="eng">${t('map.engine')}</label><select id="eng" data-ch="routeEngine">${options([['osrm', t('map.engine.osrm')], ['ors', t('map.engine.ors')]], sc.engine || 'osrm')}</select></div>
    ${hasEngine(S.vehicle) ? html`<div><label for="avd">${t('map.avoid')}</label>
      <select id="avd" data-ch="routeAvoid">${options(avoidOpts(), sc.avoid || '')}</select></div>` : ''}
    <div class="btns">${btn('routeUndo', '↶', 'stops.undo', !canUndo(sc))}${btn('routeRedo', '↷', 'stops.redo', !canRedo(sc))}
      ${moreMenu([item('routeReverse', '⇅', 'stops.reverse', many < 2), item('routeRound', '↺', 'stops.round', many < 2), item('routeOptimize', '⚡', 'stops.optimize', many < 4)], {text: `${t('stops.order')} ▾`})}</div>
  </div>
  ${needsKey(sc) ? html`<div class="warn small">${th('map.orsKey', {settings: html`<a href="#ajustes">${t('nav.tab.ajustes')}</a>`})}</div>` : ''}
  ${carRouteNote(sc)}${curvyNote(sc)}`;
}

/** Qué se puede evitar: «buscar curvas» solo con perfil de turismo (moto, coche). */
const avoidOpts = () => AVOID.filter(k => k !== 'curvas' || curvyRoute({avoid: k})).map(k => [k, t(`map.avoid.${k || 'none'}`)]);
/** ¿Falta la clave de ORS? Con «buscar curvas» no se usa ORS: no hace falta. */
const needsKey = sc => sc.engine === 'ors' && !S.settings.orsKey && !curvyRoute(sc);
/** Con «buscar curvas»: cómo se elige la ruta y cuántos metros en curva por km tienen los tramos ya calculados. */
function curvyNote(sc) {
  if (!curvyRoute(sc)) return '';
  const c = sc.legs.map(l => cachedRoute(l)).filter(r => r?.curvy), km = sum(c.map(r => r.km));
  const m = km ? sum(c.map(r => r.curvy.perKm * r.km)) / km : null;
  return html`<p class="small muted">${th('map.curvy.note', {src: link(CURVE_SRC.url, CURVE_SRC.name)})}${m != null ? ' ' + t('map.curvy.avg', {m: fmt(m), n: c.length}) : ''}</p>`;
}

/**
 * Aviso de Panel y Ruta (B-03): el vehículo cuenta como camión pero tramos de la ruta salieron de OSRM coche, que no
 * mira sus medidas ni su peso (las del vehículo activo del usuario: con las que se pide la ruta, routePair). '' si no pasa.
 */
export function carRouteNote(sc) {
  const V = S.vehicle;
  if (!sc || routeProfile(V) !== 'hgv') return '';
  const n = sc.legs.filter(l => legKm(l).src === 'osrm' && cachedRoute(l).engine === 'OSRM coche').length; // i18n: no (nombre guardado)
  const tn = (+V.mma || +V.weight || 0) / 1000;
  return n ? html`<div class="warn small">🚚 ${t('ruta.carRoute', {n, h: fmtDec(+V.height || 0), tn: fmtDec(Math.round(tn * 10) / 10), settings: t('nav.tab.ajustes')})}</div>` : '';
}

/** Resumen de un tramo para su línea plegada: km, tipo de vía, peaje o ferri, noches, visita y qué evita. */
export function legSummary(l, r) {
  const k = legKm(l), ferry = l.terrain === 'ferry';
  return [ferry ? TERRAINS.ferry : `${fmt(k.km)} km${k.src === 'estimado' ? ' ≈' : ''} · ${TERRAINS[l.terrain] || l.terrain}`,
    ferry && r.ferryEur ? `${fmt(r.ferryEur)} €` : !ferry && r.toll ? t('stops.toll', {v: fmt(r.toll)}) : '',
    l.nights ? days(l.nights) : '', l.visit && !ferry ? `⏱ ${fmtDec(l.visit)} h` : '', l.avoid != null && !ferry ? `⛔ ${t(`map.avoid.${l.avoid || 'none'}`)}` : ''].filter(Boolean).join(' · ');
}

/** Los datos de un tramo: tipo de vía, km, peaje o ferri, noches y horas de visita en la llegada y qué evitar. */
export function legFields(l, r) {
  const k = legKm(l), ferry = l.terrain === 'ferry';
  return html`<div class="row">
    <div><label>${t('ruta.type')}<select data-f="terrain" data-ch="leg">${options(Object.entries(TERRAINS), l.terrain)}</select></label></div>
    ${ferry ? '' : html`<div><label>km<input ${NUM_INPUT} data-f="km" data-ch="leg" placeholder="${k.km}" value="${inputNum(l.km)}"></label>
      <span class="small muted">${k.src === 'osrm' ? t('ruta.kmReal', {date: k.date}) : has(`st.${k.src}`) ? t(`st.${k.src}`) : k.src}</span></div>`}
    <div><label>${ferry ? t('ruta.ferryEur') : t('ruta.tollEur')}<input ${NUM_INPUT} data-f="${ferry ? 'ferryEur' : 'toll'}" data-ch="leg" placeholder="${ferry ? (r.ferryEur ? Math.round(r.ferryEur) : '?') : (r.toll ? Math.round(r.toll) : 0)}" value="${inputNum(ferry ? l.ferryEur : l.toll)}"></label></div>
    <div><label>${t('ruta.nights')}<input type="number" min="0" inputmode="numeric" data-f="nights" data-ch="leg" placeholder="0" value="${l.nights ?? ''}"></label></div>
    ${ferry ? '' : html`<div><label>${t('ruta.visit')}<input type="number" min="0" max="${VISIT_MAX}" step="0.5" inputmode="decimal" data-f="visit" data-ch="leg"
      placeholder="0" value="${l.visit ?? ''}"></label></div>`}
    ${ferry || !hasEngine(S.vehicle) ? '' : html`<div><label>${t('map.avoid')}<select data-ch="legAvoid">${options(legAvoidOpts(), l.avoid ?? SAME)}</select></label></div>`}
  </div>`;
}
/** En el desplegable de un tramo, «como toda la ruta» (sin valor propio). */
const SAME = '*';
/** Qué se puede evitar en un tramo: lo de toda la ruta (dice qué es) o algo solo para él. */
const legAvoidOpts = () => [[SAME, t('map.avoid.same', {v: t(`map.avoid.${scn()?.avoid || 'none'}`)})], ...avoidOpts()];

/** Lista de paradas numeradas con su tramo plegado entre cada dos. */
export function stopsList(sc = scn()) {
  const ids = stopsOf(sc), R = compute(sc);
  if (!ids.length) return html`<p class="muted">${t('stops.none')}</p>`;
  return html`<ol class="stoplist">${ids.map((id, i) => { const p = place(id), l = sc.legs[i], r = R.legs.find(x => x.i === i) || {};
    return html`<li class="stop" data-s="${i}"><span class="drag" data-drag aria-hidden="true">⠿</span><b class="num">${i + 1}</b>
      <span class="nm">${p?.name || id} <span class="small muted">${p ? cname(p.country) : ''}${ids.indexOf(id) < i ? ` · ${t('stops.again', {n: ids.indexOf(id) + 1})}` : ''}</span></span>
      <span class="btns">${moreMenu([ // en la fila solo «⋯»: se arrastra con ⠿ y lo demás va dentro, con su frase
        html`<a class="btn sm" href="#mapa" data-act="placeMap" data-id="${id}">🗺️ ${t('ruta.seeMap')}</a>`,
        i ? html`<button class="sm" data-act="stopUp">↑ ${t('stops.up')}</button>` : '',
        i < ids.length - 1 ? html`<button class="sm" data-act="stopDown">↓ ${t('stops.down')}</button>` : '',
        i ? html`<button class="sm" data-act="stopTrimBefore">${t('stops.trimBefore')}</button>` : '',
        i < ids.length - 1 ? html`<button class="sm" data-act="stopTrimAfter">${t('stops.trimAfter')}</button>` : '',
        html`<button class="sm" data-act="stopLoop">🔁 ${t('stops.loop')}</button>`,
        dangerItem('stopDel', t('stops.del'))], {label: t('stops.more')})}</span></li>
    ${l ? html`<li class="leg" data-i="${i}"><details><summary>${legSummary(l, r)}</summary>${legFields(l, r)}</details></li>` : ''}`; })}</ol>`;
}

/* ---------- Añadir ---------- */

/** «Añadir a la ruta» en el globo de cualquier punto del mapa (lugar, sitio útil, punto importado o tocado). */
export const addButton = (p, w = '', label = t('map.addStop')) => `<button class="sm" data-act="stopAdd" data-lat="${p.lat}" data-lon="${p.lon}" data-n="${esc(p.name || '')}" data-c="${esc(p.country || '')}"${w ? ` data-w="${w}"` : ''}>${esc(label)}</button>`;
/** Los tres de un punto tocado en el mapa: salir de aquí, parada aquí (donde menos alargue) y llegar aquí. */
export const addButtons = p => [['start', t('stops.from')], ['best', t('stops.via')], ['end', t('stops.to')]].map(([w, l]) => addButton(p, w, l)).join(' ');

/** Mete un lugar en la ruta que se edita donde toque (o en lugar de la parada que se cambia) y lo dice. */
export function addToRoute(p, at = spot()) {
  const sc = target(), first = stopsOf(sc).length < 2, swap = other?.swap() ?? null;
  if (other?.slot === 'mid' && ['best', 'start', 'end'].includes(at)) at = 'mid'; // i18n: no — la salida y la llegada no cambian
  editStops(sc, (ids, legs) => swap != null ? replaceStop(ids, swap, p.id) : insertStop(ids, p.id, ids.length < 2 && !['start', 'end'].includes(at) ? 'end' : at, legs));
  if (first || !['best', 'start', 'end'].includes(where)) where = 'best'; // «antes de la parada n» vale para una vez: las paradas se han movido
  if (!sc.autoDays && !isEurope(p.country)) sc.days[p.country] ??= 7; // como las rutas de ejemplo: una semana por país fuera de Europa, para empezar
  if (!other) toast(t('stops.added', {name: p.name, n: stopsOf(sc).indexOf(p.id) + 1})); // en «Nueva ruta» ya se ve en su sitio
  return done();
}

/** País de un punto sin conexión: por las fronteras del mapa del mundo (cargado) o, cerca de la costa, el del lugar conocido más cercano. */
export const offlineCountry = (lat, lon) => countryAt(lat, lon) || nearestCountry(lat, lon, GUESS_KM);
/**
 * Lugar para un punto (coordenadas y, si se sabe, nombre y país): con conexión busca su nombre y país en OpenStreetMap;
 * sin ella, el país del lugar conocido más cercano. Solo países que tiene la app (si no, avisa y devuelve null).
 */
export async function pointPlace(lat, lon, name = '', cc = '', tol = 0.01) {
  if (!name || !DB.countries[cc]) {
    // sin conexión: el país por sus fronteras (mapa sin conexión) o, cerca de la costa, el del lugar conocido más cercano
    await loadWorld();
    let r = {cc: offlineCountry(lat, lon), name: ''};
    if (navigator.onLine) { try { r = await reverseGeocode(lat, lon); } catch { /* respaldo sin conexión */ } }
    name = name.split(',')[0] || r.name || `${fmt(lat, 4)} ${fmt(lon, 4)}`; // «Pueblo, provincia, país» → «Pueblo»
    cc = DB.countries[cc] ? cc : r.cc;
  }
  if (!DB.countries[cc]) { toast(cc ? t('ruta.place.noCountry', {name, c: cname(cc)}) : t('stops.noCountry', {name})); return null; }
  return ensurePlace({name, country: cc, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5)}, tol);
}
/** Un punto a la ruta, donde toque. */
export async function addPoint(lat, lon, name = '', cc = '', at = spot()) {
  const to = other, had = new Set(S.customPlaces.map(x => x.id)), p = await pointPlace(lat, lon, name, cc);
  if (to && p && !had.has(p.id) && p.id.startsWith('U_')) (to.made ||= new Set()).add(p.id); // creado para el borrador: si no se usa, se quita
  return p && to === other && addToRoute(p, at); // mientras se buscaba, se cerró (o se abrió) «Nueva ruta»: no va a otra ruta
}
/** Al soltar en el mapa, el sitio exacto: solo se reutiliza un lugar a menos de ~100 m (no la ciudad de al lado). */
const EXACT = 0.001;
/** Mete una parada en la posición i con el lugar de ese punto (arrastrar el «+» de un tramo en el mapa). */
export async function insertPoint(i, lat, lon) {
  const to = other, p = await pointPlace(lat, lon, '', '', EXACT);
  return p && to === other ? addToRoute(p, i) : commit(); // mientras se buscaba, se abrió «Nueva ruta»: no va a esa
}
/** Cambia la parada i (o las paradas [i, j…], el mismo lugar a la ida y a la vuelta) por el lugar de ese punto (arrastrar su número en el mapa o «mover con el centro»). */
export async function movePoint(i, lat, lon) {
  const ii = [i].flat(), p = await pointPlace(lat, lon, '', '', EXACT);
  if (!p) return commit(); // vuelve a su sitio
  editStops(scn(), ids => ii.reduce((out, k) => replaceStop(out, k, p.id), ids));
  toast(t('stops.moved', {n: ii.map(k => k + 1).join('·'), name: p.name}));
  return commit();
}

export const MAX_LAYER_STOPS = 100;
/** Puntos de un GPX o KML importado como paradas al final de la ruta: sus puntos o, si solo trae trazas, su inicio y su final. */
export async function layerStops(ly) {
  await loadWorld();
  // la ruta planificada (rte) si la trae, en su orden; si no, sus puntos; si no, el principio y el final de la pista
  const pts = (ly.rte?.length ? rteStops(ly.rte) : ly.pts.length ? ly.pts : [ly.lines[0]?.[0], ly.lines.at(-1)?.at(-1)].filter(Boolean).map(([lon, lat]) => ({lat, lon})))
    .slice(0, MAX_LAYER_STOPS);
  const ids = [];
  for (const x of pts) {
    // con nombre y cerca de un lugar conocido no hace falta preguntar a OpenStreetMap de qué país es
    const cc = x.name ? offlineCountry(x.lat, x.lon) : null, p = await pointPlace(x.lat, x.lon, x.name || '', cc || '');
    if (p && p.id !== ids.at(-1)) ids.push(p.id);
    if (!cc && navigator.onLine) await sleep(1100); // Nominatim: una petición por segundo como mucho
  }
  if (!ids.length) return toast(t('map.gpx.noStops'));
  editStops(scn(), old => old.at(-1) === ids[0] ? [...old, ...ids.slice(1)] : [...old, ...ids]);
  toast(t('map.gpx.stops', {n: ids.length, of: pts.length}));
  return commit();
}

on('change', 'stopWhere', el => { where = el.value; });
on('submit', 'stopSearch', async () => {
  const q = $('#sq').value.trim(), ul = $('#sres'); if (!q) return;
  const pos = parseLocation(q);
  if (pos) return addPoint(pos.lat, pos.lon);
  ul.innerHTML = String(html`<li class="muted">${t('map.searching')}</li>`);
  const mine = savedFound(q), r = await findPlaces(q);
  if (r.offline && navigator.onLine) toast(t('map.searchOffline'));
  // con conexión, lo de OpenStreetMap y debajo unos pocos de lo tuyo (los lugares ya salen arriba); sin ella, solo lo tuyo
  const local = r.results.length ? mine.filter(x => x.kind !== 'place').slice(0, SAVED_TOO) : mine;
  found = [...r.results, ...local];
  const li = (x, i) => html`<li><span>${x.icon ? x.icon + ' ' : ''}${x.name}</span>
    <span class="btns">${raw(goLink({...x, name: x.short}))}<button class="sm pri" data-act="stopPick" data-i="${i}">${t('stops.add')}</button></span></li>`;
  const mineList = local.length ? html`<li class="muted small">💾 ${t('map.find.saved')}</li>${local.map((x, i) => li(x, r.results.length + i))}` : '';
  ul.innerHTML = String(found.length ? html`${r.results.map(li)}${mineList}`
    : html`<li class="muted">${t('map.noResults')}</li>`);
});
/** Con conexión, cuántos de lo guardado salen debajo de los de OpenStreetMap. */
const SAVED_TOO = 5;
/** Lo guardado en el móvil que encaja con la búsqueda: lugares, ★ Mis sitios, sitios útiles, puntos y viñetas de tus pistas. */
const savedFound = q => findSaved(q, {places: allPlaces(), favs: Object.values(S.siteFavs || {}),
  sites: [S.live.osmSites?.items || [], S.ioSites?.items || []], layers: S.layers || []}, {cat: k => SITE_CATS[k] || {}, cname});
on('click', 'stopPick', el => { const x = found[+el.dataset.i]; if (!x) return; found = []; return addPoint(x.lat, x.lon, x.short, x.country); });
on('click', 'stopHere', () => {
  if (!navigator.geolocation) return toast(t('stops.noGps'));
  toast(t('stops.locating'));
  const to = other; // el GPS puede tardar: si entretanto se cierra «Nueva ruta», no va a otra ruta
  navigator.geolocation.getCurrentPosition(p => to === other && addPoint(p.coords.latitude, p.coords.longitude), () => toast(t('stops.noGps')), {enableHighAccuracy: true, timeout: 20000});
});
// toca un punto del mapa, un lugar, un sitio útil o un punto importado: «Añadir a la ruta»
on('click', 'stopAdd', el => addPoint(+el.dataset.lat, +el.dataset.lon, el.dataset.n, el.dataset.c, el.dataset.w || spot()));

/* ---------- Cambiar ---------- */

const stopIndex = el => +el.closest('[data-s]').dataset.s;
const change = fn => { editStops(target(), fn); return done(); };
on('click', 'stopUp', el => { const i = stopIndex(el); return change(ids => moveStop(ids, i, i - 1)); });
on('click', 'stopDown', el => { const i = stopIndex(el); return change(ids => moveStop(ids, i, i + 1)); });
on('click', 'stopDel', el => { const i = stopIndex(el); return change(ids => removeStop(ids, i)); });
on('click', 'stopTrimBefore', el => { const i = stopIndex(el); return change(ids => trimBefore(ids, i)); });
on('click', 'stopTrimAfter', el => { const i = stopIndex(el); return change(ids => trimAfter(ids, i)); });
// 🔁 vuelta circular de un día desde la parada; si no te gusta, ↶ Deshacer y otra vez: gira 90° cada vez. Sin puntos en el
// mar ni fuera de los países de la app (prueba los cuatro lados) y con una petición por segundo a Nominatim.
let loopTurn = 0, looping = false;
on('click', 'stopLoop', async el => {
  if (looping) return;
  const i = stopIndex(el), sc = scn(), P = place(stopsOf(sc)[i]), km = ownKm(), loop = [];
  if (!P) return;
  looping = true;
  try {
    await loadWorld();
    const onLand = q => DB.countries[countryAt(q.lat, q.lon)];
    let pts = null;
    for (let k = 0; k < 4 && !pts; k++) { const c = loopPoints(P, km, loopTurn++); if (c.every(onLand)) pts = c; }
    if (!pts) return toast(t('stops.loopSea', {name: P.name}));
    for (const [k, q] of pts.entries()) {
      if (k && navigator.onLine) await sleep(POLITE_DELAY); // Nominatim: una petición por segundo
      const x = await pointPlace(q.lat, q.lon, '', '', EXACT);
      if (!x) return commit();
      loop.push(x.id);
    }
    if (scn() !== sc || stopsOf(sc)[i] !== P.id) return; // la ruta cambió mientras tanto: no se mete donde no toca
    editStops(sc, ids => insertLoop(ids, i, loop));
    toast(t('stops.loopDone', {km: fmt(km), name: P.name}));
    return commit();
  } finally { looping = false; }
});
on('click', 'routeReverse', () => change(reverseStops));
on('click', 'routeRound', () => change(roundTrip));
on('click', 'routeOptimize', () => change(optimizeStops));
on('click', 'routeUndo', () => { undo(scn()); return commit(); });
on('click', 'routeRedo', () => { redo(scn()); return commit(); });
// «Ver en el mapa»: el enlace lleva al mapa centrado en el lugar; si ya estás en el mapa, se repinta centrado
on('click', 'placeMap', el => { mapFocus.place = el.dataset.id; if (globalThis.location?.hash === '#mapa') render(); });

// fecha de salida de la ruta en uso (Ruta y Calendario): la suya, no la de las demás
on('change', 'tripStart', el => { scn().start = el.value; return commit(); });

const NUM_FIELDS = ['km', 'toll', 'ferryEur', 'nights', 'visit'];
on('change', 'leg', el => {
  const sc = scn(), l = sc.legs[+el.closest('[data-i]').dataset.i], f = el.dataset.f;
  rememberLegs(sc);
  const v = NUM_FIELDS.includes(f) ? numOrNull(el.value) : el.value;
  l[f] = f === 'visit' && v != null ? Math.min(Math.max(v, 0), VISIT_MAX) || null : v; // horas de visita: de 0 a VISIT_MAX
  return commit();
});

/** Otro motor u otro «evitar»: los trazados de los tramos de esta ruta se vuelven a pedir con «Calcular km reales». */
function routeOption(k, v) {
  const sc = scn(); sc[k] = v;
  sc.legs.forEach(l => { delete S.live.osrm[legKey(l)]; delete S.live.osrm[`${l.b}>${l.a}`]; });
  toast(t('stops.recalc'));
  return commit();
}
// ⛔ evitar solo en un tramo (o volver a lo de toda la ruta): se vuelve a pedir su trazado (el del tramo al revés, si es
// de otro tramo de la ruta, se queda: es la vuelta, con lo suyo)
on('change', 'legAvoid', el => {
  const sc = scn(), l = sc.legs[+el.closest('[data-i]').dataset.i];
  rememberLegs(sc);
  if (el.value === SAME) delete l.avoid; else l.avoid = el.value;
  delete S.live.osrm[legKey(l)];
  if (!sc.legs.some(x => x.a === l.b && x.b === l.a)) delete S.live.osrm[`${l.b}>${l.a}`];
  toast(t('stops.recalc'));
  return commit();
});
on('change', 'routeEngine', el => routeOption('engine', el.value));
on('change', 'routeAvoid', el => routeOption('avoid', el.value));
on('click', 'legsReal', async () => {
  if (!navigator.onLine) return toast(t('u.offline'));
  const sc = scn();
  if (needsKey(sc)) return toast(t('map.needKey'));
  toast(t('u.computing'));
  // el botón reintenta también los tramos cuyas alturas fallaron hoy
  let stop = '';
  const n = await updateLegs(sc, (i, total) => toast(t('ruta.legOf', {i, total})), {retry: true, onWait: s => toast(t('ruta.reliefWait', {s})), onStop: m => { stop = m; }});
  toast(stop ? t('ruta.quota', {error: stop}) : t('ruta.updated', {n}));
  return commit();
});

/* ---------- Arrastrar ⠿ para ordenar (dedo o ratón); cerca del borde de la pantalla, la página se desplaza sola ---------- */
const EDGE = 70;
function dragStart(e) {
  const h = e.target.closest?.('[data-drag]'); if (!h) return;
  const li = h.closest('[data-s]'), list = li.parentElement;
  e.preventDefault(); li.classList.add('dragging');
  let over = li, y = e.clientY, x = e.clientX, live = true;
  const pick = () => {
    // por debajo de lo que tape (un aviso, la barra de pestañas)
    const el = document.elementsFromPoint(x, y).map(n => n.closest('[data-s]')).find(n => n?.parentElement === list);
    if (el && el.parentElement === list && el !== over) { over.classList.remove('drop'); over = el; if (el !== li) el.classList.add('drop'); }
  };
  const scroll = () => {
    if (!live) return;
    const v = y < EDGE ? -12 : y > innerHeight - EDGE ? 12 : 0;
    if (v) { scrollBy(0, v); pick(); }
    requestAnimationFrame(scroll);
  };
  const move = ev => { x = ev.clientX; y = ev.clientY; pick(); };
  const up = () => {
    live = false;
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    li.classList.remove('dragging'); over.classList.remove('drop');
    const from = +li.dataset.s, to = +over.dataset.s;
    if (from !== to) change(ids => moveStop(ids, from, to));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  requestAnimationFrame(scroll);
}
globalThis.document?.addEventListener?.('pointerdown', dragStart);
