// Empezar otra ruta o cambiar de ruta. «＋ Nueva ruta» (Manu 2027-01-01: «hay que simplificar la creación de una ruta
// nueva»): una sola forma de empezar una ruta, en Ruta y en Escenarios. Tres botones: una vacía, una copia de la actual o
// una de las que trae la app; los tres llevan a la misma pantalla (js/routeformui.js). La que tenías no se toca.
// «Mis rutas» (Manu 2027-01-01), en Ruta: todas las guardadas con sus km y días, para elegir cuál usar.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, newScenario, nextStart, useRoute} from './model.js';
import {compute} from './calc.js';
import {on, commit, render} from './events.js';
import {canAdd, LIMITS} from './apoyo.js';
import {allowAdd} from './apoyoui.js';
import {applyRoute, autoRoute} from './route.js';
import {openRouteForm, routeFormOpen, routeFormDirty, untouched, scrollTop} from './routeformui.js';
import {act} from './stats.js';
import {$, toast, fmt, days} from './util.js';
import {sayRoute} from './tripui.js';

/** ¿Está abierta la tarjeta «Nueva ruta» en Ruta? */
let open = false;
/** ¿Está abierta «Mis rutas»? Solo una de las dos tarjetas a la vez. */
let mine = false;
/** Cierra las dos tarjetas (al salir de Ruta). */
export const closeNewRoute = () => { open = false; mine = false; };

/** Botón «＋ Nueva ruta»; '' con la tarjeta ya abierta. */
export const newRouteBtn = () => open ? '' : html`<button class="pri" data-act="newRoute">＋ ${t('newr.t')}</button>`;

/** Tarjeta con los tres caminos, arriba en Ruta; '' si no se ha pulsado el botón. */
export function newRouteCard() {
  if (!open) return '';
  const room = canAdd('escenarios', S.scenarios.length); // sin sitio, la nueva sustituye a la actual: no hay copia que valga
  return html`<div class="card welcome newr" id="newr"><h3>${t('newr.t')}</h3>
    <p class="small muted">${room ? t('newr.keep', {name: scn().name}) : t('newr.full', {n: LIMITS.escenarios, name: scn().name})}</p>
    ${choice('newRouteEmpty', t('newr.empty'), t('newr.empty.d'))}
    ${room ? choice('scnDup', t('scn.dup'), t('newr.copy.d', {name: scn().name})) : ''}
    ${choice('newRouteBase', t('newr.base'), t('newr.base.d'))}
    <div class="row"><button data-act="newRouteClose">${t('u.cancel')}</button></div></div>`;
}
/** Un camino de la tarjeta: botón ancho con su nombre y, debajo, una línea que dice qué hace. */
const choice = (act, name, what, attr = '') => html`<button class="choice" data-act="${act}" ${attr}><b>${name}</b><span class="small muted">${what}</span></button>`;

/** Botón «Mis rutas»; '' con la lista ya abierta. */
export const myRoutesBtn = () => mine ? '' : html`<button class="sm" data-act="myRoutes">🗂 ${t('mine.t')}</button>`;

/** «Mis rutas», arriba en Ruta: la que está en uso, las tuyas (la última, primero) y las de la app que siguen sin tocar. '' si no se ha abierto. */
export function myRoutesCard() {
  if (!mine) return '';
  const cur = scn(), rest = S.scenarios.filter(x => x !== cur), asIs = x => untouched(DB.routes.find(r => r.id === x.base), [x]);
  const group = (title, rows) => rows.length ? html`<h4>${title}</h4>${rows.map(x => choice('scnUse', x.name, size(x), html`data-id="${x.id}"`))}` : '';
  return html`<div class="card welcome newr" id="mine"><h3>${t('mine.t')}</h3>
    <p class="small muted">${t('mine.d')}</p>
    ${choice('newRouteClose', `★ ${cur.name}`, `${t('mine.cur')} · ${size(cur)}`, html`aria-current="true"`)}
    ${group(t('mine.own'), rest.filter(x => !asIs(x)).reverse())}
    ${group(t('mine.app'), rest.filter(asIs))}
    <div class="row"><button data-act="newRouteClose">${t('u.close')}</button>
      <a class="btn" href="#escenarios">${t('hq.escenarios.tabla.t')}</a></div></div>`;
}
/** Km y días de una ruta guardada. */
const size = sc => {
  if (!sc.legs.length) return t('mine.empty');
  const R = compute(sc);
  return `${fmt(R.kmTotal)} km · ${days(R.totalDays)}`;
};

/** Empieza una ruta vacía y la deja en uso (primer uso). Sin sitio para otra, va en lugar de la que está en uso, con Deshacer. */
export function startRoute() {
  if (!canAdd('escenarios', S.scenarios.length)) return applyRoute(scn());
  const sc = Object.assign(autoRoute(newScenario(null)), {start: nextStart()});
  S.scenarios.push(sc); useRoute(sc.id);
  act('escenario-nuevo');
}

/** Va a Ruta (o la repinta, si ya está) y sigue en foco. */
function toRoute(foco) {
  const focus = () => $(foco)?.focus();
  if (location.hash === '#ruta') { render(); return focus(); }
  globalThis.addEventListener?.('hashchange', focus, {once: true}); // render se apuntó antes: ya está pintada
  location.hash = '#ruta';
}
on('click', 'newRoute', () => {
  closeNewRoute(); open = !routeFormOpen(); // con un borrador a medias, se sigue con él
  toRoute('#newr button'); // i18n: no (selector) — y, si el botón estaba más abajo, la tarjeta queda a la vista
});
on('click', 'newRouteClose', () => { closeNewRoute(); render(); });
on('click', 'myRoutes', () => { closeNewRoute(); mine = true; render(); $('#mine button')?.focus(); }); // i18n: no (selector)
// Usar otra de las guardadas: aquí y en Escenarios (⋯ junto a su nombre)
on('click', 'scnUse', async el => {
  const sc = S.scenarios.find(x => x.id === el.dataset.id), here = mine;
  if (!sc) return;
  useRoute(sc.id); closeNewRoute();
  await commit();
  if (here) { sayRoute(); $('[data-act=myRoutes]')?.focus(); } // i18n: no (selector)
});
/** Los tres llevan a la misma pantalla (js/routeformui.js), con lo suyo relleno; foco: dónde se sigue. */
function start(kind, foco) {
  closeNewRoute();
  // otra ruta a medio crear (se sale de Ruta y espera): se pregunta antes de descartarla; si no, se sigue con ella
  if (!routeFormDirty() || confirm(t('newr.drop'))) openRouteForm(kind); else foco = '#nrName'; // i18n: no (selector)
  scrollTop(); toRoute(foco);
}
on('click', 'newRouteEmpty', () => start('empty', '#sq')); // i18n: no (selector) — lo siguiente es escribir de dónde sales
on('click', 'newRouteBase', () => start('base', '#newrBase')); // i18n: no (selector)
// «Copiar la actual», aquí y en Escenarios
on('click', 'scnDup', () => { if (allowAdd('escenarios', S.scenarios.length)) start('copy', '#nrName'); }); // i18n: no (selector)
