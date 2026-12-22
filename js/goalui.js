// «🎯 Ir aquí»: rumbo y distancia hacia cualquier punto del mapa en Navegar, y el camino por carretera hasta él si hay
// conexión (fase 1 de las ideas de apps 4x4 y moto, Manu 2026-12-21; la lógica, en js/goal.js). El destino se guarda
// en este móvil (S.settings.goal, no viaja al sincronizar) hasta que llegas o lo quitas.
import {t} from './i18n.js';
import {html} from './html.js';
import {S, save, scn} from './model.js';
import {on, handler, render} from './events.js';
import {esc, fmt, toast} from './util.js';
import {cleanGoal} from './goal.js';
import {routePair} from './online.js';
import {fix, fresh, driving} from './drive.js';
import {LAYERS_EVENT} from './markui.js';

/** El destino de ahora ({lat, lon, name, kind, along?, road?}) o null. */
export const goalNow = () => S.settings.goal || null;
/** El mapa de Navegar se rehace en el siguiente pintado (para enseñar o quitar el 🎯 y su camino). */
const redraw = () => globalThis.dispatchEvent?.(new Event(LAYERS_EVENT));
/** Pone el destino (o lo quita con null), lo guarda y rehace el mapa. Devuelve el destino guardado. */
export function setGoal(g) {
  const c = g && cleanGoal(g);
  if (c) S.settings.goal = c; else delete S.settings.goal;
  save(); redraw();
  return c;
}
/** Nombre del destino para la pantalla: el suyo o, si no tiene, qué es (volver a la pista, el final…). */
export const goalName = g => g.name || (g.kind === 'back' ? t('goal.kind.back') : g.kind !== 'skip' ? t('goal.kind.point') : g.end ? t('goal.end') : t('u.unnamed'));
/** Título del dato: «Hacia …», «Volver a la pista» o «Seguir hasta …». */
export const goalTitle = g => g.kind === 'back' ? t('goal.kind.back') : g.kind === 'skip' ? t('goal.skipTo', {name: goalName(g)}) : t('odo.to', {name: goalName(g)});

/** Enlace «🎯 Ir aquí» para las fichas del mapa (texto HTML ya escapado). p: {lat, lon, name}. */
export const goLink = p => `<a href="#" data-act="goHere" data-lat="${+p.lat}" data-lon="${+p.lon}" data-n="${esc(p.name || '')}">🎯 ${esc(t('goal.here'))}</a>`;

/** Lo que hay debajo del destino: el camino por carretera (con conexión) y quitarlo. */
export const goalButtons = g => html`${g.road ? html`<p class="small">🛣 ${t('goal.road.res', {km: fmt(g.road.km), h: fmt(g.road.hours, 1), engine: g.road.engine})}</p>` : ''}
  <div class="btns">${g.road ? '' : html`<button class="sm" data-act="goalRoad">🛣 ${t('goal.road')}</button>`}<button class="sm" data-act="goalOff">✕ ${t('goal.off')}</button></div>`;

// tocar «🎯 Ir aquí» en una ficha del mapa: el destino queda puesto y se entra en Navegar (o se repinta si ya estás)
on('click', 'goHere', (el, e) => {
  e?.preventDefault();
  const g = setGoal({lat: el.dataset.lat, lon: el.dataset.lon, name: el.dataset.n, kind: 'point'});
  if (!g) return;
  toast(t('goal.set', {name: goalName(g)}));
  return driving() ? render() : handler('click', 'driveOn')();
});
on('click', 'goalOff', () => { setGoal(null); render(); });
// el camino por carretera desde donde estás: con el perfil de tu vehículo y el servicio de rutas del escenario
on('click', 'goalRoad', async el => {
  const g = goalNow();
  if (!g) return;
  if (!fresh()) return toast(t('drv.gps.wait'));
  if (!navigator.onLine) return toast(t('goal.road.offline'));
  el.disabled = true;
  try {
    const r = await routePair({lat: fix.lat, lon: fix.lon}, g, scn()?.engine || 'osrm');
    if (goalNow() !== g) return; // lo quitaste o cambiaste mientras llegaba
    g.road = {km: r.km, hours: r.hours, engine: r.engine, geom: r.geom};
    save(); redraw(); render();
  } catch (err) {
    toast(t('goal.road.fail', {msg: err.message}));
    el.disabled = false;
  }
});
