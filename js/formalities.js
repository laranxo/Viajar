// Trámites por frontera: lista ordenada de pasos al salir de un país y al entrar en el siguiente.
// Se genera con los datos de cada país (visado, importación del vehículo, seguro, divisas) y del paso fronterizo.
import {S, DB, datum, scn} from './model.js';
import {cname, isEurope, isSchengen, isEU, FREE_MOVEMENT} from './countries.js';
import {insuranceCost} from './calc.js';
import {eur, two} from './money.js';
import {t} from './i18n.js';
import {today, fdate} from './util.js';

const text = id => { const d = datum(id); return d && d.status !== 'pendiente' && d.value != null && d.value !== '' ? d : null; };
const src = d => d ? {name: d.source_name, url: d.url, status: d.status} : null;
/** Fuente de la base (DB.sources) con la forma de un dato, para los pasos que no salen de un dato del país. */
const base = id => { const s = DB.sources?.[id]; return s ? {source_name: s.name, url: s.url, status: 'confirmado'} : null; };

/** Cruces de frontera de un escenario, en orden: [{i, from, to, via, place}] (via: 'tierra' o 'ferri'). */
export function crossings(legs) {
  const out = [];
  legs.forEach((r, i) => {
    const a = r.A.country, b = r.B.country;
    if (a !== b) out.push({i, from: a, to: b, via: r.l.terrain === 'ferry' ? 'ferri' : 'tierra', A: r.A, B: r.B});
  });
  return out;
}

/** Pasos de un cruce. Cada paso: {key, who, what, detail, src}; who es el nombre del puesto (fr.who.*), ya traducido. */
export function steps(x, st = S.settings) {
  const nat = st.nationality, out = [], k = (s) => `${x.i}:${x.from}>${x.to}:${s}`;
  const push = (key, who, what, detail = '', d = null) => out.push({key: k(key), who: t(`fr.who.${who}`), what, detail, src: src(d)});
  const sFrom = isSchengen(x.from), sTo = isSchengen(x.to), ees = FREE_MOVEMENT.includes(nat) ? '' : t('fr.s.ees');
  // salida
  if (sFrom && !sTo) push('sch_out', 'police', t('fr.s.schOut'), ees, base(ees ? 'ec_ees' : 'ec_schengen'));
  else if (!isEurope(x.from) && DB.countries[x.from]) {
    push('pol_out', 'police', t('fr.s.polOut', {c: cname(x.from)}));
    const imp = text(`${x.from}.aduanas.importacion`);
    if (imp) push('adu_out', 'customs', t('fr.s.customsOut'), '', imp);
    const fx = text(`${x.from}.economia.divisas`), cur = DB.countries[x.from].cur;
    if (cur !== 'EUR') push('fx_out', 'money', t('fr.s.fxOut', {cur}), fx ? fx.value : '', fx);
  }
  const b = DB.borders.filter(o => (o.a === x.from && o.b === x.to) || (o.a === x.to && o.b === x.from));
  b.forEach(o => push('paso_' + o.id, 'post', `${o.name}: ${o.status}`, o.notes, o));
  // interior solo si son vecinos (hay paso en la base): un tramo que se salta países (Croacia → Grecia) cruza fronteras exteriores
  if (sFrom && sTo && b.length) {
    push('sch_inner', 'police', t('fr.s.schInner'), '', base('ec_schengen'));
    // controles temporales notificados a la Comisión: se dejan de enseñar pasada su fecha
    const now = today();
    b.filter(o => o.tmp_control?.until >= now).forEach(o => push('tmp_' + o.id, 'police',
      t('fr.s.tmpControl', {c: cname(o.tmp_control.by), until: fdate(o.tmp_control.until, 'num')}), '', base(o.tmp_control.source)));
  }
  // entrada
  if (sTo && !sFrom) push('sch_in', 'police', t('fr.s.schIn'), ees, base(ees ? 'ec_ees' : 'ec_schengen'));
  else if (isEurope(x.to) && !sTo && DB.countries[x.to]) {
    // fuera de Schengen en Europa (Reino Unido, Andorra): el visado del país dice qué documento vale (en el Reino Unido, no el DNI)
    const visa = text(`${x.to}.visados.visado.${nat}`);
    push('pol_in', 'police', visa ? t('fr.s.polIn', {c: cname(x.to)}) + ' · ' + visa.value : t('fr.s.docsIn', {c: cname(x.to)}), '', visa);
  }
  if (isEU(x.to) && !isEU(x.from) && DB.countries[x.from]) {
    const cash = text(`${x.to}.economia.divisas`);
    push('eu_adu', 'customs', t('fr.s.euCustoms'), cash?.value || '', cash);
  } else if (isEU(x.from) && !isEU(x.to) && isEurope(x.to)) {
    // de la UE a Suiza, Andorra o el Reino Unido: otra aduana, aunque sea frontera interior Schengen
    const imp = text(`${x.to}.aduanas.importacion`), cash = text(`${x.to}.economia.divisas`);
    push('adu_in', 'customs', t('fr.s.customsAllow', {c: cname(x.to)}), [imp?.notes, cash?.value].filter(Boolean).join(' '), imp || cash);
  }
  if (!isEurope(x.to) && DB.countries[x.to]) {
    const visa = text(`${x.to}.visados.visado.${nat}`), cost = text(`${x.to}.visados.coste.${nat}`);
    push('pol_in', 'police', t('fr.s.polIn', {c: cname(x.to)}) + (visa ? ' · ' + visa.value : ''), cost && cost.value ? t('fr.s.visaCost', {v: two(cost.value, cost.currency || 'EUR', 0, x.to)}) : '', visa);
    const imp = text(`${x.to}.aduanas.importacion`), cpd = text(`${x.to}.aduanas.cpd`), adc = text(`${x.to}.aduanas.coste`);
    push('adu_in', 'customs', imp ? t('fr.s.customsIn', {v: imp.value}) : t('fr.s.customsInNone'), [adc && adc.value ? t('fr.s.cost', {v: two(adc.value, adc.currency || 'EUR', 0, x.to)}) : '', imp?.notes || ''].filter(Boolean).join(' '), imp);
    if (cpd && /necesari/i.test(cpd.value) && !/^no/i.test(cpd.value)) push('cpd', 'customs', t('fr.s.cpd', {v: cpd.value}), cpd.notes, cpd);
    const ins = insuranceCost(x.to, 1, st);
    if (ins.how === 'carta verde') push('seg', 'insurance', t('fr.s.greenCard', {code: x.to})); // i18n: no (ins.how es un identificador)
    else push('seg', 'insurance', ins.eur != null ? t('fr.s.buyIns', {v: eur(ins.eur, 0, x.to)}) : t('fr.s.buyInsNone'), ins.cv ? t('fr.s.cvMaybe') : t('fr.s.cvNo'), text(`${x.to}.seguros.coste`) || text(`${x.to}.seguros.carta_verde`));
    const fx = text(`${x.to}.economia.divisas`), fxn = text(`${x.to}.economia.fx_nota`);
    const cur = DB.countries[x.to].cur, fxDetail = [fx?.value, fxn?.value].filter(Boolean).join('. ');
    if (cur !== 'EUR') push('fx_in', 'money', t('fr.s.fxIn', {cur}), fxDetail, fx || fxn);
    else if (fx) push('fx_in', 'money', t('fr.s.euro'), fxDetail, fx);
    if (x.to === 'DZ' && st.dzEscort) push('esc', 'escort', t('fr.s.escort'), text('DZ.aduanas.escolta')?.notes || '', text('DZ.aduanas.escolta'));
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
