// Tramos, distancias, ferris, peajes y fronteras.
import {DB, S, place, allPlaces} from './model.js';
import {haversine} from './util.js';

/** Factor para estimar km por carretera desde la distancia en línea recta, mientras no hay km reales. */
export const ROAD_FACTOR = 1.25;
export const legKey = l => `${l.a}>${l.b}`;
/** Ruta calculada (OSRM/ORS) guardada para un tramo, en cualquier sentido. */
export const cachedRoute = l => S.live.osrm[legKey(l)] || S.live.osrm[`${l.b}>${l.a}`];

/** Km de un tramo y de dónde salen: usuario, osrm o estimado. */
export function legKm(l) {
  if (l.terrain === 'ferry') return {km: 0, src: 'ferri'};
  if (l.km != null && l.km !== '') return {km: +l.km, src: 'usuario'};
  const o = cachedRoute(l);
  if (o) return {km: o.km, src: 'osrm', date: o.date};
  const a = place(l.a), b = place(l.b);
  if (!a || !b) return {km: 0, src: '?'};
  return {km: Math.round(haversine(a, b) * ROAD_FACTOR), src: 'estimado'};
}
const pair = (x, y, a, b) => (x === a && y === b) || (x === b && y === a);
export const findFerry = (a, b) => DB.ferries.find(f => pair(f.from, f.to, a, b));
export const findToll = (a, b) => DB.tolls.find(t => pair(t.a, t.b, a, b));
/** Estado de la frontera entre dos países: abierta si hay al menos un paso abierto. */
export function borderStatus(c1, c2) {
  if (c1 === c2) return null;
  const list = DB.borders.filter(x => pair(x.a, x.b, c1, c2));
  if (!list.length) return {status: 'desconocida', list};
  return {status: list.some(x => x.status === 'abierta') ? 'abierta' : 'cerrada', list};
}
/** País del lugar conocido más cercano (respaldo sin conexión). */
export function nearestCountry(lat, lon) {
  let best = null, d = Infinity;
  allPlaces().forEach(p => { const x = haversine({lat, lon}, p); if (x < d) { d = x; best = p; } });
  return best ? best.country : 'ES';
}
