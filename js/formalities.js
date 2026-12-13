// Trámites por frontera: lista ordenada de pasos al salir de un país y al entrar en el siguiente.
// Se genera con los datos de cada país (visado, importación del vehículo, seguro, divisas) y del paso fronterizo.
import {S, DB, datum, val, cname, isEurope, scn} from './model.js';
import {insuranceCost} from './calc.js';
import {eur, two} from './money.js';

const text = id => { const d = datum(id); return d && d.status !== 'pendiente' && d.value != null && d.value !== '' ? d : null; };
const src = d => d ? {name: d.source_name, url: d.url, status: d.status} : null;

/** Cruces de frontera de un escenario, en orden: [{i, from, to, via, place}] (via: 'tierra' o 'ferri'). */
export function crossings(legs) {
  const out = [];
  legs.forEach((r, i) => {
    const a = r.A.country, b = r.B.country;
    if (a !== b) out.push({i, from: a, to: b, via: r.l.terrain === 'ferry' ? 'ferri' : 'tierra', A: r.A, B: r.B});
  });
  return out;
}

/** Pasos de un cruce. Cada paso: {key, who, what, detail, src}. */
export function steps(x, st = S.settings) {
  const nat = st.nationality, out = [], k = (s) => `${x.i}:${x.from}>${x.to}:${s}`;
  const push = (key, who, what, detail = '', d = null) => out.push({key: k(key), who, what, detail, src: src(d)});
  // salida
  if (!isEurope(x.from) && DB.countries[x.from]) {
    push('pol_out', 'Policía', `Sello de salida de ${cname(x.from)} en el pasaporte`);
    const imp = text(`${x.from}.aduanas.importacion`);
    if (imp) push('adu_out', 'Aduana', 'Cancelar la importación temporal del vehículo (entregar el papel o que lo anulen en el sistema)', '', imp);
    const fx = text(`${x.from}.economia.divisas`), cur = DB.countries[x.from].cur;
    if (cur !== 'EUR') push('fx_out', 'Dinero', `Gastar o cambiar la moneda local (${cur}) antes de salir`, fx ? fx.value : '', fx);
  }
  const b = DB.borders.filter(o => (o.a === x.from && o.b === x.to) || (o.a === x.to && o.b === x.from));
  b.forEach(o => push('paso_' + o.id, 'Paso', `${o.name}: ${o.status}`, o.notes, o));
  // entrada
  if (!isEurope(x.to) && DB.countries[x.to]) {
    const visa = text(`${x.to}.visados.visado.${nat}`), cost = text(`${x.to}.visados.coste.${nat}`);
    push('pol_in', 'Policía', `Entrada en ${cname(x.to)}: pasaporte${visa ? ' · ' + visa.value : ''}`, cost && cost.value ? `Coste: ${two(cost.value, cost.currency || 'EUR', 0, x.to)} por persona, normalmente en efectivo.` : '', visa);
    const imp = text(`${x.to}.aduanas.importacion`), cpd = text(`${x.to}.aduanas.cpd`), adc = text(`${x.to}.aduanas.coste`);
    push('adu_in', 'Aduana', `Importación temporal del vehículo${imp ? ': ' + imp.value : ' (datos pendientes)'}`, [adc && adc.value ? `Coste: ${two(adc.value, adc.currency || 'EUR', 0, x.to)}.` : '', imp?.notes || ''].filter(Boolean).join(' '), imp);
    if (cpd && /necesari/i.test(cpd.value) && !/^no/i.test(cpd.value)) push('cpd', 'Aduana', `Carnet de Passage (CPD): ${cpd.value}`, cpd.notes, cpd);
    const ins = insuranceCost(x.to, 1, st);
    if (ins.how === 'carta verde') push('seg', 'Seguro', `Carta Verde con «${x.to}» sin tachar (llévala impresa)`);
    else push('seg', 'Seguro', `Comprar el seguro fronterizo${ins.eur != null ? `: ${eur(ins.eur, 0, x.to)} el primer periodo` : ' (precio pendiente)'}`, ins.cv ? 'Si tu Carta Verde cubre este país, márcalo en Presupuesto y no hace falta.' : 'La Carta Verde no vale en este país.', text(`${x.to}.seguros.coste`) || text(`${x.to}.seguros.carta_verde`));
    const fx = text(`${x.to}.economia.divisas`), fxn = text(`${x.to}.economia.fx_nota`);
    const cur = DB.countries[x.to].cur, fxDetail = [fx?.value, fxn?.value].filter(Boolean).join('. ');
    if (cur !== 'EUR') push('fx_in', 'Dinero', `Cambiar dinero a ${cur} y guardar los recibos`, fxDetail, fx || fxn);
    else if (fx) push('fx_in', 'Dinero', 'Se paga en euros: no hace falta cambiar', fxDetail, fx);
    if (x.to === 'DZ' && st.dzEscort) push('esc', 'Escolta', 'Encontrarte con la agencia y la escolta en la frontera', text('DZ.aduanas.escolta')?.notes || '', text('DZ.aduanas.escolta'));
  }
  return out;
}

/** Lista completa del escenario activo con el estado de cada casilla. */
export function checklist(legs) {
  const sc = scn(), done = S.checks?.[sc?.id] || {};
  return crossings(legs).map(x => {
    const list = steps(x);
    list.forEach(s => { s.done = !!done[s.key]; });
    return {...x, steps: list, done: list.filter(s => s.done).length};
  });
}
