// Mantenimiento: cuentakilómetros, plan del fabricante, estado de cada tarea, recambios para el viaje y talleres por país.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, scn} from '../model.js';
import {compute} from '../calc.js';
import {options} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, today, uid, toast, shortName, fdate, days} from '../util.js';
import {PLANS, GENERIC, defaultMaint, genericMaint, applyPlan, interval, taskStatus, tripDue, shownTask} from '../maint.js';
import {vtype} from '../vehicles.js';
import {workshopsView} from '../workshops.js';
import {brandOf} from '../brands.js';

/** Clase de color de cada estado; su nombre en locales/ (maint.st.*). */
const ST = {vencido: 'bad', pronto: 'warn', ok: 'ok', sindato: 'mut'};

/** Pinta Mantenimiento: cuentakilómetros, plan, qué toca en el viaje, tareas y talleres. */
export function view() {
  const V = S.vehicle, m = V.maint, iveco = brandOf(V, DB.brands)?.id === 'iveco'; // el plan del manual es de un Iveco Eurocargo 4x4
  const R = compute(scn()), end = R.cal.at(-1)?.to;
  const due = m.tasks.length && m.odo != null && m.odo !== '' ? tripDue(m, R.legs, S.settings.start, end) : [];
  const rows = m.tasks.map(task => ({task: shownTask(task), s: taskStatus(task, m)}));
  const order = {vencido: 0, pronto: 1, ok: 2, sindato: 3};
  rows.sort((a, b) => order[a.s.st] - order[b.s.st] || (a.s.left ?? 1e9) - (b.s.left ?? 1e9));
  return html`<h1>${t('nav.tab.mantenimiento')} <span class="small muted">· ${V.name}</span></h1>
  <div class="card mgrid">
    <div><label for="m_odo">${t('maint.odo')}</label><input id="m_odo" type="number" inputmode="numeric" data-ch="mOdo" value="${m.odo ?? ''}"></div>
    ${m.tasks.some(x => x.svc) ? html`<div><label for="m_plan">${t('maint.plan')}</label><select id="m_plan" data-ch="mPlan">${options(Object.entries(PLANS).map(([k, p]) => [k, p.name]), m.plan)}</select></div>
    <div><label for="m_s">${t('maint.sulphur')}</label><select id="m_s" data-ch="mSulphur">${options([['0', t('u.no')], ['1', t('maint.sulphur.yes')]], m.sulphur ? '1' : '0')}</select></div>` : ''}
    ${hq('mantenimiento.km', true)}
  </div>
  ${!m.tasks.length ? html`<div class="card"><p>${t('maint.none')}</p>${GENERIC[V.type] ? html`<button class="pri" data-act="mGeneric">${t('maint.loadGeneric', {type: vtype(V).label.toLowerCase()})}</button> ` : ''}${iveco ? html`<button class="${GENERIC[V.type] ? '' : 'pri'}" data-act="mLoad">${t('maint.loadIveco')}</button> ` : ''}<button data-act="mAdd">${t('maint.add')}</button> ${hq('mantenimiento.plan')}</div>` : ''}
  ${m.tasks.length && (m.odo == null || m.odo === '') ? html`<div class="warn">${t('maint.needOdo')}</div>` : ''}
  ${due.length ? html`<h2>${t('maint.trip')} <span class="small muted">· ${shortName(scn().name)}</span> ${hq('mantenimiento.viaje')}</h2>
    <ul class="dense">${due.map(x => html`<li><b>${x.atKm === 0 ? t('maint.due.before') : x.atKm != null ? `km ${fmt(x.atKm)}` : t('maint.due.date')}</b> · ${shownTask(x.t).name.split(':')[0]}${x.where && x.atKm ? html` <span class="muted">(${x.where})</span>` : ''}${x.t.parts ? html`<div class="small">${t('maint.take', {parts: shownTask(x.t).parts})}</div>` : ''}</li>`)}</ul>` : ''}
  ${m.tasks.length ? html`<h2>${t('maint.tasks')} ${hq('mantenimiento.tareas')}</h2>
  ${rows.map(({task: x, s}) => { const cls = ST[s.st], txt = t(`maint.st.${s.st}`); return html`<details class="task ${cls}">
    <summary><span class="dot ${cls}" title="${txt}"></span>${x.svc ? html`<span class="svc">${x.svc}</span>` : ''}<span class="tn">${x.name.split(':')[0]}</span><span class="tl">${s.left != null ? (s.left <= 0 ? t('maint.past', {km: fmt(-s.left)}) : `${fmt(s.left)} km`) : s.daysLeft != null ? days(s.daysLeft) : txt}</span></summary>
    ${x.name.includes(':') ? html`<p class="small">${x.name.split(':').slice(1).join(':').trim()}</p>` : ''}
    <div class="row tight">
      <div><label for="mt_${x.id}_lastKm">${t('maint.f.lastKm')}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_lastKm" data-k="lastKm" value="${x.lastKm ?? ''}"></div>
      <div><label for="mt_${x.id}_lastDate">${t('hoy.date')}</label><input type="date" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_lastDate" data-k="lastDate" value="${x.lastDate || ''}"></div>
      <div><label for="mt_${x.id}_every">${t('maint.f.every')}${x.oil && m.sulphur ? ' ×½' : ''}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_every" data-k="every" value="${x.every ?? ''}"></div>
      <div><label for="mt_${x.id}_months">${t('maint.f.months')}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_months" data-k="months" value="${x.months ?? ''}"></div>
    </div>
    <p class="small">${s.nextKm != null ? th('maint.next', {km: html`<b>${fmt(s.nextKm)} km</b>`, every: fmt(interval(x, m))}) + ' ' : ''}${s.due ? t('maint.byDate', {date: fdate(s.due, 'num')}) + ' ' : ''}</p>
    <label for="mt_${x.id}_parts">${t('maint.f.parts')}</label><textarea rows="2" data-ch="mTask" data-id="${x.id}" id="mt_${x.id}_parts" data-k="parts">${x.parts || ''}</textarea>
    <p class="small muted">${x.svc ? t('maint.svc', {svc: x.svc}) + ' · ' : ''}${x.src || t('maint.own')}${x.parts && x.svc ? ' · ' + t('maint.partsFile') : ''}</p>
    <div class="row tight"><button class="sm pri" data-act="mDone" data-id="${x.id}">${t('maint.done')}</button><button class="sm" data-act="mDel" data-id="${x.id}">${t('u.remove')}</button></div>
  </details>`; })}
  <div class="row tight"><button class="sm" data-act="mAdd">${t('maint.add')}</button></div>
  ${PLANS[m.plan] ? html`<p class="small muted">${t('maint.manual', {note: PLANS[m.plan].note, km: fmt(PLANS[m.plan].first || 0)})}</p>` : ''}
  ${m.plan === 'generico' ? html`<div class="warn info">${t('maint.generic')}</div>` : ''}` : ''}
  ${workshopsView()}
  ${askForum('vehiculo')}`;
}

const task = id => S.vehicle.maint.tasks.find(x => x.id === id);
const num = v => v === '' ? null : +v;
on('change', 'mOdo', el => { const m = S.vehicle.maint; m.odo = num(el.value); m.odoDate = today(); return commit(); });
on('change', 'mPlan', el => { applyPlan(S.vehicle.maint, el.value); toast(t('maint.planSet')); return commit(); });
on('change', 'mSulphur', el => { S.vehicle.maint.sulphur = el.value === '1'; return commit(); });
on('change', 'mTask', el => { const x = task(el.dataset.id), k = el.dataset.k; x[k] = ['lastKm', 'every', 'months'].includes(k) ? num(el.value) : el.value; return commit(); });
on('click', 'mDone', el => {
  const m = S.vehicle.maint, x = task(el.dataset.id);
  if (m.odo == null) return toast(t('maint.odoFirst'));
  x.lastKm = m.odo; x.lastDate = today();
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
on('click', 'mGeneric', () => { const m = S.vehicle.maint; Object.assign(m, genericMaint(S.vehicle.type), {odo: m.odo, odoDate: m.odoDate}); return commit(); });
on('click', 'mLoad', () => { const m = S.vehicle.maint; Object.assign(m, defaultMaint(), {odo: m.odo, odoDate: m.odoDate}); return commit(); });
