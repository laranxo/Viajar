// Calendario: entradas y salidas por país con los límites de visado y de importación del vehículo.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, scn, cname} from '../model.js';
import {compute, stayLimits} from '../calc.js';
import {MONTHS, HOT, VERY_HOT, COLD, VERY_MUGGY, muggy, days} from '../climate.js';
import {link} from '../components.js';
import {fmt} from '../util.js';

/** « en ago» cuando la estancia toca varios meses y el dato es de uno de ellos. */
const inMonth = (months, m) => months.length > 1 ? ` en ${MONTHS[m]}` : '';

/** Una estación del clima: máximas y mínimas de su tabla; lluvia, viento, sol y bochorno de NASA POWER (estimado). */
function climateRow(country, months, x) {
  const {s, rain, wind, sun, hi} = x, p = s.power, na = '—';
  return html`<tr><td>${country} · ${s.name}</td><td>${months.map(m => MONTHS[m]).join(', ')}</td>
    <td class="n ${x.tmax >= VERY_HOT ? 'bad' : ''}">${fmt(x.tmax, 1)} °C${x.tmax >= HOT ? ' ⚠' : ''}${inMonth(months, x.mmax)}</td>
    <td class="n">${fmt(x.tmin, 1)} °C${x.tmin <= COLD ? ' ❄' : ''}${inMonth(months, x.mmin)}</td>
    <td class="n ${hi && hi.hi >= VERY_MUGGY && muggy(hi.hi, hi.t) ? 'bad' : ''}">${!hi ? na : muggy(hi.hi, hi.t) ? `${fmt(hi.hi, 1)} °C ⚠${inMonth(months, hi.m)}` : 'no'}</td>
    <td class="n wide">${rain ? `${days(rain.rdays)} · ${fmt(rain.prcp)} mm${inMonth(months, rain.m)}` : na}</td>
    <td class="n wide">${wind ? `${fmt(wind.wind)} km/h · fuerte ${days(wind.wdays)}${inMonth(months, wind.m)}` : na}</td>
    <td class="n wide">${sun ? `${fmt(sun.sun, 1)} h pico · ${fmt(sun.wh100)} Wh/100 W${inMonth(months, sun.m)}` : na}</td>
    <td class="small wide">${link(s.url, s.period)}${p ? html` · ${link(p.url, p.source_name)}, fiabilidad ${p.reliability}` : ''}</td></tr>`;
}

const date = d => d.toLocaleDateString('es-ES', {day: 'numeric', month: 'short', year: 'numeric'});

export function view() {
  const R = compute(scn()), nat = S.settings.nationality;
  return html`<h1>Calendario</h1>
  <div class="card row"><div><label for="start">Fecha de salida</label><input type="date" id="start" data-s="start" data-ch="setting" value="${S.settings.start}"></div>${hq('calendario.salida', true)}</div>
  <div class="scroll"><table class="stack"><thead><tr><th>País</th><th>Entrada</th><th>Salida</th><th class="n">Días</th><th>Visado</th><th>Vehículo</th></tr></thead><tbody>
  ${R.cal.map(x => { const L = stayLimits(x.c, nat, R.days, [x]);
    return html`<tr><td>${cname(x.c)}</td><td>${date(x.from)}</td><td>${date(x.to)}</td><td class="n">${x.n}</td>
      <td class="${L.visaOver ? 'bad' : ''}">${L.vmax ? `máx. ${L.vmax} días` : '—'}</td><td class="${L.vehOver ? 'bad' : ''}">${L.imax ? `máx. ${L.imax} días${L.vehOver ? ` (${R.days[x.c]} en total)` : ''}` : '—'}</td></tr>`; })}
  </tbody></table></div>
  <p class="small muted">Los días de un país que aparece dos veces (ida y vuelta) se reparten a partes iguales. ${hq('calendario.fechas')}</p>
  <h2>Clima en tus fechas ${hq('calendario.clima')}</h2>
  <p class="small muted">Normales climáticas (medias de muchos años, no previsión) de la estación más cercana a cada lugar de la ruta; si estarás varios meses, el peor de ellos. Cambia la fecha de salida para ver otra época.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>País · estación</th><th>Meses</th><th class="n">Máx.</th><th class="n">Mín.</th><th class="n">Bochorno</th><th class="n">Lluvia</th><th class="n">Viento</th><th class="n">Sol</th><th>Fuente</th></tr></thead><tbody>
  ${R.climate.flatMap(st => st.stations.map(x => climateRow(cname(st.c), st.months, x)))}
  </tbody></table></div>
  ${R.climate.some(st => st.seasons.length) ? html`<h3>Temporadas ${hq('calendario.temporadas')}</h3><ul>${R.climate.flatMap(st => st.seasons.map(se => html`<li><b>${cname(st.c)} · ${se.name}:</b> ${se.text} <span class="small muted">(${link(se.url, se.source_name)})</span></li>`))}</ul>` : ''}`;
}
