// Fronteras: lista de trámites de cada cruce de la ruta, para ir marcando en el puesto fronterizo.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, scn, cname} from '../model.js';
import {compute} from '../calc.js';
import {checklist} from '../formalities.js';
import {link} from '../components.js';
import {on, commit} from '../events.js';

export function view() {
  const sc = scn(), R = compute(sc), list = checklist(R.legs);
  if (!list.length) return html`<h1>Fronteras</h1><p class="muted">Esta ruta no cruza fronteras.</p>${askForum('fronteras')}`;
  return html`<h1>Fronteras y trámites</h1>
  <p class="small muted">En orden de ruta. Marca cada paso al hacerlo: se guarda en el móvil y funciona sin conexión. Los textos salen de la ficha de cada país; tócalos en Países para corregirlos. ${hq('fronteras.lista')}</p>
  ${list.map(x => html`<details class="card"${x.done < x.steps.length ? ' open' : ''}>
    <summary>${x.via === 'ferri' ? '⛴' : '🛂'} ${cname(x.from)} → ${cname(x.to)} <span class="small muted">(${x.A.name} → ${x.B.name}) · ${x.done}/${x.steps.length}</span></summary>
    <ul class="checks">${x.steps.map(s => html`<li><label><input type="checkbox" data-ch="check" data-k="${s.key}" ${s.done ? 'checked' : ''}>
      <b>${s.who}:</b> ${s.what}</label>${s.detail ? html`<div class="small">${s.detail}</div>` : ''}${s.src ? html`<div class="small muted">${link(s.src.url, s.src.name)} · ${s.src.status}</div>` : ''}</li>`)}</ul>
    <button class="sm" data-act="checksReset" data-i="${x.i}">Desmarcar este cruce</button></details>`)}
  ${askForum('fronteras')}`;
}

on('change', 'check', el => {
  const id = scn().id;
  S.checks ??= {};
  S.checks[id] ??= {};
  if (el.checked) S.checks[id][el.dataset.k] = true; else delete S.checks[id][el.dataset.k];
  return commit();
});
on('click', 'checksReset', el => {
  const id = scn().id, pre = el.dataset.i + ':';
  Object.keys(S.checks?.[id] || {}).filter(k => k.startsWith(pre)).forEach(k => delete S.checks[id][k]);
  return commit();
});
