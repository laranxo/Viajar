// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html, tmd} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans, titled} from '../helpitems.js';
import {S, DB, journal, jName, journalScn} from '../model.js';
import {cname, currencies} from '../countries.js';
import {readTable, prepare, toEntries, FIELD_NAMES, ownCsv} from '../importer.js';
import {colName} from '../xlsx.js';
import {PAY, money, entriesOf, daysOf, daily, forecast, planLifePerDay, suggested} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {catsOf, expenseCats, incomeCats, kindOfEntry, catName, addCat} from '../cats.js';
import {catsLink} from '../catsui.js';
import {calcCard} from '../fxcalc.js';
import {quickForm} from '../quickexp.js';
import {addExpense, editExpense} from '../expenses.js';
import {getPhoto, delPhoto, showPhoto} from '../photos.js';
import {compute} from '../calc.js';
<<<<<<< HEAD
import {kpi, options, NUM_INPUT, routeCountryOptions, paged, mapsItem} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, inputNum, fdate, list, today, toast, shortName, toNum, shareText, sure} from '../util.js';
import {eur, paid, cash, homeCur} from '../money.js';
=======
import {kpi, amount, options, NUM_INPUT, routeCountryOptions, paged, moreMenu, dangerItem, mapsItem} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, esc, fmt, inputNum, fdate, list, today, toast, shortName, toNum, shareText, sure} from '../util.js';
import {eur, paid} from '../money.js';
>>>>>>> origin/main
import {peopleOf, parsePeople, balances, weightOf, splitSummary} from '../split.js';


/** De qué sale la previsión: cada parte con su cifra y su fuente. */
function forecastLine({life, fuel, oneOff}) {
  const how = fuel.km && fuel.l100 != null && fuel.price != null ? t('exp.fc.fuelHow', {km: fmt(fuel.km), l100: fmt(fuel.l100, 1),
    l100src: fuel.realL100 ? t('exp.fc.real') : t('exp.fc.plan'), price: eur(fuel.price, 2), pricesrc: fuel.paidPrice ? t('exp.fc.paid') : t('exp.fc.plan')}) : t('exp.fc.fuelPlan');
  return html`<p class="small muted">${t('exp.fc', {life: eur(life.forecast), fuel: eur(fuel.forecast), how, oneOff: eur(oneOff.forecast)})}</p>`;
}

/** Pinta Gastos: cifras, apuntar, repostaje, partidas, real frente a previsto, repartir, apuntes e importar. */
export function view() {
  const J = journal(), st = S.settings, sc = journalScn(J), R = compute(sc);
  const all = entriesOf(J.id).sort((a, b) => (b.date || '').localeCompare(a.date || '')), pg = paged('exp', all);
  const ex = all.filter(e => e.kind !== 'ingreso');
  const D = daysOf(J.id), g = forecast(daily(all, D), R, all, realConsumption(all, D)), byCat = {}, M = money(all, st.budget);
  ex.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + (+e.eur || 0); });
  const ECATS = expenseCats(st);
  const last = suggested(all, D);
  return html`<h1>${t('exp.title')} <span class="small muted">· ${jName(J)}</span></h1>
  ${titled('gastos.cifras', eur(g.spent))}
  <div class="kpis">
    ${kpi(eur(g.spent), t('exp.k.spent', {n: ex.length}))}${kpi(eur(g.lifePerDay), t('exp.k.perDay', {n: g.days}))}
    ${kpi(eur(planLifePerDay(R)), t('hoy.avg.plan'))}${kpi(g.ready ? eur(g.total) : '—', t('exp.k.forecast'))}
    ${kpi(g.ready ? eur(g.total - R.total) : '—', t('exp.k.dev'))}${M.earned ? kpi(eur(M.balance), t('exp.k.balance', {v: eur(M.earned)})) : ''}
    ${M.left != null ? kpi(eur(M.left), t('exp.k.left')) : ''}
  </div>
  ${g.ready ? forecastLine(g) : ''}
  <h2>${t('hq.gastos.apuntar.t')}</h2>
  ${quickForm({J, date: today(), country: last.country, cur: last.cur, last, corner: hq('gastos.apuntar', true), dated: true, more: 'gastos.mas', cats: false})}
  ${calcCard(last.country, 'gastos.calc')}
  <div class="btns">${catsLink()}${hq('gastos.partidas')}</div>
  <h2>${t('exp.vs')} <span class="small muted">· ${shortName(sc.name)}</span> ${hq('gastos.real')}${ans(t('fold.a.of', {a: eur(g.spent), b: eur(R.total)}))}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.th.cat')}</th><th class="n">${t('exp.th.real')}</th><th class="n">${t('exp.th.plan')}</th><th class="n">${t('exp.th.realDay')}</th><th class="n">${t('hoy.th.plan')}</th></tr></thead><tbody>
  ${Object.keys(ECATS).filter(k => byCat[k] || R.cost[k]).map(k => html`<tr><td>${ECATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k]) : '—'}</td>
    <td class="n">${g.days ? eur(g.cats[k] || 0, 2) : '—'}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>
  ${splitCard(J, all)}
  <h2>${t('exp.entries', {n: all.length})} ${hq('gastos.apuntes')}</h2>
<<<<<<< HEAD
  ${all.length ? html`<div class="card exps">${pg.rows.map(e => expRow(e, st))}</div>` : html`<p class="small muted">${t('need.log')}</p>`}
=======
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th>${t('hoy.th.cat')}</th><th class="n">${t('hoy.amount')}</th><th>${t('hoy.country')}</th><th>${t('hoy.pay')}</th><th>${t('exp.th.notes')}</th></tr></thead><tbody>
  ${pg.rows.map(e => editing === e.id ? html`<tr><td class="wide" colspan="6">${editForm(e, st)}</td></tr>` : html`<tr class="${e.kind === 'ingreso' ? 'inc' : ''}" data-row="expEdit" data-id="${e.id}"><td><span class="tt">${fdate(e.date)}</span>${moreMenu([
    e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}">📷 ${t('exp.seePhoto')}</button>` : '',
    e.lat != null ? mapsItem(e) : '', dangerItem('expDel', t('hoy.del'), `data-id="${esc(e.id)}"`)])}</td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}</td><td class="n amt">${amount(paid(e))}</td><td>${cname(e.country)} ${e.city || ''}</td><td>${PAY[e.pay] || ''}</td>
    <td class="wide">${e.by ? html`<span class="small">${e.for?.length ? t('split.paidFor', {by: e.by, for: list(e.for)}) : t('split.paid', {by: e.by})}</span> ` : ''}${e.photo ? '📷 ' : ''}${e.lat != null ? '📍 ' : ''}${e.notes || ''}${e.cur !== 'EUR' ? html`<span class="small muted"> · ${t('exp.rate', {v: fmt(e.rate, 4)})} ${RATE_KEY[e.rateKind] ? t(`exp.rk.${RATE_KEY[e.rateKind]}`) : ''}</span>` : ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}${e.odo ? ` · ${fmt(e.odo)} km${e.full === false ? ' ' + t('exp.notFull') : ''}` : ''} <button class="sm" data-act="expEdit" data-id="${e.id}">✎ ${t('u.edit')}</button></td></tr>`)}
  </tbody></table></div>
>>>>>>> origin/main
  ${pg.more}
  <div class="blk"><div class="btns"><button class="sm" data-act="csvCopy">📋 ${t('exp.csv')}</button><label class="btn" for="csvin">📂 ${t('exp.import')}</label><input type="file" id="csvin" data-ch="impFile" accept=".csv,.xlsx,text/csv" hidden>${hq('gastos.importar')}</div>
  ${imp ? importCard(st) : html`<div class="small muted note">${tmd('exp.import.note')}</div>`}</div>`;
}

/** Un apunte en una línea (fecha, partida e importe); al tocarla se abre con lo demás y sus botones. */
const expRow = (e, st) => editing === e.id ? html`<div class="exp">${editForm(e, st)}</div>` : html`<details class="exp${e.kind === 'ingreso' ? ' inc' : ''}" data-id="${e.id}"><summary><span class="small muted">${fdate(e.date, 'dm')}</span>
    <span class="exp-c">${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}</span>${e.photo ? '📷' : ''}<b class="nobr">${cash(e.amount, e.cur, 2)}</b></summary>
  <p class="small">${[fdate(e.date), e.cur !== homeCur() && paid(e), `${cname(e.country)} ${e.city || ''}`.trim(), PAY[e.pay],
    e.by && (e.for?.length ? t('split.paidFor', {by: e.by, for: list(e.for)}) : t('split.paid', {by: e.by})),
    e.liters && `${fmt(e.liters, 1)} l`, e.odo && `${fmt(e.odo)} km${e.full === false ? ' ' + t('exp.notFull') : ''}`,
    e.cur !== 'EUR' && `${t('exp.rate', {v: fmt(e.rate, 4)})} ${RATE_KEY[e.rateKind] ? t(`exp.rk.${RATE_KEY[e.rateKind]}`) : ''}`].filter(Boolean).join(' · ')}</p>
  ${e.notes ? html`<p>${e.notes}</p>` : ''}
  <div class="btns"><button class="sm pri" data-act="expEdit" data-id="${e.id}">✎ ${t('u.edit')}</button>
    ${e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}">📷 ${t('exp.seePhoto')}</button>` : ''}${e.lat != null ? mapsItem(e) : ''}
    <button class="sm danger" data-act="expDel" data-id="${e.id}">✕ ${t('hoy.del')}</button></div></details>`;

/** Archivo leído y pendiente de confirmar: {name, header, rows, map}. */
let imp = null;
const impCtx = st => ({countries: DB.countries, cats: expenseCats(st), income: incomeCats(st), defCur: 'EUR'});

<<<<<<< HEAD
/** Apunte que se está corrigiendo (abierto y «✎ Editar», en la lista). */
=======
/** Apunte que se está corrigiendo (al tocar la fila, o ⋯ › ✎, en la lista). */
>>>>>>> origin/main
let editing = null;
/** Formulario para corregir un apunte: conserva su país y su moneda, con los países de la ruta en uso los primeros. */
function editForm(e, st) {
  return html`<form id="ef" data-sub="expSave" data-id="${e.id}">
    <div class="row">
      <div><label for="e_amt">${t('hoy.amount')}</label><input ${NUM_INPUT} id="e_amt" value="${inputNum(e.amount)}" required data-in="conv" data-conv="amt"></div>
      <div><label for="e_cur">${t('hoy.cur')}</label><select id="e_cur" data-ch="conv" data-conv="cur">${options([...new Set([...currencies(), e.cur])].map(c => [c, c]), e.cur)}</select></div>
    </div>
    <div class="row">
      <div><label for="e_c">${t('hoy.country')}</label><select id="e_c" data-ch="conv" data-conv="country">${e.country ? '' : html`<option value="">—</option>`}${routeCountryOptions(e.country)}</select></div>
      <div><label for="e_cat">${t('hoy.th.cat')}</label><select id="e_cat">${options(Object.entries({...catsOf(st, kindOfEntry(e), {pick: true, keep: e.cat}), [e.cat]: catName(e, st)}), e.cat)}</select></div>
      <div><label for="e_date">${t('hoy.date')}</label><input type="date" id="e_date" value="${e.date}" required></div>
      <div><label for="e_pay">${t('hoy.pay')}</label><select id="e_pay">${options([['', '—'], ...Object.entries(PAY)], e.pay || '')}</select></div>
    </div>
    <div class="wide-field"><label for="e_n">${t('hoy.noteOpt')}</label><input id="e_n" value="${e.notes || ''}"></div>
    <div class="btns"><button class="pri">${t('u.save')}</button><button type="button" data-act="expEditNo">${t('u.cancel')}</button></div></form>`;
}
on('click', 'expEdit', el => { editing = el.dataset.id; render(); });
on('click', 'expEditNo', () => { editing = null; render(); });
on('submit', 'expSave', async form => {
  const e = S.expenses.find(x => x.id === form.dataset.id), amount = toNum($('#e_amt').value);
  if (!(amount > 0)) return toast(t('hoy.needAmount'));
  form.querySelectorAll('button').forEach(b => { b.disabled = true; }); // buscar el cambio del día puede tardar unos segundos
  if (e) await editExpense(e, {amount, cur: $('#e_cur').value, country: $('#e_c').value, cat: $('#e_cat').value, date: $('#e_date').value || e.date,
    pay: $('#e_pay').value, notes: $('#e_n').value.trim()});
  if (editing === form.dataset.id) editing = null;
  toast(t('ws.saved'));
  return commit();
});

/** Vista previa de la importación con el reparto de columnas editable. */
function importCard(st) {
  const {entries, newCats, skipped} = toEntries(imp.rows, imp.map, impCtx(st));
  const cols = [['', '—'], ...imp.header.map((h, i) => [String(i), `${colName(i)} · ${h}`])];
  return html`<div class="card"><h3>${t('exp.imp.title', {file: imp.name, j: jName(journal())})}</h3>
    <div class="mgrid">${Object.entries(FIELD_NAMES).map(([k, n]) => html`<div><label for="imp_${k}">${n}</label><select id="imp_${k}" data-ch="impMap" data-k="${k}">${options(cols, imp.map[k] != null ? String(imp.map[k]) : '')}</select></div>`)}</div>
    <p class="small">${t('exp.imp.ready', {n: entries.length})}${skipped ? t('exp.imp.skipped', {n: skipped}) : ''}${newCats.length ? t('exp.imp.newCats', {list: list(newCats)}) : ''}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th>${t('hoy.th.cat')}</th><th class="n">${t('hoy.amount')}</th><th>${t('hoy.country')}</th><th>${t('j.th.note')}</th></tr></thead><tbody>
    ${entries.slice(0, 5).map(e => html`<tr><td>${fdate(e.date)}</td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${e.catName || '—'}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td>${e.country ? cname(e.country) : '—'}</td><td class="wide">${e.notes}</td></tr>`)}
    </tbody></table></div>
    <div class="btns"><button class="pri" data-act="impGo" ${entries.length ? '' : 'disabled'}>${t('exp.imp.go', {n: entries.length})}</button><button data-act="impCancel">${t('u.cancel')}</button></div></div>`;
}

/** Origen del cambio de cada gasto (rateKind, guardado en los apuntes) → su texto en locales/ (exp.rk.*). */
const RATE_KEY = {propio: 'own', 'del día': 'day', paralelo: 'parallel', pendiente: 'pending'}; // i18n: no (identificadores guardados)

/** Cuentas del diario: con el peso de cada uno y las transferencias ya hechas. */
const splitOf = (J, all) => balances(all, peopleOf(J), {weights: J.weights, settled: J.settled});
/** Gastos repartidos: personas del diario y su peso, cuánto ha puesto cada una, cuánto le toca y quién paga a quién. */
function splitCard(J, all) {
  const people = peopleOf(J), B = splitOf(J, all);
  return html`<h2 id="repartir">${t('split.title')} ${hq('gastos.repartir')}${ans(people.length < 2 ? '' : B.transfers.length ? t('fold.a.debts', {n: B.transfers.length}) : '✅')}</h2>
  <div class="row"><div class="wide-field"><label for="splitPeople">${t('split.people')}</label><input id="splitPeople" data-ch="splitPeople" value="${people.join(', ')}" placeholder="${t('split.peoplePh')}"></div></div>
  ${people.length < 2 ? html`<p class="small muted">${t('split.need')}</p>` : html`
  <div class="scroll"><table class="stack"><thead><tr><th>${t('split.th.who')}</th><th class="n">${t('split.th.weight')}</th><th class="n">${t('split.th.paid')}</th><th class="n">${t('split.th.share')}</th><th class="n">${t('split.th.net')}</th></tr></thead><tbody>
  ${people.map(p => { const x = B.per[p]; return html`<tr><td>${p}</td>
    <td class="n"><input class="w-num" ${NUM_INPUT} data-ch="splitW" data-p="${p}" value="${fmt(weightOf(J.weights, p), 1)}" aria-label="${t('split.weightOf', {p})}"></td>
    <td class="n">${eur(x.paid)}</td><td class="n">${eur(x.share)}</td><td class="n ${x.net < -0.005 ? 'bad' : x.net > 0.005 ? 'ok' : ''}">${eur(x.net)}</td></tr>`; })}
  </tbody></table></div>
  ${B.transfers.length ? html`<ul class="checks">${B.transfers.map(x => html`<li>💸 ${t('split.pay', {from: x.from, to: x.to, v: eur(x.eur, 2)})}
    <button class="sm" data-act="splitDone" data-from="${x.from}" data-to="${x.to}" data-eur="${x.eur}">✓ ${t('split.done')}</button></li>`)}</ul>` : html`<p class="small">${t('split.even')}</p>`}
  ${(J.settled || []).length ? html`<details class="small"><summary>${t('split.settled', {n: J.settled.length})}</summary><ul class="checks">${J.settled.map((x, i) => html`<li>✓ ${fdate(x.date)} · ${t('split.pay', {from: x.from, to: x.to, v: eur(x.eur, 2)})}
    <button class="sm" data-act="splitUndo" data-i="${i}" aria-label="${t('split.undo')}">✕</button></li>`)}</ul></details>` : ''}
  <div class="row"><button class="sm" data-act="splitShare">📤 ${t('split.share')}</button></div>
  ${B.unassigned ? html`<form class="row tight" data-sub="splitAssign"><div class="wide-field"><label for="splitTo">${t('split.unassigned', {n: B.unassigned})}</label><select id="splitTo">${options(people.map(p => [p, p]))}</select></div><div><button class="sm">${t('split.assign')}</button></div></form>` : ''}`}`;
}
on('change', 'splitPeople', el => { journal().people = parsePeople(el.value); return commit(); });
on('change', 'splitW', el => { const J = journal(), w = toNum(el.value); J.weights = {...J.weights, [el.dataset.p]: w > 0 ? w : 1}; return commit(); });
// una transferencia hecha queda apuntada con su fecha y cuenta como pagada; ✕ la quita
on('click', 'splitDone', el => {
  const J = journal(), {from, to} = el.dataset, eur = +el.dataset.eur, people = peopleOf(J);
  if (!people.includes(from) || !people.includes(to) || !(eur > 0)) return;
  J.settled = [...J.settled || [], {from, to, eur, date: today()}];
  return commit();
});
on('click', 'splitUndo', el => { const J = journal(); J.settled = (J.settled || []).filter((_, i) => i !== +el.dataset.i); return commit(); });
on('click', 'splitShare', async () => {
  const J = journal(), people = peopleOf(J);
  const text = splitSummary(`${t('split.title')} · ${jName(J)}`, splitOf(J, entriesOf(J.id)), people, v => eur(v, 2), t);
  if (await shareText(text, t('split.title')) === 'copied') toast(t('split.copied'));
});
on('submit', 'splitAssign', () => {
  const J = journal(), people = peopleOf(J), to = $('#splitTo').value;
  entriesOf(J.id).filter(e => e.kind !== 'ingreso' && !people.includes(e.by)).forEach(e => { e.by = to; });
  return commit();
});
on('click', 'photoSee', async el => {
  const p = await getPhoto(el.dataset.id), e = S.expenses.find(x => x.id === el.dataset.id);
  if (p) showPhoto(p, `${e?.date || ''} · ${fmt(e?.amount, 2)} ${e?.cur || ''}`); else toast(t('doc.photo.none'));
});
on('click', 'expDel', async el => { if (!sure()) return; S.expenses = S.expenses.filter(x => x.id !== el.dataset.id); await delPhoto(el.dataset.id); return commit(); });
on('click', 'csvCopy', async () => {
  const csv = ownCsv(entriesOf(journal().id));
  try { await navigator.clipboard.writeText(csv); toast(t('exp.csv.ok')); } catch { toast(t('exp.csv.fail')); }
});
on('change', 'impFile', async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const table = await readTable(f.name, await f.arrayBuffer());
    if (!table.length) throw new Error(t('exp.imp.empty'));
    imp = {name: f.name, ...prepare(table)};
  } catch (e) { toast(t('exp.imp.fail', {why: e.message})); }
  el.value = '';
  return commit();
});
on('change', 'impMap', el => { if (el.value === '') delete imp.map[el.dataset.k]; else imp.map[el.dataset.k] = +el.value; return commit(); });
on('click', 'impCancel', () => { imp = null; return commit(); });
on('click', 'impGo', async () => {
  const {entries, newCats} = toEntries(imp.rows, imp.map, impCtx(S.settings));
  const keys = Object.fromEntries(newCats.map(n => [n, addCat(S.settings, 'gasto', n)]));
  for (const e of entries) {
    const cat = keys[e.cat] || e.cat;
    await addExpense({...e, cat, notes: e.kind === 'ingreso' && !cat && e.catName ? `${e.catName}. ${e.notes}` : e.notes});
  }
  toast(t('exp.imp.done', {n: entries.length, j: jName(journal())}));
  imp = null;
  return commit();
});
