// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html} from '../html.js';
import {S, CATS, TERRAINS, currencies, scn, cname, fxRate, val} from '../model.js';
import {dayRates} from '../online.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {compute} from '../calc.js';
import {kpi, countryOptions, options} from '../components.js';
import {on, commit} from '../events.js';
import {$, eur, fmt, sum, today, uid, toast} from '../util.js';


/** Gasto real por día, días transcurridos y previsión del total al ritmo real. */
export function spending(expenses, plannedDays) {
  const spent = sum(expenses.map(e => e.eur));
  const dates = expenses.map(e => e.date).filter(Boolean).sort();
  const days = dates.length ? Math.max(1, Math.round((new Date(dates.at(-1)) - new Date(dates[0])) / 864e5) + 1) : 0;
  const perDay = days ? spent / days : 0;
  return {spent, days, perDay, forecast: spent + perDay * Math.max(0, plannedDays - days)};
}

export function view() {
  const R = compute(scn()), ex = [...S.expenses].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const g = spending(ex, R.totalDays), byCat = {};
  ex.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + (+e.eur || 0); });
  return html`<h1>Gastos reales</h1>
  <div class="kpis">
    ${kpi(eur(g.spent), `gastado (${ex.length} apuntes)`)}${kpi(eur(g.perDay), `real por día (${g.days} días)`)}
    ${kpi(eur(R.total / R.totalDays), 'previsto por día')}${kpi(eur(g.forecast), 'previsión final al ritmo real')}
    ${kpi(eur(g.forecast - R.total), 'desviación prevista')}${S.settings.budget ? kpi(eur(S.settings.budget - g.spent), 'dinero restante') : ''}
  </div>
  <form id="exf" class="card" data-sub="expense"><div class="row">
    <div><label for="e_date">Fecha</label><input type="date" id="e_date" value="${today()}" required></div>
    <div><label for="e_c">País</label><select id="e_c">${countryOptions()}</select></div>
    <div><label for="e_city">Ciudad</label><input id="e_city"></div>
    <div><label for="e_cat">Categoría</label><select id="e_cat">${options(Object.entries(CATS))}</select></div>
    <div><label for="e_amt">Importe</label><input type="number" step="0.01" id="e_amt" required></div>
    <div><label for="e_cur">Moneda</label><select id="e_cur">${options(currencies().map(c => [c, c]))}</select></div>
    <div><label for="e_rate">Cambio (por 1 €, vacío = actual)</label><input type="number" step="0.0001" id="e_rate"></div>
    <div><label for="e_l">Litros (si es gasóleo)</label><input type="number" step="0.1" id="e_l"></div>
    <div><label for="e_odo">Km del cuentakilómetros</label><input type="number" inputmode="numeric" id="e_odo"></div>
    <div><label for="e_full">¿Depósito lleno?</label><select id="e_full">${options([['1', 'Sí, lleno'], ['0', 'No']])}</select></div>
    <div><label for="e_ter">Terreno desde el último lleno</label><select id="e_ter">${options([['', 'Mezcla / no sé'], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
    <div style="flex:1 1 200px"><label for="e_n">Observaciones</label><input id="e_n" style="width:100%"></div>
    <div><label class="btn" for="e_photo">📷 Foto del ticket</label><input type="file" id="e_photo" accept="image/*" capture="environment" data-ch="photoPick" hidden> <span id="e_ph" class="small muted">${pending ? '✓ foto lista' : ''}</span></div>
    <button class="pri">Apuntar</button>
  </div></form>
  <h2>Real frente a previsto</h2>
  <div class="scroll"><table><thead><tr><th>Categoría</th><th class="n">Real</th><th class="n">Previsto</th></tr></thead><tbody>
  ${Object.keys(CATS).map(k => html`<tr><td>${CATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${eur(R.cost[k])}</td></tr>`)}
  </tbody></table></div>
  <h2>Apuntes</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>País</th><th>Categoría</th><th class="n">Importe</th><th class="n">€</th><th>Notas</th></tr></thead><tbody>
  ${ex.map(e => html`<tr><td><span class="tt">${e.date}</span><button class="sm" data-act="expDel" data-id="${e.id}" aria-label="Borrar gasto">✕</button></td><td>${cname(e.country)} ${e.city || ''}</td><td>${CATS[e.cat] || e.cat}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td class="n">${eur(e.eur, 2)}</td><td class="wide">${e.photo ? html`<button class="sm" data-act="photoSee" data-id="${e.id}" aria-label="Ver foto del ticket">📷</button> ` : ''}${e.notes || ''}${e.cur !== 'EUR' ? html`<span class="small muted"> · cambio ${fmt(e.rate, 4)} ${RATE_TXT[e.rateKind] || ''}</span>` : ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}${e.odo ? ` · ${fmt(e.odo)} km${e.full === false ? ' (no lleno)' : ''}` : ''}</td></tr>`)}
  </tbody></table></div>
  <div class="row"><button data-act="csvCopy">Copiar en CSV</button><label class="btn" for="csvin">Importar CSV</label><input type="file" id="csvin" data-ch="csvImport" accept=".csv,text/csv" hidden></div>
  <p class="small muted">CSV: fecha;país(código);ciudad;categoría;importe;moneda;cambio;observaciones</p>`;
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

async function addExpense({date, country, city, cat, amount, cur, rate, liters, odo, full, terrain, notes}, photo = null) {
  const r = await rateFor({date, country, cur, rate});
  const e = {id: uid(), date, country, city, cat: CATS[cat] ? cat : 'imprevistos', amount, cur, rate: r.rate, rateKind: r.rateKind,
    eur: r.rate ? amount / r.rate : null, liters: liters || null, notes, photo: !!photo};
  if (liters && odo) Object.assign(e, {odo, full: full !== false, terrain: terrain || null});
  // el cuentakilómetros del repostaje alimenta el mantenimiento si es más reciente
  const m = S.vehicle.maint;
  if (odo && m && !(m.odo >= odo)) { m.odo = odo; m.odoDate = date; }
  if (photo) await putPhoto(e.id, photo);
  S.expenses.push(e);
}
on('submit', 'expense', async () => {
  await addExpense({date: $('#e_date').value, country: $('#e_c').value, city: $('#e_city').value, cat: $('#e_cat').value, amount: +$('#e_amt').value,
    cur: $('#e_cur').value, rate: +$('#e_rate').value || null, liters: +$('#e_l').value || null,
    odo: +$('#e_odo').value || null, full: $('#e_full').value === '1', terrain: $('#e_ter').value, notes: $('#e_n').value}, pending);
  pending = null;
  toast('Gasto apuntado.');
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
  const csv = S.expenses.map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, (e.notes || '').replace(/;/g, ',')].join(';')).join('\n');
  try { await navigator.clipboard.writeText(csv); toast('CSV copiado.'); } catch { toast('No se pudo copiar.'); }
});
on('change', 'csvImport', async el => {
  const f = el.files[0]; if (!f) return;
  let n = 0;
  const rows = [];
  (await f.text()).split(/\r?\n/).forEach(line => {
    const [date, country, city, cat, amount, cur, rate, notes] = line.split(';');
    if (!cur || isNaN(+amount)) return;
    rows.push({date, country, city, cat, amount: +amount, cur, rate: +rate || null, notes: notes || ''});
  });
  for (const r of rows) { await addExpense(r); n++; }
  toast(`${n} gastos importados.`);
  return commit();
});
