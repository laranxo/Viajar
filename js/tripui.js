// Cada ruta, un viaje (js/model.js, useRoute): el aviso al cambiar de ruta y la pregunta de a cuál pertenecen los apuntes
// de antes, cuando todas las rutas compartían un solo diario. No se mueve nada hasta que lo digas (Manu 2027-01-01).
import {html} from './html.js';
import {t} from './i18n.js';
import {S, scn, journal, jName, looseJournal, routeJournal, assignJournal, setApart, routeCountries, tripKey, routeOf} from './model.js';
import {entriesOf, daysOf} from './journal.js';
import {cname} from './countries.js';
import {options} from './components.js';
import {on, commit} from './events.js';
import {$, fdate, list, toast} from './util.js';

/** Rutas para un selector, con la que se diga la primera: [[id, nombre]]. */
export const routeList = first => [first, ...S.scenarios.filter(x => x !== first)].map(x => [x.id, x.name]);
/** Opciones del selector de ruta de un diario; «—» si no tiene o es de una que ya borraste. */
export function routeOptions(J) {
  const own = routeOf(J);
  return options([...own ? [] : [['', '—']], ...routeList(own || scn())], own?.id || '');
}
/** Avisa de la ruta que queda en uso y del vehículo con el que se calcula; no mientras falte decir de qué ruta es el diario en uso. */
export const sayRoute = () => { if (routeOf(journal())) toast(t('mine.now', {name: scn().name, veh: S.vehicle.name || t('nav.tab.vehiculo')})); };

/** La ruta que más apuntes y días de un diario cubre: por sus países y por estar en uso al apuntarlos; si empatan, la que está en uso. */
export function guessRoute(J) {
  const log = [...entriesOf(J.id), ...daysOf(J.id)];
  const points = sc => { const cs = new Set(routeCountries(sc)), key = tripKey(sc); return log.filter(x => cs.has(x.country)).length + log.filter(x => x.scenario === key).length; };
  return [scn(), ...S.scenarios.filter(x => x !== scn())].reduce((best, sc) => points(sc) > points(best) ? sc : best);
}

/** Tarjeta «¿De qué ruta son estos apuntes?», en Hoy, Gastos y Diario; '' si no hay nada que preguntar. */
export function tripAsk() {
  const J = looseJournal(); if (!J) return '';
  const E = entriesOf(J.id), D = daysOf(J.id), dates = [...E, ...D].map(x => x.date).filter(Boolean).sort();
  const cs = [...new Set([...D, ...E].map(x => x.country).filter(Boolean))], guess = guessRoute(J);
  return html`<div class="card trip-ask"><p><b>${t('trip.ask')}</b></p>
    <p class="small muted">${t('trip.ask.what', {name: jName(J), e: E.length, d: D.length, from: fdate(dates[0], 'day'), to: fdate(dates.at(-1), 'day'), list: list(cs.map(cname))})}</p>
    <div class="row"><select id="tripRoute" aria-label="${t('trip.route')}">${options([...routeList(guess), ['', t('trip.none')]], guess.id)}</select>
      <button class="pri" data-act="tripAssign">${t('u.save')}</button></div>
    <p class="small muted">${t('trip.ask.note')}</p></div>`;
}
on('click', 'tripAssign', () => {
  const J = looseJournal(), sc = S.scenarios.find(x => x.id === $('#tripRoute').value);
  if (!J) return;
  if (!sc) { setApart(J); toast(t('trip.apart', {name: jName(J)})); return commit(); }
  const had = routeJournal(sc), two = had && entriesOf(had.id).length + daysOf(had.id).length > 0;
  assignJournal(J, sc.id);
  toast(two ? t('trip.two', {name: sc.name}) : sc === scn() ? t('ws.saved') : t('trip.assigned', {name: sc.name, now: scn().name}));
  return commit();
});
