// Escenarios: comparación lado a lado y variables con más impacto.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, scn, newScenario} from '../model.js';
import {compute, sensitivity} from '../calc.js';
import {bars} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, uid, toast, shortName} from '../util.js';
import {eur} from '../money.js';

const ROWS = [
  ['Coste total', R => R.total], ['Por persona', R => R.total / R.occ], ['Por día', R => R.total / R.totalDays],
  ['Por km', R => R.kmTotal ? R.total / R.kmTotal : 0, v => eur(v, 2)], ['Kilómetros', R => R.kmTotal, v => fmt(v) + ' km'],
  ['Días', R => R.totalDays, v => fmt(v) + ' d'], ['Combustible', R => R.cost.combustible],
  ['Administrativos', R => R.cost.visados + R.cost.aduanas + R.cost.seguros], ['Ferris y peajes', R => R.cost.ferris + R.cost.peajes],
  ['Vida', R => R.cost.vida], ['Mantenimiento', R => R.cost.mantenimiento]
];
const pct = (a, b) => b ? fmt((a - b) / b * 100, 1) + ' %' : '—';

export function view() {
  const list = S.scenarios.map(s => ({s, R: compute(s)}));
  const base = list.find(x => x.s.id === S.active) || list[0];
  return html`<h1>Escenarios</h1>
  <div class="btns"><button class="pri" data-act="scnDup">Duplicar el activo</button><button data-act="scnNew">Nuevo desde ruta</button>${hq('escenarios.botones')}</div>
  <p class="small muted">★ = escenario activo. Debajo de cada cifra, la diferencia con él. ${hq('escenarios.tabla')}</p>
  <div class="scroll"><table class="cmp"><thead><tr><th></th>${list.map(x => html`<th class="n" title="${x.s.name}">${shortName(x.s.name)}${x === base ? ' ★' : ''}</th>`)}</tr></thead><tbody>
  ${ROWS.map(([label, fn, show = v => eur(v)]) => html`<tr><td>${label}</td>${list.map(x => html`<td class="n">${show(fn(x.R))}${x !== base ? html`<br><span class="small muted">${pct(fn(x.R), fn(base.R))}</span>` : ''}</td>`)}</tr>`)}
  <tr><td></td>${list.map(x => html`<td class="n"><span class="btns"><button class="sm" data-act="scnUse" data-id="${x.s.id}">Activar</button><button class="sm" data-act="scnDel" data-id="${x.s.id}" aria-label="Borrar" title="Borrar">✕</button></span></td>`)}</tr>
  </tbody></table></div>
  <h2>Qué variables pesan más (escenario activo) ${hq('escenarios.variables')}</h2>
  <p class="small muted">Cuánto sube el total si cada variable sube un 10 %.</p>
  ${bars(sensitivity(base.s).map(x => ({label: x.lab, v: x.d, text: '+' + eur(x.d)})))}`;
}

on('click', 'scnDup', () => { const c = structuredClone(scn()); c.id = uid(); c.name += ' (copia)'; S.scenarios.push(c); S.active = c.id; return commit(); });
on('click', 'scnNew', () => { const c = newScenario(DB.routes[0]); S.scenarios.push(c); S.active = c.id; location.hash = '#ruta'; return commit(); });
on('click', 'scnUse', el => { S.active = el.dataset.id; return commit(); });
on('click', 'scnDel', el => {
  if (S.scenarios.length < 2) return toast('Tiene que quedar al menos un escenario.');
  if (el.dataset.confirm !== '1') { el.dataset.confirm = '1'; el.textContent = '¿Borrar?'; return; }
  S.scenarios = S.scenarios.filter(x => x.id !== el.dataset.id);
  if (S.active === el.dataset.id) S.active = S.scenarios[0].id;
  return commit();
});
