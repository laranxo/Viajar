// Pantalla del modo conducción (D-15) con los datos que cada uno elige y ordena en Ajustes › Modo conducción
// (Manu 2026-12-18): llegar con luz, litros reales, próxima frontera, próximo puerto, velocidad del GPS, límites del
// país para tu vehículo, emergencias y, si los quieres, dormir, agua, hora local y mandar tu posición.
// Todo sale de lo que la app ya tiene, sin red; lo estimado lo dice.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S, save, saveSoon, flushSoon, scn} from './model.js';
import {TERRAINS} from './defaults.js';
import {cname} from './countries.js';
import {compute} from './calc.js';
import {quickIndex, savedMaps, routeMapsTodo} from './basemap.js';
import {on, commit, render} from './events.js';
import {goTo} from './nav.js';
import {fmt, fdate, hoursAgo, here, hm, mapLink, shareText, toast, toNum} from './util.js';
import {getPhoto, isImage} from './photos.js';
import {imperial, toImperial, localizeHtml} from './units.js';
import {link, NUM_INPUT, moreMenu} from './components.js';
import {reliefAhead, curvesAhead} from './relief.js';
import {walkHours} from './paths.js';
import {sitesAhead} from './sites.js';
import {sitesOnRoute} from './sitesui.js';
import {kmBefore} from './trip.js';
import {sunAt, tzAt, pointAtKm} from './stages.js';
import {emergency} from './retplan.js';
import {speedLimits} from './speedlimits.js';
import {limitsAhead, limitsGap, issuesText} from './limitsui.js';
import {compass, windSide, sideName, gustLimits} from './meteo.js';
import {vtype, isAwd, isFoot, hasEngine, AWD_TERRAINS} from './vehicles.js';
import {DRIVE_IDS, offroadOrder, driveGroup, driveItems, saveItems, resetItems, moveItem, awake, fix, FIX_MIN, fresh, startGps, startDrive, stopDrive, driving, onDriveStop} from './drive.js';
import {prepare, followState, newNear, offM, nearKm, followBy} from './follow.js';
import {fuelPoints} from './geo.js';
import {markItem, recFix, recNeedsGps, stopVoice} from './markui.js';
import {rbRows, rbItem, rbStyle, followed, km, RB_PARTS, RB_COUNTS, rbHide, rbCount} from './roadbookui.js';
import {rbNav, rbStep, rbMove, rbWarn, RB_ADVANCE} from './rbnav.js';
import {rbSig} from './rbedit.js';
import {groupItem, groupNear, forgetNear, voiceOn} from './groupui.js';
import {distText} from './groupalerts.js';
import {speak, stopSpeaking, forgetSaid, unlockSpeech, canSpeak} from './voice.js';
import {odoNew, odoStep, odoAdjust, odoReset, chronoMs, chronoToggle, chronoReset, clock, toward} from './odo.js';
import {backGoal, skipGoal, reached, rejoined, staleGoal, arriveM} from './goal.js';
import {goalNow, setGoal, goalName, goalTitle, goalButtons} from './goalui.js';
import {fitNext} from './fitui.js';

/** Km de ruta que se miran por delante para dormir, agua y puertos. */
const AHEAD_KM = 400;

/** Casilla grande: título pequeño, valor en grande y una línea debajo. */
const big = (label, value, sub = '', cls = '') => html`<div class="${cls}"><small>${label}</small><b>${value}</b>${sub ? html`<span>${sub}</span>` : ''}</div>`;
const grid = (...cells) => html`<div class="drive-kpis">${cells}</div>`;
/** Diferencia de horas «2 h 05 min». */

/** Dónde estás: el GPS si es reciente; si no, el punto del tramo según el cuentakilómetros. Con el país. */
export function placeNow(L, kmIn, now = Date.now(), F = fix) {
  const cc = kmIn > (L.km || 0) / 2 ? L.B.country : L.A.country;
  if (F && now - F.at < FIX_MIN * 6e4) return {lat: F.lat, lon: F.lon, country: cc, gps: true};
  const p = L.l.terrain === 'ferry' ? null : pointAtKm(L.l, kmIn, L.km);
  return {...(p || L.A), country: cc, gps: false};
}

/**
 * Llegar con luz: hora estimada de llegada a la siguiente parada con tu velocidad media, puesta de sol donde estás
 * y la última parada a la que llegas antes de que oscurezca. Sin DOM: se prueba con node --test.
 * Devuelve {eta, set, rise, night, polar, dark, reach: {name, km} | null} (instantes en ms).
 */
export function lightPlan(legs, i, kmIn, toNext, speed, at, now = Date.now()) {
  // el día solar de donde estás (no el de UTC: en América o Asia la fecha UTC ya puede ser otra)
  const day = ms => new Date(ms + at.lon * 240e3), sun = sunAt(day(now), at.lat, at.lon);
  if (sun.polar) return {polar: true};
  const v = +speed > 0 ? +speed : null, ferry = legs[i]?.l.terrain === 'ferry';
  const eta = v && !ferry ? now + toNext / v * 36e5 : null;
  // ya de noche: cuándo amanece (hoy si aún no ha salido el sol; si no, mañana)
  const night = now >= sun.set || now < sun.rise;
  const rise = now < sun.rise ? sun.rise : sunAt(day(now + 864e5), at.lat, at.lon).rise;
  // con la luz que queda, la parada más lejana de las siguientes a la que llegas
  let reach = null;
  if (v && !night) {
    const can = (sun.set - now) / 36e5 * v, base = kmBefore(legs, i) + kmIn;
    for (let k = i; k < legs.length; k++) {
      if (legs[k].l.terrain === 'ferry') break; // el ferri tiene su hora: ahí se para la cuenta
      const km = kmBefore(legs, k + 1) - base;
      if (km > can) break;
      reach = {name: legs[k].B.name, km};
    }
  }
  return {eta, set: sun.set, rise, night, dark: eta != null && !night && eta > sun.set, reach};
}

/**
 * Hora límite para dar la vuelta y llegar con luz a donde saliste (kmDone: km hechos en el tramo; se vuelve por el
 * mismo camino, a pie con la regla de Naismith y si no a tu velocidad media). Lo que sigas andando hasta esa hora
 * también hay que deshacerlo: con h horas de vuelta desde aquí, la hora es now + (puesta − now − h) / 2.
 */
export function backBy(set, kmDone, V, now = Date.now()) {
  const h = isFoot(V) ? walkHours(kmDone) : +V?.speed > 0 ? kmDone / V.speed : 0;
  return now + (set - now - h * 36e5) / 2;
}
/** Nivel de una pendiente para pintarla (ClimbPro de Garmin): menos del 3 %, 6 %, 9 %, 12 % y más. */
const gradeLevel = g => [0.03, 0.06, 0.09, 0.12].filter(x => g >= x).length;
/** Barra de la subida que viene, de km en km y por colores. */
const climbBar = bar => html`<div class="climb-bar" aria-hidden="true">${bar.map(g => html`<i class="cg${gradeLevel(g.grade)}" style="flex:${g.km.toFixed(2)}"></i>`)}</div>`;

/** Pasadas estas horas, la previsión de viento ya no vale para Navegar (En ruta la pide otra vez con conexión). */
const WIND_OLD_H = 3;
/** Cada dato: (contexto) → HTML. C: {R, T, i, kmIn, toNext, engine, fuel, real, L, at, strips}. */
const ITEMS = {
  next: C => html`<div class="drive-next">${big(t('er.drive.next'), C.L.B.name, `${C.L.l.terrain === 'ferry' ? '⛴ ' + TERRAINS.ferry : fmt(C.toNext) + ' km'} · ${cname(C.L.B.country)}`)}</div>`,
  light: C => {
    const P = lightPlan(C.R.legs, C.i, C.kmIn, C.toNext, S.vehicle.speed, C.at), tz = tzAt(C.at.country, C.at.lat, C.at.lon), h = x => fdate(x, 'time', tz);
    if (P.polar) return grid(big(t('drv.light'), '—', t('drv.polar')));
    const est = t('drv.est', {v: fmt(S.vehicle.speed)});
    return html`${grid(
      big(t('drv.eta'), P.eta ? '≈ ' + h(P.eta) : '—', P.eta ? est : C.L.l.terrain === 'ferry' ? '⛴ ' + TERRAINS.ferry : t('drv.noSpeed'), P.dark ? 'alarm' : ''),
      P.night ? big(t('drv.light'), t('drv.night'), t('drv.rise', {h: h(P.rise)}), 'alarm')
        : big(t('drv.light'), hm(P.set - Date.now()), t('drv.set', {h: h(P.set)}), P.dark ? 'alarm' : ''))}
      ${P.dark ? html`<div class="warn bad">🌙 ${t('drv.dark', {name: C.L.B.name})}${P.reach ? ' ' + t('drv.reach', {name: P.reach.name, km: fmt(P.reach.km)}) : ''}</div>` : ''}`;
  },
  fuel: C => {
    if (!C.engine) return '';
    const T = C.T, src = C.real ? C.real.from === 'lleno' ? t('drv.l.full') : t('drv.l.manual') : t('drv.l.plan');
    return html`<div class="drive-kpis fuel-${T.fuelState}">${big(t('drv.liters'), fmt(C.fuel) + ' l', src)}
      ${big(t('er.drive.range'), T.range != null ? fmt(T.range) + ' km' : '—')}
      ${big(t('drv.last'), T.fuelLast ? fmt(T.toLast) + ' km' : '—', T.fuelLast?.name || t('drv.last.none'), T.fuelLast ? '' : 'alarm')}
      ${big(t('er.drive.fuel'), T.fuelNext ? fmt(T.toFuel) + ' km' : '—', T.fuelNext?.name || '')}</div>`;
  },
  border: C => {
    const B = C.T.nextBorder;
    if (!B) return grid(big(t('drv.border'), '—', t('er.border.none')));
    // en el tramo que cruza la frontera no se sabe dónde está exactamente: como mucho, al final del tramo
    const here = B.i === C.i, km = here ? C.toNext : Math.max(0, kmBefore(C.R.legs, B.i) - C.T.km), left = B.steps.length - B.done;
    return grid(big(t('drv.border'), `${B.via === 'ferri' ? '⛴' : '🛂'} ${here ? '≤ ' : ''}${fmt(km)} km`, `${cname(B.from)} → ${cname(B.to)}`),
      big(t('drv.papers'), `${B.done}/${B.steps.length}`, left ? t('drv.papers.left', {n: left}) : t('drv.papers.ok'), left ? 'alarm' : ''));
  },
  climb: C => {
    const x = reliefAhead(C.R.legs, C.i, C.kmIn)[0];
    if (!x) return grid(big(t('drv.climb'), '—', t('drv.climb.none')));
    const v = {km: fmt(x.km), m: fmt(x.dh), pct: fmt(x.grade * 100, 1)};
    return html`${grid(big(x.kind === 'up' ? t('drv.climb') : t('drv.descent'), t('drv.in', {km: fmt(x.in)}), x.pass ? `⛰ ${x.pass.name}${x.pass.ele ? ` (${fmt(x.pass.ele)} m)` : ''}` : ''),
      big(x.kind === 'up' ? `+${v.m} m` : `−${v.m} m`, `${v.pct} %`, t('drv.climb.len', v), x.kind === 'up' ? '' : 'alarm'))}
      ${x.bar?.length ? climbBar(x.bar) : ''}`;
  },
  back: C => { // a pie (y en bici o 4x4 por pista): hasta qué hora puedes seguir y volver por donde viniste con luz
    const P = lightPlan(C.R.legs, C.i, C.kmIn, C.toNext, S.vehicle.speed, C.at);
    if (P.polar || P.night) return grid(big(t('drv.back'), '—', P.night ? t('drv.night') : t('drv.polar')));
    const by = backBy(P.set, C.kmIn, S.vehicle), late = by <= Date.now();
    return grid(big(t('drv.back'), fdate(by, 'time', tzAt(C.at.country, C.at.lat, C.at.lon)),
      late ? t('drv.back.late', {name: C.L.A.name}) : t('drv.back.to', {name: C.L.A.name}), late ? 'alarm' : ''));
  },
  curves: C => { // moto: el próximo trecho con curvas (metros de curva por km, método de Adam Franco)
    const x = curvesAhead(C.R.legs, C.i, C.kmIn);
    if (!x) return grid(big(t('drv.curves'), '—', t('drv.curves.none')));
    if (x.none) return grid(big(t('drv.curves'), '—', t('drv.curves.calm')));
    return grid(big(t('drv.curves'), x.in < 0.5 ? t('drv.curves.now') : t('drv.in', {km: fmt(x.in)}), t('drv.curves.km', {km: fmt(x.km)})));
  },
  gauge: C => { // gálibo, ancho, largo y peso por delante: las restricciones de OpenStreetMap que comprobaste en Ruta
    const x = limitsAhead(C.R, C.i, C.kmIn)[0];
    // ✓ solo si se comprobó todo lo que viene: un tramo sin comprobar no es «nada prohibido» (B-05)
    if (!x) return limitsGap(C.R, C.i, C.kmIn) ? grid(big(t('drv.gauge'), '—', t('drv.gauge.none'))) : grid(big(t('drv.gauge'), '✓', t('drv.gauge.ok')));
    return grid(big(t('drv.gauge'), t('drv.in', {km: fmt(x.ahead)}), issuesText(x), x.issues.some(i => i.lvl > 1) ? 'alarm' : ''));
  },
  wind: () => {
    const p = S.live.wind?.points?.[0], n = p?.now, age = hoursAgo(S.live.wind?.at);
    if (!n || !(age < WIND_OLD_H)) return grid(big(t('drv.wind'), '—', t('drv.wind.none')));
    const hdg = fresh() ? heading(fix) ?? p.bearing : p.bearing, side = windSide(n.dir, hdg), gust = Math.round(n.gust ?? n.wind);
    const [warn] = gustLimits(S.vehicle, side !== 'head' && side !== 'tail');
    return grid(big(t('drv.wind'), `${gust} km/h`, [sideName(side), t('drv.wind.from', {d: compass(n.dir)})].filter(Boolean).join(' · '), gust >= warn ? 'alarm' : '')); // i18n: no (unidad)
  },
  speed: () => grid(big(t('drv.speed'), html`<span id="drv-spd">${gpsSpeed()}</span>`, html`<span id="drv-gps">${gpsLine()}</span>`)),
  limits: C => {
    const X = speedLimits(C.at.country, S.vehicle), title = t('drv.limits', {c: cname(C.at.country)});
    if (X.none) return grid(big(title, '—', t(`drv.lim.${X.none}`)));
    const [u, r, m] = X.vals;
    return html`<div class="drive-lim"><small>${title} · ${X.unit}</small>
      <div class="drive-kpis three">${big('🏘 ' + t('drv.lim.town'), u)}${big('🌲 ' + t('drv.lim.road'), r)}${big('🛣 ' + t('drv.lim.motorway'), m)}</div>
      ${X.doubt.length ? html`<p class="warn">${t('doubt.title')} ${X.doubt.map(k => t(`drv.lim.why.${k}`)).join(' ')}</p>` : ''}
      <p class="small muted">${link(X.src.url, X.src.name)}, ${fdate(X.src.date)} · ${t('drv.lim.signs')}</p></div>`;
  },
  alerts: C => html`${C.strips.wind}${C.strips.alerts}${C.strips.limits}`,
  group: () => groupItem(),
  sos: C => {
    const cs = [...new Set([C.at.country, C.L.A.country, C.L.B.country])].filter(c => emergency(c));
    if (!cs.length) return html`<p class="warn">${t('drv.sos.none', {c: cname(C.at.country)})}</p>`;
    return html`<div class="drive-sos">${cs.map(c => { const E = emergency(c); return html`<a class="btn sos" href="tel:${E.num}">🆘 ${E.num} <small>${cname(c)}</small></a>`; })}</div>`;
  },
  sleep: C => siteCell(C, 'pernocta', t('drv.sleep')),
  water: C => siteCell(C, 'agua', t('drv.water')),
  time: C => {
    const tz = tzAt(C.at.country, C.at.lat, C.at.lon), B = C.T.nextBorder;
    let sub = t('drv.tz.same');
    if (B) {
      const tz2 = tzAt(B.to, B.B.lat, B.B.lon), d = offset(tz2) - offset(tz);
      if (d) sub = t('drv.tz.change', {c: cname(B.to), d: (d > 0 ? '+' : '−') + fmt(Math.abs(d) / 60, 1)});
    }
    return grid(big(t('drv.time'), fdate(Date.now(), 'time', tz), sub));
  },
  share: () => html`<button class="drive-wide" data-act="driveShare">📍 ${t('drv.share')}</button>`,
  track: () => trackItem(),
  trip: () => tripItem(),
  mark: () => markItem(),
  roadbook: C => (setTimeout(rbMedia), html`<div id="drv-rb">${C ? rbBody(C.R.legs, C.T.km, C.i) : rbBody(null, 0, null)}</div>`), // sin C: sin ruta (por la pista); fotos y voz, ya pintado
  compass: C => html`<div id="drv-cmp">${compassBody(C?.L.B ?? null)}</div>`
};

/** Minutos de diferencia de una zona horaria con UTC ahora mismo (con el horario de verano que toque). */
function offset(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'}) // i18n: no (solo para leer números)
    .formatToParts(now).map(x => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now.getTime()) / 6e4);
}

/** Siguiente sitio de una categoría por delante (de los ya descargados en Mapa). */
function siteCell(C, cat, label) {
  const x = sitesAhead(sitesOnRoute(C.R.legs, [cat]), C.R.legs, C.i, C.kmIn, 1, AHEAD_KM)[0];
  return grid(big(label, x ? fmt(x.ahead) + ' km' : '—', x ? x.name || t('u.unnamed') : t('drv.site.none', {km: AHEAD_KM})));
}

/** Velocidad del GPS («— km/h» sin lectura reciente), ya en millas si se usan. */
const units = s => imperial(S.settings) ? toImperial(s) : s;
export {fresh}; // ¿lectura del GPS reciente? (drive.js)
/** El rumbo de una lectura, solo si te mueves (parado, el GPS da rumbos al azar); si no, null. */
export const heading = f => f.heading != null && f.speed > 3 ? f.heading : null;
const gpsSpeed = () => units(fresh() && fix.speed != null ? `${fmt(fix.speed)} km/h` : '— km/h'); // i18n: no (unidad)
const gpsLine = () => !fresh() ? t('drv.gps.wait') : [heading(fix) != null ? `🧭 ${compass(fix.heading)}` : '',
  fix.alt != null ? units(`⛰ ${fmt(fix.alt)} m`) : ''].filter(Boolean).join(' · ') || t('drv.gps.ok');
/** Con cada lectura del GPS, solo se cambian la velocidad y su línea (sin repintar toda la pantalla). Lo usa también Mapa › Navegar. */
export function paintGps(f) {
  const a = document.getElementById('drv-spd'), b = document.getElementById('drv-gps'), c = document.getElementById('drv-trk');
  if (a) a.textContent = gpsSpeed();
  if (b) b.textContent = gpsLine();
  const F = following();
  if (F && f && shownItems().includes('track')) alarms(F); // sin el dato «Pista que sigues», tampoco sus avisos
  if (c) c.innerHTML = localizeHtml(String(trackBody(F)), S.settings); // millas si se eligen, como en el pintado entero
  if (f) { odoFix(f); recFix(f); }
  if (shownItems().includes('group')) groupNear(f); // avisos del grupo cercanos: la lista y, al acercarte, el aviso
  if (F) rbPaint(F); // por la pista, la siguiente casilla cambia con el GPS (por la ruta, con «Llegué»)
  const k = document.getElementById('drv-cmp');
  if (k) k.innerHTML = localizeHtml(String(compassBody(cmpStop, F)), S.settings);
  if (f && goalDone(f, F)) return render(); // llegaste o volviste a la pista: fuera el destino
  const gl = document.getElementById('drv-goal');
  if (gl) gl.innerHTML = localizeHtml(String(goalBody()), S.settings);
}

/** Roadbook: por la pista que sigues (dónde vas en ella) o por la ruta (km hechos, routeKm, y el tramo, leg). */
/** Las casillas de la pista que sigues, hechas una vez por pista preparada (no con cada lectura del GPS). */
let rbCache = null;
/**
 * …y otra vez si cambian las viñetas de su roadbook (js/rbedit.js: cada cambio es un roadbook nuevo). Con las casillas
 * nuevas, de cero la viñeta que viene (rbnav.js: avanza al pasarla, no al acercarte, ni por un salto del GPS).
 */
const trackRb = T => {
  const ly = followed(), rb = ly?.rb, osm = ly?.rbOsm, style = rbStyle();
  if (rbCache?.T === T && rbCache.rb === rb && rbCache.osm === osm && rbCache.style === style) return rbCache.rows;
  // con el mismo roadbook (otros cruces de OSM u otro vehículo: cambia el dibujo), la viñeta que viene se queda
  const nav = rbCache?.T === T && rbCache.rb === rb ? rbCache.nav : rbNav(T.total);
  rbCache = {T, rb, osm, style, rows: rbRows(null, T), nav};
  return rbCache.rows;
};
/** ¿Se ve tu roadbook en Navegar? (la pista que sigues tiene viñetas y el dato «Roadbook» está puesto). */
const rbShown = () => !!followed()?.rb && shownItems().includes('roadbook');
/** Cómo avanzan las viñetas (Ajustes › Modo conducción): con el GPS y a mano (de serie), solo GPS o solo a mano. */
const rbAdvance = () => RB_ADVANCE.includes(S.settings.rbAdv) ? S.settings.rbAdv : 'both';
/** La viñeta que viene por la pista que sigues (índice en sus casillas), con la lectura de ahora si la hay. */
const rbAt = F => rbStep(rbCache.nav, trackRb(F.T), F.st ? F.st.along : prev, rbAdvance());
function rbBody(legs, routeKm, leg, F = following()) {
  // sin lectura reciente (túnel, esperando al GPS), donde ibas; nunca vuelve al principio
  if (!F) return legs ? rbItem(rbRows(legs), routeKm, leg) : '';
  const rows = trackRb(F.T);
  return rbItem(rows, F.st ? F.st.along : prev ?? 0, null, rbAt(F), rbAdvance() !== 'gps');
}
/** ◀ ▶ (o ↑ ↓ del mando): la viñeta anterior o la siguiente, a mano. */
function rbHand(d) {
  const F = following(); if (!F || rbAdvance() === 'gps') return false;
  const rows = trackRb(F.T); rbAt(F);
  rbMove(rbCache.nav, rows, d, F.st?.along ?? prev);
  if (!rbPaint(F)) render();
  return true;
}
/** Repinta la casilla del roadbook solo si cambió (con cada lectura se cambiaría ◀ ▶ bajo el dedo y el toque se perdería). */
function rbPaint(F) {
  const r = document.getElementById('drv-rb'); if (!r) return false;
  const h = localizeHtml(String(rbBody(null, 0, null, F)), S.settings);
  if (r.xoHtml !== h) { patch(r, h); r.xoHtml = h; rbMedia(r); }
  return true;
}
/**
 * Cambia en el roadbook solo las partes que cambian (la distancia, con cada lectura): ◀ ▶, la foto y la nota de voz
 * que suena se quedan como están.
 */
function patch(el, h) {
  const tpl = document.createElement('template'); tpl.innerHTML = h;
  const now = tpl.content.firstElementChild, old = el.firstElementChild;
  const mark = c => { c.xoSrc = c.outerHTML; return c; }; // lo pintado, antes de poner su foto (src) o pulsar
  if (!now || !old || now.className !== old.className || now.children.length !== old.children.length) {
    [...now?.children || []].forEach(mark); return el.replaceChildren(tpl.content);
  }
  [...now.children].forEach((c, i) => { const o = old.children[i]; if ((o.xoSrc ?? o.outerHTML) !== c.outerHTML) o.replaceWith(mark(c)); });
}
/** Fotos y notas de voz del roadbook en Navegar, leídas una vez por sesión (de este móvil). */
const media = new Map();
async function rbMedia(root = document.getElementById('drv-rb')) {
  for (const c of root?.firstElementChild?.children || []) c.xoSrc ??= c.outerHTML; // lo pintado por render(), antes de su foto
  for (const el of root?.querySelectorAll('img[data-ph]:not([src]),audio[data-au]:not([src])') || []) { // i18n: no (selector)
    const id = el.dataset.ph || el.dataset.au;
    if (!media.has(id)) media.set(id, getPhoto(id).then(b => b && (el.tagName === 'IMG' ? isImage(b) : /^audio\//.test(b.type)) ? URL.createObjectURL(b) : null).catch(() => null));
    const u = await media.get(id);
    if (u) el.src = u; else el.classList.add('ph-none');
  }
}
on('click', 'rbHand', el => { rbHand(+el.dataset.d); });

/* ---------- Parcial, crono y brújula (fase 4) ---------- */
/** El parcial y el crono de este móvil (S.settings.odo, no se sincroniza). */
const odo = () => ({...odoNew(), ...S.settings.odo});
/** Suma una lectura al parcial (si se ve el dato) y cambia solo su número. */
function odoFix(f) {
  if (!shownItems().includes('trip')) return;
  const a = odo(), b = odoStep(a, f);
  if (b === a) return;
  S.settings.odo = b;
  const el = document.getElementById('drv-odo');
  if (el) el.textContent = odoKm(b);
  saveSoon();
}
/** El parcial siempre con 2 decimales (se corrige de 100 en 100 m), en millas si se usan. */
const odoKm = o => imperial(S.settings) ? `${fmt(o.km / 1.609344, 2)} mi` : `${fmt(o.km, 2)} km`; // i18n: no (unidad)
/** El crono se repinta cada segundo mientras va y se ve; se para solo al desaparecer. */
let chronoTick = null;
function chronoRun() {
  if (chronoTick || odo().run == null) return;
  chronoTick = setInterval(() => {
    const el = document.getElementById('drv-chr');
    if (!el || odo().run == null) { clearInterval(chronoTick); chronoTick = null; return; }
    el.textContent = clock(chronoMs(odo()));
  }, 1000);
}
/** Dato «Parcial y crono»: km con − + y a cero; crono con ▶/⏸ y a cero. */
function tripItem() {
  const o = odo(), run = o.run != null;
  setTimeout(chronoRun);
  return html`<div class="drive-kpis drive-odo"><div><small>${t('odo.title')}</small><b id="drv-odo">${odoKm(o)}</b>
    <span class="btns"><button class="sm" data-act="odoAdj" data-d="-1" aria-label="${t('odo.minus')}">−</button>
      <button class="sm" data-act="odoAdj" data-d="1" aria-label="${t('odo.plus')}">+</button><button class="sm" data-act="odoZero" aria-label="${t('odo.zero')}">0</button></span></div>
    <div><small>${t('odo.chrono')}</small><b id="drv-chr">${clock(chronoMs(o))}</b>
    <span class="btns"><button class="sm" data-act="chrGo" aria-label="${run ? t('odo.pause') : t('odo.start')}">${run ? '⏸' : '▶'}</button>
      <button class="sm" data-act="chrZero" aria-label="${t('odo.zero.chr')}">0</button></span></div></div>`;
}
/** La siguiente parada del último pintado (la brújula apunta allí si no sigues una pista). */
let cmpStop = null;
/** Dato «Brújula»: tu rumbo (si te mueves) y hacia dónde queda el siguiente punto, con la flecha de cuánto girar. */
function compassBody(stop, F = following()) {
  cmpStop = stop;
  const n = F?.st?.next, g = goalNow(); // con un destino puesto (🎯), la brújula apunta allí
  const target = g ? {lat: g.lat, lon: g.lon, name: goalName(g)} : n ? {lat: n.lat, lon: n.lon, name: n.name || t('u.unnamed')}
    : stop ? {lat: stop.lat, lon: stop.lon, name: stop.name} : null;
  const h = fresh() ? heading(fix) : null, w = fresh() ? toward(fix, target, h) : null;
  // la flecha solo con rumbo (en marcha): parado no se sabe hacia dónde mira el vehículo
  return grid(big(t('odo.heading'), h != null ? html`${compass(h)} ${fmt(h)}°` : '—', h != null ? '' : t('odo.heading.still')),
    big(target ? t('odo.to', {name: target.name}) : t('odo.to.none'), w ? html`${w.turn != null ? arrow(w.turn) : ''} ${km(w.km)}` : '—',
      w ? `${compass(w.deg)} ${fmt(w.deg)}°` : t('drv.gps.wait')));
}

/** Flecha que gira lo que hay que girar (grados, negativo a la izquierda). */
const arrow = deg => html`<span class="drive-arrow" style="transform:rotate(${Math.round(deg)}deg)" aria-hidden="true">⬆</span>`;

/* ---------- Ir hacia un punto (🎯) y qué hacer al salirte de la pista ---------- */
/** Dato fijo arriba con un destino puesto: hacia dónde girar, km en línea recta y rumbo; debajo, el camino por carretera y quitarlo. */
function goalBody() {
  const g = goalNow();
  if (!g) return '';
  const h = fresh() ? heading(fix) : null, w = fresh() ? toward(fix, g, h) : null;
  return html`${grid(big(goalTitle(g), w ? html`${w.turn != null ? arrow(w.turn) : ''} ${km(w.km)}` : '—', w ? `${compass(w.deg)} ${fmt(w.deg)}° · ${t('goal.line')}` : t('drv.gps.wait')))}
    ${goalButtons(g)}`;
}
/** El destino con su sitio para repintarlo con cada lectura (vacío sin destino). */
const goalItem = () => goalNow() ? html`<div id="drv-goal" class="drive-goal">${goalBody()}</div>` : '';
/**
 * Con cada lectura: si llegaste al punto o volviste a la pista (tras «Volver» o «Seguir»), avisa y quita el destino.
 * Al seguir hasta el siguiente punto, la pista sigue desde allí. Devuelve true si lo quitó (hay que repintar).
 */
function goalDone(f, F) {
  const g = goalNow();
  if (!g) return false;
  const back = F?.st && rejoined(g, F.st);
  if (!back && !(g.kind === 'point' && reached(f, g, arriveM(group())))) return false;
  if (back && g.kind === 'skip') prev = g.along;
  const msg = back ? t('goal.rejoined') : t('goal.arrived', {name: goalName(g)});
  setGoal(null); toast(msg); navigator.vibrate?.(200);
  if (voiceOn()) speak(msg, {urgent: true});
  return true;
}

/* ---------- Seguir una pista (fase 3) ---------- */
/** Pista que sigues ya preparada, km por donde ibas, puntos ya avisados y cuántas lecturas seguidas lleva cada aviso. */
let prep = null, prev = null, done = new Set(), was = {};
export {followed}; // la pista que sigues (roadbookui.js): «🧭 Seguir» en Mapa › Mapas y pistas
/** La pista que sigues ({T: preparada, st: dónde estás en ella o null sin GPS}); null si no sigues ninguna. */
function following() {
  const ly = followed();
  if (!ly) { if (staleGoal(goalNow(), null)) setGoal(null); return (prep = null); } // volver o seguir sin pista: fuera
  if (prep?.src !== ly.lines) { prep = prepare(ly, fuelPoints()); prep.src = ly.lines; prep.sig = rbSig(ly.lines); prev = null; done = new Set(); was = {}; } // otra pista o invertida: de cero
  if (staleGoal(goalNow(), prep.sig)) setGoal(null); // volver o seguir de otra pista, o de esta antes de invertirla
  const st = fresh() ? followState(prep, {...fix, heading: heading(fix)}, prev, offM(group(), S.settings.folOff) / 1000 * (prep.coarse ? 5 : 1)) : null;
  if (st && !st.out) { prev = st.along; quiet = false; }
  return {T: prep, st};
}
/** Aviso con sonido y vibración: al acercarte a un punto, al salirte de la pista y al ir al revés (una vez por cada vez). */
function alarms({T, st}) {
  if (!st) return;
  const ahead = nearKm(group(), fix?.speed, S.settings.folNear), mine = rbShown();
  // con tu roadbook a la vista, se avisa de sus viñetas (los puntos de la pista ya son viñetas suyas)
  const near = newNear(T, st, ahead, done).filter(x => !mine || x.kind === 'fuel');
  const rows = mine ? trackRb(T) : null, v = rows && (rbStep(rbCache.nav, rows, st.along, rbAdvance()), rbWarn(rbCache.nav, rows, st.along, ahead));
  const msgs = near.map(x => { const v = {name: x.name || t('u.unnamed'), km: fmt(Math.max(0, x.along - st.along), 1)}; return x.kind === 'fuel' ? t('fol.near.fuel', v) : t('fol.near', v); });
  // fuera de pista y al revés, a la segunda lectura seguida (un salto del GPS no pita); el final, a la primera
  const n = k => (was[k] = st[k] ? (was[k] || 0) + 1 : 0);
  if (v) msgs.unshift(t('rb.warn', {km: fmt(Math.max(0, v.km - st.along), 1), what: `${v.icon} ${v.name || ''}`.trim()}));
  if (n('out') === 2 && !quiet) msgs.push(t('fol.out', {m: fmt(st.off * 1000)}));
  if (n('wrong') === 2) msgs.push(t('fol.wrong'));
  if (n('end') === 1) msgs.push(t('fol.end'));
  if (!msgs.length) return;
  toast(msgs.join(' · '));
  navigator.vibrate?.([200, 100, 200]);
  const spoken = voiceOn() && speak(msgs.join('. '), {urgent: true}); // con voz, lo dice en vez de pitar
  if (!spoken && S.settings.folSound !== false) beep();
}
/** Sonido de los avisos: se crea (o se reanuda) con un toque, porque iPhone y otros navegadores no dejan sonar sin uno antes. */
let audio = null;
const unlockAudio = () => { try { audio ??= new AudioContext(); if (audio.state !== 'running') audio.resume(); } catch { audio = null; } };
/** Dos pitidos cortos (sin archivos de sonido: los hace el navegador). */
function beep() {
  try {
    unlockAudio();
    const A = audio, o = A.createOscillator(), g = A.createGain(), t0 = A.currentTime;
    o.frequency.value = 880; g.gain.setValueAtTime(0, t0);
    [0, 0.25].forEach(d => { g.gain.setValueAtTime(0.3, t0 + d); g.gain.setValueAtTime(0, t0 + d + 0.15); });
    o.connect(g).connect(A.destination); o.start(t0); o.stop(t0 + 0.45);
  } catch { /* sin audio (navegador antiguo o bloqueado): queda la vibración y el aviso escrito */ }
}
/** Lo que se ve de la pista: km que quedan, el siguiente punto y, en rojo, fuera de pista o al revés. */
function trackBody(F) {
  if (!F) return '';
  const {T, st} = F, n = st?.next;
  return html`${grid(big(t('fol.left'), st ? fmt(st.left, st.left < 10 ? 1 : 0) + ' km' : fmt(T.total) + ' km', T.name),
    big(n ? (n.kind === 'fuel' ? '⛽ ' : '📍 ') + (n.name || t('u.unnamed')) : t('fol.next'), n ? fmt(n.km, n.km < 10 ? 1 : 0) + ' km' : '—', st ? '' : t('drv.gps.wait')))}
    ${st?.out ? html`<div class="warn bad">⚠ ${t('fol.out', {m: fmt(st.off * 1000)})}${offAsk(F)}</div>` : ''}
    ${st?.wrong ? html`<div class="warn bad">↩ ${t('fol.wrong')}</div>` : ''}
    ${st && !st.out ? fitNext(followed(), st.along) : ''}
    ${st?.end ? html`<div class="warn">🏁 ${t('fol.end')}</div>` : ''}
    ${T.coarse ? html`<p class="small muted">${t('fol.coarse')}</p>` : ''}`;
}
/**
 * Al salirte de la pista, «¿Y ahora?»: volver a ella por lo más corto, seguir hasta su siguiente punto (sin volver al
 * que te saltaste) o no avisar más hasta que vuelvas. Nada si ya elegiste.
 */
function offAsk({T, st}) {
  if (quiet) return html` · ${t('fol.quiet')}`;
  if (['back', 'skip'].includes(goalNow()?.kind)) return '';
  const sk = skipGoal(T, Math.max(prev ?? 0, st.along));
  return html`<div class="btns"><b>${t('fol.what')}</b><button class="sm" data-act="offBack">↩ ${t('fol.back')}</button>
    <button class="sm" data-act="offSkip">⏭ ${sk.end ? t('fol.skipEnd') : t('fol.skip', {name: sk.name || t('u.unnamed')})}</button>
    <button class="sm" data-act="offQuiet">🔕 ${t('fol.quietBtn')}</button></div>`;
}
/** «No avisar» al salirte: hasta volver a la pista, sin pitidos ni «¿Y ahora?». */
let quiet = false;
on('click', 'offBack', () => { const F = following(); if (F?.st) { setGoal(backGoal(F.T, F.st)); render(); } });
on('click', 'offSkip', () => { const F = following(); if (F?.st) { setGoal(skipGoal(F.T, Math.max(prev ?? 0, F.st.along))); render(); } });
on('click', 'offQuiet', () => { quiet = true; render(); });
/** Dato «Pista que sigues»: vacío si no sigues ninguna. */
const trackItem = () => { const F = following(); return F ? html`<div id="drv-trk" class="drive-trk">${trackBody(F)}</div>` : ''; };

/** Grupo del vehículo de ahora (sus datos de serie y lo que elijas en Ajustes van con él). */
const group = () => driveGroup(S.vehicle?.type);
/** Lista del vehículo de ahora ({id, on} en orden). */
const items = () => driveItems(S.settings.drive, group());
/** Guarda la lista del vehículo de ahora. */
const setItems = list => { S.settings.drive = saveItems(S.settings.drive, group(), list); return commit(); };
/** ¿Vas en 4x4 por pista (lo dice el último pintado: el tramo de ahora o la pista que sigues)? */
let rough = false;
/** ¿Pista para un 4x4? El tramo es de pista, arena o barro, o sigues una pista GPX. */
const offroad = terrain => hasEngine(S.vehicle) && isAwd(S.vehicle) && (AWD_TERRAINS.includes(terrain) || !!followed());
/** Los datos que se ven, en su orden (en 4x4 por pista, lo del roadbook primero). */
export const shownItems = () => { const ids = items().filter(x => x.on).map(x => x.id); return rough ? offroadOrder(ids) : ids; };
/** Clases del modo conducción: el grupo del vehículo (en moto, fichas grandes; ver app.css) y si vas por pista en 4x4. */
const driveCls = () => `drive g-${group()}${rough ? ' rough' : ''}`; // i18n: no

/** ¿Se ve el mapa en el modo conducción? (Ajustes del móvil; de serie, sí). */
export const driveMap = () => S.settings.driveMap !== false;

/**
 * Barra de arriba del modo conducción, con o sin mapa: una línea corta con ? (si la pantalla se queda encendida y que
 * con ella apagada el GPS se para; el texto entero, en la ayuda), ✕ para salir y el resto en «⋯» con su frase:
 * con o sin mapa, voz y los datos de la pantalla (Manu 2026-12-20: más mapa y menos huecos; 2026-12-21: botones claros).
 */
export function driveTop() {
  const map = driveMap() ? t('drv.map.off') : t('drv.map.on');
  return html`<div class="drive-top mini"><span class="chip${awake() ? '' : ' warn'}">
    <span>⚠️ ${awake() ? t('drv.chip') : t('drv.chip.sleep')}</span>${hq('enruta.conduccion', true)}</span>
    <span class="btns">${moreMenu([html`<button class="sm" data-act="driveMap" aria-pressed="${driveMap()}">🗺️ ${map}</button>`,
      canSpeak() ? html`<button class="sm" data-act="driveVoice" aria-pressed="${voiceOn()}">${voiceOn() ? html`🔇 ${t('vc.mute')}` : html`🔊 ${t('vc.unmute')}`}</button>` : '',
      html`<button class="sm" data-act="driveSet">⚙ ${t('drv.set.title')}</button>`])}
    <button class="pri" data-act="driveOff" aria-label="${t('er.drive.exit')}" title="${t('er.drive.exit')}">✕</button></span></div>`;
}

/** El modo conducción sin ruta (no hay tramos): solo la barra de arriba y cómo empezar. top: con la barra (sin mapa). */
export function driveEmpty(top = true) {
  rough = offroad(null);
  const ids = shownItems(), tr = ids.includes('track') && trackItem();
  // sin ruta (p. ej. solo un roadbook GPX): la pista, el parcial y la brújula (hacia el siguiente punto de la pista)
  const more = ids.filter(id => id === 'mark' || id === 'trip' || ['compass', 'roadbook'].includes(id) && followed())
    .map(id => ITEMS[id]());
  if (tr || more.length || recNeedsGps() || goalNow()) startGps(paintGps, paintGps);
  const none = tr || goalNow() ? '' : html`<p class="muted">${t('er.noLegs')}</p>`;
  return html`<section class="${driveCls()}" aria-label="${t('er.drive')}">${top ? driveTop() : ''}${goalItem()}${tr || ''}${none}${more}</section>`;
}

/** Km a los que Navegar lo dice por voz: llegar a la parada, la última gasolinera antes de la reserva y la frontera. */
export const CUE_KM = {stop: 2, fuel: 25, border: 15};
/**
 * Lo que Navegar dice por voz al pintarse (al entrar, con «Llegué» o al cambiar los litros), si está puesta: [{item, key, text}]
 * (item: el dato de Navegar del que sale; si no se ve, no se dice).
 * Llegar a la parada, la última gasolinera antes de la reserva (o que no hay ninguna), la frontera y no llegar con luz.
 * Cada clave se dice una vez por salida a Navegar. C: el contexto de En ruta (ver ITEMS). Sin DOM: se prueba con node --test.
 */
export function routeCues(C, now = Date.now()) {
  const out = [], T = C.T, B = T.nextBorder, name = C.L.B.name;
  if (C.L.l.terrain !== 'ferry' && C.toNext <= CUE_KM.stop) out.push({item: 'next', key: `stop:${C.i}`, text: t('vc.stop', {name, d: distText(C.toNext, imperial(S.settings))})});
  if (C.engine && T.fuelLast && T.toLast <= CUE_KM.fuel) out.push({item: 'fuel', key: `fuel:${Math.round(T.fuelLast.km)}`, text: t('vc.fuel', {name: T.fuelLast.name || t('u.unnamed'), d: distText(T.toLast, imperial(S.settings))})});
  if (C.engine && !T.fuelLast) out.push({item: 'fuel', key: `fuel:none:${C.i}`, text: t('vc.fuel.none')});
  if (B) {
    const km = B.i === C.i ? C.toNext : Math.max(0, kmBefore(C.R.legs, B.i) - T.km);
    if (km <= CUE_KM.border) out.push({item: 'border', key: `border:${B.i}`, text: t('vc.border', {c: cname(B.to), d: distText(km, imperial(S.settings))})});
  }
  if (lightPlan(C.R.legs, C.i, C.kmIn, C.toNext, S.vehicle.speed, C.at, now).dark) out.push({item: 'light', key: `dark:${C.i}`, text: t('vc.dark', {name})});
  return out;
}

/** Pinta el modo conducción con los datos elegidos. C: el contexto de En ruta (tripContext; ver ITEMS). top: con la barra (sin mapa). */
export function driveView(C, top = true) {
  rough = offroad(C.L.l.terrain);
  const ids = shownItems();
  const gps = ['speed', 'trip', 'compass', 'mark', 'group'].some(x => ids.includes(x)) || ['track', 'roadbook'].some(x => ids.includes(x)) && followed()
    || recNeedsGps() || !!goalNow();
  if (gps) startGps(paintGps, paintGps); // también cada poco: sin lecturas (túnel) pasa a «—»
  if (voiceOn()) routeCues(C).filter(c => ids.includes(c.item)).forEach(c => speak(c.text, {key: c.key}));
  return html`<section class="${driveCls()}" aria-label="${t('er.drive')}">
  ${top ? driveTop() : ''}
  ${goalItem()}
  ${ids.map(id => ITEMS[id](C))}
  <div class="drive-btns"><button data-act="tripMove" data-d="-1" ${C.i ? '' : 'disabled'}>◀ ${t('er.prev')}</button>
    <button class="pri" data-act="tripMove" data-d="1" ${C.i < C.R.legs.length - 1 ? '' : 'disabled'}>${t('er.arrived')} ▶</button></div>
  </section>`;
}

/** Tarjeta de Ajustes › Modo conducción: una casilla por dato para verlo o no y ↑ ↓ para cambiar el orden. */
export function driveCard() {
  const list = items(), F = followBy(group());
  return html`<h2 id="conduccion">🚐 ${t('drv.set.title')} ${hq('ajustes.conduccion')}</h2>
  <div class="card"><p class="small muted">${t('drv.set.for', {v: `${vtype(S.vehicle).icon} ${vtype(S.vehicle).label}`})}</p>
    <ol class="drive-set">${list.map((x, k) => html`<li><label><input type="checkbox" data-ch="driveItem" data-id="${x.id}" ${x.on ? 'checked' : ''}> ${t(`drv.item.${x.id}`)}</label>
    <span class="btns"><button class="sm" data-act="driveMove" data-id="${x.id}" data-d="-1" aria-label="${t('drv.up', {x: t(`drv.item.${x.id}`)})}" ${k ? '' : 'disabled'}>↑</button><button class="sm" data-act="driveMove" data-id="${x.id}" data-d="1" aria-label="${t('drv.down', {x: t(`drv.item.${x.id}`)})}" ${k < list.length - 1 ? '' : 'disabled'}>↓</button></span></li>`)}</ol>
    <div class="row"><button class="sm" data-act="driveReset">${t('drv.set.reset')}</button></div>
    <h3>${t('fol.set')}</h3>
    <p class="small muted">${t('fol.set.auto', {m: fmt(F.off), km: fmt(F.near, 1), s: F.lead})}</p>
    <div class="row"><label>${t('fol.set.off')} <input type="number" inputmode="numeric" min="20" max="2000" step="10" data-ch="folSet" data-k="folOff"
      value="${S.settings.folOff || ''}" placeholder="${F.off}"></label>
      <label>${t('fol.set.near')} <input ${NUM_INPUT} data-ch="folSet" data-k="folNear" value="${S.settings.folNear || ''}" placeholder="${t('fol.set.byVeh')}"></label></div>
    <label><input type="checkbox" data-ch="folSound" ${S.settings.folSound !== false ? 'checked' : ''}> ${t('fol.set.sound')}</label>
    <label>📋 ${t('rb.adv')} <select data-ch="rbAdv">${RB_ADVANCE.map(x => html`<option value="${x}"${x === rbAdvance() ? ' selected' : ''}>${t(`rb.adv.${x}`)}</option>`)}</select></label>
    <h3>📋 ${t('rb.big')}</h3><p class="small muted">${t('rb.big.note')}</p>
    <div class="rb-parts">${RB_PARTS.map(x => html`<label><input type="checkbox" data-ch="rbPart" data-id="${x}" ${rbHide().has(x) ? '' : 'checked'}> ${t(`rb.part.${x}`)}</label>`)}</div>
    <label>${t('rb.big.count')} <select data-ch="rbCount">${RB_COUNTS.map(n => html`<option value="${n}"${n === rbCount() ? ' selected' : ''}>${n}</option>`)}</select></label>
    <h3>🔊 ${t('vc.title')}</h3>
    <label><input type="checkbox" data-ch="voiceSet" ${voiceOn() ? 'checked' : ''} ${canSpeak() ? '' : 'disabled'}> ${t('vc.set')}</label>
    <p class="small muted">${canSpeak() ? t('vc.set.note') : t('vc.none')}</p></div>`;
}
/** Límites de los ajustes de seguir una pista (lo de fuera se ajusta al borde). */
const FOL_SET = {folOff: [20, 2000], folNear: [0.1, 20]};
on('change', 'folSet', el => { // con coma o punto decimal, como todos los campos de números; vacío: lo del vehículo
  const [a, b] = FOL_SET[el.dataset.k] || [], v = toNum(el.value);
  if (!a) return;
  if (el.value.trim() === '') delete S.settings[el.dataset.k];
  else if (v > 0) S.settings[el.dataset.k] = Math.min(b, Math.max(a, v));
  else return;
  return commit();
});
on('change', 'folSound', el => { S.settings.folSound = el.checked; return commit(); });
on('change', 'rbAdv', el => { if (!RB_ADVANCE.includes(el.value)) return; S.settings.rbAdv = el.value; return commit(); });
/** Viñetas grandes: cada parte se ve o no (se guarda lo que escondes, así lo nuevo sale de serie) y cuántas a la vez. */
on('change', 'rbPart', el => {
  const h = rbHide(), x = el.dataset.id; if (!RB_PARTS.includes(x)) return;
  if (el.checked) h.delete(x); else h.add(x);
  S.settings.rbHide = [...h]; return commit();
});
on('change', 'rbCount', el => { const n = +el.value; if (!RB_COUNTS.includes(n)) return; S.settings.rbCount = n; return commit(); });
/** Avisos por voz: al encenderlos, se prepara la voz con este toque (iPhone no habla sin uno) y se prueba. */
const setVoice = v => { S.settings.voice = v; if (v) { unlockSpeech(); speak(t('vc.on')); } else stopSpeaking(); return commit(); };
on('change', 'voiceSet', el => setVoice(el.checked));
on('click', 'driveVoice', () => setVoice(!voiceOn()));

on('change', 'driveItem', el => {
  if (!DRIVE_IDS.includes(el.dataset.id)) return;
  return setItems(items().map(x => x.id === el.dataset.id ? {...x, on: el.checked} : x));
});
on('click', 'driveMove', el => setItems(moveItem(items(), el.dataset.id, +el.dataset.d)));
on('click', 'driveSet', () => goTo('ajustes', 'conduccion'));
on('click', 'driveReset', () => { S.settings.drive = resetItems(S.settings.drive, group()); return commit(); });
on('click', 'driveMap', () => { S.settings.driveMap = !driveMap(); return commit(); });
// Entrar y salir del modo conducción (aquí y no en Mapa, que se carga al abrirlo: el botón de En ruta funciona desde el arranque).
// Se abre en Mapa › Navegar, con la pantalla encendida y, si se puede, a pantalla completa (lo pide el mismo toque).
on('click', 'driveOn', () => { // un solo pintado: el del cambio de pantalla o, ya en Mapa, este (startDrive repinta al tener la pantalla encendida)
  if (followed() && S.settings.folSound !== false) unlockAudio(); // el pitido de los avisos necesita este toque
  if (voiceOn()) unlockSpeech(); // y la voz también
  const bg = !S.settings.drvBgSeen; // el aviso entero, la primera vez
  if (bg) { S.settings.drvBgSeen = true; save(); setTimeout(() => toast(t('drv.bg')), 800); }
  setTimeout(mapsCheck, bg ? 5000 : 1500); // después de entrar (no retrasa la pantalla completa) y sin tapar el aviso de arriba
  const p = startDrive(render); if (location.hash !== '#mapa') location.hash = 'mapa'; else render(); return p;
});
/**
 * Nombres de los mapas sin conexión que faltan para los países crossed, si usas mapas guardados (sin ninguno guardado,
 * navegas con conexión: []). Los usuarios de Sygic y onX se quejan de mapas que «no estaban» sin cobertura.
 */
export async function missingMaps(crossed) {
  if (!(await savedMaps()).length) return [];
  return (await routeMapsTodo(crossed, [await quickIndex(), null])).filter(x => x[0] === 'maps').map(x => x[2].name || cname(x[1]));
}
/** Al entrar en Navegar, dice qué mapas sin conexión faltan para la ruta. */
const mapsCheck = () => driving() && missingMaps(compute(scn()).crossed).then(n => { if (n.length && driving()) toast(t('drv.mapsMissing', {c: n.join(', ')})); }, () => {});
/** Guarda el parcial si ha sumado desde el último guardado (al salir o al irse a otra app). */
on('click', 'driveOff', () => { flushSoon(); stopVoice(); stopDrive(); render(); });
// al salir de Navegar, por donde sea: calla y olvida lo dicho (al volver, lo que siga en pie se dice otra vez)
onDriveStop(() => { stopSpeaking(); forgetSaid(); forgetNear(); });
/** Cambia el parcial o el crono y lo guarda. */
const odoSet = fn => { S.settings.odo = fn(odo()); return commit(); };
on('click', 'odoAdj', el => odoSet(o => odoAdjust(o, +el.dataset.d)));
on('click', 'odoZero', () => odoSet(odoReset));
on('click', 'chrGo', () => odoSet(chronoToggle));
on('click', 'chrZero', () => odoSet(chronoReset));
globalThis.addEventListener?.('keydown', e => { if (e.key === 'Escape' && driving()) { stopDrive(); render(); } }); // i18n: no (tecla)
/**
 * Teclas de un mando de roadbook (los de rally se conectan por Bluetooth como un teclado, en Android y en iPhone) o de
 * un teclado, en Navegar: ← → (o − +) corrigen el parcial 100 m, Intro lo pone a 0 y ↑ ↓ pasan las viñetas de tu
 * roadbook (si está a la vista) o las fichas. Sin botones
 * nuevos. Las teclas de volumen no llegan a una web.
 */
const RB_KEYS = {ArrowLeft: 'down', '-': 'down', ArrowRight: 'up', '+': 'up', '=': 'up', Enter: 'zero', // i18n: no (teclas)
  ArrowUp: 'prev', PageUp: 'prev', ArrowDown: 'more', PageDown: 'more'}; // i18n: no (teclas)
globalThis.addEventListener?.('keydown', e => {
  const k = RB_KEYS[e.key];
  if (!k || !driving() || e.altKey || e.ctrlKey || e.metaKey || e.target?.closest?.('input, textarea, select, button, a, [contenteditable]')) return; // i18n: no (selector)
  e.preventDefault();
  // ↑ ↓: con tu roadbook a la vista, la viñeta anterior o la siguiente (como en DMD2); si no, pasan las fichas
  if ((k === 'prev' || k === 'more') && rbShown() && rbHand(k === 'more' ? 1 : -1)) return;
  if (k === 'prev' || k === 'more') { const d = document.querySelector('section.drive'); d?.scrollBy?.({top: (k === 'more' ? 1 : -1) * d.clientHeight * 0.8, behavior: 'smooth'}); return; }
  if (!shownItems().includes('trip')) return;
  odoSet(k === 'zero' ? odoReset : o => odoAdjust(o, k === 'up' ? 1 : -1));
});
on('click', 'driveShare', async () => {
  const p = fresh() ? fix : await here();
  if (!p) return toast(t('drv.share.noGps'));
  const lat = (+p.lat).toFixed(5), lon = (+p.lon).toFixed(5);
  await shareText(t('drv.share.text', {lat, lon, url: mapLink({lat, lon})}), t('drv.share'));
});

