// Consumo real a partir de los repostajes apuntados en Gastos (método de lleno a lleno).
import {sum} from './util.js';

/**
 * Tramos de consumo entre dos repostajes con depósito lleno y cuentakilómetros apuntado.
 * Los litros de un tramo son todos los repostados después del primer lleno hasta el siguiente lleno incluido.
 * Devuelve {segments: [{from, to, km, liters, l100, terrain}], overall, byTerrain: {terreno: {km, liters, l100}}}.
 */
export function realConsumption(expenses) {
  const fills = expenses.filter(e => e.cat === 'combustible' && +e.liters > 0 && +e.odo > 0)
    .sort((a, b) => a.odo - b.odo);
  const segments = [];
  let start = null, liters = 0, terrains = [];
  for (const f of fills) {
    if (start) { liters += +f.liters; if (f.terrain) terrains.push(f.terrain); }
    if (f.full === false) continue;
    if (start && f.odo > start.odo) {
      const km = f.odo - start.odo;
      // terreno del tramo: solo si todos los repostajes intermedios dicen el mismo
      const terrain = terrains.length && terrains.every(t => t === terrains[0]) ? terrains[0] : null;
      segments.push({from: start.date, to: f.date, km, liters, l100: liters / km * 100, terrain});
    }
    start = f; liters = 0; terrains = [];
  }
  const agg = list => { const km = sum(list.map(s => s.km)), l = sum(list.map(s => s.liters)); return km ? {km, liters: l, l100: l / km * 100} : null; };
  const byTerrain = {};
  for (const t of new Set(segments.map(s => s.terrain).filter(Boolean))) byTerrain[t] = agg(segments.filter(s => s.terrain === t));
  return {segments, overall: agg(segments), byTerrain};
}
