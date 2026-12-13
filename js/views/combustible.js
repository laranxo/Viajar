// Combustible: repostajes simulados, ahorro frente a llenar sin mirar precios y autonomía por tramo.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, TERRAINS, scn, cname, journal} from '../model.js';
import {entriesOf, daysOf} from '../journal.js';
import {t} from '../i18n.js';
import {realConsumption} from '../consumo.js';
import {WATER_SRC} from '../supplies.js';
import {compute, MIN_REFUEL_L} from '../calc.js';
import {kpi, badge, link, sourcesTable} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, fdate, sum, toast} from '../util.js';
import {eur, two} from '../money.js';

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
    <div><label for="if">Combustible al salir (l)</label><input type="number" id="if" data-s="initialFuel" data-ch="setting" value="${S.settings.initialFuel}"></div>
    ${hq('combustible.cifras', true)}
  </div>
  <h2>Ahorro por repostar con cabeza ${hq('combustible.ahorro')}</h2>
  <div class="kpis">
    ${kpi(eur(f.saving), `ahorro (${fmt(f.savingPct, 1)} %)`)}
    ${kpi(eur(f.opt), `optimizado · ${f.stopsOpt} repostajes · sobran ${fmt(f.endOpt)} l`)}
    ${kpi(eur(f.base), `llenar al llegar a la reserva · ${f.stopsBase} repostajes · sobran ${fmt(f.endBase)} l`)}
  </div>
  <p class="small muted">Comparación: llenar los ${fmt(R.cap)} l cada vez que el siguiente tramo te dejaría por debajo de la reserva, sin mirar precios. El combustible que sobra al final se valora al último precio (${fmt(f.lastPrice, 3)} €/l) para comparar en igualdad. Salida con ${fmt(R.fuel0)} l en ambos casos.</p>
  <h2>Repostajes simulados ${hq('combustible.repostajes')}</h2>
  <p class="small muted">En cada parada, si hay otra más barata al alcance, se compra solo lo justo para llegar a ella (más la reserva); si no, se llena hasta lo que queda de viaje. No se reposta menos de ${MIN_REFUEL_L} l si se llega con margen, ni donde no consta gasolinera.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Dónde</th><th class="n">Litros</th><th class="n">Precio/l</th><th class="n">Coste</th><th>Dato</th></tr></thead><tbody>
  ${R.refuels.map(x => html`<tr><td>${x.place.name} (${cname(x.country)})</td><td class="n">${fmt(x.liters)}</td><td class="n">${x.local != null ? two(x.local, x.cur, 2, x.country) : eur(x.eurL, 3)}</td><td class="n">${eur(x.eur, 0, x.country)}</td><td>${badge(x.flag)}</td></tr>`)}
  </tbody></table></div>
  ${fuelAlong(R, V)}
  <h2>Por país ${hq('combustible.paises')}</h2>
  <div class="scroll"><table><thead><tr><th>País</th><th class="n">km</th><th class="n">Litros</th><th class="n">Coste</th></tr></thead><tbody>
  ${Object.keys(R.kmC).map(c => html`<tr><td>${cname(c)}</td><td class="n">${fmt(R.kmC[c])}</td><td class="n">${fmt(R.litC[c])}</td><td class="n">${eur(R.byCountry[c]?.combustible || 0, 0, c)}</td></tr>`)}
  </tbody></table></div>
  <h2>Autonomía por tramo ${hq('combustible.autonomia')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Tramo</th><th>Tipo</th><th class="n">km</th><th class="n">Litros</th><th class="n">Al llegar</th></tr></thead><tbody>
  ${R.legs.filter(r => r.l.terrain !== 'ferry').map(r => html`<tr><td>${r.A.name} → ${r.B.name}</td><td>${TERRAINS[r.l.terrain]}</td><td class="n">${fmt(r.km)}</td><td class="n">${fmt(r.liters)}</td><td class="n ${r.fuelEnd < V.reserve ? 'bad' : ''}">${fmt(r.fuelEnd)} l</td></tr>`)}
  </tbody></table></div>
  ${suppliesBlock(R.supplies)}
  ${realBlock(V)}
  ${sourcesTable(R, ['combustible', 'economia'], 'combustible.fuentes')}`;
}

/** Agua y víveres para el tramo más largo sin dónde reponer. */
function suppliesBlock(N) {
  if (!N) return '';
  const st = ok => ok == null ? html`<span class="muted">sin tu dato</span>` : ok ? '✅' : html`<b class="bad">falta</b>`;
  return html`<h2>Agua y víveres ${hq('combustible.agua')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Qué</th><th class="n">Necesitas</th><th class="n">Llevas</th><th>Estado</th></tr></thead><tbody>
  <tr><td>Agua</td><td class="n">${fmt(N.water)} l</td><td class="n">${N.have != null ? fmt(N.have) + ' l' : '—'}</td><td>${st(N.waterOk)}</td></tr>
  <tr><td>Víveres</td><td class="n">${N.days} días</td><td class="n">${N.food != null ? N.food + ' días' : '—'}</td><td>${st(N.foodOk)}</td></tr>
  </tbody></table></div>
  <p class="small muted">Tramo ${N.from} → ${N.to} (${fmt(N.km)} km, el más largo sin gasolinera segura, que suele ser también sin agua ni tiendas). A ${fmt(N.kmDay)} km/día de media del escenario son ${N.days - 1} días + 1 de margen. Agua: ${N.occ} personas × ${fmt(N.pp, 1)} l × ${N.days} días. ${+S.vehicle.waterPP ? 'Litros por persona y día: los tuyos.' : html`Litros por persona y día: mínimo de <a href="${WATER_SRC.url}" target="_blank" rel="noopener">${WATER_SRC.name}</a> (tipo ${WATER_SRC.type}); en calor de desierto bebe más y pon tu cifra.`}</p>`;
}

/**
 * Consumo real medido con los repostajes del diario activo frente al que usa el cálculo. Solo ese diario:
 * dos viajes o dos vehículos tienen cuentakilómetros que no se pueden mezclar (como en Hoy y Diario).
 */
function realBlock(V) {
  const J = journal(), C = realConsumption(entriesOf(J.id), daysOf(J.id)), load = +V.load || 1;
  const model = t => V.cons * (V.factors[t] || 1) * load;
  return html`<h2>Consumo real <span class="small muted">· ${J.name}</span> ${hq('combustible.real')}</h2>
  ${!C.overall ? html`<p class="small muted">Aún no hay datos: apunta cada repostaje con sus litros y si llenaste, y el cuentakilómetros (en el repostaje o, esa noche, en Hoy). Con dos llenos sale tu consumo real; si indicas el terreno, también por terreno.</p>` : html`
  <div class="kpis">${kpi(fmt(C.overall.l100, 1) + ' l/100', `real en ${fmt(C.overall.km)} km`)}${kpi(fmt(V.cons, 1) + ' l/100', 'referencia del vehículo')}</div>
  ${Object.keys(C.byTerrain).length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Terreno</th><th class="n">Real</th><th class="n">Cálculo</th><th class="n">km</th><th></th></tr></thead><tbody>
  ${Object.entries(C.byTerrain).map(([t, x]) => html`<tr><td>${TERRAINS[t]}</td><td class="n">${fmt(x.l100, 1)}</td><td class="n">${fmt(model(t), 1)}</td><td class="n">${fmt(x.km)}</td><td><button class="sm" data-act="consApply" data-t="${t}" data-v="${x.l100}">Usar el real</button></td></tr>`)}
  </tbody></table></div>` : ''}
  <p class="small muted">Método de lleno a lleno: litros repostados entre dos llenos ÷ km recorridos. «Usar el real» ajusta el factor de ese terreno (o el consumo de referencia si es carretera convencional) en el vehículo activo.</p>`}
  ${fillsTable(C)}`;
}

/** Cada tramo de lleno a lleno con sus km, litros y l/100 km, y aviso de los que no se pueden medir. */
function fillsTable(C) {
  return html`${C.skipped ? html`<div class="warn">${t('fuel.fills.skipped', {n: C.skipped})}</div>` : ''}
  ${C.segments.length ? html`<details class="card"><summary>${t('fuel.fills', {n: C.segments.length})}</summary>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.fills.th')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">l/100 km</th></tr></thead><tbody>
  ${[...C.segments].reverse().map(x => html`<tr><td>${fdate(x.from, 'num')} → ${fdate(x.to, 'num')}</td><td class="n">${fmt(x.km)}</td><td class="n">${fmt(x.liters, 1)}</td><td class="n">${fmt(x.l100, 1)}</td></tr>`)}
  </tbody></table></div></details>` : ''}`;
}

/** Gasolineras conocidas en la ruta y tramos largos sin combustible seguro. */
function fuelAlong(R, V) {
  const {along, max} = R.fuelGap, usable = R.cap - V.reserve;
  const sure = along.filter(x => x.sure), long = [];
  for (let i = 1; i < sure.length; i++) {
    const km = sure[i].km - sure[i - 1].km, l = sure[i].liters - sure[i - 1].liters;
    if (km >= 250 && (sure[i].scarce || sure[i - 1].scarce)) long.push({from: sure[i - 1].name, to: sure[i].name, km, l});
  }
  const extra = along.filter(x => !['lugar', 'puerto', 'llegada'].includes(x.kind));
  if (!extra.length && !long.length && !along.some(x => x.scarce)) return '';
  const KIND = {gasolinera: 'gasolinera', 'sin confirmar': 'sin confirmar', bidones: 'venta en bidones', escaso: 'suministro escaso'};
  return html`<h2>Dónde repostar (Sáhara y Mauritania) ${hq('combustible.donde')}</h2>
  ${max ? html`<div class="kpis">${kpi(fmt(max.km) + ' km', `tramo más largo sin gasolinera segura: ${max.from} → ${max.to}`)}${kpi(fmt(max.liters) + ' l', `necesarios; tienes ${fmt(usable)} l útiles`)}</div>` : ''}
  <p class="small muted">No se da por hecho que haya combustible en todas partes: solo cuentan los lugares de la ruta con gasolinera y las estaciones conocidas a menos de 15 km del trazado (40 km si aún no hay trazado real). Las dudosas se listan pero no cuentan.</p>
  ${long.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Tramo largo sin gasolinera segura</th><th class="n">km</th><th class="n">Litros</th></tr></thead><tbody>
    ${long.map(g => html`<tr><td>${g.from} → ${g.to}</td><td class="n">${fmt(g.km)}</td><td class="n ${g.l > usable ? 'bad' : ''}">${fmt(g.l)}</td></tr>`)}</tbody></table></div>` : ''}
  ${extra.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Estación conocida en ruta</th><th class="n">km</th><th>Estado</th><th>Fuente</th></tr></thead><tbody>
    ${extra.map(x => html`<tr><td>${x.name}</td><td class="n">${fmt(x.km)}</td><td>${KIND[x.kind] || x.kind}</td><td class="small wide">${x.src ? html`${x.src.source_type ? x.src.source_type + ' · ' : ''}${link(x.src.url, x.src.source_name)}${x.src.consulted ? ' · ' + x.src.consulted : ''}` : '—'}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Esta ruta no pasa por estaciones registradas fuera de los lugares de la ruta.</p>`}`;
}

on('click', 'consApply', el => {
  const V = S.vehicle, t = el.dataset.t, real = +el.dataset.v, load = +V.load || 1;
  if (t === 'convencional') V.cons = Math.round(real / load * 10) / 10;
  else V.factors[t] = Math.round(real / (V.cons * load) * 100) / 100;
  toast(`Ajustado: ${TERRAINS[t]}`);
  return commit();
});
