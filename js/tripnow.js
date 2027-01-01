// En ruta con lo guardado: el tramo elegido y los litros apuntados de cada escenario (S.trip), el cuentakilómetros del
// diario activo y, con ellos, dónde vas, cuánto combustible llevas y qué tienes por delante. Lo usan En ruta, Mapa ›
// Navegar y el Panel. Sin DOM: lo que se pinta (franjas de viento, avisos, límites) sigue en views/enruta.js.
import {S, startOf, scn, journal} from './model.js';
import {compute, boughtInLeg} from './calc.js';
import {checklist} from './formalities.js';
import {tripDue} from './maint.js';
import {daysOf, entriesOf, bumpOdo, FUEL_CAT} from './journal.js';
import {routeAhead} from './geo.js';
import {hasEngine} from './vehicles.js';
import {tripNow, kmBefore, position, lastOdo, startOdo, withReadings, fuelNow, litersBetween} from './trip.js';
import {WIND_STEPS} from './meteo.js';

/**
 * Lo guardado del escenario activo: tramo elegido (i) y cuentakilómetros al elegirlo (odo), y los litros que
 * apuntaste (fuel) con el cuentakilómetros de ese momento (fuelOdo). Lo crea si no existe.
 */
export const tripSaved = () => { const id = scn().id; S.trip ??= {}; return (S.trip[id] ??= {i: 0, fuel: null}); };
/**
 * Los días del diario J con las lecturas del cuentakilómetros puestas en Mantenimiento sin apuntar el día (J.readings:
 * [{odo, date, vehicle}]), las del vehículo del diario (J.vehicle: el último que puso ahí su cuentakilómetros).
 */
export const odoDays = (J = journal()) => withReadings(daysOf(J.id), (J.readings || []).filter(r => r.vehicle === J.vehicle));
/** Último cuentakilómetros del diario activo, se haya puesto en la pantalla que se haya puesto. */
export const odoNow = () => lastOdo(odoDays());

/** El mayor cuentakilómetros del diario sin contar los que valen was (el que se corrige): lo mínimo que puede ser el bueno. */
const floorOdo = was => lastOdo(odoDays().filter(d => +d.odo !== was))?.odo || 0;
/** Cambia por el corregido el cuentakilómetros de referencia de En ruta (al elegir tramo y al apuntar los litros). */
function fixTrip(was, odo) {
  for (const P of Object.values(S.trip || {})) for (const k of ['odo', 'fuelOdo']) if (+P[k] === was) P[k] = odo;
}
/**
 * El cuentakilómetros del día date (Hoy), ya guardado: pone al día Mantenimiento. was: el que enseñaba ese día; si lo
 * corriges a menos y era el de Mantenimiento, se corrige también allí (si no, el error se quedaría: allí solo sube).
 */
export function dayOdo(odo, date, was = null, V = S.vehicle) {
  if (!(+odo > 0)) return;
  const m = V.maint, J = journal();
  J.vehicle = V.id;
  if (+was > +odo) {
    if (m && +m.odo === +was) { m.odo = +odo; m.odoDate = date; }
    J.readings = (J.readings || []).filter(r => +r.odo !== +was);
    if (+odo >= floorOdo(+was)) fixTrip(+was, +odo); // por debajo de lo anterior, el error es este número: la referencia no se toca
  }
  bumpOdo(odo, date, m);
}
/**
 * El cuentakilómetros corregido de un apunte ya guardado (odo: null si lo quitas; was: el que tenía), con su día del diario
 * ya rehecho: llega al vehículo del que son las lecturas del diario, aunque ahora uses otro.
 */
export function fixOdo(odo, date, was) {
  const V = S.vehicles.find(v => v.id === journal().vehicle) || S.vehicle, m = V.maint;
  if (odo) return dayOdo(odo, date, was, V);
  if (!m || +m.odo !== +was) return;
  const last = odoNow(); // sin él, Mantenimiento vuelve a la última lectura que quede
  m.odo = last?.odo ?? null; m.odoDate = last?.date ?? null;
}
/** ¿Es del vehículo activo el cuentakilómetros del diario? Sin saberse (diarios de antes), si es el único o si coinciden. */
function ownOdo(J, last) {
  if (!daysOf(J.id).some(d => +d.odo > 0)) return true; // sin días con cuentakilómetros: aún no es de ninguno
  const known = S.vehicles.some(v => v.id === J.vehicle);
  return known ? J.vehicle === S.vehicle.id : S.vehicles.length === 1 || +S.vehicle.maint.odo === last;
}
/**
 * El cuentakilómetros puesto en Mantenimiento (odo: número o null): vale también para Hoy y En ruta. Si hoy ya está
 * apuntado, cambia su día; si no, queda como lectura del diario, sin crear un día que falsee las medias. Si corriges a
 * menos uno que venía de un día anterior, pregunta con ask(día) si se corrige también ese. El diario de otro de tus
 * vehículos no se toca, y tampoco con un número menor que lo ya recorrido (una errata).
 */
export function maintOdo(odo, date, ask = () => true) {
  const m = S.vehicle.maint, J = journal(), days = daysOf(J.id), last = odoNow()?.odo || 0;
  const own = ownOdo(J, last), was = +m.odo || (own ? last : 0), day = days.find(d => d.date === date);
  m.odo = odo; m.odoDate = date;
  if (!own || !(odo > 0)) return;
  J.vehicle = S.vehicle.id;
  let past = [];
  if (odo < last) {
    if (was !== last || odo < floorOdo(was)) return;
    past = days.filter(d => +d.odo === was && d !== day);
    if (past.length && !ask(past[0])) return;
    for (const d of past) d.odo = odo;
    J.readings = (J.readings || []).filter(r => +r.odo !== was);
    fixTrip(was, odo);
  }
  if (day) day.odo = odo;
  else if (!past.length) J.readings = [...(J.readings || []).filter(r => r.date !== date && r.vehicle === J.vehicle), {odo, date, vehicle: J.vehicle}];
}

/** Dónde estás: el tramo elegido más lo recorrido desde entonces según el cuentakilómetros. */
export function whereNow(R, P = tripSaved()) {
  const now = odoNow();
  // sin tramo elegido con cuentakilómetros, se cuenta desde la salida
  const from = P.odo > 0 ? P : P.i ? {i: P.i} : {i: 0, odo: daysOf(journal().id).some(d => +d.odo > 0) ? startOdo(odoDays(), startOf())?.odo : undefined};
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
  const due = V.maint?.tasks?.length && V.maint.odo != null ? tripDue(V.maint, R.legs, startOf(), R.cal.at(-1)?.to) : [];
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
