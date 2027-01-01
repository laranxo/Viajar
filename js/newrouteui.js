// «＋ Nueva ruta» (Manu 2027-01-01: «hay que simplificar la creación de una ruta nueva»): una sola forma de empezar una
// ruta, en Ruta y en Escenarios. Dos caminos: con tus paradas (la app pregunta de dónde sales y a dónde vas, y pone sola
// el nombre y los días por país) o desde una de las rutas que trae la app. La ruta que tenías no se toca.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, newScenario} from './model.js';
import {options} from './components.js';
import {on, commit, render} from './events.js';
import {canAdd, LIMITS} from './apoyo.js';
import {applyRoute, autoRoute} from './route.js';
import {setVisitOpen} from './fold.js';
import {act} from './stats.js';
import {$} from './util.js';

/** ¿Está abierta la tarjeta «Nueva ruta» en Ruta? Y la ruta ya hecha elegida en ella: se conserva si la pantalla se repinta. */
let open = false, pick = '';
/** Cierra la tarjeta (al salir de Ruta). */
export const closeNewRoute = () => { open = false; pick = ''; };

/** Botón «＋ Nueva ruta»; '' con la tarjeta ya abierta. */
export const newRouteBtn = () => open ? '' : html`<button class="pri" data-act="newRoute">＋ ${t('newr.t')}</button>`;

/** Tarjeta con los dos caminos, arriba en Ruta; '' si no se ha pulsado el botón. */
export function newRouteCard() {
  if (!open) return '';
  return html`<div class="card welcome newr" id="newr"><h3>${t('newr.t')}</h3>
    <p class="small muted">${canAdd('escenarios', S.scenarios.length) ? t('newr.keep', {name: scn().name}) : t('newr.full', {n: LIMITS.escenarios, name: scn().name})}</p>
    <div class="row"><button class="pri" data-act="newRouteMine">${t('newr.mine')}</button></div>
    <label for="newrBase">${t('newr.base')}</label>
    <select id="newrBase" data-ch="newrBase">${options(DB.routes.map(r => [r.id, r.name]), pick)}</select>
    <div class="row"><button data-act="newRouteBase">${t('newr.use')}</button><button data-act="newRouteClose">${t('u.cancel')}</button></div></div>`;
}

/** La ruta base que sigue tal cual entre las tuyas: ni sus paradas, noches y días (fit), ni su nombre, notas o motor han cambiado. */
const untouched = r => r && S.scenarios.find(x => x.base === r.id && x.fit != null && x.name === r.name && !x.notes && !x.engine && !x.avoid);

/**
 * Empieza una ruta vacía (route null) o una ruta base y la deja en uso. Si la ruta base ya está sin tocar entre las tuyas
 * (recién instalada hay una de cada), pasa a esa en vez de repetirla. Sin sitio para otra (versión gratis con Pro
 * encendida), va en lugar de la que está en uso, con Deshacer.
 */
export function startRoute(route = null) {
  const same = untouched(route);
  if (same) { S.active = same.id; return; }
  if (!canAdd('escenarios', S.scenarios.length)) return applyRoute(scn(), route);
  const sc = newScenario(route);
  S.scenarios.push(route ? sc : autoRoute(sc)); S.active = sc.id;
  act('escenario-nuevo');
}

/** Sin sitio para otra ruta, la nueva quita la que está en uso: se pregunta antes. */
const mayReplace = () => canAdd('escenarios', S.scenarios.length) || confirm(t('newr.ask', {name: scn().name}));

on('click', 'newRoute', () => {
  open = true;
  if (location.hash === '#ruta') render(); else location.hash = '#ruta'; // al cambiar de pantalla se pinta sola
  $('#newr button')?.focus(); // i18n: no (selector) — y, si el botón estaba más abajo, la tarjeta queda a la vista
});
on('click', 'newRouteClose', () => { closeNewRoute(); render(); });
on('change', 'newrBase', el => { pick = el.value; });
on('click', 'newRouteMine', async () => {
  if (!mayReplace()) return;
  startRoute(); closeNewRoute();
  setVisitOpen('ruta.paradas', true); // «Paradas» sigue abierto al aparecer los demás bloques
  await commit();
  $('#sq')?.focus(); // lo siguiente es escribir de dónde sales
});
on('click', 'newRouteBase', () => {
  const r = DB.routes.find(x => x.id === pick) || DB.routes[0]; // sin elegir, la primera: la que se ve
  if (!untouched(r) && !mayReplace()) return;
  startRoute(r); closeNewRoute();
  return commit(); // commit reparte los días de la ruta en noches por parada (js/fitdays.js)
});
