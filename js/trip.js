// Modo en ruta: dónde estás del viaje y qué viene después (combustible, frontera, mantenimiento).
// Sin DOM: todo lo que hay aquí se prueba con node --test.
import {sum} from './util.js';

const isFerry = r => r.l.terrain === 'ferry';
/** Km por carretera de un tramo (los ferris no suman). */
const roadKm = r => isFerry(r) ? 0 : r.km;

/** Kilómetros por carretera (sin ferris) desde la salida hasta el inicio del tramo i. */
export const kmBefore = (legs, i) => sum(legs.slice(0, i).map(roadKm));

/** Pasado el puerto, cuántos km por carretera hacen falta para dar el ferri por cruzado sin pulsar «Llegué». */
export const FERRY_SLACK = 30;

/**
 * Último cuentakilómetros apuntado en el diario (en Hoy, Diario o un repostaje): {odo, date} o null.
 * Manda el mayor: el cuentakilómetros no baja, y así una fecha mal puesta no lo hace retroceder.
 */
export function lastOdo(days) {
  return days.reduce((m, d) => +d.odo > (m?.odo || 0) ? {odo: +d.odo, date: d.date} : m, null);
}

/**
 * Cuentakilómetros al salir: el último apuntado antes del día de salida o, si no hay, el primero del viaje.
 * Es la referencia por defecto mientras no eliges a mano dónde estás.
 */
export function startOdo(days, start) {
  const list = days.filter(d => +d.odo > 0).sort((a, b) => a.date.localeCompare(b.date));
  const d = list.filter(d => d.date < start).at(-1) || list[0];
  return d ? {odo: +d.odo, date: d.date} : null;
}

/**
 * Dónde estás del plan según el cuentakilómetros real.
 * from: {i, odo} tramo que elegiste (o «Llegué») y el cuentakilómetros en ese momento; now: lastOdo().
 * Avanza desde el tramo elegido sumando los km hechos desde entonces. Un ferri no se da por cruzado
 * hasta FERRY_SLACK km después del puerto: el cuentakilómetros no sabe si ya embarcaste.
 * Devuelve {i, km, auto, held}: tramo, km por carretera desde la salida, si salió del cuentakilómetros
 * y si se ha parado en un ferri que quizá ya cruzaste.
 */
export function position(legs, from, now) {
  const i0 = Math.min(Math.max(0, from.i || 0), legs.length - 1), k0 = kmBefore(legs, i0);
  if (!now || !(from.odo > 0)) return {i: i0, km: k0, auto: false, held: false};
  const km = Math.min(k0 + Math.max(0, now.odo - from.odo), kmBefore(legs, legs.length));
  let i = i0, end = k0 + roadKm(legs[i0]);
  // el tramo elegido manda aunque sea un ferri: de ahí solo se sale con km o con «Llegué»
  while (i < legs.length - 1 && km >= end + (isFerry(legs[i]) ? FERRY_SLACK : 0)) end += roadKm(legs[++i]);
  return {i, km, auto: true, held: isFerry(legs[i]) && km > end};
}

/**
 * Litros en el depósito: los que apuntaste en En ruta o el último lleno de Hoy o Gastos (el más reciente por km),
 * menos lo gastado desde entonces al consumo medio de la ruta. Sin ninguno, null (se usa la simulación).
 * manual: {fuel, odo}; fills: apuntes de combustible; now: lastOdo().
 */
export function fuelNow(manual, fills, now, rate, cap) {
  const full = fills.filter(e => e.full && +e.odo > 0).reduce((m, e) => +e.odo > (m?.odo || 0) ? {fuel: cap, odo: +e.odo, from: 'lleno'} : m, null);
  const man = manual?.fuel != null ? {fuel: +manual.fuel, odo: +manual.odo || 0, from: 'a mano'} : null;
  // con los dos, el más reciente por km (si apuntaste los litros sin ningún cuentakilómetros, cualquier lleno con km es posterior)
  const f = man && (!full || man.odo >= full.odo) ? man : full;
  if (!f) return null;
  const used = now && f.odo && now.odo > f.odo ? (now.odo - f.odo) * rate : 0;
  return {...f, used, liters: Math.max(0, f.fuel - used)};
}

/**
 * Situación del viaje en el tramo i, a km por carretera desde la salida (por defecto, su inicio), con fuel litros.
 * R: resultado de compute; border: cruces con sus pasos (formalities.checklist); due: tripDue del mantenimiento.
 */
export function tripNow(R, i, fuel, usable, border = [], due = [], km = kmBefore(R.legs, i)) {
  const legs = R.legs, leg = legs[i] || null;
  const rate = R.kmTotal ? R.litersTotal / R.kmTotal : 0;
  // siguiente gasolinera segura más allá de donde estás (la del propio lugar no cuenta: es donde repostarías ahora)
  const fuelNext = R.fuelGap.along.find(x => x.sure && x.km > km + 1) || null;
  const toFuel = fuelNext ? fuelNext.km - km : null;
  // litros que el plan gasta hasta aquí: los tramos completos más la parte hecha del actual
  const inLeg = leg && leg.km && !isFerry(leg) ? (km - kmBefore(legs, i)) * leg.liters / leg.km : 0;
  const need = fuelNext ? fuelNext.liters - sum(legs.slice(0, i).map(r => r.liters)) - inLeg : null;
  // margen al llegar por encima de la reserva: holgado (≥ 15 % de la capacidad útil), justo o no llegas
  const margin = need == null || fuel == null ? null : fuel - need - (R.cap - usable);
  const fuelState = margin == null ? null : margin >= usable * 0.15 ? 'ok' : margin >= 0 ? 'justo' : 'no';
  const nextBorder = border.find(x => x.i >= i) || null;
  const maint = due.filter(x => x.atKm != null && x.atKm >= km - 1).slice(0, 3).map(x => ({...x, inKm: x.atKm - km}));
  const overdue = due.filter(x => x.atKm != null && x.atKm < km - 1);
  return {i, leg, km, left: Math.max(0, R.kmTotal - km), rate, fuelNext, toFuel, need, margin, fuelState, nextBorder, maint, overdue,
    range: fuel != null && rate ? Math.max(0, fuel - (R.cap - usable)) / rate : null};
}
