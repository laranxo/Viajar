// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, currencies, journal, journalScn, startCountry, cname, ccur, fxRate, val} from '../model.js';
import {readTable, prepare, toEntries, FIELD_NAMES, OWN_COLUMNS} from '../importer.js';
import {colName} from '../xlsx.js';
import {INCOME_CATS, PAY, SLEEP, money, expenseCats, catName, entriesOf, daysOf, dayFromExpense, bumpOdo, daily, averages} from '../journal.js';
import {dayRates} from '../online.js';
import {calcCard} from '../fxcalc.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {compute} from '../calc.js';
import {kpi, countryOptions, options} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, today, uid, toast, here, shortName} from '../util.js';
import {eur, paid} from '../money.js';


/** Gasto real, días de viaje, media diaria y previsión del total al ritmo real (rows: daily()). */
export function spending(rows, plannedDays) {
  const a = averages(rows);
  return {spent: a.eur, days: a.days, perDay: a.perDay, cats: a.cats, forecast: a.eur + a.perDay * Math.max(0, plannedDays - a.days)};
}

export function view() {
  const J = journal(), st = S.settings, sc = journalScn(J), R = compute(sc);
  const all = entriesOf(J.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const ex = all.filter(e => e.kind !== 'ingreso');
  const g = spending(daily(all, daysOf(J.id)), R.totalDays), byCat = {}, M = money(all, st.budget);
  ex.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + (+e.eur || 0); });
  const ECATS = expenseCats(st), custom = Object.entries(st.customCats || {});
  const country = all[0]?.country || daysOf(J.id).at(-1)?.country || startCountry(sc);
  return html`<h1>Gastos e ingresos <span class="small muted">· ${J.name}</span></h1>
  <div class="kpis">
    ${kpi(eur(g.spent), `gastado (${ex.length} apuntes)`)}${kpi(eur(g.perDay), `real por día (${g.days} días)`)}
    ${kpi(eur(R.total / R.totalDays), 'previsto por día')}${kpi(eur(g.forecast), 'previsión final al ritmo real')}
    ${kpi(eur(g.forecast - R.total), 'desviación prevista')}${M.earned ? kpi(eur(M.balance), `balance (ingresos ${eur(M.earned)})`) : ''}
    ${M.left != null ? kpi(eur(M.left), 'dinero restante') : ''}
    ${hq('gastos.cifras', true)}
  </div>
  <form id="exf" class="card" data-sub="expense">${hq('gastos.apuntar', true)}<div class="row">
    <div><label for="e_date">Fecha</label><input type="date" id="e_date" value="${today()}" required></div>
    <div><label for="e_cat">Partida</label><select id="e_cat"><optgroup label="Gastos">${options(Object.entries(ECATS))}</optgroup><optgroup label="Ingresos">${options(Object.entries(INCOME_CATS))}</optgroup></select></div>
    <div><label for="e_amt">Importe</label><input type="number" step="0.01" inputmode="decimal" id="e_amt" required data-in="conv" data-conv="amt"></div>
    <div><label for="e_cur">Moneda</label><select id="e_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), ccur(country))}</select></div>
    <div><label for="e_c">País</label><select id="e_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
    <div><label for="e_pay">Pago</label><select id="e_pay">${options(Object.entries(PAY))}</select></div>
    <div><label for="e_city">Ciudad o sitio</label><input id="e_city"></div>
    <div><label for="e_rate">Cambio (por 1 €)</label><input type="number" step="0.0001" id="e_rate" placeholder="automático" data-in="conv" data-conv="rate"></div>
    <div><label for="e_odo">Cuentakilómetros (km)</label><input type="number" inputmode="numeric" id="e_odo" placeholder="opcional"></div>
    <div><label for="e_sleep">Noche aquí</label><select id="e_sleep">${options([['', 'No'], ...Object.entries(SLEEP)])}</select></div>
    <div class="wide-field"><label for="e_n">Observaciones</label><input id="e_n"></div>
  </div>
  <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span><button type="button" class="sm" data-act="calcFrom">🧮 Calculadora</button></div>
  <details class="fx"><summary class="small">⛽ Datos del repostaje (para el consumo real) ${hq('gastos.repostaje')}</summary><div class="row">
    <div><label for="e_l">Litros</label><input type="number" step="0.1" inputmode="decimal" id="e_l"></div>
    <div><label for="e_full">¿Depósito lleno?</label><select id="e_full">${options([['1', 'Sí, lleno'], ['0', 'No']])}</select></div>
    <div><label for="e_ter">Terreno desde el último lleno</label><select id="e_ter">${options([['', 'Mezcla / no sé'], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
  </div></details>
  <div class="btns">
    <label class="btn" for="e_photo">📷 Ticket</label><input type="file" id="e_photo" accept="image/*" capture="environment" data-ch="photoPick" hidden>
    <label class="btn"><input type="checkbox" id="e_loc"> 📍 Ubicación</label>
    <button class="pri">Apuntar</button>
  </div><span id="e_ph" class="small muted">${pending ? '✓ foto lista' : ''}</span></form>
  ${calcCard(country, 'gastos.calc')}
  <details class="card"><summary class="small">Partidas propias (${custom.length}) ${hq('gastos.partidas')}</summary>
    <div class="btns"><input id="cc_name" placeholder="p. ej. Excursiones, Regalos"><button class="sm" data-act="catAdd">Añadir</button></div>
    ${custom.length ? html`<p class="small">${custom.map(([k, n]) => html`${n} <button class="sm" data-act="catDel" data-k="${k}" aria-label="Quitar partida">✕</button> `)}</p>` : ''}
  </details>
  <h2>Real frente a previsto <span class="small muted">· ${shortName(sc.name)}</span> ${hq('gastos.real')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Partida</th><th class="n">Real</th><th class="n">Previsto</th><th class="n">Real/día</th><th class="n">Previsto/día</th></tr></thead><tbody>
  ${Object.keys(ECATS).filter(k => byCat[k] || R.cost[k]).map(k => html`<tr><td>${ECATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k]) : '—'}</td>
    <td class="n">${g.days ? eur(g.cats[k] || 0, 2) : '—'}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>
  <h2>Apuntes (${all.length}) ${hq('gastos.apuntes')}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Partida</th><th class="n">Importe</th><th>País</th><th>Pago</th><th>Notas</th></tr></thead><tbody>
  ${all.slice(0, shown).map(e => html`<tr class="${e.kind === 'ingreso' ? 'inc' : ''}"><td><span class="tt">${e.date}</span><button class="sm" data-act="expDel" data-id="${e.id}" aria-label="Borrar apunte">✕</button></td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}</td><td class="n">${paid(e)}</td><td>${cname(e.country)} ${e.city || ''}</td><td>${PAY[e.pay] || ''}</td>
    <td class="wide">${e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}" aria-label="Ver foto del ticket">📷</button> ` : ''}${e.lat != null ? html`<a href="geo:${e.lat},${e.lon}?q=${e.lat},${e.lon}">📍</a> ` : ''}${e.notes || ''}${e.cur !== 'EUR' ? html`<span class="small muted"> · cambio ${fmt(e.rate, 4)} ${RATE_TXT[e.rateKind] || ''}</span>` : ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}${e.odo ? ` · ${fmt(e.odo)} km${e.full === false ? ' (no lleno)' : ''}` : ''}</td></tr>`)}
  </tbody></table></div>
  ${all.length > shown ? html`<div class="btns"><button class="sm" data-act="expMore">Ver ${Math.min(PAGE, all.length - shown)} más (quedan ${all.length - shown})</button></div>` : ''}
  <div class="btns"><button class="sm" data-act="csvCopy">Copiar en CSV</button><label class="btn" for="csvin">Importar Excel o CSV</label><input type="file" id="csvin" data-ch="impFile" accept=".csv,.xlsx,text/csv" hidden>${hq('gastos.importar')}</div>
  ${imp ? importCard(st) : html`<p class="small muted">Importar vale para tus Excel antiguos o lo exportado de TripCoin u otra app: se reconocen las columnas por su título (fecha, importe, moneda, partida, país, nota, pago...) y antes de importar puedes corregirlas. Para analizar en Excel, mejor «Exportar» en Diario.</p>`}`;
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
  return html`<div class="card"><h3>Importar «${imp.name}» al diario «${journal().name}»</h3>
    <div class="mgrid">${Object.entries(FIELD_NAMES).map(([k, n]) => html`<div><label for="imp_${k}">${n}</label><select id="imp_${k}" data-ch="impMap" data-k="${k}">${options(cols, imp.map[k] != null ? String(imp.map[k]) : '')}</select></div>`)}</div>
    <p class="small">${entries.length} apuntes listos${skipped ? `, ${skipped} filas sin fecha o importe se saltan` : ''}${newCats.length ? `; partidas nuevas que se crearán: ${newCats.join(', ')}` : ''}.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Partida</th><th class="n">Importe</th><th>País</th><th>Nota</th></tr></thead><tbody>
    ${entries.slice(0, 5).map(e => html`<tr><td>${e.date}</td><td>${e.kind === 'ingreso' ? '＋ ' : ''}${e.catName || '—'}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td>${e.country ? cname(e.country) : '—'}</td><td class="wide">${e.notes}</td></tr>`)}
    </tbody></table></div>
    <div class="btns"><button class="pri" data-act="impGo" ${entries.length ? '' : 'disabled'}>Importar ${entries.length}</button><button data-act="impCancel">Cancelar</button></div></div>`;
}

/** Origen del cambio de cada gasto. */
const RATE_TXT = {propio: '(tuyo)', 'del día': '(del día)', paralelo: '(paralelo)', pendiente: '(guardado; se pone el del día al tener conexión)'};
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
    if (day?.[cur]) return {rate: day[cur], rateKind: 'del día'};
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
  if (liters && odo) Object.assign(e, {full: full !== false, terrain: terrain || null});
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
  const toDiary = $('#e_odo').value || $('#e_sleep').value ? ' También en el diario.' : '';
  toast((INCOME_CATS[$('#e_cat').value] ? 'Ingreso apuntado.' : 'Gasto apuntado.') + toDiary);
  return commit();
});
on('change', 'photoPick', async el => {
  const f = el.files[0]; if (!f) return;
  try { pending = await compress(f); $('#e_ph').textContent = '✓ foto lista'; } catch { toast('No se pudo leer la foto.'); }
});
on('click', 'photoSee', async el => {
  const p = await getPhoto(el.dataset.id), e = S.expenses.find(x => x.id === el.dataset.id);
  if (p) showPhoto(p, `${e?.date || ''} · ${fmt(e?.amount, 2)} ${e?.cur || ''}`); else toast('Foto no encontrada en este móvil.');
});
on('click', 'expDel', async el => { S.expenses = S.expenses.filter(x => x.id !== el.dataset.id); await delPhoto(el.dataset.id); return commit(); });
on('click', 'csvCopy', async () => {
  const csv = [OWN_COLUMNS.join(';'), ...entriesOf(journal().id).map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, (e.notes || '').replace(/;/g, ','), e.kind, e.pay || ''].join(';'))].join('\n');
  try { await navigator.clipboard.writeText(csv); toast('CSV copiado.'); } catch { toast('No se pudo copiar.'); }
});
on('change', 'impFile', async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const table = await readTable(f.name, await f.arrayBuffer());
    if (!table.length) throw new Error('El archivo está vacío.');
    imp = {name: f.name, ...prepare(table)};
  } catch (e) { toast('No se pudo leer: ' + e.message); }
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
  toast(`${entries.length} apuntes importados en «${journal().name}».`);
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
  if (used && !confirm(`«${S.settings.customCats[k]}» tiene ${used} apuntes: pasarán a Imprevistos. ¿Quitarla?`)) return;
  S.expenses.forEach(e => { if (e.cat === k) e.cat = 'imprevistos'; });
  delete S.settings.customCats[k];
  return commit();
});
