// Presupuesto: optimista / probable / desfavorable, hipótesis editables, parámetros y desglose por país.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans, titled} from '../helpitems.js';
import {S, scn, val} from '../model.js';
import {CATS, RECURRENT} from '../defaults.js';
import {cname, countriesAns, isEurope} from '../countries.js';
import {expenseCats} from '../cats.js';
import {compute, parkPass} from '../calc.js';
import {kpi, warnings, warnList, field, sourcesTable, cols2} from '../components.js';
import {on, commit, setNum} from '../events.js';
import {HYP as HYP_RULES, NIGHT} from '../valid.js';
import {NIGHTS} from '../vehicles.js';
import {sum} from '../util.js';
import {eur} from '../money.js';
import {pricesNotice} from './combustible.js';

/** Ajustes del cálculo (nombre en bud.p.*) e hipótesis de cada presupuesto (bud.h.*). */
const PARAMS = ['maintKm', 'healthDay', 'bankPct', 'contingency', 'budget'];
const HYP = ['fuel', 'life', 'km', 'extra'];

/** Países del viaje donde la Carta Verde puede valer (fuera de la UE): el usuario marca si su póliza los cubre. */
export const greenCardCountries = visited => visited.filter(c => !isEurope(c) && val(`${c}.seguros.carta_verde`) === true);

/** En Presupuesto, solo los avisos de dinero y de datos por completar; los demás, en el Panel (sin repetirlos). */
const MONEY_TOPICS = ['dinero', 'datos'];

/** Pinta Presupuesto: optimista, probable y desfavorable, hipótesis, parámetros, desglose por país, garantías, avisos y fuentes. */
export function view() {
  const sc = scn(), st = S.settings, names = expenseCats(st);
  const Rs = {opt: compute(sc, 'opt'), pro: compute(sc, 'pro'), des: compute(sc, 'des')}, R = Rs.pro;
  const money = warnList(R, MONEY_TOPICS), allW = warnList(R).length;
  return html`<h1>${t('nav.tab.presupuesto')}</h1>
  ${cols2(html`${titled('presupuesto.cifras', eur(R.total))}<div class="kpis">
    ${kpi(eur(R.total), t('bud.k.pro'))}${kpi(eur(R.total / R.occ), t('bud.k.person'))}${kpi(eur(R.total / R.totalDays), t('hoy.avg.perDay'))}
    ${kpi(eur(R.kmTotal ? R.total / R.kmTotal : 0, 2), t('bud.k.km'))}${kpi(eur(R.recurrent), t('bud.k.rec'))}${kpi(eur(R.punctual), t('bud.k.punct'))}
  </div>
  <p class="small muted">${t('bud.note')}</p>
  ${pricesNotice(R)}
  <div class="scroll"><table class="stack v3"><thead><tr><th>${t('bud.th.cat')}</th><th class="n">${t('bud.opt')}</th><th class="n">${t('bud.pro')}</th><th class="n">${t('bud.des')}</th></tr></thead><tbody>
  ${Object.keys(CATS).map(k => html`<tr><td>${names[k]}${RECURRENT.includes(k) ? '' : html` <span class="small muted">(${t('bud.punct')})</span>`}</td><td class="n">${eur(Rs.opt.cost[k])}</td><td class="n"><b>${eur(R.cost[k])}</b></td><td class="n">${eur(Rs.des.cost[k])}</td></tr>`)}
  <tr><td><b>${t('bud.total')}</b></td><td class="n"><b>${eur(Rs.opt.total)}</b></td><td class="n"><b>${eur(R.total)}</b></td><td class="n"><b>${eur(Rs.des.total)}</b></td></tr>
  </tbody></table></div>`, '', html`<h2>${t('bud.hyp')} ${hq('presupuesto.hipotesis')}${ans(R.legs.length ? t('fold.a.range', {from: eur(Rs.opt.total), to: eur(Rs.des.total)}) : '')}</h2>
  <p class="small muted">${t('bud.hyp.note')}</p>
  ${['opt', 'des'].map(h => html`<div class="card"><h3>${t(`bud.${h}`)}</h3><div class="row">${HYP.map(k => field(k, t(`bud.h.${k}`), st.hyp[h][k], 'number', [], `data-h="${h}" data-ch="hyp"`))}</div></div>`)}
  <h2>${t('bud.params')} ${hq('presupuesto.parametros')}</h2>
  <div class="card row">
    ${Object.entries(NIGHTS).map(([k, l]) => field(k, l + ' (%)', st.nights[k], 'number', [], 'data-ch="nights"'))}
    ${PARAMS.map(k => field(k, t(`bud.p.${k}`), st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}
    ${greenCardCountries(R.visited).map(c => field('gc' + c, t('bud.gc', {c: cname(c), code: c}), (st.greenCard || []).includes(c) ? '1' : '0', 'select', [['1', t('u.yes')], ['0', t('bud.gc.no')]], `data-c="${c}" data-ch="greenCard"`))}
    ${parkCountries(R.visited).length ? field('parks', t('bud.parks', {list: parkCountries(R.visited).map(cname).join(', ')}), st.parks === false ? '0' : '1', 'select', [['1', t('bud.parks.yes')], ['0', t('bud.parks.no')]], 'data-ch="parks"') : ''}
    ${field('dzEscort', t('bud.escort'), st.dzEscort ? '1' : '0', 'select', [['1', t('bud.escort.yes')], ['0', t('bud.escort.no')]], 'data-ch="escort"')}
  </div>
  <p class="small muted">${t('bud.nights')}</p>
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

on('change', 'hyp', el => setNum(el, HYP_RULES[el.dataset.k], v => { S.settings.hyp[el.dataset.h][el.dataset.k] = v; }));
on('change', 'greenCard', el => {
  const c = el.dataset.c, set = new Set(S.settings.greenCard || []);
  if (el.value === '1') set.add(c); else set.delete(c);
  S.settings.greenCard = [...set];
  return commit();
});
/** Países de la ruta con pase de parques nacionales en la base (con la casilla quitada, también). */
const parkCountries = visited => visited.filter(c => parkPass(c, 1, {}) > 0);
on('change', 'nights', el => setNum(el, NIGHT, v => { S.settings.nights[el.dataset.k] = v; }));
on('change', 'parks', el => { S.settings.parks = el.value === '1'; return commit(); });
on('change', 'escort', el => { S.settings.dzEscort = el.value === '1'; return commit(); });
