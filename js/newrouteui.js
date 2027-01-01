// «＋ Nueva ruta» (Manu 2027-01-01: «hay que simplificar la creación de una ruta nueva»): una sola forma de empezar una
// ruta, en Ruta y en Escenarios. Dos caminos: con tus paradas (la app pregunta de dónde sales y a dónde vas, y pone sola
// el nombre y los días por país) o desde una de las rutas que trae la app. La ruta que tenías no se toca.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, newScenario} from './model.js';
import {options} from './components.js';
import {on, commit, render} from './events.js';
import {canAdd, LIMITS} from './apoyo.js';
import {applyRoute, autoRoute, emptyRoute} from './route.js';
import {setVisitOpen} from './fold.js';
import {act} from './stats.js';
import {$} from './util.js';

/** ¿Está abierta la tarjeta «Nueva ruta» en Ruta? */
let open = false;
/** Cierra la tarjeta (al salir de Ruta). */
export const closeNewRoute = () => { open = false; };

/** Botón «＋ Nueva ruta»; '' con la tarjeta ya abierta. */
export const newRouteBtn = () => open ? '' : html`<button class="pri" data-act="newRoute">＋ ${t('newr.t')}</button>`;

/** Tarjeta con los dos caminos, arriba en Ruta; '' si no se ha pulsado el botón. */
export function newRouteCard() {
  if (!open) return '';
  return html`<div class="card welcome newr" id="newr"><h3>${t('newr.t')}</h3>
    <p class="small muted">${canAdd('escenarios', S.scenarios.length) ? t('newr.keep', {name: scn().name}) : t('newr.full', {n: LIMITS.escenarios, name: scn().name})}</p>
    <div class="row"><button class="pri" data-act="newRouteMine">${t('newr.mine')}</button></div>
    <label for="newrBase">${t('newr.base')}</label>
    <select id="newrBase">${options(DB.routes.map(r => [r.id, r.name]))}</select>
    <div class="row"><button data-act="newRouteBase">${t('newr.use')}</button><button data-act="newRouteClose">${t('u.cancel')}</button></div></div>`;
}

/**
 * Empieza una ruta vacía (route null) o una ruta base y la deja en uso. Si la ruta base ya está sin tocar entre las tuyas
 * (recién instalada hay una de cada), pasa a esa en vez de repetirla. Sin sitio para otra (versión gratis con Pro
 * encendida), va en lugar de la que está en uso, con Deshacer para sus paradas.
 */
export function startRoute(route = null) {
  const same = route && S.scenarios.find(x => x.base === route.id && x.fit != null);
  if (same) { S.active = same.id; return; }
  if (!canAdd('escenarios', S.scenarios.length)) { route ? applyRoute(scn(), route) : emptyRoute(scn()); return; }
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
on('click', 'newRouteClose', () => { open = false; render(); });
on('click', 'newRouteMine', async () => {
  if (!mayReplace()) return;
  startRoute(); open = false;
  setVisitOpen('ruta.paradas', true); // «Paradas» sigue abierto al aparecer los demás bloques
  await commit();
  $('#sq')?.focus(); // lo siguiente es escribir de dónde sales
});
on('click', 'newRouteBase', () => {
  const r = DB.routes.find(x => x.id === $('#newrBase')?.value);
  if (!r || !mayReplace()) return;
  startRoute(r); open = false;
  return commit(); // commit reparte los días de la ruta en noches por parada (js/fitdays.js)
});
