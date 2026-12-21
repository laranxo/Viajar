// Roadbook (fase 6 de Navegar, Manu 2026-12-20, idea de DMD2): la ruta como lista de casillas con los km totales,
// los km desde la anterior, un icono y el nombre. Sale de la pista que sigues (sus puntos y gasolineras) o, sin pista,
// de las paradas de la ruta con las gasolineras cercanas. Con el parcial (fase 4) se sabe cuál viene. Sin DOM.
import {kmBefore} from './trip.js';
import {reliefAhead} from './relief.js';

/** Icono de una parada por su tipo y el del tramo que llega a ella. */
const stopIcon = (p, terrain) => terrain === 'ferry' || p.type === 'puerto' ? '⛴' : p.type === 'frontera' ? '🛂' : '📍';

/**
 * Casillas desde las paradas: salida, cada parada (con el terreno del tramo que sale de ella) y las gasolineras
 * a menos de near km del trazado (fuelAlong(l) → [{p, along}], como pointsAlongLeg). Ferris: 0 km por carretera.
 */
export function routeRows(legs, fuelAlong = () => []) {
  if (!legs?.length) return [];
  const rows = [{km: 0, icon: '🏁', name: legs[0].A.name, terrain: legs[0].l.terrain, kind: 'start', leg: -1}];
  legs.forEach((L, k) => {
    const base = kmBefore(legs, k), ferry = L.l.terrain === 'ferry';
    if (!ferry) for (const x of fuelAlong(L.l)) if (x.along > 0.5 && x.along < L.km - 0.5) rows.push({km: base + x.along, icon: '⛽', name: x.p.name, kind: 'fuel'});
    const last = k === legs.length - 1;
    rows.push({km: kmBefore(legs, k + 1), icon: last ? '🏁' : stopIcon(L.B, L.l.terrain), name: L.B.name, terrain: last ? null : legs[k + 1].l.terrain, kind: last ? 'end' : 'stop', leg: k});
  });
  return gaps(rows);
}

/**
 * Casillas desde la pista que sigues (preparada con follow.prepare): salida, sus puntos y gasolineras, y llegada.
 * Cada una lleva su CAP, el rumbo de la pista al salir de ella (como en un roadbook de rally); la llegada, ninguno.
 */
export function trackRows(T) {
  if (!T?.total) return [];
  const rows = [{km: 0, icon: '🏁', name: T.name, kind: 'start'},
    ...T.pts.filter(x => x.along > 0.05 && x.along < T.total - 0.05).map(x => ({km: x.along, icon: x.kind === 'fuel' ? '⛽' : '📍', name: x.name, kind: x.kind === 'fuel' ? 'fuel' : 'pt'})),
    {km: T.total, icon: '🏁', name: T.name, kind: 'end'}];
  return gaps(rows).map(r => r.kind === 'end' ? r : {...r, cap: capAt(T, r.km)});
}

/** Rumbo de la pista (grados, redondeado) en el km along: el del tramo que sale de ahí; null si no se sabe. */
export function capAt(T, along) {
  const c = T?.cum, d = T?.dir;
  if (!c?.length || !d?.length) return null;
  // dir[j]: rumbo del tramo que llega al punto j (el 0 y los saltos entre líneas, null): el primero que acaba más allá
  let lo = 1, hi = d.length; // c sube: búsqueda binaria del primer punto pasado along
  while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] > along + 1e-6) hi = m; else lo = m + 1; }
  for (let j = lo; j < d.length; j++) if (d[j] != null) return Math.round(d[j]) % 360;
  return null;
}

/**
 * Casillas de subidas y bajadas fuertes de la ruta (las de En ruta: relief.js reliefAhead), para el roadbook de
 * carretera (camión y autocaravana: bajadas largas) o de bici (subidas). kinds: ['up'], ['down'] o los dos.
 */
export const reliefRows = (legs, kinds) => (legs?.length ? reliefAhead(legs, 0, 0, Infinity) : [])
  .filter(x => kinds.includes(x.kind)).map(x => ({km: x.in, icon: x.kind === 'up' ? '⬆' : '⬇', kind: x.kind, len: x.km, grade: x.grade, dh: x.dh, name: x.pass?.name || ''}));
/** Junta casillas (de la ruta y de subidas, por ejemplo) en orden, con los km desde la anterior. */
export const mergeRows = (...lists) => gaps(lists.flat());

/** Ordena y pone a cada casilla los km desde la anterior (d). */
const gaps = rows => rows.sort((a, b) => a.km - b.km).map((r, i, a) => ({...r, d: i ? r.km - a[i - 1].km : 0}));

/**
 * Índice de la siguiente casilla a km (la primera que queda por delante), o rows.length si ya pasaste todas. Por la
 * ruta, con leg (el tramo en el que vas): las paradas cuentan por tramo, porque tras un ferri los km no cambian.
 */
export function nextRow(rows, km, leg = null) {
  const i = rows.findIndex(r => leg != null && r.leg != null ? r.leg >= leg : r.km > km + 0.05);
  return i < 0 ? rows.length : i;
}
