// Mantenimiento: cuentakilómetros, plan del fabricante, estado de cada tarea, recambios para el viaje y talleres por país.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, scn} from '../model.js';
import {compute} from '../calc.js';
import {options} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, today, uid, toast, shortName} from '../util.js';
import {PLANS, GENERIC, defaultMaint, genericMaint, applyPlan, interval, taskStatus, tripDue} from '../maint.js';
import {vtype} from '../vehicles.js';
import {workshopsView} from '../workshops.js';

const ST = {vencido: ['bad', 'Vencido'], pronto: ['warn', 'Pronto'], ok: ['ok', 'Al día'], sindato: ['mut', 'Sin dato']};

export function view() {
  const V = S.vehicle, m = V.maint;
  const R = compute(scn()), end = R.cal.at(-1)?.to;
  const due = m.tasks.length && m.odo != null && m.odo !== '' ? tripDue(m, R.legs, S.settings.start, end) : [];
  const rows = m.tasks.map(t => ({t, s: taskStatus(t, m)}));
  const order = {vencido: 0, pronto: 1, ok: 2, sindato: 3};
  rows.sort((a, b) => order[a.s.st] - order[b.s.st] || (a.s.left ?? 1e9) - (b.s.left ?? 1e9));
  return html`<h1>Mantenimiento <span class="small muted">· ${V.name}</span></h1>
  <div class="card mgrid">
    <div><label for="m_odo">Km de hoy</label><input id="m_odo" type="number" inputmode="numeric" data-ch="mOdo" value="${m.odo ?? ''}"></div>
    ${m.tasks.some(t => t.svc) ? html`<div><label for="m_plan">Plan del manual</label><select id="m_plan" data-ch="mPlan">${options(Object.entries(PLANS).map(([k, p]) => [k, p.name]), m.plan)}</select></div>
    <div><label for="m_s">Gasóleo &gt;0,5 % azufre</label><select id="m_s" data-ch="mSulphur">${options([['0', 'No'], ['1', 'Sí (aceite ×½)']], m.sulphur ? '1' : '0')}</select></div>` : ''}
    ${hq('mantenimiento.km', true)}
  </div>
  ${!m.tasks.length ? html`<div class="card"><p>Este vehículo no tiene plan de mantenimiento.</p>${GENERIC[V.type] ? html`<button class="pri" data-act="mGeneric">Cargar plan orientativo de ${vtype(V).label.toLowerCase()}</button> ` : ''}<button class="${GENERIC[V.type] ? '' : 'pri'}" data-act="mLoad">Cargar plan Iveco Eurocargo 4x4</button> <button data-act="mAdd">Añadir tarea propia</button> ${hq('mantenimiento.plan')}</div>` : ''}
  ${m.tasks.length && (m.odo == null || m.odo === '') ? html`<div class="warn">Apunta los kilómetros de hoy para ver cuánto falta para cada tarea.</div>` : ''}
  ${due.length ? html`<h2>Toca en el viaje <span class="small muted">· ${shortName(scn().name)}</span> ${hq('mantenimiento.viaje')}</h2>
    <ul class="dense">${due.map(x => html`<li><b>${x.atKm === 0 ? 'Antes de salir' : x.atKm != null ? `km ${fmt(x.atKm)}` : 'Por fecha'}</b> · ${x.t.name.split(':')[0]}${x.where && x.atKm ? html` <span class="muted">(${x.where})</span>` : ''}${x.t.parts ? html`<div class="small">Llevar: ${x.t.parts}</div>` : ''}</li>`)}</ul>` : ''}
  ${m.tasks.length ? html`<h2>Tareas ${hq('mantenimiento.tareas')}</h2>
  ${rows.map(({t, s}) => { const [cls, txt] = ST[s.st]; return html`<details class="task ${cls}">
    <summary><span class="dot ${cls}" title="${txt}"></span>${t.svc ? html`<span class="svc">${t.svc}</span>` : ''}<span class="tn">${t.name.split(':')[0]}</span><span class="tl">${s.left != null ? (s.left <= 0 ? `${fmt(-s.left)} km pasado` : `${fmt(s.left)} km`) : s.daysLeft != null ? `${s.daysLeft} días` : txt}</span></summary>
    ${t.name.includes(':') ? html`<p class="small">${t.name.split(':').slice(1).join(':').trim()}</p>` : ''}
    <div class="row tight">
      <div><label for="mt_${t.id}_lastKm">Último (km)</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${t.id}" id="mt_${t.id}_lastKm" data-k="lastKm" value="${t.lastKm ?? ''}"></div>
      <div><label for="mt_${t.id}_lastDate">Fecha</label><input type="date" data-ch="mTask" data-id="${t.id}" id="mt_${t.id}_lastDate" data-k="lastDate" value="${t.lastDate || ''}"></div>
      <div><label for="mt_${t.id}_every">Cada (km)${t.oil && m.sulphur ? ' ×½' : ''}</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${t.id}" id="mt_${t.id}_every" data-k="every" value="${t.every ?? ''}"></div>
      <div><label for="mt_${t.id}_months">o cada (meses)</label><input type="number" inputmode="numeric" data-ch="mTask" data-id="${t.id}" id="mt_${t.id}_months" data-k="months" value="${t.months ?? ''}"></div>
    </div>
    <p class="small">${s.nextKm != null ? html`Próximo a los <b>${fmt(s.nextKm)} km</b> (intervalo ${fmt(interval(t, m))} km). ` : ''}${s.due ? html`Por fecha: ${s.due.toLocaleDateString('es-ES')}. ` : ''}</p>
    <label for="mt_${t.id}_parts">Recambios y fluidos</label><textarea rows="2" data-ch="mTask" data-id="${t.id}" id="mt_${t.id}_parts" data-k="parts">${t.parts || ''}</textarea>
    <p class="small muted">${t.svc ? `Servicio ${t.svc} · ` : ''}${t.src || 'Tarea tuya'}${t.parts && t.svc ? ' · recambios: Repuestos_overland_Xeito.xlsx' : ''}</p>
    <div class="row tight"><button class="sm pri" data-act="mDone" data-id="${t.id}">Hecho hoy</button><button class="sm" data-act="mDel" data-id="${t.id}">Quitar</button></div>
  </details>`; })}
  <div class="row tight"><button class="sm" data-act="mAdd">Añadir tarea propia</button></div>
  ${PLANS[m.plan] ? html`<p class="small muted">Intervalos del manual Iveco Eurocargo 4x4 «Programa de mantenimiento», pág. 3; tareas de cada servicio, págs. 5-6. Para «Tiempo libre/autobús» con uso ligero todo terreno el manual indica el plan H (pág. 4). ${PLANS[m.plan].note || ''} Primer MI del plan: a los ${fmt(PLANS[m.plan].first || 0)} km.</p>` : ''}
  ${m.plan === 'generico' ? html`<div class="warn info">Plan orientativo: intervalos habituales supuestos, no los del fabricante. Cámbialos por los del manual de tu vehículo; con polvo, calor o pistas, acórtalos.</div>` : ''}` : ''}
  ${workshopsView()}
  ${askForum('vehiculo')}`;
}

const task = id => S.vehicle.maint.tasks.find(t => t.id === id);
const num = v => v === '' ? null : +v;
on('change', 'mOdo', el => { const m = S.vehicle.maint; m.odo = num(el.value); m.odoDate = today(); return commit(); });
on('change', 'mPlan', el => { applyPlan(S.vehicle.maint, el.value); toast('Intervalos del plan aplicados'); return commit(); });
on('change', 'mSulphur', el => { S.vehicle.maint.sulphur = el.value === '1'; return commit(); });
on('change', 'mTask', el => { const t = task(el.dataset.id), k = el.dataset.k; t[k] = ['lastKm', 'every', 'months'].includes(k) ? num(el.value) : el.value; return commit(); });
on('click', 'mDone', el => {
  const m = S.vehicle.maint, t = task(el.dataset.id);
  if (m.odo == null) return toast('Apunta antes los kilómetros de hoy');
  t.lastKm = m.odo; t.lastDate = today();
  toast('Anotado');
  return commit();
});
on('click', 'mDel', el => {
  if (!confirm('¿Quitar esta tarea?')) return;
  const m = S.vehicle.maint; m.tasks = m.tasks.filter(t => t.id !== el.dataset.id);
  return commit();
});
on('click', 'mAdd', () => {
  S.vehicle.maint.tasks.push({id: uid(), name: 'Tarea nueva', every: 10000, months: null, lastKm: null, lastDate: '', parts: '', src: ''});
  return commit();
});
on('click', 'mGeneric', () => { const m = S.vehicle.maint; Object.assign(m, genericMaint(S.vehicle.type), {odo: m.odo, odoDate: m.odoDate}); return commit(); });
on('click', 'mLoad', () => { const m = S.vehicle.maint; Object.assign(m, defaultMaint(), {odo: m.odo, odoDate: m.odoDate}); return commit(); });
