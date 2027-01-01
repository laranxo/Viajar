// Un gasto o ingreso ya apuntado, igual en Hoy y en Gastos: su línea, que al tocarla se abre con el detalle y los botones,
// y la ventana para corregirlo (js/formui.js) con los mismos datos que al apuntarlo (js/quickexp.js).
import {html} from './html.js';
import {t} from './i18n.js';
import {S, journal, routeOf, ensureJournal} from './model.js';
import {cname, currencies} from './countries.js';
import {PAY, SLEEP, FUEL_CAT} from './journal.js';
import {isFull} from './consumo.js';
import {TERRAINS} from './defaults.js';
import {catsOf, kindOfEntry, catName} from './cats.js';
import {editExpense} from './expenses.js';
import {getPhoto, putPhoto, compress, showPhoto} from './photos.js';
import {dropPhotos} from './profiles.js';
import {field, fullOptions, mapsItem, rowBtns, countryOptions, photoMenu} from './components.js';
import {peopleOf} from './split.js';
import {openForm, commitTyped} from './formui.js';
import {convText} from './fxcalc.js';
import {routeOptions} from './tripui.js';
import {on} from './events.js';
import {$, esc, fmt, fdate, list, toast, sure} from './util.js';
import {paid, cash, homeCur} from './money.js';

/** Origen del cambio de cada gasto (rateKind, guardado en los apuntes) → su texto en locales/ (exp.rk.*). */
const RATE_KEY = {propio: 'own', 'del día': 'day', paralelo: 'parallel', pendiente: 'pending'}; // i18n: no (identificadores guardados)

/** Un apunte en una línea (fecha o, con note, su nota; partida e importe); al tocarla se abre con lo demás y sus botones. */
export const expRow = (e, {note = false} = {}) => html`<details class="exp${e.kind === 'ingreso' ? ' inc' : ''}" id="exp_${e.id}" data-id="${e.id}"><summary>${note ? '' : html`<span class="small muted">${fdate(e.date, 'dm')}</span>`}
    <span class="exp-c">${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, S.settings)}${note && e.notes ? html` <span class="small muted">· ${e.notes}</span>` : ''}</span>${e.photo ? '📷' : ''}<b class="nobr">${cash(e.amount, e.cur, 2)}</b></summary>
  <p class="small">${[fdate(e.date), e.cur !== homeCur() && paid(e), `${cname(e.country)} ${e.city || ''}`.trim(), PAY[e.pay],
    e.by && (e.for?.length ? t('split.paidFor', {by: e.by, for: list(e.for)}) : t('split.paid', {by: e.by})),
    e.liters && `${fmt(e.liters, 1)} l`, e.odo && `${fmt(e.odo)} km${e.full === false ? ' ' + t('exp.notFull') : ''}`,
    e.cur !== 'EUR' && `${t('exp.rate', {v: fmt(e.rate, 4)})} ${RATE_KEY[e.rateKind] ? t(`exp.rk.${RATE_KEY[e.rateKind]}`) : ''}`].filter(Boolean).join(' · ')}</p>
  ${e.notes ? html`<p>${e.notes}</p>` : ''}
  ${rowBtns('expEdit', e.id, 'expDel', html`${photoMenu({act: 'expPhoto', id: `ep_${e.id}`, key: e.id, text: t('hoy.ticket'), has: !!e.photo, see: 'photoSee', del: 'expPhotoDel'})}${e.lat != null ? mapsItem(e) : ''}`)}</details>`;

/** La ventana de un apunte: lo mismo que al apuntarlo, relleno. Con su país y su moneda, aunque ya no estén en la ruta. */
function form(e) {
  const J = journal(), people = [...new Set([...peopleOf(J), ...(e.by ? [e.by] : [])])], fuel = e.cat === FUEL_CAT;
  const cats = {...catsOf(S.settings, kindOfEntry(e), {pick: true, keep: e.cat}), [e.cat]: catName(e, S.settings)};
  const own = e.rateKind === 'propio' && e.cur !== 'EUR' ? e.rate : null;
  return html`<div class="row qamt">
      ${field('amount', t('hoy.amount'), e.amount, 'number', [], 'data-in="conv" data-conv="amt"')}
      ${field('cur', t('hoy.cur'), e.cur, 'select', [...new Set([...currencies(), e.cur])].map(c => [c, c]), 'data-ch="conv" data-conv="cur"')}
    </div>
    <div class="convline"><span class="small" data-conv="out" aria-live="polite">${convText({amount: e.amount, cur: e.cur, rate: e.rate, country: e.country})}</span></div>
    <div class="row">
      ${field('cat', t('hoy.th.cat'), e.cat, 'select', Object.entries(cats), 'data-ch="expCat"')}${field('date', t('hoy.date'), e.date, 'date')}
      ${field('country', t('hoy.country'), null, 'opts', html`${e.country ? '' : html`<option value="">—</option>`}${countryOptions(e.country)}`, 'data-ch="conv" data-conv="country"')}
      ${field('pay', t('hoy.pay'), e.pay || '', 'select', [['', '—'], ...Object.entries(PAY)])}
    </div>
    <div class="row" id="expFuel" ${fuel ? '' : 'hidden'}>${field('liters', t('hoy.liters'), e.liters)}
      ${field('full', t('hoy.full'), null, 'opts', fullOptions(isFull(e) ? '1' : '0'))}
      ${field('terrain', t('hoy.terrain'), e.terrain || '', 'select', [['', t('hoy.terrain.mix')], ...Object.entries(TERRAINS).filter(([k]) => k !== 'ferry')])}</div>
    <div class="row">${field('notes', t('hoy.noteOpt'), e.notes || '', 'long')}</div>
    <div class="row">
      ${field('odo', t('hoy.odo'), e.odo)}${field('sleep', t('exp.sleep'), e.sleep || '', 'select', [['', t('u.no')], ...Object.entries(SLEEP)])}
      ${field('city', t('hoy.city'), e.city || '', 'text')}${field('rate', t('hoy.rate'), own, 'number', [], `placeholder="${esc(t('hoy.auto'))}" data-in="conv" data-conv="rate"`)}
      ${people.length > 1 && e.kind !== 'ingreso' ? html`${field('by', t('split.by'), e.by || '', 'select', [...e.by ? [] : [['', '—']], ...people.map(p => [p, p])])}
        ${(e.for?.length || 0) < 2 ? field('forWhom', t('split.for'), e.for?.[0] || '', 'select', [['', t('split.all')], ...people.map(p => [p, t('split.only', {name: p})])]) : ''}` : ''}
      ${J.scenario && (S.scenarios.length > 1 || !routeOf(J)) ? field('route', t('trip.route'), null, 'opts', routeOptions(J)) : ''}
    </div>`;
}
/** Abre la ventana de un apunte. */
export function openExpense(id) {
  const e = S.expenses.find(x => x.id === id);
  if (!e) return;
  openForm({title: e.kind === 'ingreso' ? t('exp.editInc') : t('exp.edit'), help: 'gastos.apuntes', body: form(e), save: async f => {
    if (!(f.amount > 0)) { toast(t('hoy.needAmount')); return false; }
    const to = S.scenarios.find(x => x.id === f.route), other = to && to !== routeOf(journal());
    const {route: _, ...x} = f;
    await editExpense(e, {...x, date: f.date || e.date, notes: f.notes.trim(), city: f.city.trim(), ...other && {journal: ensureJournal(to).id},
      full: e.full == null && e.cat === FUEL_CAT && (f.full === '1') === isFull(e) && (f.odo || null) === (e.odo || null)
        ? undefined : f.full === '1'}); // sin tocarlo, como estaba (sin marca, «lleno» depende del cuentakilómetros)
    return other ? t('trip.moved', {name: to.name}) : undefined;
  }});
}
on('click', 'expEdit', el => openExpense(el.dataset.id));
on('change', 'expCat', el => { $('#expFuel').hidden = el.value !== FUEL_CAT; });
on('click', 'expDel', async el => { if (!sure()) return; S.expenses = S.expenses.filter(x => x.id !== el.dataset.id); await dropPhotos([el.dataset.id]); return commitTyped(); });
/** El ticket de un apunte ya guardado: ponerlo, cambiarlo o borrarlo cuando quieras. */
on('change', 'expPhoto', async el => {
  const e = S.expenses.find(x => x.id === el.dataset.id), f = el.files[0]; if (!e || !f) return;
  try { await putPhoto(e.id, await compress(f)); } catch { return toast(t('doc.photo.fail')); }
  e.photo = true; toast(t('doc.photo.saved'));
  return commitTyped();
});
on('click', 'expPhotoDel', async el => {
  const e = S.expenses.find(x => x.id === el.dataset.id); if (!e || !sure()) return;
  e.photo = false; await dropPhotos([e.id]);
  return commitTyped();
});
on('click', 'photoSee', async el => {
  const p = await getPhoto(el.dataset.id), e = S.expenses.find(x => x.id === el.dataset.id);
  if (p) showPhoto(p, `${e?.date || ''} · ${fmt(e?.amount, 2)} ${e?.cur || ''}`); else toast(t('doc.photo.none'));
});
