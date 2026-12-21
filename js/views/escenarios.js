// Escenarios: comparación lado a lado y variables con más impacto.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq, titled} from '../helpitems.js';
import {S, DB, scn, newScenario} from '../model.js';
import {compute, sensitivity} from '../calc.js';
import {bars} from '../components.js';
import {on, commit} from '../events.js';
import {allowAdd} from '../apoyoui.js';
import {fmt, uid, toast, shortName, sure} from '../util.js';
import {eur} from '../money.js';
import {act} from '../stats.js';

/** Filas de la comparación: [clave de su nombre (scn.row.<clave>), valor, formato]. */
const ROWS = [
  ['total', R => R.total], ['person', R => R.total / R.occ], ['day', R => R.total / R.totalDays],
  ['km', R => R.kmTotal ? R.total / R.kmTotal : 0, v => eur(v, 2)], ['kms', R => R.kmTotal, v => fmt(v) + ' km'],
  ['days', R => R.totalDays, v => t('scn.d', {n: fmt(v)})], ['fuel', R => R.cost.combustible],
  ['admin', R => R.cost.visados + R.cost.aduanas + R.cost.seguros], ['ferries', R => R.cost.ferris + R.cost.peajes],
  ['life', R => R.cost.vida], ['maint', R => R.cost.mantenimiento]
];
const pct = (a, b) => b ? fmt((a - b) / b * 100, 1) + ' %' : '—';

/** Pinta Escenarios: comparación lado a lado y variables que más pesan en el total. */
export function view() {
  const list = S.scenarios.map(s => ({s, R: compute(s)}));
  const base = list.find(x => x.s.id === S.active) || list[0];
  return html`<h1>${t('nav.tab.escenarios')}</h1>
  <div>${titled('escenarios.tabla')}
  <div class="btns"><button class="pri" data-act="scnDup">${t('scn.dup')}</button><button data-act="scnNew">${t('scn.new')}</button>${hq('escenarios.botones')}</div>
  <p class="small muted">${t('scn.legend')}</p>
  <div class="scroll"><table class="cmp"><thead><tr><th></th>${list.map(x => html`<th class="n" title="${x.s.name}">${shortName(x.s.name)}${x === base ? ' ★' : ''}</th>`)}</tr></thead><tbody>
  <tr class="acts"><td></td>${list.map(x => html`<td class="n"><span class="btns">${x === base ? html`<span class="small muted">${t('scn.isActive')}</span>` : html`<button class="sm" data-act="scnUse" data-id="${x.s.id}">${t('scn.use')}</button>`}<button class="sm" data-act="scnDel" data-id="${x.s.id}" aria-label="${t('u.delete')}" title="${t('u.delete')}">✕</button></span></td>`)}</tr>
  ${ROWS.map(([k, fn, show = v => eur(v)]) => html`<tr><td>${t(`scn.row.${k}`)}</td>${list.map(x => html`<td class="n">${show(fn(x.R))}${x !== base ? html`<br><span class="small muted">${pct(fn(x.R), fn(base.R))}</span>` : ''}</td>`)}</tr>`)}
  </tbody></table></div></div>
  <h2>${t('scn.weights')} ${hq('escenarios.variables')}</h2>
  <p class="small muted">${t('scn.weights.note')}</p>
  ${bars(sensitivity(base.s).map(x => ({label: x.lab, v: x.d, text: '+' + eur(x.d)})))}`;
}

on('click', 'scnDup', () => { if (!allowAdd('escenarios', S.scenarios.length)) return; const c = structuredClone(scn()); c.id = uid(); c.name = t('scn.copy', {name: c.name}); S.scenarios.push(c); S.active = c.id; return commit(); });
on('click', 'scnNew', () => { if (!allowAdd('escenarios', S.scenarios.length)) return; const c = newScenario(DB.routes[0]); S.scenarios.push(c); S.active = c.id; act('escenario-nuevo'); location.hash = '#ruta'; return commit(); });
on('click', 'scnUse', el => { S.active = el.dataset.id; return commit(); });
on('click', 'scnDel', el => {
  if (S.scenarios.length < 2) return toast(t('scn.keepOne'));
  if (!sure(S.scenarios.find(x => x.id === el.dataset.id)?.name)) return;
  S.scenarios = S.scenarios.filter(x => x.id !== el.dataset.id);
  if (S.active === el.dataset.id) S.active = S.scenarios[0].id;
  return commit();
});
