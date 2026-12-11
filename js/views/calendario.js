// Calendario: entradas y salidas por país con los límites de visado y de importación del vehículo.
import {html} from '../html.js';
import {S, scn, cname, val} from '../model.js';
import {compute} from '../calc.js';
import {MONTHS, HOT, VERY_HOT, COLD} from '../climate.js';
import {link} from '../components.js';
import {fmt} from '../util.js';

const date = d => d.toLocaleDateString('es-ES', {day: 'numeric', month: 'short', year: 'numeric'});

export function view() {
  const R = compute(scn()), nat = S.settings.nationality;
  return html`<h1>Calendario</h1>
  <div class="card row"><div><label for="start">Fecha de salida</label><input type="date" id="start" data-s="start" data-ch="setting" value="${S.settings.start}"></div></div>
  <div class="scroll"><table class="stack"><thead><tr><th>País</th><th>Entrada</th><th>Salida</th><th class="n">Días</th><th>Visado</th><th>Vehículo</th></tr></thead><tbody>
  ${R.cal.map(x => { const vmax = val(`${x.c}.visados.dias_max.${nat}`), imax = val(`${x.c}.aduanas.dias_max`);
    return html`<tr><td>${cname(x.c)}</td><td>${date(x.from)}</td><td>${date(x.to)}</td><td class="n">${x.n}</td>
      <td class="${vmax && x.n > vmax ? 'bad' : ''}">${vmax ? `máx. ${vmax} días` : '—'}</td><td>${imax ? `máx. ${imax} días` : '—'}</td></tr>`; })}
  </tbody></table></div>
  <p class="small muted">Los días de un país que aparece dos veces (ida y vuelta) se reparten a partes iguales.</p>
  <h2>Clima en tus fechas</h2>
  <p class="small muted">Medias de máximas y mínimas diarias del mes (normales climáticas, no previsión) de la estación más cercana a cada lugar de la ruta. Cambia la fecha de salida para ver otra época.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>País</th><th>Meses</th><th>Estación</th><th class="n">Máx. media</th><th class="n">Mín. media</th><th>Fuente</th></tr></thead><tbody>
  ${R.climate.flatMap(st => st.stations.map(x => html`<tr><td>${cname(st.c)}</td><td>${st.months.map(m => MONTHS[m]).join(', ')}</td><td>${x.s.name}</td>
    <td class="n ${x.tmax >= VERY_HOT ? 'bad' : ''}">${fmt(x.tmax, 1)} °C${x.tmax >= HOT ? ' ⚠' : ''}</td><td class="n">${fmt(x.tmin, 1)} °C${x.tmin <= COLD ? ' ❄' : ''}</td>
    <td class="small">${link(x.s.url, x.s.period)}</td></tr>`))}
  </tbody></table></div>
  ${R.climate.some(st => st.seasons.length) ? html`<h3>Temporadas</h3><ul>${R.climate.flatMap(st => st.seasons.map(se => html`<li><b>${cname(st.c)} · ${se.name}:</b> ${se.text} <span class="small muted">(${link(se.url, se.source_name)})</span></li>`))}</ul>` : ''}`;
}
