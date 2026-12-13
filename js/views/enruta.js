// En ruta: la pantalla del día. Dónde estás, siguiente parada, combustible, frontera y mantenimiento.
// Avanza sola con el cuentakilómetros que apuntas en Hoy; el tramo se puede elegir a mano si te desvías.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, scn, cname, journal} from '../model.js';
import {compute} from '../calc.js';
import {checklist} from '../formalities.js';
import {tripDue} from '../maint.js';
import {stationFor, monthPower, muggy, days, MONTHS} from '../climate.js';
import {daysOf, entriesOf} from '../journal.js';
import {kpi, options, link} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, toast, here, haversine} from '../util.js';
import {routeAhead} from '../geo.js';
import {eur} from '../money.js';
import {tripNow, kmBefore, position, lastOdo, startOdo, fuelNow} from '../trip.js';
import {sitesAhead, SITE_CATS} from '../sites.js';
import {sitesOnRoute, siteFilters, siteRow, siteCats, siteKm, savedSites} from '../sitesui.js';
import {updateMeteo, updateWind} from '../online.js';
import {METEO_SRC, DUST_SRC, GUST_SRC, METEO_DAYS, WIND_HOURS, WIND_STALE, WIND_STEPS, DUST_LIMITS, meteoIcon, meteoWarnings,
  windSummary, windSide, compass, officialWarnings} from '../meteo.js';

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

/** Clima normal del mes en la estación del tramo: temperaturas de la estación y el resto de NASA POWER (estimado). */
function climateNow(st, m) {
  const p = monthPower(st, m);
  return html`<h2>Clima en ${st.name} (${MONTHS[m]}) ${hq('enruta.clima')}</h2><p>Máx. media ${fmt(st.tmax[m], 1)} °C · mín. media ${fmt(st.tmin[m], 1)} °C${p ? html`<br>
    Lluvia ${days(p.rdays)} (${fmt(p.prcp)} mm) · viento ${fmt(p.wind)} km/h, fuerte ${days(p.wdays)} · sol ${fmt(p.sun, 1)} h pico (${fmt(p.wh100)} Wh por 100 W de placa)${muggy(p.hi, p.t) ? html` · <b>bochorno: se sienten ${fmt(p.hi, 1)} °C</b>` : ''}
    <span class="small muted">(${link(st.power.url, st.power.source_name)}, estimado)</span>` : ''}</p>`;
}

export function view() {
  const R = compute(scn()), V = S.vehicle, P = saved();
  if (!R.legs.length) return html`<h1>En ruta</h1><p class="muted">Este escenario no tiene tramos.</p>`;
  const W = where(R, P), i = W.i, usable = R.cap - (+V.reserve || 0), rate = R.kmTotal ? R.litersTotal / R.kmTotal : 0;
  const real = fuelNow({fuel: P.fuel, odo: P.fuelOdo}, entriesOf(journal().id).filter(e => e.cat === 'combustible'), W.now, rate, R.cap);
  const plan = Math.max(0, (i ? R.legs[i - 1].fuelEnd : R.fuel0) - (W.km - kmBefore(R.legs, i)) * rate);
  const fuel = real ? real.liters : plan;
  const due = V.maint?.tasks?.length && V.maint.odo != null ? tripDue(V.maint, R.legs, S.settings.start, R.cal.at(-1)?.to) : [];
  const T = tripNow(R, i, fuel, usable, checklist(R.legs), due, W.km), L = T.leg;
  const st = stationFor(L.A), month = new Date().getMonth();
  const FS = {ok: ['ok', 'Llegas con margen'], justo: ['warn', 'Llegas justo: llena aquí'], no: ['bad', 'No llegas: llena aquí o lleva bidones']};
  return html`<h1>En ruta</h1>
  <div class="card mgrid">
    <div><label for="tr_l">Litros ahora</label><input id="tr_l" type="number" inputmode="numeric" data-ch="tripFuel" value="${real?.from === 'a mano' && !real.used ? P.fuel : ''}" placeholder="${fmt(fuel)}"></div>
    <div><label for="tr_i">Estoy en</label><select id="tr_i" data-ch="tripLeg">${options(R.legs.map((r, k) => [String(k), `${k + 1}. ${r.A.name}`]), String(i))}</select></div>
    <div class="btns"><button class="sm" data-act="tripMove" data-d="-1" ${i ? '' : 'disabled'}>◀ Anterior</button><button class="sm pri" data-act="tripMove" data-d="1" ${i < R.legs.length - 1 ? '' : 'disabled'}>Llegué ▶</button>${hq('enruta.donde')}</div>
  </div>
  ${windStrip(L.A.country)}
  ${odoNote(R, W)}
  <div class="kpis">
    ${kpi(fmt(T.km) + ' km', `hechos · quedan ${fmt(T.left)} km`)}
    ${kpi(T.range != null ? fmt(T.range) + ' km' : '—', `autonomía con ${fmt(fuel)} l`)}
    ${hq('enruta.cifras', true)}
  </div>
  <p class="small muted">Litros: ${real ? real.from === 'lleno' ? `último lleno apuntado (cuentakilómetros ${fmt(real.odo)})` : 'los que apuntaste aquí' : 'los de la simulación del escenario'}${real?.used ? `, menos ${fmt(real.used)} l gastados desde entonces al consumo medio de la ruta (estimado)` : ''}.</p>
  <h2>Siguiente: ${L.B.name} <span class="small muted">· ${cname(L.B.country)}</span> ${hq('enruta.siguiente')}</h2>
  <p>${L.l.terrain === 'ferry' ? html`⛴ Ferri${L.ferryEur ? ` · ${eur(L.ferryEur)}` : ''}` : html`${fmt(L.km)} km · ${TERRAINS[L.l.terrain]} · ${fmt(L.liters)} l${L.toll ? ` · peaje ${eur(L.toll, 2, L.A.country)}` : ''}${W.auto ? ` · quedan ${fmt(Math.max(0, kmBefore(R.legs, i + 1) - T.km))} km` : ''}`}</p>
  <h2>Combustible ${hq('enruta.combustible')}</h2>
  ${T.fuelNext ? html`<div class="warn ${FS[T.fuelState]?.[0] === 'bad' ? 'bad' : FS[T.fuelState]?.[0] === 'ok' ? 'info' : ''}"><b>${FS[T.fuelState]?.[1] || ''}</b>. Próxima gasolinera segura: <b>${T.fuelNext.name}</b> a ${fmt(T.toFuel)} km (${fmt(T.need)} l).</div>` : html`<p class="muted">No hay más gasolineras seguras registradas en la ruta.</p>`}
  ${nearSites(R, i, W.km - kmBefore(R.legs, i))}
  <h2>Próxima frontera ${hq('enruta.frontera')}</h2>
  ${T.nextBorder ? html`<p>${T.nextBorder.via === 'ferri' ? '⛴' : '🛂'} ${cname(T.nextBorder.from)} → ${cname(T.nextBorder.to)} · ${T.nextBorder.A.name} → ${T.nextBorder.B.name} · a ${fmt(Math.max(0, kmBefore(R.legs, T.nextBorder.i) - T.km))} km · trámites ${T.nextBorder.done}/${T.nextBorder.steps.length} <a href="#fronteras">ver</a></p>` : html`<p class="muted">No quedan fronteras.</p>`}
  <h2>Mantenimiento ${hq('enruta.mantenimiento')}</h2>
  ${!V.maint?.tasks?.length || V.maint.odo == null ? html`<p class="muted">Apunta los km y el último cambio de cada tarea en <a href="#mantenimiento">Mantenimiento</a>.</p>`
    : T.maint.length || T.overdue.length ? html`<ul class="dense">${T.overdue.map(x => html`<li class="bad">Pasado: ${x.t.name.split(':')[0]}</li>`)}${T.maint.map(x => html`<li>${x.inKm <= 0 ? 'Ahora' : `En ${fmt(x.inKm)} km`}: ${x.t.name.split(':')[0]}</li>`)}</ul>` : html`<p class="muted">Nada pendiente en lo que queda de viaje.</p>`}
  ${meteoView(R, i)}
  ${st ? climateNow(st, month) : ''}`;
}

/** Las próximas paradas (lugares de llegada de los tramos desde el actual), sin repetir. */
const nextStops = (R, i, n = 4) => [...new Map(R.legs.slice(i).map(r => [r.B.id || r.B.name, r.B])).values()].slice(0, n);

/** Tiempo de los próximos días en las próximas paradas (Open-Meteo), con sus avisos. */
function meteoView(R, i) {
  const M = S.live.meteo, stops = nextStops(R, i), names = stops.map(p => p.name).join();
  const pts = M && M.points.map(p => p.name).join() === names ? M.points : null, warn = pts ? meteoWarnings(pts, S.vehicle) : [];
  return html`<h2>Tiempo en las próximas paradas ${hq('enruta.tiempo')}</h2>
  ${pts ? html`${warn.length ? html`<div class="warn">⚠ ${warn.slice(0, 4).join(' · ')}${warn.length > 4 ? '…' : ''}</div>` : ''}
    <div class="scroll"><table class="stack"><thead><tr><th>Parada</th>${pts[0].days.map(x => html`<th>${x.d.slice(8)}/${x.d.slice(5, 7)}</th>`)}</tr></thead><tbody>
    ${pts.map(p => html`<tr><td data-l="Parada">${p.name}</td>${p.days.map(x => html`<td data-l="${x.d.slice(8)}/${x.d.slice(5, 7)}" class="small">${dayCell(x)}</td>`)}</tr>`)}
    </tbody></table></div>
    <p class="small muted">${link(METEO_SRC.url, METEO_SRC.name)} y polvo de ${link(DUST_SRC.url, DUST_SRC.name)}, previsión del ${when(M.at)}; guardada para verla sin conexión. Máx. / mín., lluvia del día, 💨 racha máxima en km/h y 🌫 polvo sahariano en µg/m³.</p>`
    : html`<p class="small muted">Previsión de ${METEO_DAYS} días en ${stops.map(p => p.name).join(', ')}. Necesita conexión.</p>`}
  <div class="btns"><button class="sm" data-act="meteoGet">${pts ? 'Actualizar el tiempo' : 'Ver el tiempo'}</button></div>`;
}

/** Una casilla de la tabla de 5 días: icono, máx./mín. y, si los hay, lluvia, rachas y polvo. */
function dayCell(x) {
  const gust = x.gust ?? x.wind; // previsiones guardadas antes de pedir las rachas
  return html`${meteoIcon(x.code)} ${Math.round(x.max)}° / ${Math.round(x.min)}°${x.rain >= 1 ? html`<br>${Math.round(x.rain)} mm` : ''}${gust >= 40 ? html`<br>💨 ${Math.round(gust)}` : ''}${x.dust >= DUST_LIMITS[0] ? html`<br>🌫 ${Math.round(x.dust)}` : ''}`;
}

const when = at => new Date(at).toLocaleString('es-ES', {dateStyle: 'short', timeStyle: 'short'});
const hoursAgo = at => (Date.now() - new Date(at)) / 36e5;
const LEVEL = [['info', '🟢'], ['', '🟡'], ['bad', '🔴']];

/**
 * Viento y tormentas: una línea arriba con el viento de ahora donde estás y lo peor de las próximas horas
 * en los próximos 150 km, con el semáforo según el vehículo. cc = país donde estás (para los avisos oficiales).
 */
function windStrip(cc) {
  const M = S.live.wind, [offName, offUrl] = officialWarnings(cc, DB.countries[cc]?.region);
  const btns = html`<span class="btns"><button class="sm" data-act="windGet">📍 Actualizar</button>${link(offUrl, `Avisos oficiales (${offName})`)}${hq('enruta.viento')}</span>`;
  if (!M?.points?.length) return html`<div class="warn info small">💨 Viento y tormentas: ${navigator.onLine ? 'se descargan solos al abrir En ruta.' : 'sin datos; se descargan al abrir con conexión.'} ${btns}</div>`;
  const sum = windSummary(M.points, S.vehicle), p = M.points[0], n = p.now, [cls, dot] = LEVEL[sum.lvl], age = hoursAgo(M.at);
  const side = n && windSide(n.dir, p.bearing);
  return html`<div class="warn ${cls} small">
    <b>${dot} Ahora${M.gps ? '' : ' (en tu tramo)'}:</b> ${n ? html`${meteoIcon(n.code)} viento ${Math.round(n.wind)} km/h, rachas de ${Math.round(n.gust)} del ${compass(n.dir)}${side ? html`, <b>${side}</b>` : ''}` : '—'}.
    <b>Próximas ${WIND_HOURS} h:</b> ${sum.items.length ? sum.items.slice(0, 3).map(r => r.text).join(' · ') : `sin rachas fuertes, tormentas ni polvo en los próximos ${WIND_STEPS.at(-1)} km`}.
    <span class="muted">${age >= WIND_STALE ? html`<b>De hace ${fmt(age)} h</b>` : `De las ${when(M.at).slice(-5)}`} · ${link(METEO_SRC.url, 'Open-Meteo')}, ${link(DUST_SRC.url, 'CAMS')}, umbral ${link(GUST_SRC.url, 'AEMET')} estimado</span>
    ${btns}</div>`;
}

/** Puntos donde mirar el viento según el cuentakilómetros: donde estás y cada 50 km por delante. */
function aheadPoints() {
  const R = compute(scn()), W = where(R, saved());
  return R.legs.length ? routeAhead(R.legs, W.i, W.km - kmBefore(R.legs, W.i), WIND_STEPS) : [];
}

/** Descarga el viento de ahora; gps: el primer punto es la posición del móvil (pide permiso si hace falta). */
async function getWind(gps) {
  const pts = aheadPoints(), pos = gps && await here();
  if (pos) pts[0] = {...pts[0] || {km: 0, to: ''}, ...pos};
  return updateWind(pts, !!pos);
}

const geoGranted = () => navigator.permissions?.query({name: 'geolocation'}).then(p => p.state === 'granted').catch(() => false) ?? Promise.resolve(false);
let lastTry = 0;
/**
 * Al abrir En ruta con conexión: renueva el viento si tiene más de 1 hora, si ya hay permiso de GPS y no se usó
 * o, sin GPS, si el cuentakilómetros dice que te has movido más de 25 km. Un intento cada 5 min como mucho.
 */
export async function after() {
  const M = S.live.wind;
  if (!navigator.onLine || Date.now() - lastTry < 3e5) return;
  const fresh = M?.points?.length && hoursAgo(M.at) < WIND_STALE;
  if (fresh && M.gps) return;
  const gps = await geoGranted();
  if (fresh && !gps && haversine(M.points[0], aheadPoints()[0] || M.points[0]) <= 25) return;
  lastTry = Date.now();
  if (await getWind(gps) && location.hash === '#enruta') await commit();
}

/** Los siguientes sitios útiles de OpenStreetMap por delante, con sus filtros plegados. */
function nearSites(R, i, kmIn) {
  const list = savedSites() ? sitesAhead(sitesOnRoute(R.legs), R.legs, i, kmIn) : [];
  return html`<h2>Sitios por delante ${hq('enruta.sitios')}</h2>
  <details class="filt"><summary class="small">${siteCats().map(k => SITE_CATS[k].icon).join(' ') || 'Nada elegido'} · a menos de ${siteKm()} km de la ruta</summary>${siteFilters()}</details>
  ${!savedSites() ? html`<p class="muted small">Sin sitios descargados: se descargan solos al abrir con conexión, o en <a href="#mapa">Mapa</a>.</p>`
    : list.length ? html`<ul class="stops dl">${list.map(x => siteRow(x, x.ahead, true))}</ul>` : html`<p class="muted small">Nada de lo elegido en los próximos 400 km.</p>`}`;
}

/** De dónde sale la posición: el cuentakilómetros de Hoy (con sus avisos) o el tramo elegido a mano. */
function odoNote(R, W) {
  if (!W.now) return html`<p class="small muted">Elige el tramo a mano o apunta el cuentakilómetros en <a href="#hoy">Hoy</a>: con él, En ruta avanza sola.</p>`;
  if (!W.auto) return html`<div class="warn info">Para que avance sola con el cuentakilómetros (${fmt(W.now.odo)} km el ${W.now.date}), vuelve a elegir en «Estoy en» el tramo en el que estás.</div>`;
  const done = W.km - kmBefore(R.legs, W.from.i);
  return html`<p class="small muted">Avanza sola con el cuentakilómetros de <a href="#hoy">Hoy</a>: ${fmt(W.now.odo)} km el ${W.now.date}, ${fmt(done)} km desde ${R.legs[W.from.i].A.name}. Si te desvías del plan, elige el tramo a mano.</p>
  ${W.held ? html`<div class="warn">Hay un ferri en medio y el cuentakilómetros no sabe si ya embarcaste: si ya cruzaste, pulsa «Llegué ▶».</div>` : ''}
  ${W.km >= kmBefore(R.legs, R.legs.length) ? html`<div class="warn">El cuentakilómetros ya pasa de los km de la ruta: si te has desviado, elige el tramo a mano.</div>` : ''}`;
}

/** Elegir el tramo a mano (o «Llegué»): desde ahí se cuenta con el cuentakilómetros de ahora; los litros vuelven a la simulación. */
function place(i) { const P = saved(); P.i = i; P.odo = odoNow()?.odo ?? null; P.fuel = P.fuelOdo = null; return commit(); }

on('change', 'tripLeg', el => place(+el.value));
on('click', 'meteoGet', async () => {
  if (!navigator.onLine) return toast('Sin conexión: la previsión necesita red.');
  const R = compute(scn()), W = where(R, saved());
  toast(await updateMeteo(nextStops(R, W.i)) ? 'Previsión actualizada' : 'Open-Meteo no responde; prueba más tarde.');
  return commit();
});
on('click', 'windGet', async () => {
  if (!navigator.onLine) return toast('Sin conexión: el viento necesita red.');
  toast(await getWind(true) ? 'Viento y tormentas actualizados' : 'Open-Meteo no responde; prueba más tarde.');
  return commit();
});
on('change', 'tripFuel', el => { const P = saved(); P.fuel = el.value === '' ? null : +el.value; P.fuelOdo = odoNow()?.odo ?? null; return commit(); });
on('click', 'tripMove', el => place(Math.max(0, where(compute(scn()), saved()).i + +el.dataset.d)));
