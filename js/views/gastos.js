// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, currencies, journal, journalScn, startCountry, cname, ccur, fxRate, val} from '../model.js';
import {readTable, prepare, toEntries, FIELD_NAMES, OWN_COLUMNS} from '../importer.js';
import {colName} from '../xlsx.js';
import {INCOME_CATS, PAY, SLEEP, money, expenseCats, catName, entriesOf, daysOf, dayFromExpense, bumpOdo, daily, forecast, planLifePerDay, FUEL_CAT} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {dayRates} from '../online.js';
import {calcCard} from '../fxcalc.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {compute} from '../calc.js';
import {kpi, countryOptions, options, fullOptions} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, fdate, list, today, uid, toast, here, shortName, geoUrl} from '../util.js';
import {eur, paid} from '../money.js';


/** De qué sale la previsión: cada parte con su cifra y su fuente. */
function forecastLine({life, fuel, oneOff}) {
  const how = fuel.km && fuel.l100 != null && fuel.price != null ? t('exp.fc.fuelHow', {km: fmt(fuel.km), l100: fmt(fuel.l100, 1),
    l100src: fuel.realL100 ? t('exp.fc.real') : t('exp.fc.plan'), price: eur(fuel.price, 2), pricesrc: fuel.paidPrice ? t('exp.fc.paid') : t('exp.fc.plan')}) : t('exp.fc.fuelPlan');
  return html`<p class="small muted">${t('exp.fc', {life: eur(life.forecast), fuel: eur(fuel.forecast), how, oneOff: eur(oneOff.forecast)})}</p>`;
}

export function view() {
  const J = journal(), st = S.settings, sc = journalScn(J), R = compute(sc);
  const all = entriesOf(J.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const ex = all.filter(e => e.kind !== 'ingreso');
  const D = daysOf(J.id), g = forecast(daily(all, D), R, all, realConsumption(all, D)), byCat = {}, M = money(all, st.budget);
  ex.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + (+e.eur || 0); });
  const ECATS = expenseCats(st), custom = Object.entries(st.customCats || {});
  const country = all[0]?.country || daysOf(J.id).at(-1)?.country || startCountry(sc);
  return html`<h1>${t('exp.title')} <span class="small muted">· ${J.name}</span></h1>
  <div class="kpis">
    ${kpi(eur(g.spent), t('exp.k.spent', {n: ex.length}))}${kpi(eur(g.lifePerDay), t('exp.k.perDay', {n: g.days}))}
    ${kpi(eur(planLifePerDay(R)), t('hoy.avg.plan'))}${kpi(eur(g.total), t('exp.k.forecast'))}
    ${kpi(eur(g.total - R.total), t('exp.k.dev'))}${M.earned ? kpi(eur(M.balance), t('exp.k.balance', {v: eur(M.earned)})) : ''}
    ${M.left != null ? kpi(eur(M.left), t('exp.k.left')) : ''}
    ${hq('gastos.cifras', true)}
  </div>
  ${g.days ? forecastLine(g) : ''}
  <form id="exf" class="card" data-sub="expense">${hq('gastos.apuntar', true)}<div class="row">
    <div><label for="e_date">${t('hoy.date')}</label><input type="date" id="e_date" value="${today()}" required></div>
    <div><label for="e_cat">${t('hoy.th.cat')}</label><select id="e_cat"><optgroup label="${t('kind.gasto')}">${options(Object.entries(ECATS))}</optgroup><optgroup label="${t('kind.ingreso')}">${options(Object.entries(INCOME_CATS))}</optgroup></select></div>
    <div><label for="e_amt">${t('hoy.amount')}</label><input type="number" step="0.01" inputmode="decimal" id="e_amt" required data-in="conv" data-conv="amt"></div>
    <div><label for="e_cur">${t('hoy.cur')}</label><select id="e_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), ccur(country))}</select></div>
    <div><label for="e_c">${t('hoy.country')}</label><select id="e_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
    <div><label for="e_pay">${t('hoy.pay')}</label><select id="e_pay">${options(Object.entries(PAY))}</select></div>
    <div><label for="e_city">${t('hoy.city')}</label><input id="e_city"></div>
    <div><label for="e_rate">${t('hoy.rate')}</label><input type="number" step="0.0001" id="e_rate" placeholder="${t('hoy.auto')}" data-in="conv" data-conv="rate"></div>
    <div><label for="e_odo">${t('exp.odo')}</label><input type="number" inputmode="numeric" id="e_odo" placeholder="${t('exp.optional')}"></div>
    <div><label for="e_sleep">${t('exp.sleep')}</label><select id="e_sleep">${options([['', t('u.no')], ...Object.entries(SLEEP)])}</select></div>
    <div class="wide-field"><label for="e_n">${t('j.x.notes')}</label><input id="e_n"></div>
  </div>
  <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span><button type="button" class="sm" data-act="calcFrom">🧮 ${t('hoy.calcBtn')}</button></div>
  <details class="fx"><summary class="small">⛽ ${t('exp.refuel')} ${hq('gastos.repostaje')}</summary><div class="row">
    <div><label for="e_l">${t('j.x.liters')}</label><input type="number" step="0.1" inputmode="decimal" id="e_l"></div>
    <div><label for="e_full">${t('hoy.full')}</label><select id="e_full">${fullOptions()}</select></div>
    <div><label for="e_ter">${t('hoy.terrain')}</label><select id="e_ter">${options([['', t('hoy.terrain.mix')], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
  </div></details>
  <div class="btns">
    <label class="btn" for="e_photo">📷 ${t('hoy.ticket')}</label><input type="file" id="e_photo" accept="image/*" capture="environment" data-ch="photoPick" hidden>
    <label class="btn"><input type="checkbox" id="e_loc"> 📍 ${t('hoy.locHere')}</label>
    <button class="pri">${t('exp.add')}</button>
  </div><span id="e_ph" class="small muted">${pending ? '✓ ' + t('exp.photoReady') : ''}</span></form>
  ${calcCard(country, 'gastos.calc')}
  <details class="card"><summary class="small">${t('exp.own', {n: custom.length})} ${hq('gastos.partidas')}</summary>
    <div class="btns"><input id="cc_name" placeholder="${t('exp.ownEg')}"><button class="sm" data-act="catAdd">${t('exp.addCat')}</button></div>
    ${custom.length ? html`<p class="small">${custom.map(([k, n]) => html`${n} <button class="sm" data-act="catDel" data-k="${k}" aria-label="${t('exp.delCat')}">✕</button> `)}</p>` : ''}
  </details>
  <h2>${t('exp.vs')} <span class="small muted">· ${shortName(sc.name)}</span> ${hq('gastos.real')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.th.cat')}</th><th class="n">${t('exp.th.real')}</th><th class="n">${t('exp.th.plan')}</th><th class="n">${t('exp.th.realDay')}</th><th class="n">${t('hoy.th.plan')}</th></tr></thead><tbody>
  ${Object.keys(ECATS).filter(k => byCat[k] || R.cost[k]).map(k => html`<tr><td>${ECATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k]) : '—'}</td>
    <td class="n">${g.days ? eur(g.cats[k] || 0, 2) : '—'}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>
  <h2>${t('exp.entries', {n: all.length})} ${hq('gastos.apuntes')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th>${t('hoy.th.cat')}</th><th class="n">${t('hoy.amount')}</th><th>${t('hoy.country')}</th><th>${t('hoy.pay')}</th><th>${t('exp.th.notes')}</th></tr></thead><tbody>
  ${all.slice(0, shown).map(e => html`<tr class="${e.kind === 'ingreso' ? 'inc' : ''}"><td><span class="tt">${fdate(e.date, 'num')}</span><button class="sm" data-act="expDel" data-id="${e.id}" aria-label="${t('hoy.del')}">✕</button></td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}</td><td class="n">${paid(e)}</td><td>${cname(e.country)} ${e.city || ''}</td><td>${PAY[e.pay] || ''}</td>
    <td class="wide">${e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}" aria-label="${t('exp.seePhoto')}">📷</button> ` : ''}${e.lat != null ? html`<a href="${geoUrl(e)}">📍</a> ` : ''}${e.notes || ''}${e.cur !== 'EUR' ? html`<span class="small muted"> · ${t('exp.rate', {v: fmt(e.rate, 4)})} ${RATE_KEY[e.rateKind] ? t(`exp.rk.${RATE_KEY[e.rateKind]}`) : ''}</span>` : ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}${e.odo ? ` · ${fmt(e.odo)} km${e.full === false ? ' ' + t('exp.notFull') : ''}` : ''}</td></tr>`)}
  </tbody></table></div>
  ${all.length > shown ? html`<div class="btns"><button class="sm" data-act="expMore">${t('exp.more', {n: Math.min(PAGE, all.length - shown), left: all.length - shown})}</button></div>` : ''}
  <div class="blk"><div class="btns"><button class="sm" data-act="csvCopy">${t('exp.csv')}</button><label class="btn" for="csvin">${t('exp.import')}</label><input type="file" id="csvin" data-ch="impFile" accept=".csv,.xlsx,text/csv" hidden>${hq('gastos.importar')}</div>
  ${imp ? importCard(st) : html`<p class="small muted">${t('exp.import.note')}</p>`}</div>`;
}

/** Apuntes que se pintan: los más recientes primero, de PAGE en PAGE. Pintar miles de filas a la vez
 * tardaba segundos en un móvil medio (sobre todo la maquetación); los totales siempre cuentan todos. */
const PAGE = 100;
let shown = PAGE;
on('click', 'expMore', () => { shown += PAGE; render(); });

/** Archivo leído y pendiente de confirmar: {name, header, rows, map}. */
let imp = null;
const impCtx = st => ({countries: DB.countries, cats: expenseCats(st), income: INCOME_CATS, defCur: 'EUR'});

/** Vista previa de la importación con el reparto de columnas editable. */
function importCard(st) {
  const {entries, newCats, skipped} = toEntries(imp.rows, imp.map, impCtx(st));
  const cols = [['', '—'], ...imp.header.map((h, i) => [String(i), `${colName(i)} · ${h}`])];
  return html`<div class="card"><h3>${t('exp.imp.title', {file: imp.name, j: journal().name})}</h3>
    <div class="mgrid">${Object.entries(FIELD_NAMES).map(([k, n]) => html`<div><label for="imp_${k}">${n}</label><select id="imp_${k}" data-ch="impMap" data-k="${k}">${options(cols, imp.map[k] != null ? String(imp.map[k]) : '')}</select></div>`)}</div>
    <p class="small">${t('exp.imp.ready', {n: entries.length})}${skipped ? t('exp.imp.skipped', {n: skipped}) : ''}${newCats.length ? t('exp.imp.newCats', {list: list(newCats)}) : ''}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th>${t('hoy.th.cat')}</th><th class="n">${t('hoy.amount')}</th><th>${t('hoy.country')}</th><th>${t('j.th.note')}</th></tr></thead><tbody>
    ${entries.slice(0, 5).map(e => html`<tr><td>${e.date}</td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${e.catName || '—'}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td>${e.country ? cname(e.country) : '—'}</td><td class="wide">${e.notes}</td></tr>`)}
    </tbody></table></div>
    <div class="btns"><button class="pri" data-act="impGo" ${entries.length ? '' : 'disabled'}>${t('exp.imp.go', {n: entries.length})}</button><button data-act="impCancel">${t('u.cancel')}</button></div></div>`;
}

/** Origen del cambio de cada gasto (rateKind, guardado en los apuntes) → su texto en locales/ (exp.rk.*). */
const CATS_FALLBACK = () => expenseCats(S.settings).imprevistos;
const RATE_KEY = {propio: 'own', 'del día': 'day', paralelo: 'parallel', pendiente: 'pending'}; // i18n: no (identificadores guardados)
/** Foto elegida para el próximo gasto. */
let pending = null;

/**
 * Cambio para un gasto: el tuyo si lo pones; el paralelo si usas ese modo y el país lo tiene;
 * si hay conexión, el del día de la fecha del gasto; si no, el guardado (y se corrige luego).
 */
const dayCache = {};
const cachedDayRates = date => (dayCache[date] ??= dayRates(date));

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

/** Apunte nuevo (gasto o ingreso, según la partida) en el diario activo. */
export async function addExpense({date, country, city, cat, amount, cur, rate, liters, odo, full, terrain, notes, pay, pos, kind, sleep}, photo = null) {
  const r = await rateFor({date, country, cur, rate});
  const income = kind === 'ingreso' || !!INCOME_CATS[cat];
  const known = income ? INCOME_CATS : expenseCats(S.settings);
  const e = {id: uid(), journal: journal().id, kind: income ? 'ingreso' : 'gasto', date, country, city,
    cat: known[cat] ? cat : income ? 'otros_ing' : 'imprevistos', amount, cur, rate: r.rate, rateKind: r.rateKind,
    eur: r.rate ? amount / r.rate : null, liters: liters || null, notes, photo: !!photo, pay: PAY[pay] ? pay : null, ...(pos || {})};
  if (odo) e.odo = odo;
  // «lleno» se guarda en todo repostaje, también sin km: el consumo usa entonces el km de esa noche (consumo.js)
  if (e.cat === FUEL_CAT) Object.assign(e, {full: full === true, terrain: terrain || null});
  if (sleep) e.sleep = sleep;
  // el diario recibe el cuentakilómetros y la noche (camping, área…) sin apuntarlo dos veces
  dayFromExpense(S.days, {journal: e.journal, date, country, odo, sleep, place: city, lat: e.lat, lon: e.lon});
  // el cuentakilómetros del repostaje alimenta el mantenimiento si es más reciente
  bumpOdo(odo, date);
  if (photo) await putPhoto(e.id, photo);
  S.expenses.push(e);
}
on('submit', 'expense', async () => {
  const pos = $('#e_loc').checked ? await here() : null;
  await addExpense({date: $('#e_date').value, country: $('#e_c').value, city: $('#e_city').value, cat: $('#e_cat').value, amount: +$('#e_amt').value,
    cur: $('#e_cur').value, rate: +$('#e_rate').value || null, liters: +$('#e_l').value || null, pay: $('#e_pay').value, pos,
    odo: +$('#e_odo').value || null, sleep: $('#e_sleep').value || null, full: $('#e_full').value === '1', terrain: $('#e_ter').value, notes: $('#e_n').value}, pending);
  pending = null;
  const toDiary = $('#e_odo').value || $('#e_sleep').value ? ' ' + t('exp.toDiary') : '';
  toast((INCOME_CATS[$('#e_cat').value] ? t('exp.incAdded') : t('exp.expAdded')) + toDiary);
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
on('click', 'csvCopy', async () => {
  const csv = [OWN_COLUMNS.join(';'), ...entriesOf(journal().id).map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, (e.notes || '').replace(/;/g, ','), e.kind, e.pay || ''].join(';'))].join('\n');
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
  S.settings.customCats ??= {};
  const keys = Object.fromEntries(newCats.map(n => { const k = 'u_' + uid(); S.settings.customCats[k] = n; return [n, k]; }));
  for (const e of entries) {
    const cat = keys[e.cat] || e.cat;
    await addExpense({...e, cat, notes: e.kind === 'ingreso' && !INCOME_CATS[cat] && e.catName ? `${e.catName}. ${e.notes}` : e.notes});
  }
  toast(t('exp.imp.done', {n: entries.length, j: journal().name}));
  imp = null;
  return commit();
});

/* ---------- Partidas propias ---------- */
on('click', 'catAdd', () => {
  const name = $('#cc_name').value.trim(); if (!name) return;
  S.settings.customCats ??= {};
  S.settings.customCats['u_' + uid()] = name;
  return commit();
});
on('click', 'catDel', el => {
  const k = el.dataset.k, used = S.expenses.filter(e => e.cat === k).length;
  if (used && !confirm(t('exp.delCat.confirm', {name: S.settings.customCats[k], n: used, to: CATS_FALLBACK()}))) return;
  S.expenses.forEach(e => { if (e.cat === k) e.cat = 'imprevistos'; });
  delete S.settings.customCats[k];
  return commit();
});
