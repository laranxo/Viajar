// Hoy: todo lo del día en una pantalla. Apuntar un gasto en dos toques (importe y partida; el combustible, con sus litros) y guardar km, noche y nota.
import {backupReminder} from '../backup.js';
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, TERRAINS, currencies, journal, jName, journalScn, ccur, startCountry} from '../model.js';
import {PAY, SLEEP, entriesOf, daysOf, daysWithKm, saveDay, bumpOdo, lastUsed, daily, averages, planLifePerDay, FUEL_CAT, dayReport} from '../journal.js';
import {expenseCats, incomeCats, kindOfCat, catName} from '../cats.js';
import {catsLink} from '../catsui.js';
import {realConsumption} from '../consumo.js';
import {compute} from '../calc.js';
import {addExpense, payerFields, payerOf} from './gastos.js';
import {peopleOf} from '../split.js';
import {calcCard} from '../fxcalc.js';
import {compress, putPhoto, getPhoto, showPhoto, fillPhotos, dayPhotoId, DAY_MAX} from '../photos.js';
import {dropPhotos} from '../profiles.js';
import {space} from '../store.js';
import {canAdd} from '../apoyo.js';
import {allowAdd} from '../apoyoui.js';
import {kpi, options, countryOptions, fullOptions} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, fdate, sum, today, toast, here, days, shareText, toNum} from '../util.js';
import {eur, paid} from '../money.js';

/** Fecha que se está apuntando (hoy salvo que la cambies), ubicación del día y foto del próximo ticket. */
let date = null, spot = null, photo = null;

/** Partidas de gasto, las que más usas primero. */
function catsByUse(st) {
  const n = {};
  S.expenses.forEach(e => { if (e.kind !== 'ingreso') n[e.cat] = (n[e.cat] || 0) + 1; });
  return Object.entries(expenseCats(st, {pick: true})).map(([k, name], i) => ({k, name, n: n[k] || 0, i})).sort((a, b) => b.n - a.n || a.i - b.i);
}

/** Pinta Hoy: apuntar un gasto o repostaje, el día (km, noche, nota), parte, calculadora y lo apuntado hoy. */
export function view() {
  const J = journal(), st = S.settings, d0 = date ||= today(), sc = journalScn(J);
  const E = entriesOf(J.id), D = daysOf(J.id), last = lastUsed(E, D);
  const day = daysWithKm(D).find(d => d.date === d0), prev = daysWithKm(D).filter(d => d.date < d0 && d.odo).at(-1);
  // sin nada apuntado: el país de salida de la ruta del viaje (no uno fijo)
  const country = day?.country || last.country || startCountry(sc), cur = last.country === country && last.cur ? last.cur : ccur(country);
  const list = E.filter(e => e.date === d0), ex = list.filter(e => e.kind !== 'ingreso');
  const isToday = d0 === today();
  return html`<h1>${isToday ? t('nav.tab.hoy') : t('hoy.day')} <span class="small muted">· ${jName(J)}</span></h1>
  ${backupReminder()}
  <div class="kpis hoy-top">
    <div><label for="h_date">${t('hoy.date')}</label><input type="date" id="h_date" value="${d0}" data-ch="hoyDate" required></div>
    ${kpi(eur(sum(ex.map(e => e.eur))), t('hoy.spent', {n: ex.length}))}
    ${kpi(day?.km != null ? fmt(day.km) + ' km' : '—', t('hoy.driven'))}
    ${hq('hoy.dia', true)}
  </div>

  <h2>${t('hoy.add')} ${hq('hoy.gasto')}</h2>
  <form id="qf" class="card" data-sub="quick"><button hidden disabled aria-hidden="true"></button>
    <div class="row qamt">
      <div><label for="q_amt">${t('hoy.amount')}</label><input type="text" inputmode="decimal" autocomplete="off" id="q_amt" required data-in="conv" data-conv="amt"></div>
      <div><label for="q_cur">${t('hoy.cur')}</label><select id="q_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), cur)}</select></div>
    </div>
    <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span><button type="button" class="sm" data-act="calcFrom">🧮 ${t('hoy.calcBtn')}</button></div>
    ${peopleOf(J).length > 1 ? html`<div class="row">${payerFields('q', peopleOf(J), entriesOf(J.id))}</div>` : ''}
    <div class="wide-field"><label for="q_n">${t('hoy.noteOpt')}</label><input id="q_n" placeholder="${t('hoy.noteEg')}"></div>
    <div class="btns"><label class="btn" for="q_photo">📷 ${t('hoy.ticket')}${photo ? ' ✓' : ''}</label><input type="file" id="q_photo" accept="image/*" capture="environment" data-ch="hoyPhoto" hidden>
      <label class="btn"><input type="checkbox" id="q_loc"> 📍 ${t('hoy.locHere')}</label></div>
    <p class="small muted">${t('hoy.tapCat')}</p>
    <div id="q_fuel" class="fuelbox" hidden>
      <p class="small">${t('hoy.fuelHint')}</p>
      <div class="row">
        <div><label for="q_l">${t('hoy.liters')}</label><input type="text" inputmode="decimal" autocomplete="off" id="q_l"></div>
        <div><label for="q_odo">${t('hoy.odo')}</label><input type="number" inputmode="numeric" id="q_odo" placeholder="${day?.odo || prev?.odo || ''}"></div>
        <div><label for="q_full">${t('hoy.full')}</label><select id="q_full">${fullOptions()}</select></div>
        <div><label for="q_ter">${t('hoy.terrain')}</label><select id="q_ter">${options([['', t('hoy.terrain.mix')], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
      </div>
      <button class="pri" name="cat" value="${FUEL_CAT}">⛽ ${t('hoy.fuelSave')}</button>
    </div>
    <div class="chips">${catsByUse(st).map(c => c.k === FUEL_CAT
      ? html`<button class="chip" name="cat" value="${c.k}" data-fuel aria-controls="q_fuel" aria-expanded="false">⛽ ${c.name}</button>`
      : html`<button class="chip" name="cat" value="${c.k}">${c.name}</button>`)}${catsLink('chip')}</div>
    <details class="fx"><summary class="small">${t('hoy.more')} ${hq('hoy.mas')}</summary><div class="row">
      <div><label for="q_c">${t('hoy.country')}</label><select id="q_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
      <div><label for="q_pay">${t('hoy.pay')}</label><select id="q_pay">${options(Object.entries(PAY), last.pay || 'efectivo')}</select></div>
      <div><label for="q_city">${t('hoy.city')}</label><input id="q_city" value="${day?.place?.name || ''}"></div>
      <div><label for="q_rate">${t('hoy.rate')}</label><input type="text" inputmode="decimal" autocomplete="off" id="q_rate" placeholder="${t('hoy.auto')}" data-in="conv" data-conv="rate"></div>
    </div>
    <p class="small">${t('hoy.income')}</p>
    <div class="chips">${Object.entries(incomeCats(st, {pick: true})).map(([k, name]) => html`<button class="chip inc" name="cat" value="${k}">＋ ${name}</button>`)}</div>
    </details>
  </form>
  ${calcCard(country, 'hoy.calc')}

  <h2>${t('hoy.theDay')} ${hq('hoy.eldia')}</h2>
  <form id="hf" class="card" data-sub="hoyDay"><div class="row">
    <div><label for="h_odo">${t('hoy.odo')}</label><input type="number" inputmode="numeric" id="h_odo" value="${day?.odo || ''}" placeholder="${prev?.odo ? t('hoy.odoPrev', {n: prev.odo}) : ''}"></div>
    <div><label for="h_c">${t('hoy.country')}</label><select id="h_c">${countryOptions(country)}</select></div>
    <div><label for="h_kind">${t('hoy.sleep')}</label><select id="h_kind">${options([['', '—'], ...Object.entries(SLEEP)], day?.place?.kind || '')}</select></div>
    <div><label for="h_name">${t('hoy.site')}</label><input id="h_name" value="${day?.place?.name || ''}" placeholder="${t('hoy.siteEg')}"></div>
    <div><label>${t('hoy.loc')}</label><button type="button" class="sm" data-act="hoySpot">📍 ${spot ? `${spot.lat}, ${spot.lon}` : day?.place?.lat != null ? t('hoy.loc.saved') : t('hoy.loc.take')}</button></div>
    <div class="wide-field"><label for="h_n">${t('hoy.dayNote')}</label><textarea id="h_n" rows="3" maxlength="${NOTE_MAX}">${day?.notes || ''}</textarea></div>
    ${dayPhotos(day)}
    <div class="btns"><button class="pri">${day ? t('hoy.dayUpdate') : t('hoy.daySave')}</button><button type="button" data-act="hoyReport">📨 ${t('hoy.report')}</button>${hq('hoy.parte')}</div>
  </div></form>

  <h2>${isToday ? t('hoy.listToday', {n: list.length}) : t('hoy.listDay', {n: list.length})} ${hq('hoy.lista')}</h2>
  ${list.length ? html`<div class="card"><ul class="hoy-list">${list.map(e => html`<li class="${e.kind === 'ingreso' ? 'inc' : ''}">
    <span>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}${e.notes ? html` <span class="small muted">· ${e.notes}</span>` : ''}</span>
    <b>${paid(e)}</b>
    <button class="sm" data-act="expDel" data-id="${e.id}" aria-label="${t('hoy.del')}">✕</button></li>`)}</ul></div>`
    : html`<p class="small muted">${t('hoy.none')}</p>`}
  ${pace(J, E, D, d0, st)}
  <div class="btns"><a class="btn" href="#gastos">${t('hoy.allExp')}</a><a class="btn" href="#diario">${t('hoy.diary')}</a></div>`;
}

/** Largo máximo del texto del día: da para una página del diario (D-06) sin hacer pesado el estado. */
export const NOTE_MAX = 4000;

/** Fotos del día (D-06): miniaturas (se llenan en after), ✕ para quitar una y «Añadir fotos» hasta DAY_MAX. */
function dayPhotos(day) {
  const ids = day?.photos || [], room = ids.length < DAY_MAX && canAdd('fotos', ids.length);
  return html`<div class="wide-field day-ph"><span class="lbl">${t('hoy.photos', {n: ids.length, max: DAY_MAX})}</span>
    ${hq('hoy.fotos')}<div class="ph-row">${ids.map((id, i) => html`<span class="ph"><button type="button" class="ph-see" data-act="dayPhotoSee" data-id="${id}" aria-label="${t('hoy.photo.see', {n: i + 1})}"><img data-ph="${id}" alt=""></button><button type="button" class="sm" data-act="dayPhotoDel" data-id="${id}" aria-label="${t('hoy.photo.del', {n: i + 1})}">✕</button></span>`)}
    ${ids.length < DAY_MAX ? room ? html`<label class="btn sm" for="h_photo">📷 ${t('hoy.photo.add')}</label><input type="file" id="h_photo" accept="image/*" multiple data-ch="dayPhoto" hidden>`
    : html`<button type="button" class="sm" data-act="dayPhotoPro">📷 ${t('hoy.photo.add')}</button>` : ''}</div>
    <span id="h_space" class="small muted" aria-live="polite"></span></div>`;
}

/** Medias del viaje frente al día que se mira: €, litros, km, l/100 km y cada partida (real y previsto). */
function pace(J, E, D, d0, st) {
  const rows = daily(E, D);
  if (!rows.length) return '';
  const A = averages(rows), W = averages(rows.filter(r => r.date <= d0).slice(-7)), day = rows.find(r => r.date === d0);
  const R = compute(journalScn(J)), C = realConsumption(E, D);
  const cats = expenseCats(st), keys = Object.keys(cats).filter(k => A.cats[k] || day?.cats[k] || R.cost[k]);
  return html`<h2>${t('hoy.avg')} <span class="small muted">· ${days(A.days)}</span> ${hq('hoy.medias')}</h2>
  <div class="kpis">
    ${kpi(eur(A.lifePerDay), t('hoy.avg.life'))}${W.days ? kpi(eur(W.lifePerDay), t('hoy.avg.last', {n: W.days})) : ''}
    ${kpi(eur(planLifePerDay(R)), t('hoy.avg.plan'))}${kpi(fmt(A.litersPerDay, 1) + ' l', t('hoy.avg.fuel'))}
    ${kpi(fmt(A.kmPerDay) + ' km', t('hoy.avg.perDay'))}${kpi(C.overall ? fmt(C.overall.l100, 1) : '—', C.overall ? t('hoy.avg.l100', {km: fmt(C.overall.km)}) : t('hoy.avg.l100none'))}
  </div>
  ${keys.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.th.cat')}</th><th class="n">${d0 === today() ? t('nav.tab.hoy') : t('hoy.th.day')}</th><th class="n">${t('hoy.th.avg')}</th><th class="n">${t('hoy.th.last', {n: W.days})}</th><th class="n">${t('hoy.th.plan')}</th></tr></thead><tbody>
  ${keys.map(k => html`<tr><td>${cats[k]}</td><td class="n">${eur(day?.cats[k] || 0, 2)}</td><td class="n">${eur(A.cats[k] || 0, 2)}</td><td class="n">${eur(W.cats[k] || 0, 2)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>` : ''}`;
}

/** Miniaturas del día y espacio que ocupa la app en el móvil (las fotos son lo que más pesa). */
export async function after() {
  await fillPhotos($('#hf'));
  const sp = $('#hf img[data-ph]') && await space(), el = $('#h_space'); // i18n: no (selector)
  if (!sp || !el?.isConnected) return;
  const mb = b => fmt(b / 1048576), pct = sp.quota ? Math.round(sp.usage / sp.quota * 100) : 0;
  el.textContent = t('hoy.photo.space', {used: mb(sp.usage), quota: mb(sp.quota), pct});
  el.classList.toggle('bad', pct >= 80 || sp.free < 200 * 1048576);
}

// al añadir o quitar una foto se repinta Hoy: antes, lo escrito en «El día» (texto, noche…) pasa al día para no perderlo
const dayPhotoOf = id => S.days.find(d => d.photos?.includes(id));

on('change', 'dayPhoto', async el => {
  const files = [...el.files]; el.value = '';
  if (!files.length) return;
  const d = formDay(), ids = d.photos ||= [];
  let n = 0;
  for (const f of files) {
    if (ids.length >= DAY_MAX || !allowAdd('fotos', ids.length)) break;
    try { const id = dayPhotoId(); await putPhoto(id, await compress(f)); ids.push(id); n++; } catch { toast(t('doc.photo.fail')); break; }
  }
  if (n) toast(t('hoy.photo.added', {n}));
  if (files.length > n && ids.length >= DAY_MAX) toast(t('hoy.photo.max', {max: DAY_MAX}));
  return commit();
});
on('click', 'dayPhotoPro', () => allowAdd('fotos', DAY_MAX));
on('click', 'dayPhotoSee', async el => { const p = await getPhoto(el.dataset.id); if (p) showPhoto(p, fdate(date)); else toast(t('doc.photo.none')); });
on('click', 'dayPhotoDel', async el => {
  const d = dayPhotoOf(el.dataset.id);
  if (!d || !confirm(t('hoy.photo.confirmDel'))) return;
  if ($('#hf')) formDay(); // i18n: no (selector)
  d.photos = d.photos.filter(x => x !== el.dataset.id);
  await dropPhotos([el.dataset.id]);
  return commit();
});
on('change', 'hoyDate', el => { date = el.value || today(); spot = null; render(); });
on('change', 'hoyPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { photo = await compress(f); toast(t('hoy.photoOk')); render(); } catch { toast(t('doc.photo.fail')); }
});
on('submit', 'quick', async (form, e) => {
  const cat = e.submitter?.value, box = $('#q_fuel');
  if (!cat) return toast(t('hoy.needCat'));
  const amount = toNum($('#q_amt').value); // admite «12,5» y «12.5» (C-02)
  if (!(amount > 0)) return toast(t('hoy.needAmount'));
  // la partida Combustible no apunta al momento: abre litros, cuentakilómetros y lleno, y se apunta con su botón
  if (e.submitter.hasAttribute('data-fuel') && box.hidden) { box.hidden = false; e.submitter.setAttribute('aria-expanded', 'true'); box.scrollIntoView({block: 'nearest'}); $('#q_l').focus(); return; }
  const fuel = cat === FUEL_CAT, pos = $('#q_loc').checked ? await here() : null, cur = $('#q_cur').value;
  if ($('#q_loc').checked && !pos) toast(t('hoy.locFail'));
  await addExpense({date, country: $('#q_c').value, city: $('#q_city').value.trim(), cat, amount, cur, rate: toNum($('#q_rate').value) || null,
    ...(fuel ? {liters: toNum($('#q_l').value) || null, odo: +$('#q_odo').value || null, full: $('#q_full').value === '1', terrain: $('#q_ter').value} : {}),
    pay: $('#q_pay').value, notes: $('#q_n').value.trim(), pos, ...payerOf('q')}, photo);
  photo = null;
  const kind = kindOfCat(S.settings, cat), v = {v: `${fmt(amount, 2)} ${cur}`, cat: catName({cat, kind}, S.settings)};
  toast(kind === 'ingreso' ? t('hoy.addedInc', v) : t('hoy.addedExp', v));
  return commit();
});
on('click', 'hoySpot', async el => {
  el.textContent = '📍 ' + t('hoy.locating');
  spot = await here();
  if (!spot) toast(t('hoy.locFail'));
  render();
});
/** Pasa al día lo que hay en el formulario de «El día» (lo crea si no existe) y lo devuelve. */
function formDay() {
  const d = saveDay(S.days, {journal: journal().id, date, odo: +$('#h_odo').value || null, country: $('#h_c').value,
    place: {name: $('#h_name').value.trim(), kind: $('#h_kind').value, ...(spot || {})}});
  d.notes = $('#h_n').value.trim().slice(0, NOTE_MAX); // el cuadro manda: también se puede dejar vacío
  spot = null;
  return d;
}
/** Guarda «El día» con lo que hay en el formulario. Devuelve el cuentakilómetros puesto (o null). */
function storeDay() {
  const odo = +$('#h_odo').value || null;
  formDay();
  bumpOdo(odo, date);
  return odo;
}
on('submit', 'hoyDay', () => {
  toast(storeDay() ? t('hoy.savedOdo') : t('hoy.savedNoOdo'));
  return commit();
});
// «Guardar y enviar parte»: guarda el día y lo manda por WhatsApp, SMS… (lo elige el viajero en su móvil)
on('click', 'hoyReport', async () => {
  storeDay();
  await commit();
  const J = journal(), day = daysWithKm(daysOf(J.id)).find(d => d.date === date);
  const r = await shareText(dayReport(day, J), t('hoy.report'));
  if (r === 'copied') toast(t('hoy.report.copied'));
  else if (r === 'fail') toast(t('hoy.report.fail'));
});

/** Abre Hoy en otra fecha (desde Diario, para corregir un día pasado). */
export function openDay(d) { date = d || null; spot = null; }

/** Al salir de la pantalla, la próxima vez vuelve a abrir en el día de hoy. */
export function leave() { date = null; spot = null; }
