// Ruta: paradas y tramos del escenario (js/stopsui.js), relieve, etapas por días y días por país.
import {html, th, raw} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans} from '../helpitems.js';
import {S, scn} from '../model.js';
import {cname} from '../countries.js';
import {compute} from '../calc.js';
import {cachedRoute} from '../geo.js';
import {kpi, link, passTag} from '../components.js';
import {addStopForm, routeBar, stopsList} from '../stopsui.js';
import {on, commit} from '../events.js';
import {fmt, fmtDec, fdate, list, days} from '../util.js';
import {stages, stageDays} from '../stages.js';
import {stageKm, unfit} from '../fitdays.js';
import {routeSheet} from '../routeinfoui.js';
import {hadLegs} from '../route.js';
import {newRouteBtn, newRouteCard, myRoutesBtn, myRoutesCard, closeNewRoute} from '../newrouteui.js';
import {askForum} from '../forum.js';
import {sitesOnRoute, allSites} from '../sitesui.js';
import {limitsView} from '../limitsui.js';
import {SITE_CATS, siteName} from '../sites.js';
import {nightMix, hasEngine, isFoot} from '../vehicles.js';
import {NAISMITH} from '../paths.js';
import {profileSvg} from '../mapsvg.js';
import {RELIEF_SRC, vehicleMass, climbSpeed, pct} from '../relief.js';
import {dayClimate, RISK_ICON, RISK_NAME} from '../climate.js';

/** Km al día de las etapas: los tuyos o, si no, 5 horas a tu velocidad media. */
/** Dónde se busca dormir: camping o área si duermes en el vehículo, hotel si duermes fuera. */
const sleepCats = () => {
  const N = nightMix(S.settings.nights);
  // los refugios, si se buscan, también son para dormir (con cualquier reparto de noches)
  return [...N.camping + N.libre > 0 ? ['pernocta'] : [], ...S.settings.siteCats?.includes('refugio') ? ['refugio'] : [], ...N.hotel > 0 ? ['hotel'] : []];
};

/** Dónde queda un sitio para dormir respecto al final de la etapa: «aquí», «3 km antes, desvío 2 km»… */
function sleepWhere(x) {
  const at = Math.abs(x.d) < 1 ? t('ruta.here') : x.d < 0 ? t('ruta.before', {km: fmt(-x.d)}) : t('ruta.after', {km: fmt(x.d)});
  return x.off >= 1 ? t('ruta.detour', {at, km: fmt(x.off)}) : at;
}

/** De dónde salen las alturas de un tramo: las teselas de AWS y/o Copernicus DEM vía Open-Meteo (antes, OpenTopoData). */
const reliefSource = st => String(st.src || 'open-meteo').split('+').map((k, i) => html`${i ? ' + ' : ''}${RELIEF_SRC.via[k] ? link(RELIEF_SRC.via[k][1], RELIEF_SRC.via[k][0]) : k}`);

/** Valores de una subida o bajada para su texto. */
const segVals = x => ({km: fmt(x.km), m: fmt(x.dh), pct: fmt(x.grade * 100, 1), top: fmt(x.top), from: fmt(x.from), to: fmt(x.to)});

/** Relieve: desnivel, techo, litros y horas de más por las cuestas, y el perfil de cada tramo. */
function reliefView(R) {
  const T = R.relief, V = S.vehicle;
  const failed = scn().legs.map(l => cachedRoute(l)?.relief).filter(x => x?.failed);
  const head = html`<h2>${t('relief.title')} ${hq('ruta.relieve')}${ans(T.n ? `↗ ${fmt(T.up)} m` : '')}</h2>
  ${failed.length ? html`<p class="small warn">${t('relief.failed', {n: failed.length, date: fdate(failed[0].failed), why: failed[0].why || '?'})}</p>` : ''}`;
  if (!T.n) return html`${head}<p class="small muted">${t('relief.none')}</p>`;
  const M = vehicleMass(V), v6 = climbSpeed(V, .06), v10 = climbSpeed(V, .10);
  const legs = R.legs.filter(r => r.relief);
  return html`${head}
  <div class="kpis">
    ${kpi(`↗ ${fmt(T.up)} m`, t('relief.up', {down: fmt(T.down)}))}
    ${kpi(`${fmt(T.top)} m`, t('relief.top', {leg: `${T.topLeg.A.name} → ${T.topLeg.B.name}`}))}
    ${hasEngine(V) ? kpi(`+${fmt(T.liters)} l`, t('relief.liters')) : ''}
    ${kpi(T.hours != null ? `+${fmt(T.hours, 1)} h` : '—', T.hours != null ? t('relief.hours') : t('relief.noPower'))}
  </div>
  <p class="small muted">${isFoot(V) ? th('relief.foot', {src: link(NAISMITH.src.url, NAISMITH.src.name)})
    : t('relief.mass', {kg: fmt(M.kg), src: t(`relief.mass.${M.src}`)})}${v6 != null ? ' ' + t('relief.speeds', {v6: fmt(v6), v10: fmt(v10)}) : ''}${T.n < T.of ? ' ' + t('relief.partial', {n: T.n, of: T.of}) : ''}</p>
  ${legs.map(r => { const st = r.relief, c = r.climb; return html`<details class="card"><summary>${r.i + 1}. ${r.A.name} → ${r.B.name} · ↗ ${fmt(st.up)} m · ↘ ${fmt(st.down)} m · ${t('relief.leg', {top: fmt(st.top), max: pct(st.maxUp?.grade || 0)})}${c.liters >= 0.5 ? ` · +${fmt(c.liters)} l` : ''}${c.hours >= 0.05 ? ` · +${fmt(c.hours, 1)} h` : ''}</summary>
    ${raw(profileSvg(st, t('relief.profile', {from: r.A.name, to: r.B.name})))}
    ${st.climbs.length || st.descents.length ? html`<ul class="dense small">${st.climbs.map(x => html`<li>${passTag(x)}${t('relief.climb', segVals(x))}</li>`)}${st.descents.map(x => html`<li>${passTag(x)}${t('relief.descent', segVals(x))}</li>`)}</ul>` : ''}
    <p class="small muted">${st.src === 'terrain' ? th('relief.srcAlt', {via: reliefSource(st), date: st.date || '?', est: t('st.estimado')})
      : th('relief.src', {dem: link(RELIEF_SRC.url, RELIEF_SRC.name), lic: RELIEF_SRC.license, via: reliefSource(st), date: st.date || '?', est: t('st.estimado')})}</p></details>`; })}`;
}

/** Clima normal del final de la etapa en su fecha: máxima y mínima del mes de la estación más cercana y sus riesgos. */
function stageClimate(s) {
  const c = dayClimate(s.at, s.date);
  if (!c) return '';
  const risks = c.risks.map(([k, l]) => html`<span class="${l > 1 ? 'bad' : ''}" title="${RISK_NAME[k]}">${RISK_ICON[k]}</span>`);
  return html` <span class="small">🌡 ${fmt(c.tmax)}/${fmt(c.tmin)} °C${risks.length ? html` ${risks}` : ''} <span class="muted">(${link(c.s.url, c.s.name)})</span></span>`;
}

/** Horas de visita de un día de etapa (de media en media hora), o nada. */
const visitTxt = s => s.visit >= 0.25 ? `⏱ ${fmtDec(Math.round(s.visit * 2) / 2)} h` : '';
/** Lo que se hace en un día de etapa: km, subida y horas de visita. */
const stageDo = s => [`${fmt(s.km)} km`, s.up >= 50 ? `↗ ${fmt(Math.round(s.up / 10) * 10)} m` : '', visitTxt(s)].filter(Boolean).join(' · ');
/** Una etapa en una línea: fecha, km (o noche en el ferri, o descanso), de dónde a dónde, luz del día y clima.
 *  La usan Ruta (con dónde dormir debajo) y el Cuaderno de ruta. */
export const stageLine = s => html`<b>${fdate(s.date, 'weekday', 'UTC')}</b> · ${s.rest ? [t('ruta.restDay', {at: s.to}), visitTxt(s)].filter(Boolean).join(' · ')
  : html`${s.ferry ? [visitTxt(s), t('ruta.ferryNight')].filter(Boolean).join(' · ') : stageDo(s)} · ${s.from} → ${s.to}${s.ferries ? ' ' + t('ruta.withFerry') : ''}`}
    ${s.sun?.rise ? html` <span class="small muted">☀ ${s.sun.rise}–${s.sun.set}</span>` : ''}${stageClimate(s)}`;

/** Aviso si las etapas (con sus noches) y los días por país no cuadran, con el botón para pasar los de las etapas. */
function daysCheck(R, stg) {
  if (!stg.length) return '';
  const total = Object.values(R.days).reduce((a, b) => a + b, 0);
  if (total === stg.length) return '';
  return html`<div class="warn info">${t('ruta.daysMismatch', {stages: days(stg.length), country: days(total)})}
    <div class="btns"><button class="sm" data-act="daysFromStages">${t('ruta.daysFromStages')}</button></div></div>`;
}

/** Etapas por días con dónde dormir y la luz del día. */
function stagesView(R) {
  const cats = sleepCats(), have = allSites().length > 0, kmDay = stageKm();
  const stg = stages(R.legs, kmDay, S.settings.start, have ? sitesOnRoute(R.legs, cats, 10) : []);
  const day = d => fdate(d, 'weekday', 'UTC');
  const where = list(cats.map(c => SITE_CATS[c].label.toLowerCase()), 'disjunction');
  return html`<h2>${t('ruta.stages')} ${hq('ruta.etapas')}${ans(stg.length ? days(stg.length) : '')}</h2>
  <div class="row"><div><label for="stStart">${t('cal.start')}</label><input type="date" id="stStart" data-s="start" data-ch="setting" value="${S.settings.start}"></div>
    <div><label for="stk">${t('ruta.kmDay')}</label><input id="stk" type="number" inputmode="numeric" data-ch="stageKm" value="${S.settings.stageKm || ''}" placeholder="${kmDay}"></div></div>
  ${daysCheck(R, stg)}
  <p class="small muted">${t('ruta.stages.note', {n: stg.length, where})}${!have ? ' ' + t('ruta.stages.noSites') : ''}${cats.includes('hotel') && !(S.settings.siteCats || []).includes('hotel') ? ' ' + t('ruta.stages.hotels') : ''}</p>
  <details class="card" ${stg.length <= 12 ? 'open' : ''}><summary>${stg.length ? t('ruta.stages.span', {n: stg.length, from: day(stg[0].date), to: day(stg.at(-1).date)}) : t('ruta.stages.none')}</summary>
  <ol class="dense">${stg.map(s => html`<li>${stageLine(s)}
    ${s.ferry ? '' : s.sleep.length ? html`<br><span class="small">${t('ruta.sleep', {list: s.sleep.map(x => `${SITE_CATS[x.p.cat].icon} ${siteName(x.p)} (${sleepWhere(x)})`).join(' · ')})}</span>`
      : have ? html`<br><span class="small bad">${t('ruta.noSleep')}</span>` : ''}</li>`)}</ol></details>`;
}

/** Pinta Ruta: nombre del escenario, paradas y tramos, relieve, etapas por días y días por país. */
// arriba, a la vista sin desplegar nada, también el Cuaderno de ruta (no solo en el Panel; Manu 2026-12-22)
export function view() {
  const sc = scn(), R = compute(sc), started = sc.legs.length > 0; // con salida y llegada ya hay ruta que calcular
  return html`<h1>${t('nav.tab.ruta')}</h1>
  ${newRouteCard()}${myRoutesCard()}
  <div class="card row">
    <div class="wide-field"><label for="nm">${t('ruta.name')}</label><input id="nm" data-ch="scnName" value="${sc.name}"></div>
    ${newRouteBtn()}
    ${myRoutesBtn()}
    <a class="btn sm" href="#cuaderno">📖 ${t('nav.tab.cuaderno')}</a>
    ${hq('ruta.nombre', true)}
  </div>
  ${routeSheet(sc, R, hq('ruta.ficha'))}
  <h2>${t('stops.title')} ${hq('ruta.paradas')}${ans(R.legs.length ? `${fmt(R.kmTotal)} km` : '')}</h2>
  ${addStopForm(sc)}
  ${started || hadLegs(sc) ? routeBar(sc) : ''}
  ${stopsList(sc)}
  ${started ? routeDetail(sc, R) : html`<p class="small muted">${t('ruta.more')}</p>`}
  ${askForum('planificar', t('ruta.ask'))}`;
}

/** Lo que se calcula con la ruta hecha: relieve, restricciones, etapas y días por país. */
const routeDetail = (sc, R) => html`${reliefView(R)}
  ${limitsView(R)}
  ${stagesView(R)}
  <h2>${t('ruta.days')} ${hq('ruta.dias')}${ans(days(R.totalDays))}</h2>
  <div class="row">${R.visited.map(c => html`<div><label for="d_${c}">${cname(c)}</label>
    <input type="number" inputmode="numeric" min="0" id="d_${c}" data-c="${c}" data-ch="days" value="${sc.days[c] || 0}"></div>`)}</div>
  ${sc.autoDays ? html`<p class="small muted">${t('ruta.days.auto')}</p>` : ''}`;
/** Al salir de Ruta: «Nueva ruta» y «Mis rutas» se cierran. */
export function leave() { closeNewRoute(); }

on('change', 'stageKm', el => { S.settings.stageKm = +el.value || null; return commit(); });
on('change', 'scnName', el => { const sc = scn(); sc.name = el.value; delete sc.autoName; return commit(); });
on('click', 'daysFromStages', () => {
  const R = compute(scn()), stg = stages(R.legs, stageKm(), S.settings.start), D = stageDays(stg);
  scn().days = Object.fromEntries([...new Set([...Object.keys(scn().days), ...Object.keys(D)])].map(c => [c, D[c] || 0]));
  unfit(scn());
  return commit();
});
on('change', 'days', el => { const sc = scn(); sc.days[el.dataset.c] = +el.value || 0; unfit(sc); return commit(); });
