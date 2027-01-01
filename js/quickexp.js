// Apuntar un gasto o ingreso: el mismo formulario rápido en Hoy y en Gastos (n.º 5 de «más intuitiva», aprobado por
// Manu el 2026-12-20; antes Gastos tenía otro de 10 campos). Importe y tocar la partida; ⛽ Combustible abre sus litros.
// En Gastos (dated) la fecha va a la vista y «Más» lleva además el cuentakilómetros y la noche, que rellenan el Diario.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S} from './model.js';
import {TERRAINS} from './defaults.js';
import {currencies, cname} from './countries.js';
import {PAY, SLEEP, FUEL_CAT, entriesOf} from './journal.js';
import {expenseCats, incomeCats, kindOfCat, catName} from './cats.js';
import {catsLink} from './catsui.js';
import {addExpense, tripNow} from './expenses.js';
import {peopleOf, lastPayer} from './split.js';
import {compress, showPhoto} from './photos.js';
import {options, countryOptions, fullOptions, photoMenu, NUM_INPUT} from './components.js';
import {on, commit} from './events.js';
import {commitTyped} from './formui.js';
import {$, fmt, fdate, today, toast, locate, toNum, sure} from './util.js';

/** Foto del próximo ticket (se guarda con el apunte) y pantalla donde se eligió: la de Hoy no pasa a un apunte de Gastos. */
let photo = null, photoAt = '';
const screenHash = () => globalThis.location?.hash || '';
const myPhoto = () => photoAt === screenHash() ? photo : null;

/** Partidas a la vista; el resto, en «Más» (Manu 2027-01-01). Sin apuntes aún, las más corrientes de un viaje. */
const TOP_CATS = 4, COMMON = ['vida', FUEL_CAT, 'generales', 'peajes']; // i18n: no (identificadores)
const rank = c => (COMMON.indexOf(c.k) + 1) || COMMON.length + 1;
/** Partidas de gasto, las que más usas primero. */
function catsByUse(st) {
  const n = {};
  S.expenses.forEach(e => { if (e.kind !== 'ingreso') n[e.cat] = (n[e.cat] || 0) + 1; });
  return Object.entries(expenseCats(st, {pick: true})).map(([k, name], i) => ({k, name, n: n[k] || 0, i})).sort((a, b) => b.n - a.n || rank(a) - rank(b) || a.i - b.i);
}

/** Botón de una partida: apunta al tocarlo; el de combustible abre antes sus litros. */
const catChip = c => c.k === FUEL_CAT
  ? html`<button class="chip" name="cat" value="${c.k}" data-fuel aria-controls="q_fuel" aria-expanded="false">⛽ ${c.name}</button>`
  : html`<button class="chip" name="cat" value="${c.k}">${c.name}</button>`;
/** Lo que se va a guardar y se cambia en «Más»: fecha (en Gastos), país, quién paga y la foto que espera. A la vista, para no apuntarlo mal. */
const defText = (date, country, by) => [date ? t('hoy.def.date', {date: fdate(date)}) : '', cname(country), by ? t('hoy.def.by', {by}) : '', myPhoto() ? '📷 ✓' : ''].filter(Boolean).join(' · ');

/**
 * Formulario de apuntar. J: diario; date: fecha del apunte (en Hoy, la del día que miras); country y cur: los de
 * partida; last: lastUsed(); odo: cuentakilómetros de referencia (placeholder); city: sitio del día.
 * dated: con la fecha, el cuentakilómetros y la noche (Gastos). corner: «?» en la esquina; more: el «?» de «Más».
 * A la vista, importe, moneda y las 4 partidas que más usas; lo demás, en «Más». cats: «✎ Partidas» bajo las demás partidas; Gastos lo tiene aparte.
 */
export function quickForm({J, date, country, cur, last = {}, odo = '', city = '', dated = false, corner = '', more, cats = true}) {
  const st = S.settings, people = peopleOf(J), cs = catsByUse(st);
  return html`<form id="qf" novalidate class="card" data-sub="quick" data-date="${date}">${corner}<button hidden disabled aria-hidden="true"></button>
    <div class="row qamt">
      <div><label for="q_amt">${t('hoy.amount')}</label><input ${NUM_INPUT} id="q_amt" required data-in="conv" data-conv="amt"></div>
      <div><label for="q_cur">${t('hoy.cur')}</label><select id="q_cur" data-ch="conv" data-conv="cur">${options(currencies().map(c => [c, c]), cur)}</select></div>
      <button type="button" class="calc-in" data-act="calcFrom" aria-label="${t('hoy.calcBtn')}" title="${t('hoy.calcBtn')}">🧮</button>
    </div>
    <div class="convline"><span class="small" data-conv="out" aria-live="polite"></span></div>
    <p class="small muted" id="q_def">${defText(dated && date, country, people.length > 1 && lastPayer(entriesOf(J.id), people))}</p>
    <label class="chk small"><input type="checkbox" id="q_loc"> 📍 ${t('stops.hereBtn')}</label>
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
    <div class="chips four">${cs.slice(0, TOP_CATS).map(catChip)}</div>
    <details class="fx"><summary class="small">${dated ? t('exp.moreFields') : t('hoy.more')} ${hq(more)}</summary>
    <p class="small">${t('hoy.otherCats')}</p>
    <div class="chips">${cs.slice(TOP_CATS).map(catChip)}</div>
    ${cats ? html`<div class="row tight">${catsLink()}</div>` : ''}
    <p class="small">${t('hoy.extra')}</p>
    ${people.length > 1 ? html`<div class="row">${payerFields('q', people, entriesOf(J.id))}</div>` : ''}
    <div class="wide-field"><label for="q_n">${t('hoy.noteOpt')}</label><input id="q_n" placeholder="${t('hoy.noteEg')}"></div>
    <div class="btns">${ticket()}</div>
    <div class="row">
      ${dated ? html`<div><label for="q_date">${t('hoy.date')}</label><input type="date" id="q_date" value="${date}"></div>` : ''}
      <div><label for="q_c">${t('hoy.country')}</label><select id="q_c" data-ch="conv" data-conv="country">${countryOptions(country)}</select></div>
      <div><label for="q_pay">${t('hoy.pay')}</label><select id="q_pay">${options(Object.entries(PAY), last.pay || 'efectivo')}</select></div>
      <div><label for="q_city">${t('hoy.city')}</label><input id="q_city" value="${city}"></div>
      <div><label for="q_rate">${t('hoy.rate')}</label><input ${NUM_INPUT} id="q_rate" placeholder="${t('hoy.auto')}" data-in="conv" data-conv="rate"></div>
      ${dated ? html`<div><label for="q_dodo">${t('hoy.odo')}</label><input type="number" inputmode="numeric" id="q_dodo" placeholder="${t('exp.optional')}"></div>
      <div><label for="q_sleep">${t('exp.sleep')}</label><select id="q_sleep">${options([['', t('u.no')], ...Object.entries(SLEEP)])}</select></div>` : ''}
    </div>
    <p class="small">${t('hoy.income')}</p>
    <div class="chips">${Object.entries(incomeCats(st, {pick: true})).map(([k, name]) => html`<button class="chip inc" name="cat" value="${k}">＋ ${name}</button>`)}</div>
    </details>
  </form>`;
}

// la línea de lo que se va a guardar, al día con lo que se cambie en «Más»
const syncDef = () => { const d = $('#q_date'); $('#q_def').textContent = defText(d && (d.value || today()), $('#q_c').value, $('#q_by')?.value); };
/** Tras repintar y devolver lo escrito: la línea de lo que se guarda, el cambio y, si había litros, el repostaje abierto. */
export function syncQuick() {
  if (!$('#q_def')) return;
  syncDef();
  if ($('#q_l').value || $('#q_odo').value) { $('#q_fuel').hidden = false; $('#qf [data-fuel]')?.setAttribute('aria-expanded', 'true'); } // i18n: no (selector)
  $('#q_amt').dispatchEvent(new Event('input', {bubbles: true}));
}
globalThis.document?.addEventListener?.('change', e => { if (e.target.closest?.('#qf')) syncDef(); });

/** El botón del ticket del apunte que aún no está guardado: cámara o galería y, si ya hay, verla o borrarla. */
const ticket = () => photoMenu({act: 'hoyPhoto', id: 'q_photo', text: t('hoy.ticket'), has: !!myPhoto(), see: 'hoyPhotoSee', del: 'hoyPhotoDel', cls: 'q-ph'}); // i18n: no (clase)
const showTicket = () => { const el = $('#qf .q-ph'); if (el) el.outerHTML = String(ticket()); syncDef(); }; // i18n: no (selector)
on('click', 'hoyPhotoSee', () => showPhoto(myPhoto(), t('hoy.ticket')));
on('click', 'hoyPhotoDel', () => { if (!sure()) return; photo = null; showTicket(); });
// sin repintar: se perdería lo ya escrito (importe, nota, la fecha de Gastos…); solo se marca el botón con ✓
on('change', 'hoyPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { photo = await compress(f); photoAt = screenHash(); toast(t('hoy.photoOk')); showTicket(); } catch { toast(t('doc.photo.fail')); }
});
/** ¿Se está guardando un apunte? (con «📍 Donde estoy» puede tardar unos segundos). */
let saving = false;
on('submit', 'quick', async (form, e) => {
  const cat = e.submitter?.value, box = $('#q_fuel');
  if (!cat) return toast(t('hoy.needCat'));
  const amount = toNum($('#q_amt').value); // admite «12,5» y «12.5» (C-02)
  if (!(amount > 0)) return toast(t('hoy.needAmount'));
  // la partida Combustible no apunta al momento: abre litros, cuentakilómetros y lleno, y se apunta con su botón
  if (e.submitter.hasAttribute('data-fuel') && box.hidden) { box.hidden = false; e.submitter.setAttribute('aria-expanded', 'true'); box.scrollIntoView({block: 'nearest'}); $('#q_l').focus(); return; }
  // todo se lee antes de esperar al GPS o a la red: si mientras cambias de ruta, sigue siendo del viaje en que lo apuntaste
  const fuel = cat === FUEL_CAT, cur = $('#q_cur').value, img = myPhoto(), loc = $('#q_loc').checked;
  // cuentakilómetros: el del repostaje o, en Gastos, el de «Más»; con él o con la noche, el día del Diario se rellena solo
  const odo = +((fuel && $('#q_odo').value) || $('#q_dodo')?.value) || null, sleep = $('#q_sleep')?.value || null;
  const x = {trip: tripNow(), date: $('#q_date')?.value || form.dataset.date || today(), country: $('#q_c').value, city: $('#q_city').value.trim(), cat, amount, cur,
    rate: toNum($('#q_rate').value) || null, odo, sleep,
    ...(fuel ? {liters: toNum($('#q_l').value) || null, full: $('#q_full').value === '1', terrain: $('#q_ter').value} : {}),
    pay: $('#q_pay').value, notes: $('#q_n').value.trim(), ...payerOf('q')};
  if (saving) return; // esperando al GPS: otro toque no lo apunta dos veces
  saving = true;
  try { await addExpense({...x, pos: loc ? await locate({timeout: 10000}) : null}, img); } finally { saving = false; }
  photo = null;
  const kind = kindOfCat(S.settings, cat), v = {v: `${fmt(amount, 2)} ${cur}`, cat: catName({cat, kind}, S.settings)};
  toast((kind === 'ingreso' ? t('hoy.addedInc', v) : t('hoy.addedExp', v)) + ($('#q_dodo') && (odo || sleep) ? ' ' + t('exp.toDiary') : ''));
  return commitTyped(commit, '#hf'); // «El día» a medio escribir no se pierde
});

/** «Pagó» y «Para» del formulario (pre: e en Gastos, q en Hoy), solo si el diario tiene dos personas o más. */
export function payerFields(pre, people, entries) {
  if (people.length < 2) return '';
  return html`<div><label for="${pre}_by">${t('split.by')}</label><select id="${pre}_by">${options(people.map(p => [p, p]), lastPayer(entries, people))}</select></div>
    <div><label for="${pre}_for">${t('split.for')}</label><select id="${pre}_for">${options([['', t('split.all')], ...people.map(p => [p, t('split.only', {name: p})])])}</select></div>`;
}
/** Pagador y destinatario leídos del formulario. */
export const payerOf = pre => ({by: $(`#${pre}_by`)?.value || null, forWhom: $(`#${pre}_for`)?.value || null});
