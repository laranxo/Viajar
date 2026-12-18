// Consumo real a partir de los repostajes apuntados (método de lleno a lleno).
import {sum} from './util.js';

/** Consumos creíbles (l/100 km), de una moto a un camión en pista: fuera de ahí es una errata y el tramo no cuenta. */
const L100_MIN = 2, L100_MAX = 100;
/** Partida de serie del combustible: sus apuntes llevan litros, cuentakilómetros y lleno (consumo real). */
export const FUEL_CAT = 'combustible';

/** Cuentakilómetros de cada noche del diario: {fecha: km}. */
const nightOdo = days => Object.fromEntries(days.filter(d => +d.odo > 0).map(d => [d.date, +d.odo]));

/**
 * ¿Llenaste el depósito? Lo que marcaste manda. Los apuntes antiguos sin marca solo cuentan como llenos
 * si llevan su propio cuentakilómetros (antes la marca solo se guardaba así); si no, son parciales.
 */
export const isFull = e => e.full === true || (e.full == null && +e.odo > 0);

/**
 * Tramos de consumo entre dos llenos. Los litros de un tramo son todos los repostados después del primer lleno
 * hasta el siguiente lleno incluido, también los parciales sin cuentakilómetros (si no, el consumo saldría bajo).
 * Los km de un lleno: los de su apunte o, si no los tiene, los de la noche de ese día en el diario (days),
 * siempre la misma regla en los dos extremos para que el desfase se compense.
 * Un repostaje sin litros (solo €) deja el tramo sin medir; un lleno sin km de ningún tipo corta la cadena.
 * Devuelve {segments: [{from, to, km, liters, l100, terrain}], overall, byTerrain, skipped: tramos sin medir}.
 */
export function realConsumption(expenses, days = []) {
  const night = nightOdo(days);
  const fills = expenses.filter(e => e.cat === FUEL_CAT)
    .map(e => ({...e, km: +e.odo > 0 ? +e.odo : night[e.date] ?? null}))
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.km ?? 0) - (b.km ?? 0));
  const segments = [];
  let start = null, liters = 0, terrains = [], unknown = false, skipped = 0;
  for (const f of fills) {
    if (start) { liters += +f.liters || 0; unknown ||= !(+f.liters > 0); if (f.terrain) terrains.push(f.terrain); }
    if (!isFull(f)) continue;
    if (start && f.km > start.km) {
      // terreno del tramo: solo si todos los repostajes intermedios dicen el mismo
      const terrain = terrains.length && terrains.every(t => t === terrains[0]) ? terrains[0] : null;
      const l100 = liters / (f.km - start.km) * 100;
      // sin litros, o un consumo imposible (errata en el cuentakilómetros o en los litros: B-18): no cuenta
      if (unknown || !(l100 >= L100_MIN && l100 <= L100_MAX)) skipped++;
      else segments.push({from: start.date, to: f.date, km: f.km - start.km, liters, l100, terrain});
    }
    start = f.km ? f : null; liters = 0; terrains = []; unknown = false;
  }
  const agg = list => { const km = sum(list.map(s => s.km)), l = sum(list.map(s => s.liters)); return km ? {km, liters: l, l100: l / km * 100} : null; };
  const byTerrain = {};
  for (const t of new Set(segments.map(s => s.terrain).filter(Boolean))) byTerrain[t] = agg(segments.filter(s => s.terrain === t));
  return {segments, overall: agg(segments), byTerrain, skipped};
}
