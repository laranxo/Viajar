// La pantalla «Nueva ruta» (Manu 2027-01-01: «al pulsar cualquier opción de ruta nueva, lleva a la misma pantalla y
// opciones»): nombre, salida y llegada, paradas de en medio, fecha y días, y «Crear ruta». Vacía, copia o ya hecha solo
// cambian lo que viene relleno. Es un borrador: hasta «Crear ruta» no entra en tus rutas, y «Cancelar» no deja nada.
// Las paradas se buscan y se ordenan con lo mismo que en Ruta (js/stopsui.js, editOther).
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, place, startOf, newScenario} from './model.js';
import {cname} from './countries.js';
import {compute} from './calc.js';
import {hq} from './helpitems.js';
import {options, moreMenu, dangerItem} from './components.js';
import {on, render, commit} from './events.js';
import {canAdd, LIMITS} from './apoyo.js';
import {stopsOf, nameRoute, autoRoute, replaceRoute, forgetEdits} from './route.js';
import {fitDays, unfit} from './fitdays.js';
import {addStopForm, editOther, target, done} from './stopsui.js';
import {setVisitOpen} from './fold.js';
import {act} from './stats.js';
import {$, uid, toast, today, days} from './util.js';

/**
 * El borrador abierto o null: sc (la ruta, aún fuera de S.scenarios), kind ('empty', 'copy' o 'base'), slot (qué se está
 * buscando: 'start', 'end', 'mid' o ''), dirty (has escrito algo), had (tus lugares de antes: los que se creen para el
 * borrador y no se usen se quitan) y lo que js/stopsui.js necesita para trabajar en él (swap, done).
 */
let D = null;

/** La fecha con la que se abre: la de la ruta en uso, si no ha pasado; si no, hoy. */
const firstDate = () => { const d = startOf(), now = today(); return d > now ? d : now; };

/** Abre la pantalla con un borrador: vacío, copia de la ruta en uso o una de las que trae la app (r). */
export function openRouteForm(kind, r = DB.routes[0]) {
  closeRouteForm();
  const cur = scn();
  const sc = kind === 'copy' ? Object.assign(structuredClone(cur), {id: uid(), name: t('scn.copy', {name: cur.name}), start: startOf(cur)})
    : Object.assign(kind === 'base' ? newScenario(r) : autoRoute(newScenario(null)), {start: firstDate()});
  if (kind === 'copy') delete sc.autoName;
  const d = {sc, kind, slot: '', dirty: false, had: new Set(S.customPlaces.map(p => p.id))};
  // «Cambiar» la salida o la llegada: qué parada se sustituye
  d.swap = () => d.slot === 'start' ? 0 : d.slot === 'end' ? stopsOf(sc).length - 1 : null;
  d.done = () => { Object.assign(d, {slot: '', dirty: true}); fitDays(sc); render(); if (stopsOf(sc).length < 2) $('#sq')?.focus(); };
  fitDays(sc);
  editOther(D = d);
}
/** Cierra la pantalla sin crear nada: fuera el borrador y los lugares que se crearon solo para él. */
export function closeRouteForm() {
  if (!D) return;
  const {sc, had} = D, used = new Set(S.scenarios.flatMap(stopsOf));
  S.customPlaces = S.customPlaces.filter(p => had.has(p.id) || used.has(p.id) || !D.made?.has(p.id));
  forgetEdits(sc); editOther(null); D = null;
}
/** Al salir de Ruta: un borrador en el que has escrito algo te espera; si no, se cierra. */
export function leaveRouteForm() { if (D?.dirty) editOther(null); else closeRouteForm(); }

/** ¿Hay un borrador a medias? */
export const routeFormOpen = () => !!D;

/** La pantalla, o null si no hay borrador. */
export function routeForm() {
  if (!D) return null;
  editOther(D);
  const {sc, kind} = D, ids = stopsOf(sc), R = compute(sc);
  return html`<h1>${t('newr.t')} ${hq('ruta.nombre')}</h1>
  <div class="card newr" id="nrForm">
    <p class="small muted">${canAdd('escenarios', S.scenarios.length) ? t('newr.keep', {name: scn().name}) : t('newr.full', {n: LIMITS.escenarios, name: scn().name})}</p>
    ${kind === 'base' ? html`<label for="newrBase">${t('newr.base')}</label><select id="newrBase" data-ch="newrBase">${options(DB.routes.map(r => [r.id, r.name]), sc.base)}</select>` : ''}
    <label for="nrName">${t('ruta.name')}</label><input id="nrName" data-ch="nrName" value="${sc.autoName && ids.length < 2 ? '' : sc.name}" placeholder="${t('newr.autoName')}">
    <h3>${t('newr.ends')}</h3>
    ${end('start', ids[0], !ids.length)}
    ${end('end', ids.length > 1 ? ids.at(-1) : null, ids.length === 1)}
    <h3>${t('newr.mid')}</h3>
    ${ids.length < 2 ? html`<p class="small muted">${t('newr.mid.wait')}</p>` : mid(ids)}
    <h3>${t('newr.when')}</h3>
    <div class="row"><div><label for="nrStart">${t('cal.start')}</label><input type="date" id="nrStart" data-ch="nrStart" value="${sc.start}"></div></div>
    ${R.visited.length ? html`<p class="small muted">${t('ruta.days')}: ${days(R.totalDays)}</p>${daysFields(sc, R)}` : html`<p class="small muted">${t('newr.days.wait')}</p>`}
    <div class="row acts"><button class="pri" data-act="nrCreate">${t('newr.create')}</button><button data-act="nrCancel">${t('u.cancel')}</button></div>
  </div>`;
}
/** Salida o llegada: su nombre con «Cambiar», la búsqueda si toca ponerla o, sin salida aún, cuándo se pone. */
function end(k, id, asking) {
  const label = k === 'start' ? t('newr.from') : t('newr.to'), p = id && place(id);
  if (asking) return addStopForm(D.sc);
  if (D.slot === k) return addStopForm(D.sc, label);
  return html`<div class="nr-stop"><span class="small muted">${label}</span>${id ? html`<b>${p?.name || id}</b> <span class="small muted">${p ? cname(p.country) : ''}</span>
    <button class="sm" data-act="nrSlot" data-k="${k}" aria-label="${t('newr.change')}: ${label}">${t('newr.change')}</button>` : html`<span class="small muted">${t('newr.to.wait')}</span>`}</div>`;
}
/** Las paradas de en medio, en orden, y «＋ Añadir parada». */
function mid(ids) {
  const list = ids.slice(1, -1), n = ids.length;
  const row = (id, i) => html`<li class="nr-stop" data-s="${i}"><b>${place(id)?.name || id}</b> <span class="small muted">${cname(place(id)?.country)}</span>
    ${moreMenu([i > 1 ? html`<button class="sm" data-act="stopUp">↑ ${t('stops.up')}</button>` : '', i < n - 2 ? html`<button class="sm" data-act="stopDown">↓ ${t('stops.down')}</button>` : '',
      dangerItem('stopDel', t('stops.del'))], {label: t('stops.more')})}</li>`;
  return html`${list.length ? html`<details id="nrMid" ${list.length <= OPEN_MAX || D.dirty ? 'open' : ''}><summary>${t('newr.mid.n', {n: list.length})}</summary><ol class="nr-mid">${list.map((id, i) => row(id, i + 1))}</ol></details>` : ''}
    ${D.slot === 'mid' ? addStopForm(D.sc) : html`<button class="sm" data-act="nrSlot" data-k="mid">＋ ${t('newr.addStop')}</button>`}`;
}
/** Con más paradas que estas, la lista sale plegada. */
const OPEN_MAX = 6;
/** Días por país de una ruta (la en uso en Ruta, el borrador aquí), con su nota si salen solos de las etapas. */
export const daysFields = (sc, R) => html`<div class="row">${R.visited.map(c => html`<div><label for="d_${c}">${cname(c)}</label>
    <input type="number" inputmode="numeric" min="0" id="d_${c}" data-c="${c}" data-ch="days" value="${sc.days[c] || 0}"></div>`)}</div>
  ${sc.autoDays ? html`<p class="small muted">${t('ruta.days.auto')}</p>` : ''}`;

/** La ruta base que sigue tal cual entre las tuyas (among): ni sus paradas, noches y días (fit), ni su nombre, notas o motor han cambiado. */
export const untouched = (r, among = S.scenarios) => r && among.find(x => x.base === r.id && x.fit != null && x.name === r.name && !x.notes && !x.engine && !x.avoid);

/**
 * El borrador pasa a ser tu ruta en uso. Una ruta ya hecha que no has cambiado y que ya está sin tocar entre las tuyas
 * (recién instalada hay una de cada) se usa esa, con la fecha elegida, en vez de repetirla. Sin sitio para otra (versión
 * gratis con Pro encendida), va en lugar de la que está en uso, con Deshacer, y antes pregunta. Devuelve si la ha creado.
 */
function create() {
  const {sc} = D, r = sc.base && DB.routes.find(x => x.id === sc.base), same = untouched(r, [sc]) && untouched(r);
  if (same) { Object.assign(same, {start: sc.start, fit: ''}); S.active = same.id; }
  else if (canAdd('escenarios', S.scenarios.length)) { S.scenarios.push(sc); S.active = sc.id; act('escenario-nuevo'); }
  else if (confirm(t('newr.ask', {name: scn().name}))) replaceRoute(scn(), sc);
  else return false;
  closeRouteForm();
  return true;
}

on('click', 'nrSlot', el => { D.slot = el.dataset.k; render(); $('#sq')?.focus(); });
on('change', 'newrBase', el => {
  const start = D.sc.start;
  openRouteForm('base', DB.routes.find(r => r.id === el.value)); // otra ruta: se empieza de ella, con la fecha que ya habías puesto
  D.sc.start = start; if (D.sc.fit) D.sc.fit = ''; fitDays(D.sc);
  render();
});
on('change', 'nrName', el => {
  const {sc} = D, v = el.value.trim();
  if (v) { sc.name = v; delete sc.autoName; } else { sc.autoName = true; nameRoute(sc); } // borrado: vuelve a salir solo
  D.dirty = true; render();
});
on('change', 'nrStart', el => { const {sc} = D; sc.start = el.value || firstDate(); if (sc.fit) sc.fit = ''; D.dirty = true; fitDays(sc); render(); });
on('change', 'days', el => { const sc = target(); sc.days[el.dataset.c] = +el.value || 0; unfit(sc); return done(); });
on('click', 'nrCancel', () => { closeRouteForm(); render(); scrollTop(); });
on('click', 'nrCreate', async () => {
  if (!D || !create()) return;
  toast(t('newr.done', {name: scn().name}));
  if (!scn().legs.length) setVisitOpen('ruta.paradas', true); // sin salida o llegada: «Paradas» se abre para ponerlas
  await commit(); // reparte los días de una ruta ya hecha en noches por parada (js/fitdays.js)
  scrollTop();
});
/** La pantalla cambia entera sin cambiar de pestaña: se ve desde arriba. */
export const scrollTop = () => globalThis.scrollTo?.(0, 0);
