// Tramos, distancias, ferris, peajes y fronteras.
import {DB, S, place, allPlaces} from './model.js';
import {haversine, bearing, segDist} from './util.js';
import {AWD_TERRAINS} from './vehicles.js';

/** Factor para estimar km por carretera desde la distancia en línea recta, mientras no hay km reales. */
export const ROAD_FACTOR = 1.25;
/** En pista, arena o barro el camino da más vueltas (B-20): 1,4 en vez de 1,25 (estimación a la baja de la autonomía). */
export const OFFROAD_FACTOR = 1.4;
/** Factor de un tramo según su terreno. */
export const roadFactor = terrain => AWD_TERRAINS.includes(terrain) ? OFFROAD_FACTOR : ROAD_FACTOR;
/** Clave de un tramo «origen>destino», con la que se guardan sus km y su trazado. */
export const legKey = l => `${l.a}>${l.b}`;
/**
 * Corrige las coordenadas de un lugar (tuyo o de la base) y olvida las rutas calculadas que salen o llegan a él,
 * para que «Calcular km reales» las vuelva a pedir. Después, commitData() para aplicar la corrección.
 */
export function movePlace(id, lat, lon) {
  const own = S.customPlaces.find(p => p.id === id);
  if (own) Object.assign(own, {lat, lon}); else S.edit.places[id] = {...S.edit.places[id], lat, lon};
  forgetRoutes(id);
}
/** Olvida las rutas calculadas que salen de un lugar o llegan a él: ya no está donde se calcularon. */
export function forgetRoutes(id) {
  for (const k of Object.keys(S.live.osrm)) if (k.split('>').includes(id)) delete S.live.osrm[k];
}
/** Ruta calculada (OSRM/ORS) guardada para un tramo, en cualquier sentido. */
export const cachedRoute = l => S.live.osrm[legKey(l)] || S.live.osrm[`${l.b}>${l.a}`];

/**
 * Tramos cuya línea hay que dibujar. Una línea recta discontinua que se hace de ida y de vuelta se pintaría dos veces: los guiones
 * de una caen en los huecos de la otra y parece continua, como si tuviera km reales. De las que coinciden queda la última.
 * ends(x): los dos extremos (claves) de una línea discontinua, o null si es continua (esas se dibujan siempre). kind(x): lo que
 * las distingue aunque unan lo mismo (ida en ferri y vuelta por carretera: se ven las dos).
 */
export function oncePerLine(list, ends, kind = () => '') {
  const last = new Map(), key = x => { const e = ends(x); return e && [...e.map(String).sort(), kind(x)].join('|'); };
  list.forEach(x => { const k = key(x); if (k) last.set(k, x); });
  return list.filter(x => { const k = key(x); return !k || last.get(k) === x; });
}
/** Tramos calculados (compute().legs) que se dibujan en un mapa: los rectos y discontinuos (estimado o ferri), una vez por línea. */
export const legsToDraw = legs => oncePerLine(legs, ({l}) => cachedRoute(l)?.geom ? null : [l.a, l.b], ({l}) => l.terrain === 'ferry' ? 'ferry' : ''); // i18n: no

/** Km de un tramo y de dónde salen: usuario, osrm o estimado. */
export function legKm(l) {
  if (l.terrain === 'ferry') return {km: 0, src: 'ferri'};
  if (l.km != null && l.km !== '') return {km: +l.km, src: 'usuario'};
  const o = cachedRoute(l);
  if (o) return {km: o.km, src: 'osrm', date: o.date};
  const a = place(l.a), b = place(l.b);
  if (!a || !b) return {km: 0, src: '?'};
  return {km: Math.round(haversine(a, b) * roadFactor(l.terrain)), src: 'estimado'};
}
const pair = (x, y, a, b) => (x === a && y === b) || (x === b && y === a);
/** Ferri entre dos lugares, en cualquier sentido, o undefined. */
export const findFerry = (a, b) => DB.ferries.find(f => pair(f.from, f.to, a, b));
/** Peaje del tramo entre dos lugares, en cualquier sentido, o undefined. */
export const findToll = (a, b) => DB.tolls.find(t => pair(t.a, t.b, a, b));
/** Estado de la frontera entre dos países: abierta si hay al menos un paso abierto. */
export function borderStatus(c1, c2) {
  if (c1 === c2) return null;
  const list = DB.borders.filter(x => pair(x.a, x.b, c1, c2));
  if (!list.length) return {status: 'desconocida', list};
  return {status: list.some(x => x.status === 'abierta') ? 'abierta' : 'cerrada', list};
}
/** País del lugar conocido más cercano (respaldo sin conexión). Más allá de maxKm no se sabe: devuelve null. */
export function nearestCountry(lat, lon, maxKm = Infinity) {
  let best = null, d = Infinity;
  allPlaces().forEach(p => { const x = haversine({lat, lon}, p); if (x < d) { d = x; best = p; } });
  return best ? d <= maxKm ? best.country : null : 'ES';
}
/** Hasta dónde vale suponer, sin conexión, que un punto está en el país del lugar conocido más cercano. */
export const GUESS_KM = 250;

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

/** ¿Pasa la línea [{lat, lon}] por el rectángulo [oeste, sur, este, norte]? Mira cada trozo entero, no solo sus puntas (Liang-Barsky). */
export function lineInBox(line, [w, s, e, n]) {
  return line.some((p, i) => {
    const q = line[i + 1] || p, dx = q.lon - p.lon, dy = q.lat - p.lat;
    let a = 0, b = 1; // parte del trozo que queda dentro
    for (const [d, room] of [[-dx, p.lon - w], [dx, e - p.lon], [-dy, p.lat - s], [dy, n - p.lat]]) {
      if (!d) { if (room < 0) return false; } else if (d < 0) a = Math.max(a, room / d); else b = Math.min(b, room / d);
    }
    return a <= b;
  });
}

/** Km acumulados a lo largo de una línea [{lat, lon}]. */
const cumKm = line => line.reduce((c, p, i) => (c.push(i ? c[i - 1] + haversine(line[i - 1], p) : 0), c), []);

/**
 * Puntos de la ruta a los km dados (steps) por delante de donde estás (tramo i, kmIn km dentro), con el rumbo
 * de la carretera ahí y el lugar al que va el tramo. Los ferris no cuentan. R.legs = legs de compute().
 */
export function routeAhead(legs, i, kmIn, steps, lineOf = r => legLine(r.l)) {
  const out = [];
  let base = -kmIn, k = 0; // km (desde donde estás) al inicio del tramo
  for (let j = i; j < legs.length && k < steps.length; j++) {
    const r = legs[j];
    if (r.l.terrain === 'ferry' || !(r.km > 0)) continue;
    const line = lineOf(r), cum = cumKm(line), scale = r.km / (cum.at(-1) || 1);
    for (; line.length > 1 && k < steps.length && steps[k] <= base + r.km; k++) {
      const at = Math.max(0, steps[k] - base) / scale, f = cum.findIndex(c => c >= at), s = f < 0 ? line.length - 1 : Math.max(1, f), a = line[s - 1], b = line[s];
      const t = Math.min(1, (at - cum[s - 1]) / ((cum[s] - cum[s - 1]) || 1));
      out.push({lat: +(a.lat + t * (b.lat - a.lat)).toFixed(4), lon: +(a.lon + t * (b.lon - a.lon)).toFixed(4), km: steps[k], bearing: Math.round(bearing(a, b)), to: r.B.name});
    }
    base += r.km;
  }
  return out;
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
  const cum = cumKm(line);
  const total = cum.at(-1) || 1, scale = legKm(l).km / total;
  const out = [];
  const dLat = maxKm / 110; // un trozo entero más al norte o al sur que esto está lejos: se descarta sin medirlo
  pts.forEach(p => {
    let best = null;
    const n = p.lat + dLat, s = p.lat - dLat;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1].lat, b = line[i].lat;
      if ((a > n && b > n) || (a < s && b < s)) continue;
      const {d, t} = segDist(p, line[i - 1], line[i]);
      if (!best || d < best.d) best = {d, along: cum[i - 1] + t * (cum[i] - cum[i - 1])};
    }
    if (best && best.d <= maxKm) out.push({p, off: best.d, along: best.along * scale});
  });
  return out.sort((a, b) => a.along - b.along);
}

/** Zonas de suministro escaso: Mauritania, Sáhara, sur de Argelia, Libia y desierto occidental de Egipto. */
export const isScarceZone = p => !!p && (p.country === 'MR' || p.region === 'sahara' || (p.country === 'DZ' && p.lat < 30) || p.country === 'LY' || (p.country === 'EG' && p.lon < 30));

/**
 * Coordenadas escritas o pegadas: «40.5, -4.07», «40,5 -4,07», grados, minutos y segundos (40°30'6"N 4°4'3"W),
 * geo:lat,lon o un enlace de Google Maps, OpenStreetMap u OsmAnd. Devuelve {lat, lon} o null si no lo parece.
 */
export function parseLocation(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  const ok = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {lat: +lat.toFixed(6), lon: +lon.toFixed(6)} : null;
  const num = x => +String(x).replace(',', '.');
  if (/^(https?:|geo:)/i.test(s)) {
    let u = s; try { u = decodeURIComponent(s); } catch { /* enlace mal codificado: se lee tal cual */ }
    const N = '(-?\\d{1,3}(?:\\.\\d+)?)';
    const pats = [`[?&]mlat=${N}&mlon=${N}`, `!3d${N}!4d${N}`, `@${N},${N}`, `[?&](?:q|query|ll|pin|destination|daddr)=${N},\\s*${N}`, `#map=\\d+(?:\\.\\d+)?/${N}/${N}`, `^geo:${N},${N}`];
    for (const p of pats) { const m = u.match(new RegExp(p, 'i')); if (m) return ok(+m[1], +m[2]); }
    return null;
  }
  const dms = [...s.matchAll(/(\d{1,3})\s*°\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['′]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*["″]\s*)?([NSEWO])/gi)];
  if (dms.length === 2) {
    const v = m => (+m[1] + num(m[2] || 0) / 60 + num(m[3] || 0) / 3600) * (/[SWO]/i.test(m[4]) ? -1 : 1);
    const [a, b] = /[NS]/i.test(dms[0][4]) ? dms : [dms[1], dms[0]];
    return ok(v(a), v(b));
  }
  // dos números: con punto decimal separados por coma o espacio, o con coma decimal separados por espacio o punto y coma
  const m = s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/) || s.match(/^(-?\d{1,3}(?:,\d+)?)\s*[;\s]\s*(-?\d{1,3}(?:,\d+)?)$/);
  return m ? ok(num(m[1]), num(m[2])) : null;
}
