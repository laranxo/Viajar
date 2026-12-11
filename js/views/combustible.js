// Combustible: repostajes simulados, ahorro frente a llenar sin mirar precios y autonomía por tramo.
import {html} from '../html.js';
import {S, TERRAINS, scn, cname} from '../model.js';
import {compute, MIN_REFUEL_L} from '../calc.js';
import {kpi, badge} from '../components.js';
import {on, commit} from '../events.js';
import {eur, fmt, sum} from '../util.js';

export function view() {
  const R = compute(scn()), V = S.vehicle, f = R.fuelCompare;
  return html`<h1>Combustible</h1>
  <div class="kpis">
    ${kpi(fmt(R.litersTotal) + ' l', 'consumidos')}
    ${kpi(fmt(sum(R.refuels.map(x => x.liters))) + ' l', 'repostados')}
    ${kpi(eur(R.cost.combustible), 'coste repostajes')}
    ${kpi(fmt(R.cap) + ' l', `capacidad (${V.tanks.join(' + ')}), reserva ${V.reserve} l`)}
    ${kpi(`${fmt(R.fuel0)} → ${fmt(R.fuelEnd)} l`, 'al salir → al llegar')}
  </div>
  <div class="card row">
    <div><label for="if">Gasóleo al salir (l)</label><input type="number" id="if" data-s="initialFuel" data-ch="setting" value="${S.settings.initialFuel}"></div>
    <div><label for="dfe">Precio por defecto si falta dato (€/l)</label><input type="number" step="0.01" id="dfe" data-s="defFuelEur" data-ch="setting" value="${S.settings.defFuelEur}"></div>
  </div>
  <h2>Ahorro por repostar con cabeza</h2>
  <div class="kpis">
    ${kpi(eur(f.saving), `ahorro (${fmt(f.savingPct, 1)} %)`)}
    ${kpi(eur(f.opt), `optimizado · ${f.stopsOpt} repostajes · sobran ${fmt(f.endOpt)} l`)}
    ${kpi(eur(f.base), `llenar al llegar a la reserva · ${f.stopsBase} repostajes · sobran ${fmt(f.endBase)} l`)}
  </div>
  <p class="small muted">Comparación: llenar los ${fmt(R.cap)} l cada vez que el siguiente tramo te dejaría por debajo de la reserva, sin mirar precios. El gasóleo que sobra al final se valora al último precio (${fmt(f.lastPrice, 3)} €/l) para comparar en igualdad. Salida con ${fmt(R.fuel0)} l en ambos casos.</p>
  <h2>Repostajes simulados</h2>
  <p class="small muted">En cada parada, si hay otra más barata al alcance, se compra solo lo justo para llegar a ella (más la reserva); si no, se llena hasta lo que queda de viaje. No se reposta menos de ${MIN_REFUEL_L} l si se llega con margen, ni donde no consta gasolinera.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Dónde</th><th class="n">Litros</th><th class="n">Precio local</th><th class="n">€/l</th><th class="n">Coste</th><th>Dato</th></tr></thead><tbody>
  ${R.refuels.map(x => html`<tr><td>${x.place.name} (${cname(x.country)})</td><td class="n">${fmt(x.liters)}</td><td class="n">${x.local != null ? `${fmt(x.local, 2)} ${x.cur}` : '—'}</td><td class="n">${fmt(x.eurL, 3)}</td><td class="n">${eur(x.eur)}</td><td>${badge(x.flag)}</td></tr>`)}
  </tbody></table></div>
  <h2>Por país</h2>
  <div class="scroll"><table><thead><tr><th>País</th><th class="n">km</th><th class="n">Litros</th><th class="n">Coste</th></tr></thead><tbody>
  ${Object.keys(R.kmC).map(c => html`<tr><td>${cname(c)}</td><td class="n">${fmt(R.kmC[c])}</td><td class="n">${fmt(R.litC[c])}</td><td class="n">${eur(R.byCountry[c]?.combustible || 0)}</td></tr>`)}
  </tbody></table></div>
  <h2>Autonomía por tramo</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Tramo</th><th>Tipo</th><th class="n">km</th><th class="n">Litros</th><th class="n">Depósito al llegar</th></tr></thead><tbody>
  ${R.legs.filter(r => r.l.terrain !== 'ferry').map(r => html`<tr><td>${r.A.name} → ${r.B.name}</td><td>${TERRAINS[r.l.terrain]}</td><td class="n">${fmt(r.km)}</td><td class="n">${fmt(r.liters)}</td><td class="n ${r.fuelEnd < V.reserve ? 'bad' : ''}">${fmt(r.fuelEnd)} l</td></tr>`)}
  </tbody></table></div>`;
}

/** Ajustes numéricos genéricos (data-s = clave en S.settings). Lo usan varias pantallas. */
on('change', 'setting', el => { S.settings[el.dataset.s] = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value; return commit(); });
