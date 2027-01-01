// Apuntar un gasto o ingreso: el mismo formulario rápido en Hoy y en Gastos (n.º 5 de «más intuitiva», aprobado por
// Manu el 2026-12-20; antes Gastos tenía otro de 10 campos). Importe y tocar la partida; ⛽ Combustible abre sus litros.
// En Gastos (dated) la fecha va a la vista y «Más» lleva además el cuentakilómetros y la noche, que rellenan el Diario.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S} from './model.js';
import {TERRAINS} from './defaults.js';
import {currencies} from './countries.js';
import {PAY, SLEEP, FUEL_CAT, entriesOf} from './journal.js';
import {expenseCats, incomeCats, kindOfCat, catName} from './cats.js';
import {catsLink} from './catsui.js';
import {addExpense} from './expenses.js';
import {peopleOf, lastPayer} from './split.js';
import {compress} from './photos.js';
import {options, routeCountryOptions, fullOptions, NUM_INPUT} from './components.js';
import {on, commit} from './events.js';
import {$, fmt, today, toast, here, toNum} from './util.js';

/** Foto del próximo ticket (se guarda con el apunte) y pantalla donde se eligió: la de Hoy no pasa a un apunte de Gastos. */
let photo = null, photoAt = '';
const screenHash = () => globalThis.location?.hash || '';
const myPhoto = () => photoAt === screenHash() ? photo : null;

/** Partidas de gasto, las que más usas primero. */
function catsByUse(st) {
  const n = {};
  S.expenses.forEach(e => { if (e.kind !== 'ingreso') n[e.cat] = (n[e.cat] || 0) + 1; });
  return Object.entries(expenseCats(st, {pick: true})).map(([k, name], i) => ({k, name, n: n[k] || 0, i})).sort((a, b) => b.n - a.n || a.i - b.i);
}

/**
 * Formulario de apuntar. J: diario; date: fecha del apunte (en Hoy, la del día que miras); country y cur: los de
 * partida; last: lastUsed(); odo: cuentakilómetros de referencia (placeholder); city: sitio del día.
 * dated: con la fecha, el cuentakilómetros y la noche (Gastos). corner: «?» en la esquina; more: el «?» de «Más».
 * cats: «✎ Partidas» bajo los botones de partida (no entre ellos: no es una partida); Gastos lo tiene aparte.
 */
export function quickForm({J, date, country, cur, last = {}, odo = '', city = '', dated = false, corner = '', more, cats = true}) {
  const st = S.settings, people = peopleOf(J);
  return html`<form id="qf" class="card" data-sub="quick" data-date="${date}">${corner}<button hidden disabled aria-hidden="true"></button>
    <div class="row qamt">
      ${dated ? html`<div><label for="q_date">${t('hoy.date')}</label><input type="date" id="q_date" value="${date}" required></div>` : ''}
      <div><label for="q_amt">${t('hoy.amount')}</label><input ${NUM_INPUT} id="q_amt" required data-in="conv" data-conv="amt"></div>
      <div><label for="q_cur">${t('hoy.cur')}</label><select id="q_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), cur)}</select></div>
      <button type="button" class="calc-in" data-act="calcFrom" aria-label="${t('hoy.calcBtn')}" title="${t('hoy.calcBtn')}">🧮</button>
    </div>
    <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span></div>
    ${people.length > 1 ? html`<div class="row">${payerFields('q', people, entriesOf(J.id))}</div>` : ''}
    <div class="wide-field"><label for="q_n">${t('hoy.noteOpt')}</label><input id="q_n" placeholder="${t('hoy.noteEg')}"></div>
    <div class="btns"><label class="btn" for="q_photo">📷 ${t('hoy.ticket')}${myPhoto() ? ' ✓' : ''}</label><input type="file" id="q_photo" accept="image/*" capture="environment" data-ch="hoyPhoto" hidden>
      <label class="btn"><input type="checkbox" id="q_loc"> 📍 ${t('hoy.locHere')}</label></div>
    <p class="small muted">${t('hoy.tapCat')}</p>
    <div id="q_fuel" class="fuelbox" hidden>
      <p class="small">${t('hoy.fuelHint')}</p>
      <div class="row">
        <div><label for="q_l">${t('hoy.liters')}</label><input ${NUM_INPUT} id="q_l"></div>
        <div><label for="q_odo">${t('hoy.odo')}</label><input type="number" inputmode="numeric" id="q_odo" placeholder="${odo}"></div>
        <div><label for="q_full">${t('hoy.full')}</label><select id="q_full">${fullOptions()}</select></div>
        <div><label for="q_ter">${t('hoy.terrain')}</label><select id="q_ter">${options([['', t('hoy.terrain.mix')], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</select></div>
      </div>
      <button class="pri" name="cat" value="${FUEL_CAT}">⛽ ${t('hoy.fuelSave')}</button>
    </div>
    <div class="chips">${catsByUse(st).map(c => c.k === FUEL_CAT
      ? html`<button class="chip" name="cat" value="${c.k}" data-fuel aria-controls="q_fuel" aria-expanded="false">⛽ ${c.name}</button>`
      : html`<button class="chip" name="cat" value="${c.k}">${c.name}</button>`)}</div>
    ${cats ? html`<div class="row tight">${catsLink()}</div>` : ''}
    <details class="fx"><summary class="small">${dated ? t('exp.moreFields') : t('hoy.more')} ${hq(more)}</summary><div class="row">
      <div><label for="q_c">${t('hoy.country')}</label><select id="q_c" data-ch="conv" data-conv="country">${routeCountryOptions(country)}</select></div>
      <div><label for="q_pay">${t('hoy.pay')}</label><select id="q_pay">${options(Object.entries(PAY), last.pay || 'efectivo')}</select></div>
      <div><label for="q_city">${t('hoy.city')}</label><input id="q_city" value="${city}"></div>
      <div><label for="q_rate">${t('hoy.rate')}</label><input ${NUM_INPUT} id="q_rate" placeholder="${t('hoy.auto')}" data-in="conv" data-conv="rate"></div>
      ${dated ? html`<div><label for="q_dodo">${t('exp.odo')}</label><input type="number" inputmode="numeric" id="q_dodo" placeholder="${t('exp.optional')}"></div>
      <div><label for="q_sleep">${t('exp.sleep')}</label><select id="q_sleep">${options([['', t('u.no')], ...Object.entries(SLEEP)])}</select></div>` : ''}
    </div>
    <p class="small">${t('hoy.income')}</p>
    <div class="chips">${Object.entries(incomeCats(st, {pick: true})).map(([k, name]) => html`<button class="chip inc" name="cat" value="${k}">＋ ${name}</button>`)}</div>
    </details>
  </form>`;
}

// sin repintar: se perdería lo ya escrito (importe, nota, la fecha de Gastos…); solo se marca el botón con ✓
on('change', 'hoyPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { photo = await compress(f); photoAt = screenHash(); toast(t('hoy.photoOk')); const lb = $('label[for=q_photo]'); if (lb) lb.textContent = `📷 ${t('hoy.ticket')} ✓`; } catch { toast(t('doc.photo.fail')); }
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
  // cuentakilómetros: el del repostaje o, en Gastos, el de «Más»; con él o con la noche, el día del Diario se rellena solo
  const odo = +((fuel && $('#q_odo').value) || $('#q_dodo')?.value) || null, sleep = $('#q_sleep')?.value || null;
  await addExpense({date: $('#q_date')?.value || form.dataset.date || today(), country: $('#q_c').value, city: $('#q_city').value.trim(), cat, amount, cur,
    rate: toNum($('#q_rate').value) || null, odo, sleep,
    ...(fuel ? {liters: toNum($('#q_l').value) || null, full: $('#q_full').value === '1', terrain: $('#q_ter').value} : {}),
    pay: $('#q_pay').value, notes: $('#q_n').value.trim(), pos, ...payerOf('q')}, myPhoto());
  photo = null;
  const kind = kindOfCat(S.settings, cat), v = {v: `${fmt(amount, 2)} ${cur}`, cat: catName({cat, kind}, S.settings)};
  toast((kind === 'ingreso' ? t('hoy.addedInc', v) : t('hoy.addedExp', v)) + ($('#q_dodo') && (odo || sleep) ? ' ' + t('exp.toDiary') : ''));
  return commit();
});

/** «Pagó» y «Para» del formulario (pre: e en Gastos, q en Hoy), solo si el diario tiene dos personas o más. */
export function payerFields(pre, people, entries) {
  if (people.length < 2) return '';
  return html`<div><label for="${pre}_by">${t('split.by')}</label><select id="${pre}_by">${options(people.map(p => [p, p]), lastPayer(entries, people))}</select></div>
    <div><label for="${pre}_for">${t('split.for')}</label><select id="${pre}_for">${options([['', t('split.all')], ...people.map(p => [p, t('split.only', {name: p})])])}</select></div>`;
}
/** Pagador y destinatario leídos del formulario. */
export const payerOf = pre => ({by: $(`#${pre}_by`)?.value || null, forWhom: $(`#${pre}_for`)?.value || null});
