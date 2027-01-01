// Empezar otra ruta o cambiar de ruta. «＋ Nueva ruta» (Manu 2027-01-01: «hay que simplificar la creación de una ruta nueva»): una sola forma de empezar una
// ruta, en Ruta y en Escenarios. Tres botones (Manu 2027-01-01): una vacía (la app pregunta de dónde sales y a dónde vas, y
// pone sola el nombre y los días por país), una copia de la actual o una de las que trae la app. La que tenías no se toca.
// «Mis rutas» (Manu 2027-01-01), en Ruta: todas las guardadas con sus km y días, para elegir cuál usar.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, newScenario} from './model.js';
import {compute} from './calc.js';
import {options} from './components.js';
import {on, commit, render} from './events.js';
import {canAdd, LIMITS} from './apoyo.js';
import {allowAdd} from './apoyoui.js';
import {applyRoute, autoRoute} from './route.js';
import {setVisitOpen} from './fold.js';
import {act} from './stats.js';
import {$, uid, toast, fmt, days} from './util.js';

/** ¿Está abierta la tarjeta «Nueva ruta» en Ruta? ¿Y su lista de rutas ya hechas? Y la elegida en ella: se conserva si la pantalla se repinta. */
let open = false, list = false, pick = '';
/** ¿Está abierta «Mis rutas»? Solo una de las dos tarjetas a la vez. */
let mine = false;
/** Cierra las dos tarjetas (al salir de Ruta). */
export const closeNewRoute = () => { open = false; list = false; pick = ''; mine = false; };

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
    ${choice('newRouteList', t('newr.base'), t('newr.base.d'), html`aria-expanded="${String(list)}"`)}
    ${list ? html`<div class="row"><select id="newrBase" data-ch="newrBase" aria-label="${t('newr.base')}">${options(DB.routes.map(r => [r.id, r.name]), pick)}</select>
      <button class="pri" data-act="newRouteBase">${t('newr.use')}</button></div>` : ''}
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

/** La ruta base que sigue tal cual entre las tuyas: ni sus paradas, noches y días (fit), ni su nombre, notas o motor han cambiado. */
const untouched = (r, among = S.scenarios) => r && among.find(x => x.base === r.id && x.fit != null && x.name === r.name && !x.notes && !x.engine && !x.avoid);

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
  closeNewRoute(); open = true;
  if (location.hash === '#ruta') render(); else location.hash = '#ruta'; // al cambiar de pantalla se pinta sola
  $('#newr button')?.focus(); // i18n: no (selector) — y, si el botón estaba más abajo, la tarjeta queda a la vista
});
on('click', 'newRouteClose', () => { closeNewRoute(); render(); });
on('click', 'myRoutes', () => { closeNewRoute(); mine = true; render(); $('#mine button')?.focus(); }); // i18n: no (selector)
// Usar otra de las guardadas: aquí y en Escenarios (⋯ junto a su nombre)
on('click', 'scnUse', async el => {
  const sc = S.scenarios.find(x => x.id === el.dataset.id), here = mine;
  if (!sc) return;
  S.active = sc.id; closeNewRoute();
  await commit();
  if (here) { toast(t('mine.now', {name: sc.name})); $('[data-act=myRoutes]')?.focus(); } // i18n: no (selector)
});
on('change', 'newrBase', el => { pick = el.value; });
on('click', 'newRouteList', () => { list = !list; render(); $(list ? '#newrBase' : '[data-act=newRouteList]')?.focus(); }); // i18n: no (selector)
on('click', 'newRouteEmpty', async () => {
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
// «Copiar la actual», aquí y en Escenarios: se pasa a la copia, con su propio nombre
on('click', 'scnDup', () => {
  if (!allowAdd('escenarios', S.scenarios.length)) return;
  const c = structuredClone(scn());
  Object.assign(c, {id: uid(), name: t('scn.copy', {name: c.name})}); delete c.autoName;
  S.scenarios.push(c); S.active = c.id;
  closeNewRoute();
  toast(t('newr.copied', {name: c.name}));
  return commit();
});
