// Combustible: repostajes simulados, ahorro frente a llenar sin mirar precios y autonomía por tramo.
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans, group} from '../helpitems.js';
import {convoyOthers} from '../convoy.js';
import {S, scn, journal, jName, routeCountries} from '../model.js';
import {TERRAINS, defaultSettings} from '../defaults.js';
import {cname, countriesAns} from '../countries.js';
import {entriesOf, daysOf} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {WATER_SRC, WATER_KM} from '../supplies.js';
import {compute, skipKey, skipPlace, fuelOption} from '../calc.js';
import {FUEL_MODES, FUEL_NEAR, MIN_STOP_EUR, skippedCountries} from '../fuelplan.js';
import {hasEngine} from '../vehicles.js';
import {kpi, badge, link, sourcesTable, field, segField, NUM_INPUT} from '../components.js';
import {on, commit, render} from '../events.js';
import {pricesOf, updatePrices, cheapestNear, priceSources, priceKind, PRICE_KINDS, PRICE_COUNTRIES, ES_BYTES} from '../pumpprices.js';
import {fmt, fdate, sum, toast, days, inputNum, list, geoUrl, $} from '../util.js';
import {TRACK_COLORS} from '../gpx.js';
import {routeMap} from '../mapsvg.js';
import {cachedRoute} from '../geo.js';
import {eur, two, pumpPrice} from '../money.js';

/** Opciones de este bloque y sus valores de serie, para volver a ellos. */
const FUEL_KEYS = ['fuelMode', 'fuelNear', 'fuelMinStop', 'fuelMin', 'fuelMargin', 'fuelSkip'], DEF = defaultSettings();
/** Clase de los botones de países y paradas que se evitan. */
const CHIPS = 'chips sm'; // i18n: no
/** Cuántas paradas se nombran en una lista; el resto, en un «y N más». */
const PASSED = 4;
/** Los primeros nombres de una lista y, si hay más, cuántos. */
const some = names => names.length > PASSED ? [...names.slice(0, PASSED), t('fuel.stop.more', {n: names.length - PASSED})] : names;
/** Lo que se ahorra (o se paga de más) en una celda; nada si son céntimos. */
const saved = v => Math.abs(v) < 0.5 ? '—' : eur(v);

/** La gasolinera del plan (o la más barata cerca) de un repostaje, con su precio oficial del día; al tocarla, la app de mapas. */
function nearLine(x, V) {
  const n = x.station || cheapestNear(pricesOf(x.country), x.place, V.fuel);
  return n ? html`<br><a class="small" href="${geoUrl(n)}">${t(x.place.road ? 'fuel.near.road' : 'fuel.near', {km: fmt(n.km), name: n.name, v: pumpPrice(n), date: fdate(n.date)})}</a>
    ${priceKind(x.country) === 'unofficial' ? html` <span class="small muted">${t('fuel.src.tag')}</span>` : ''}` : '';
}

/** Un repostaje de la ruta: dónde, hasta dónde da, qué paradas te saltas y qué ahorras. */
function stopRow(x, s, n, V) {
  const names = some(s.passed.map(p => p.name));
  return html`<tr><td><b>${n}. ${x.place.name}</b> (${cname(x.country)})${nearLine(x, V)}
    <br><span class="small muted">${t('fuel.stop.range', {km: fmt(s.km), to: s.to.name})}${names.length ? html` ${t('fuel.stop.passed', {list: list(names)})}` : ''}</span>
    ${x.forced ? html`<br><span class="small bad">${t('fuel.stop.forced')}</span>` : html`<br><button class="sm" data-act="fuelSkip" data-k="${skipKey(x.place)}">${t('fuel.stop.skip')}</button>`}</td>
    <td class="n">${fmt(x.liters)}</td><td class="n">${x.local != null ? two(x.local, x.cur, 2, x.country) : eur(x.eurL, 3)}</td>
    <td class="n">${eur(x.eur, 0, x.country)}</td><td class="n">${saved(s.saving)}</td><td>${badge(x.flag)}</td></tr>`;
}

/** Países que cruzas sin repostar, con el combustible de dónde y lo que ahorras: una línea por país. */
function skippedList(R) {
  const all = skippedCountries(R.fuelSaved.countries), xs = all.filter(x => Object.keys(x.from).length), own = all.filter(x => !xs.includes(x));
  if (!all.length) return html`<p class="small muted">${t('fuel.pass.none')}</p>`;
  return html`<p><b>${t('fuel.pass.title')}</b></p><ul>${xs.map(x => {
    const v = {c: html`<b>${cname(x.c)}</b>`, l: fmt(sum(Object.values(x.from))), from: list(Object.keys(x.from).map(c => cname(c))), v: html`<b>${eur(Math.abs(x.saving))}</b>`};
    return html`<li>${th(Math.abs(x.saving) < 0.5 ? 'fuel.pass.same' : x.saving > 0 ? 'fuel.pass.save' : 'fuel.pass.cost', v)}</li>`;
  })}${own.length ? html`<li>${t('fuel.pass.own', {list: list(own.map(x => cname(x.c)))})}</li>` : ''}</ul>`;
}

/** Lo que dice el botón «Descargar precios» mientras baja (vacío: no está bajando); vale aunque se cambie de pantalla. */
let getting = '';
/** Desde cuántos días unos precios guardados se consideran viejos y se ofrece bajarlos otra vez. */
const OLD_DAYS = 7;
/**
 * Con qué precios está hecho el plan, siempre a la vista (también en Presupuesto): las gasolineras más baratas cerca de la
 * ruta, en qué países y de qué día; dónde faltan y se usa la media, dónde solo se busca cerca de las paradas, y qué datos
 * son oficiales, cuáles no y qué países no están.
 */
export function pricesNotice(R) {
  const km = S.settings.fuelNear, can = R.crossed.filter(c => PRICE_COUNTRIES.includes(c)), name = cs => list(cs.map(c => cname(c)));
  if (!km || !R.legs.length || !hasEngine(S.vehicle)) return '';
  const has = can.filter(c => pricesOf(c)), miss = can.filter(c => !pricesOf(c)), date = has.map(c => pricesOf(c).date).sort()[0];
  const old = date && Date.now() - Date.parse(date) > OLD_DAYS * 864e5;
  const blind = has.length ? R.legs.filter(r => r.liters > 0 && !cachedRoute(r.l)?.geom && [r.A.country, r.B.country].some(c => has.includes(c))).length : 0;
  return html`<div class="card small" id="fuelPriceNote">⛽ ${can.length ? '' : t('fuel.near.noCountry', {list: name(PRICE_COUNTRIES)})}
    ${has.length ? t('fuel.near.on', {km, list: name(has), date: fdate(date)}) : ''}
    ${miss.length ? t('fuel.near.missing', {list: name(miss)}) : ''} ${blind ? t('fuel.near.blind', {n: blind}) : ''}
    ${getting || miss.length || old ? html`<button class="sm" data-act="fuelPrices" ${getting ? 'disabled' : ''}>${getting
      || `↻ ${t('fuel.near.get')}${can.includes('ES') ? ` (${fmt(ES_BYTES / 1e6)} MB)` : ''}`}</button>` : ''}
    <ul>${PRICE_KINDS.map(k => [k, R.crossed.filter(c => priceKind(c) === k)]).filter(([, cs]) => cs.length)
    .map(([k, cs]) => html`<li>${th(`fuel.src.${k}`, {list: html`<b>${name(cs)}</b>`})}</li>`)}</ul></div>`;
}

/** Diferencia de dinero en palabras: la clave more si es a favor, «pagas X más» si es en contra y same si es la misma. */
const diff = (v, more, same) => Math.abs(v) < 0.5 ? t(same) : v > 0 ? t(more, {v: eur(v)}) : t('fuel.mode.cost', {v: eur(-v)});

/** Planes marcados para el mapa en esta visita (null: el tuyo y otro) y lo último pintado, para after(). */
let marked = null, drawn = null;

/**
 * Los planes que se pueden comparar, cada uno con un solo ajuste (k, v) distinto de los tuyos: las estrategias, los
 * precios (si hay alguno por gasolinera guardado) y repostar en todas partes (si evitas algo). own: es el tuyo.
 */
function fuelPlans(R) {
  const st = S.settings, priced = st.fuelNear || R.crossed.some(c => pricesOf(c));
  return [...FUEL_MODES.map(v => ({k: 'fuelMode', v, name: t(`fuel.mode.${v}`)})),
    ...FUEL_NEAR.filter(v => priced && v !== st.fuelNear).map(v => ({k: 'fuelNear', v, name: priceName(v)})),
    ...st.fuelSkip.length ? [{k: 'fuelSkip', v: [], name: t('fuel.cmp.all')}] : []]
    .map((x, i) => ({...x, id: x.k + x.v, color: TRACK_COLORS[i % TRACK_COLORS.length], own: st[x.k] === x.v, ...fuelOption(R, {[x.k]: x.v})}));
}
const priceName = km => km ? t('fuel.price.near', {km}) : t('fuel.price.avg');

/** «Comparar planes»: cada plan con su diferencia frente al tuyo; los marcados, además, en el mapa con su color. */
function compareBlock(R, plans) {
  const own = plans.find(x => x.own), other = plans.find(x => !x.own), on = marked || new Set([own.id, other.id]);
  drawn = {R, plans};
  return html`<p class="small muted">${t('fuel.cmp.note')}</p>
  <div class="cdn-map"><svg id="map" role="img" aria-label="${t('fuel.cmp')}"></svg></div>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.cmp.plan')}</th><th class="n">${t('fuel.cmp.diff')}</th><th class="n">${t('fuel.th.cost')}</th><th class="n">${t('fuel.cmp.stops')}</th><th class="n">${t('fuel.cmp.left')}</th></tr></thead><tbody>
  ${plans.map(x => html`<tr><td><label class="btn sm"><input type="checkbox" data-ch="fuelCmp" data-id="${x.id}" ${on.has(x.id) ? 'checked' : ''}> <span class="sw" style="--sw:${x.color}"></span><b>${x.name}</b></label>
    ${x.own ? '' : html` <button class="sm" data-act="fuelSet" data-k="${x.k}" data-v="${x.v}">${t('fuel.cmp.use')}</button>`}
    ${x.refuels.length ? html`<br><span class="small muted">${t('fuel.cmp.where', {list: list(some([...new Set(x.refuels.map(r => r.place.name))]))})}</span>` : ''}</td>
    <td class="n">${x.own ? t('fuel.cmp.own') : diff(x.saving - own.saving, 'fuel.cmp.more', 'fuel.cmp.same')}</td><td class="n">${eur(x.opt)}</td>
    <td class="n">${fmt(x.stopsOpt)}</td><td class="n">${fmt(x.endOpt)}</td></tr>`)}
  </tbody></table></div>`;
}

/** Cómo quieres repostar: con cuánto sales, estrategia (con lo que ahorra cada una), precios, dónde no y ajustes finos. */
function optionsBlock(R, plans) {
  const st = S.settings, off = st.fuelSkip.map(k => ({k, p: skipPlace(k)})).filter(x => x.p);
  const stops = Object.entries(R.fuelSaved.countries).filter(([c, x]) => x.station || x.bought || st.fuelSkip.includes(c)).map(([c]) => c);
  const chip = (k, name) => html`<button class="chip" data-act="fuelSkip" data-k="${k}" aria-pressed="${st.fuelSkip.includes(k)}">${st.fuelSkip.includes(k) ? '✕ ' : ''}${name}</button>`;
  const num = (k, label, attrs = '') => field(k, label, st[k], 'number', [], `data-s="${k}" data-ch="setting" ${attrs}`); // i18n: no
  return html`<h2>${t('fuel.opt')} ${hq('combustible.opciones')}${ans(t(`fuel.mode.${st.fuelMode}`))}</h2>
  <div class="card">
    <div class="row"><div><label for="if">${t('fuel.initial')}</label>
      <input ${NUM_INPUT} id="if" data-s="initialFuel" data-ch="setting" value="${inputNum(st.initialFuel)}"></div>
    ${st.fuelMode === 'pocas' ? num('fuelMinStop', t('fuel.opt.minStop')) : ''}</div>
    ${segField(t('fuel.mode'), plans.filter(x => x.k === 'fuelMode').map(x => html`<button data-act="fuelSet" data-k="${x.k}" data-v="${x.v}" aria-pressed="${x.own}">
      ${x.name}<br><small>${diff(x.saving, 'fuel.mode.save', 'fuel.mode.zero')}<br>${t('fuel.mode.stops', {n: x.stopsOpt})}</small></button>`))}
    <p class="small muted">${t(`fuel.mode.${st.fuelMode}.what`, {v: MIN_STOP_EUR})}</p>
    ${segField(t('fuel.price'), FUEL_NEAR.map(km => html`<button data-act="fuelSet" data-k="fuelNear" data-v="${km}" aria-pressed="${st.fuelNear === km}">
      ${priceName(km)}</button>`))}
    ${stops.length ? segField(t('fuel.skip'), [...stops.map(c => chip(c, cname(c))), ...off.map(({k, p}) => chip(k, p.name))], CHIPS) : ''}
    <details id="fuelMore"><summary>${t('fuel.opt.more')}</summary>
    <div class="row">${num('fuelMargin', t('fuel.opt.margin'))}${num('fuelMin', t('fuel.opt.min'), `placeholder="${R.fuelCtx.min}"`)}</div>
    <p class="small muted">${t('fuel.opt.more.note')}</p></details>
    ${R.fuelTight.length ? html`<div class="warn">${t('fuel.opt.tight', {list: list([...new Set(R.fuelTight.map(i => R.fuelCtx.legs[i].B.name))].slice(0, PASSED))})}</div>` : ''}
    ${FUEL_KEYS.some(k => String(st[k]) !== String(DEF[k])) ? html`<div class="row"><button class="sm" data-act="fuelReset">${t('fuel.opt.reset')}</button></div>` : ''}
  </div>`;
}

/** Nota del precio por gasolinera con sus fuentes oficiales (cada licencia pide citarla), si hay alguno guardado. */
function pricesNote(countries) {
  const src = priceSources(countries);
  return src.length ? html`<div class="small muted note">
    ${t('fuel.prices.note', {list: list(PRICE_COUNTRIES.map(c => cname(c)))})} ${src.map((s, i) => html`${i ? ' · ' : ''}${link(s.url, s.name)}`)}</div>` : '';
}

/** Dibuja el mapa de la comparación con los planes marcados; devuelve cuáles son. */
export function after() {
  const ids = [...document.querySelectorAll('[data-ch=fuelCmp]:checked')].map(x => x.dataset.id); // i18n: no
  if ($('#map')) routeMap($('#map'), drawn.R, drawn.plans.filter(x => ids.includes(x.id)).map(x => ({color: x.color, places: x.refuels.map(r => r.place)})));
  return ids;
}
/** Al salir se olvida lo marcado para comparar. */
export function leave() { marked = drawn = null; }

/** «Tu plan»: cuánto cuesta y dónde paras, a la vista; cómo quieres repostar, con su título. */
const planBlock = (R, plans) => html`
  <div class="kpis">
    ${kpi(eur(R.cost.combustible), t('fuel.k.cost'))}
    ${kpi(fmt(sum(R.refuels.map(x => x.liters))) + ' l', t('fuel.k.bought'))}
    ${kpi(fmt(R.refuels.length), t('fuel.cmp.stops'))}
  </div>
  <h2>${t('fuel.sim')} ${hq('combustible.repostajes')}${ans(t('fuel.mode.stops', {n: R.refuels.length}))}</h2>
  <div class="small muted note">${tmd('fuel.sim.note', {min: fmt(R.fuelCtx.min)})}</div>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.where')}</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.price')}</th><th class="n">${t('fuel.th.cost')}</th><th class="n">${t('fuel.th.saving')}</th><th>${t('fuel.th.datum')}</th></tr></thead><tbody>
  ${R.refuels.map((x, i) => stopRow(x, R.fuelSaved.stops[i], i + 1, S.vehicle))}
  </tbody></table></div>
  ${pricesNote(R.refuels.map(x => x.country))}
  ${optionsBlock(R, plans)}`;

/** Ahorro frente a llenar sin mirar precios, y los países que cruzas sin repostar. */
function savingBlock(R) {
  const f = R.fuelCompare;
  return html`<h2>${t('fuel.saving')} ${hq('combustible.ahorro')}${ans(eur(f.saving))}</h2>
  <div class="kpis">
    ${kpi(eur(f.saving), t('fuel.k.saving', {pct: fmt(f.savingPct, 1)}))}
    ${kpi(eur(f.opt), t('fuel.k.opt', {n: f.stopsOpt, l: fmt(f.endOpt)}))}
    ${kpi(eur(f.base), t('fuel.k.base', {n: f.stopsBase, l: fmt(f.endBase)}))}
  </div>
  ${f.saving < -0.5 ? html`<div class="warn">${t('fuel.worse', {v: eur(-f.saving)})}</div>` : ''}
  ${skippedList(R)}
  <div class="small muted note">${tmd('fuel.saving.note', {cap: fmt(R.cap), l: fmt(R.fuel0)})}</div>`;
}

/** Litros gastados, capacidad y con cuánto llegas en cada tramo; low: con lo mínimo que llegas. */
function rangeBlock(R, low) {
  const V = S.vehicle;
  return html`<h2>${t('fuel.range')} ${hq('combustible.autonomia')}${ans(low)}</h2>
  <div class="kpis">
    ${kpi(fmt(R.litersTotal) + ' l', t('fuel.k.used'))}
    ${kpi(fmt(R.cap) + ' l', t('fuel.k.cap', {tanks: V.tanks.join(' + '), r: V.reserve}))}
    ${kpi(`${fmt(R.fuel0)} → ${fmt(R.fuelEnd)} l`, t('fuel.k.startEnd'))}
  </div>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('fuel.th.leg')}</th><th>${t('veh.type')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.arrive')}</th></tr></thead><tbody>
  ${R.legs.filter(r => r.l.terrain !== 'ferry').map(r => html`<tr><td>${r.A.name} → ${r.B.name}</td><td>${TERRAINS[r.l.terrain]}</td><td class="n">${fmt(r.km)}</td><td class="n">${fmt(r.liters)}</td><td class="n ${r.fuelEnd < V.reserve ? 'bad' : ''}">${fmt(r.fuelEnd)} l</td></tr>`)}
  </tbody></table></div>`;
}

/** Km, litros, coste y ahorro por país. */
const countriesBlock = R => html`<h2>${t('j.byCountry')} ${hq('combustible.paises')}${ans(countriesAns(Object.keys(R.kmC)))}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.country')}</th><th class="n">km</th><th class="n">${t('j.x.liters')}</th><th class="n">${t('fuel.th.bought')}</th><th class="n">${t('fuel.th.cost')}</th><th class="n">${t('fuel.th.saving')}</th></tr></thead><tbody>
  ${Object.keys(R.kmC).map(c => html`<tr><td>${cname(c)}</td><td class="n">${fmt(R.kmC[c])}</td><td class="n">${fmt(R.litC[c])}</td><td class="n">${fmt(R.fuelSaved.countries[c]?.bought || 0)}</td>
    <td class="n">${eur(R.byCountry[c]?.combustible || 0, 0, c)}</td><td class="n">${saved(R.fuelSaved.countries[c]?.saving || 0)}</td></tr>`)}
  </tbody></table></div>`;

/** Pinta Combustible en tres bloques (Manu 2027-01-01): tu plan, comparar planes y más detalle (autonomía, agua, convoy, países y consumo real). */
export function view() {
  const R = compute(scn()), V = S.vehicle;
  // en bici no hay combustible: solo el agua y los víveres del tramo más largo sin dónde reponer
  if (!hasEngine(V)) return html`<h1>${t('nav.tab.combustible')}</h1><p class="muted">${t('fuel.bike')}</p>${suppliesBlock(R.supplies)}`;
  const plans = fuelPlans(R), ends = R.legs.filter(r => r.l.terrain !== 'ferry').map(r => r.fuelEnd);
  const low = ends.length ? t('fold.a.min', {v: `${fmt(Math.min(...ends))} l`}) : '';
  return html`<h1>${t('nav.tab.combustible')}</h1>
  ${pricesNotice(R)}
  ${group('combustible.plan', eur(R.cost.combustible), planBlock(R, plans))}
  ${R.legs.length ? group('combustible.comparar', t('fold.a.options', {n: plans.length}), html`${compareBlock(R, plans)}${savingBlock(R)}`) : missing('combustible.comparar', t('need.route'))}
  ${group('combustible.detalle', low, html`${rangeBlock(R, low)}${fuelAlong(R, V)}${suppliesBlock(R.supplies)}${convoyBlock(R)}${countriesBlock(R)}${realBlock(V)}`)}
  ${sourcesTable(R, ['combustible', 'economia'], 'combustible.fuentes')}`;
}

/** Agua y víveres para el tramo más largo sin dónde reponer. */
function suppliesBlock(N) {
  if (!N) return missing('combustible.agua', t('need.route'));
  const st = ok => ok == null ? html`<span class="muted">${t('fuel.sup.noData')}</span>` : ok ? '✅' : html`<b class="bad">${t('fuel.sup.short')}</b>`;
  return html`<h2>${t('fuel.sup')} ${hq('combustible.agua')}${ans(`${fmt(N.water)} l · ${days(N.days)}`)}</h2>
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
  return html`<h2>${t('fuel.real')} <span class="small muted">· ${jName(J)}</span> ${hq('combustible.real')}${ans(C.overall && `${fmt(C.overall.l100, 1)} l/100`)}</h2>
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
  return html`<h2>${t('convoy.fuel')} ${hq('combustible.convoy')}${ans(R.convoy.every(x => x.ok) ? '✅' : t('fuel.sup.short'))}</h2>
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
  const extra = along.filter(x => !x.road && !['lugar', 'puerto', 'llegada'].includes(x.kind));
  if (!extra.length && !long.length && !along.some(x => x.scarce)) return missing('combustible.donde', R.legs.length ? t('need.scarce') : t('need.route'));
  return html`<h2>${t('fuel.where')} ${hq('combustible.donde')}${ans(max && `${fmt(max.km)} km`)}</h2>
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

/** Pone un ajuste de repostaje: botones de «Cómo quieres repostar» y «Usar» de la comparación (fuelSkip, siempre vacío). */
on('click', 'fuelSet', el => {
  const {k, v} = el.dataset;
  S.settings[k] = Array.isArray(DEF[k]) ? [] : typeof DEF[k] === 'number' ? +v : v; // i18n: no
  return commit();
});
/** Casillas de «Comparar planes»: qué planes salen en el mapa. */
on('change', 'fuelCmp', () => { marked = new Set(after()); });
/** País o parada donde no quieres repostar: se quita o se vuelve a poner. */
on('click', 'fuelSkip', el => {
  const k = el.dataset.k, was = S.settings.fuelSkip;
  S.settings.fuelSkip = was.includes(k) ? was.filter(x => x !== k) : [...was, k];
  if (!was.includes(k) && skipPlace(k)) toast(t('fuel.skip.done'));
  return commit();
});
on('click', 'fuelReset', () => { FUEL_KEYS.forEach(k => { S.settings[k] = DEF[k]; }); return commit(); });
on('click', 'fuelPrices', async () => {
  if (!navigator.onLine) return toast(t('upd.offline'));
  if (getting) return;
  const say = msg => { getting = `⏳ ${msg}`; document.querySelectorAll('[data-act=fuelPrices]').forEach(b => { b.textContent = getting; b.disabled = true; }); };
  const all = fmt(ES_BYTES / 1e6);
  say(t('fuel.near.getting'));
  let got;
  try {
    got = await updatePrices(routeCountries(scn()), true, b => say(t('fuel.near.gettingMb', {n: fmt(Math.min(b, ES_BYTES) / 1e6), all})));
  } finally { getting = ''; }
  const names = cs => list(cs.map(c => cname(c))), {came, failed} = got;
  toast([came.length && t('fuel.near.done', {list: names(came)}), failed.length && t('fuel.near.fail', {list: names(failed)})].filter(Boolean).join(' ')
    || t('fuel.near.fresh'));
  render();
});
