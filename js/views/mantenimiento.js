// Mantenimiento: cuentakilómetros, plan del fabricante, estado de cada tarea, recambios para el viaje y talleres por país.
import {html, th} from '../html.js';
import {getLang, t} from '../i18n.js';
import {missing, hq, ans, titled} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, scn, journal} from '../model.js';
import {currencies, ccur} from '../countries.js';
import {compute} from '../calc.js';
import {maintOdo} from '../tripnow.js';
import {options, field, readFields, actionBar, countryOptions} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, today, uid, toast, shortName, fdate, days, download, slug} from '../util.js';
import {cash} from '../money.js';
import {PLANS, defaultMaint, genericMaint, applyPlan, interval, taskStatus, tripDue, shownTask, LOG_KINDS, LOG_ICON, logRows, doneLog} from '../maint.js';
import {entriesOf, daysOf, lastUsed} from '../journal.js';
import {addExpense} from '../expenses.js';
import {xlsx} from '../xlsx.js';
import {vtype} from '../vehicles.js';
import {workshopsView} from '../workshops.js';
import {brandOf} from '../brands.js';

/** Clase de color de cada estado; su nombre en locales/ (maint.st.*). */
/** Distintivo de la tarea: cada cuántos km toca (antes «MI», «M2», «M3», el nombre del servicio en el manual, que no se entendía). */
const svcBadge = (x, m) => { const iv = interval(x, m); return iv || x.svc ? html`<span class="svc" title="${x.svc ? t('maint.svc', {svc: x.svc}) : ''}">${iv ? `${fmt(iv)} km` : x.svc}</span>` : ''; };
const ST = {vencido: 'bad', pronto: 'warn', ok: 'ok', sindato: 'mut'};

/** Con más tareas sin dato que estas, van juntas y plegadas tras una línea (n.º 10 de «más intuitiva»). */
const FEW = 3;
/** Tareas: las que tienen cuenta a la vista; las «sin dato» (sin km ni fecha de la última vez), juntas al final si son muchas. */
function taskList(rows, one) {
  const none = rows.filter(r => r.s.st === 'sindato');
  if (none.length <= FEW) return rows.map(one);
  return html`${rows.filter(r => r.s.st !== 'sindato').map(one)}<details class="card grp-all" id="mt_sindato"><summary>${t('maint.noDataGroup', {n: none.length})}</summary>
    ${none.map(one)}</details>`;
}

/** Por qué «Toca en el viaje» no enseña nada: sin plan, sin cuentakilómetros, sin ruta o porque no toca nada. */
const noTrip = (m, legs) => !m.tasks.length ? t('need.plan') : m.odo == null || m.odo === '' ? t('maint.needOdo') : legs.length ? t('need.maintNone') : t('need.route');

/** «Tareas» de un vehículo sin plan: cargar el orientativo de su tipo, el del manual Iveco o empezar con una propia. */
const noPlan = (V, iveco) => html`<h2 id="tareas">${t('maint.tasks')} ${hq('mantenimiento.plan')}</h2><div class="card miss"><p>${t('maint.none')}</p><div class="btns">
    <button class="pri" data-act="mGeneric">${t('maint.loadGeneric', {type: getLang() === 'de' ? vtype(V).label : vtype(V).label.toLowerCase()})}</button>
    ${iveco ? html`<button data-act="mLoad">${t('maint.loadIveco')}</button>` : ''}<button data-act="mAdd">${t('maint.add')}</button></div></div>`;

/** Pinta Mantenimiento: cuentakilómetros, plan, qué toca en el viaje, tareas y talleres. */
export function view() {
  const V = S.vehicle, m = V.maint, iveco = brandOf(V, DB.brands)?.id === 'iveco'; // el plan del manual es de un Iveco Eurocargo 4x4
  const R = compute(scn()), end = R.cal.at(-1)?.to;
  const due = m.tasks.length && m.odo != null && m.odo !== '' ? tripDue(m, R.legs, S.settings.start, end) : [];
  const rows = m.tasks.map(task => ({task: shownTask(task), s: taskStatus(task, m)}));
  const order = {vencido: 0, pronto: 1, ok: 2, sindato: 3};
  rows.sort((a, b) => order[a.s.st] - order[b.s.st] || (a.s.left ?? 1e9) - (b.s.left ?? 1e9));
  const late = rows.filter(r => r.s.st === 'vencido').length;
  const next = late ? html`<b class="bad">${t('fold.a.late', {n: late})}</b>` : rows[0]?.s.left != null ? t('fold.a.in', {km: fmt(rows[0].s.left)}) : '';
  return html`<h1>${t('nav.tab.mantenimiento')} <span class="small muted">· ${V.name}</span></h1>
  ${m.tasks.length && (m.odo == null || m.odo === '') ? html`<div class="warn">${t('maint.needOdo')}</div>` : ''}
  <div>${titled('mantenimiento.km')}
  <div class="card mgrid">
    <div><label for="m_odo">${t('hoy.odo')}</label><input id="m_odo" type="number" inputmode="numeric" data-ch="mOdo" value="${m.odo ?? ''}"></div>
    ${m.tasks.some(x => x.svc) ? html`<div><label for="m_plan">${t('maint.plan')}</label><select id="m_plan" data-ch="mPlan">${options(Object.entries(PLANS).map(([k, p]) => [k, p.name]), m.plan)}</select></div>
    <div><label for="m_s">${t('maint.sulphur')}</label><select id="m_s" data-ch="mSulphur">${options([['0', t('u.no')], ['1', t('maint.sulphur.yes')]], m.sulphur ? '1' : '0')}</select></div>` : ''}
  </div></div>
  ${due.length ? html`<h2>${t('maint.trip')} <span class="small muted">· ${shortName(scn().name)}</span> ${hq('mantenimiento.viaje')}${ans(t('fold.a.tasks', {n: due.length}))}</h2>
    <ul class="dense">${due.map(x => html`<li><b>${x.atKm === 0 ? t('maint.due.before') : x.atKm != null ? `km ${fmt(x.atKm)}` : t('maint.due.date')}</b> · ${x.t.name.split(':')[0]}${x.where && x.atKm ? html` <span class="muted">(${x.where})</span>` : ''}${x.t.parts ? html`<div class="small">${t('maint.take', {parts: x.t.parts})}</div>` : ''}</li>`)}</ul>` : missing('mantenimiento.viaje', noTrip(m, R.legs))}
  ${!m.tasks.length ? noPlan(V, iveco) : html`<h2>${t('maint.tasks')} ${hq('mantenimiento.tareas')}${ans(next)}</h2>
  ${taskList(rows, ({task: x, s}) => { const cls = ST[s.st], txt = t(`maint.st.${s.st}`); return html`<details class="task ${cls}" id="mtask_${x.id}">
    <summary><span class="dot ${cls}" title="${txt}"></span>${svcBadge(x, m)}<span class="tn">${x.name.split(':')[0]}</span><span class="tl">${s.left != null ? (s.left <= 0 ? t('maint.past', {km: fmt(-s.left)}) : `${fmt(s.left)} km`) : s.daysLeft != null ? days(s.daysLeft) : txt}</span></summary>
    ${x.name.includes(':') ? html`<p class="small">${x.name.split(':').slice(1).join(':').trim()}</p>` : ''}
    <div class="row tight">
      <div><label for="mt_${x.id}_lastKm">${t('maint.f.lastKm')}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_lastKm" data-k="lastKm" value="${x.lastKm ?? ''}"></div>
      <div><label for="mt_${x.id}_lastDate">${t('hoy.date')}</label><input type="date" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_lastDate" data-k="lastDate" value="${x.lastDate || ''}"></div>
      <div><label for="mt_${x.id}_every">${t('maint.f.every')}${x.oil && m.sulphur ? ' ×½' : ''}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_every" data-k="every" value="${x.every ?? ''}"></div>
      <div><label for="mt_${x.id}_months">${t('maint.f.months')}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_months" data-k="months" value="${x.months ?? ''}"></div>
    </div>
    <p class="small">${s.nextKm != null ? html`${th('maint.next', {km: html`<b>${fmt(s.nextKm)} km</b>`, every: fmt(interval(x, m))})} ` : ''}${s.due ? t('maint.byDate', {date: fdate(s.due)}) + ' ' : ''}</p>
    <label for="mt_${x.id}_parts">${t('maint.f.parts')}</label><textarea rows="2" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_parts" data-k="parts">${x.parts || ''}</textarea>
    <p class="small muted">${x.svc ? t('maint.svc', {svc: x.svc}) + ' · ' : ''}${x.src || t('maint.own')}${x.parts && x.svc ? ' · ' + t('maint.partsFile') : ''}</p>
    <div class="row tight"><button class="sm pri" data-act="mDone" data-id="${x.id}">${t('maint.done')}</button><button class="sm danger" data-act="mDel" data-id="${x.id}">✕ ${t('maint.del')}</button></div>
  </details>`; })}
  <div class="row tight"><button class="sm" data-act="mAdd">${t('maint.add')}</button></div>
  ${PLANS[m.plan] ? html`<p class="small muted">${t('maint.manual', {note: PLANS[m.plan].note, km: fmt(PLANS[m.plan].first || 0)})}</p>` : ''}
  ${m.plan === 'generico' ? html`<div class="warn info">${t('maint.generic')}${iveco ? html` <button class="sm" data-act="mLoad">${t('maint.loadIveco')}</button>` : ''}</div>` : ''}`}
  ${logView(m)}
  ${workshopsView()}
  ${askForum('vehiculo')}`;
}

/** Apunte del historial que se está editando: su id, 'averia' o 'arreglo' para uno nuevo, o null. */
let editing = null; // id del apunte que se edita, o el tipo (LOG_KINDS) de uno nuevo
const kind = k => t(`maint.log.kind.${k}`);
/** Historial del vehículo y registro de averías (D-05): cada «Hecho», avería y arreglo con fecha, km, taller y coste. */
function logView(m) {
  const rows = logRows(m, S.expenses);
  return html`<h2>${t('maint.log')} ${hq('mantenimiento.historial')}${ans(rows.length || '')}</h2>
  ${actionBar('', html`<button class="pri" data-act="mLogNew" data-k="arreglo">＋ ${t('maint.log.new')}</button>${rows.length ? html`<button data-act="mLogXlsx">💾 ${t('maint.log.xlsx')}</button>` : ''}`)}
  ${LOG_KINDS.includes(editing) ? logForm({kind: editing, date: today(), km: m.odo ?? null}, true) : ''}
  ${rows.length ? html`<ul class="dense mlog">${rows.map(x => x.id === editing ? html`<li>${logForm(x)}</li>` : html`<li data-row="mLogEdit" data-id="${x.id}">
    <b>${LOG_ICON[x.kind]} ${x.title || kind(x.kind)}</b> <span class="small muted">· ${fdate(x.date)}${x.km != null ? ` · ${fmt(x.km)} km` : ''}${x.place ? ` · ${x.place}` : ''}</span>
    ${x.fix || x.parts || x.shop || x.cost ? html`<div class="small">${[x.fix, x.parts && t('maint.log.partsIs', {p: x.parts}), x.shop, x.cost ? cash(x.cost, x.cur || 'EUR', 2) : ''].filter(Boolean).join(' · ')}</div>` : ''}
    ${x.note ? html`<div class="small muted">${x.note}</div>` : ''}
    <button class="sm" data-act="mLogEdit" data-id="${x.id}" aria-label="${t('u.edit')}" title="${t('u.edit')}">✎</button></li>`)}</ul>` : html`<p class="small muted">${t('maint.log.none')}</p>`}`;
}

/** Formulario de un apunte del historial (nuevo: también «Apuntar el coste en Gastos»). */
function logForm(x, isNew = false) {
  const L = lastUsed(entriesOf(journal().id), daysOf(journal().id));
  const linked = x.expense ? 'disabled' : ''; // el coste ya está en Gastos: se cambia allí (un solo sitio)
  return html`<div class="card" id="mLogForm" data-id="${isNew ? '' : x.id}">
    <div class="row">${field('kind', t('maint.log.kind'), x.kind, 'select', LOG_KINDS.map(k => [k, `${LOG_ICON[k]} ${kind(k)}`]))}
      ${field('date', t('hoy.date'), x.date, 'date')}${field('km', t('maint.f.km'), x.km)}</div>
    <div class="row">${field('title', t('maint.log.title'), x.title || '', 'text')}${field('place', t('maint.log.place'), x.place || '', 'text')}</div>
    <div class="row">${field('fix', t('maint.log.fix'), x.fix || '', 'text')}${field('parts', t('maint.log.parts'), x.parts || '', 'text')}</div>
    <div class="row">${field('shop', t('maint.log.shop'), x.shop || '', 'text')}${field('cost', t('maint.log.cost'), x.cost, 'number', [], linked)}
      ${field('cur', t('hoy.cur'), x.cur || L.cur || ccur(L.country), 'select', currencies().map(c => [c, c]), linked)}</div>
    ${field('note', t('j.th.note'), x.note || '', 'text')}
    ${!x.expense ? html`<div class="row"><label class="btn"><input type="checkbox" id="mLogExp" checked> ${t('maint.log.toExpense')}</label>
      <div><label for="mLogC">${t('hoy.country')}</label><select id="mLogC">${countryOptions(L.country)}</select></div></div>` : html`<p class="small muted">${t('maint.log.inExpenses')}</p>`}
    <div class="btns"><button class="pri" data-act="mLogSave">${t('u.save')}</button><button data-act="mLogCancel">${t('u.cancel')}</button>${isNew ? '' : html`<button class="danger" data-act="mLogDel" data-id="${x.id}">✕ ${t('u.delete')}</button>`}</div>
  </div>`;
}

const task = id => S.vehicle.maint.tasks.find(x => x.id === id);
const num = v => v === '' ? null : +v;
on('change', 'mOdo', el => { 
  const odo = num(el.value);
  maintOdo(odo, today(), d => confirm(t('maint.odoFixAsk', {date: fdate(d.date), was: fmt(d.odo), odo: fmt(odo)})));
  return commit();
});
on('change', 'mPlan', el => { applyPlan(S.vehicle.maint, el.value); toast(t('maint.planSet')); return commit(); });
on('change', 'mSulphur', el => { S.vehicle.maint.sulphur = el.value === '1'; return commit(); });
on('change', 'mTask', el => { const x = task(el.dataset.id), k = el.dataset.k; x[k] = ['lastKm', 'every', 'months'].includes(k) ? num(el.value) : el.value; return commit(); });
on('click', 'mDone', el => {
  const m = S.vehicle.maint, x = task(el.dataset.id);
  if (m.odo == null) return toast(t('maint.odoFirst'));
  x.lastKm = m.odo; x.lastDate = today();
  (m.log ||= []).push(doneLog(x, m.odo, today(), uid())); // queda en el historial aunque la tarea se vuelva a hacer
  toast(t('maint.noted'));
  return commit();
});
on('click', 'mDel', el => {
  if (!confirm(t('maint.del.confirm'))) return;
  const m = S.vehicle.maint; m.tasks = m.tasks.filter(x => x.id !== el.dataset.id);
  return commit();
});
on('click', 'mAdd', () => {
  S.vehicle.maint.tasks.push({id: uid(), name: t('maint.new'), every: 10000, months: null, lastKm: null, lastDate: '', parts: '', src: ''});
  return commit();
});
on('click', 'mLogNew', el => { editing = el.dataset.k; render(); $('#mLogForm input')?.focus(); }); // i18n: no (selector)
on('click', 'mLogEdit', el => { editing = el.dataset.id; render(); });
on('click', 'mLogCancel', () => { editing = null; render(); });
on('click', 'mLogDel', el => {
  if (!confirm(t('maint.log.delAsk'))) return;
  const m = S.vehicle.maint; m.log = (m.log || []).filter(x => x.id !== el.dataset.id); editing = null;
  return commit();
});
on('click', 'mLogSave', async el => {
  const box = $('#mLogForm'), f = readFields(box), m = S.vehicle.maint, old = (m.log || []).find(x => x.id === box.dataset.id);
  if (!f.title && !f.fix) return toast(t('maint.log.empty'));
  if (old?.expense && !S.expenses.some(e => e.id === old.expense)) delete old.expense; // su gasto se borró en Gastos
  if (old?.expense) { delete f.cost; delete f.cur; } // enlazado: el coste se cambia en Gastos
  el.disabled = true; // el cambio del día puede tardar unos segundos: un segundo toque no lo apunta dos veces
  const x = Object.assign(old || {id: uid()}, f);
  if (!old) (m.log ||= []).push(x);
  editing = null;
  // sin km: el gasto no toca los días del diario ni el cuentakilómetros (puede ser un arreglo de antes del viaje)
  if (!x.expense && f.cost > 0 && $('#mLogExp')?.checked) x.expense = (await addExpense({date: f.date || today(), country: $('#mLogC').value, cat: 'mantenimiento', amount: f.cost, cur: f.cur, notes: [LOG_ICON[f.kind], f.title, f.fix, f.shop].filter(Boolean).join(' · ')})).id;
  toast(t('maint.log.saved'));
  return commit();
});
on('click', 'mLogXlsx', () => {
  const m = S.vehicle.maint;
  download(`${t('maint.log.file')}_${slug(S.vehicle.name)}_${today()}.xlsx`, xlsx([{name: t('maint.log'), rows: [
    [t('hoy.date'), t('maint.f.km'), t('maint.log.kind'), t('maint.log.title'), t('maint.log.place'), t('maint.log.fix'), t('maint.log.parts'), t('maint.log.shop'), t('maint.log.cost'), t('hoy.cur'), t('j.th.note')],
    ...logRows(m, S.expenses).map(x => [x.date, x.km, kind(x.kind), x.title || '', x.place || '', x.fix || '', x.parts || '', x.shop || '', x.cost, x.cur || '', x.note || ''])]}]),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});
on('click', 'mGeneric', () => { const m = S.vehicle.maint; Object.assign(m, genericMaint(S.vehicle.type), {odo: m.odo, odoDate: m.odoDate}); return commit(); });
on('click', 'mLoad', () => {
  const m = S.vehicle.maint;
  if (m.tasks.length && !confirm(t('maint.loadAsk'))) return; // se pierden los km y fechas apuntados
  Object.assign(m, defaultMaint(), {odo: m.odo, odoDate: m.odoDate});
  return commit();
});
