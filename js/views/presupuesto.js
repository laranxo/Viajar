// Presupuesto: lo probable, si va bien y si va mal, una línea por partida, «Ajustar» (noches y márgenes) y desglose por país.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans, titled, group} from '../helpitems.js';
import {S, scn, val, save, nightsOf, budgetOf} from '../model.js';
import {CATS, RECURRENT} from '../defaults.js';
import {cname, countriesAns, isEurope} from '../countries.js';
import {expenseCats} from '../cats.js';
import {compute, parkPass} from '../calc.js';
import {kpi, warnings, warnList, field, sourcesTable, cols2, options, amount, splitRef, NUM_INPUT} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {HYP as HYP_RULES, MARGIN, NIGHT, checkNum, SETTINGS} from '../valid.js';
import {NIGHTS} from '../vehicles.js';
import {sum, inputNum, toast, $} from '../util.js';
import {eur} from '../money.js';
import {pricesNotice} from './combustible.js';

/** Ajustes del cálculo (nombre en bud.p.*) y lo que puede ir mejor o peor de lo previsto (bud.h.*). */
const PARAMS = ['maintKm', 'healthDay', 'bankPct', 'contingency'];
const HYP = ['fuel', 'life', 'km'];

/** Países del viaje donde la Carta Verde puede valer (fuera de la UE): el usuario marca si su póliza los cubre. */
export const greenCardCountries = visited => visited.filter(c => !isEurope(c) && val(`${c}.seguros.carta_verde`) === true);

/** En Presupuesto, solo los avisos de dinero y de datos por completar; los demás, en el Panel (sin repetirlos). */
const MONEY_TOPICS = ['dinero', 'datos'];

/** «956 € – 1221 €»; con otra moneda tuya, su equivalencia debajo, para que quepa en el móvil. */
const span = ends => { const xs = ends.map(splitRef), ref = xs.map(x => x[1]).filter(Boolean);
  return html`${xs.map(x => x[0]).join(' – ')}${ref.length ? html`<small class="ref">${ref.join(' – ')}</small>` : ''}`; };
/** Una partida en una línea: nombre, lo probable y de cuánto a cuánto (si cambia). */
function budRow(name, k, {opt, pro, des}) {
  const range = [opt, des].map(x => eur(x.cost[k])), same = range.every(x => x === eur(pro.cost[k]));
  return html`<tr><td>${name}${RECURRENT.includes(k) ? '' : html` <span class="small muted">(${t('bud.punct')})</span>`}</td><td class="n"><b>${amount(eur(pro.cost[k]))}</b></td><td class="n small muted">${same ? '' : span(range)}</td></tr>`;
}

/** El multiplicador guardado (0,9) dicho en porcentaje: {pct: 10, less: true}. */
export const toPct = m => ({pct: Math.round(Math.abs(m - 1) * 1000) / 10, less: m < 1});
/** El multiplicador de un porcentaje con su «menos» o «más». */
export const fromPct = (pct, less) => Math.round((1 + (less ? -pct : pct) / 100) * 1000) / 1000;
/** Si va bien o si va mal (h): cuánto menos o más en cada cosa, y el colchón en euros. */
const marginCard = (h, H) => html`<div class="card"><h3>${t(`bud.k.${h === 'opt' ? 'good' : 'bad'}`)}</h3>
  ${HYP.map(k => { const {pct, less} = toPct(H[k]), zero = !pct, id = `bp_${h}_${k}`;
    return html`<div class="pct"><label for="${id}">${t(`bud.h.${k}`)}</label><input ${NUM_INPUT} id="${id}" value="${inputNum(pct)}" data-ch="margin" data-h="${h}" data-k="${k}"> <span>%</span>
      <select id="bs_${h}_${k}" data-ch="marginSign" data-h="${h}" data-k="${k}" aria-label="${t(`bud.h.${k}`)}">${options([['1', t('bud.less')], ['0', t('bud.more')]], (zero ? h === 'opt' : less) ? '1' : '0')}</select></div>`; })}
  <div class="row">${field('extra', t('bud.h.extra'), H.extra, 'number', [], `data-h="${h}" data-ch="hypExtra"`)}</div></div>`;
/** Cómo duermes, en pocas palabras: el tipo de noche con más peso. */
const nightsAns = n => { const k = Object.keys(NIGHTS).sort((a, b) => (+n[b] || 0) - (+n[a] || 0))[0]; return +n[k] ? NIGHTS[k] : ''; };

/** Pinta Presupuesto: cifras, partidas, «Ajustar», desglose por país, garantías, avisos y fuentes. */
export function view() {
  const sc = scn(), st = S.settings, names = expenseCats(st), N = nightsOf(sc);
  const Rs = {opt: compute(sc, 'opt'), pro: compute(sc, 'pro'), des: compute(sc, 'des')}, R = Rs.pro;
  const money = warnList(R, MONEY_TOPICS), allW = warnList(R).length;
  return html`<h1>${t('nav.tab.presupuesto')}</h1>
  ${cols2(html`${titled('presupuesto.cifras', eur(R.total))}<div class="kpis">
    ${kpi(eur(R.total), t('bud.k.pro'))}${kpi(eur(Rs.opt.total), t('bud.k.good'))}${kpi(eur(Rs.des.total), t('bud.k.bad'))}
  </div>
  <p class="small bud-per">${[[R.total / R.occ, 'bud.k.person'], [R.total / R.totalDays, 'hoy.avg.perDay'], [R.kmTotal ? R.total / R.kmTotal : 0, 'bud.k.km', 2], [R.recurrent, 'bud.k.rec'], [R.punctual, 'bud.k.punct']]
    .map(([v, k, d = 0]) => `${eur(v, d)} ${t(k)}`).join(' · ')}</p>
  ${pricesNotice(R)}
  <div class="scroll"><table class="bud"><thead><tr><th>${t('bud.th.cat')}</th><th class="n">${t('bud.pro')}</th><th class="n">${t('bud.th.range')}</th></tr></thead><tbody>
  ${Object.keys(CATS).filter(k => Object.values(Rs).some(x => x.cost[k])).map(k => budRow(names[k], k, Rs))}
  <tr><td><b>${t('bud.total')}</b></td><td class="n"><b>${amount(eur(R.total))}</b></td><td class="n small muted">${span([eur(Rs.opt.total), eur(Rs.des.total)])}</td></tr>
  </tbody></table></div>`, '', html`${group('presupuesto.ajustar', '', html`<h2>${t('bud.params')} ${hq('presupuesto.parametros')}${ans(nightsAns(N))}</h2>
  <div class="card row">
    ${Object.entries(NIGHTS).map(([k, l]) => field(k, l + ' (%)', N[k], 'number', [], 'data-ch="nights"'))}
    ${field('budget', t('bud.p.budget'), budgetOf(sc), 'number', [], 'data-ch="budget"')}
    ${PARAMS.map(k => field(k, t(`bud.p.${k}`), st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}
    ${greenCardCountries(R.visited).map(c => field('gc' + c, t('bud.gc', {c: cname(c), code: c}), (st.greenCard || []).includes(c) ? '1' : '0', 'select', [['1', t('u.yes')], ['0', t('bud.gc.no')]], `data-c="${c}" data-ch="greenCard"`))}
    ${parkCountries(R.visited).length ? field('parks', t('bud.parks', {list: parkCountries(R.visited).map(cname).join(', ')}), st.parks === false ? '0' : '1', 'select', [['1', t('bud.parks.yes')], ['0', t('bud.parks.no')]], 'data-ch="parks"') : ''}
    ${field('dzEscort', t('bud.escort'), st.dzEscort ? '1' : '0', 'select', [['1', t('bud.escort.yes')], ['0', t('bud.escort.no')]], 'data-ch="escort"')}
  </div>
  <p class="small muted">${t('bud.nights')}</p>
  <h2>${t('bud.hyp')} ${hq('presupuesto.hipotesis')}${ans(R.legs.length ? t('fold.a.range', {from: eur(Rs.opt.total), to: eur(Rs.des.total)}) : '')}</h2>
  <p class="small muted">${t('bud.hyp.note')}</p>
  ${['opt', 'des'].map(h => marginCard(h, st.hyp[h]))}`)}
  <h2>${t('bud.byCountry')} ${hq('presupuesto.paises')}${ans(countriesAns(R.visited))}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.country')}</th><th class="n">${t('j.th.days')}</th><th class="n">${t('bud.total')}</th><th class="n">${t('j.th.perDay')}</th><th>${t('bud.th.top')}</th></tr></thead><tbody>
  ${Object.entries(R.byCountry).map(([c, o]) => { const tot = sum(Object.values(o)), top = Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    return html`<tr><td>${cname(c)}</td><td class="n">${R.days[c] ?? '—'}</td><td class="n">${eur(tot, 0, c)}</td><td class="n">${R.days[c] ? eur(tot / R.days[c], 0, c) : '—'}</td><td>${names[top]}</td></tr>`; })}
  </tbody></table></div>
  <h2>${t('bud.bonds')} ${hq('presupuesto.garantias')}${ans(R.visited.includes('EG') ? cname('EG') : t('fold.a.none'))}</h2>
  <p>${R.visited.includes('EG') ? t('bud.bonds.eg') : t('bud.bonds.none')}</p>
  <h2>${t('bud.warn')} ${hq('presupuesto.avisos')}</h2>${money.length ? warnings(R, {topics: MONEY_TOPICS, id: 'avisos.presupuesto'}) : html`<p class="muted">${t('panel.noWarnings')}</p>`}
  ${allW > money.length ? html`<p class="small"><a href="#panel">${t('bud.warn.all', {n: allW})}</a></p>` : ''}
  ${sourcesTable(R, null, 'presupuesto.fuentes')}`, 'side-rest')}`;
}

/**
 * Guarda un margen: el número y su «menos» o «más» se leen juntos (un 120 % solo puede ser «más»). Sin repintar hasta que se
 * sale de la fila: si no, al pasar del número a la lista se cerraría la lista que se acaba de abrir.
 */
function saveMargin({h, k}, raw, less) {
  const r = checkNum(raw, MARGIN[less ? 'less' : 'more']);
  if (!r.ok) return toast(t('ev.kept', {label: t(`bud.h.${k}`), msg: r.msg}));
  S.settings.hyp[h][k] = fromPct(r.v, less);
  return save();
}
on('change', 'margin', el => saveMargin(el.dataset, el.value, $(`#bs_${el.dataset.h}_${el.dataset.k}`)?.value !== '0'));
on('change', 'marginSign', el => saveMargin(el.dataset, $(`#bp_${el.dataset.h}_${el.dataset.k}`).value, el.value === '1'));
globalThis.document?.addEventListener?.('focusout', e => {
  const row = e.target.closest?.('.pct');
  if (row) setTimeout(() => { if (row.isConnected && !row.contains(document.activeElement)) render(); });
});
on('change', 'hypExtra', el => setNum(el, HYP_RULES.extra, v => { S.settings.hyp[el.dataset.h].extra = v; }));
on('change', 'greenCard', el => {
  const c = el.dataset.c, set = new Set(S.settings.greenCard || []);
  if (el.value === '1') set.add(c); else set.delete(c);
  S.settings.greenCard = [...set];
  return commit();
});
/** Países de la ruta con pase de parques nacionales en la base (con la casilla quitada, también). */
const parkCountries = visited => visited.filter(c => parkPass(c, 1, {}) > 0);
on('change', 'nights', el => setNum(el, NIGHT, v => { const sc = scn(); sc.nights = {...nightsOf(sc), [el.dataset.k]: v}; })); // de esta ruta: las demás, como estaban
on('change', 'budget', el => setNum(el, SETTINGS.budget, v => { scn().budget = v; }));
on('change', 'parks', el => { S.settings.parks = el.value === '1'; return commit(); });
on('change', 'escort', el => { S.settings.dzEscort = el.value === '1'; return commit(); });
