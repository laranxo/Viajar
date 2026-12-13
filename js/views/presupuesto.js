// Presupuesto: optimista / probable / desfavorable, hipótesis editables, parámetros y desglose por país.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, CATS, RECURRENT, scn, cname, val, isEurope} from '../model.js';
import {compute} from '../calc.js';
import {kpi, warnings, field, sourcesTable} from '../components.js';
import {on, commit, setNum} from '../events.js';
import {HYP as HYP_RULES} from '../valid.js';
import {sum} from '../util.js';
import {eur} from '../money.js';

const PARAMS = [['maintKm', 'Mantenimiento (€/km)'], ['healthDay', 'Seguro médico por persona y día (€)'], ['bankPct', 'Comisiones bancarias y cambio (%)'],
  ['contingency', 'Imprevistos fijos (€)'], ['budget', 'Dinero disponible (€)']];
const HYP = [['fuel', 'Precio combustible ×'], ['life', 'Gastos de vida ×'], ['km', 'Kilómetros ×'], ['extra', 'Extra €']];

/** Países del viaje donde la Carta Verde puede valer (fuera de la UE): el usuario marca si su póliza los cubre. */
export const greenCardCountries = visited => visited.filter(c => !isEurope(c) && val(`${c}.seguros.carta_verde`) === true);

export function view() {
  const sc = scn(), st = S.settings;
  const Rs = {opt: compute(sc, 'opt'), pro: compute(sc, 'pro'), des: compute(sc, 'des')}, R = Rs.pro;
  return html`<h1>Presupuesto</h1>
  <div class="kpis">
    ${kpi(eur(R.total), 'probable')}${kpi(eur(R.total / R.occ), 'por persona')}${kpi(eur(R.total / R.totalDays), 'por día')}
    ${kpi(eur(R.kmTotal ? R.total / R.kmTotal : 0, 2), 'por km')}${kpi(eur(R.recurrent), 'recurrentes')}${kpi(eur(R.punctual), 'puntuales')}
  </div>
  <p class="small muted">Total por categoría en las tres hipótesis. ${hq('presupuesto.cifras')} ${hq('presupuesto.tabla')}</p>
  <div class="scroll"><table><thead><tr><th>Categoría</th><th class="n">Optimista</th><th class="n">Probable</th><th class="n">Desfavorable</th></tr></thead><tbody>
  ${Object.keys(CATS).map(k => html`<tr><td>${CATS[k]}${RECURRENT.includes(k) ? '' : html` <span class="small muted">(puntual)</span>`}</td><td class="n">${eur(Rs.opt.cost[k])}</td><td class="n"><b>${eur(R.cost[k])}</b></td><td class="n">${eur(Rs.des.cost[k])}</td></tr>`)}
  <tr><td><b>Total</b></td><td class="n"><b>${eur(Rs.opt.total)}</b></td><td class="n"><b>${eur(R.total)}</b></td><td class="n"><b>${eur(Rs.des.total)}</b></td></tr>
  </tbody></table></div>
  <h2>Hipótesis de cada presupuesto (tuyas, editables) ${hq('presupuesto.hipotesis')}</h2>
  <p class="small muted">Multiplicadores sobre el escenario probable; «Extra» es un colchón en euros para averías y retrasos. No son datos: son supuestos que decides tú.</p>
  ${['opt', 'des'].map(h => html`<div class="card"><h3>${h === 'opt' ? 'Optimista' : 'Desfavorable'}</h3><div class="row">${HYP.map(([k, l]) => field(k, l, st.hyp[h][k], 'number', [], `data-h="${h}" data-ch="hyp"`))}</div></div>`)}
  <h2>Parámetros generales ${hq('presupuesto.parametros')}</h2>
  <div class="card row">
    ${PARAMS.map(([k, l]) => field(k, l, st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}
    ${greenCardCountries(R.visited).map(c => field('gc' + c, `Mi Carta Verde cubre ${cname(c)} («${c}» no tachado)`, (st.greenCard || []).includes(c) ? '1' : '0', 'select', [['1', 'Sí'], ['0', 'No / no sé']], `data-c="${c}" data-ch="greenCard"`))}
    ${field('dzEscort', 'Escolta de agencia en Argelia', st.dzEscort ? '1' : '0', 'select', [['1', 'Incluir'], ['0', 'No incluir']], 'data-ch="escort"')}
  </div>
  <h2>Por país (probable) ${hq('presupuesto.paises')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>País</th><th class="n">Días</th><th class="n">Total</th><th class="n">Por día</th><th>Mayor</th></tr></thead><tbody>
  ${Object.entries(R.byCountry).map(([c, o]) => { const t = sum(Object.values(o)), top = Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    return html`<tr><td>${cname(c)}</td><td class="n">${R.days[c] ?? '—'}</td><td class="n">${eur(t, 0, c)}</td><td class="n">${R.days[c] ? eur(t / R.days[c], 0, c) : '—'}</td><td>${CATS[top]}</td></tr>`; })}
  </tbody></table></div>
  <h2>Garantías (no son gasto) ${hq('presupuesto.garantias')}</h2>
  <p>${R.visited.includes('EG') ? 'Egipto: Carnet de Passage, garantía que puede llegar al 200 % del valor del vehículo (Overlanding Association, 2019; verificar).' : 'Ninguna en esta ruta según los datos actuales.'}</p>
  <h2>Avisos ${hq('presupuesto.avisos')}</h2>${warnings(R)}
  ${sourcesTable(R, null, 'presupuesto.fuentes')}`;
}

on('change', 'hyp', el => setNum(el, HYP_RULES[el.dataset.k], v => { S.settings.hyp[el.dataset.h][el.dataset.k] = v; }));
on('change', 'greenCard', el => {
  const c = el.dataset.c, set = new Set(S.settings.greenCard || []);
  if (el.value === '1') set.add(c); else set.delete(c);
  S.settings.greenCard = [...set];
  return commit();
});
on('change', 'escort', el => { S.settings.dzEscort = el.value === '1'; return commit(); });
