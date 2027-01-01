// Rutas base que cuadran: un escenario cargado de una ruta base (sc.base) que aún no has tocado (sc.fit) pasa sus días
// por país a noches en las paradas, para que las etapas duren lo mismo que los días por país (sin el aviso de Ruta).
// Se rehace solo si cambian los km de los tramos (km reales), tus km al día o el vehículo; deja de hacerse en cuanto
// cambias tú paradas, noches o días (unfit). Sin DOM: se prueba con node --test.
import {S, startOf, DB, scn, place, newScenario, withVehicle} from './model.js';
import {compute} from './calc.js';
import {legKm, findFerry} from './geo.js';
import {stages, stageDays, fitNights, DRIVE_H} from './stages.js';

/** Horas al volante que se admiten en un día para usar los km de una ruta base pensada para llegar de una vez (kmDay). */
const LONG_DAY_H = 11;
const speed = () => +S.vehicle.speed || 70;
/** Tus km al día o, si no los has puesto, DRIVE_H horas a la velocidad de crucero del vehículo. */
export const ownKm = () => +S.settings.stageKm > 0 ? +S.settings.stageKm : Math.round(speed() * DRIVE_H / 10) * 10;
/** Los km al día de su ruta base (kmDay), si tu vehículo los hace en LONG_DAY_H horas y no has añadido otras paradas; si no, 0. */
function routeKm(sc) {
  const r = DB.routes.find(x => x.id === sc?.base);
  if (!r?.kmDay || speed() * LONG_DAY_H < r.kmDay) return 0;
  const own = new Set(r.legs.flatMap(l => l.slice(0, 2)));
  return sc.legs.every(l => own.has(l.a) && own.has(l.b)) ? r.kmDay : 0;
}
/** Máximo de km al día de las etapas de una ruta: los tuyos, los de su ruta base (la de esquí, en coche) o los de su vehículo. */
export const stageKm = (sc = scn()) => +S.settings.stageKm > 0 ? +S.settings.stageKm : withVehicle(sc, () => routeKm(sc) || ownKm());

/**
 * Lo que decide el reparto: km al día, días de la ruta base, factor de km de la hipótesis y, de cada tramo, sus km,
 * el país de llegada y las horas del ferri (uno de noche es una etapa). Si no cambia, no se rehace.
 */
const sig = (sc, r) => [stageKm(sc), S.settings.hyp?.pro?.km ?? 1, JSON.stringify(r.days),
  ...sc.legs.map(l => `${legKm(l).km}/${place(l.b)?.country}/${findFerry(l.a, l.b)?.hours ?? ''}`)].join('|');

/** Días por país de una ruta tuya en la que no los has escrito: los de sus etapas, con las noches que pongas en cada parada. */
function ownDays(sc) {
  const days = stageDays(stages(compute(sc).legs, stageKm(sc), startOf(sc)));
  if (JSON.stringify(days) === JSON.stringify(sc.days)) return false;
  sc.days = days;
  return true;
}

/** Cuadra un escenario de ruta base sin tocar, o los días por país de una ruta tuya (autoDays); devuelve si ha cambiado algo. */
export function fitDays(sc) {
  if (sc.autoDays) return ownDays(sc);
  const r = sc.fit != null && DB.routes.find(x => x.id === sc.base);
  if (!r) return false;
  const key = sig(sc, r);
  if (sc.fit === key) return false;
  const R = compute(sc), {nights, days} = fitNights(R.legs, stageKm(sc), startOf(sc), r.days);
  sc.legs.forEach(l => { delete l.nights; });
  R.legs.forEach((x, k) => { if (nights[k]) sc.legs[x.i].nights = nights[k]; }); // compute se salta los tramos con un lugar que ya no existe
  Object.assign(sc, {days, fit: key});
  return true;
}

/** Cuadra todos los escenarios que se cuadran solos; devuelve cuántos ha cambiado. */
export const fitAll = () => S.scenarios.reduce((n, sc) => n + fitDays(sc), 0);

/** El escenario ya es tuyo: sus noches y días no se vuelven a repartir solos. */
export const unfit = sc => { delete sc.fit; delete sc.autoDays; };

/**
 * Escenarios de antes (sin sc.base) que siguen tal cual se cargaron de una ruta base: los mismos tramos, sin km, peajes,
 * ferris ni noches tuyos, y los mismos días. Se marcan para cuadrarlos como uno recién cargado. Devuelve cuántos.
 */
export function adoptBase() {
  const legs = x => JSON.stringify(x.legs), days = x => JSON.stringify(Object.entries(x.days || {}).sort());
  let n = 0;
  for (const sc of S.scenarios) {
    if (sc.base || sc.origin) continue;
    const r = DB.routes.find(x => { const b = newScenario(x); return legs(b) === legs(sc) && days(b) === days(sc); });
    if (r) { Object.assign(sc, {base: r.id, fit: ''}); n++; }
  }
  return n;
}
