// Calendario: entradas y salidas por país con los límites de visado y de importación del vehículo.
import {html} from '../html.js';
import {S, scn, cname, val} from '../model.js';
import {compute} from '../calc.js';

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
  <p class="small muted">Los días de un país que aparece dos veces (ida y vuelta) se reparten a partes iguales.</p>`;
}
