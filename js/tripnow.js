// En ruta con lo guardado: el tramo elegido y los litros apuntados de cada escenario (S.trip), el cuentakilómetros del
// diario activo y, con ellos, dónde vas, cuánto combustible llevas y qué tienes por delante. Lo usan En ruta, Mapa ›
// Navegar y el Panel. Sin DOM: lo que se pinta (franjas de viento, avisos, límites) sigue en views/enruta.js.
import {S, scn, journal} from './model.js';
import {compute, boughtInLeg} from './calc.js';
import {checklist} from './formalities.js';
import {tripDue} from './maint.js';
import {daysOf, entriesOf, FUEL_CAT} from './journal.js';
import {routeAhead} from './geo.js';
import {hasEngine} from './vehicles.js';
import {tripNow, kmBefore, position, lastOdo, startOdo, fuelNow, litersBetween} from './trip.js';
import {WIND_STEPS} from './meteo.js';

/**
 * Lo guardado del escenario activo: tramo elegido (i) y cuentakilómetros al elegirlo (odo), y los litros que
 * apuntaste (fuel) con el cuentakilómetros de ese momento (fuelOdo). Lo crea si no existe.
 */
export const tripSaved = () => { const id = scn().id; S.trip ??= {}; return (S.trip[id] ??= {i: 0, fuel: null}); };
/** Último cuentakilómetros del diario activo. */
export const odoNow = () => lastOdo(daysOf(journal().id));

/** Dónde estás: el tramo elegido más lo recorrido desde entonces según el cuentakilómetros. */
export function whereNow(R, P = tripSaved()) {
  const now = odoNow();
  // sin tramo elegido con cuentakilómetros, se cuenta desde la salida
  const from = P.odo > 0 ? P : P.i ? {i: P.i} : {i: 0, odo: startOdo(daysOf(journal().id), S.settings.start)?.odo};
  return {...position(R.legs, from, now), now, from};
}

/**
 * Las cifras de En ruta, sin pintar nada: null sin tramos. {R, W, T, L, i, kmIn, toNext, fuel, real, P, engine}:
 * W dónde estás, T lo que viene (tripNow), fuel los litros que llevas (los apuntados o, si no, los del plan).
 */
export function tripNumbers(R = compute(scn())) {
  const V = S.vehicle, P = tripSaved();
  if (!R.legs.length) return null;
  const W = whereNow(R, P), i = W.i, usable = R.cap - (+V.reserve || 0), rate = R.kmTotal ? R.litersTotal / R.kmTotal : 0;
  // lo gastado, con el consumo de cada tramo recorrido (terreno y relieve), no con el medio del viaje (B-01)
  const spent = d => litersBetween(R.legs, W.km - d, W.km, rate);
  const real = fuelNow({fuel: P.fuel, odo: P.fuelOdo}, entriesOf(journal().id).filter(e => e.cat === FUEL_CAT), W.now, spent, R.cap);
  const km0 = kmBefore(R.legs, i), kmIn = W.km - km0;
  const plan = Math.max(0, (i ? R.legs[i - 1].fuelEnd : R.fuel0) + boughtInLeg(R, i, kmIn) - litersBetween(R.legs, km0, W.km, rate));
  const fuel = real ? real.liters : plan;
  const due = V.maint?.tasks?.length && V.maint.odo != null ? tripDue(V.maint, R.legs, S.settings.start, R.cal.at(-1)?.to) : [];
  const T = tripNow(R, i, fuel, usable, checklist(R.legs), due, W.km), L = T.leg;
  const toNext = W.auto ? Math.max(0, kmBefore(R.legs, i + 1) - T.km) : L.km;
  return {R, W, T, L, i, kmIn, toNext, fuel, real, P, engine: hasEngine(V)}; // en bici no hay litros, autonomía ni gasolineras
}

/** Países de lo que queda de viaje, desde el tramo i (para los cambios en la seguridad). */
export const aheadCountries = (R, i) => R.legs.slice(i).flatMap(r => [r.A.country, r.B.country]);

/** Puntos por delante según el cuentakilómetros: los del viento (donde estás y cada 50 km) u otros (steps, km). */
export function aheadPoints(steps = WIND_STEPS) {
  const R = compute(scn()), W = whereNow(R);
  return R.legs.length ? routeAhead(R.legs, W.i, W.km - kmBefore(R.legs, W.i), steps) : [];
}
