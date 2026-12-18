// En ruta: la pantalla del día. Dónde estás, siguiente parada, combustible, frontera y mantenimiento.
// Avanza sola con el cuentakilómetros que apuntas en Hoy; el tramo se puede elegir a mano si te desvías.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, scn, cname, journal} from '../model.js';
import {compute} from '../calc.js';
import {checklist} from '../formalities.js';
import {tripDue} from '../maint.js';
import {stationFor, monthPower, muggy} from '../climate.js';
import {daysOf, entriesOf, FUEL_CAT} from '../journal.js';
import {kpi, options, link, actionBar, passTag, NUM_INPUT} from '../components.js';
import {on, commit, render} from '../events.js';
import {fmt, toast, here, haversine, fdate, month, list, days, shareText, numOrNull, hoursAgo} from '../util.js';
import {routeAhead} from '../geo.js';
import {reliefAhead} from '../relief.js';
import {eur} from '../money.js';
import {hasEngine} from '../vehicles.js';
import {tripNow, kmBefore, position, lastOdo, startOdo, fuelNow, litersBetween} from '../trip.js';
import {sitesAhead, SITE_CATS} from '../sites.js';
import {sitesOnRoute, siteFilters, siteRow, siteCats, siteKm, allSites, favAlerts} from '../sitesui.js';
import {updateMeteo, updateWind, updateAlerts} from '../weathernet.js';
import {emergency, retText, okText, retStatus, TIPS, TIPS_SRC} from '../retplan.js';
import {limitsAhead, issueText} from '../limitsui.js';
import {landView} from '../landui.js';
import {readyItems, readyData, readyList, getMissing} from '../ready.js';
import {driving, awake, startDrive, stopDrive} from '../drive.js';
import {ALERT_SRC, ALERTS_STALE, EFFIS_DAYS, FIRE_KM, FIRE_STEPS, alertsSummary} from '../alerts.js';
import {METEO_SRC, DUST_SRC, GUST_SRC, METEO_DAYS, WIND_HOURS, WIND_STALE, WIND_STEPS, DUST_LIMITS, meteoIcon, meteoWarnings,
  windSummary, windSide, sideName, compass, officialWarnings} from '../meteo.js';

/**
 * Lo guardado por escenario: tramo elegido (i) y cuentakilómetros al elegirlo (odo), y los litros
 * que apuntaste (fuel) con el cuentakilómetros de ese momento (fuelOdo).
 */
const saved = () => { const id = scn().id; S.trip ??= {}; return (S.trip[id] ??= {i: 0, fuel: null}); };
/** Último cuentakilómetros del diario activo. */
const odoNow = () => lastOdo(daysOf(journal().id));

/** Dónde estás: el tramo elegido más lo recorrido desde entonces según el cuentakilómetros. */
function where(R, P) {
  const now = odoNow();
  // sin tramo elegido con cuentakilómetros, se cuenta desde la salida
  const from = P.odo > 0 ? P : P.i ? {i: P.i} : {i: 0, odo: startOdo(daysOf(journal().id), S.settings.start)?.odo};
  return {...position(R.legs, from, now), now, from};
}

/** Subidas largas y bajadas fuertes en los próximos 150 km (del perfil de altura de Ruta › Relieve). */
function reliefNext(R, i, kmIn) {
  const A = reliefAhead(R.legs, i, kmIn).slice(0, 3);
  const line = x => { const v = {in: fmt(x.in), km: fmt(x.km), m: fmt(x.dh), pct: fmt(x.grade * 100, 1), top: fmt(x.top)}; return x.kind === 'up' ? `${x.pass ? '' : '⛰ '}${t('er.climb', v)}` : `↘ ${t('er.descent', v)}`; };
  return A.length ? html`<ul class="dense small">${A.map(x => html`<li>${passTag(x)}${line(x)}</li>`)}</ul>` : '';
}

/** Clima normal del mes en la estación del tramo: temperaturas de la estación y el resto de NASA POWER (estimado). */
function climateNow(st, m) {
  const p = monthPower(st, m);
  return html`<h2>${t('er.climate', {st: st.name, m: month(m)})} ${hq('enruta.clima')}</h2><p>${t('er.temps', {max: fmt(st.tmax[m], 1), min: fmt(st.tmin[m], 1)})}${p ? html`<br>
    ${t('er.power', {rain: days(p.rdays), mm: fmt(p.prcp), wind: fmt(p.wind), strong: days(p.wdays), sun: fmt(p.sun, 1), wh: fmt(p.wh100)})}${muggy(p.hi, p.t) ? html` · <b>${t('er.muggy', {t: fmt(p.hi, 1)})}</b>` : ''}
    <span class="small muted">(${link(st.power.url, st.power.source_name)}, ${t('st.estimado')})</span>` : ''}</p>`;
}

/** Pinta En ruta: avisos, dónde estás, siguiente parada, combustible, sitios, frontera, mantenimiento, tiempo y clima. */
export function view() {
  const R = compute(scn()), V = S.vehicle, P = saved();
  if (!R.legs.length) return html`<h1>${t('nav.tab.enruta')}</h1><p class="muted">${t('er.noLegs')}</p>`;
  const W = where(R, P), i = W.i, usable = R.cap - (+V.reserve || 0), rate = R.kmTotal ? R.litersTotal / R.kmTotal : 0;
  // lo gastado, con el consumo de cada tramo recorrido (terreno y relieve), no con el medio del viaje (B-01)
  const spent = d => litersBetween(R.legs, W.km - d, W.km, rate);
  const real = fuelNow({fuel: P.fuel, odo: P.fuelOdo}, entriesOf(journal().id).filter(e => e.cat === FUEL_CAT), W.now, spent, R.cap);
  const plan = Math.max(0, (i ? R.legs[i - 1].fuelEnd : R.fuel0) - litersBetween(R.legs, kmBefore(R.legs, i), W.km, rate));
  const fuel = real ? real.liters : plan;
  const due = V.maint?.tasks?.length && V.maint.odo != null ? tripDue(V.maint, R.legs, S.settings.start, R.cal.at(-1)?.to) : [];
  const T = tripNow(R, i, fuel, usable, checklist(R.legs), due, W.km), L = T.leg;
  const st = stationFor(L.A), month = new Date().getMonth();
  const FS = {ok: 'info', justo: '', no: 'bad'}; // clase del aviso; texto en er.fuel.*
  const engine = hasEngine(V); // en bici no hay litros, autonomía ni gasolineras
  const kmIn = W.km - kmBefore(R.legs, i), toNext = W.auto ? Math.max(0, kmBefore(R.legs, i + 1) - T.km) : L.km;
  if (driving()) return driveView(R, T, i, kmIn, toNext, engine);
  return html`<h1>${t('nav.tab.enruta')}</h1>
  <div class="card mgrid">
    ${engine ? html`<div><label for="tr_l">${t('er.litersNow')}</label><input id="tr_l" ${NUM_INPUT} data-ch="tripFuel" value="${real?.from === 'manual' && !real.used ? P.fuel : ''}" placeholder="${fmt(fuel)}"></div>` : ''}
    <div><label for="tr_i">${t('er.iAm')}</label><select id="tr_i" data-ch="tripLeg">${options(R.legs.map((r, k) => [String(k), `${k + 1}. ${r.A.name}`]), String(i))}</select></div>
    <div class="btns"><button class="sm" data-act="tripMove" data-d="-1" ${i ? '' : 'disabled'}>◀ ${t('er.prev')}</button><button class="sm pri" data-act="tripMove" data-d="1" ${i < R.legs.length - 1 ? '' : 'disabled'}>${t('er.arrived')} ▶</button>${hq('enruta.donde')}</div>
  </div>
  ${actionBar('', html`<button data-act="driveOn">🚐 ${t('er.drive')}</button>${hq('enruta.conduccion')}`)}
  ${windStrip(L.A.country)}
  ${alertsStrip()}
  ${odoNote(R, W)}
  ${favAlerts(R.legs, i, kmIn)}
  ${limitsStrip(R, i, kmIn)}
  <div class="kpis">
    ${kpi(fmt(T.km) + ' km', t('er.done', {km: fmt(T.left)}))}
    ${engine ? kpi(T.range != null ? fmt(T.range) + ' km' : '—', t('er.range', {l: fmt(fuel)})) : ''}
    ${hq('enruta.cifras', true)}
  </div>
  ${engine ? html`<p class="small muted">${real ? real.from === 'lleno' ? t('er.l.full', {odo: fmt(real.odo)}) : t('er.l.manual') : t('er.l.plan')}${real?.used ? t('er.l.used', {l: fmt(real.used)}) : ''}.</p>` : ''}
  <h2>${t('er.next', {name: L.B.name})} <span class="small muted">· ${cname(L.B.country)}</span> ${hq('enruta.siguiente')}</h2>
  <p>${L.l.terrain === 'ferry' ? html`⛴ ${TERRAINS.ferry}${L.ferryEur ? ` · ${eur(L.ferryEur)}` : ''}` : html`${fmt(L.km)} km · ${TERRAINS[L.l.terrain]}${engine ? ` · ${fmt(L.liters)} l` : ''}${L.toll ? ` · ${t('er.toll', {v: eur(L.toll, 2, L.A.country)})}` : ''}${W.auto ? ` · ${t('er.left', {km: fmt(toNext)})}` : ''}`}</p>
  ${reliefNext(R, i, kmIn)}
  ${!engine ? '' : html`<h2>${t('er.fuel')} ${hq('enruta.combustible')}</h2>
  ${T.fuelNext ? html`<div class="warn ${FS[T.fuelState] ?? ''}"><b>${FS[T.fuelState] != null ? t(`er.fuel.${T.fuelState}`) : ''}</b>. ${th('er.fuel.next', {name: html`<b>${T.fuelNext.name}</b>`, km: fmt(T.toFuel), l: fmt(T.need)})}</div>` : html`<p class="muted">${t('er.fuel.none')}</p>`}`}
  ${nearSites(R, i, kmIn)}
  ${landView()}
  <h2>${t('er.border')} ${hq('enruta.frontera')}</h2>
  ${T.nextBorder ? html`<p>${T.nextBorder.via === 'ferri' ? '⛴' : '🛂'} ${cname(T.nextBorder.from)} → ${cname(T.nextBorder.to)} · ${T.nextBorder.A.name} → ${T.nextBorder.B.name} · ${t('er.border.at', {km: fmt(Math.max(0, kmBefore(R.legs, T.nextBorder.i) - T.km)), done: T.nextBorder.done, n: T.nextBorder.steps.length})} <a href="#fronteras">${t('er.see')}</a></p>` : html`<p class="muted">${t('er.border.none')}</p>`}
  <h2>${t('ready.title')} ${hq('enruta.listo')}</h2>
  <div id="ready" aria-live="polite"><p class="small muted">${t('ready.checking')}</p></div>
  ${retView(L)}
  <h2>${t('nav.tab.mantenimiento')} ${hq('enruta.mantenimiento')}</h2>
  ${!V.maint?.tasks?.length || V.maint.odo == null ? html`<p class="muted">${th('er.maint.setup', {link: html`<a href="#mantenimiento">${t('nav.tab.mantenimiento')}</a>`})}</p>`
    : T.maint.length || T.overdue.length ? html`<ul class="dense">${T.overdue.map(x => html`<li class="bad">${t('er.maint.over', {task: x.t.name.split(':')[0]})}</li>`)}${T.maint.map(x => html`<li>${x.inKm <= 0 ? t('er.maint.now', {task: x.t.name.split(':')[0]}) : t('er.maint.in', {km: fmt(x.inKm), task: x.t.name.split(':')[0]})}</li>`)}</ul>` : html`<p class="muted">${t('er.maint.none')}</p>`}
  ${meteoView(R, i)}
  ${st ? climateNow(st, month) : ''}`;
}

/**
 * Modo conducción (D-15): solo lo de ir al volante, en grande (siguiente parada y km que faltan, autonomía, próxima
 * gasolinera, viento, avisos y restricciones de la ruta) y los botones de avanzar tramo y salir.
 */
function driveView(R, T, i, kmIn, toNext, engine) {
  const L = T.leg, big = (label, value, sub = '') => html`<div><small>${label}</small><b>${value}</b>${sub ? html`<span>${sub}</span>` : ''}</div>`;
  return html`<section class="drive" aria-label="${t('er.drive')}">
  <div class="drive-top"><span class="small">${awake() ? t('er.drive.awake') : t('er.drive.sleep')}</span><button class="pri" data-act="driveOff">✕ ${t('er.drive.exit')}</button></div>
  <div class="drive-next">${big(t('er.drive.next'), L.B.name, `${L.l.terrain === 'ferry' ? '⛴ ' + TERRAINS.ferry : fmt(toNext) + ' km'} · ${cname(L.B.country)}`)}</div>
  ${engine ? html`<div class="drive-kpis fuel-${T.fuelState}">${big(t('er.drive.range'), T.range != null ? fmt(T.range) + ' km' : '—')}
    ${big(t('er.drive.fuel'), T.fuelNext ? fmt(T.toFuel) + ' km' : '—', T.fuelNext?.name || '')}</div>` : ''}
  ${windStrip(L.A.country)}${alertsStrip()}${limitsStrip(R, i, kmIn)}
  <div class="drive-btns"><button data-act="tripMove" data-d="-1" ${i ? '' : 'disabled'}>◀ ${t('er.prev')}</button><button class="pri" data-act="tripMove" data-d="1" ${i < R.legs.length - 1 ? '' : 'disabled'}>${t('er.arrived')} ▶</button></div>
  </section>`;
}

/** Al salir de En ruta, fuera el modo conducción (y la pantalla vuelve a apagarse sola). */
export function leave() { stopDrive(); }

/** Las próximas paradas (lugares de llegada de los tramos desde el actual), sin repetir. */
const nextStops = (R, i, n = 4) => [...new Map(R.legs.slice(i).map(r => [r.B.id || r.B.name, r.B])).values()].slice(0, n);

/** Tiempo de los próximos días en las próximas paradas (Open-Meteo), con sus avisos. */
function meteoView(R, i) {
  const M = S.live.meteo, stops = nextStops(R, i), names = stops.map(p => p.name).join();
  const pts = M && M.points.map(p => p.name).join() === names ? M.points : null, warn = pts ? meteoWarnings(pts, S.vehicle) : [];
  return html`<h2>${t('er.wx')} ${hq('enruta.tiempo')}</h2>
  ${actionBar('', html`<button class="pri" data-act="meteoGet">${pts ? t('er.wx.update') : t('er.wx.get')}</button>`)}
  ${pts ? html`${warn.length ? html`<div class="warn">⚠ ${warn.slice(0, 4).join(' · ')}${warn.length > 4 ? '…' : ''}</div>` : ''}
    <div class="scroll"><table class="stack"><thead><tr><th>${t('er.stop')}</th>${pts[0].days.map(x => html`<th>${x.d.slice(8)}/${x.d.slice(5, 7)}</th>`)}</tr></thead><tbody>
    ${pts.map(p => html`<tr><td data-l="${t('er.stop')}">${p.name}</td>${p.days.map(x => html`<td data-l="${x.d.slice(8)}/${x.d.slice(5, 7)}" class="small">${dayCell(x)}</td>`)}</tr>`)}
    </tbody></table></div>
    <p class="small muted">${th('er.wx.src', {meteo: link(METEO_SRC.url, METEO_SRC.name), dust: link(DUST_SRC.url, DUST_SRC.name), when: when(M.at)})}</p>`
    : html`<p class="small muted">${t('er.wx.offline', {n: METEO_DAYS, stops: list(stops.map(p => p.name))})}</p>`}`;
}

/** Una casilla de la tabla de 5 días: icono, máx./mín. y, si los hay, lluvia, rachas y polvo. */
function dayCell(x) {
  const gust = x.gust ?? x.wind; // previsiones guardadas antes de pedir las rachas
  return html`${meteoIcon(x.code)} ${Math.round(x.max)}° / ${Math.round(x.min)}°${x.rain >= 1 ? html`<br>${Math.round(x.rain)} mm` : ''}${gust >= 40 ? html`<br>💨 ${Math.round(gust)}` : ''}${x.dust >= DUST_LIMITS[0] ? html`<br>🌫 ${Math.round(x.dust)}` : ''}`;
}

const when = at => fdate(at, 'stamp');
const LEVEL = [['info', '🟢'], ['', '🟡'], ['bad', '🔴']];

/**
 * Viento y tormentas: una línea arriba con el viento de ahora donde estás y lo peor de las próximas horas
 * en los próximos 150 km, con el semáforo según el vehículo. cc = país donde estás (para los avisos oficiales).
 */
function windStrip(cc) {
  const M = S.live.wind, [offName, offUrl] = officialWarnings(cc, DB.countries[cc]?.region);
  const btns = html`<span class="btns"><button class="sm" data-act="windGet">📍 ${t('u.update')}</button>${link(offUrl, t('er.wind.official', {name: offName}))}${hq('enruta.viento')}</span>`;
  if (!M?.points?.length) return html`<div class="warn info small">💨 ${navigator.onLine ? t('er.wind.auto') : t('er.wind.offline')} ${btns}</div>`;
  const sum = windSummary(M.points, S.vehicle), p = M.points[0], n = p.now, [cls, dot] = LEVEL[sum.lvl], age = hoursAgo(M.at);
  const side = n && windSide(n.dir, p.bearing);
  return html`<div class="warn ${cls} small">
    <b>${dot} ${M.gps ? t('er.wind.now') : t('er.wind.nowLeg')}:</b> ${n ? html`${meteoIcon(n.code)} ${t('er.wind.cur', {wind: Math.round(n.wind), gust: Math.round(n.gust), dir: compass(n.dir)})}${side ? html`, <b>${sideName(side)}</b>` : ''}` : '—'}.
    <b>${t('er.wind.next', {h: WIND_HOURS})}:</b> ${sum.items.length ? sum.items.slice(0, 3).map(r => r.text).join(' · ') : t('er.wind.calm', {km: WIND_STEPS.at(-1)})}.
    <span class="muted">${age >= WIND_STALE ? html`<b>${t('er.wind.ago', {h: fmt(age)})}</b>` : t('er.wind.at', {h: fdate(M.at, 'time')})} · ${link(METEO_SRC.url, METEO_SRC.short)}, ${link(DUST_SRC.url, 'CAMS')}, ${th('er.wind.thr', {src: link(GUST_SRC.url, 'AEMET')})}</span>
    ${btns}</div>`;
}

/**
 * Avisos oficiales e incendios (solo en EE. UU. y Canadá): una línea con lo peor por delante y, plegada, la lista entera.
 * Fuera de Norteamérica no sale nada.
 */
/** Lo que no vale para tu vehículo en los próximos 150 km (Ruta › Restricciones), en rojo. */
function limitsStrip(R, i, kmIn) {
  const list = limitsAhead(R, i, kmIn);
  if (!list.length) return '';
  const [x, ...rest] = list, cls = list.some(y => y.issues.some(k => k.lvl > 1)) ? 'bad' : '';
  return html`<div class="warn ${cls} small"><b>${t('lim.ahead', {km: fmt(x.ahead)})}</b> ${x.issues.map(issueText).join(' · ')}${x.name ? ` — ${x.name}` : ''}${rest.length ? ` · ${t('al.more', {n: rest.length})}` : ''} · <a href="#ruta">${t('lim.title')}</a> ${hq('ruta.restricciones')}</div>`;
}

function alertsStrip() {
  const A = S.live.alerts;
  if (!A) return '';
  const sum = alertsSummary(A), [cls, dot] = LEVEL[sum.lvl], age = hoursAgo(A.at), used = A.src || ['nws', 'eccc', 'fires'];
  const names = {nws: 'NWS', eccc: 'Environment Canada', fires: 'NIFC', effis: 'EFFIS (Copernicus)'}; // i18n: no (nombres propios)
  const src = html`<span class="muted">${age >= ALERTS_STALE ? html`<b>${t('er.wind.ago', {h: fmt(age)})}</b>` : t('er.wind.at', {h: fdate(A.at, 'time')})} · ${used.map((k, i) => html`${i ? ', ' : ''}${link(ALERT_SRC[k].url, names[k])}`)}${hq('enruta.avisos')}</span>`;
  const v = {km: FIRE_STEPS.at(-1), fkm: FIRE_KM, days: EFFIS_DAYS}, onlyFires = used.every(k => k === 'effis'); // fuera de Norteamérica no hay avisos
  const title = onlyFires ? t('al.titleFires') : t('al.title');
  if (!sum.items.length) return html`<div class="warn info small"><b>🟢 ${title}:</b> ${onlyFires ? t('al.noneFires', v) : t('al.none', v)}. ${src}</div>`;
  const [first, ...rest] = sum.items;
  return html`<div class="warn ${cls} small"><b>${dot} ${title}:</b> ${first.text}${rest.length ? html`<details><summary>${t('al.more', {n: rest.length})}</summary><ul class="dense">${rest.map(x => html`<li>${x.text}</li>`)}</ul></details>` : ''} ${src}</div>`;
}

/** Puntos por delante según el cuentakilómetros: los del viento (donde estás y cada 50 km) u otros (steps, km). */
function aheadPoints(steps = WIND_STEPS) {
  const R = compute(scn()), W = where(R, saved());
  return R.legs.length ? routeAhead(R.legs, W.i, W.km - kmBefore(R.legs, W.i), steps) : [];
}

/**
 * Descarga el viento de ahora, los incendios por delante y, en EE. UU. y Canadá, los avisos oficiales; gps: el primer punto es la
 * posición del móvil (pide permiso si hace falta). Devuelve si llegó el viento.
 */
async function getWind(gps) {
  const pts = aheadPoints(), pos = gps && await here();
  if (pos) pts[0] = {...pts[0] || {km: 0, to: ''}, ...pos};
  const fire = aheadPoints(FIRE_STEPS);
  if (pos && fire.length) fire[0] = {...fire[0], ...pos};
  const [ok] = await Promise.all([updateWind(pts, !!pos), updateAlerts(pts, fire)]);
  return ok;
}

const geoGranted = () => navigator.permissions?.query({name: 'geolocation'}).then(p => p.state === 'granted').catch(() => false) ?? Promise.resolve(false);
let lastTry = 0;
/**
 * Al abrir En ruta con conexión: renueva el viento si tiene más de 1 hora, si ya hay permiso de GPS y no se usó
 * o, sin GPS, si el cuentakilómetros dice que te has movido más de 25 km. Renueva también los incendios (y en EE. UU.
 * y Canadá los avisos oficiales) si tienen más de 1 hora. Un intento cada 5 min como mucho.
 */
export async function after() {
  if (!driving()) fillReady();
  const M = S.live.wind, A = S.live.alerts;
  if (!navigator.onLine || Date.now() - lastTry < 3e5) return;
  const fresh = M?.points?.length && hoursAgo(M.at) < WIND_STALE, ahead = aheadPoints();
  const alertsDue = ahead.length > 0 && !(A && hoursAgo(A.at) < ALERTS_STALE);
  const gps = await geoGranted();
  const windDue = !(fresh && (M.gps || (!gps && haversine(M.points[0], ahead[0] || M.points[0]) <= 25)));
  if (!windDue && !alertsDue) return;
  lastTry = Date.now();
  if (windDue) await getWind(gps); else await updateAlerts(ahead, aheadPoints(FIRE_STEPS));
  if (location.hash === '#enruta') await commit();
}

/** Los siguientes sitios útiles de OpenStreetMap por delante, con sus filtros plegados. */
function nearSites(R, i, kmIn) {
  const have = allSites().length > 0, found = have ? sitesAhead(sitesOnRoute(R.legs), R.legs, i, kmIn) : [];
  return html`<h2>${t('er.sites')} ${hq('enruta.sitios')}</h2>
  <details class="filt"><summary class="small">${siteCats().map(k => SITE_CATS[k].icon).join(' ') || t('er.sites.none')} · ${t('er.sites.within', {km: siteKm()})}</summary>${siteFilters()}</details>
  ${!have ? html`<p class="muted small">${th('er.sites.empty', {link: html`<a href="#mapa">${t('nav.tab.mapa')}</a>`})}</p>`
    : found.length ? html`<ul class="stops dl">${found.map(x => siteRow(x, x.ahead, true))}</ul>` : html`<p class="muted small">${t('er.sites.nothing', {km: 400})}</p>`}`;
}

/**
 * Plan de regreso: hasta cuándo esperar noticias, por dónde vas y la matrícula; «Enviar plan» lo manda con la
 * posición del GPS y «Estoy bien» lo cierra. Debajo, el número de emergencias del país y qué hacer si te quedas tirado.
 */
function retView(L) {
  const P = S.ret, st = retStatus(P), E = emergency(L.A.country), STC = ['info', '', 'bad'];
  return html`<h2>🆘 ${t('ret.title')} ${hq('enruta.regreso')}</h2>
  ${st ? html`<div class="warn ${STC[st.lvl]}">${st.text}</div>` : ''}
  <div class="retgrid">
    <div><label for="ret_due">${t('ret.due')}</label><input id="ret_due" type="datetime-local" data-ch="retSet" data-k="due" value="${P.due || ''}"></div>
    <div><label for="ret_plate">${t('ret.plate')}</label><input id="ret_plate" data-ch="retSet" data-k="plate" value="${P.plate || ''}" placeholder="${t('ret.plate.ph')}"></div>
    <div class="wide"><label for="ret_via">${t('ret.via')}</label><input id="ret_via" data-ch="retSet" data-k="via" value="${P.via || ''}" placeholder="${t('ret.via.ph')}"></div>
    <div class="btns wide"><button class="sm pri" data-act="retSend">📨 ${t('ret.send')}</button>${P.sent ? html`<button class="sm" data-act="retOk">✅ ${t('ret.ok')}</button>` : ''}</div>
  </div>
  <p class="small">${E ? html`☎ ${th('ret.sos', {num: html`${E.list.map((x, k) => html`${k ? ' · ' : ''}${x.k === 'g' ? '' : t(`ret.k.${x.k}`) + ' '}<a href="tel:${x.num}"><b>${x.num}</b></a>`)}`, country: cname(L.A.country)})} <span class="muted">(${link(E.src.url, E.src.name)})</span>` : html`<span class="muted">${t('ret.sos.none', {country: cname(L.A.country)})}</span>`}</p>
  <details><summary class="small">${t('ret.tips')}</summary><ul class="dense small">${Array.from({length: TIPS}, (_, k) => html`<li>${t(`ret.tip.${k + 1}`)}</li>`)}</ul>
  <p class="small muted">${TIPS_SRC.map((x, k) => html`${k ? ' · ' : ''}${link(x.url, x.name)}`)}</p></details>`;
}

/** De dónde sale la posición: el cuentakilómetros de Hoy (con sus avisos) o el tramo elegido a mano. */
function odoNote(R, W) {
  const hoy = html`<a href="#hoy">${t('nav.tab.hoy')}</a>`, odo = W.now && {km: fmt(W.now.odo), date: fdate(W.now.date, 'num')};
  if (!W.now) return html`<p class="small muted">${th('er.odo.none', {hoy})}</p>`;
  if (!W.auto) return html`<div class="warn info">${t('er.odo.pick', {...odo, field: t('er.iAm')})}</div>`;
  const done = W.km - kmBefore(R.legs, W.from.i);
  return html`<p class="small muted">${th('er.odo.auto', {...odo, hoy, done: fmt(done), from: R.legs[W.from.i].A.name})}</p>
  ${W.held ? html`<div class="warn">${t('er.odo.ferry', {btn: t('er.arrived') + ' ▶'})}</div>` : ''}
  ${W.km >= kmBefore(R.legs, R.legs.length) ? html`<div class="warn">${t('er.odo.past')}</div>` : ''}`;
}

/** Elegir el tramo a mano (o «Llegué»): desde ahí se cuenta con el cuentakilómetros de ahora; los litros vuelven a la simulación. */
function place(i) { const P = saved(); P.i = i; P.odo = odoNow()?.odo ?? null; P.fuel = P.fuelOdo = null; return commit(); }

on('change', 'tripLeg', el => place(+el.value));
/** Por qué no llegó el tiempo: el cupo gratuito agotado (429) no es un fallo y se renueva solo. */
const wxFail = () => /\b429\b/.test(S.live.net?.meteo?.err || '') ? t('er.wx.limit') : t('er.wx.fail');
/** Rellena «¿Listo para desconectar?» (los mapas guardados se leen de la caché, sin repintar la pantalla). */
async function fillReady() {
  const R = compute(scn()), data = await readyData(R), box = document.getElementById('ready');
  if (box) box.innerHTML = String(readyList(readyItems(R, data)));
}
on('click', 'readyGet', async el => {
  if (!navigator.onLine) return toast(t('er.wx.needNet'));
  const sc = scn(), R = compute(sc), W = where(R, saved());
  el.disabled = true;
  const fails = await getMissing(R, sc, nextStops(R, W.i), txt => { el.textContent = txt; });
  toast(fails.length ? t('ready.fail', {list: list(fails.map(k => t(`ready.step.${k}`)))}) : t('ready.done'));
  return commit();
});
on('click', 'meteoGet', async () => {
  if (!navigator.onLine) return toast(t('er.wx.needNet'));
  const R = compute(scn()), W = where(R, saved());
  toast(await updateMeteo(nextStops(R, W.i)) ? t('er.wx.updated') : wxFail());
  return commit();
});
on('click', 'windGet', async () => {
  if (!navigator.onLine) return toast(t('er.wind.needNet'));
  toast(await getWind(true) ? t('er.wind.updated') : wxFail());
  return commit();
});
on('change', 'tripFuel', el => { const P = saved(); P.fuel = numOrNull(el.value); P.fuelOdo = odoNow()?.odo ?? null; return commit(); });
on('click', 'driveOn', () => startDrive(render).then(render));
on('click', 'driveOff', () => { stopDrive(); render(); });
globalThis.addEventListener?.('keydown', e => { if (e.key === 'Escape' && driving()) { stopDrive(); render(); } }); // i18n: no (tecla)
on('click', 'tripMove', el => place(Math.max(0, where(compute(scn()), saved()).i + +el.dataset.d)));

on('change', 'retSet', el => { S.ret[el.dataset.k] = el.value.trim(); if (el.dataset.k === 'due') S.ret.sent = null; return commit(); });
/** Manda el plan (con la posición si hay GPS) y lo marca enviado: desde ahí En ruta cuenta las horas que faltan. */
on('click', 'retSend', async () => {
  if (!S.ret.due) return toast(t('ret.needDue'));
  const R = compute(scn()), W = where(R, saved()), L = R.legs[W.i], pos = await here();
  const r = await shareText(retText(S.ret, {from: L?.A.name, to: L?.B.name, veh: S.vehicle.name, occ: R.occ, pos, cc: L?.A.country, cname}), t('ret.title'));
  if (r === 'cancel') return;
  if (r === 'fail') return toast(t('hoy.report.fail'));
  if (r === 'copied') toast(t('hoy.report.copied'));
  S.ret.sent = new Date().toISOString();
  return commit();
});
on('click', 'retOk', async () => {
  const pos = await here(), place = pos ? `${pos.lat}, ${pos.lon}` : '';
  const r = await shareText(okText({place}), t('ret.title'));
  if (r === 'cancel') return;
  if (r === 'fail') return toast(t('hoy.report.fail'));
  S.ret = {via: S.ret.via, plate: S.ret.plate}; // se queda la matrícula y la zona para la próxima vez
  return commit();
});
