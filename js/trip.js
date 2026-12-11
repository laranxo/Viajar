// Modo en ruta: dónde estás del viaje y qué viene después (gasóleo, frontera, mantenimiento).
import {sum} from './util.js';

/** Kilómetros por carretera (sin ferris) desde la salida hasta el inicio del tramo i. */
export const kmBefore = (legs, i) => sum(legs.slice(0, i).filter(r => r.l.terrain !== 'ferry').map(r => r.km));

/**
 * Situación del viaje estando al inicio del tramo i con fuel litros en el depósito.
 * R: resultado de compute; border: cruces con sus pasos (formalities.checklist); due: tripDue del mantenimiento.
 */
export function tripNow(R, i, fuel, usable, border = [], due = []) {
  const legs = R.legs, leg = legs[i] || null, km = kmBefore(legs, i);
  const rate = R.kmTotal ? R.litersTotal / R.kmTotal : 0;
  // siguiente gasolinera segura más allá de donde estás (la del propio lugar no cuenta: es donde repostarías ahora)
  const fuelNext = R.fuelGap.along.find(x => x.sure && x.km > km + 1) || null;
  const toFuel = fuelNext ? fuelNext.km - km : null;
  const need = fuelNext ? fuelNext.liters - sum(legs.slice(0, i).map(r => r.liters)) : null;
  // margen al llegar por encima de la reserva: holgado (≥ 15 % de la capacidad útil), justo o no llegas
  const margin = need == null || fuel == null ? null : fuel - need - (R.cap - usable);
  const fuelState = margin == null ? null : margin >= usable * 0.15 ? 'ok' : margin >= 0 ? 'justo' : 'no';
  const nextBorder = border.find(x => x.i >= i) || null;
  const maint = due.filter(x => x.atKm != null && x.atKm >= km - 1).slice(0, 3).map(x => ({...x, inKm: x.atKm - km}));
  const overdue = due.filter(x => x.atKm != null && x.atKm < km - 1);
  return {i, leg, km, left: R.kmTotal - km, rate, fuelNext, toFuel, need, margin, fuelState, nextBorder, maint, overdue,
    range: fuel != null && rate ? Math.max(0, fuel - (R.cap - usable)) / rate : null};
}
