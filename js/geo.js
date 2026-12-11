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

/** Gasolineras conocidas fuera de los lugares de la ruta: base de datos + las bajadas de OpenStreetMap. */
export const fuelPoints = () => (DB.fuel_points || []).concat(S.live.osmFuel?.points || []);

/** Línea de un tramo como [{lat, lon}] en el sentido a→b: trazado guardado o recta. */
export function legLine(l) {
  const A = place(l.a), B = place(l.b);
  if (!A || !B) return [];
  const own = S.live.osrm[legKey(l)], rev = !own && S.live.osrm[`${l.b}>${l.a}`];
  const g = (own || rev)?.geom;
  if (!g?.length) return [A, B];
  const line = g.map(([lon, lat]) => ({lat, lon}));
  return rev ? line.reverse() : line;
}

/** Distancia (km) de p al segmento a-b y fracción del segmento donde cae, con proyección plana local. */
function segDist(p, a, b) {
  const k = Math.cos(p.lat * Math.PI / 180) * 111.32, m = 110.57;
  const ax = (a.lon - p.lon) * k, ay = (a.lat - p.lat) * m, bx = (b.lon - p.lon) * k, by = (b.lat - p.lat) * m;
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  return {d: Math.hypot(ax + t * dx, ay + t * dy), t};
}

/**
 * Puntos que quedan a menos de maxKm del tramo, con los km desde el inicio del tramo
 * (escalados a los km de carretera del tramo).
 */
export function pointsAlongLeg(l, pts, maxKm) {
  const line = legLine(l);
  // con el trazado real basta un pasillo estrecho; con la recta entre lugares hace falta más margen
  maxKm ??= line.length > 2 ? 15 : 40;
  if (line.length < 2) return [];
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + haversine(line[i - 1], line[i]));
  const total = cum.at(-1) || 1, scale = legKm(l).km / total;
  const out = [];
  pts.forEach(p => {
    let best = null;
    for (let i = 1; i < line.length; i++) {
      const {d, t} = segDist(p, line[i - 1], line[i]);
      if (!best || d < best.d) best = {d, along: cum[i - 1] + t * (cum[i] - cum[i - 1])};
    }
    if (best && best.d <= maxKm) out.push({p, off: best.d, along: best.along * scale});
  });
  return out.sort((a, b) => a.along - b.along);
}

/** Zonas de suministro escaso: Mauritania, Sáhara, sur de Argelia, Libia y desierto occidental de Egipto. */
export const isScarceZone = p => !!p && (p.country === 'MR' || p.region === 'sahara' || (p.country === 'DZ' && p.lat < 30) || p.country === 'LY' || (p.country === 'EG' && p.lon < 30));
