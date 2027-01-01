// Empezar otra ruta o cambiar de ruta. «＋ Nueva ruta» (Manu 2027-01-01: «hay que simplificar la creación de una ruta
// nueva»): una sola forma de empezar una ruta, en Ruta y en «Comparar rutas». Tres botones: una vacía, una copia de la actual o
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
import {$, fmt, days} from './util.js';
import {sayRoute} from './tripui.js';
import {choice, mineCard, mineShown, closeMine, focusMine} from './mineui.js';

/** ¿Está abierta la tarjeta «Nueva ruta» en Ruta? */
let open = false;
/** Cierra las tarjetas de arriba (al salir de Ruta): solo una a la vez. */
export const closeNewRoute = () => { open = false; closeMine(); };

/** Botón «＋ Nueva ruta»; '' con la tarjeta ya abierta. */
export const newRouteBtn = () => open && !mineShown('rutas') ? '' : html`<button class="pri" data-act="newRoute">＋ ${t('newr.t')}</button>`;

/** Tarjeta con los tres caminos, arriba en Ruta; '' si no se ha pulsado el botón. */
export function newRouteCard() {
  if (mineShown('rutas')) open = false; // «Mis rutas» ocupa su sitio
  if (!open) return '';
  const room = canAdd('escenarios', S.scenarios.length); // sin sitio, la nueva sustituye a la actual: no hay copia que valga
  return html`<div class="card welcome newr" id="newr"><h3>${t('newr.t')}</h3>
    <p class="small muted">${room ? t('newr.keep', {name: scn().name}) : t('newr.full', {n: LIMITS.escenarios, name: scn().name})}</p>
    ${choice('newRouteEmpty', t('newr.empty'), t('newr.empty.d'))}
    ${room ? choice('scnDup', t('scn.dup'), t('newr.copy.d', {name: scn().name})) : ''}
    ${choice('newRouteBase', t('newr.base'), t('newr.base.d'))}
    <div class="row"><button data-act="newRouteClose">${t('u.cancel')}</button></div></div>`;
}

/** «Mis rutas», arriba en Ruta: la que está en uso, las tuyas (la última, primero) y las de la app que siguen sin tocar. '' si no se ha abierto. */
export function myRoutesCard() {
  if (!mineShown('rutas')) return '';
  const cur = scn(), rest = S.scenarios.filter(x => x !== cur), asIs = x => untouched(DB.routes.find(r => r.id === x.base), [x]);
  const row = x => ({id: x.id, name: x.name, size: size(x)});
  return mineCard('rutas', {cur: row(cur), act: 'scnUse', more: html`<a class="btn" href="#escenarios">${t('scn.title')}</a>`,
    groups: [[t('mine.own'), rest.filter(x => !asIs(x)).reverse().map(row)], [t('mine.app'), rest.filter(asIs).map(row)]]});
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
// Usar otra de las guardadas: aquí y en Escenarios (⋯ junto a su nombre)
on('click', 'scnUse', async el => {
  const sc = S.scenarios.find(x => x.id === el.dataset.id), here = mineShown('rutas');
  if (!sc) return;
  useRoute(sc.id); closeNewRoute();
  await commit();
  if (here) { sayRoute(); focusMine(); }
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
