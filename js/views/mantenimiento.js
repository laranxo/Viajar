// Mantenimiento: cuentakilómetros, plan del fabricante, estado de cada tarea, recambios para el viaje y talleres por país.
import {html, th} from '../html.js';
import {getLang, t} from '../i18n.js';
import {missing, hq, ans, titled} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, startOf, DB, scn, journal} from '../model.js';
import {currencies} from '../countries.js';
import {compute} from '../calc.js';
import {maintOdo, odoNow} from '../tripnow.js';
import {options, field, actionBar, routeCountryOptions, rowBtns} from '../components.js';
import {openForm} from '../formui.js';
import {on, commit} from '../events.js';
import {$, fmt, today, uid, toast, shortName, fdate, days, download, slug, sure} from '../util.js';
import {cash} from '../money.js';
import {PLANS, defaultMaint, genericMaint, applyPlan, interval, taskStatus, tripDue, shownTask, LOG_KINDS, LOG_ICON, logRows, doneLog} from '../maint.js';
import {entriesOf, daysOf, suggested} from '../journal.js';
import {addExpense, editExpense} from '../expenses.js';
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
  const due = m.tasks.length && m.odo != null && m.odo !== '' ? tripDue(m, R.legs, startOf(), end) : [];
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
    <p class="small">${[x.lastKm != null && x.lastKm !== '' || x.lastDate ? t('maint.lastIs', {v: [x.lastKm != null && x.lastKm !== '' ? `${fmt(x.lastKm)} km` : '', x.lastDate ? fdate(x.lastDate) : ''].filter(Boolean).join(' · ')}) : t('maint.st.sindato'),
      x.every ? `${t('maint.f.every')}: ${fmt(x.every)}${x.oil && m.sulphur ? ' ×½' : ''}` : '', x.months ? `${t('maint.f.months')}: ${fmt(x.months)}` : ''].filter(Boolean).join(' · ')}</p>
    <p class="small">${s.nextKm != null ? html`${th('maint.next', {km: html`<b>${fmt(s.nextKm)} km</b>`, every: fmt(interval(x, m))})} ` : ''}${s.due ? t('maint.byDate', {date: fdate(s.due)}) + ' ' : ''}</p>
    ${x.parts ? html`<p class="small">${t('maint.f.parts')}: ${x.parts}</p>` : ''}
    <p class="small muted">${x.svc ? t('maint.svc', {svc: x.svc}) + ' · ' : ''}${x.src || t('maint.own')}${x.parts && x.svc ? ' · ' + t('maint.partsFile') : ''}</p>
    <div class="btns"><button class="sm pri" data-act="mDone" data-id="${x.id}">✓ ${t('maint.done')}</button></div>
    ${rowBtns('mEdit', x.id, 'mDel')}
  </details>`; })}
  <div class="row tight"><button class="sm" data-act="mAdd">${t('maint.add')}</button></div>
  ${PLANS[m.plan] ? html`<p class="small muted">${t('maint.manual', {note: PLANS[m.plan].note, km: fmt(PLANS[m.plan].first || 0)})}</p>` : ''}
  ${m.plan === 'generico' ? html`<div class="warn info">${t('maint.generic')}${iveco ? html` <button class="sm" data-act="mLoad">${t('maint.loadIveco')}</button>` : ''}</div>` : ''}`}
  ${logView(m)}
  ${workshopsView()}
  ${askForum('vehiculo')}`;
}

const kind = k => t(`maint.log.kind.${k}`);
/** Historial del vehículo y registro de averías (D-05): cada «Hecho», avería y arreglo con fecha, km, taller y coste. */
function logView(m) {
  const rows = logRows(m, S.expenses);
  return html`<h2>${t('maint.log')} ${hq('mantenimiento.historial')}${ans(rows.length || '')}</h2>
  ${actionBar('', html`<button class="pri" data-act="mLogNew">＋ ${t('maint.log.new')}</button>${rows.length ? html`<button data-act="mLogXlsx">💾 ${t('maint.log.xlsx')}</button>` : ''}`)}
  ${rows.length ? html`<div class="card exps mlog">${rows.map(x => html`<details class="exp" id="mlog_${x.id}" data-id="${x.id}"><summary><span class="small muted">${fdate(x.date, 'dm')}</span>
    <span class="exp-c">${LOG_ICON[x.kind]} ${x.title || kind(x.kind)}</span>${x.cost ? html`<b class="nobr">${cash(x.cost, x.cur || 'EUR', 2)}</b>` : ''}</summary>
    <p class="small">${[fdate(x.date), x.km != null && `${fmt(x.km)} km`, x.place, x.fix, x.parts && t('maint.log.partsIs', {p: x.parts}), x.shop].filter(Boolean).join(' · ')}</p>
    ${x.note ? html`<p class="small muted">${x.note}</p>` : ''}
    ${rowBtns('mLogEdit', x.id, 'mLogDel')}</details>`)}</div>` : html`<p class="small muted">${t('maint.log.none')}</p>`}`;
}

/**
 * La ventana de una avería, un arreglo o una revisión: la misma para apuntarla, para corregirla y para «Hecho hoy» de una
 * tarea (x.task), que viene con sus datos puestos. El coste va también a Gastos si lo marcas; ya enlazado, al cambiarlo
 * aquí cambia allí.
 */
function openLog(x, isNew = false) {
  const J = journal(), L = suggested(entriesOf(J.id), daysOf(J.id)), linked = S.expenses.find(e => e.id === x.expense);
  openForm({title: isNew ? t(x.task ? 'maint.done' : 'maint.log.new') : t('maint.log.edit'), help: 'mantenimiento.historial', body: html`
    <div class="row">${field('kind', t('maint.log.kind'), x.kind, 'select', LOG_KINDS.map(k => [k, `${LOG_ICON[k]} ${kind(k)}`]))}
      ${field('date', t('hoy.date'), x.date, 'date')}${field('km', t('maint.f.km'), x.km)}</div>
    <div class="row">${field('title', t('maint.log.title'), x.title || '', 'long')}${field('place', t('maint.log.place'), x.place || '', 'text')}</div>
    <div class="row">${field('fix', t('maint.log.fix'), x.fix || '', 'text')}${field('parts', t('maint.log.parts'), x.parts || '', 'text')}</div>
    <div class="row">${field('shop', t('maint.log.shop'), x.shop || '', 'text')}${field('cost', t('maint.log.cost'), x.cost)}
      ${field('cur', t('hoy.cur'), x.cur || L.cur, 'select', [...new Set([...currencies(), x.cur || L.cur])].map(c => [c, c]))}</div>
    <div class="row">${field('note', t('j.th.note'), x.note || '', 'long')}</div>
    ${linked ? html`<p class="small muted">${t('maint.log.inExpenses')}</p>` : html`<div class="row"><label class="btn"><input type="checkbox" data-k="toExpense" ${isNew || !x.cost ? 'checked' : ''}> ${t('maint.log.toExpense')}</label>
      ${field('country', t('hoy.country'), null, 'opts', routeCountryOptions(L.country))}</div>`}`,
  save: f => saveLog(x, f, isNew)});
}
/**
 * La tarea de un apunte «Hecho»: su última vez pasa a la del apunte, si es la más reciente o la que había puesto él. was: la
 * fecha y los km de antes, al corregirlo; si no cambian, la tarea se queda como está (puede que la hayas corregido tú).
 */
function touchTask(x, was) {
  const k = x.task && task(x.task);
  if (!k || !x.date) return;
  if (was && was.date === x.date && (was.km ?? null) === (x.km ?? null)) return;
  const mine = was && k.lastDate === was.date && (k.lastKm ?? null) === (was.km ?? null);
  if (mine || !k.lastDate || (was ? x.date > k.lastDate : x.date >= k.lastDate)) { k.lastDate = x.date; if (x.km != null || mine) k.lastKm = x.km; }
}
async function saveLog(x, {toExpense, country, ...f}, isNew) {
  const m = S.vehicle.maint, old = isNew ? null : (m.log || []).find(y => y.id === x.id), e = S.expenses.find(g => g.id === x.expense);
  if (!f.title && !f.fix) { toast(t('maint.log.empty')); return false; }
  f.date ||= x.date || today();
  if (x.task && f.km == null && task(x.task)?.every) { toast(t('maint.odoFirst')); return false; }
  if (e && !(f.cost > 0)) { toast(t('hoy.needAmount')); return false; }
  const was = old && {date: old.date, km: old.km}, y = Object.assign(old || {id: uid(), ...x.task && {task: x.task}}, f);
  if (!old) (m.log ||= []).push(y);
  if (y.expense && !e) delete y.expense; // su gasto se borró en Gastos
  touchTask(y, was);
  // un solo cuentakilómetros en toda la app; un arreglo de antes de la última lectura no dice cuánto marca hoy
  const seen = [m.odoDate, odoNow()?.date].filter(Boolean).sort().at(-1) || today();
  if (isNew && f.km > (+m.odo || 0) && f.date >= seen) maintOdo(f.km, f.date, askFix(f.km));
  const notes = [LOG_ICON[f.kind], f.title, f.fix, f.shop].filter(Boolean).join(' · ');
  // enlazado: el coste (y el día, si era el mismo) cambia también en Gastos
  if (e && (e.amount !== f.cost || e.cur !== f.cur || was.date !== f.date)) await editExpense(e, {date: e.date === was.date ? f.date : e.date, country: e.country, cat: e.cat, amount: f.cost, cur: f.cur, notes: e.notes, pay: e.pay});
  // sin km: el gasto no toca los días del diario ni el cuentakilómetros (puede ser un arreglo de antes del viaje)
  else if (!e && f.cost > 0 && toExpense) y.expense = (await addExpense({date: f.date, country, cat: 'mantenimiento', amount: f.cost, cur: f.cur, notes})).id;
  return t('maint.log.saved');
}

/** La ventana de una tarea: la misma para «＋ Tarea propia» (x sin id) y para «✎ Editar». */
function openTask(x = {}) {
  openForm({title: x.id ? t('maint.edit') : t('maint.new'), help: 'mantenimiento.tareas', body: html`
    <div class="row">${field('name', t('u.name'), x.name || '', 'long')}</div>
    <div class="row">${field('every', t('maint.f.every'), x.every)}${field('months', t('maint.f.months'), x.months)}</div>
    <div class="row">${field('lastKm', t('maint.f.lastKm'), x.lastKm)}${field('lastDate', t('maint.f.lastDate'), x.lastDate || '', 'date')}</div>
    <div class="row">${field('parts', t('maint.f.parts'), x.parts || '', 'area')}</div>`, save: f => {
    f.name = f.name.trim();
    if (!f.name) { toast(t('u.noName')); return false; }
    if (!x.id) { S.vehicle.maint.tasks.push({id: uid(), src: '', ...f}); return; }
    const own = task(x.id); // solo lo que cambias: los textos del plan que no toques siguen saliendo en el idioma de la app
    for (const k of Object.keys(f)) if (f[k] !== (x[k] ?? (typeof f[k] === 'string' ? '' : null))) own[k] = f[k];
  }});
}

const task = id => S.vehicle.maint.tasks.find(x => x.id === id);
const num = v => v === '' ? null : +v;
/** Pregunta si se corrige también el día del diario que tenía un cuentakilómetros mayor. */
const askFix = odo => d => confirm(t('maint.odoFixAsk', {date: fdate(d.date), was: fmt(d.odo), odo: fmt(odo)}));
on('change', 'mOdo', el => { 
  const odo = num(el.value);
  maintOdo(odo, today(), askFix(odo));
  return commit();
});
on('change', 'mPlan', el => { applyPlan(S.vehicle.maint, el.value); toast(t('maint.planSet')); return commit(); });
on('change', 'mSulphur', el => { S.vehicle.maint.sulphur = el.value === '1'; return commit(); });
on('click', 'mDone', el => {
  const x = shownTask(task(el.dataset.id));
  openLog(doneLog(x, S.vehicle.maint.odo ?? null, today()), true);
});
on('click', 'mDel', el => {
  const m = S.vehicle.maint, x = task(el.dataset.id);
  if (!x || !sure(shownTask(x).name.split(':')[0])) return;
  m.tasks = m.tasks.filter(y => y !== x);
  return commit();
});
on('click', 'mAdd', () => openTask());
on('click', 'mEdit', el => openTask(shownTask(task(el.dataset.id))));
on('click', 'mLogNew', () => openLog({kind: 'arreglo', date: today(), km: S.vehicle.maint.odo ?? null}, true));
on('click', 'mLogEdit', el => openLog(logRows(S.vehicle.maint, S.expenses).find(x => x.id === el.dataset.id)));
on('click', 'mLogDel', el => {
  if (!confirm(t('maint.log.delAsk'))) return;
  const m = S.vehicle.maint; m.log = (m.log || []).filter(x => x.id !== el.dataset.id);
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
