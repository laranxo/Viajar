// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html, tmd} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, currencies, journal, jName, journalScn, startCountry, cname, ccur, fxRate, val} from '../model.js';
import {readTable, prepare, toEntries, FIELD_NAMES, OWN_COLUMNS} from '../importer.js';
import {colName} from '../xlsx.js';
import {PAY, SLEEP, money, entriesOf, daysOf, dayFromExpense, bumpOdo, daily, forecast, planLifePerDay, FUEL_CAT} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {catsOf, expenseCats, incomeCats, kindOfCat, kindOfEntry, catName, addCat} from '../cats.js';
import {catsLink} from '../catsui.js';
import {dayRates} from '../online.js';
import {calcCard} from '../fxcalc.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {compute} from '../calc.js';
import {kpi, countryOptions, options, fullOptions, NUM_INPUT, paged} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, fdate, list, today, uid, toast, here, shortName, geoUrl, toNum, shareText} from '../util.js';
import {eur, paid} from '../money.js';
import {peopleOf, parsePeople, balances, lastPayer, weightOf, splitSummary} from '../split.js';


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
  const country = all[0]?.country || daysOf(J.id).at(-1)?.country || startCountry(sc);
  return html`<h1>${t('exp.title')} <span class="small muted">· ${jName(J)}</span></h1>
  <div class="kpis">
    ${kpi(eur(g.spent), t('exp.k.spent', {n: ex.length}))}${kpi(eur(g.lifePerDay), t('exp.k.perDay', {n: g.days}))}
    ${kpi(eur(planLifePerDay(R)), t('hoy.avg.plan'))}${kpi(g.ready ? eur(g.total) : '—', t('exp.k.forecast'))}
    ${kpi(g.ready ? eur(g.total - R.total) : '—', t('exp.k.dev'))}${M.earned ? kpi(eur(M.balance), t('exp.k.balance', {v: eur(M.earned)})) : ''}
    ${M.left != null ? kpi(eur(M.left), t('exp.k.left')) : ''}
    ${hq('gastos.cifras', true)}
  </div>
  ${g.ready ? forecastLine(g) : ''}
  <form id="exf" class="card" data-sub="expense">${hq('gastos.apuntar', true)}<div class="row">
    <div><label for="e_date">${t('hoy.date')}</label><input type="date" id="e_date" value="${today()}" required></div>
    <div><label for="e_cat">${t('hoy.th.cat')}</label><select id="e_cat"><optgroup label="${t('kind.gasto')}">${options(Object.entries(expenseCats(st, {pick: true})))}</optgroup><optgroup label="${t('kind.ingreso')}">${options(Object.entries(incomeCats(st, {pick: true})))}</optgroup></select></div>
    <div><label for="e_amt">${t('hoy.amount')}</label><input ${NUM_INPUT} id="e_amt" required data-in="conv" data-conv="amt"></div>
    <div><label for="e_cur">${t('hoy.cur')}</label><select id="e_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), ccur(country))}</select></div>
    <div><label for="e_c">${t('hoy.country')}</label><select id="e_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
    <div><label for="e_pay">${t('hoy.pay')}</label><select id="e_pay">${options(Object.entries(PAY))}</select></div>
    <div><label for="e_city">${t('hoy.city')}</label><input id="e_city"></div>
    <div><label for="e_rate">${t('hoy.rate')}</label><input ${NUM_INPUT} id="e_rate" placeholder="${t('hoy.auto')}" data-in="conv" data-conv="rate"></div>
    <div><label for="e_odo">${t('exp.odo')}</label><input type="number" inputmode="numeric" id="e_odo" placeholder="${t('exp.optional')}"></div>
    <div><label for="e_sleep">${t('exp.sleep')}</label><select id="e_sleep">${options([['', t('u.no')], ...Object.entries(SLEEP)])}</select></div>
    ${payerFields('e', peopleOf(J), all)}
    <div class="wide-field"><label for="e_n">${t('j.x.notes')}</label><input id="e_n"></div>
  </div>
  <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span><button type="button" class="sm" data-act="calcFrom">🧮 ${t('hoy.calcBtn')}</button></div>
  <details class="fx"><summary class="small">⛽ ${t('exp.refuel')} ${hq('gastos.repostaje')}</summary><div class="row">
    <div><label for="e_l">${t('j.x.liters')}</label><input ${NUM_INPUT} id="e_l"></div>
    <div><label for="e_full">${t('hoy.full')}</label><select id="e_full">${fullOptions()}</select></div>
    <div><label for="e_ter">${t('hoy.terrain')}</label><select id="e_ter">${options([['', t('hoy.terrain.mix')], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
  </div></details>
  <div class="btns">
    <label class="btn" for="e_photo">📷 ${t('hoy.ticket')}</label><input type="file" id="e_photo" accept="image/*" capture="environment" data-ch="photoPick" hidden>
    <label class="btn"><input type="checkbox" id="e_loc"> 📍 ${t('hoy.locHere')}</label>
    <button class="pri">${t('exp.add')}</button>
  </div><span id="e_ph" class="small muted">${pending ? '✓ ' + t('exp.photoReady') : ''}</span></form>
  ${calcCard(country, 'gastos.calc')}
  <div class="btns">${catsLink()}${hq('gastos.partidas')}</div>
  <h2>${t('exp.vs')} <span class="small muted">· ${shortName(sc.name)}</span> ${hq('gastos.real')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.th.cat')}</th><th class="n">${t('exp.th.real')}</th><th class="n">${t('exp.th.plan')}</th><th class="n">${t('exp.th.realDay')}</th><th class="n">${t('hoy.th.plan')}</th></tr></thead><tbody>
  ${Object.keys(ECATS).filter(k => byCat[k] || R.cost[k]).map(k => html`<tr><td>${ECATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k]) : '—'}</td>
    <td class="n">${g.days ? eur(g.cats[k] || 0, 2) : '—'}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>
  ${splitCard(J, all)}
  <h2>${t('exp.entries', {n: all.length})} ${hq('gastos.apuntes')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th>${t('hoy.th.cat')}</th><th class="n">${t('hoy.amount')}</th><th>${t('hoy.country')}</th><th>${t('hoy.pay')}</th><th>${t('exp.th.notes')}</th></tr></thead><tbody>
  ${pg.rows.map(e => html`<tr class="${e.kind === 'ingreso' ? 'inc' : ''}"><td><span class="tt">${fdate(e.date, 'num')}</span><button class="sm" data-act="expDel" data-id="${e.id}" aria-label="${t('hoy.del')}">✕</button></td><td>${catCell(e, st)}</td><td class="n">${paid(e)}</td><td>${cname(e.country)} ${e.city || ''}</td><td>${PAY[e.pay] || ''}</td>
    <td class="wide">${e.by ? html`<span class="small">${e.for?.length ? t('split.paidFor', {by: e.by, for: list(e.for)}) : t('split.paid', {by: e.by})}</span> ` : ''}${e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}" aria-label="${t('exp.seePhoto')}">📷</button> ` : ''}${e.lat != null ? html`<a href="${geoUrl(e)}">📍</a> ` : ''}${e.notes || ''}${e.cur !== 'EUR' ? html`<span class="small muted"> · ${t('exp.rate', {v: fmt(e.rate, 4)})} ${RATE_KEY[e.rateKind] ? t(`exp.rk.${RATE_KEY[e.rateKind]}`) : ''}</span>` : ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}${e.odo ? ` · ${fmt(e.odo)} km${e.full === false ? ' ' + t('exp.notFull') : ''}` : ''}</td></tr>`)}
  </tbody></table></div>
  ${pg.more}
  <div class="blk"><div class="btns"><button class="sm" data-act="csvCopy">${t('exp.csv')}</button><label class="btn" for="csvin">${t('exp.import')}</label><input type="file" id="csvin" data-ch="impFile" accept=".csv,.xlsx,text/csv" hidden>${hq('gastos.importar')}</div>
  ${imp ? importCard(st) : html`<div class="small muted note">${tmd('exp.import.note')}</div>`}</div>`;
}

/** Archivo leído y pendiente de confirmar: {name, header, rows, map}. */
let imp = null;
const impCtx = st => ({countries: DB.countries, cats: expenseCats(st), income: incomeCats(st), defCur: 'EUR'});

/** Apunte cuya partida se está cambiando (✎ en la lista). */
let catEdit = null;
const catCell = (e, st) => catEdit === e.id
  ? html`<select data-ch="expCat" data-id="${e.id}" aria-label="${t('hoy.th.cat')}">${options(Object.entries(catsOf(st, kindOfEntry(e), {pick: true, keep: e.cat})), e.cat)}</select>`
  : html`${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)} <button class="sm" data-act="expCatEdit" data-id="${e.id}" aria-label="${t('exp.catEdit')}">✎</button>`;
on('click', 'expCatEdit', el => { catEdit = el.dataset.id; render(); });
on('change', 'expCat', el => {
  const e = S.expenses.find(x => x.id === el.dataset.id);
  if (e) e.cat = el.value;
  catEdit = null;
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
    ${entries.slice(0, 5).map(e => html`<tr><td>${e.date}</td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${e.catName || '—'}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td>${e.country ? cname(e.country) : '—'}</td><td class="wide">${e.notes}</td></tr>`)}
    </tbody></table></div>
    <div class="btns"><button class="pri" data-act="impGo" ${entries.length ? '' : 'disabled'}>${t('exp.imp.go', {n: entries.length})}</button><button data-act="impCancel">${t('u.cancel')}</button></div></div>`;
}

/** Origen del cambio de cada gasto (rateKind, guardado en los apuntes) → su texto en locales/ (exp.rk.*). */
const RATE_KEY = {propio: 'own', 'del día': 'day', paralelo: 'parallel', pendiente: 'pending'}; // i18n: no (identificadores guardados)
/** Foto elegida para el próximo gasto. */
let pending = null;

const dayCache = {};
const cachedDayRates = date => (dayCache[date] ??= dayRates(date));
/**
 * Cambio para un gasto: el tuyo si lo pones; el paralelo si usas ese modo y el país lo tiene;
 * si hay conexión, el del día de la fecha del gasto; si no, el guardado (y se corrige luego).
 */
export async function rateFor({date, country, cur, rate}, online = navigator.onLine, fetchDay = cachedDayRates) {
  if (cur === 'EUR') return {rate: 1, rateKind: 'propio'};
  if (rate) return {rate, rateKind: 'propio'};
  if (S.settings.fxMode === 'paralelo' && country && val(country + '.economia.fx_paralelo')) return {rate: fxRate(cur, country), rateKind: 'paralelo'};
  if (online) {
    const day = await Promise.race([fetchDay(date), new Promise(r => setTimeout(() => r(null), 6000))]);
    if (day?.[cur]) return {rate: day[cur], rateKind: 'del día'}; // i18n: no (identificador guardado)
  }
  return {rate: fxRate(cur, country), rateKind: 'pendiente'};
}

/** Apunte nuevo (gasto o ingreso, según la partida) en el diario activo. Devuelve el apunte. */
export async function addExpense({date, country, city, cat, amount, cur, rate, liters, odo, full, terrain, notes, pay, pos, kind, sleep, by, forWhom}, photo = null) {
  const r = await rateFor({date, country, cur, rate});
  const income = kind === 'ingreso' || kindOfCat(S.settings, cat) === 'ingreso';
  const known = catsOf(S.settings, income ? 'ingreso' : 'gasto');
  const e = {id: uid(), journal: journal().id, kind: income ? 'ingreso' : 'gasto', date, country, city,
    cat: known[cat] ? cat : income ? 'otros_ing' : 'imprevistos', amount, cur, rate: r.rate, rateKind: r.rateKind,
    eur: r.rate ? amount / r.rate : null, liters: liters || null, notes, photo: !!photo, pay: PAY[pay] ? pay : null, ...(pos || {})};
  if (odo) e.odo = odo;
  // «lleno» se guarda en todo repostaje, también sin km: el consumo usa entonces el km de esa noche (consumo.js)
  if (e.cat === FUEL_CAT) Object.assign(e, {full: full === true, terrain: terrain || null});
  if (sleep) e.sleep = sleep;
  if (by) e.by = by; // gastos repartidos (js/split.js): quién pagó y, si no es de todos, para quién
  if (forWhom) e.for = [forWhom];
  // el diario recibe el cuentakilómetros y la noche (camping, área…) sin apuntarlo dos veces
  dayFromExpense(S.days, {journal: e.journal, date, country, odo, sleep, place: city, lat: e.lat, lon: e.lon});
  // el cuentakilómetros del repostaje alimenta el mantenimiento si es más reciente
  bumpOdo(odo, date);
  if (photo) await putPhoto(e.id, photo);
  S.expenses.push(e);
  return e;
}
/** «Pagó» y «Para» del formulario (pre: e en Gastos, q en Hoy), solo si el diario tiene dos personas o más. */
export function payerFields(pre, people, entries) {
  if (people.length < 2) return '';
  return html`<div><label for="${pre}_by">${t('split.by')}</label><select id="${pre}_by">${options(people.map(p => [p, p]), lastPayer(entries, people))}</select></div>
    <div><label for="${pre}_for">${t('split.for')}</label><select id="${pre}_for">${options([['', t('split.all')], ...people.map(p => [p, t('split.only', {name: p})])])}</select></div>`;
}
/** Pagador y destinatario leídos del formulario. */
export const payerOf = pre => ({by: $(`#${pre}_by`)?.value || null, forWhom: $(`#${pre}_for`)?.value || null});

/** Cuentas del diario: con el peso de cada uno y las transferencias ya hechas. */
const splitOf = (J, all) => balances(all, peopleOf(J), {weights: J.weights, settled: J.settled});
/** Gastos repartidos: personas del diario y su peso, cuánto ha puesto cada una, cuánto le toca y quién paga a quién. */
function splitCard(J, all) {
  const people = peopleOf(J), B = splitOf(J, all);
  return html`<h2 id="repartir">${t('split.title')} ${hq('gastos.repartir')}</h2>
  <div class="row"><div class="wide-field"><label for="splitPeople">${t('split.people')}</label><input id="splitPeople" data-ch="splitPeople" value="${people.join(', ')}" placeholder="${t('split.peoplePh')}"></div></div>
  ${people.length < 2 ? html`<p class="small muted">${t('split.need')}</p>` : html`
  <div class="scroll"><table class="stack"><thead><tr><th>${t('split.th.who')}</th><th class="n">${t('split.th.weight')}</th><th class="n">${t('split.th.paid')}</th><th class="n">${t('split.th.share')}</th><th class="n">${t('split.th.net')}</th></tr></thead><tbody>
  ${people.map(p => { const x = B.per[p]; return html`<tr><td>${p}</td>
    <td class="n"><input class="w-num" ${NUM_INPUT} data-ch="splitW" data-p="${p}" value="${fmt(weightOf(J.weights, p), 1)}" aria-label="${t('split.weightOf', {p})}"></td>
    <td class="n">${eur(x.paid)}</td><td class="n">${eur(x.share)}</td><td class="n ${x.net < -0.005 ? 'bad' : x.net > 0.005 ? 'ok' : ''}">${eur(x.net)}</td></tr>`; })}
  </tbody></table></div>
  ${B.transfers.length ? html`<ul class="checks">${B.transfers.map(x => html`<li>💸 ${t('split.pay', {from: x.from, to: x.to, v: eur(x.eur, 2)})}
    <button class="sm" data-act="splitDone" data-from="${x.from}" data-to="${x.to}" data-eur="${x.eur}">✓ ${t('split.done')}</button></li>`)}</ul>` : html`<p class="small">${t('split.even')}</p>`}
  ${(J.settled || []).length ? html`<details class="small"><summary>${t('split.settled', {n: J.settled.length})}</summary><ul class="checks">${J.settled.map((x, i) => html`<li>✓ ${fdate(x.date, 'num')} · ${t('split.pay', {from: x.from, to: x.to, v: eur(x.eur, 2)})}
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
on('submit', 'expense', async () => {
  const amount = toNum($('#e_amt').value); // admite «12,5» y «12.5» (C-02)
  if (!(amount > 0)) return toast(t('hoy.needAmount'));
  const pos = $('#e_loc').checked ? await here() : null;
  await addExpense({date: $('#e_date').value, country: $('#e_c').value, city: $('#e_city').value, cat: $('#e_cat').value, amount,
    cur: $('#e_cur').value, rate: toNum($('#e_rate').value) || null, liters: toNum($('#e_l').value) || null, pay: $('#e_pay').value, pos,
    odo: +$('#e_odo').value || null, sleep: $('#e_sleep').value || null, full: $('#e_full').value === '1', terrain: $('#e_ter').value, notes: $('#e_n').value, ...payerOf('e')}, pending);
  pending = null;
  const toDiary = $('#e_odo').value || $('#e_sleep').value ? ' ' + t('exp.toDiary') : '';
  toast((kindOfCat(S.settings, $('#e_cat').value) === 'ingreso' ? t('exp.incAdded') : t('exp.expAdded')) + toDiary);
  return commit();
});
on('change', 'photoPick', async el => {
  const f = el.files[0]; if (!f) return;
  try { pending = await compress(f); $('#e_ph').textContent = '✓ ' + t('exp.photoReady'); } catch { toast(t('doc.photo.fail')); }
});
on('click', 'photoSee', async el => {
  const p = await getPhoto(el.dataset.id), e = S.expenses.find(x => x.id === el.dataset.id);
  if (p) showPhoto(p, `${e?.date || ''} · ${fmt(e?.amount, 2)} ${e?.cur || ''}`); else toast(t('doc.photo.none'));
});
on('click', 'expDel', async el => { S.expenses = S.expenses.filter(x => x.id !== el.dataset.id); await delPhoto(el.dataset.id); return commit(); });
/**
 * Celda de CSV (RFC 4180): entre comillas si lleva «;», comillas o saltos de línea; un texto que empieza por = + - @
 * lleva delante «'» para que Excel no lo abra como fórmula (A-21). Los números van tal cual.
 */
export function csvCell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
on('click', 'csvCopy', async () => {
  const csv = [OWN_COLUMNS.join(';'), ...entriesOf(journal().id).map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, e.notes || '', e.kind, e.pay || ''].map(csvCell).join(';'))].join('\n');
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
