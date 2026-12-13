// Hoy: todo lo del día en una pantalla. Apuntar un gasto en dos toques (importe y partida) y guardar km, noche y nota.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, TERRAINS, currencies, journal, journalScn, ccur, startCountry} from '../model.js';
import {INCOME_CATS, PAY, SLEEP, expenseCats, catName, entriesOf, daysOf, daysWithKm, saveDay, bumpOdo, lastUsed, daily, averages} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {compute} from '../calc.js';
import {addExpense} from './gastos.js';
import {calcCard} from '../fxcalc.js';
import {compress} from '../photos.js';
import {kpi, options, countryOptions} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, sum, today, toast, here} from '../util.js';
import {eur, paid} from '../money.js';

/** Fecha que se está apuntando (hoy salvo que la cambies), ubicación del día y foto del próximo ticket. */
let date = null, spot = null, photo = null;

/** Partidas de gasto, las que más usas primero. */
function catsByUse(st) {
  const n = {};
  S.expenses.forEach(e => { if (e.kind !== 'ingreso') n[e.cat] = (n[e.cat] || 0) + 1; });
  return Object.entries(expenseCats(st)).map(([k, t], i) => ({k, t, n: n[k] || 0, i})).sort((a, b) => b.n - a.n || a.i - b.i);
}

export function view() {
  const J = journal(), st = S.settings, d0 = date ||= today(), sc = journalScn(J);
  const E = entriesOf(J.id), D = daysOf(J.id), last = lastUsed(E, D);
  const day = daysWithKm(D).find(d => d.date === d0), prev = daysWithKm(D).filter(d => d.date < d0 && d.odo).at(-1);
  // sin nada apuntado: el país de salida de la ruta del viaje (no uno fijo)
  const country = day?.country || last.country || startCountry(sc), cur = last.country === country && last.cur ? last.cur : ccur(country);
  const list = E.filter(e => e.date === d0), ex = list.filter(e => e.kind !== 'ingreso');
  const isToday = d0 === today();
  return html`<h1>${isToday ? 'Hoy' : 'Día'} <span class="small muted">· ${J.name}</span></h1>
  <div class="kpis hoy-top">
    <div><label for="h_date">Fecha</label><input type="date" id="h_date" value="${d0}" data-ch="hoyDate" required></div>
    ${kpi(eur(sum(ex.map(e => e.eur))), `gastado · ${ex.length} apunte${ex.length === 1 ? '' : 's'}`)}
    ${kpi(day?.km != null ? fmt(day.km) + ' km' : '—', 'recorridos')}
    ${hq('hoy.dia', true)}
  </div>

  <h2>Apuntar gasto ${hq('hoy.gasto')}</h2>
  <form id="qf" class="card" data-sub="quick">
    <div class="row qamt">
      <div><label for="q_amt">Importe</label><input type="number" step="0.01" inputmode="decimal" id="q_amt" required data-in="conv" data-conv="amt"></div>
      <div><label for="q_cur">Moneda</label><select id="q_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), cur)}</select></div>
    </div>
    <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span><button type="button" class="sm" data-act="calcFrom">🧮 Calculadora</button></div>
    <div class="wide-field"><label for="q_n">Nota (opcional)</label><input id="q_n" placeholder="p. ej. pan y fruta, gasolina Atlas…"></div>
    <p class="small muted">Toca la partida y queda apuntado:</p>
    <div class="chips"><button hidden disabled aria-hidden="true"></button>${catsByUse(st).map(c => html`<button class="chip" name="cat" value="${c.k}">${c.t}</button>`)}</div>
    <details class="fx"><summary class="small">Más: país, pago, ticket, repostaje, ingreso… ${hq('hoy.mas')}</summary><div class="row">
      <div><label for="q_c">País</label><select id="q_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
      <div><label for="q_pay">Pago</label><select id="q_pay">${options(Object.entries(PAY), last.pay || 'efectivo')}</select></div>
      <div><label for="q_city">Ciudad o sitio</label><input id="q_city" value="${day?.place?.name || ''}"></div>
      <div><label for="q_rate">Cambio (por 1 €)</label><input type="number" step="0.0001" id="q_rate" placeholder="automático" data-in="conv" data-conv="rate"></div>
      <div><label for="q_l">Litros (repostaje)</label><input type="number" step="0.1" inputmode="decimal" id="q_l"></div>
      <div><label for="q_odo">Cuentakilómetros</label><input type="number" inputmode="numeric" id="q_odo" placeholder="${day?.odo || prev?.odo || ''}"></div>
      <div><label for="q_full">¿Depósito lleno?</label><select id="q_full">${options([['1', 'Sí, lleno'], ['0', 'No']])}</select></div>
      <div><label for="q_ter">Terreno desde el último lleno</label><select id="q_ter">${options([['', 'Mezcla / no sé'], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
    </div>
    <div class="btns"><label class="btn" for="q_photo">📷 Ticket${photo ? ' ✓' : ''}</label><input type="file" id="q_photo" accept="image/*" capture="environment" data-ch="hoyPhoto" hidden>
      <label class="btn"><input type="checkbox" id="q_loc"> 📍 Ubicación</label></div>
    <p class="small">¿Es un ingreso? Elige de qué:</p>
    <div class="chips">${Object.entries(INCOME_CATS).map(([k, t]) => html`<button class="chip inc" name="cat" value="${k}">＋ ${t}</button>`)}</div>
    </details>
  </form>
  ${calcCard(country, 'hoy.calc')}

  <h2>El día ${hq('hoy.eldia')}</h2>
  <form id="hf" class="card" data-sub="hoyDay"><div class="row">
    <div><label for="h_odo">Cuentakilómetros</label><input type="number" inputmode="numeric" id="h_odo" value="${day?.odo || ''}" placeholder="${prev?.odo ? 'ayer ' + prev.odo : ''}"></div>
    <div><label for="h_c">País</label><select id="h_c">${countryOptions(country)}</select></div>
    <div><label for="h_kind">Dormimos en</label><select id="h_kind">${options([['', '—'], ...Object.entries(SLEEP)], day?.place?.kind || '')}</select></div>
    <div><label for="h_name">Sitio</label><input id="h_name" value="${day?.place?.name || ''}" placeholder="Camping, pueblo…"></div>
    <div><label>Ubicación</label><button type="button" class="sm" data-act="hoySpot">📍 ${spot ? `${spot.lat}, ${spot.lon}` : day?.place?.lat != null ? 'Guardada · tomar otra' : 'Tomar del móvil'}</button></div>
    <div class="wide-field"><label for="h_n">Nota del día</label><input id="h_n" value="${day?.notes || ''}"></div>
    <button class="pri">${day ? 'Actualizar día' : 'Guardar día'}</button>
  </div></form>

  <h2>Apuntado ${isToday ? 'hoy' : 'este día'} (${list.length}) ${hq('hoy.lista')}</h2>
  ${list.length ? html`<div class="card"><ul class="hoy-list">${list.map(e => html`<li class="${e.kind === 'ingreso' ? 'inc' : ''}">
    <span>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}${e.notes ? html` <span class="small muted">· ${e.notes}</span>` : ''}</span>
    <b>${paid(e)}</b>
    <button class="sm" data-act="expDel" data-id="${e.id}" aria-label="Borrar apunte">✕</button></li>`)}</ul></div>`
    : html`<p class="small muted">Nada apuntado todavía.</p>`}
  ${pace(J, E, D, d0, st)}
  <div class="btns"><a class="btn" href="#gastos">Todos los gastos</a><a class="btn" href="#diario">Diario y gráficos</a></div>`;
}

/** Medias del viaje frente al día que se mira: €, litros, km, l/100 km y cada partida (real y previsto). */
function pace(J, E, D, d0, st) {
  const rows = daily(E, D);
  if (!rows.length) return '';
  const A = averages(rows), W = averages(rows.filter(r => r.date <= d0).slice(-7)), day = rows.find(r => r.date === d0);
  const R = compute(journalScn(J)), C = realConsumption(E);
  const cats = expenseCats(st), keys = Object.keys(cats).filter(k => A.cats[k] || day?.cats[k] || R.cost[k]);
  return html`<h2>Medias del viaje <span class="small muted">· ${A.days} día${A.days === 1 ? '' : 's'}</span> ${hq('hoy.medias')}</h2>
  <div class="kpis">
    ${kpi(eur(A.perDay), 'media por día')}${W.days ? kpi(eur(W.perDay), `media de los últimos ${W.days} días`) : ''}
    ${kpi(eur(R.total / R.totalDays), 'previsto por día')}${kpi(fmt(A.litersPerDay, 1) + ' l', 'combustible por día')}
    ${kpi(fmt(A.kmPerDay) + ' km', 'por día')}${kpi(C.overall ? fmt(C.overall.l100, 1) : '—', C.overall ? `l/100 km reales (${fmt(C.overall.km)} km)` : 'l/100 km: faltan 2 llenos con km')}
  </div>
  ${keys.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Partida</th><th class="n">${d0 === today() ? 'Hoy' : 'Este día'}</th><th class="n">Media/día</th><th class="n">Últimos ${W.days}</th><th class="n">Previsto/día</th></tr></thead><tbody>
  ${keys.map(k => html`<tr><td>${cats[k]}</td><td class="n">${eur(day?.cats[k] || 0, 2)}</td><td class="n">${eur(A.cats[k] || 0, 2)}</td><td class="n">${eur(W.cats[k] || 0, 2)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>` : ''}`;
}

on('change', 'hoyDate', el => { date = el.value || today(); spot = null; render(); });
on('change', 'hoyPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { photo = await compress(f); toast('Foto del ticket lista: va con el próximo apunte.'); render(); } catch { toast('No se pudo leer la foto.'); }
});
on('submit', 'quick', async (form, e) => {
  const cat = e.submitter?.value;
  if (!cat) return toast('Toca una partida para apuntarlo.');
  const amount = +$('#q_amt').value;
  if (!(amount > 0)) return toast('Pon el importe.');
  const pos = $('#q_loc').checked ? await here() : null, cur = $('#q_cur').value;
  await addExpense({date, country: $('#q_c').value, city: $('#q_city').value.trim(), cat, amount, cur, rate: +$('#q_rate').value || null,
    liters: +$('#q_l').value || null, odo: +$('#q_odo').value || null, full: $('#q_full').value === '1', terrain: $('#q_ter').value,
    pay: $('#q_pay').value, notes: $('#q_n').value.trim(), pos}, photo);
  photo = null;
  toast(`${INCOME_CATS[cat] ? 'Ingreso' : 'Gasto'} apuntado: ${fmt(amount, 2)} ${cur} · ${INCOME_CATS[cat] || expenseCats(S.settings)[cat]}`);
  return commit();
});
on('click', 'hoySpot', async el => {
  el.textContent = '📍 Buscando…';
  spot = await here();
  if (!spot) toast('No se pudo leer la ubicación (permiso o GPS).');
  render();
});
on('submit', 'hoyDay', () => {
  const odo = +$('#h_odo').value || null;
  saveDay(S.days, {journal: journal().id, date, odo, country: $('#h_c').value,
    place: {name: $('#h_name').value.trim(), kind: $('#h_kind').value, ...(spot || {})}, notes: $('#h_n').value.trim()});
  bumpOdo(odo, date);
  spot = null;
  toast(odo ? 'Día guardado. En ruta avanza con estos km.' : 'Día guardado. Pon el cuentakilómetros para tener los km del día.');
  return commit();
});

/** Abre Hoy en otra fecha (desde Diario, para corregir un día pasado). */
export function openDay(d) { date = d || null; spot = null; }

/** Al salir de la pantalla, la próxima vez vuelve a abrir en el día de hoy. */
export function leave() { date = null; spot = null; }
