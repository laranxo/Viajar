// Rutas base que cuadran: un escenario cargado de una ruta base (sc.base) que aún no has tocado (sc.fit) pasa sus días
// por país a noches en las paradas, para que las etapas duren lo mismo que los días por país (sin el aviso de Ruta).
// Se rehace solo si cambian los km de los tramos (km reales), tus km al día o el vehículo; deja de hacerse en cuanto
// cambias tú paradas, noches o días (unfit). Sin DOM: se prueba con node --test.
import {S, DB} from './model.js';
import {compute} from './calc.js';
import {legKm} from './geo.js';
import {fitNights} from './stages.js';

/** Máximo de km al día de las etapas: el tuyo o 5 horas a la velocidad de crucero del vehículo. */
export const stageKm = () => +S.settings.stageKm || Math.round((+S.vehicle.speed || 70) * 5 / 10) * 10;

/** Lo que decide el reparto: km al día y km de cada tramo. Si no cambia, no se rehace. */
const sig = sc => [stageKm(), ...sc.legs.map(l => legKm(l).km)].join('|');

/** Cuadra un escenario de ruta base sin tocar; devuelve si ha cambiado algo. */
export function fitDays(sc) {
  const r = sc.fit != null && DB.routes.find(x => x.id === sc.base);
  if (!r) return false;
  const key = sig(sc);
  if (sc.fit === key) return false;
  const {nights, days} = fitNights(compute(sc).legs, stageKm(), S.settings.start, r.days);
  sc.legs.forEach((l, i) => { if (nights[i]) l.nights = nights[i]; else delete l.nights; });
  Object.assign(sc, {days, fit: key});
  return true;
}

/** Cuadra todos los escenarios de ruta base sin tocar; devuelve cuántos ha cambiado. */
export const fitAll = () => S.scenarios.reduce((n, sc) => n + fitDays(sc), 0);

/** El escenario ya es tuyo: sus noches y días no se vuelven a repartir solos. */
export const unfit = sc => { delete sc.fit; };

/**
 * Escenarios de antes (sin sc.base) que siguen tal cual se cargaron de una ruta base: mismos tramos, mismos días y
 * ninguna noche. Se marcan para cuadrarlos como uno recién cargado. Devuelve cuántos.
 */
export function adoptBase() {
  const key = legs => legs.map(l => `${l.a}>${l.b}`).join('|'), same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  let n = 0;
  for (const sc of S.scenarios) {
    if (sc.base || sc.legs.some(l => +l.nights)) continue;
    const r = DB.routes.find(x => key(x.legs.map(([a, b]) => ({a, b}))) === key(sc.legs) && same(x.days, sc.days));
    if (r) { Object.assign(sc, {base: r.id, fit: ''}); n++; }
  }
  return n;
}
