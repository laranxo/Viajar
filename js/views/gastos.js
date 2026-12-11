// Gastos reales: apuntes, comparación con lo previsto, previsión al ritmo real, CSV.
import {html} from '../html.js';
import {S, CATS, scn, cname, fxRate} from '../model.js';
import {compute} from '../calc.js';
import {kpi, countryOptions, options} from '../components.js';
import {on, commit} from '../events.js';
import {$, eur, fmt, sum, today, uid, toast} from '../util.js';

const CURRENCIES = ['EUR', 'MAD', 'MRU', 'DZD', 'TND', 'LYD', 'EGP', 'USD'];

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
    <div><label for="e_cur">Moneda</label><select id="e_cur">${options(CURRENCIES.map(c => [c, c]))}</select></div>
    <div><label for="e_rate">Cambio (por 1 €, vacío = actual)</label><input type="number" step="0.0001" id="e_rate"></div>
    <div><label for="e_l">Litros (si es gasóleo)</label><input type="number" step="0.1" id="e_l"></div>
    <div style="flex:1 1 200px"><label for="e_n">Observaciones</label><input id="e_n" style="width:100%"></div>
    <button class="pri">Apuntar</button>
  </div></form>
  <h2>Real frente a previsto</h2>
  <div class="scroll"><table><thead><tr><th>Categoría</th><th class="n">Real</th><th class="n">Previsto</th></tr></thead><tbody>
  ${Object.keys(CATS).map(k => html`<tr><td>${CATS[k]}</td><td class="n">${eur(byCat[k] || 0)}</td><td class="n">${eur(R.cost[k])}</td></tr>`)}
  </tbody></table></div>
  <h2>Apuntes</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>País</th><th>Categoría</th><th class="n">Importe</th><th class="n">€</th><th>Notas</th><th></th></tr></thead><tbody>
  ${ex.map(e => html`<tr><td>${e.date}</td><td>${cname(e.country)} ${e.city || ''}</td><td>${CATS[e.cat] || e.cat}</td><td class="n">${fmt(e.amount, 2)} ${e.cur}</td><td class="n">${eur(e.eur, 2)}</td><td>${e.notes || ''}${e.liters ? ` · ${fmt(e.liters, 1)} l` : ''}</td><td><button class="sm" data-act="expDel" data-id="${e.id}" aria-label="Borrar gasto">✕</button></td></tr>`)}
  </tbody></table></div>
  <div class="row"><button data-act="csvCopy">Copiar en CSV</button><label class="btn" for="csvin">Importar CSV</label><input type="file" id="csvin" data-ch="csvImport" accept=".csv,text/csv" hidden></div>
  <p class="small muted">CSV: fecha;país(código);ciudad;categoría;importe;moneda;cambio;observaciones</p>`;
}

function addExpense({date, country, city, cat, amount, cur, rate, liters, notes}) {
  rate = rate || fxRate(cur, country);
  S.expenses.push({id: uid(), date, country, city, cat: CATS[cat] ? cat : 'imprevistos', amount, cur, rate, eur: rate ? amount / rate : null, liters: liters || null, notes});
}
on('submit', 'expense', () => {
  addExpense({date: $('#e_date').value, country: $('#e_c').value, city: $('#e_city').value, cat: $('#e_cat').value, amount: +$('#e_amt').value,
    cur: $('#e_cur').value, rate: +$('#e_rate').value || null, liters: +$('#e_l').value || null, notes: $('#e_n').value});
  toast('Gasto apuntado.');
  return commit();
});
on('click', 'expDel', el => { S.expenses = S.expenses.filter(x => x.id !== el.dataset.id); return commit(); });
on('click', 'csvCopy', async () => {
  const csv = S.expenses.map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, (e.notes || '').replace(/;/g, ',')].join(';')).join('\n');
  try { await navigator.clipboard.writeText(csv); toast('CSV copiado.'); } catch { toast('No se pudo copiar.'); }
});
on('change', 'csvImport', async el => {
  const f = el.files[0]; if (!f) return;
  let n = 0;
  (await f.text()).split(/\r?\n/).forEach(line => {
    const [date, country, city, cat, amount, cur, rate, notes] = line.split(';');
    if (!cur || isNaN(+amount)) return;
    addExpense({date, country, city, cat, amount: +amount, cur, rate: +rate || null, notes: notes || ''}); n++;
  });
  toast(`${n} gastos importados.`);
  return commit();
});
