// Combustible: repostajes simulados, ahorro frente a llenar sin mirar precios y autonomía por tramo.
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, titled} from '../helpitems.js';
import {convoyOthers} from '../convoy.js';
import {S, scn, journal, jName, routeCountries} from '../model.js';
import {TERRAINS} from '../defaults.js';
import {cname} from '../countries.js';
import {entriesOf, daysOf} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {WATER_SRC, WATER_KM} from '../supplies.js';
import {compute, MIN_REFUEL_L} from '../calc.js';
import {hasEngine} from '../vehicles.js';
import {kpi, badge, link, sourcesTable, NUM_INPUT} from '../components.js';
import {on, commit, render} from '../events.js';
import {pricesOf, loadPrices, cheapestNear, priceSources} from '../pumpprices.js';
import {fmt, fdate, sum, toast, days, inputNum} from '../util.js';
import {eur, two} from '../money.js';

/** La gasolinera más barata cerca de un repostaje, con su precio oficial del día (España, Francia e Italia; D-11). */
function nearLine(x, V) {
  const n = cheapestNear(pricesOf(x.country), x.place, V.fuel);
  return n ? html`<br><span class="small">${t('fuel.near', {km: fmt(n.km), name: n.name, v: eur(n.eur, 3), date: fdate(n.date)})}</span>` : '';
}

/** Nota del precio por gasolinera con sus fuentes oficiales (cada licencia pide citarla), si hay alguno guardado. */
function pricesNote(countries) {
  const src = priceSources(countries);
  return src.length ? html`<div class="small muted note">${t('fuel.prices.note')} ${src.map((s, i) => html`${i ? ' · ' : ''}${link(s.url, s.name)}`)}</div>` : '';
}

/** Lee del móvil los precios por gasolinera de los países donde se reposta y repinta si había alguno. */
export function after() { loadPrices(routeCountries(scn())).then(n => n && render()); }

/** Pinta Combustible: repostajes simulados, ahorro, autonomía por tramo, agua y consumo real. */
export function view() {
  const R = compute(scn()), V = S.vehicle, f = R.fuelCompare;
  // en bici no hay combustible: solo el agua y los víveres del tramo más largo sin dónde reponer
  if (!hasEngine(V)) return html`<h1>${t('nav.tab.combustible')}</h1><p class="muted">${t('fuel.bike')}</p>${suppliesBlock(R.supplies)}`;
  return html`<h1>${t('nav.tab.combustible')}</h1>
  ${titled('combustible.cifras')}
  <div class="kpis">
    ${kpi(fmt(R.litersTotal) + ' l', t('fuel.k.used'))}
    ${kpi(fmt(sum(R.refuels.map(x => x.liters))) + ' l', t('fuel.k.bought'))}
    ${kpi(eur(R.cost.combustible), t('fuel.k.cost'))}
    ${kpi(fmt(R.cap) + ' l', t('fuel.k.cap', {tanks: V.tanks.join(' + '), r: V.reserve}))}
    ${kpi(`${fmt(R.fuel0)} → ${fmt(R.fuelEnd)} l`, t('fuel.k.startEnd'))}
  </div>
  <div class="card row">
    <div><label for="if">${t('fuel.initial')}</label><input ${NUM_INPUT} id="if" data-s="initialFuel" data-ch="setting" value="${inputNum(S.settings.initialFuel)}"></div>
  </div>
  <h2>${t('fuel.saving')} ${hq('combustible.ahorro')}</h2>
  <div class="kpis">
    ${kpi(eur(f.saving), t('fuel.k.saving', {pct: fmt(f.savingPct, 1)}))}
    ${kpi(eur(f.opt), t('fuel.k.opt', {n: f.stopsOpt, l: fmt(f.endOpt)}))}
    ${kpi(eur(f.base), t('fuel.k.base', {n: f.stopsBase, l: fmt(f.endBase)}))}
  </div>
  <div class="small muted note">${tmd('fuel.saving.note', {cap: fmt(R.cap), price: fmt(f.lastPrice, 3), l: fmt(R.fuel0)})}</div>
  <h2>${t('fuel.sim')} ${hq('combustible.repostajes')}</h2>
  <div class="small muted note">${tmd('fuel.sim.note', {min: MIN_REFUEL_L})}</div>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.where')}</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.price')}</th><th class="n">${t('fuel.th.cost')}</th><th>${t('fuel.th.datum')}</th></tr></thead><tbody>
  ${R.refuels.map(x => html`<tr><td>${x.place.name} (${cname(x.country)})${nearLine(x, V)}</td><td class="n">${fmt(x.liters)}</td><td class="n">${x.local != null ? two(x.local, x.cur, 2, x.country) : eur(x.eurL, 3)}</td><td class="n">${eur(x.eur, 0, x.country)}</td><td>${badge(x.flag)}</td></tr>`)}
  </tbody></table></div>
  ${pricesNote(R.refuels.map(x => x.country))}
  ${fuelAlong(R, V)}
  ${convoyBlock(R)}
  <h2>${t('j.byCountry')} ${hq('combustible.paises')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.country')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.cost')}</th></tr></thead><tbody>
  ${Object.keys(R.kmC).map(c => html`<tr><td>${cname(c)}</td><td class="n">${fmt(R.kmC[c])}</td><td class="n">${fmt(R.litC[c])}</td><td class="n">${eur(R.byCountry[c]?.combustible || 0, 0, c)}</td></tr>`)}
  </tbody></table></div>
  <h2>${t('fuel.range')} ${hq('combustible.autonomia')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.leg')}</th><th>${t('veh.type')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.arrive')}</th></tr></thead><tbody>
  ${R.legs.filter(r => r.l.terrain !== 'ferry').map(r => html`<tr><td>${r.A.name} → ${r.B.name}</td><td>${TERRAINS[r.l.terrain]}</td><td class="n">${fmt(r.km)}</td><td class="n">${fmt(r.liters)}</td><td class="n ${r.fuelEnd < V.reserve ? 'bad' : ''}">${fmt(r.fuelEnd)} l</td></tr>`)}
  </tbody></table></div>
  ${suppliesBlock(R.supplies)}
  ${realBlock(V)}
  ${sourcesTable(R, ['combustible', 'economia'], 'combustible.fuentes')}`;
}

/** Agua y víveres para el tramo más largo sin dónde reponer. */
function suppliesBlock(N) {
  if (!N) return missing('combustible.agua', t('need.route'));
  const st = ok => ok == null ? html`<span class="muted">${t('fuel.sup.noData')}</span>` : ok ? '✅' : html`<b class="bad">${t('fuel.sup.short')}</b>`;
  return html`<h2>${t('fuel.sup')} ${hq('combustible.agua')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('j.cfg.what')}</th><th class="n">${t('fuel.sup.need')}</th><th class="n">${t('fuel.sup.have')}</th><th>${t('fuel.sup.state')}</th></tr></thead><tbody>
  <tr><td>${t('fuel.sup.water')}</td><td class="n">${fmt(N.water)} l</td><td class="n">${N.have != null ? fmt(N.have) + ' l' : '—'}</td><td>${st(N.waterOk)}</td></tr>
  <tr><td>${t('fuel.sup.food')}</td><td class="n">${days(N.days)}</td><td class="n">${N.food != null ? days(N.food) : '—'}</td><td>${st(N.foodOk)}</td></tr>
  </tbody></table></div>
  <p class="small muted">${t('fuel.sup.note', {from: N.from, to: N.to, km: fmt(N.km), kmDay: fmt(N.kmDay), d: N.days - 1})}
  ${t('fuel.sup.waterNote', {from: N.w.from, to: N.w.to, km: fmt(N.w.km), d: N.w.days - 1, occ: N.occ, pp: fmt(N.pp, 1), days: N.w.days})}
  ${N.w.sites ? t('fuel.sup.waterPts', {n: fmt(N.w.sites), km: WATER_KM}) : t('fuel.sup.waterNone')} ${+S.vehicle.waterPP ? t('fuel.sup.ppOwn') : th('fuel.sup.ppSrc', {src: html`<a href="${WATER_SRC.url}" target="_blank" rel="noopener">${WATER_SRC.name}</a>`, type: WATER_SRC.type})}</p>`;
}

/**
 * Consumo real medido con los repostajes del diario activo frente al que usa el cálculo. Solo ese diario:
 * dos viajes o dos vehículos tienen cuentakilómetros que no se pueden mezclar (como en Hoy y Diario).
 */
function realBlock(V) {
  const J = journal(), C = realConsumption(entriesOf(J.id), daysOf(J.id)), load = +V.load || 1;
  const model = ter => V.cons * (V.factors[ter] || 1) * load;
  return html`<h2>${t('fuel.real')} <span class="small muted">· ${jName(J)}</span> ${hq('combustible.real')}</h2>
  ${!C.overall ? html`<p class="small muted">${t('fuel.real.none')}</p>` : html`
  <div class="kpis">${kpi(fmt(C.overall.l100, 1) + ' l/100', t('fuel.real.km', {km: fmt(C.overall.km)}))}${kpi(fmt(V.cons, 1) + ' l/100', t('fuel.real.ref'))}</div>
  ${Object.keys(C.byTerrain).length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.terrain')}</th><th class="n">${t('exp.th.real')}</th><th class="n">${t('fuel.th.model')}</th><th class="n">km</th><th></th></tr></thead><tbody>
  ${Object.entries(C.byTerrain).map(([ter, x]) => html`<tr><td>${TERRAINS[ter]}</td><td class="n">${fmt(x.l100, 1)}</td><td class="n">${fmt(model(ter), 1)}</td><td class="n">${fmt(x.km)}</td><td><button class="sm" data-act="consApply" data-t="${ter}" data-v="${x.l100}">${t('fuel.real.use')}</button></td></tr>`)}
  </tbody></table></div>` : ''}
  <p class="small muted">${t('fuel.real.note', {btn: t('fuel.real.use')})}</p>`}
  ${fillsTable(C)}`;
}

/** Cada tramo de lleno a lleno con sus km, litros y l/100 km, y aviso de los que no se pueden medir. */
function fillsTable(C) {
  return html`${C.skipped ? html`<div class="warn">${t('fuel.fills.skipped', {n: C.skipped})}</div>` : ''}
  ${C.segments.length ? html`<details class="card"><summary>${t('fuel.fills', {n: C.segments.length})}</summary>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.fills.th')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">l/100 km</th></tr></thead><tbody>
  ${[...C.segments].reverse().map(x => html`<tr><td>${fdate(x.from)} → ${fdate(x.to)}</td><td class="n">${fmt(x.km)}</td><td class="n">${fmt(x.liters, 1)}</td><td class="n">${fmt(x.l100, 1)}</td></tr>`)}
  </tbody></table></div></details>` : ''}`;
}

/** En convoy: litros de cada vehículo en el tramo más largo sin gasolinera segura frente a su capacidad útil. */
function convoyBlock(R) {
  if (!R.convoy.length) return missing('combustible.convoy', convoyOthers().length ? t('need.route') : t('need.convoy'));
  const g = R.fuelGap.max;
  return html`<h2>${t('convoy.fuel')} ${hq('combustible.convoy')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('nav.tab.vehiculo')}</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('convoy.usable')}</th><th>${t('fuel.sup.state')}</th></tr></thead><tbody>
  ${R.convoy.map(x => html`<tr><td>${x.v.name || t('u.unnamed')}</td><td class="n">${fmt(x.liters)}</td><td class="n">${fmt(x.usable)}</td><td>${!x.ok ? html`<b class="bad">${t('fuel.sup.short')}</b>` : x.tight ? t('convoy.tight') : '✅'}</td></tr>`)}
  </tbody></table></div>
  <p class="small muted">${t('convoy.fuel.note', {from: g.from, to: g.to, km: fmt(g.km)})}</p>`;
}

/** Estado de una estación conocida (identificador de la base) → su texto (fuel.st.*). */
const STATION_KEY = {gasolinera: 'ok', 'sin confirmar': 'unconfirmed', bidones: 'jerrycans', escaso: 'scarce'}; // i18n: no (identificadores de la base)

/** Gasolineras conocidas en la ruta y tramos largos sin combustible seguro. */
function fuelAlong(R, V) {
  const {along, max} = R.fuelGap, usable = R.cap - V.reserve;
  const sure = along.filter(x => x.sure), long = [];
  for (let i = 1; i < sure.length; i++) {
    const km = sure[i].km - sure[i - 1].km, l = sure[i].liters - sure[i - 1].liters;
    if (km >= 250 && (sure[i].scarce || sure[i - 1].scarce)) long.push({from: sure[i - 1].name, to: sure[i].name, km, l});
  }
  const extra = along.filter(x => !['lugar', 'puerto', 'llegada'].includes(x.kind));
  if (!extra.length && !long.length && !along.some(x => x.scarce)) return missing('combustible.donde', R.legs.length ? t('need.scarce') : t('need.route'));
  return html`<h2>${t('fuel.where')} ${hq('combustible.donde')}</h2>
  ${max ? html`<div class="kpis">${kpi(fmt(max.km) + ' km', t('fuel.where.max', {from: max.from, to: max.to}))}${kpi(fmt(max.liters) + ' l', t('fuel.where.need', {l: fmt(usable)}))}</div>` : ''}
  <div class="small muted note">${tmd('fuel.where.note')}</div>
  ${long.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.long')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th></tr></thead><tbody>
    ${long.map(g => html`<tr><td>${g.from} → ${g.to}</td><td class="n">${fmt(g.km)}</td><td class="n ${g.l > usable ? 'bad' : ''}">${fmt(g.l)}</td></tr>`)}</tbody></table></div>` : ''}
  ${extra.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.station')}</th><th class="n">km</th><th>${t('fuel.sup.state')}</th><th>${t('fuel.th.src')}</th></tr></thead><tbody>
    ${extra.map(x => html`<tr><td>${x.name}</td><td class="n">${fmt(x.km)}</td><td>${STATION_KEY[x.kind] ? t(`fuel.st.${STATION_KEY[x.kind]}`) : x.kind}</td><td class="small wide">${x.src ? html`${x.src.source_type ? x.src.source_type + ' · ' : ''}${link(x.src.url, x.src.source_name)}${x.src.consulted ? ' · ' + fdate(x.src.consulted) : ''}` : '—'}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">${t('fuel.where.none')}</p>`}`;
}

on('click', 'consApply', el => {
  const V = S.vehicle, ter = el.dataset.t, real = +el.dataset.v, load = +V.load || 1;
  const old = ter === 'convencional' ? V.cons * load : V.cons * load * (V.factors[ter] || 1);
  if (old > 0 && Math.abs(real / old - 1) > 0.3 && !confirm(t('fuel.real.ask', {v: fmt(real, 1), old: fmt(old, 1)}))) return; // B-18
  if (ter === 'convencional') V.cons = Math.round(real / load * 10) / 10;
  else V.factors[ter] = Math.round(real / (V.cons * load) * 100) / 100;
  toast(t('fuel.real.set', {ter: TERRAINS[ter]}));
  return commit();
});
