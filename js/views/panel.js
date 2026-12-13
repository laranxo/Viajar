// Panel: resumen del escenario activo, mapa esquemático y avisos.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, scn, cname, journal} from '../model.js';
import {money, entriesOf} from '../journal.js';
import {compute} from '../calc.js';
import {kpi, costBars, warnings} from '../components.js';
import {drawRoute, loadWorld} from '../mapsvg.js';
import {fmt, sum, $} from '../util.js';
import {eur} from '../money.js';

export function view() {
  const sc = scn(); if (!sc) return html`<p>No hay escenarios.</p>`;
  const R = compute(sc), lo = compute(sc, 'opt').total, hi = compute(sc, 'des').total;
  const budget = +S.settings.budget || 0, J = journal(), M = money(entriesOf(J.id), budget);
  return html`<h1>${sc.name}</h1>
  <p class="small muted">Con <a href="#vehiculo">${S.vehicle.name || 'vehículo sin nombre'}</a> · ${fmt(S.vehicle.cons, 1)} l/100 km · ${fmt(sum(S.vehicle.tanks))} l ${hq('panel.cifras')}</p>
  <div class="kpis">
    ${kpi(eur(R.total), 'Presupuesto probable')}
    ${kpi(fmt(R.kmTotal) + ' km', R.visited.map(cname).join(', '))}
    ${kpi(fmt(R.totalDays) + ' días', eur(R.total / R.totalDays) + ' por día')}
    ${kpi(eur(R.total / R.occ), `por persona (${R.occ})`)}
    ${kpi(eur(R.kmTotal ? R.total / R.kmTotal : 0, 2), 'por km')}
    ${kpi(`${eur(lo)} – ${eur(hi)}`, 'optimista – desfavorable')}
    ${budget ? kpi(eur(M.left), `dinero restante en «${J.name}» (${eur(budget)}${M.earned ? ` + ingresos ${eur(M.earned)}` : ''} − gastado ${eur(M.spent)})`) : ''}
  </div>
  <svg id="map" role="img" aria-label="Mapa de la ruta"></svg>
  <p class="small muted">Línea continua: kilómetros reales por carretera. Discontinua: tramo estimado o ferri. ${hq('panel.mapa')}</p>
  <h2>Dónde se va el dinero ${hq('panel.dinero')}</h2>${costBars(R.cost)}
  <h2>Avisos y datos pendientes ${hq('panel.avisos')}</h2>${R.warn.length || R.flags.size ? warnings(R) : html`<p class="muted">Sin avisos.</p>`}`;
}

let observer;
export async function after() {
  await loadWorld();
  const svg = $('#map'); if (!svg) return;
  const draw = () => { const s = $('#map'); if (s) drawRoute(s, compute(scn())); };
  draw();
  observer?.disconnect(); observer = new ResizeObserver(draw); observer.observe(svg);
}
