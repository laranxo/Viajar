// Ajustes › Partidas: lista de partidas de gasto e ingreso para crear, renombrar, ocultar, fusionar y quitar.
// La lógica (sin DOM) está en cats.js; aquí solo se pinta y se responde a los botones.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S} from './model.js';
import {catRows, catsOf, addCat, renameCat, setHidden, mergeCat, removeCat, isBase, FIXED, FALLBACK} from './cats.js';
import {options, moreMenu, dangerItem} from './components.js';
import {on, commit, render} from './events.js';
import {$, toast, sure} from './util.js';
import {goTo} from './nav.js';

const KINDS = ['gasto', 'ingreso'];

/** Botón que lleva a la lista de partidas (desde Gastos y Hoy). */
export const catsLink = (cls = 'sm') => html`<button type="button" class="${cls}" data-act="goCats">✎ ${t('cats.manage')}</button>`;
on('click', 'goCats', () => goTo('ajustes', 'partidas'));

/** Bloque de Ajustes con las partidas de gasto y de ingreso. */
export const catsSection = (st = S.settings) => html`<h2 id="partidas">${t('cats.title')} ${hq('ajustes.partidas')}</h2>
  ${KINDS.map(kind => group(st, kind))}`;

function group(st, kind) {
  const names = Object.entries(catsOf(st, kind));
  const attrs = r => html`data-kind="${kind}" data-k="${r.k}"`;
  return html`<div class="card"><h3>${t(`kind.${kind}`)}</h3>
  <ul class="catlist">${catRows(st, kind, S.expenses).map(r => html`<li class="${r.hidden ? 'off' : ''}">
    <input value="${r.name}" placeholder="${r.base || ''}" data-ch="catName" ${attrs(r)} aria-label="${t('cats.name')}">
    <span class="small muted">${t('cats.n', {n: r.n})}</span>
    ${moreMenu([html`<button class="sm" data-act="catHide" ${attrs(r)} data-h="${r.hidden ? '' : 1}">${r.hidden ? `👁 ${t('cats.show')}` : `🙈 ${t('cats.hide')}`}</button>`,
      r.base && r.name !== r.base ? html`<button class="sm" data-act="catReset" ${attrs(r)}>↺ ${t('cats.reset', {name: r.base})}</button>` : '',
      FIXED.includes(r.k) ? '' : html`<select class="sm" data-ch="catMerge" ${attrs(r)} aria-label="${t('cats.merge', {name: r.name})}">${options([['', t('cats.mergeIn')], ...names.filter(([k]) => k !== r.k)], '')}</select>`,
      r.base ? '' : dangerItem('catDel', t('cats.del', {name: r.name}), attrs(r))], {label: t('cats.more', {name: r.name})})}
  </li>`)}</ul>
  <div class="btns"><input id="cat_new_${kind}" placeholder="${t(`cats.eg.${kind}`)}" aria-label="${t('cats.new')}"><button class="sm" data-act="catAdd" data-kind="${kind}">${t('cats.add')}</button></div></div>`;
}

const used = k => S.expenses.filter(e => e.cat === k).length;
const nameOf = (kind, k) => catsOf(S.settings, kind)[k];

on('click', 'catAdd', el => {
  const box = $('#cat_new_' + el.dataset.kind);
  if (!addCat(S.settings, el.dataset.kind, box.value)) return toast(t('cats.empty'));
  return commit();
});
on('change', 'catName', el => {
  const {kind, k} = el.dataset;
  if (!renameCat(S.settings, kind, k, el.value)) { toast(el.value.trim() ? t('cats.dup', {name: el.value.trim()}) : t('cats.empty')); return render(); }
  return commit();
});
on('click', 'catReset', el => { renameCat(S.settings, el.dataset.kind, el.dataset.k, ''); return commit(); });
on('click', 'catHide', el => { setHidden(S.settings, el.dataset.k, !!el.dataset.h); return commit(); });
on('change', 'catMerge', el => {
  const {kind, k} = el.dataset, to = el.value;
  if (!to) return;
  const v = {from: nameOf(kind, k), to: nameOf(kind, to), count: t('cats.n', {n: used(k)})};
  if (!confirm(isBase(kind, k) ? t('cats.merge.base', v) : t('cats.merge.own', v))) { el.value = ''; return; }
  mergeCat(S, kind, k, to);
  toast(t('cats.merged', v));
  return commit();
});
on('click', 'catDel', el => {
  const {kind, k} = el.dataset, n = used(k);
  if (!(n ? confirm(t('cats.del.confirm', {name: nameOf(kind, k), count: t('cats.n', {n}), to: nameOf(kind, FALLBACK[kind])})) : sure(nameOf(kind, k)))) return;
  removeCat(S, kind, k);
  return commit();
});
