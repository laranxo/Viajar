// Calendario: entradas y salidas por país con los límites de visado y de importación del vehículo.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans, titled} from '../helpitems.js';
import {S, scn} from '../model.js';
import {cname} from '../countries.js';
import {compute, stayLimits} from '../calc.js';
import {HOT, VERY_HOT, COLD, VERY_MUGGY, muggy, stationFor, monthRisks, riskLevel, departureMonths, monthScore, RISK_ICON, RISK_NAME} from '../climate.js';
import {seasonOf} from '../routeinfo.js';
import {link, rel} from '../components.js';
import {fmt, fdate, month, days, list, today, download, toast, APP_NAME} from '../util.js';
import {icsEvents, toIcs} from '../ics.js';
import {activeProfile} from '../profiles.js';
import {on, commit} from '../events.js';

/** «v en ago» cuando la estancia toca varios meses y el dato es de uno de ellos; si no, v. */
const inMonth = (months, m, v) => months.length > 1 ? t('cal.inMonth', {v, m: month(m)}) : v;

/** Riesgos del clima de una estación en los meses de la estancia, sin repetir: los mismos iconos que los avisos. */
const stationRisks = (s, months) => [...new Set(months.flatMap(m => monthRisks(s, m).map(([k]) => k)))];

/**
 * Una estación del clima en una fila corta (n.º 10 de «más intuitiva»): nombre, máxima/mínima, días de lluvia e iconos de
 * riesgo; al tocarla, el detalle: meses, bochorno, lluvia, viento y sol de NASA POWER (estimado) y las fuentes.
 */
function climateRow(country, months, x) {
  const {s, rain, wind, sun, hi} = x, p = s.power, na = '—', risks = stationRisks(s, months);
  const max = inMonth(months, x.mmax, `${fmt(x.tmax, 1)} °C${x.tmax >= HOT ? ' ⚠' : ''}`);
  const min = inMonth(months, x.mmin, `${fmt(x.tmin, 1)} °C${x.tmin <= COLD ? ' ❄' : ''}`);
  const row = (k, v, cls = '') => html`<dt>${k}</dt><dd class="${cls}">${v}</dd>`;
  return html`<details class="clim"><summary><span class="cn">${s.name} <span class="small muted">· ${country}</span></span>
    <span class="n${x.tmax >= VERY_HOT ? ' bad' : ''}">${fmt(x.tmax, 0)}/${fmt(x.tmin, 0)} °C</span><span class="n">${rain ? days(rain.rdays) : na}</span>
    <span class="ic">${risks.map(k => html`<span title="${RISK_NAME[k]}" aria-label="${RISK_NAME[k]}">${RISK_ICON[k]}</span>`)}</span></summary>
    <dl class="small clim-d">${row(t('cal.months'), months.map(month).join(', '))}${row(t('cal.max'), max, x.tmax >= VERY_HOT ? 'bad' : '')}${row(t('cal.min'), min)}
      ${row(t('cal.muggy'), !hi ? na : muggy(hi.hi, hi.t) ? inMonth(months, hi.m, `${fmt(hi.hi, 1)} °C ⚠`) : t('cal.no'), hi && hi.hi >= VERY_MUGGY && muggy(hi.hi, hi.t) ? 'bad' : '')}
      ${row(t('cal.rain'), rain ? inMonth(months, rain.m, `${days(rain.rdays)} · ${fmt(rain.prcp)} mm`) : na)}
      ${row(t('cal.wind'), wind ? inMonth(months, wind.m, t('cal.windVal', {kmh: fmt(wind.wind), days: days(wind.wdays)})) : na)}
      ${row(t('cal.sun'), sun ? inMonth(months, sun.m, t('cal.sunVal', {h: fmt(sun.sun, 1), wh: fmt(sun.wh100)})) : na)}
      ${row(t('cal.source'), html`${link(s.url, t('cal.wiki', {period: s.period}))}${p ? html` · ${link(p.url, p.source_name)}, ${t('u.reliability', {r: rel(p.reliability)})}` : ''}`)}</dl></details>`;
}

const LEVEL = ['r0', 'r1', 'r2']; // clases propias: «warn» y «bad» ya pintan cajas de aviso

/**
 * Mejor época: el número de avisos de clima del viaje si sales el día 1 de cada mes, y cada zona de la ruta mes a mes
 * con los riesgos de su estación (mismos umbrales que los avisos). Tocar un mes pone esa fecha de salida.
 */
function bestTime(R) {
  const places = R.legs.filter(r => r.l.terrain !== 'ferry').flatMap(r => [r.A, r.B]);
  const months = departureMonths(R.cal, places, today(), cname), now = R.cal[0]?.from.getMonth();
  const season = seasonOf(scn()), least = Math.min(...months.map(monthScore));
  const best = season?.months || months.filter(x => monthScore(x) === least).map(x => x.m);
  const seen = new Map();
  places.forEach(p => { const s = stationFor(p); if (s && !seen.has(s.id)) seen.set(s.id, s); });
  if (!months.length) return missing('calendario.epoca', t('need.route'));
  return html`<h2>${t('cal.best')} ${hq('calendario.epoca')}${ans(list((season ? best : best.slice(0, 3)).map(month)))}</h2>
  <p class="small muted">${t('cal.best.note')}</p>${season ? html`<p class="small">★ ${season.note}</p>` : ''}
  <div class="mgrid12">${months.map(x => html`<button class="mchip ${LEVEL[x.bad ? 2 : x.warn ? 1 : 0]}" data-act="bestStart" data-d="${x.start}" aria-pressed="${x.m === now}"
    title="${t('cal.best.title', {date: fdate(new Date(x.start + 'T12:00:00Z')), bad: x.bad, warn: x.warn})}"><b>${month(x.m)}</b><span>${x.bad ? `⛔ ${x.bad}` : ''}${x.warn ? ` ⚠ ${x.warn}` : ''}${!x.bad && !x.warn ? '✓' : ''}</span>${best.includes(x.m) ? html`<span class="small">★ ${t('cal.best.top')}</span>` : ''}</button>`)}</div>
  <h3>${t('cal.byZone')}</h3>
  <p class="small muted">${t('cal.byZone.note', {icons: Object.entries(RISK_ICON).filter(([k]) => k !== 'flood').map(([k, i]) => `${i} ${RISK_NAME[k]}`).join(' · ')})}</p>
  ${[...seen.values()].map(s => html`<div class="mrow"><div class="small"><b>${cname(s.country)} · ${s.name}</b> <span class="muted">(${link(s.url, t('cal.wiki', {period: s.period}))})</span></div><div class="mstrip">${Array.from({length: 12}, (_, m) => { const r = monthRisks(s, m);
    return html`<span class="mc l${riskLevel(r)}" title="${month(m)}: ${fmt(s.tmax[m])}/${fmt(s.tmin[m])} °C${r.map(([k]) => ' · ' + RISK_NAME[k]).join('')}"><b>${month(m).slice(0, 1).toUpperCase()}</b>${r.length ? r.map(([k]) => RISK_ICON[k]).join('') : '·'}</span>`; })}</div></div>`)}`;
}

on('click', 'icsGet', () => {
  const ev = icsEvents(compute(scn()), new Date(), {profile: activeProfile()?.id, scenario: scn().id});
  if (!ev.length) return toast(t('cal.icsNone'));
  download(`${APP_NAME.toLowerCase().replace(/\s+/g, '-')}-${today()}.ics`, toIcs(ev), 'text/calendar');
  toast(t('cal.icsDone', {n: ev.length}));
});
on('click', 'bestStart', el => { S.settings.start = el.dataset.d; return commit(); });

/** Pinta Calendario: fecha de salida, entradas y salidas por país con sus límites, clima, mejor época y temporadas. */
export function view() {
  const R = compute(scn()), nat = S.settings.nationality;
  return html`<h1>${t('cal.title')}</h1>
  <div>${titled('calendario.fechas', R.cal.length ? t('fold.a.range', {from: fdate(R.cal[0].from, 'dm'), to: fdate(R.cal.at(-1).to, 'dm')}) : '')}
  <div class="card row"><div><label for="start">${t('cal.start')}</label><input type="date" id="start" data-s="start" data-ch="setting" value="${S.settings.start}"></div>${hq('calendario.salida', true)}</div>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('cal.country')}</th><th>${t('cal.in')}</th><th>${t('cal.out')}</th><th class="n">${t('cal.days')}</th><th>${t('cal.visa')}</th><th>${t('cal.vehicle')}</th></tr></thead><tbody>
  ${R.cal.map(x => { const L = stayLimits(x.c, nat, R.days, [x], R.cal);
    return html`<tr><td>${cname(x.c)}</td><td>${fdate(x.from)}</td><td>${fdate(x.to)}</td><td class="n">${x.n}</td>
      <td class="${L.visaOver || L.winOver ? 'bad' : ''}">${L.vmax ? (L.win ? t('cal.window', {n: L.vmax, win: L.win}) : t('u.maxDays', {n: L.vmax})) : '—'}</td><td class="${L.vehOver ? 'bad' : ''}">${!L.imax ? '—' : L.vehOver ? t('cal.total', {max: t('u.maxDays', {n: L.imax}), n: R.days[x.c]}) : t('u.maxDays', {n: L.imax})}</td></tr>`; })}
  </tbody></table></div>
  <p class="small muted">${t('cal.split')}</p>
  <div class="btns"><button class="sm" data-act="icsGet">💾 ${t('cal.ics')}</button>${hq('calendario.recordatorios')}</div></div>
  <h2>${t('cal.climate')} ${hq('calendario.clima')}</h2>
  <p class="small muted">${t('cal.climate.note')} ${t('cal.climate.tap')}</p>
  <div class="clim-list"><div class="clim-h small muted" aria-hidden="true"><span>${t('cal.station')}</span><span class="n">${t('cal.maxMin')}</span>
    <span class="n">${t('cal.rainDays')}</span><span></span></div>
  ${R.climate.flatMap(st => st.stations.map(x => climateRow(cname(st.c), st.months, x)))}</div>
  ${bestTime(R)}
  ${R.climate.some(st => st.seasons.length) ? html`<h3>${t('cal.seasons')} ${hq('calendario.temporadas')}</h3><ul>${R.climate.flatMap(st => st.seasons.map(se => html`<li><b>${cname(st.c)} · ${se.name}:</b> ${se.text} <span class="small muted">(${link(se.url, se.source_name)})</span></li>`))}</ul>` : missing('calendario.temporadas', R.legs.length ? t('need.seasons') : t('need.route'))}`;
}
